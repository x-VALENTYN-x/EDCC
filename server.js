// server.js
// Modular HTTP Router for Elite Dangerous Command Center
// Backend engines: storage, fleet_engine, explorer_engine, records_engine, journal_parser, edsm_engine, spansh_engine, setup_engine, updater_engine
// Unified (CC-13 + CC-14 + CC-15): Embeddable inside Electron main.js AND 100% standalone-compatible via `node server.js`.

const http = require('http');
const fs = require('fs');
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
  invalidateJournalCache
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
  appVersion: '0.9.0-alpha.1',
  onShutdown: null,
  onToggleFullscreen: null,
  onSaveWindowPrefs: null,
  onClipboard: null
};

function flushAllCaches() {
  try { flushExplorerCacheNow(); } catch (e) {}
  try { flushFleetCacheNow(); } catch (e) {}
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

  // Runtime environment & path diagnostics
  // Google TTS proxy for Electron COVAS (with in-memory cache + offline fallback)
if (!global._edPrewarmRyan) {
  global._edPrewarmRyan = async () => {
    if (global._edWarmRyanLock || (global._edWarmRyan && (Date.now() - global._edWarmRyan.ts) < 18000)) return;
    global._edWarmRyanLock = true;
    try {
      const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
      const t = new MsEdgeTTS();
      await t.setMetadata('en-GB-RyanNeural', OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      global._edWarmRyan = { tts: t, ts: Date.now() };
    } catch (_) {}
    global._edWarmRyanLock = false;
  };
  setTimeout(() => { global._edPrewarmRyan(); }, 500);
}
if (cleanUrl === '/api/tts' && req.method === 'GET') {
  const _https = require('https');
  const ttsUrl = new URL(req.url, 'http://localhost');
  const engine = (ttsUrl.searchParams.get('engine') || 'google').toLowerCase();
  const q = (ttsUrl.searchParams.get('q') || '').trim().slice(0, 200);
  const tl = (ttsUrl.searchParams.get('tl') || 'en-GB').replace(/[^a-zA-Z0-9-]/g, '') || 'en-GB';
  const voice = (ttsUrl.searchParams.get('voice') || '').replace(/[^a-zA-Z0-9-]/g, '');
  if (!q) { res.writeHead(400); return res.end('Missing text'); }
  global._edTtsCache = global._edTtsCache || new Map();
  const cacheKey = engine + '|' + (engine === 'edge' ? voice : tl) + '|' + q;
  if (global._edTtsCache.has(cacheKey)) {
    const buf = global._edTtsCache.get(cacheKey);
    res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=3600' });
    return res.end(buf);
  }
  if (engine === 'edge' && voice) {
    let MsEdgeTTS, OUTPUT_FORMAT;
    try {
      ({ MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts'));
    } catch (e) {
      res.writeHead(503); return res.end('msedge-tts not installed');
    }
    (async () => {
      let tts = null;
      try {
        if (voice === 'en-GB-RyanNeural' && global._edWarmRyan && (Date.now() - global._edWarmRyan.ts) < 20000) {
          tts = global._edWarmRyan.tts;
          global._edWarmRyan = null;
          setTimeout(() => { if (global._edPrewarmRyan) global._edPrewarmRyan(); }, 250);
        } else {
          tts = new MsEdgeTTS();
          await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        }
        const safeQ = q.replace(/&/g, ' and ').replace(/[<>]/g, ' ');
        const out = tts.toStream(safeQ);
        const stream = (out && out.audioStream) ? out.audioStream : out;
        const chunks = [];
        let headersWritten = false;
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Edge TTS timeout')), 10000);
          stream.on('data', (c) => {
            chunks.push(c);
            if (!headersWritten && !res.headersSent) {
              headersWritten = true;
              res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-cache' });
            }
            if (headersWritten && !res.writableEnded) res.write(c);
          });
          stream.on('end', () => { clearTimeout(timer); resolve(); });
          stream.on('error', (err) => { clearTimeout(timer); reject(err); });
        });
        const buf = Buffer.concat(chunks);
        if (buf.length) {
          if (global._edTtsCache.size >= 80) {
            global._edTtsCache.delete(global._edTtsCache.keys().next().value);
          }
          global._edTtsCache.set(cacheKey, buf);
        }
        if (headersWritten && !res.writableEnded) res.end();
        else if (!res.headersSent) { res.writeHead(502); res.end('Empty Edge TTS audio'); }
      } catch (err) {
        if (!res.headersSent) { res.writeHead(502); res.end('Edge TTS failed'); }
        else if (!res.writableEnded) res.end();
      } finally {
        try { if (tts && typeof tts.close === 'function') tts.close(); } catch (_) {}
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
        if (global._edTtsCache.size >= 80) {
          global._edTtsCache.delete(global._edTtsCache.keys().next().value);
        }
        global._edTtsCache.set(cacheKey, buf);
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

if (cleanUrl === '/api/app/info' && req.method === 'GET') {
    const jDir = getJournalDir();
    const jExists = fs.existsSync(jDir);
    const jCount = jExists ? getSortedJournalFiles().length : 0;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      ok: true,
      isElectron: !!runtimeHooks.isElectron,
      version: runtimeHooks.appVersion || '0.9.0-alpha.1',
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

  // CC-14: First-Run Setup Wizard APIs
  if (cleanUrl === '/api/setup/status' && req.method === 'GET') {
    try {
      const info = getSetupStatus({ isElectron: !!runtimeHooks.isElectron, version: runtimeHooks.appVersion || '0.9.0-alpha.1' });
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
          runtimeInfo: { isElectron: !!runtimeHooks.isElectron, version: runtimeHooks.appVersion || '0.9.0-alpha.1' },
          invalidateJournalCache,
          syncAllHistoricalJournals,
          syncAllFleetJournals
        });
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
    appVersion: options.appVersion || '0.9.0-alpha.1',
    onShutdown: typeof options.onShutdown === 'function' ? options.onShutdown : null,
    onToggleFullscreen: typeof options.onToggleFullscreen === 'function' ? options.onToggleFullscreen : null,
    onSaveWindowPrefs: typeof options.onSaveWindowPrefs === 'function' ? options.onSaveWindowPrefs : null,
    onClipboard: typeof options.onClipboard === 'function' ? options.onClipboard : null
  };

  syncAllHistoricalJournals(false);
  syncAllFleetJournals(false);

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
      console.log(` Setup & Updater: Enabled (/api/setup/* + /api/updater/*)`);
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
    flushAllCaches();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    stopUpdaterTimers();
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
