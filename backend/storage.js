// backend/storage.js
// Shared paths, journal file discovery, atomic writes & permanent desktop storage
// Update v6 (CC-18): Added persistent Uplink config, Anti-Snipe vault & offline retry queue paths

const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT_DIR = path.join(__dirname, '..');
const RENDERER_DIR = path.join(ROOT_DIR, 'renderer');

// When running in Electron, main.js sets ED_CC_USERDATA_DIR to %APPDATA%\ED-Command-Center.
// When running via classic `node server.js`, falls back seamlessly to ./userdata.
const DEFAULT_LOCAL_USERDATA_DIR = path.join(ROOT_DIR, 'userdata');
const USERDATA_DIR = process.env.ED_CC_USERDATA_DIR
  ? path.resolve(process.env.ED_CC_USERDATA_DIR)
  : DEFAULT_LOCAL_USERDATA_DIR;

const STORAGE_FILE = path.join(USERDATA_DIR, 'command_center_data.json');
const EXPLORER_CACHE_FILE = path.join(USERDATA_DIR, 'explorer_cache.json');
const FLEET_CACHE_FILE = path.join(USERDATA_DIR, 'fleet_cache.json');
const TRADE_CACHE_FILE = path.join(USERDATA_DIR, 'trade_cache.json');
const APP_CONFIG_FILE = path.join(USERDATA_DIR, 'app_config.json');
const UPLINK_CONFIG_FILE = path.join(USERDATA_DIR, 'uplink_config.json');
const UPLINK_VAULT_FILE = path.join(USERDATA_DIR, 'uplink_vault.json');
const UPLINK_QUEUE_FILE = path.join(USERDATA_DIR, 'uplink_queue.json');
const DEFAULT_ED_JOURNAL_DIR = path.join(os.homedir(), 'Saved Games', 'Frontier Developments', 'Elite Dangerous');

const STORAGE_SAVE_DEBOUNCE_MS = 300;
const CRITICAL_IMMEDIATE_KEYS = /^(ed_dash_|ed_layout_|ed_page_widgets_|ed_ship_flight_modes|ed_last_autoswitched_ship_id|ed_smart_auto_arrange|ed_immersion_|ed_spansh_|ed_settings|ed_visual_engine|ed_utility_|ed_trade_)/;

if (!fs.existsSync(USERDATA_DIR)) {
  fs.mkdirSync(USERDATA_DIR, { recursive: true });
}

// One-time seamless migration when switching from classic local ./userdata to Electron %APPDATA%
function migrateLegacyUserdataIfNeeded() {
  if (!process.env.ED_CC_USERDATA_DIR) return;
  if (fs.existsSync(STORAGE_FILE)) return;

  const candidates = [];
  if (process.env.ED_CC_LEGACY_USERDATA_DIR) {
    candidates.push(path.resolve(process.env.ED_CC_LEGACY_USERDATA_DIR));
  }
  if (path.resolve(DEFAULT_LOCAL_USERDATA_DIR) !== path.resolve(USERDATA_DIR)) {
    candidates.push(DEFAULT_LOCAL_USERDATA_DIR);
  }

  const filesToMigrate = [
    'command_center_data.json',
    'explorer_cache.json',
    'fleet_cache.json',
    'trade_cache.json',
    'window_pos.ini',
    'app_config.json',
    'uplink_config.json',
    'uplink_vault.json',
    'uplink_queue.json'
  ];

  for (const legacyDir of candidates) {
    try {
      if (!legacyDir || !fs.existsSync(legacyDir)) continue;
      const legacyStorage = path.join(legacyDir, 'command_center_data.json');
      if (!fs.existsSync(legacyStorage)) continue;

      let copied = 0;
      filesToMigrate.forEach(fname => {
        const src = path.join(legacyDir, fname);
        const dst = path.join(USERDATA_DIR, fname);
        if (fs.existsSync(src) && !fs.existsSync(dst)) {
          fs.copyFileSync(src, dst);
          copied++;
        }
      });
      if (copied > 0) {
        console.log(`[STORAGE] Migrated ${copied} legacy userdata file(s) from ${legacyDir} -> ${USERDATA_DIR}`);
        break;
      }
    } catch (err) {
      console.error('[STORAGE] Legacy migration warning:', err.message);
    }
  }
}
migrateLegacyUserdataIfNeeded();

// Seed default panel layouts once for fresh installations (without personal data)
function seedDefaultLayoutIfNeeded() {
  try {
    const defaultFile = path.join(__dirname, 'default_layout.json');
    if (!fs.existsSync(defaultFile)) return;
    const defaults = JSON.parse(fs.readFileSync(defaultFile, 'utf8'));
    let current = {};
    if (fs.existsSync(STORAGE_FILE)) {
      try { current = JSON.parse(fs.readFileSync(STORAGE_FILE, 'utf8')) || {}; } catch (e) { current = {}; }
    }
    if (current._ed_default_layout_seeded || current.ed_dash_layout) return;
    let added = 0;
    for (const [k, v] of Object.entries(defaults)) {
      if (current[k] === undefined) { current[k] = v; added++; }
    }
    current._ed_default_layout_seeded = '1';
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(current, null, 2), 'utf8');
    console.log(`[STORAGE] Seeded ${added} default layout key(s) into ${STORAGE_FILE}`);
  } catch (e) {
    console.warn('[STORAGE] Default layout seed skipped:', e.message);
  }
}
seedDefaultLayoutIfNeeded();

function safeReadJson(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function writeJsonAtomicSync(filePath, contentStr) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, contentStr, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (renameErr) {
    // Fallback if Windows antivirus/indexer briefly locks the target file
    fs.writeFileSync(filePath, contentStr, 'utf8');
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch (cleanupErr) {}
  }
}

function loadAppConfig() {
  const cfg = safeReadJson(APP_CONFIG_FILE);
  return (cfg && typeof cfg === 'object') ? cfg : {};
}

function saveAppConfig(partial) {
  const cur = loadAppConfig();
  const next = { ...cur, ...(partial || {}), updatedAt: new Date().toISOString() };
  writeJsonAtomicSync(APP_CONFIG_FILE, JSON.stringify(next, null, 2));
  return next;
}

function resolveInitialJournalDir() {
  if (process.env.ED_CC_JOURNAL_DIR && process.env.ED_CC_JOURNAL_DIR.trim()) {
    return path.resolve(process.env.ED_CC_JOURNAL_DIR.trim());
  }
  const cfg = loadAppConfig();
  if (cfg.journalDir && typeof cfg.journalDir === 'string' && cfg.journalDir.trim()) {
    return path.resolve(cfg.journalDir.trim());
  }
  return DEFAULT_ED_JOURNAL_DIR;
}

let activeJournalDir = resolveInitialJournalDir();

function getJournalDir() {
  return activeJournalDir;
}

function setJournalDir(newDir) {
  const clean = String(newDir || '').trim();
  const resolved = clean ? path.resolve(clean) : DEFAULT_ED_JOURNAL_DIR;
  activeJournalDir = resolved;
  saveAppConfig({ journalDir: resolved });
  return activeJournalDir;
}

function getSortedJournalFiles() {
  try {
    const dir = getJournalDir();
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
      .filter(f => /^Journal\..+\.log$/i.test(f))
      .map(f => {
        try {
          const full = path.join(dir, f);
          const stat = fs.statSync(full);
          return { name: f, full, mtimeMs: stat.mtimeMs, size: stat.size };
        } catch (statErr) {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch (e) {
    return [];
  }
}

function loadStorageData() {
  try {
    if (fs.existsSync(STORAGE_FILE)) {
      const raw = fs.readFileSync(STORAGE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (err) {
    console.error('[STORAGE] Read error:', err.message);
  }
  return {};
}

let persistentStore = loadStorageData();
let storageSaveTimer = null;
let storageSaveDirty = false;

function flushStorageNow() {
  if (storageSaveTimer) {
    clearTimeout(storageSaveTimer);
    storageSaveTimer = null;
  }
  if (!storageSaveDirty) return;
  storageSaveDirty = false;
  try {
    writeJsonAtomicSync(STORAGE_FILE, JSON.stringify(persistentStore, null, 2));
  } catch (err) {
    storageSaveDirty = true;
    console.error('[STORAGE] Save error:', err.message);
  }
}

function scheduleStorageSave(immediate = false) {
  storageSaveDirty = true;
  if (immediate) {
    flushStorageNow();
    return;
  }
  if (storageSaveTimer) clearTimeout(storageSaveTimer);
  storageSaveTimer = setTimeout(flushStorageNow, STORAGE_SAVE_DEBOUNCE_MS);
}

function updatePersistentStore(payload) {
  if (!payload || typeof payload !== 'object') return;
  let isCritical = false;

  const applySingleOp = (op) => {
    if (!op || typeof op !== 'object') return;
    const keyStr = String(op.key || '');
    if (keyStr && CRITICAL_IMMEDIATE_KEYS.test(keyStr)) isCritical = true;
    if (op.action === 'set' && op.key) {
      persistentStore[op.key] = String(op.value ?? '');
    } else if (op.action === 'remove' && op.key) {
      delete persistentStore[op.key];
    } else if (op.action === 'clear') {
      persistentStore = {};
      isCritical = true;
    } else if (op.key && op.value !== undefined) {
      persistentStore[op.key] = String(op.value);
    } else if (op.data && typeof op.data === 'object') {
      persistentStore = op.data;
      isCritical = true;
    }
  };

  if (payload.action === 'batch' && Array.isArray(payload.ops)) {
    payload.ops.forEach(applySingleOp);
  } else {
    applySingleOp(payload);
  }

  scheduleStorageSave(isCritical || payload.action === 'clear');
}

function buildStorageInitScript() {
  const serialized = JSON.stringify(persistentStore);
  return `
(function() {
  window.ED_DESKTOP_MODE = true;
  const diskData = ${serialized};
  const origSet = Storage.prototype.setItem;
  const origRemove = Storage.prototype.removeItem;
  const origClear = Storage.prototype.clear;

  try {
    Object.keys(diskData).forEach(k => {
      if (typeof diskData[k] === 'string') {
        origSet.call(window.localStorage, k, diskData[k]);
      }
    });
  } catch (e) {}

  // CC-01: Sequential batched storage sync WITHOUT keepalive on normal writes.
  // Prevents Chromium's strict 64 KB pending keepalive cap from silently dropping window layouts when dragging multiple panels!
  let pendingClear = false;
  const pendingOps = new Map();
  let flushTimer = null;
  let inFlight = false;
  let needsReflush = false;

  function buildQueuedOps() {
    const ops = [];
    if (pendingClear) {
      ops.push({ action: 'clear' });
      pendingClear = false;
    }
    pendingOps.forEach((entry, key) => {
      if (entry.action === 'remove') ops.push({ action: 'remove', key });
      else ops.push({ action: 'set', key, value: entry.value });
    });
    pendingOps.clear();
    return ops;
  }

  function flushStorageQueue() {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (inFlight) {
      needsReflush = true;
      return;
    }
    const ops = buildQueuedOps();
    if (ops.length === 0) return;

    inFlight = true;
    try {
      fetch('/api/storage/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'batch', ops })
      }).catch(() => {}).finally(() => {
        inFlight = false;
        if (needsReflush || pendingClear || pendingOps.size > 0) {
          needsReflush = false;
          flushStorageQueue();
        }
      });
    } catch (e) {
      inFlight = false;
    }
  }

  function scheduleQueueFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(flushStorageQueue, 24);
  }

  function flushWithBeaconOnUnload() {
    const ops = buildQueuedOps();
    if (ops.length === 0) return;
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      // Send in chunks under 48 KB so sendBeacon never hits the 64 KB Chromium cap
      let chunk = [];
      let chunkBytes = 32;
      const sendChunk = (arr) => {
        if (arr.length === 0) return;
        try {
          const blob = new Blob([JSON.stringify({ action: 'batch', ops: arr })], { type: 'application/json' });
          navigator.sendBeacon('/api/storage/save', blob);
        } catch (e) {}
      };
      ops.forEach(op => {
        const sz = JSON.stringify(op).length + 4;
        if (chunk.length > 0 && chunkBytes + sz > 48000) {
          sendChunk(chunk);
          chunk = [];
          chunkBytes = 32;
        }
        chunk.push(op);
        chunkBytes += sz;
      });
      sendChunk(chunk);
    } else {
      try {
        fetch('/api/storage/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({ action: 'batch', ops })
        }).catch(() => {});
      } catch (e) {}
    }
  }

  window.addEventListener('pagehide', flushWithBeaconOnUnload);
  window.addEventListener('beforeunload', flushWithBeaconOnUnload);
  window.flushEdDesktopStorage = flushStorageQueue;

  Storage.prototype.setItem = function(key, value) {
    origSet.call(this, key, value);
    if (this === window.localStorage) {
      pendingOps.set(String(key), { action: 'set', value: String(value) });
      scheduleQueueFlush();
    }
  };

  Storage.prototype.removeItem = function(key) {
    origRemove.call(this, key);
    if (this === window.localStorage) {
      pendingOps.set(String(key), { action: 'remove' });
      scheduleQueueFlush();
    }
  };

  Storage.prototype.clear = function() {
    origClear.call(this);
    if (this === window.localStorage) {
      pendingClear = true;
      pendingOps.clear();
      scheduleQueueFlush();
    }
  };
})();
`;
}

module.exports = {
  ROOT_DIR,
  RENDERER_DIR,
  USERDATA_DIR,
  STORAGE_FILE,
  EXPLORER_CACHE_FILE,
  FLEET_CACHE_FILE,
  TRADE_CACHE_FILE,
  APP_CONFIG_FILE,
  UPLINK_CONFIG_FILE,
  UPLINK_VAULT_FILE,
  UPLINK_QUEUE_FILE,
  DEFAULT_ED_JOURNAL_DIR,
  get ED_JOURNAL_DIR() { return activeJournalDir; },
  getJournalDir,
  setJournalDir,
  loadAppConfig,
  saveAppConfig,
  safeReadJson,
  writeJsonAtomicSync,
  getSortedJournalFiles,
  updatePersistentStore,
  flushStorageNow,
  buildStorageInitScript
};