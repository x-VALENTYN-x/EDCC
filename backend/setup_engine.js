// backend/setup_engine.js
// CC-14: First-Run Setup Wizard Backend Engine
// Provides journal directory auto-detection & inspection, Windows native folder picker fallback
// (for classic standalone Node mode when Electron's dialog is unavailable), and app_config.json setup persistence.

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const {
  USERDATA_DIR,
  DEFAULT_ED_JOURNAL_DIR,
  getJournalDir,
  setJournalDir,
  loadAppConfig,
  saveAppConfig
} = require('./storage');

function inspectJournalDir(rawDirPath) {
  const clean = String(rawDirPath || '').trim();
  const resolved = clean ? path.resolve(clean) : getJournalDir();

  const result = {
    path: resolved,
    exists: false,
    isDirectory: false,
    journalCount: 0,
    hasStatusJson: false,
    latestJournal: '',
    latestMtimeIso: '',
    detectedCmdr: ''
  };

  try {
    if (!fs.existsSync(resolved)) return result;
    const st = fs.statSync(resolved);
    result.exists = true;
    result.isDirectory = st.isDirectory();
    if (!result.isDirectory) return result;

    result.hasStatusJson = fs.existsSync(path.join(resolved, 'Status.json'));

    const files = fs.readdirSync(resolved)
      .filter(f => /^Journal\..+\.log$/i.test(f))
      .map(f => {
        try {
          const full = path.join(resolved, f);
          const fstat = fs.statSync(full);
          return { name: f, full, mtimeMs: fstat.mtimeMs };
        } catch (e) {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    result.journalCount = files.length;
    if (files.length > 0) {
      const latest = files[0];
      result.latestJournal = latest.name;
      result.latestMtimeIso = new Date(latest.mtimeMs).toISOString();

      // Lightweight scan of the first 24 KB of the newest journal for Commander name
      try {
        const fd = fs.openSync(latest.full, 'r');
        const buf = Buffer.alloc(24576);
        const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
        fs.closeSync(fd);
        const head = buf.toString('utf8', 0, bytesRead);
        const m = head.match(/"event"\s*:\s*"(?:Commander|LoadGame)"[^\n]*?"(?:Name|Commander)"\s*:\s*"([^"]+)"/);
        if (m && m[1]) result.detectedCmdr = m[1];
      } catch (readErr) {}
    }
  } catch (err) {
    result.error = err.message;
  }

  return result;
}

function getSetupStatus(runtimeInfo = {}) {
  const cfg = loadAppConfig();
  const activeDir = getJournalDir();
  const defaultDir = DEFAULT_ED_JOURNAL_DIR;
  const stats = inspectJournalDir(activeDir);
  const defaultStats = path.resolve(activeDir) === path.resolve(defaultDir)
    ? stats
    : inspectJournalDir(defaultDir);

  const setupCompleted = !!cfg.setupCompleted;
  const isElectron = !!runtimeInfo.isElectron;
  const isAppDataStorage = /AppData/i.test(USERDATA_DIR) || isElectron;

  // Trigger automatically on first run (setup never completed) OR if saved journal folder went missing
  const isFirstRun = !setupCompleted || !stats.exists;

  return {
    ok: true,
    setupCompleted,
    setupCompletedAt: cfg.setupCompletedAt || '',
    isFirstRun,
    journalDir: activeDir,
    defaultJournalDir: defaultDir,
    journalStats: stats,
    defaultJournalStats: defaultStats,
    userDataDir: USERDATA_DIR,
    storageMode: isAppDataStorage ? 'APPDATA' : 'LOCAL_USERDATA',
    isElectron,
    version: runtimeInfo.version || '0.9.0-alpha.1',
    platform: process.platform
  };
}

function completeSetup(payload = {}, callbacks = {}) {
  const prevDir = path.resolve(getJournalDir());
  const requestedDir = String(payload.journalDir || '').trim();
  let nextDir = prevDir;
  let journalChanged = false;

  if (requestedDir) {
    const resolvedReq = path.resolve(requestedDir);
    if (resolvedReq !== prevDir) {
      nextDir = setJournalDir(resolvedReq);
      journalChanged = true;
    } else {
      // Ensure app_config.json explicitly records the confirmed journalDir
      saveAppConfig({ journalDir: resolvedReq });
    }
  } else {
    saveAppConfig({ journalDir: prevDir });
  }

  const markComplete = payload.markComplete !== false;
  if (markComplete) {
    saveAppConfig({
      setupCompleted: true,
      setupCompletedAt: new Date().toISOString(),
      setupVersion: '1.0'
    });
  }

  if (journalChanged) {
    try { if (typeof callbacks.invalidateJournalCache === 'function') callbacks.invalidateJournalCache(); } catch (e) {}
    try { if (typeof callbacks.syncAllHistoricalJournals === 'function') callbacks.syncAllHistoricalJournals(true); } catch (e) {}
    try { if (typeof callbacks.syncAllFleetJournals === 'function') callbacks.syncAllFleetJournals(true); } catch (e) {}
  }

  return {
    ...getSetupStatus(callbacks.runtimeInfo || {}),
    journalChanged,
    journalDir: nextDir
  };
}

// Native Windows FolderBrowserDialog fallback for classic standalone Node mode
function openWindowsFolderDialog(initialDir, callback) {
  if (process.platform !== 'win32') {
    callback(new Error('Native folder picker is only available on Windows or inside the Electron desktop app.'), null);
    return;
  }

  const safeInit = String(initialDir || DEFAULT_ED_JOURNAL_DIR || '').replace(/'/g, "''");
  const psScript = [
    'Add-Type -AssemblyName System.Windows.Forms',
    '$dlg = New-Object System.Windows.Forms.FolderBrowserDialog',
    "$dlg.Description = 'Select your Elite Dangerous Journal folder (Saved Games\\Frontier Developments\\Elite Dangerous)'",
    '$dlg.ShowNewFolderButton = $false',
    `if (Test-Path -LiteralPath '${safeInit}') { $dlg.SelectedPath = '${safeInit}' }`,
    '$owner = New-Object System.Windows.Forms.Form',
    '$owner.TopMost = $true',
    '$result = $dlg.ShowDialog($owner)',
    '$owner.Dispose()',
    "if ($result -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Write-Output $dlg.SelectedPath }"
  ].join('\r\n');

  const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
  execFile(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', encoded],
    { windowsHide: true, timeout: 120000 },
    (err, stdout) => {
      if (err) {
        callback(err, null);
        return;
      }
      const chosen = String(stdout || '').trim();
      callback(null, chosen || null);
    }
  );
}

module.exports = {
  inspectJournalDir,
  getSetupStatus,
  completeSetup,
  openWindowsFolderDialog
};
