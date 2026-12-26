// backend/updater_engine.js
// CC-15: Unified Auto-Updater & GitHub Releases Engine
// - Packaged Electron NSIS: uses electron-updater for silent background checks, in-app download progress & 1-click Quit & Install
// - Classic Standalone Node / Unpacked / Portable: queries GitHub Releases API (HTTPS) and provides release notes + direct installer link
// - Persists GitHub repository ("owner/repo"), autoCheck and allowPrerelease in app_config.json

const fs = require('fs');
const path = require('path');
const https = require('https');

const { loadAppConfig, saveAppConfig } = require('./storage');

const DEFAULT_VERSION = '0.9.0-alpha.2';
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

let electronAutoUpdater = null;
let electronHooks = {
  isElectron: false,
  isPackaged: false,
  isPortable: false,
  appVersion: DEFAULT_VERSION,
  onBeforeInstall: null,
  onStateBroadcast: null
};

let periodicTimer = null;
let initialTimer = null;

function readPackageMeta() {
  try {
    const pkgPath = path.join(__dirname, '..', 'package.json');
    if (!fs.existsSync(pkgPath)) return {};
    return JSON.parse(fs.readFileSync(pkgPath, 'utf8')) || {};
  } catch (e) {
    return {};
  }
}

function getDefaultRepoFromPackage() {
  const pkg = readPackageMeta();
  const pub = Array.isArray(pkg?.build?.publish)
    ? pkg.build.publish[0]
    : (pkg?.build?.publish || null);
  if (pub && pub.owner && pub.repo) {
    const owner = String(pub.owner).trim();
    const repo = String(pub.repo).trim();
    if (owner && repo && !/^YOUR_GITHUB/i.test(owner)) {
      return `${owner}/${repo}`;
    }
  }
  return '';
}

function getCurrentAppVersion() {
  if (electronHooks.appVersion && electronHooks.appVersion !== DEFAULT_VERSION) {
    return electronHooks.appVersion;
  }
  const pkg = readPackageMeta();
  return String(pkg.version || electronHooks.appVersion || DEFAULT_VERSION).trim();
}

function sanitizeRepoSlug(raw) {
  let clean = String(raw || '').trim();
  clean = clean.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  if (!clean) return '';
  if (/^YOUR_GITHUB/i.test(clean)) return '';
  const parts = clean.split('/').filter(Boolean);
  if (parts.length !== 2) return '';
  if (!/^[a-zA-Z0-9_.-]+$/.test(parts[0]) || !/^[a-zA-Z0-9_.-]+$/.test(parts[1])) return '';
  return `${parts[0]}/${parts[1]}`;
}

function getUpdaterConfig() {
  const cfg = loadAppConfig();
  const savedRepo = sanitizeRepoSlug(cfg.updateRepo);
  const pkgRepo = getDefaultRepoFromPackage();
  const repo = savedRepo || pkgRepo || 'x-VALENTYN-x/EDCC';
  return {
    repo,
    autoCheck: cfg.updateAutoCheck !== false,
    allowPrerelease: cfg.updateAllowPrerelease !== undefined ? !!cfg.updateAllowPrerelease : true
  };
}

// Strict SemVer comparison supporting prerelease tags (e.g., 0.9.0-alpha.2 < 0.9.0-alpha.2 < 0.9.0-beta.1 < 0.9.0)
function parseSemver(ver) {
  const clean = String(ver || '').trim().replace(/^v/i, '');
  const [corePart, prePart] = clean.split('-', 2);
  const core = (corePart || '0.0.0').split('.').map(x => parseInt(x, 10) || 0);
  while (core.length < 3) core.push(0);
  const pre = prePart ? prePart.split('.').map(tok => (/^\d+$/.test(tok) ? parseInt(tok, 10) : tok.toLowerCase())) : [];
  return { major: core[0], minor: core[1], patch: core[2], pre };
}

function compareSemver(a, b) {
  const va = parseSemver(a);
  const vb = parseSemver(b);
  if (va.major !== vb.major) return va.major > vb.major ? 1 : -1;
  if (va.minor !== vb.minor) return va.minor > vb.minor ? 1 : -1;
  if (va.patch !== vb.patch) return va.patch > vb.patch ? 1 : -1;
  const aHasPre = va.pre.length > 0;
  const bHasPre = vb.pre.length > 0;
  if (!aHasPre && !bHasPre) return 0;
  if (!aHasPre && bHasPre) return 1;  // stable > prerelease
  if (aHasPre && !bHasPre) return -1;
  const len = Math.max(va.pre.length, vb.pre.length);
  for (let i = 0; i < len; i++) {
    const ta = va.pre[i];
    const tb = vb.pre[i];
    if (ta === undefined) return -1;
    if (tb === undefined) return 1;
    if (ta === tb) continue;
    if (typeof ta === 'number' && typeof tb === 'number') return ta > tb ? 1 : -1;
    if (typeof ta === 'number') return -1;
    if (typeof tb === 'number') return 1;
    return ta > tb ? 1 : -1;
  }
  return 0;
}

const updaterState = {
  status: 'idle', // idle | unconfigured | checking | available | up-to-date | downloading | downloaded | error
  currentVersion: DEFAULT_VERSION,
  latestVersion: '',
  releaseName: '',
  releaseNotes: '',
  releaseUrl: '',
  downloadUrl: '',
  publishedAt: '',
  isPrerelease: false,
  progress: null, // { percent, bytesPerSecond, transferred, total }
  error: '',
  lastCheckedAt: '',
  canAutoInstall: false,
  mode: 'github-api', // electron-updater | github-api
  repo: '',
  autoCheck: true,
  allowPrerelease: true
};

function broadcastState() {
  const snap = getUpdaterState();
  if (typeof electronHooks.onStateBroadcast === 'function') {
    try { electronHooks.onStateBroadcast(snap); } catch (e) {}
  }
  return snap;
}

function getUpdaterState() {
  const cfg = getUpdaterConfig();
  const canAuto = !!(electronAutoUpdater && electronHooks.isElectron && electronHooks.isPackaged && !electronHooks.isPortable);
  return {
    ...updaterState,
    currentVersion: getCurrentAppVersion(),
    canAutoInstall: canAuto,
    mode: canAuto ? 'electron-updater' : 'github-api',
    repo: cfg.repo,
    autoCheck: cfg.autoCheck,
    allowPrerelease: cfg.allowPrerelease,
    isElectron: !!electronHooks.isElectron,
    isPackaged: !!electronHooks.isPackaged,
    isPortable: !!electronHooks.isPortable
  };
}

function normalizeReleaseNotes(notes) {
  if (!notes) return '';
  if (typeof notes === 'string') return notes.trim().slice(0, 6000);
  if (Array.isArray(notes)) {
    return notes
      .map(n => (n && typeof n === 'object' ? `${n.version || ''}: ${n.note || ''}` : String(n || '')))
      .join('\n\n')
      .trim()
      .slice(0, 6000);
  }
  return '';
}

function applyFeedToElectronUpdater() {
  if (!electronAutoUpdater) return false;
  const cfg = getUpdaterConfig();
  electronAutoUpdater.autoDownload = false;
  electronAutoUpdater.autoInstallOnAppQuit = true;
  electronAutoUpdater.allowPrerelease = !!cfg.allowPrerelease;
  if (cfg.repo) {
    const [owner, repo] = cfg.repo.split('/');
    try {
      electronAutoUpdater.setFeedURL({
        provider: 'github',
        owner,
        repo,
        releaseType: cfg.allowPrerelease ? 'prerelease' : 'release'
      });
      return true;
    } catch (e) {
      return false;
    }
  }
  return false;
}

function attachElectronAutoUpdater(autoUpdater, opts = {}) {
  electronAutoUpdater = autoUpdater || null;
  electronHooks = {
    isElectron: !!opts.isElectron,
    isPackaged: !!opts.isPackaged,
    isPortable: !!opts.isPortable,
    appVersion: opts.appVersion || getCurrentAppVersion(),
    onBeforeInstall: typeof opts.onBeforeInstall === 'function' ? opts.onBeforeInstall : null,
    onStateBroadcast: typeof opts.onStateBroadcast === 'function' ? opts.onStateBroadcast : null
  };

  updaterState.currentVersion = getCurrentAppVersion();

  if (electronAutoUpdater && electronHooks.isPackaged && !electronHooks.isPortable) {
    applyFeedToElectronUpdater();

    electronAutoUpdater.on('checking-for-update', () => {
      updaterState.status = 'checking';
      updaterState.error = '';
      broadcastState();
    });

    electronAutoUpdater.on('update-available', (info) => {
      const cfg = getUpdaterConfig();
      updaterState.status = 'available';
      updaterState.latestVersion = String(info?.version || '');
      updaterState.releaseName = String(info?.releaseName || `v${info?.version || ''}`);
      updaterState.releaseNotes = normalizeReleaseNotes(info?.releaseNotes);
      updaterState.publishedAt = String(info?.releaseDate || '');
      updaterState.releaseUrl = cfg.repo
        ? `https://github.com/${cfg.repo}/releases/tag/v${String(info?.version || '').replace(/^v/i, '')}`
        : '';
      updaterState.lastCheckedAt = new Date().toISOString();
      updaterState.error = '';
      updaterState.progress = null;
      broadcastState();
    });

    electronAutoUpdater.on('update-not-available', (info) => {
      updaterState.status = 'up-to-date';
      updaterState.latestVersion = String(info?.version || getCurrentAppVersion());
      updaterState.lastCheckedAt = new Date().toISOString();
      updaterState.error = '';
      updaterState.progress = null;
      broadcastState();
    });

    electronAutoUpdater.on('download-progress', (prog) => {
      updaterState.status = 'downloading';
      updaterState.progress = {
        percent: Math.max(0, Math.min(100, Number(prog?.percent || 0))),
        bytesPerSecond: Number(prog?.bytesPerSecond || 0),
        transferred: Number(prog?.transferred || 0),
        total: Number(prog?.total || 0)
      };
      broadcastState();
    });

    electronAutoUpdater.on('update-downloaded', (info) => {
      updaterState.status = 'downloaded';
      updaterState.latestVersion = String(info?.version || updaterState.latestVersion || '');
      updaterState.releaseName = String(info?.releaseName || updaterState.releaseName || '');
      if (info?.releaseNotes) updaterState.releaseNotes = normalizeReleaseNotes(info.releaseNotes);
      updaterState.progress = { percent: 100, bytesPerSecond: 0, transferred: 1, total: 1 };
      updaterState.error = '';
      broadcastState();
    });

    electronAutoUpdater.on('error', (err) => {
      updaterState.status = 'error';
      updaterState.error = err && err.message ? String(err.message) : String(err || 'Update error');
      updaterState.lastCheckedAt = new Date().toISOString();
      broadcastState();
    });
  }

  scheduleBackgroundChecks();
  return broadcastState();
}

function fetchGithubReleases(repoSlug) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        hostname: 'api.github.com',
        path: `/repos/${repoSlug}/releases?per_page=10`,
        headers: {
          'User-Agent': `ED-Command-Center/${getCurrentAppVersion()}`,
          'Accept': 'application/vnd.github+json'
        },
        timeout: 12000
      },
      (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          if (res.statusCode === 404) {
            reject(new Error(`GitHub repository or releases not found (${repoSlug}).`));
            return;
          }
          if (res.statusCode === 403) {
            reject(new Error('GitHub API rate limit reached. Try again later.'));
            return;
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`GitHub API HTTP ${res.statusCode}`));
            return;
          }
          try {
            const parsed = JSON.parse(data || '[]');
            resolve(Array.isArray(parsed) ? parsed : []);
          } catch (e) {
            reject(new Error('Invalid JSON response from GitHub Releases API.'));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('GitHub Releases request timed out.'));
    });
    req.on('error', (err) => reject(err));
  });
}

async function checkForUpdates(manual = false) {
  const cfg = getUpdaterConfig();
  updaterState.currentVersion = getCurrentAppVersion();

  if (!cfg.repo) {
    updaterState.status = 'unconfigured';
    updaterState.error = manual
      ? 'No GitHub repository configured yet. Enter "owner/repo" in Settings → SYSTEM → Software Updates.'
      : '';
    return broadcastState();
  }

  const canUseElectron = !!(electronAutoUpdater && electronHooks.isElectron && electronHooks.isPackaged && !electronHooks.isPortable);
  if (canUseElectron) {
    applyFeedToElectronUpdater();
    updaterState.status = 'checking';
    updaterState.error = '';
    broadcastState();
    try {
      await electronAutoUpdater.checkForUpdates();
    } catch (err) {
      updaterState.status = 'error';
      updaterState.error = err && err.message ? err.message : String(err);
      updaterState.lastCheckedAt = new Date().toISOString();
      broadcastState();
    }
    return getUpdaterState();
  }

  // Fallback / Standalone Node / Unpacked Dev / Portable: GitHub Releases API check
  updaterState.status = 'checking';
  updaterState.error = '';
  broadcastState();

  try {
    const releases = await fetchGithubReleases(cfg.repo);
    const eligible = releases.filter(r => r && !r.draft && (cfg.allowPrerelease || !r.prerelease));
    updaterState.lastCheckedAt = new Date().toISOString();

    if (eligible.length === 0) {
      updaterState.status = 'up-to-date';
      updaterState.latestVersion = updaterState.currentVersion;
      updaterState.releaseNotes = '';
      updaterState.releaseUrl = `https://github.com/${cfg.repo}/releases`;
      return broadcastState();
    }

    // Pick highest SemVer release among eligible releases
    eligible.sort((a, b) => compareSemver(String(b.tag_name || ''), String(a.tag_name || '')));
    const latest = eligible[0];
    const latestVer = String(latest.tag_name || latest.name || '').trim().replace(/^v/i, '');
    const cmp = compareSemver(latestVer, updaterState.currentVersion);

    const assets = Array.isArray(latest.assets) ? latest.assets : [];
    const setupAsset = assets.find(a => /setup.*\.exe$/i.test(String(a?.name || '')))
      || assets.find(a => /\.exe$/i.test(String(a?.name || '')))
      || assets[0];

    updaterState.latestVersion = latestVer;
    updaterState.releaseName = String(latest.name || `v${latestVer}`);
    updaterState.releaseNotes = normalizeReleaseNotes(latest.body);
    updaterState.releaseUrl = String(latest.html_url || `https://github.com/${cfg.repo}/releases`);
    updaterState.downloadUrl = setupAsset && setupAsset.browser_download_url ? String(setupAsset.browser_download_url) : updaterState.releaseUrl;
    updaterState.publishedAt = String(latest.published_at || '');
    updaterState.isPrerelease = !!latest.prerelease;
    updaterState.progress = null;

    if (cmp > 0) {
      updaterState.status = 'available';
    } else {
      updaterState.status = 'up-to-date';
    }
    return broadcastState();
  } catch (err) {
    updaterState.status = 'error';
    updaterState.error = err && err.message ? err.message : String(err);
    updaterState.lastCheckedAt = new Date().toISOString();
    return broadcastState();
  }
}

async function downloadUpdate() {
  const canUseElectron = !!(electronAutoUpdater && electronHooks.isElectron && electronHooks.isPackaged && !electronHooks.isPortable);
  if (!canUseElectron) {
    return {
      ok: false,
      fallbackOpenUrl: updaterState.downloadUrl || updaterState.releaseUrl || '',
      state: getUpdaterState()
    };
  }
  try {
    updaterState.status = 'downloading';
    updaterState.progress = { percent: 0, bytesPerSecond: 0, transferred: 0, total: 0 };
    broadcastState();
    await electronAutoUpdater.downloadUpdate();
    return { ok: true, state: getUpdaterState() };
  } catch (err) {
    updaterState.status = 'error';
    updaterState.error = err && err.message ? err.message : String(err);
    broadcastState();
    return { ok: false, error: updaterState.error, state: getUpdaterState() };
  }
}

async function quitAndInstallUpdate() {
  const canUseElectron = !!(electronAutoUpdater && electronHooks.isElectron && electronHooks.isPackaged && !electronHooks.isPortable);
  if (!canUseElectron || updaterState.status !== 'downloaded') {
    return { ok: false, error: 'No downloaded installer ready for automatic installation.' };
  }
  try {
    if (typeof electronHooks.onBeforeInstall === 'function') {
      await electronHooks.onBeforeInstall();
    }
    setTimeout(() => {
      try {
        electronAutoUpdater.quitAndInstall(false, true);
      } catch (e) {}
    }, 180);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

function updateUpdaterConfig(payload = {}) {
  const patch = {};
  if (payload.repo !== undefined) {
    const raw = String(payload.repo || '').trim();
    if (!raw) {
      patch.updateRepo = '';
    } else {
      const clean = sanitizeRepoSlug(raw);
      if (!clean) {
        return { ok: false, error: 'Invalid repository format. Use "owner/repo" (e.g. commander/ed-command-center).' };
      }
      patch.updateRepo = clean;
    }
  }
  if (payload.autoCheck !== undefined) {
    patch.updateAutoCheck = !!payload.autoCheck;
  }
  if (payload.allowPrerelease !== undefined) {
    patch.updateAllowPrerelease = !!payload.allowPrerelease;
  }
  saveAppConfig(patch);

  if (electronAutoUpdater && electronHooks.isPackaged && !electronHooks.isPortable) {
    applyFeedToElectronUpdater();
  }
  scheduleBackgroundChecks();
  return { ok: true, state: broadcastState() };
}

function scheduleBackgroundChecks() {
  if (initialTimer) { clearTimeout(initialTimer); initialTimer = null; }
  if (periodicTimer) { clearInterval(periodicTimer); periodicTimer = null; }

  const cfg = getUpdaterConfig();
  if (!cfg.autoCheck || !cfg.repo) return;

  initialTimer = setTimeout(() => {
    checkForUpdates(false).catch(() => {});
  }, 1500);
  if (initialTimer.unref) initialTimer.unref();

  periodicTimer = setInterval(() => {
    checkForUpdates(false).catch(() => {});
  }, CHECK_INTERVAL_MS);
  if (periodicTimer.unref) periodicTimer.unref();
}

function stopUpdaterTimers() {
  if (initialTimer) { clearTimeout(initialTimer); initialTimer = null; }
  if (periodicTimer) { clearInterval(periodicTimer); periodicTimer = null; }
}

module.exports = {
  attachElectronAutoUpdater,
  getUpdaterState,
  checkForUpdates,
  downloadUpdate,
  quitAndInstallUpdate,
  updateUpdaterConfig,
  scheduleBackgroundChecks,
  stopUpdaterTimers,
  compareSemver
};
