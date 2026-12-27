// backend/uplink_service.js
// CC-18 (Fase A): Silent Background Community Data Uplink (EDDN, EDSM & Inara)
// Features:
//  - Strict live-only journal anchoring (never replays historical logs on startup or folder change)
//  - Automatic Legacy (3.8), Beta/Alpha & CQC upload guard
//  - EDDN enabled by default (opt-out) with strict schema stripping & companion Market/Outfitting/Shipyard support
//  - EDSM Journal API v1 (form-urlencoded POST + fromGameVersion/fromGameBuild + inFlightPromise sync + /discard cache)
//  - Inara API v1 (60s batched queue, clean semver appVersion & isBeingDeveloped flag during prerelease/beta)
//  - Persistent Anti-Snipe Exploration Vault (Hold Exploration Data Until Sold: Undiscovered Only / All)
//  - Persistent Offline Retry Queue with exponential backoff (30s -> 60s -> 5m -> 15m)

const fs = require('fs');
const path = require('path');
const https = require('https');

const {
  UPLINK_CONFIG_FILE,
  UPLINK_VAULT_FILE,
  UPLINK_QUEUE_FILE,
  getJournalDir,
  getSortedJournalFiles,
  safeReadJson,
  writeJsonAtomicSync
} = require('./storage');

const SOFTWARE_NAME = 'ED Command Center';
const EDDN_UPLOAD_URL = 'https://eddn.edcd.io:4430/upload/';
const EDSM_JOURNAL_URL = 'https://www.edsm.net/api-journal-v1';
const EDSM_DISCARD_URL = 'https://www.edsm.net/api-journal-v1/discard';
const EDSM_TEST_URL = 'https://www.edsm.net/api-commander-v1/get-ranks';
const INARA_API_URL = 'https://inara.cz/inapi/v1/';

const BACKOFF_STEPS_MS = [30 * 1000, 60 * 1000, 5 * 60 * 1000, 15 * 60 * 1000];
const MAX_QUEUE_PER_CHANNEL = 1500;
const EDSM_FLUSH_INTERVAL_MS = 10 * 1000;
const INARA_FLUSH_INTERVAL_MS = 60 * 1000;
const WORKER_TICK_MS = 5 * 1000;

const DEFAULT_UPLINK_CONFIG = {
  eddn: { enabled: true },
  edsm: { enabled: false, commanderName: '', apiKey: '' },
  inara: { enabled: false, commanderName: '', apiKey: '' },
  antiSnipe: { enabled: true, mode: 'undiscovered' },
  showTopbarDot: false
};

// Sensible fallback discard list for EDSM if /discard endpoint is temporarily unreachable
const FALLBACK_EDSM_DISCARD = new Set([
  'Fileheader', 'Music', 'ReceiveText', 'SendText', 'Shutdown', 'Continued',
  'Friends', 'WingAdd', 'WingInvite', 'WingJoin', 'WingLeave', 'AfmuRepairs',
  'ApproachBody', 'LeaveBody', 'Touchdown', 'Liftoff', 'SupercruiseEntry',
  'SupercruiseExit', 'StartJump', 'FuelScoop', 'HeatWarning', 'HeatDamage',
  'HullDamage', 'ShieldState', 'UnderAttack', 'ShipTargeted', 'Docked',
  'Undocked', 'DockingRequested', 'DockingGranted', 'DockingDenied',
  'DockingCancelled', 'DockingTimeout', 'LaunchFighter', 'DockFighter',
  'LaunchSRV', 'DockSRV', 'VehicleSwitch', 'NpcCrewPaidWage', 'JetConeBoost',
  'JetConeDamage', 'ProspectedAsteroid', 'AsteroidCracked', 'MiningRefined',
  'FSSSignalDiscovered', 'NavRoute', 'NavRouteClear', 'Status', 'Backpack',
  'ShipLocker', 'Cargo', 'ModuleInfo', 'Outfitting', 'Shipyard', 'Market'
]);

const EDDN_JOURNAL_EVENTS = new Set([
  'Docked', 'FSDJump', 'Scan', 'Location', 'SAASignalsFound', 'CarrierJump'
]);

const EDDN_JOURNAL_STRIP_KEYS = new Set([
  'ActiveFine', 'CockpitBreach', 'BoostUsed', 'FuelLevel', 'FuelUsed',
  'JumpDist', 'Latitude', 'Longitude', 'Wanted', 'IsNewEntry',
  'NewTraitsDiscovered', 'VoucherAmount', 'HappiestSystem', 'MyReputation',
  'SquadronFaction', 'HomeSystem', 'Multicrew', 'Taxi'
]);

const ANTI_SNIPE_SCAN_EVENTS = new Set([
  'Scan', 'FSSDiscoveryScan', 'FSSAllBodiesFound', 'FSSBodySignals',
  'SAASignalsFound', 'SAAScanComplete', 'ScanBaryCentre', 'CodexEntry', 'ScanOrganic'
]);

let appVersionStr = '0.9.0-beta.2';
let serviceStartedAtMs = Date.now();
let workerTimer = null;
let initialized = false;

let config = loadConfigFromDisk();
let vault = loadVaultFromDisk();
let queues = loadQueuesFromDisk();

let edsmDiscardSet = new Set(FALLBACK_EDSM_DISCARD);
let edsmDiscardFetchedAt = 0;

let anchor = {
  primed: false,
  fileName: '',
  processedLineCount: 0
};

let companionTimestamps = {
  Market: '',
  Outfitting: '',
  Shipyard: ''
};

let liveCtx = {
  commander: '',
  fid: '',
  starSystem: '',
  systemAddress: null,
  starPos: null,
  population: 0,
  stationName: '',
  marketId: null,
  shipId: null,
  shipType: '',
  gameVersion: '',
  gameBuild: '',
  odyssey: true,
  horizons: true,
  gameMode: '',
  isBeta: false,
  isLegacy: false,
  isCqc: false,
  undiscoveredSystems: new Set()
};

const channelRuntime = {
  eddn: { sent: 0, lastError: '', lastSentAt: '', pausedKeyError: false, retryStep: 0, nextAttemptMs: 0, inFlight: false, inFlightPromise: null },
  edsm: { sent: 0, lastError: '', lastSentAt: '', pausedKeyError: false, retryStep: 0, nextAttemptMs: 0, inFlight: false, inFlightPromise: null, lastFlushMs: 0 },
  inara: { sent: 0, lastError: '', lastSentAt: '', pausedKeyError: false, retryStep: 0, nextAttemptMs: 0, inFlight: false, inFlightPromise: null, lastFlushMs: 0 }
};

let saveVaultTimer = null;
let saveQueueTimer = null;

function getCleanSemver() {
  const m = String(appVersionStr || '0.9.0').match(/^(\d+\.\d+\.\d+)/);
  return m ? m[1] : '0.9.0';
}

function isPrereleaseBuild() {
  return /alpha|beta|dev|rc/i.test(String(appVersionStr || ''));
}

// =========================================================================
// PERSISTENCE HELPERS
// =========================================================================

function normalizeConfig(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const mode = (src.antiSnipe && src.antiSnipe.mode === 'all') ? 'all' : 'undiscovered';
  return {
    eddn: {
      enabled: src.eddn?.enabled !== undefined ? !!src.eddn.enabled : true
    },
    edsm: {
      enabled: !!(src.edsm && src.edsm.enabled),
      commanderName: String(src.edsm?.commanderName || '').trim(),
      apiKey: String(src.edsm?.apiKey || '').trim()
    },
    inara: {
      enabled: !!(src.inara && src.inara.enabled),
      commanderName: String(src.inara?.commanderName || '').trim(),
      apiKey: String(src.inara?.apiKey || '').trim()
    },
    antiSnipe: {
      enabled: src.antiSnipe?.enabled !== undefined ? !!src.antiSnipe.enabled : true,
      mode
    },
    showTopbarDot: !!src.showTopbarDot
  };
}

function loadConfigFromDisk() {
  const raw = safeReadJson(UPLINK_CONFIG_FILE);
  return normalizeConfig(raw || DEFAULT_UPLINK_CONFIG);
}

function saveConfigToDisk() {
  try {
    writeJsonAtomicSync(UPLINK_CONFIG_FILE, JSON.stringify(config, null, 2));
  } catch (err) {
    console.warn('[UPLINK] Failed to save config:', err.message);
  }
}

function loadVaultFromDisk() {
  const raw = safeReadJson(UPLINK_VAULT_FILE);
  if (raw && typeof raw === 'object' && raw.systems && typeof raw.systems === 'object') {
    return {
      systems: raw.systems,
      organicEvents: Array.isArray(raw.organicEvents) ? raw.organicEvents : []
    };
  }
  return { systems: {}, organicEvents: [] };
}

function flushVaultNow() {
  if (saveVaultTimer) {
    clearTimeout(saveVaultTimer);
    saveVaultTimer = null;
  }
  try {
    writeJsonAtomicSync(UPLINK_VAULT_FILE, JSON.stringify(vault, null, 2));
  } catch (err) {
    console.warn('[UPLINK] Failed to save vault:', err.message);
  }
}

function scheduleVaultSave() {
  if (saveVaultTimer) return;
  saveVaultTimer = setTimeout(flushVaultNow, 600);
}

function loadQueuesFromDisk() {
  const raw = safeReadJson(UPLINK_QUEUE_FILE);
  return {
    eddn: Array.isArray(raw?.eddn) ? raw.eddn.slice(-MAX_QUEUE_PER_CHANNEL) : [],
    edsm: Array.isArray(raw?.edsm) ? raw.edsm.slice(-MAX_QUEUE_PER_CHANNEL) : [],
    inara: Array.isArray(raw?.inara) ? raw.inara.slice(-MAX_QUEUE_PER_CHANNEL) : []
  };
}

function flushQueuesNow() {
  if (saveQueueTimer) {
    clearTimeout(saveQueueTimer);
    saveQueueTimer = null;
  }
  try {
    writeJsonAtomicSync(UPLINK_QUEUE_FILE, JSON.stringify(queues));
  } catch (err) {
    console.warn('[UPLINK] Failed to save retry queues:', err.message);
  }
}

function scheduleQueueSave() {
  if (saveQueueTimer) return;
  saveQueueTimer = setTimeout(flushQueuesNow, 800);
}

function flushUplinkStateNow() {
  flushVaultNow();
  flushQueuesNow();
}

// =========================================================================
// HTTPS HELPER
// =========================================================================

function httpsRequest(urlStr, options = {}) {
  return new Promise((resolve, reject) => {
    let u;
    try {
      u = new URL(urlStr);
    } catch (e) {
      return reject(new Error('Invalid URL'));
    }

    const method = options.method || 'GET';
    const bodyBuf = options.body !== undefined && options.body !== null
      ? Buffer.from(String(options.body), 'utf8')
      : null;

    const headers = {
      'User-Agent': `${SOFTWARE_NAME.replace(/\s+/g, '-')}/${appVersionStr}`,
      ...(options.headers || {})
    };
    if (bodyBuf && !headers['Content-Length']) {
      headers['Content-Length'] = bodyBuf.length;
    }

    const req = https.request({
      protocol: u.protocol,
      hostname: u.hostname,
      port: u.port || 443,
      path: `${u.pathname}${u.search}`,
      method,
      headers,
      timeout: options.timeoutMs || 12000
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch (_) {}
        resolve({
          statusCode: res.statusCode || 0,
          headers: res.headers || {},
          text,
          json
        });
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('error', (err) => reject(err));
    if (bodyBuf) req.write(bodyBuf);
    req.end();
  });
}

// =========================================================================
// LIVE CONTEXT & LEGACY / BETA / CQC GUARD
// =========================================================================

function updateContextFromEvent(ev) {
  if (!ev || typeof ev !== 'object') return;
  const type = ev.event;

  if (type === 'Fileheader') {
    const gv = String(ev.gameversion || ev.GameVersion || '').trim();
    const gb = String(ev.build || ev.Build || '').trim();
    if (gv) liveCtx.gameVersion = gv;
    if (gb) liveCtx.gameBuild = gb;
    if (ev.Odyssey !== undefined) liveCtx.odyssey = !!ev.Odyssey;
    if (ev.Horizons !== undefined) liveCtx.horizons = !!ev.Horizons;
    if (gv) {
      liveCtx.isLegacy = /^3\./.test(gv);
      liveCtx.isBeta = /beta|alpha|test/i.test(gv) || /beta|alpha/i.test(gb || liveCtx.gameBuild);
    }
  } else if (type === 'Commander') {
    if (ev.Name) liveCtx.commander = String(ev.Name).trim();
    if (ev.FID) liveCtx.fid = String(ev.FID).trim();
  } else if (type === 'LoadGame') {
    if (ev.Commander) liveCtx.commander = String(ev.Commander).trim();
    if (ev.FID) liveCtx.fid = String(ev.FID).trim();
    if (ev.GameMode !== undefined) {
      liveCtx.gameMode = String(ev.GameMode || '').trim();
      liveCtx.isCqc = /cqc|arena/i.test(liveCtx.gameMode) || /cqc/i.test(String(ev.Group || ''));
    }
    const gv = String(ev.gameversion || ev.GameVersion || '').trim();
    const gb = String(ev.build || ev.Build || '').trim();
    if (gv) {
      liveCtx.gameVersion = gv;
      liveCtx.isLegacy = /^3\./.test(gv);
      liveCtx.isBeta = /beta|alpha|test/i.test(gv) || /beta|alpha/i.test(gb || liveCtx.gameBuild);
    }
    if (gb) liveCtx.gameBuild = gb;
    if (ev.Odyssey !== undefined) liveCtx.odyssey = !!ev.Odyssey;
    if (ev.Horizons !== undefined) liveCtx.horizons = !!ev.Horizons;
    if (ev.ShipID !== undefined && Number(ev.ShipID) < 4000000000) {
      liveCtx.shipId = Number(ev.ShipID);
      if (ev.Ship) liveCtx.shipType = String(ev.Ship);
    }
  } else if (type === 'Loadout' || type === 'ShipyardSwap' || type === 'ShipyardNew') {
    const sid = ev.NewShipID !== undefined ? ev.NewShipID : ev.ShipID;
    if (sid !== undefined && Number(sid) < 4000000000) liveCtx.shipId = Number(sid);
    if (ev.Ship || ev.ShipType) liveCtx.shipType = String(ev.Ship || ev.ShipType);
  } else if (type === 'Location' || type === 'FSDJump' || type === 'CarrierJump') {
    if (ev.StarSystem) liveCtx.starSystem = String(ev.StarSystem);
    if (ev.SystemAddress !== undefined) liveCtx.systemAddress = Number(ev.SystemAddress);
    if (Array.isArray(ev.StarPos) && ev.StarPos.length === 3) {
      liveCtx.starPos = ev.StarPos.map(Number);
    }
    if (ev.Population !== undefined) liveCtx.population = Number(ev.Population || 0);
    if (type === 'Location' || type === 'CarrierJump') {
      liveCtx.stationName = ev.Docked ? String(ev.StationName || '') : '';
      liveCtx.marketId = ev.Docked && ev.MarketID ? Number(ev.MarketID) : null;
    } else {
      liveCtx.stationName = '';
      liveCtx.marketId = null;
    }
  } else if (type === 'Docked') {
    if (ev.StarSystem) liveCtx.starSystem = String(ev.StarSystem);
    if (ev.SystemAddress !== undefined) liveCtx.systemAddress = Number(ev.SystemAddress);
    liveCtx.stationName = String(ev.StationName || '');
    liveCtx.marketId = ev.MarketID ? Number(ev.MarketID) : null;
  } else if (type === 'Undocked' || type === 'SupercruiseEntry') {
    liveCtx.stationName = '';
    liveCtx.marketId = null;
  } else if (type === 'Scan') {
    if ((ev.WasDiscovered === false || ev.WasMapped === false) && liveCtx.starSystem) {
      liveCtx.undiscoveredSystems.add(liveCtx.starSystem.toLowerCase());
    }
  }
}

// Fallback reader: ensures gameVersion & gameBuild are always populated before EDSM POSTs
function ensureGameVersionFromDisk() {
  if (liveCtx.gameVersion && liveCtx.gameBuild) return true;
  const files = getSortedJournalFiles();
  for (let fIdx = 0; fIdx < Math.min(files.length, 3); fIdx++) {
    try {
      const raw = fs.readFileSync(files[fIdx].full, 'utf8');
      const lines = raw.split(/\r?\n/);
      for (let i = 0; i < Math.min(lines.length, 30); i++) {
        const ln = lines[i].trim();
        if (!ln) continue;
        let ev;
        try { ev = JSON.parse(ln); } catch (_) { continue; }
        if (ev && (ev.event === 'Fileheader' || ev.event === 'LoadGame')) {
          const gv = String(ev.gameversion || ev.GameVersion || '').trim();
          const gb = String(ev.build || ev.Build || '').trim();
          if (gv && !liveCtx.gameVersion) liveCtx.gameVersion = gv;
          if (gb && !liveCtx.gameBuild) liveCtx.gameBuild = gb;
          if (liveCtx.gameVersion && liveCtx.gameBuild) return true;
        }
      }
    } catch (_) {}
  }
  return !!(liveCtx.gameVersion && liveCtx.gameBuild);
}

function getUploadGuardReason() {
  if (liveCtx.isLegacy) return 'LEGACY (3.8)';
  if (liveCtx.isBeta) return 'BETA / ALPHA';
  if (liveCtx.isCqc) return 'CQC / ARENA';
  return '';
}

function snapshotContext() {
  return {
    commander: liveCtx.commander,
    fid: liveCtx.fid,
    starSystem: liveCtx.starSystem,
    systemAddress: liveCtx.systemAddress,
    starPos: Array.isArray(liveCtx.starPos) ? [...liveCtx.starPos] : null,
    population: liveCtx.population,
    stationName: liveCtx.stationName,
    marketId: liveCtx.marketId,
    shipId: liveCtx.shipId,
    shipType: liveCtx.shipType,
    gameVersion: liveCtx.gameVersion,
    gameBuild: liveCtx.gameBuild,
    odyssey: liveCtx.odyssey,
    horizons: liveCtx.horizons
  };
}

// =========================================================================
// JOURNAL ANCHORING (LIVE-ONLY GUARANTEE)
// =========================================================================

function seedCompanionTimestamps() {
  const dir = getJournalDir();
  if (!dir) return;
  ['Market', 'Outfitting', 'Shipyard'].forEach((name) => {
    const data = safeReadJson(path.join(dir, `${name}.json`));
    if (data && data.timestamp) {
      companionTimestamps[name] = String(data.timestamp);
    }
  });
}

function primeFromLatestJournal() {
  const files = getSortedJournalFiles();
  seedCompanionTimestamps();
  if (files.length === 0) {
    anchor = { primed: true, fileName: '', processedLineCount: 0 };
    return;
  }

  const hydrateFiles = files.slice(0, Math.min(2, files.length)).reverse();
  let latestCount = 0;
  hydrateFiles.forEach((f, idx) => {
    try {
      const lines = fs.readFileSync(f.full, 'utf8').split(/\r?\n/);
      let parsedUpTo = 0;
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i].trim();
        if (!ln) continue;
        try {
          const ev = JSON.parse(ln);
          updateContextFromEvent(ev);
          parsedUpTo = i + 1;
        } catch (_) {
          break;
        }
      }
      if (idx === hydrateFiles.length - 1) {
        latestCount = parsedUpTo;
      }
    } catch (_) {}
  });

  ensureGameVersionFromDisk();

  anchor = {
    primed: true,
    fileName: files[0].name,
    processedLineCount: latestCount
  };
}

function reanchorUplinkFromLatestJournal() {
  serviceStartedAtMs = Date.now();
  liveCtx.undiscoveredSystems.clear();
  primeFromLatestJournal();
}

function ingestJournalSnapshot({ fileName, lines }) {
  if (!fileName || !Array.isArray(lines)) return;

  if (!anchor.primed) {
    primeFromLatestJournal();
    return;
  }

  let startIndex = 0;

  if (fileName === anchor.fileName) {
    startIndex = anchor.processedLineCount;
  } else {
    let firstTsMs = 0;
    for (let i = 0; i < Math.min(lines.length, 5); i++) {
      const ln = (lines[i] || '').trim();
      if (!ln) continue;
      try {
        const ev = JSON.parse(ln);
        if (ev && ev.timestamp) {
          firstTsMs = Date.parse(ev.timestamp) || 0;
          break;
        }
      } catch (_) {}
    }

    if (firstTsMs > 0 && firstTsMs < (serviceStartedAtMs - 30000)) {
      let parsedUpTo = 0;
      for (let i = 0; i < lines.length; i++) {
        const ln = (lines[i] || '').trim();
        if (!ln) continue;
        try {
          updateContextFromEvent(JSON.parse(ln));
          parsedUpTo = i + 1;
        } catch (_) {
          break;
        }
      }
      anchor = { primed: true, fileName, processedLineCount: parsedUpTo };
      return;
    }

    anchor = { primed: true, fileName, processedLineCount: 0 };
    startIndex = 0;
  }

  let newProcessed = startIndex;
  for (let i = startIndex; i < lines.length; i++) {
    const rawLine = lines[i];
    if (!rawLine || !rawLine.trim()) {
      if (i < lines.length - 1) newProcessed = i + 1;
      continue;
    }
    let ev;
    try {
      ev = JSON.parse(rawLine);
    } catch (_) {
      break;
    }
    newProcessed = i + 1;
    handleLiveJournalEvent(ev);
  }

  anchor.processedLineCount = newProcessed;
}

// =========================================================================
// EVENT ROUTING & ANTI-SNIPE VAULT
// =========================================================================

function anyChannelEnabled() {
  return !!(config.eddn.enabled || config.edsm.enabled || config.inara.enabled);
}

function shouldHoldInAntiSnipeVault(ev, ctx) {
  if (!config.antiSnipe.enabled) return null;
  const type = ev.event;
  if (!ANTI_SNIPE_SCAN_EVENTS.has(type)) return null;

  const isOrganic = type === 'ScanOrganic';
  if (config.antiSnipe.mode === 'all') {
    return { bucket: isOrganic ? 'organic' : 'system', systemName: ctx.starSystem || ev.StarSystem || ev.SystemName || ev.System || '' };
  }

  const sysName = String(ev.StarSystem || ev.SystemName || ev.System || ctx.starSystem || '').trim();
  const sysKey = sysName.toLowerCase();

  if (isOrganic) {
    if (ctx.population === 0 || (sysKey && liveCtx.undiscoveredSystems.has(sysKey))) {
      return { bucket: 'organic', systemName: sysName };
    }
    return null;
  }

  if (type === 'Scan') {
    if (ev.WasDiscovered === false || ev.WasMapped === false) {
      if (sysKey) liveCtx.undiscoveredSystems.add(sysKey);
      return { bucket: 'system', systemName: sysName };
    }
    return null;
  }

  if (type === 'CodexEntry') {
    if (ev.IsNewEntry && ctx.population === 0) {
      return { bucket: 'system', systemName: sysName };
    }
    return null;
  }

  if (ctx.population === 0 || (sysKey && liveCtx.undiscoveredSystems.has(sysKey))) {
    return { bucket: 'system', systemName: sysName };
  }
  return null;
}

function addEventToVault(holdInfo, ev, ctx) {
  if (holdInfo.bucket === 'organic') {
    vault.organicEvents.push({
      heldAt: new Date().toISOString(),
      systemName: holdInfo.systemName || ctx.starSystem || 'Unknown',
      event: ev,
      ctx
    });
    if (vault.organicEvents.length > 2000) vault.organicEvents.shift();
    scheduleVaultSave();
    return;
  }

  const sysName = String(holdInfo.systemName || ctx.starSystem || 'Unknown').trim();
  const key = sysName.toLowerCase();
  if (!vault.systems[key]) {
    vault.systems[key] = {
      systemName: sysName,
      heldAt: new Date().toISOString(),
      events: []
    };
  }
  vault.systems[key].events.push({ event: ev, ctx });
  if (vault.systems[key].events.length > 400) {
    vault.systems[key].events.shift();
  }
  scheduleVaultSave();
}

function releaseVaultForCartographySale(ev) {
  const keysToRelease = new Set();

  if (ev.event === 'SellExplorationData') {
    if (Array.isArray(ev.Systems)) {
      ev.Systems.forEach(s => {
        if (s) keysToRelease.add(String(s).trim().toLowerCase());
      });
    }
  } else if (ev.event === 'MultiSellExplorationData') {
    Object.keys(vault.systems).forEach(k => keysToRelease.add(k));
  }

  if (keysToRelease.size === 0) return;

  let released = 0;
  keysToRelease.forEach(key => {
    const entry = vault.systems[key];
    if (!entry || !Array.isArray(entry.events)) return;
    entry.events.forEach(item => {
      dispatchEventToChannels(item.event, item.ctx);
      released++;
    });
    delete vault.systems[key];
    liveCtx.undiscoveredSystems.delete(key);
  });

  if (released > 0) {
    scheduleVaultSave();
    scheduleQueueSave();
  }
}

function releaseVaultForOrganicSale() {
  if (!Array.isArray(vault.organicEvents) || vault.organicEvents.length === 0) return;
  const items = vault.organicEvents.splice(0, vault.organicEvents.length);
  items.forEach(item => {
    dispatchEventToChannels(item.event, item.ctx);
  });
  scheduleVaultSave();
  scheduleQueueSave();
}

function releaseUplinkVault() {
  const uniqueSys = new Set();
  const sysKeys = Object.keys(vault.systems);
  let releasedEvents = 0;

  sysKeys.forEach(key => {
    uniqueSys.add(key);
    const entry = vault.systems[key];
    if (entry && Array.isArray(entry.events)) {
      entry.events.forEach(item => {
        dispatchEventToChannels(item.event, item.ctx);
        releasedEvents++;
      });
    }
    delete vault.systems[key];
  });

  if (Array.isArray(vault.organicEvents) && vault.organicEvents.length > 0) {
    const orgs = vault.organicEvents.splice(0, vault.organicEvents.length);
    orgs.forEach(item => {
      if (item.systemName) uniqueSys.add(String(item.systemName).trim().toLowerCase());
      dispatchEventToChannels(item.event, item.ctx);
      releasedEvents++;
    });
  }

  liveCtx.undiscoveredSystems.clear();
  flushVaultNow();
  flushQueuesNow();
  triggerImmediateDispatch();

  return {
    ok: true,
    releasedSystems: uniqueSys.size,
    releasedEvents,
    status: getUplinkStatus()
  };
}

function handleLiveJournalEvent(ev) {
  if (!ev || typeof ev !== 'object' || !ev.event) return;

  updateContextFromEvent(ev);

  if (ev.event === 'SellExplorationData' || ev.event === 'MultiSellExplorationData') {
    releaseVaultForCartographySale(ev);
  } else if (ev.event === 'SellOrganicData') {
    releaseVaultForOrganicSale();
  }

  if (ev.event === 'Market' || ev.event === 'Outfitting' || ev.event === 'Shipyard') {
    if (config.eddn.enabled && !getUploadGuardReason()) {
      const snap = snapshotContext();
      setTimeout(() => enqueueCompanionFileToEddn(ev.event, snap), 450);
    }
  }

  if (!anyChannelEnabled()) return;
  if (getUploadGuardReason()) return;

  const ctx = snapshotContext();
  const holdInfo = shouldHoldInAntiSnipeVault(ev, ctx);
  if (holdInfo) {
    addEventToVault(holdInfo, ev, ctx);
    return;
  }

  dispatchEventToChannels(ev, ctx);
}

function dispatchEventToChannels(ev, ctx) {
  if (!ev || !ev.event) return;

  // 1. EDDN
  if (config.eddn.enabled) {
    const eddnEnvelope = buildEddnEnvelope(ev, ctx);
    if (eddnEnvelope) {
      pushQueue('eddn', eddnEnvelope);
    }
  }

  // 2. EDSM
  if (config.edsm.enabled && config.edsm.apiKey && (config.edsm.commanderName || ctx.commander)) {
    if (!edsmDiscardSet.has(ev.event)) {
      const enriched = enrichEventForEdsm(ev, ctx);
      pushQueue('edsm', enriched);
    }
  }

  // 3. Inara
  if (config.inara.enabled && config.inara.apiKey && (config.inara.commanderName || ctx.commander)) {
    const inaraEvents = buildInaraEvents(ev, ctx);
    if (inaraEvents.length > 0) {
      inaraEvents.forEach(ie => pushQueue('inara', ie));
    }
  }
}

function pushQueue(channel, item) {
  const q = queues[channel];
  if (!Array.isArray(q)) return;
  q.push(item);
  if (q.length > MAX_QUEUE_PER_CHANNEL) {
    q.splice(0, q.length - MAX_QUEUE_PER_CHANNEL);
  }
  scheduleQueueSave();
}

// =========================================================================
// EDDN BUILDERS (STRICT SCHEMA COMPLIANCE)
// =========================================================================

function stripLocalisedRecursive(obj) {
  if (Array.isArray(obj)) {
    return obj.map(stripLocalisedRecursive);
  }
  if (!obj || typeof obj !== 'object') return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k.endsWith('_Localised')) continue;
    out[k] = stripLocalisedRecursive(v);
  }
  return out;
}

function makeEddnHeader(ctx) {
  const uploader = String(ctx.commander || config.edsm.commanderName || config.inara.commanderName || '').trim();
  if (!uploader) return null;
  const header = {
    uploaderID: uploader,
    softwareName: SOFTWARE_NAME,
    softwareVersion: appVersionStr
  };
  if (ctx.gameVersion) header.gameversion = ctx.gameVersion;
  if (ctx.gameBuild) header.gamebuild = ctx.gameBuild;
  return header;
}

function buildEddnEnvelope(ev, ctx) {
  const header = makeEddnHeader(ctx);
  if (!header) return null;
  const type = ev.event;
  const hasPos = Array.isArray(ctx.starPos) && ctx.starPos.length === 3;
  const hasSys = !!(ctx.starSystem && ctx.systemAddress !== null && ctx.systemAddress !== undefined);

  if (EDDN_JOURNAL_EVENTS.has(type)) {
    if (!hasPos && !Array.isArray(ev.StarPos)) return null;
    if (!hasSys && (!ev.StarSystem || ev.SystemAddress === undefined)) return null;

    const msg = stripLocalisedRecursive(ev);
    EDDN_JOURNAL_STRIP_KEYS.forEach(k => delete msg[k]);
    if (!msg.StarSystem) msg.StarSystem = ctx.starSystem;
    if (msg.SystemAddress === undefined) msg.SystemAddress = ctx.systemAddress;
    if (!Array.isArray(msg.StarPos)) msg.StarPos = ctx.starPos;
    msg.horizons = !!ctx.horizons;
    msg.odyssey = !!ctx.odyssey;

    if (Array.isArray(msg.Factions)) {
      msg.Factions = msg.Factions.map(f => {
        if (!f || typeof f !== 'object') return f;
        const cleanF = { ...f };
        delete cleanF.MyReputation;
        delete cleanF.SquadronFaction;
        delete cleanF.HappiestSystem;
        delete cleanF.HomeSystem;
        return cleanF;
      });
    }

    return {
      $schemaRef: 'https://eddn.edcd.io/schemas/journal/1',
      header,
      message: msg
    };
  }

  if (type === 'FSSDiscoveryScan') {
    const starPos = Array.isArray(ev.StarPos) ? ev.StarPos : ctx.starPos;
    const sysAddr = ev.SystemAddress !== undefined ? ev.SystemAddress : ctx.systemAddress;
    const sysName = ev.SystemName || ctx.starSystem;
    if (!starPos || sysAddr === null || sysAddr === undefined || !sysName) return null;
    return {
      $schemaRef: 'https://eddn.edcd.io/schemas/fssdiscoveryscan/1',
      header,
      message: {
        timestamp: ev.timestamp,
        event: 'FSSDiscoveryScan',
        SystemName: sysName,
        SystemAddress: sysAddr,
        StarPos: starPos,
        BodyCount: Number(ev.BodyCount || 0),
        NonBodyCount: Number(ev.NonBodyCount || 0),
        horizons: !!ctx.horizons,
        odyssey: !!ctx.odyssey
      }
    };
  }

  if (type === 'FSSAllBodiesFound') {
    const starPos = Array.isArray(ev.StarPos) ? ev.StarPos : ctx.starPos;
    const sysAddr = ev.SystemAddress !== undefined ? ev.SystemAddress : ctx.systemAddress;
    const sysName = ev.SystemName || ctx.starSystem;
    if (!starPos || sysAddr === null || sysAddr === undefined || !sysName) return null;
    return {
      $schemaRef: 'https://eddn.edcd.io/schemas/fssallbodiesfound/1',
      header,
      message: {
        timestamp: ev.timestamp,
        event: 'FSSAllBodiesFound',
        SystemName: sysName,
        SystemAddress: sysAddr,
        StarPos: starPos,
        Count: Number(ev.Count || 0),
        horizons: !!ctx.horizons,
        odyssey: !!ctx.odyssey
      }
    };
  }

  if (type === 'FSSBodySignals') {
    const starPos = Array.isArray(ev.StarPos) ? ev.StarPos : ctx.starPos;
    const sysAddr = ev.SystemAddress !== undefined ? ev.SystemAddress : ctx.systemAddress;
    const sysName = ev.StarSystem || ctx.starSystem;
    if (!starPos || sysAddr === null || sysAddr === undefined || !sysName || !Array.isArray(ev.Signals)) return null;
    return {
      $schemaRef: 'https://eddn.edcd.io/schemas/fssbodysignals/1',
      header,
      message: {
        timestamp: ev.timestamp,
        event: 'FSSBodySignals',
        StarSystem: sysName,
        SystemAddress: sysAddr,
        StarPos: starPos,
        BodyName: ev.BodyName,
        BodyID: ev.BodyID,
        Signals: stripLocalisedRecursive(ev.Signals),
        horizons: !!ctx.horizons,
        odyssey: !!ctx.odyssey
      }
    };
  }

  if (type === 'ScanBaryCentre') {
    const starPos = Array.isArray(ev.StarPos) ? ev.StarPos : ctx.starPos;
    const sysAddr = ev.SystemAddress !== undefined ? ev.SystemAddress : ctx.systemAddress;
    const sysName = ev.StarSystem || ctx.starSystem;
    if (!starPos || sysAddr === null || sysAddr === undefined || !sysName) return null;
    const msg = stripLocalisedRecursive(ev);
    msg.StarSystem = sysName;
    msg.SystemAddress = sysAddr;
    msg.StarPos = starPos;
    msg.horizons = !!ctx.horizons;
    msg.odyssey = !!ctx.odyssey;
    return {
      $schemaRef: 'https://eddn.edcd.io/schemas/scanbarycentre/1',
      header,
      message: msg
    };
  }

  if (type === 'CodexEntry') {
    const starPos = Array.isArray(ev.StarPos) ? ev.StarPos : ctx.starPos;
    const sysAddr = ev.SystemAddress !== undefined ? ev.SystemAddress : ctx.systemAddress;
    const sysName = ev.System || ctx.starSystem;
    if (!starPos || sysAddr === null || sysAddr === undefined || !sysName || !ev.Name) return null;
    const msg = {
      timestamp: ev.timestamp,
      event: 'CodexEntry',
      System: sysName,
      SystemAddress: sysAddr,
      StarPos: starPos,
      EntryID: ev.EntryID,
      Name: ev.Name,
      Region: ev.Region,
      Category: ev.Category,
      SubCategory: ev.SubCategory,
      horizons: !!ctx.horizons,
      odyssey: !!ctx.odyssey
    };
    if (ev.BodyID !== undefined) msg.BodyID = ev.BodyID;
    if (ev.BodyName) msg.BodyName = ev.BodyName;
    if (ev.NearestDestination) msg.NearestDestination = ev.NearestDestination;
    if (Array.isArray(ev.Traits) && ev.Traits.length > 0) msg.Traits = ev.Traits;
    return {
      $schemaRef: 'https://eddn.edcd.io/schemas/codexentry/1',
      header,
      message: msg
    };
  }

  if (type === 'ApproachSettlement') {
    const starPos = Array.isArray(ev.StarPos) ? ev.StarPos : ctx.starPos;
    const sysAddr = ev.SystemAddress !== undefined ? ev.SystemAddress : ctx.systemAddress;
    const sysName = ev.StarSystem || ctx.starSystem;
    if (!starPos || sysAddr === null || sysAddr === undefined || !sysName || !ev.Name) return null;
    const msg = stripLocalisedRecursive(ev);
    msg.StarSystem = sysName;
    msg.SystemAddress = sysAddr;
    msg.StarPos = starPos;
    msg.horizons = !!ctx.horizons;
    msg.odyssey = !!ctx.odyssey;
    return {
      $schemaRef: 'https://eddn.edcd.io/schemas/approachsettlement/1',
      header,
      message: msg
    };
  }

  if (type === 'NavBeaconScan') {
    const starPos = Array.isArray(ev.StarPos) ? ev.StarPos : ctx.starPos;
    const sysAddr = ev.SystemAddress !== undefined ? ev.SystemAddress : ctx.systemAddress;
    const sysName = ev.StarSystem || ctx.starSystem;
    if (!starPos || sysAddr === null || sysAddr === undefined || !sysName) return null;
    return {
      $schemaRef: 'https://eddn.edcd.io/schemas/navbeaconscan/1',
      header,
      message: {
        timestamp: ev.timestamp,
        event: 'NavBeaconScan',
        StarSystem: sysName,
        SystemAddress: sysAddr,
        StarPos: starPos,
        NumBodies: Number(ev.NumBodies || 0),
        horizons: !!ctx.horizons,
        odyssey: !!ctx.odyssey
      }
    };
  }

  return null;
}

function enqueueCompanionFileToEddn(kind, ctx) {
  if (!config.eddn.enabled || getUploadGuardReason()) return;
  const header = makeEddnHeader(ctx);
  if (!header) return;
  const dir = getJournalDir();
  if (!dir) return;

  const data = safeReadJson(path.join(dir, `${kind}.json`));
  if (!data || !data.timestamp || !data.StarSystem || !data.StationName || !data.MarketID) return;
  if (companionTimestamps[kind] === String(data.timestamp)) return;
  companionTimestamps[kind] = String(data.timestamp);

  if (kind === 'Market' && Array.isArray(data.Items)) {
    const commodities = [];
    for (const it of data.Items) {
      if (!it || !it.Name) continue;
      if (String(it.Category || '').toLowerCase().includes('nonmarketable')) continue;
      if (it.StockBracket === '' && it.DemandBracket === '') continue;
      const cleanName = String(it.Name).replace(/^\$/, '').replace(/_name;?$/i, '').toLowerCase();
      if (!cleanName || cleanName === 'drones') continue;
      commodities.push({
        name: cleanName,
        meanPrice: Number(it.MeanPrice || 0),
        buyPrice: Number(it.BuyPrice || 0),
        stock: Number(it.Stock || 0),
        stockBracket: it.StockBracket === '' ? '' : Number(it.StockBracket || 0),
        sellPrice: Number(it.SellPrice || 0),
        demand: Number(it.Demand || 0),
        demandBracket: it.DemandBracket === '' ? '' : Number(it.DemandBracket || 0)
      });
    }
    if (commodities.length === 0) return;
    pushQueue('eddn', {
      $schemaRef: 'https://eddn.edcd.io/schemas/commodity/3',
      header,
      message: {
        systemName: data.StarSystem,
        stationName: data.StationName,
        marketId: Number(data.MarketID),
        timestamp: data.timestamp,
        horizons: !!ctx.horizons,
        odyssey: !!ctx.odyssey,
        commodities
      }
    });
  } else if (kind === 'Outfitting' && Array.isArray(data.Items)) {
    const modules = data.Items
      .filter(it => it && it.Name && (!it.sku || it.sku === 'ELITE_HORIZONS_V_PLANETARY_LANDINGS' || it.sku === 'FORC_FDEV_V_ODYSSEY'))
      .map(it => String(it.Name))
      .filter(n => /^(hpt_|int_|weapon_|armour_)/i.test(n));
    if (modules.length === 0) return;
    pushQueue('eddn', {
      $schemaRef: 'https://eddn.edcd.io/schemas/outfitting/2',
      header,
      message: {
        systemName: data.StarSystem,
        stationName: data.StationName,
        marketId: Number(data.MarketID),
        timestamp: data.timestamp,
        horizons: !!ctx.horizons,
        odyssey: !!ctx.odyssey,
        modules
      }
    });
  } else if (kind === 'Shipyard' && Array.isArray(data.PriceList)) {
    const ships = data.PriceList
      .map(s => String(s?.ShipType || '').trim())
      .filter(Boolean);
    if (ships.length === 0) return;
    pushQueue('eddn', {
      $schemaRef: 'https://eddn.edcd.io/schemas/shipyard/2',
      header,
      message: {
        systemName: data.StarSystem,
        stationName: data.StationName,
        marketId: Number(data.MarketID),
        timestamp: data.timestamp,
        horizons: !!ctx.horizons,
        odyssey: !!ctx.odyssey,
        ships
      }
    });
  }
}

// =========================================================================
// EDSM HELPERS
// =========================================================================

async function refreshEdsmDiscardListIfNeeded() {
  const now = Date.now();
  if (now - edsmDiscardFetchedAt < 24 * 60 * 60 * 1000) return;
  edsmDiscardFetchedAt = now;
  try {
    const res = await httpsRequest(EDSM_DISCARD_URL, { method: 'GET', timeoutMs: 8000 });
    if (res.statusCode === 200 && Array.isArray(res.json) && res.json.length > 0) {
      edsmDiscardSet = new Set(res.json.map(String));
    }
  } catch (_) {}
}

function enrichEventForEdsm(ev, ctx) {
  const out = { ...ev };
  if (ctx.systemAddress !== null && ctx.systemAddress !== undefined) out._systemAddress = ctx.systemAddress;
  if (ctx.starSystem) out._systemName = ctx.starSystem;
  if (Array.isArray(ctx.starPos) && ctx.starPos.length === 3) out._systemCoordinates = ctx.starPos;
  if (ctx.stationName) out._stationName = ctx.stationName;
  if (ctx.marketId) out._marketId = ctx.marketId;
  if (ctx.shipId !== null && ctx.shipId !== undefined) out._shipId = ctx.shipId;
  return out;
}

// =========================================================================
// INARA EVENT TRANSLATION
// =========================================================================

function buildInaraEvents(ev, ctx) {
  const out = [];
  const ts = ev.timestamp || new Date().toISOString();
  const type = ev.event;

  if (type === 'LoadGame') {
    if (ev.Credits !== undefined) {
      out.push({
        eventName: 'setCommanderCredits',
        eventTimestamp: ts,
        eventData: {
          commanderCredits: Number(ev.Credits),
          commanderLoan: Number(ev.Loan || 0)
        }
      });
    }
  } else if (type === 'Rank') {
    const map = [
      ['combat', ev.Combat], ['trade', ev.Trade], ['explore', ev.Explore],
      ['soldier', ev.Soldier], ['exobiologist', ev.Exobiologist],
      ['empire', ev.Empire], ['federation', ev.Federation], ['cqc', ev.CQC]
    ];
    const rankList = map
      .filter(([, val]) => val !== undefined && val !== null)
      .map(([rankName, rankValue]) => ({ rankName, rankValue: Number(rankValue) }));
    if (rankList.length > 0) {
      out.push({ eventName: 'setCommanderRankPilot', eventTimestamp: ts, eventData: rankList });
    }
  } else if (type === 'Progress') {
    const map = [
      ['combat', ev.Combat], ['trade', ev.Trade], ['explore', ev.Explore],
      ['soldier', ev.Soldier], ['exobiologist', ev.Exobiologist],
      ['empire', ev.Empire], ['federation', ev.Federation], ['cqc', ev.CQC]
    ];
    const progList = map
      .filter(([, val]) => val !== undefined && val !== null)
      .map(([rankName, val]) => ({ rankName, rankProgress: Number(val) / 100 }));
    if (progList.length > 0) {
      out.push({ eventName: 'setCommanderRankPilot', eventTimestamp: ts, eventData: progList });
    }
  } else if (type === 'Reputation') {
    const reps = [];
    if (ev.Empire !== undefined) reps.push({ majorfactionName: 'empire', majorfactionReputation: Number(ev.Empire) / 100 });
    if (ev.Federation !== undefined) reps.push({ majorfactionName: 'federation', majorfactionReputation: Number(ev.Federation) / 100 });
    if (ev.Alliance !== undefined) reps.push({ majorfactionName: 'alliance', majorfactionReputation: Number(ev.Alliance) / 100 });
    if (ev.Independent !== undefined) reps.push({ majorfactionName: 'independent', majorfactionReputation: Number(ev.Independent) / 100 });
    if (reps.length > 0) {
      out.push({ eventName: 'setCommanderReputationMajorFaction', eventTimestamp: ts, eventData: reps });
    }
  } else if (type === 'Powerplay' || type === 'PowerplayRank' || type === 'PowerplayMerits') {
    if (ev.Power) {
      const data = { powerName: ev.Power };
      if (ev.Rank !== undefined) data.rankValue = Number(ev.Rank);
      if (ev.TotalMerits !== undefined) data.merits = Number(ev.TotalMerits);
      else if (ev.Merits !== undefined) data.merits = Number(ev.Merits);
      out.push({ eventName: 'setCommanderRankPower', eventTimestamp: ts, eventData: data });
    }
  } else if (type === 'Materials') {
    const all = []
      .concat(Array.isArray(ev.Raw) ? ev.Raw : [])
      .concat(Array.isArray(ev.Manufactured) ? ev.Manufactured : [])
      .concat(Array.isArray(ev.Encoded) ? ev.Encoded : [])
      .filter(m => m && m.Name)
      .map(m => ({ itemName: m.Name, itemCount: Number(m.Count || 0) }));
    if (all.length > 0) {
      out.push({ eventName: 'setCommanderInventoryMaterials', eventTimestamp: ts, eventData: all });
    }
  } else if (type === 'MaterialCollected' && ev.Name) {
    out.push({
      eventName: 'addCommanderInventoryMaterialsItem',
      eventTimestamp: ts,
      eventData: { itemName: ev.Name, itemCount: Number(ev.Count || 1) }
    });
  } else if (type === 'MaterialDiscarded' && ev.Name) {
    out.push({
      eventName: 'delCommanderInventoryMaterialsItem',
      eventTimestamp: ts,
      eventData: { itemName: ev.Name, itemCount: Number(ev.Count || 1) }
    });
  } else if (type === 'Loadout' && ev.Ship && ev.ShipID !== undefined) {
    out.push({
      eventName: 'setCommanderShip',
      eventTimestamp: ts,
      eventData: {
        shipType: ev.Ship,
        shipGameID: Number(ev.ShipID),
        shipName: ev.ShipName || undefined,
        shipIdent: ev.ShipIdent || undefined,
        isCurrentShip: true,
        shipMaxJumpRange: ev.MaxJumpRange !== undefined ? Number(ev.MaxJumpRange) : undefined,
        shipCargoCapacity: ev.CargoCapacity !== undefined ? Number(ev.CargoCapacity) : undefined,
        shipHullValue: ev.HullValue !== undefined ? Number(ev.HullValue) : undefined,
        shipModulesValue: ev.ModulesValue !== undefined ? Number(ev.ModulesValue) : undefined,
        shipRebuyCost: ev.Rebuy !== undefined ? Number(ev.Rebuy) : undefined
      }
    });
    if (Array.isArray(ev.Modules)) {
      out.push({
        eventName: 'setCommanderShipLoadout',
        eventTimestamp: ts,
        eventData: {
          shipType: ev.Ship,
          shipGameID: Number(ev.ShipID),
          shipLoadout: ev.Modules.map(m => ({
            slotName: m.Slot,
            itemName: m.Item,
            itemValue: m.Value,
            itemHealth: m.Health,
            isOn: m.On,
            itemPriority: m.Priority,
            itemAmmoClip: m.AmmoInClip,
            itemAmmoHopper: m.AmmoInHopper,
            ...(m.Engineering ? {
              engineering: {
                blueprintName: m.Engineering.BlueprintName,
                blueprintLevel: m.Engineering.Level,
                blueprintQuality: m.Engineering.Quality,
                experimentalEffect: m.Engineering.ExperimentalEffect || undefined,
                modifiers: Array.isArray(m.Engineering.Modifiers) ? m.Engineering.Modifiers.map(mod => ({
                  name: mod.Label,
                  value: mod.Value,
                  originalValue: mod.OriginalValue,
                  lessIsGood: !!mod.LessIsGood
                })) : undefined
              }
            } : {})
          }))
        }
      });
    }
  } else if (type === 'FSDJump' && ev.StarSystem) {
    out.push({
      eventName: 'addCommanderTravelFSDJump',
      eventTimestamp: ts,
      eventData: {
        starsystemName: ev.StarSystem,
        jumpDistance: ev.JumpDist !== undefined ? Number(ev.JumpDist) : undefined,
        shipType: ctx.shipType || undefined,
        shipGameID: ctx.shipId !== null ? ctx.shipId : undefined
      }
    });
  } else if (type === 'Location' && ev.StarSystem) {
    out.push({
      eventName: 'setCommanderTravelLocation',
      eventTimestamp: ts,
      eventData: {
        starsystemName: ev.StarSystem,
        stationName: ev.Docked && ev.StationName ? ev.StationName : undefined,
        marketID: ev.Docked && ev.MarketID ? Number(ev.MarketID) : undefined,
        shipType: ctx.shipType || undefined,
        shipGameID: ctx.shipId !== null ? ctx.shipId : undefined
      }
    });
  } else if (type === 'Docked' && ev.StarSystem && ev.StationName) {
    out.push({
      eventName: 'addCommanderTravelDock',
      eventTimestamp: ts,
      eventData: {
        starsystemName: ev.StarSystem,
        stationName: ev.StationName,
        marketID: ev.MarketID ? Number(ev.MarketID) : undefined,
        shipType: ctx.shipType || undefined,
        shipGameID: ctx.shipId !== null ? ctx.shipId : undefined
      }
    });
  } else if (type === 'CarrierJump' && ev.StarSystem) {
    out.push({
      eventName: 'addCommanderTravelCarrierJump',
      eventTimestamp: ts,
      eventData: {
        starsystemName: ev.StarSystem,
        stationName: ev.StationName || undefined,
        marketID: ev.MarketID ? Number(ev.MarketID) : undefined
      }
    });
  } else if (type === 'MissionAccepted' && ev.MissionID !== undefined) {
    out.push({
      eventName: 'addCommanderMission',
      eventTimestamp: ts,
      eventData: {
        missionName: ev.Name || 'Mission',
        missionGameID: Number(ev.MissionID),
        missionExpiry: ev.Expiry || undefined,
        minorfactionNameOrigin: ev.Faction || undefined,
        starsystemNameOrigin: ctx.starSystem || undefined,
        stationNameOrigin: ctx.stationName || undefined,
        starsystemNameTarget: ev.DestinationSystem || undefined,
        stationNameTarget: ev.DestinationStation || undefined,
        minorfactionNameTarget: ev.TargetFaction || undefined
      }
    });
  } else if (type === 'MissionCompleted' && ev.MissionID !== undefined) {
    out.push({
      eventName: 'setCommanderMissionCompleted',
      eventTimestamp: ts,
      eventData: {
        missionGameID: Number(ev.MissionID),
        rewardCredits: Number(ev.Reward || 0)
      }
    });
  } else if (type === 'MissionAbandoned' && ev.MissionID !== undefined) {
    out.push({
      eventName: 'setCommanderMissionAbandoned',
      eventTimestamp: ts,
      eventData: { missionGameID: Number(ev.MissionID) }
    });
  } else if (type === 'MissionFailed' && ev.MissionID !== undefined) {
    out.push({
      eventName: 'setCommanderMissionFailed',
      eventTimestamp: ts,
      eventData: { missionGameID: Number(ev.MissionID) }
    });
  }

  return out;
}

// =========================================================================
// BACKGROUND DISPATCH WORKERS (WITH EXPONENTIAL BACKOFF)
// =========================================================================

function applyChannelBackoff(ch, errMsg) {
  const rt = channelRuntime[ch];
  const delay = BACKOFF_STEPS_MS[Math.min(rt.retryStep, BACKOFF_STEPS_MS.length - 1)];
  rt.retryStep = Math.min(rt.retryStep + 1, BACKOFF_STEPS_MS.length - 1);
  rt.nextAttemptMs = Date.now() + delay;
  rt.lastError = String(errMsg || 'Network error').slice(0, 180);
}

function clearChannelError(ch) {
  const rt = channelRuntime[ch];
  rt.retryStep = 0;
  rt.nextAttemptMs = 0;
  rt.lastError = '';
  rt.pausedKeyError = false;
  rt.lastSentAt = new Date().toISOString();
}

async function processEddnQueue() {
  const rt = channelRuntime.eddn;
  if (!config.eddn.enabled || rt.inFlight || queues.eddn.length === 0) return;
  if (Date.now() < rt.nextAttemptMs) return;

  rt.inFlight = true;
  const run = (async () => {
    try {
      let batchCount = 0;
      while (queues.eddn.length > 0 && batchCount < 5 && config.eddn.enabled) {
        const payload = queues.eddn[0];
        const res = await httpsRequest(EDDN_UPLOAD_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          timeoutMs: 10000
        });

        if (res.statusCode >= 200 && res.statusCode < 300) {
          queues.eddn.shift();
          rt.sent++;
          clearChannelError('eddn');
          scheduleQueueSave();
          batchCount++;
        } else if (res.statusCode >= 400 && res.statusCode < 500 && res.statusCode !== 429) {
          queues.eddn.shift();
          rt.lastError = `Schema rejected (${res.statusCode})`;
          scheduleQueueSave();
          batchCount++;
        } else {
          applyChannelBackoff('eddn', `HTTP ${res.statusCode || 'ERR'}`);
          break;
        }
      }
    } catch (err) {
      applyChannelBackoff('eddn', err.message || 'Offline');
    } finally {
      rt.inFlight = false;
      rt.inFlightPromise = null;
    }
  })();
  rt.inFlightPromise = run;
  return run;
}

async function processEdsmQueue(forceFlush = false) {
  const rt = channelRuntime.edsm;

  // Wait for any already-running flush instead of silently skipping when forceFlush is requested
  if (rt.inFlightPromise) {
    if (!forceFlush) return;
    try { await rt.inFlightPromise; } catch (_) {}
  }

  if (!config.edsm.enabled || rt.inFlight || rt.pausedKeyError || queues.edsm.length === 0) return;
  const now = Date.now();
  if (!forceFlush && now < rt.nextAttemptMs) return;
  if (!forceFlush && (now - rt.lastFlushMs) < EDSM_FLUSH_INTERVAL_MS) return;

  const cmdr = config.edsm.commanderName || liveCtx.commander;
  const key = config.edsm.apiKey;
  if (!cmdr || !key) {
    rt.pausedKeyError = true;
    rt.lastError = 'Missing Commander Name or API Key';
    return;
  }

  // EDSM /api-journal-v1 requires gameVersion & gameBuild from the Journal Fileheader (#207 otherwise)
  if (!ensureGameVersionFromDisk()) {
    rt.lastError = 'Waiting for Elite Dangerous Journal Fileheader (game version/build)';
    return;
  }

  rt.inFlight = true;
  rt.lastFlushMs = now;
  const run = (async () => {
    try {
      await refreshEdsmDiscardListIfNeeded();
      const batch = queues.edsm.slice(0, 50);

      // EDSM /api-journal-v1 expects form-urlencoded fields including fromGameVersion & fromGameBuild
      const params = new URLSearchParams();
      params.set('commanderName', cmdr);
      params.set('apiKey', key);
      params.set('fromSoftware', SOFTWARE_NAME);
      params.set('fromSoftwareVersion', getCleanSemver());
      params.set('fromGameVersion', liveCtx.gameVersion);
      params.set('fromGameBuild', liveCtx.gameBuild);
      params.set('message', JSON.stringify(batch));

      const res = await httpsRequest(EDSM_JOURNAL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
        body: params.toString(),
        timeoutMs: 14000
      });

      const topMsgNum = Number(res.json?.msgnum || 0);
      const topMsg = String(res.json?.msg || '').trim();
      const topGroup = Math.floor(topMsgNum / 100);
      const hasEventsArray = Array.isArray(res.json?.events);
      const topOk = (topMsgNum === 100 || topGroup === 1 || topGroup === 4);

      if (res.statusCode === 200 && (topOk || (hasEventsArray && topMsgNum === 0))) {
        const authEv = hasEventsArray
          ? res.json.events.find(e => {
              const n = Number(e?.msgnum || 0);
              const m = String(e?.msg || '');
              return n === 203 || /api ?key|commander.*not found/i.test(m);
            })
          : null;

        if (authEv) {
          rt.pausedKeyError = true;
          rt.lastError = `EDSM #${authEv.msgnum}: ${authEv.msg || 'Auth error'}`;
        } else {
          queues.edsm.splice(0, batch.length);
          rt.sent += batch.length;
          clearChannelError('edsm');
          scheduleQueueSave();
        }
      } else if (res.statusCode === 401 || res.statusCode === 403 || topMsgNum === 201 || topMsgNum === 202 || topMsgNum === 203 || /api ?key|commander.*not found/i.test(topMsg)) {
        rt.pausedKeyError = true;
        rt.lastError = `EDSM ${topMsgNum ? '#' + topMsgNum : 'HTTP ' + res.statusCode}: ${topMsg || 'Auth error'}`;
      } else {
        const rawSnippet = topMsg || String(res.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
        applyChannelBackoff('edsm', `EDSM HTTP ${res.statusCode || 'ERR'}${topMsgNum ? ' (#' + topMsgNum + ')' : ''}: ${rawSnippet || 'Unknown response'}`);
      }
    } catch (err) {
      applyChannelBackoff('edsm', err.message || 'Offline');
    } finally {
      rt.inFlight = false;
      rt.inFlightPromise = null;
    }
  })();
  rt.inFlightPromise = run;
  return run;
}

async function processInaraQueue(forceFlush = false) {
  const rt = channelRuntime.inara;

  if (rt.inFlightPromise) {
    if (!forceFlush) return;
    try { await rt.inFlightPromise; } catch (_) {}
  }

  if (!config.inara.enabled || rt.inFlight || rt.pausedKeyError || queues.inara.length === 0) return;
  const now = Date.now();
  if (!forceFlush && now < rt.nextAttemptMs) return;
  if (!forceFlush && (now - rt.lastFlushMs) < INARA_FLUSH_INTERVAL_MS) return;

  const cmdr = config.inara.commanderName || liveCtx.commander;
  const key = config.inara.apiKey;
  if (!cmdr || !key) {
    rt.pausedKeyError = true;
    rt.lastError = 'Missing Commander Name or API Key';
    return;
  }

  rt.inFlight = true;
  rt.lastFlushMs = now;
  const run = (async () => {
    try {
      const batch = queues.inara.slice(0, 60);
      const bodyObj = {
        header: {
          appName: SOFTWARE_NAME,
          appVersion: getCleanSemver(),
          isBeingDeveloped: isPrereleaseBuild(),
          APIkey: key,
          commanderName: cmdr,
          ...(liveCtx.fid ? { commanderFrontierID: liveCtx.fid } : {})
        },
        events: batch
      };

      const res = await httpsRequest(INARA_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj),
        timeoutMs: 14000
      });

      const evStatus = Number(res.json?.header?.eventStatus || 0);
      const statusText = String(res.json?.header?.eventStatusText || '');

      if (res.statusCode === 200 && (evStatus === 200 || evStatus === 202)) {
        queues.inara.splice(0, batch.length);
        rt.sent += batch.length;
        clearChannelError('inara');
        scheduleQueueSave();
      } else if (evStatus === 400 && /api ?key|commander|invalid|missing|no access allowed/i.test(statusText)) {
        rt.pausedKeyError = true;
        rt.lastError = statusText || 'Access rejected by Inara';
      } else if (res.statusCode === 401 || res.statusCode === 403) {
        rt.pausedKeyError = true;
        rt.lastError = `Auth error (HTTP ${res.statusCode})`;
      } else {
        applyChannelBackoff('inara', statusText || `HTTP ${res.statusCode || 'ERR'}`);
      }
    } catch (err) {
      applyChannelBackoff('inara', err.message || 'Offline');
    } finally {
      rt.inFlight = false;
      rt.inFlightPromise = null;
    }
  })();
  rt.inFlightPromise = run;
  return run;
}

function triggerImmediateDispatch() {
  processEddnQueue().catch(() => {});
  processEdsmQueue(false).catch(() => {});
  processInaraQueue(false).catch(() => {});
}

// =========================================================================
// PUBLIC API (STATUS, CONFIG, CONNECTION TEST, LIFECYCLE)
// =========================================================================

function getChannelStateLabel(ch) {
  const enabled = !!(config[ch] && config[ch].enabled);
  const rt = channelRuntime[ch];
  const qLen = queues[ch] ? queues[ch].length : 0;
  if (!enabled) return 'off';
  if (rt.pausedKeyError) return 'key_error';
  if (rt.lastError && Date.now() < rt.nextAttemptMs) return 'error';
  if (qLen > 0) return 'queued';
  if (rt.sent > 0) return 'active';
  return 'idle';
}

function getUplinkStatus() {
  const sysKeys = Object.keys(vault.systems || {});
  const uniqueSystems = new Map();
  let sysEvents = 0;

  sysKeys.forEach(k => {
    const entry = vault.systems[k];
    if (entry && Array.isArray(entry.events)) {
      sysEvents += entry.events.length;
      uniqueSystems.set(k, entry.systemName || k);
    }
  });

  const orgEvents = Array.isArray(vault.organicEvents) ? vault.organicEvents : [];
  orgEvents.forEach(item => {
    const sName = String(item?.systemName || '').trim();
    if (sName) {
      const k = sName.toLowerCase();
      if (!uniqueSystems.has(k)) uniqueSystems.set(k, sName);
    }
  });

  return {
    commander: liveCtx.commander || '',
    starSystem: liveCtx.starSystem || '',
    gameVersion: liveCtx.gameVersion || '',
    gameBuild: liveCtx.gameBuild || '',
    guardReason: getUploadGuardReason(),
    vault: {
      systemCount: uniqueSystems.size,
      eventCount: sysEvents + orgEvents.length,
      organicCount: orgEvents.length,
      systems: Array.from(uniqueSystems.values()).slice(0, 30)
    },
    channels: {
      eddn: {
        enabled: !!config.eddn.enabled,
        state: getChannelStateLabel('eddn'),
        sent: channelRuntime.eddn.sent,
        queued: queues.eddn.length,
        lastError: channelRuntime.eddn.lastError,
        lastSentAt: channelRuntime.eddn.lastSentAt
      },
      edsm: {
        enabled: !!config.edsm.enabled,
        state: getChannelStateLabel('edsm'),
        sent: channelRuntime.edsm.sent,
        queued: queues.edsm.length,
        lastError: channelRuntime.edsm.lastError,
        lastSentAt: channelRuntime.edsm.lastSentAt
      },
      inara: {
        enabled: !!config.inara.enabled,
        state: getChannelStateLabel('inara'),
        sent: channelRuntime.inara.sent,
        queued: queues.inara.length,
        lastError: channelRuntime.inara.lastError,
        lastSentAt: channelRuntime.inara.lastSentAt
      }
    }
  };
}

function getUplinkPublicConfig() {
  return {
    eddn: { enabled: !!config.eddn.enabled },
    edsm: {
      enabled: !!config.edsm.enabled,
      commanderName: config.edsm.commanderName,
      apiKey: config.edsm.apiKey
    },
    inara: {
      enabled: !!config.inara.enabled,
      commanderName: config.inara.commanderName,
      apiKey: config.inara.apiKey
    },
    antiSnipe: {
      enabled: !!config.antiSnipe.enabled,
      mode: config.antiSnipe.mode
    },
    showTopbarDot: !!config.showTopbarDot
  };
}

function updateUplinkConfig(partial) {
  const p = (partial && typeof partial === 'object') ? partial : {};
  const merged = {
    eddn: { ...config.eddn, ...(p.eddn || {}) },
    edsm: { ...config.edsm, ...(p.edsm || {}) },
    inara: { ...config.inara, ...(p.inara || {}) },
    antiSnipe: { ...config.antiSnipe, ...(p.antiSnipe || {}) },
    showTopbarDot: p.showTopbarDot !== undefined ? !!p.showTopbarDot : config.showTopbarDot
  };
  config = normalizeConfig(merged);
  saveConfigToDisk();

  ['eddn', 'edsm', 'inara'].forEach(ch => {
    channelRuntime[ch].pausedKeyError = false;
    channelRuntime[ch].retryStep = 0;
    channelRuntime[ch].nextAttemptMs = 0;
    if (p[ch]) channelRuntime[ch].lastError = '';
  });

  if (config.edsm.enabled) {
    refreshEdsmDiscardListIfNeeded().catch(() => {});
  }
  triggerImmediateDispatch();

  return {
    ok: true,
    config: getUplinkPublicConfig(),
    status: getUplinkStatus()
  };
}

async function testUplinkChannel(payload) {
  const ch = String(payload?.channel || '').toLowerCase();

  if (ch === 'eddn') {
    try {
      const res = await httpsRequest(EDDN_UPLOAD_URL, { method: 'GET', timeoutMs: 8000 });
      if (res.statusCode > 0 && res.statusCode < 500) {
        return { ok: true, channel: 'eddn', message: 'EDDN Gateway reachable', status: getUplinkStatus() };
      }
      return { ok: false, channel: 'eddn', message: `Gateway HTTP ${res.statusCode}`, status: getUplinkStatus() };
    } catch (err) {
      return { ok: false, channel: 'eddn', message: err.message || 'Unreachable', status: getUplinkStatus() };
    }
  }

  if (ch === 'edsm') {
    const cmdr = String(payload?.commanderName ?? config.edsm.commanderName ?? liveCtx.commander ?? '').trim();
    const key = String(payload?.apiKey ?? config.edsm.apiKey ?? '').trim();
    if (!cmdr || !key) {
      return { ok: false, channel: 'edsm', message: 'Commander Name and API Key required', status: getUplinkStatus() };
    }
    try {
      const url = `${EDSM_TEST_URL}?commanderName=${encodeURIComponent(cmdr)}&apiKey=${encodeURIComponent(key)}`;
      const res = await httpsRequest(url, { method: 'GET', timeoutMs: 10000 });
      const msgNum = Number(res.json?.msgnum || 0);
      if (res.statusCode === 200 && msgNum === 100) {
        channelRuntime.edsm.pausedKeyError = false;
        channelRuntime.edsm.lastError = '';
        channelRuntime.edsm.nextAttemptMs = 0;

        // Wait for any in-flight flush and force-flush remaining queued events accurately
        const beforeLen = queues.edsm.length;
        if (config.edsm.enabled && (beforeLen > 0 || channelRuntime.edsm.inFlightPromise)) {
          await processEdsmQueue(true);
          if (channelRuntime.edsm.lastError) {
            return {
              ok: false,
              channel: 'edsm',
              message: `Key valid, but journal sync returned: ${channelRuntime.edsm.lastError}`,
              status: getUplinkStatus()
            };
          }
          const flushed = Math.max(0, beforeLen - queues.edsm.length);
          if (flushed > 0) {
            return {
              ok: true,
              channel: 'edsm',
              message: `Verified for CMDR ${cmdr} — flushed ${flushed} queued event(s)`,
              status: getUplinkStatus()
            };
          }
        }
        return { ok: true, channel: 'edsm', message: `Verified for CMDR ${cmdr}`, status: getUplinkStatus() };
      }
      return { ok: false, channel: 'edsm', message: res.json?.msg || `Failed (HTTP ${res.statusCode})`, status: getUplinkStatus() };
    } catch (err) {
      return { ok: false, channel: 'edsm', message: err.message || 'Connection failed', status: getUplinkStatus() };
    }
  }

  if (ch === 'inara') {
    const cmdr = String(payload?.commanderName ?? config.inara.commanderName ?? liveCtx.commander ?? '').trim();
    const key = String(payload?.apiKey ?? config.inara.apiKey ?? '').trim();
    if (!cmdr || !key) {
      return { ok: false, channel: 'inara', message: 'Commander Name and API Key required', status: getUplinkStatus() };
    }
    try {
      const res = await httpsRequest(INARA_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          header: {
            appName: SOFTWARE_NAME,
            appVersion: getCleanSemver(),
            isBeingDeveloped: isPrereleaseBuild(),
            APIkey: key,
            commanderName: cmdr
          },
          events: [
            {
              eventName: 'getCommanderProfile',
              eventTimestamp: new Date().toISOString(),
              eventData: { searchName: cmdr }
            }
          ]
        }),
        timeoutMs: 10000
      });
      const evStatus = Number(res.json?.header?.eventStatus || 0);
      const statusText = String(res.json?.header?.eventStatusText || '');
      if (res.statusCode === 200 && (evStatus === 200 || evStatus === 202)) {
        channelRuntime.inara.pausedKeyError = false;
        channelRuntime.inara.lastError = '';
        channelRuntime.inara.nextAttemptMs = 0;
        return { ok: true, channel: 'inara', message: `Verified for CMDR ${cmdr}`, status: getUplinkStatus() };
      }
      const friendlyMsg = /no access allowed/i.test(statusText)
        ? 'Inara app whitelist pending for "ED Command Center" (register via Inara API Dev Guide)'
        : (statusText || `Failed (HTTP ${res.statusCode})`);
      return {
        ok: false,
        channel: 'inara',
        message: friendlyMsg,
        status: getUplinkStatus()
      };
    } catch (err) {
      return { ok: false, channel: 'inara', message: err.message || 'Connection failed', status: getUplinkStatus() };
    }
  }

  return { ok: false, channel: ch, message: 'Unknown uplink channel', status: getUplinkStatus() };
}

function getUplinkDebugSummary() {
  const st = getUplinkStatus();
  return {
    guardReason: st.guardReason || 'LIVE',
    gameVersion: st.gameVersion || '',
    gameBuild: st.gameBuild || '',
    antiSnipeEnabled: !!config.antiSnipe.enabled,
    antiSnipeMode: config.antiSnipe.mode,
    showTopbarDot: !!config.showTopbarDot,
    vaultSystems: st.vault.systemCount,
    vaultEvents: st.vault.eventCount,
    eddn: { enabled: st.channels.eddn.enabled, state: st.channels.eddn.state, sent: st.channels.eddn.sent, queued: st.channels.eddn.queued },
    edsm: { enabled: st.channels.edsm.enabled, hasKey: !!config.edsm.apiKey, state: st.channels.edsm.state, sent: st.channels.edsm.sent, queued: st.channels.edsm.queued, lastError: st.channels.edsm.lastError },
    inara: { enabled: st.channels.inara.enabled, hasKey: !!config.inara.apiKey, state: st.channels.inara.state, sent: st.channels.inara.sent, queued: st.channels.inara.queued, lastError: st.channels.inara.lastError }
  };
}

function getUplinkSecretValues() {
  const secrets = [];
  if (config.edsm.apiKey && config.edsm.apiKey.length >= 6) secrets.push(config.edsm.apiKey);
  if (config.inara.apiKey && config.inara.apiKey.length >= 6) secrets.push(config.inara.apiKey);
  return secrets;
}

function initUplinkService(opts = {}) {
  if (opts && opts.appVersion) appVersionStr = String(opts.appVersion);
  serviceStartedAtMs = Date.now();
  config = loadConfigFromDisk();
  vault = loadVaultFromDisk();
  queues = loadQueuesFromDisk();
  primeFromLatestJournal();

  if (config.edsm.enabled) {
    refreshEdsmDiscardListIfNeeded().catch(() => {});
  }

  if (workerTimer) clearInterval(workerTimer);
  workerTimer = setInterval(() => {
    processEddnQueue().catch(() => {});
    processEdsmQueue(false).catch(() => {});
    processInaraQueue(false).catch(() => {});
  }, WORKER_TICK_MS);
  if (workerTimer.unref) workerTimer.unref();

  initialized = true;
}

function stopUplinkService() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
  if (initialized) {
    processEdsmQueue(true).catch(() => {});
    processInaraQueue(true).catch(() => {});
  }
  flushUplinkStateNow();
}

module.exports = {
  initUplinkService,
  stopUplinkService,
  flushUplinkStateNow,
  reanchorUplinkFromLatestJournal,
  ingestJournalSnapshot,
  getUplinkPublicConfig,
  updateUplinkConfig,
  getUplinkStatus,
  testUplinkChannel,
  releaseUplinkVault,
  getUplinkDebugSummary,
  getUplinkSecretValues
};