// server.js
// Modular HTTP Router for Elite Dangerous Command Center
// Backend engines: storage, fleet_engine, explorer_engine, records_engine, journal_parser, edsm_engine, spansh_engine, setup_engine, updater_engine, uplink_service
// Unified (CC-13 + CC-14 + CC-15 + CC-18): Embeddable inside Electron main.js AND 100% standalone-compatible via `node server.js`.

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const {
  RENDERER_DIR,
  USERDATA_DIR,
  STORAGE_FILE,
  EXPLORER_CACHE_FILE,
  FLEET_CACHE_FILE,
  getJournalDir,
  getSortedJournalFiles,
  updatePersistentStore,
  flushStorageNow,
  buildStorageInitScript
} = require('./backend/storage');

const {
  syncAllFleetJournals,
  getOwnedFleetList,
  getFleetCache,
  flushFleetCacheNow
} = require('./backend/fleet_engine');

const {
  syncAllHistoricalJournals,
  getLedgerSummary,
  getSystemDetail,
  updateSystemFlags,
  bulkCleanupUnsoldSystems,
  flushExplorerCacheNow,
  getExplorerCache,
  getLedgerVersion
} = require('./backend/explorer_engine');

const {
  computeCareerRecords
} = require('./backend/records_engine');

const {
  buildTelemetryPayload,
  invalidateJournalCache,
  registerLiveJournalListener
} = require('./backend/journal_parser');

const {
  lookupSystemEdsm
} = require('./backend/edsm_engine');

const {
  searchSpanshSystems,
  submitNeutronRoute,
  submitGalaxyRoute,
  pollSpanshJob,
  writeSystemClipboard
} = require('./backend/spansh_engine');

const {
  inspectJournalDir,
  getSetupStatus,
  completeSetup,
  openWindowsFolderDialog
} = require('./backend/setup_engine');

const {
  getUpdaterState,
  checkForUpdates,
  downloadUpdate,
  quitAndInstallUpdate,
  updateUpdaterConfig,
  scheduleBackgroundChecks,
  stopUpdaterTimers
} = require('./backend/updater_engine');

const {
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
} = require('./backend/uplink_service');

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 3847;
const RESOLVED_RENDERER_DIR = path.resolve(RENDERER_DIR);
const WINDOW_POS_FILE = path.join(USERDATA_DIR, 'window_pos.ini');
const TOGGLE_FS_VBS = path.join(USERDATA_DIR, 'toggle_fs.vbs');
const MAX_JSON_BODY_BYTES = 2 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg'
};

let activeServer = null;
let activeServerHost = DEFAULT_HOST;
let activeServerPort = DEFAULT_PORT;
let runtimeHooks = {
  isElectron: false,
  appVersion: '0.9.0-beta.2',
  onShutdown: null,
  onToggleFullscreen: null,
  onSaveWindowPrefs: null,
  onClipboard: null
};

function sanitizeDebugString(input) {
  let out = String(input ?? '');
  if (!out) return out;
  try {
    const jDir = getJournalDir();
    if (jDir) out = out.split(jDir).join('<JOURNAL_DIR>');
  } catch (e) {}
  if (USERDATA_DIR) out = out.split(USERDATA_DIR).join('<USERDATA_DIR>');
  try {
    const home = os.homedir();
    if (home && home.length >= 3) {
      out = out.split(home).join('<USERPROFILE>');
    }
  } catch (e) {}
  try {
    const secrets = getUplinkSecretValues();
    if (Array.isArray(secrets)) {
      secrets.forEach(sec => {
        if (sec) out = out.split(sec).join('<REDACTED_KEY>');
      });
    }
  } catch (e) {}
  out = out.replace(/[A-Za-z]:[\\/]Users[\\/][^\\/\s"']+/gi, '<USERPROFILE>');
  return out;
}

function installServerDebugCapture() {
  if (global._edServerDebugCaptureReady) return;
  global._edServerDebugCaptureReady = true;
  global._edServerDebugLogs = global._edServerDebugLogs || [];
  const pushEntry = (level, args) => {
    try {
      const msg = args.map(a => (a instanceof Error ? (a.stack || a.message) : (typeof a === 'object' ? JSON.stringify(a) : String(a)))).join(' ');
      global._edServerDebugLogs.push({ ts: new Date().toISOString(), level, message: sanitizeDebugString(msg).slice(0, 600) });
      if (global._edServerDebugLogs.length > 50) global._edServerDebugLogs.shift();
    } catch (e) {}
  };
  const origErr = console.error.bind(console);
  const origWarn = console.warn.bind(console);
  console.error = (...args) => { pushEntry('ERROR', args); return origErr(...args); };
  console.warn = (...args) => { pushEntry('WARN', args); return origWarn(...args); };
  process.on('unhandledRejection', (reason) => { pushEntry('REJECTION', [reason]); });
}
installServerDebugCapture();

function buildServerDebugReport() {
  const jDir = getJournalDir();
  const jExists = fs.existsSync(jDir);
  const jFiles = jExists ? getSortedJournalFiles() : [];
  let latestJournalName = '';
  let latestJournalSizeKB = 0;
  if (jFiles.length > 0) {
    const cands = [jFiles[0], jFiles[jFiles.length - 1]];
    let bestMt = -1;
    cands.forEach(c => {
      try {
        const rawC = typeof c === 'string' ? c : (c ? (c.fullPath ? c.fullPath : (c.path ? c.path : (c.file ? c.file : (c.name ? c.name : '')))) : '');
        if (!rawC) return;
        const fullJ = path.isAbsolute(rawC) ? rawC : path.join(jDir, rawC);
        if (fs.existsSync(fullJ)) {
          const st = fs.statSync(fullJ);
          if (st.mtimeMs > bestMt) {
            bestMt = st.mtimeMs;
            latestJournalName = path.basename(fullJ);
            latestJournalSizeKB = Math.round((st.size / 1024) * 10) / 10;
          }
        }
      } catch (e) {}
    });
  }
  let statusJsonExists = false;
  let statusJsonAgeSec = null;
  try {
    const stPath = path.join(jDir, 'Status.json');
    if (fs.existsSync(stPath)) {
      statusJsonExists = true;
      statusJsonAgeSec = Math.max(0, Math.round((Date.now() - fs.statSync(stPath).mtimeMs) / 1000));
    }
  } catch (e) {}
  let ttsDiskCacheFiles = 0;
  try {
    const ttsDir = path.join(USERDATA_DIR, 'tts_cache');
    if (fs.existsSync(ttsDir)) {
      ttsDiskCacheFiles = fs.readdirSync(ttsDir).filter(f => f.endsWith('.mp3')).length;
    }
  } catch (e) {}
  const ec = getExplorerCache() || {};
  const fc = getFleetCache() || {};
  const upd = getUpdaterState() || {};
  let telemetryHealth = { ok: false };
  try {
    const tp = buildTelemetryPayload() || {};
    const st = tp.status || {};
    const jn = tp.journal || {};
    const ex = tp.explorer || {};
    const bodies = Array.isArray(ex.bodies) ? ex.bodies : [];
    telemetryHealth = {
      ok: true,
      hasStatus: Object.keys(st).length > 0,
      statusFlags: Number(st.Flags || 0),
      statusFlags2: Number(st.Flags2 || 0),
      hasFuelReading: !!(st.Fuel && st.Fuel.FuelMain !== undefined),
      shipModel: jn.shipModel || 'unknown',
      isDocked: !!jn.isDocked,
      activeMissions: Number(jn.activeMissionCount || 0),
      systemBodyCount: Number(ex.bodyCount || 0),
      discoveredBodies: bodies.length,
      bioBodies: bodies.filter(b => Number(b.bioSignals || 0) > 0).length,
      activeOrganics: Array.isArray(ex.organics?.active) ? ex.organics.active.length : 0,
      spaceSignals: Array.isArray(ex.signals) ? ex.signals.length : 0
    };
  } catch (err) {
    telemetryHealth = { ok: false, error: sanitizeDebugString(err && err.message ? err.message : String(err)) };
  }
  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    app: {
      version: runtimeHooks.appVersion || '0.9.0-beta.2',
      mode: runtimeHooks.isElectron ? 'Electron Desktop App' : 'Standalone Node Server',
      platform: process.platform,
      arch: process.arch,
      osRelease: os.release(),
      nodeVersion: process.version,
      electronVersion: process.versions.electron || null,
      uptimeSec: Math.round(process.uptime())
    },
    pathsAndFiles: {
      journalDirExists: jExists,
      journalFileCount: jFiles.length,
      latestJournalFile: latestJournalName || null,
      latestJournalSizeKB,
      statusJsonExists,
      statusJsonAgeSec,
      storageFileExists: fs.existsSync(STORAGE_FILE),
      explorerCacheExists: fs.existsSync(EXPLORER_CACHE_FILE),
      fleetCacheExists: fs.existsSync(FLEET_CACHE_FILE),
      ttsDiskCacheFiles
    },
    caches: {
      explorerSystems: Object.keys(ec.systems || {}).length,
      explorerProcessedFiles: Object.keys(ec.processedFiles || {}).length,
      ledgerVersion: getLedgerVersion(),
      fleetShips: getOwnedFleetList().length,
      activeShipId: fc.activeShipId ?? null
    },
    updater: {
      status: upd.status || 'idle',
      currentVersion: upd.currentVersion || '',
      latestVersion: upd.latestVersion || '',
      mode: upd.mode || '',
      canAutoInstall: !!upd.canAutoInstall,
      repo: upd.repo || '',
      autoCheck: !!upd.autoCheck,
      allowPrerelease: !!upd.allowPrerelease,
      lastCheckedAt: upd.lastCheckedAt || '',
      error: sanitizeDebugString(upd.error || '')
    },
    uplink: getUplinkDebugSummary(),
    telemetryHealth,
    recentServerLogs: Array.isArray(global._edServerDebugLogs) ? global._edServerDebugLogs.slice(-40) : []
  };
}

function flushAllCaches() {
  try { flushExplorerCacheNow(); } catch (e) {}
  try { flushFleetCacheNow(); } catch (e) {}
  try { flushUplinkStateNow(); } catch (e) {}
  try { flushStorageNow(); } catch (e) {}
}

function saveWindowPosIni(x, y, fullscreen = 1) {
  const nx = Math.round(Number(x));
  const ny = Math.round(Number(y));
  if (Number.isNaN(nx) || Number.isNaN(ny)) return false;
  const fsFlag = fullscreen === 0 || fullscreen === false ? 0 : 1;
  const content = `X=${nx}\r\nY=${ny}\r\nFULLSCREEN=${fsFlag}\r\n`;
  fs.writeFileSync(WINDOW_POS_FILE, content, 'utf8');
  return true;
}

function triggerNativeF11Toggle(callback) {
  if (typeof runtimeHooks.onToggleFullscreen === 'function') {
    try {
      const ok = runtimeHooks.onToggleFullscreen();
      if (typeof callback === 'function') callback(ok === false ? new Error('Fullscreen toggle unavailable') : null);
      return;
    } catch (err) {
      if (typeof callback === 'function') callback(err);
      return;
    }
  }
  try {
    if (!fs.existsSync(TOGGLE_FS_VBS)) {
      fs.writeFileSync(TOGGLE_FS_VBS, 'CreateObject("WScript.Shell").SendKeys "{F11}"\r\n', 'utf8');
    }
    execFile('wscript.exe', [TOGGLE_FS_VBS], { windowsHide: true }, (err) => {
      if (typeof callback === 'function') callback(err);
    });
  } catch (err) {
    if (typeof callback === 'function') callback(err);
  }
}

function readJsonBody(req, callback) {
  let body = '';
  let bytes = 0;
  let settled = false;
  const finish = (err, data) => {
    if (settled) return;
    settled = true;
    callback(err, data);
  };

  req.on('error', err => finish(err, null));
  req.on('data', chunk => {
    if (settled) return;
    bytes += Buffer.byteLength(chunk);
    if (bytes > MAX_JSON_BODY_BYTES) {
      finish(new Error('Request payload too large'), null);
      try { req.destroy(); } catch (e) {}
      return;
    }
    body += chunk;
  });
  req.on('end', () => {
    if (settled) return;
    try {
      finish(null, JSON.parse(body || '{}'));
    } catch (err) {
      finish(err, null);
    }
  });
}

function handleHttpRequest(req, res) {
  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', `http://${activeServerHost}:${activeServerPort}`);
  } catch (urlErr) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }
  const cleanUrl = parsedUrl.pathname;

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (cleanUrl === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Edge Neural & Cloud TTS Engine (serialized fresh sockets, SSML-safe, buffered delivery, RAM + disk cache)
  const _crypto = require('crypto');
  const TTS_DISK_CACHE_DIR = path.join(USERDATA_DIR, 'tts_cache');
  const TTS_RAM_LIMIT = 120;
  const TTS_DISK_LIMIT = 260;
  const TTS_MIN_VALID_BYTES = 256;

  if (!global._edTtsEngineInit) {
    global._edTtsEngineInit = true;
    global._edTtsCache = global._edTtsCache || new Map();
    global._edTtsLiveQueue = [];
    global._edTtsBgQueue = [];
    global._edTtsWorkerBusy = false;

    try { fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true }); } catch (_) {}

    global._edTtsDiskFile = (cacheKey) => {
      const h = _crypto.createHash('sha1').update(cacheKey).digest('hex');
      return path.join(TTS_DISK_CACHE_DIR, h + '.mp3');
    };

    global._edTtsReadCache = (cacheKey) => {
      if (global._edTtsCache.has(cacheKey)) {
        const memBuf = global._edTtsCache.get(cacheKey);
        if (memBuf && memBuf.length >= TTS_MIN_VALID_BYTES) return memBuf;
        global._edTtsCache.delete(cacheKey);
      }
      try {
        const fp = global._edTtsDiskFile(cacheKey);
        if (fs.existsSync(fp)) {
          const buf = fs.readFileSync(fp);
          if (buf && buf.length >= TTS_MIN_VALID_BYTES) {
            if (global._edTtsCache.size >= TTS_RAM_LIMIT) {
              global._edTtsCache.delete(global._edTtsCache.keys().next().value);
            }
            global._edTtsCache.set(cacheKey, buf);
            return buf;
          }
          try { fs.unlinkSync(fp); } catch (_) {}
        }
      } catch (_) {}
      return null;
    };

    global._edTtsWriteCache = (cacheKey, buf) => {
      if (!buf || buf.length < TTS_MIN_VALID_BYTES) return;
      if (global._edTtsCache.size >= TTS_RAM_LIMIT) {
        global._edTtsCache.delete(global._edTtsCache.keys().next().value);
      }
      global._edTtsCache.set(cacheKey, buf);
      try {
        fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
        const fp = global._edTtsDiskFile(cacheKey);
        fs.writeFile(fp, buf, () => {
          fs.readdir(TTS_DISK_CACHE_DIR, (err, files) => {
            if (err || !Array.isArray(files) || files.length <= TTS_DISK_LIMIT) return;
            const mp3s = files.filter(f => f.endsWith('.mp3')).map(f => {
              const full = path.join(TTS_DISK_CACHE_DIR, f);
              try { return { full, mt: fs.statSync(full).mtimeMs }; } catch (_) { return null; }
            }).filter(Boolean).sort((a, b) => a.mt - b.mt);
            const drop = mp3s.slice(0, Math.max(0, mp3s.length - TTS_DISK_LIMIT));
            drop.forEach(d => { try { fs.unlinkSync(d.full); } catch (_) {} });
          });
        });
      } catch (_) {}
    };

    global._edSanitizeEdgeText = (text) => {
      return String(text || '')
        .replace(/[\x00-\x1F\x7F]/g, ' ')
        .replace(/[“”„"]/g, ' ')
        .replace(/[‘’\x60]/g, "'")
        .replace(/&/g, ' and ')
        .replace(/[<>]/g, ' ')
        .replace(/[•·▪●★☆◆◇►▶→←↑↓✓✔✗✘]/g, ', ')
        .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
    };

    global._edSplitEdgeSegments = (text, maxChars = 320) => {
      const clean = global._edSanitizeEdgeText(text);
      if (!clean) return [];
      if (clean.length <= maxChars) return [clean];
      const parts = clean.match(/[^.!?]+[.!?]*/g) || [clean];
      const segs = [];
      let cur = '';
      for (let i = 0; i < parts.length; i++) {
        let p = parts[i].trim();
        if (!p) continue;
        if (p.length > maxChars) {
          const words = p.split(/\s+/);
          for (let w = 0; w < words.length; w++) {
            const nextW = cur ? (cur + ' ' + words[w]) : words[w];
            if (nextW.length > maxChars && cur) {
              segs.push(cur);
              cur = words[w];
            } else {
              cur = nextW;
            }
          }
          continue;
        }
        const next = cur ? (cur + ' ' + p) : p;
        if (next.length > maxChars && cur) {
          segs.push(cur);
          cur = p;
        } else {
          cur = next;
        }
      }
      if (cur) segs.push(cur);
      return segs;
    };

    global._edDrainTtsQueue = () => {
      if (global._edTtsWorkerBusy) return;
      const job = global._edTtsLiveQueue.length > 0
        ? global._edTtsLiveQueue.shift()
        : global._edTtsBgQueue.shift();
      if (!job) return;
      global._edTtsWorkerBusy = true;
      Promise.resolve()
        .then(() => job.fn())
        .then((res) => job.resolve(res))
        .catch((err) => job.reject(err))
        .finally(() => {
          global._edTtsWorkerBusy = false;
          const delay = global._edTtsLiveQueue.length > 0 ? 30 : 350;
          setTimeout(() => global._edDrainTtsQueue(), delay);
        });
    };

    global._edEnqueueEdgeTask = (fn, highPriority = true) => {
      return new Promise((resolve, reject) => {
        const job = { fn, resolve, reject };
        if (highPriority) global._edTtsLiveQueue.push(job);
        else global._edTtsBgQueue.push(job);
        global._edDrainTtsQueue();
      });
    };

    global._edSynthesizeSingleSegment = async (voiceId, segText, timeoutMs = 15000, maxAttempts = 3) => {
      const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
      let lastErr = null;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        let tts = null;
        try {
          tts = new MsEdgeTTS();
          await tts.setMetadata(voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
          const out = tts.toStream(segText);
          if (out && out.metadataStream && typeof out.metadataStream.on === 'function') {
            out.metadataStream.on('error', () => {});
          }
          const stream = (out && out.audioStream) ? out.audioStream : out;
          const chunks = [];
          await new Promise((resolve, reject) => {
            let settled = false;
            let endedCleanly = false;
            const finish = (err) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              if (err) reject(err);
              else resolve();
            };
            const timer = setTimeout(() => finish(new Error('Edge TTS timeout')), timeoutMs);
            stream.on('data', (c) => {
              if (c && c.length) chunks.push(c);
            });
            stream.on('end', () => {
              endedCleanly = true;
              finish(null);
            });
            stream.on('close', () => {
              if (!endedCleanly) finish(new Error('Edge TTS stream closed prematurely'));
            });
            stream.on('error', (err) => {
              finish(err || new Error('Edge TTS stream error'));
            });
          });

          const buf = Buffer.concat(chunks);
          if (buf.length < TTS_MIN_VALID_BYTES) {
            throw new Error('Incomplete Edge TTS audio (' + buf.length + ' bytes)');
          }
          return buf;
        } catch (err) {
          lastErr = err;
          if (attempt < maxAttempts) {
            await new Promise(r => setTimeout(r, attempt === 1 ? 220 : 550));
          }
        } finally {
          try { if (tts && typeof tts.close === 'function') tts.close(); } catch (_) {}
        }
      }
      throw lastErr || new Error('Edge TTS failed');
    };

    global._edSynthesizeEdgeToBuffer = (voiceId, text, opts = {}) => {
      const highPriority = opts.highPriority !== false;
      const timeoutMs = Number(opts.timeoutMs || 6500);
      const maxAttempts = Number(opts.maxAttempts || 3);
      const segs = global._edSplitEdgeSegments(text, 320);
      if (segs.length === 0) return Promise.reject(new Error('Empty Edge TTS text'));

      return global._edEnqueueEdgeTask(async () => {
        const partBuffers = [];
        for (let i = 0; i < segs.length; i++) {
          const b = await global._edSynthesizeSingleSegment(voiceId, segs[i], timeoutMs, maxAttempts);
          partBuffers.push(b);
        }
        return partBuffers.length === 1 ? partBuffers[0] : Buffer.concat(partBuffers);
      }, highPriority);
    };
  }

  if (!global._edQueueTtsBackgroundFill) {
    global._edTtsBgActive = new Set();
    global._edQueueTtsBackgroundFill = (voiceId, list) => {
      const v = String(voiceId || 'en-GB-RyanNeural').replace(/[^a-zA-Z0-9-]/g, '') || 'en-GB-RyanNeural';
      const items = (Array.isArray(list) ? list : [])
        .map(p => String(p || '').trim().slice(0, 950))
        .filter(Boolean)
        .slice(0, 16);
      if (items.length === 0 || global._edTtsBgActive.has(v)) return;
      global._edTtsBgActive.add(v);

      (async () => {
        try {
          for (let i = 0; i < items.length; i++) {
            const phrase = items[i];
            const cKey = 'edge|' + v + '|' + phrase;
            if (global._edTtsReadCache(cKey)) continue;
            try {
              const buf = await global._edSynthesizeEdgeToBuffer(v, phrase, { highPriority: false, timeoutMs: 15000, maxAttempts: 2 });
              if (buf && buf.length >= TTS_MIN_VALID_BYTES) {
                global._edTtsWriteCache(cKey, buf);
              }
            } catch (_) {
              break;
            }
            await new Promise(r => setTimeout(r, 450));
          }
        } finally {
          global._edTtsBgActive.delete(v);
        }
      })();
    };
  }

  if (cleanUrl === '/api/tts/prewarm' && req.method === 'POST') {
    readJsonBody(req, async (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: false, error: err.message }));
      }
      const voice = String(payload?.voice || 'en-GB-RyanNeural').replace(/[^a-zA-Z0-9-]/g, '') || 'en-GB-RyanNeural';
      const allPhrases = [
        ...(Array.isArray(payload?.priorityPhrases) ? payload.priorityPhrases : []),
        ...(Array.isArray(payload?.backgroundPhrases) ? payload.backgroundPhrases : []),
        ...((!payload?.priorityPhrases && !payload?.backgroundPhrases && Array.isArray(payload?.phrases)) ? payload.phrases : [])
      ];
      let cachedCount = 0;
      const missing = [];
      for (let i = 0; i < allPhrases.length; i++) {
        const phrase = String(allPhrases[i] || '').trim().slice(0, 950);
        if (!phrase) continue;
        if (global._edTtsReadCache('edge|' + voice + '|' + phrase)) cachedCount++;
        else missing.push(phrase);
      }

      if (missing.length > 0) {
        setTimeout(() => { global._edQueueTtsBackgroundFill(voice, missing); }, 800);
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, voice, warmed: true, cachedCount, generatedCount: 0, queuedBackground: missing.length }));
    });
    return;
  }

  if (cleanUrl === '/api/tts' && req.method === 'GET') {
    const _https = require('https');
    const ttsUrl = new URL(req.url, 'http://localhost');
    const engine = (ttsUrl.searchParams.get('engine') || 'edge').toLowerCase();
    const maxLen = engine === 'edge' ? 1000 : 200;
    const q = (ttsUrl.searchParams.get('q') || '').trim().slice(0, maxLen);
    const tl = (ttsUrl.searchParams.get('tl') || 'en-GB').replace(/[^a-zA-Z0-9-]/g, '') || 'en-GB';
    const voice = (ttsUrl.searchParams.get('voice') || 'en-GB-RyanNeural').replace(/[^a-zA-Z0-9-]/g, '');
    if (!q) { res.writeHead(400); return res.end('Missing text'); }

    const cacheKey = engine + '|' + (engine === 'edge' ? voice : tl) + '|' + q;
    const cachedBuf = global._edTtsReadCache(cacheKey);
    if (cachedBuf) {
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': cachedBuf.length, 'Cache-Control': 'public, max-age=3600' });
      return res.end(cachedBuf);
    }

    if (engine === 'edge' && voice) {
      (async () => {
        try {
          const buf = await global._edSynthesizeEdgeToBuffer(voice, q, { highPriority: true, timeoutMs: 15000, maxAttempts: 3 });
          global._edTtsWriteCache(cacheKey, buf);
          if (!res.headersSent && !res.writableEnded) {
            res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=3600' });
            res.end(buf);
          }
        } catch (err) {
          const preview = q.slice(0, 80);
          console.warn('[TTS] Edge synthesis failed after 3 tries (' + voice + ', len=' + q.length + ', "' + preview + '"):', err && err.message ? err.message : String(err));
          if (!res.headersSent && !res.writableEnded) {
            res.writeHead(502);
            res.end('Edge TTS failed');
          }
        }
      })();
      return;
    }

    const fetchTts = (targetUrl, hops) => {
      const r = _https.get(targetUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
          'Referer': 'https://translate.google.com/'
        }
      }, (up) => {
        if (up.statusCode >= 300 && up.statusCode < 400 && up.headers.location && hops < 2) {
          up.resume();
          return fetchTts(up.headers.location, hops + 1);
        }
        if (up.statusCode !== 200) {
          up.resume();
          if (!res.headersSent) { res.writeHead(502); res.end('TTS upstream ' + up.statusCode); }
          return;
        }
        const chunks = [];
        up.on('data', (c) => chunks.push(c));
        up.on('end', () => {
          const buf = Buffer.concat(chunks);
          if (buf.length >= TTS_MIN_VALID_BYTES) global._edTtsWriteCache(cacheKey, buf);
          if (!res.headersSent) {
            res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=3600' });
            res.end(buf);
          }
        });
      });
      r.setTimeout(6000, () => {
        r.destroy();
        if (!res.headersSent) { res.writeHead(504); res.end('TTS timeout'); }
      });
      r.on('error', () => {
        if (!res.headersSent) { res.writeHead(502); res.end('TTS error'); }
      });
    };
    const gUrl = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + encodeURIComponent(tl) + '&q=' + encodeURIComponent(q);
    return fetchTts(gUrl, 0);
  }

  // CC-18: Silent Background Community Data Uplink APIs (EDDN / EDSM / Inara / Anti-Snipe Vault)
  if (cleanUrl === '/api/uplink/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      ok: true,
      status: getUplinkStatus(),
      config: getUplinkPublicConfig()
    }));
    return;
  }

  if (cleanUrl === '/api/uplink/config' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      try {
        const result = updateUplinkConfig(payload || {});
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      } catch (cfgErr) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: cfgErr.message }));
      }
    });
    return;
  }

  if (cleanUrl === '/api/uplink/test' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      testUplinkChannel(payload || {})
        .then(result => {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(result));
        })
        .catch(testErr => {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, message: testErr.message || 'Test failed' }));
        });
    });
    return;
  }

  if (cleanUrl === '/api/uplink/release-vault' && req.method === 'POST') {
    try {
      const result = releaseUplinkVault();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
    } catch (vaultErr) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: vaultErr.message }));
    }
    return;
  }

  if (cleanUrl === '/api/app/info' && req.method === 'GET') {
    const jDir = getJournalDir();
    const jExists = fs.existsSync(jDir);
    const jCount = jExists ? getSortedJournalFiles().length : 0;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      ok: true,
      isElectron: !!runtimeHooks.isElectron,
      version: runtimeHooks.appVersion || '0.9.0-beta.2',
      host: activeServerHost,
      port: activeServerPort,
      userDataDir: USERDATA_DIR,
      journalDir: jDir,
      journalExists: jExists,
      journalCount: jCount,
      platform: process.platform
    }));
    return;
  }

  // CC-16: Privacy-Safe Debug Diagnostic Report API
  if (cleanUrl === '/api/debug/report' && req.method === 'GET') {
    try {
      const report = buildServerDebugReport();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(report));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: sanitizeDebugString(err && err.message ? err.message : String(err)) }));
    }
    return;
  }

  // CC-14: First-Run Setup Wizard APIs
  if (cleanUrl === '/api/setup/status' && req.method === 'GET') {
    try {
      const info = getSetupStatus({ isElectron: !!runtimeHooks.isElectron, version: runtimeHooks.appVersion || '0.9.0-beta.2' });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(info));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (cleanUrl === '/api/setup/validate-dir' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      try {
        const stats = inspectJournalDir(payload && payload.journalDir);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, stats }));
      } catch (valErr) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: valErr.message }));
      }
    });
    return;
  }

  if (cleanUrl === '/api/setup/browse-folder' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      openWindowsFolderDialog(payload && payload.initialDir, (dlgErr, chosenPath) => {
        if (dlgErr) {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: dlgErr.message }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, cancelled: !chosenPath, path: chosenPath || '' }));
      });
    });
    return;
  }

  if (cleanUrl === '/api/setup/complete' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      try {
        const result = completeSetup(payload || {}, {
          runtimeInfo: { isElectron: !!runtimeHooks.isElectron, version: runtimeHooks.appVersion || '0.9.0-beta.2' },
          invalidateJournalCache,
          syncAllHistoricalJournals,
          syncAllFleetJournals
        });
        reanchorUplinkFromLatestJournal();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      } catch (saveErr) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: saveErr.message }));
      }
    });
    return;
  }

  // CC-15: Auto-Updater APIs (/api/updater/status, check, download, install, config)
  if (cleanUrl === '/api/updater/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(getUpdaterState()));
    return;
  }

  if (cleanUrl === '/api/updater/check' && req.method === 'POST') {
    checkForUpdates(true)
      .then(st => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(st));
      })
      .catch(err => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ status: 'error', error: err.message }));
      });
    return;
  }

  if (cleanUrl === '/api/updater/download' && req.method === 'POST') {
    downloadUpdate()
      .then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      })
      .catch(err => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (cleanUrl === '/api/updater/install' && req.method === 'POST') {
    quitAndInstallUpdate()
      .then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      })
      .catch(err => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (cleanUrl === '/api/updater/config' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      const result = updateUpdaterConfig(payload || {});
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
    });
    return;
  }

  if (cleanUrl === '/api/shutdown' && req.method === 'POST') {
    stopUpdaterTimers();
    stopUplinkService();
    flushAllCaches();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    if (typeof runtimeHooks.onShutdown === 'function') {
      setTimeout(() => {
        try { runtimeHooks.onShutdown(); } catch (e) {}
      }, 90);
    } else {
      setTimeout(() => process.exit(0), 120);
    }
    return;
  }

  // Window monitor position & native fullscreen toggle API
  if (cleanUrl === '/api/window/prefs' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      try {
        if (typeof runtimeHooks.onSaveWindowPrefs === 'function') {
          runtimeHooks.onSaveWindowPrefs(payload);
        }
        const ok = saveWindowPosIni(payload.x, payload.y, payload.fullscreen);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok }));
      } catch (writeErr) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: writeErr.message }));
      }
    });
    return;
  }

  if (cleanUrl === '/api/window/toggle-fullscreen' && req.method === 'POST') {
    triggerNativeF11Toggle((err) => {
      res.writeHead(err ? 500 : 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: !err, error: err ? err.message : undefined }));
    });
    return;
  }

  // Background Windows Clipboard API
  if (cleanUrl === '/api/clipboard' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      const text = String(payload?.text ?? '');
      if (typeof runtimeHooks.onClipboard === 'function') {
        try {
          runtimeHooks.onClipboard(text);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          return;
        } catch (clipNativeErr) {}
      }
      writeSystemClipboard(text, (clipErr) => {
        res.writeHead(clipErr ? 500 : 200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: !clipErr, error: clipErr ? clipErr.message : undefined }));
      });
    });
    return;
  }

  if (cleanUrl === '/api/storage/init.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(buildStorageInitScript());
    return;
  }

  if (cleanUrl === '/api/storage/save' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      updatePersistentStore(payload);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  // Spansh Route Plotter Proxy APIs
  if (cleanUrl === '/api/spansh/systems' && req.method === 'GET') {
    const q = parsedUrl.searchParams.get('q') || '';
    searchSpanshSystems(q)
      .then(systems => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, systems }));
      })
      .catch(err => {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, systems: [], error: err.message }));
      });
    return;
  }

  if (cleanUrl === '/api/spansh/route' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      const mode = String(payload?.mode || 'neutron').toLowerCase();
      const fn = mode === 'galaxy' ? submitGalaxyRoute : submitNeutronRoute;
      fn(payload || {})
        .then(result => {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(result));
        })
        .catch(apiErr => {
          res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: apiErr.message }));
        });
    });
    return;
  }

  if (cleanUrl === '/api/spansh/results' && req.method === 'GET') {
    const job = parsedUrl.searchParams.get('job') || '';
    const mode = parsedUrl.searchParams.get('mode') || '';
    pollSpanshJob(job, mode)
      .then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      })
      .catch(apiErr => {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, status: 'error', error: apiErr.message }));
      });
    return;
  }

  // Astrogation Proxy API
  if (cleanUrl === '/api/edsm/system' && req.method === 'GET') {
    const sysName = parsedUrl.searchParams.get('name') || '';
    const force = parsedUrl.searchParams.get('refresh') === '1';
    lookupSystemEdsm(sysName, force)
      .then(data => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(data));
      })
      .catch(err => {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, offline: true, error: err.message }));
      });
    return;
  }

  // Fleet API
  if (cleanUrl === '/api/fleet' && req.method === 'GET') {
    const fc = getFleetCache();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      ok: true,
      activeShipId: fc.activeShipId,
      lastSyncMs: fc.lastSyncMs,
      ships: getOwnedFleetList()
    }));
    return;
  }

  if (cleanUrl === '/api/fleet/resync' && req.method === 'POST') {
    try {
      const stats = syncAllFleetJournals(true);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, ...stats, ships: getOwnedFleetList() }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // Explorer & Records API
  if (cleanUrl === '/api/explorer/records' && req.method === 'GET') {
    try {
      const rec = computeCareerRecords();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(rec));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (cleanUrl === '/api/explorer/ledger' && req.method === 'GET') {
    const summary = getLedgerSummary();
    const ec = getExplorerCache();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      ok: true,
      ledgerVersion: getLedgerVersion(),
      historyStats: {
        totalFiles: Object.keys(ec.processedFiles || {}).length,
        totalSystems: summary.totals.totalSystems,
        lastFullSyncMs: ec.lastFullSyncMs || 0
      },
      totals: summary.totals,
      loggedSystems: summary.loggedSystems,
      completedOrganics: summary.completedOrganics
    }));
    return;
  }

  if (cleanUrl === '/api/explorer/resync' && req.method === 'POST') {
    try {
      const stats = syncAllHistoricalJournals(true);
      invalidateJournalCache();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, ...stats, ledgerVersion: getLedgerVersion() }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (cleanUrl === '/api/explorer/system' && req.method === 'GET') {
    const sysName = parsedUrl.searchParams.get('name') || '';
    const detail = getSystemDetail(sysName);
    if (!detail) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'System not found in cache' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, system: detail }));
    return;
  }

  if (cleanUrl === '/api/explorer/system-flag' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      const nextVer = updateSystemFlags(payload);
      if (nextVer === null) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'System not found' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ledgerVersion: nextVer }));
    });
    return;
  }

  // Bulk Cleanup API
  if (cleanUrl === '/api/explorer/bulk-cleanup' && req.method === 'POST') {
    readJsonBody(req, (err, payload) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
        return;
      }
      try {
        const keepSystems = Array.isArray(payload.keepSystems) ? payload.keepSystems : [];
        const result = bulkCleanupUnsoldSystems(keepSystems);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      } catch (cleanupErr) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: cleanupErr.message }));
      }
    });
    return;
  }

  // Live Telemetry API
  if (cleanUrl === '/api/telemetry') {
    try {
      const payload = buildTelemetryPayload();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Static Renderer Files
  let decodedUrl;
  try {
    decodedUrl = decodeURIComponent(cleanUrl);
  } catch (decErr) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }
  const relPath = decodedUrl === '/' ? 'index.html' : decodedUrl.replace(/^\/+/, '');
  const safePath = path.resolve(RESOLVED_RENDERER_DIR, relPath);

  if (safePath !== RESOLVED_RENDERER_DIR && !safePath.startsWith(RESOLVED_RENDERER_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(safePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`404 Not Found: ${relPath}`);
      return;
    }
    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

function startServer(options = {}) {
  if (activeServer && activeServer.listening) {
    return Promise.resolve({
      host: activeServerHost,
      port: activeServerPort,
      url: `http://${activeServerHost}:${activeServerPort}`,
      server: activeServer
    });
  }

  const host = options.host || DEFAULT_HOST;
  const preferredPort = options.port !== undefined ? Number(options.port) : DEFAULT_PORT;
  const allowFallbackPort = options.allowFallbackPort !== false;

  runtimeHooks = {
    isElectron: !!options.isElectron,
    appVersion: options.appVersion || '0.9.0-beta.2',
    onShutdown: typeof options.onShutdown === 'function' ? options.onShutdown : null,
    onToggleFullscreen: typeof options.onToggleFullscreen === 'function' ? options.onToggleFullscreen : null,
    onSaveWindowPrefs: typeof options.onSaveWindowPrefs === 'function' ? options.onSaveWindowPrefs : null,
    onClipboard: typeof options.onClipboard === 'function' ? options.onClipboard : null
  };

  syncAllHistoricalJournals(false);
  syncAllFleetJournals(false);

  // CC-18: Initialize silent background Uplink Service & hook live journal snapshots
  initUplinkService({ appVersion: runtimeHooks.appVersion });
  registerLiveJournalListener(ingestJournalSnapshot);

  return new Promise((resolve, reject) => {
    const srv = http.createServer(handleHttpRequest);
    let retriedFallback = false;

    srv.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && allowFallbackPort && !retriedFallback && preferredPort !== 0) {
        retriedFallback = true;
        console.log(`[SERVER] Port ${preferredPort} in use — binding automatically to a free local port...`);
        srv.listen(0, host);
        return;
      }
      if (err.code === 'EADDRINUSE') {
        console.log(`[SERVER] Port ${preferredPort} is already in use. Close previous node.exe processes first.`);
      } else {
        console.error('[SERVER] Error:', err.message);
      }
      reject(err);
    });

    srv.listen(preferredPort, host, () => {
      const addr = srv.address();
      activeServer = srv;
      activeServerHost = host;
      activeServerPort = (addr && typeof addr === 'object') ? addr.port : preferredPort;

      // Schedule silent GitHub Releases check in standalone mode (Electron calls attachElectronAutoUpdater)
      if (!runtimeHooks.isElectron) {
        scheduleBackgroundChecks();
      }

      const ec = getExplorerCache();
      const totalSys = Object.keys(ec.systems || {}).length;
      const totalShips = getOwnedFleetList().length;
      const jDir = getJournalDir();

      console.log(`==================================================`);
      console.log(` ED COMMAND CENTER ACTIVE on http://${activeServerHost}:${activeServerPort}`);
      console.log(` Mode: ${runtimeHooks.isElectron ? 'Electron Desktop App' : 'Standalone Node Server'}`);
      console.log(` Journals: ${jDir}`);
      console.log(` Userdata: ${USERDATA_DIR}`);
      console.log(` Storage: ${STORAGE_FILE}`);
      console.log(` Explorer Cache: ${EXPLORER_CACHE_FILE} (${totalSys} systems)`);
      console.log(` Fleet Cache: ${FLEET_CACHE_FILE} (${totalShips} ships)`);
      console.log(` Setup, Updater & Uplink: Enabled (/api/setup/* + /api/updater/* + /api/uplink/*)`);
      console.log(`==================================================`);

      resolve({
        host: activeServerHost,
        port: activeServerPort,
        url: `http://${activeServerHost}:${activeServerPort}`,
        server: srv
      });
    });
  });
}

function stopServer() {
  stopUpdaterTimers();
  stopUplinkService();
  flushAllCaches();
  return new Promise((resolve) => {
    if (!activeServer) {
      resolve();
      return;
    }
    const srv = activeServer;
    activeServer = null;
    try {
      srv.close(() => resolve());
      setTimeout(resolve, 400);
    } catch (e) {
      resolve();
    }
  });
}

function getServerInfo() {
  return {
    running: !!(activeServer && activeServer.listening),
    host: activeServerHost,
    port: activeServerPort,
    url: `http://${activeServerHost}:${activeServerPort}`,
    isElectron: !!runtimeHooks.isElectron
  };
}

if (require.main === module) {
  process.on('SIGINT', () => {
    stopUpdaterTimers();
    stopUplinkService();
    flushAllCaches();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    stopUpdaterTimers();
    stopUplinkService();
    flushAllCaches();
    process.exit(0);
  });
  startServer({ host: DEFAULT_HOST, port: DEFAULT_PORT, allowFallbackPort: false }).catch(() => {
    process.exit(1);
  });
}

module.exports = {
  startServer,
  stopServer,
  flushAllCaches,
  getServerInfo
};