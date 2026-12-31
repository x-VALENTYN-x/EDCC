// js/setup_wizard.js
// CC-14: First-Run Setup Wizard (4-step Pilots' Federation onboarding & reconfiguration modal)
// - Step 1: Auto-detect & verify Elite Dangerous Journal folder + native BROWSE (Electron dialog or Windows picker)
// - Step 2: COVAS 5.1 Voice selection, volume/rate tuning & instant live voice test (unlocks audio)
// - Step 3: Silent Community Data Uplink (EDDN / EDSM / Inara) + Anti-Snipe Vault
// - Step 4: User Data Storage (%APPDATA%\ED-Command-Center\ or local userdata\) overview + Save & Launch

(function initEdSetupWizard() {
  const isPopout = new URLSearchParams(window.location.search).get('popout') === '1';
  if (isPopout) return;

  let wizardOpen = false;
  let wizardStep = 1;
  let wizardFromSettings = false;
  let onCompleteBootHandOff = null;

  let wizardState = {
    journalDir: '',
    defaultJournalDir: '',
    journalStats: null,
    userDataDir: '',
    storageMode: 'LOCAL_USERDATA',
    isElectron: false,
    version: '0.9.0-beta.3',
    browsing: false,
    verifying: false,
    saving: false,
    statusNote: '',
    covasEnabled: true,
    covasVoiceName: '',
    covasVolume: 0.9,
    covasRate: 1.02,
    uplinkLoaded: false,
    uplinkCommander: '',
    uplinkEddnEnabled: true,
    uplinkEdsmEnabled: false,
    uplinkEdsmCmdr: '',
    uplinkEdsmKey: '',
    uplinkInaraEnabled: false,
    uplinkInaraCmdr: '',
    uplinkInaraKey: '',
    uplinkAntiSnipeEnabled: true,
    uplinkAntiSnipeMode: 'undiscovered',
    uplinkReveal: { edsm: false, inara: false },
    uplinkTestFb: { eddn: null, edsm: null, inara: null }
  };

  function wizEsc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function injectWizardStyles() {
    if (document.getElementById('edSetupWizardStyles')) return;
    const st = document.createElement('style');
    st.id = 'edSetupWizardStyles';
    st.textContent = `
      #edSetupWizardOverlay {
        position: fixed;
        inset: 0;
        z-index: 9850;
        display: flex;
        align-items: center;
        justify-content: center;
        background:
          radial-gradient(circle at 50% 42%, rgba(20, 34, 56, 0.96) 0%, rgba(7, 11, 19, 0.99) 64%, #03060c 100%);
        font-family: monospace;
        color: #c8d6e5;
        animation: edWizFadeIn 0.2s ease-out;
      }
      @keyframes edWizFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      .ed-wiz-frame {
        position: relative;
        width: min(740px, 94vw);
        max-height: 92vh;
        display: flex;
        flex-direction: column;
        background: rgba(9, 14, 24, 0.96);
        border: 1px solid var(--ed-border, #2a3c5a);
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.85);
        padding: 24px 26px 20px;
        box-sizing: border-box;
      }
      .ed-wiz-corner {
        position: absolute;
        width: 13px;
        height: 13px;
        pointer-events: none;
      }
      .ed-wiz-corner.tl { top: -1px; left: -1px; border-top: 2px solid var(--ed-highlight, #00d1ff); border-left: 2px solid var(--ed-highlight, #00d1ff); }
      .ed-wiz-corner.tr { top: -1px; right: -1px; border-top: 2px solid var(--ed-highlight, #00d1ff); border-right: 2px solid var(--ed-highlight, #00d1ff); }
      .ed-wiz-corner.bl { bottom: -1px; left: -1px; border-bottom: 2px solid var(--ed-orange, #ff7100); border-left: 2px solid var(--ed-orange, #ff7100); }
      .ed-wiz-corner.br { bottom: -1px; right: -1px; border-bottom: 2px solid var(--ed-orange, #ff7100); border-right: 2px solid var(--ed-orange, #ff7100); }
      .ed-wiz-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        border-bottom: 1px solid rgba(140, 172, 208, 0.25);
        padding-bottom: 14px;
        margin-bottom: 14px;
      }
      .ed-wiz-kicker {
        font-size: 10px;
        letter-spacing: 2.4px;
        color: var(--ed-highlight, #00d1ff);
        font-weight: bold;
        margin-bottom: 4px;
      }
      .ed-wiz-title {
        margin: 0;
        font-size: 19px;
        letter-spacing: 3px;
        color: #ffffff;
        font-weight: bold;
      }
      .ed-wiz-steps {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
        margin-bottom: 16px;
      }
      .ed-wiz-step-pill {
        padding: 7px 10px;
        background: rgba(0, 0, 0, 0.45);
        border: 1px solid rgba(140, 172, 208, 0.22);
        font-size: 10.5px;
        letter-spacing: 1px;
        color: #7789a0;
        cursor: pointer;
        text-align: left;
        font-family: monospace;
        display: flex;
        align-items: center;
        gap: 7px;
      }
      .ed-wiz-step-pill.is-active {
        border-color: var(--ed-orange, #ff7100);
        background: color-mix(in srgb, var(--ed-orange, #ff7100) 16%, rgba(8, 14, 24, 0.94));
        color: #ffffff;
        font-weight: bold;
      }
      .ed-wiz-step-pill.is-done {
        border-color: rgba(0, 255, 102, 0.45);
        color: #cfe9d9;
      }
      .ed-wiz-step-num {
        font-weight: bold;
        color: var(--ed-highlight, #00d1ff);
      }
      .ed-wiz-step-pill.is-active .ed-wiz-step-num {
        color: var(--ed-orange, #ff7100);
      }
      .ed-wiz-step-pill.is-done .ed-wiz-step-num {
        color: var(--ed-green, #00ff66);
      }
      .ed-wiz-body {
        flex: 1;
        overflow-y: auto;
        min-height: 245px;
        padding-right: 2px;
      }
      .ed-wiz-card {
        padding: 13px 14px;
        background: rgba(0, 0, 0, 0.48);
        border: 1px solid var(--ed-border, #2a3c5a);
        margin-bottom: 12px;
      }
      .ed-wiz-label {
        font-size: 10px;
        letter-spacing: 1.5px;
        color: var(--ed-highlight, #00d1ff);
        font-weight: bold;
        margin-bottom: 7px;
      }
      .ed-wiz-path-input {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 10px;
        background: rgba(4, 8, 16, 0.92);
        border: 1px solid rgba(140, 172, 208, 0.36);
        color: #eef6ff;
        font-family: monospace;
        font-size: 11.5px;
      }
      .ed-wiz-path-input:focus {
        outline: none;
        border-color: var(--ed-orange, #ff7100);
      }
      .ed-wiz-status-box {
        margin-top: 10px;
        padding: 9px 11px;
        background: rgba(0, 0, 0, 0.42);
        border-left: 3px solid var(--ed-highlight, #00d1ff);
        font-size: 11px;
        line-height: 1.5;
      }
      .ed-wiz-status-box.ok { border-left-color: var(--ed-green, #00ff66); }
      .ed-wiz-status-box.warn { border-left-color: var(--ed-warning, #ffcc00); }
      .ed-wiz-status-box.danger { border-left-color: var(--ed-red, #ff3b3b); }
      .ed-wiz-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding-top: 14px;
        margin-top: 10px;
        border-top: 1px solid rgba(140, 172, 208, 0.22);
        flex-wrap: wrap;
      }
      .ed-wiz-check-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 7px 10px;
        background: rgba(0, 0, 0, 0.38);
        border: 1px solid rgba(140, 172, 208, 0.16);
        font-size: 11px;
      }
    `;
    document.head.appendChild(st);
  }

  function loadCovasIntoWizardState() {
    let cfg = {};
    try {
      cfg = JSON.parse(localStorage.getItem('ed_covas_v2') || '{}') || {};
    } catch (e) {}
    wizardState.covasEnabled = cfg.enabled !== false;
    wizardState.covasVoiceName = String(cfg.voiceName || '');
    wizardState.covasVolume = cfg.volume !== undefined ? Number(cfg.volume) : 0.9;
    wizardState.covasRate = cfg.rate !== undefined ? Number(cfg.rate) : 1.02;
  }

  function syncCovasFromWizardState() {
    if (typeof window.setCovasV2Prop === 'function') {
      window.setCovasV2Prop('enabled', !!wizardState.covasEnabled, true);
      window.setCovasV2Prop('voiceName', String(wizardState.covasVoiceName || ''), true);
      window.setCovasV2Prop('volume', Number(wizardState.covasVolume ?? 0.9), true);
      window.setCovasV2Prop('rate', Number(wizardState.covasRate ?? 1.02), true);
      return;
    }
    try {
      const cur = JSON.parse(localStorage.getItem('ed_covas_v2') || '{}') || {};
      cur.enabled = !!wizardState.covasEnabled;
      cur.voiceName = String(wizardState.covasVoiceName || '');
      cur.volume = Number(wizardState.covasVolume ?? 0.9);
      cur.rate = Number(wizardState.covasRate ?? 1.02);
      localStorage.setItem('ed_covas_v2', JSON.stringify(cur));
    } catch (e) {}
  }

  function getWizardVoices() {
    if (typeof window.getSortedSpeechVoices === 'function') {
      return window.getSortedSpeechVoices();
    }
    if (!('speechSynthesis' in window)) return [];
    return (window.speechSynthesis.getVoices() || []).slice().sort((a, b) => {
      const aEn = /^en/i.test(a.lang) ? 0 : 1;
      const bEn = /^en/i.test(b.lang) ? 0 : 1;
      if (aEn !== bEn) return aEn - bEn;
      return a.name.localeCompare(b.name);
    });
  }

  function unlockAudioForWizard() {
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        setTimeout(() => { try { ctx.close(); } catch (e) {} }, 120);
      }
    } catch (e) {}
    window.edCovasAudioUnlocked = true;
  }

  function wizOpenUrl(url) {
    if (!url) return;
    try {
      if (window.edElectron && typeof window.edElectron.openExternal === 'function') {
        window.edElectron.openExternal(url);
        return;
      }
    } catch (e) {}
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function loadUplinkIntoWizardState() {
    try {
      const res = await fetch('/api/uplink/status', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (!json || !json.ok) return;
      const cfg = json.config || {};
      const st = json.status || {};
      const cmdr = st.commander || (wizardState.journalStats && wizardState.journalStats.detectedCmdr) || '';
      wizardState.uplinkCommander = cmdr;
      wizardState.uplinkEddnEnabled = cfg.eddn && cfg.eddn.enabled !== undefined ? !!cfg.eddn.enabled : true;
      wizardState.uplinkEdsmEnabled = !!(cfg.edsm && cfg.edsm.enabled);
      wizardState.uplinkEdsmCmdr = (cfg.edsm && cfg.edsm.commanderName) || cmdr;
      wizardState.uplinkEdsmKey = (cfg.edsm && cfg.edsm.apiKey) || '';
      wizardState.uplinkInaraEnabled = !!(cfg.inara && cfg.inara.enabled);
      wizardState.uplinkInaraCmdr = (cfg.inara && cfg.inara.commanderName) || cmdr;
      wizardState.uplinkInaraKey = (cfg.inara && cfg.inara.apiKey) || '';
      wizardState.uplinkAntiSnipeEnabled = cfg.antiSnipe && cfg.antiSnipe.enabled !== undefined ? !!cfg.antiSnipe.enabled : true;
      wizardState.uplinkAntiSnipeMode = (cfg.antiSnipe && cfg.antiSnipe.mode === 'all') ? 'all' : 'undiscovered';
      wizardState.uplinkLoaded = true;
    } catch (e) {}
  }

  async function saveUplinkFromWizardState() {
    try {
      await fetch('/api/uplink/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eddn: { enabled: !!wizardState.uplinkEddnEnabled },
          edsm: {
            enabled: !!wizardState.uplinkEdsmEnabled,
            commanderName: String(wizardState.uplinkEdsmCmdr || wizardState.uplinkCommander || '').trim(),
            apiKey: String(wizardState.uplinkEdsmKey || '').trim()
          },
          inara: {
            enabled: !!wizardState.uplinkInaraEnabled,
            commanderName: String(wizardState.uplinkInaraCmdr || wizardState.uplinkCommander || '').trim(),
            apiKey: String(wizardState.uplinkInaraKey || '').trim()
          },
          antiSnipe: {
            enabled: !!wizardState.uplinkAntiSnipeEnabled,
            mode: wizardState.uplinkAntiSnipeMode === 'all' ? 'all' : 'undiscovered'
          }
        })
      });
      if (typeof window.refreshUplinkStatus === 'function') window.refreshUplinkStatus(false);
    } catch (e) {}
  }

  async function wizardTestUplink(ch) {
    const payload = { channel: ch };
    if (ch === 'edsm') {
      payload.commanderName = String(wizardState.uplinkEdsmCmdr || wizardState.uplinkCommander || '').trim();
      payload.apiKey = String(wizardState.uplinkEdsmKey || '').trim();
    } else if (ch === 'inara') {
      payload.commanderName = String(wizardState.uplinkInaraCmdr || wizardState.uplinkCommander || '').trim();
      payload.apiKey = String(wizardState.uplinkInaraKey || '').trim();
    }
    wizardState.uplinkTestFb[ch] = { ok: null, msg: 'Testing connection...' };
    renderWizard();
    try {
      await saveUplinkFromWizardState();
      const res = await fetch('/api/uplink/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      wizardState.uplinkTestFb[ch] = {
        ok: !!(json && json.ok),
        msg: (json && json.message) || ((json && json.ok) ? 'Verified' : 'Failed')
      };
    } catch (err) {
      wizardState.uplinkTestFb[ch] = { ok: false, msg: err.message || 'Request failed' };
    }
    renderWizard();
  }

  function wizardTestCovasVoice() {
    unlockAudioForWizard();
    syncCovasFromWizardState();
    const msg = 'Cockpit Voice Assistant online. Telemetry bridge verified. Welcome aboard, Commander.';
    if (typeof window.covasSpeakNow === 'function') {
      window.covasSpeakNow(msg, 'info');
      return;
    }
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(msg);
      const voices = getWizardVoices();
      const match = wizardState.covasVoiceName
        ? voices.find(v => v.name === wizardState.covasVoiceName)
        : voices[0];
      if (match) {
        utt.voice = match;
        utt.lang = match.lang;
      }
      utt.volume = Math.max(0, Math.min(1, Number(wizardState.covasVolume ?? 0.9)));
      utt.rate = Math.max(0.7, Math.min(1.4, Number(wizardState.covasRate ?? 1.02)));
      window.speechSynthesis.speak(utt);
    } catch (e) {}
  }

  async function wizardValidateJournalDir(dirPath) {
    const target = String(dirPath !== undefined ? dirPath : wizardState.journalDir || '').trim();
    wizardState.journalDir = target;
    wizardState.verifying = true;
    wizardState.statusNote = '';
    renderWizard();
    try {
      const res = await fetch('/api/setup/validate-dir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ journalDir: target })
      });
      const json = await res.json();
      if (json && json.stats) {
        wizardState.journalStats = json.stats;
        wizardState.journalDir = json.stats.path || target;
      }
    } catch (err) {
      wizardState.statusNote = `Validation request failed: ${err.message}`;
    } finally {
      wizardState.verifying = false;
      renderWizard();
    }
  }

  async function wizardBrowseJournalDir() {
    if (wizardState.browsing) return;
    wizardState.browsing = true;
    wizardState.statusNote = 'Opening folder selection dialog...';
    renderWizard();

    try {
      let chosen = null;
      if (window.edElectron && typeof window.edElectron.openFolderDialog === 'function') {
        chosen = await window.edElectron.openFolderDialog(wizardState.journalDir || wizardState.defaultJournalDir || '');
      } else {
        const res = await fetch('/api/setup/browse-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initialDir: wizardState.journalDir || wizardState.defaultJournalDir || '' })
        });
        const json = await res.json();
        if (json && json.ok && json.path) {
          chosen = json.path;
        } else if (json && json.error && !json.cancelled) {
          wizardState.statusNote = json.error;
        }
      }

      wizardState.browsing = false;
      if (chosen) {
        wizardState.statusNote = '';
        await wizardValidateJournalDir(chosen);
        return;
      }
      if (wizardState.statusNote === 'Opening folder selection dialog...') {
        wizardState.statusNote = '';
      }
    } catch (err) {
      wizardState.browsing = false;
      wizardState.statusNote = `Could not open folder picker: ${err.message}`;
    }
    renderWizard();
  }

  async function wizardAutoDetectJournalDir() {
    await wizardValidateJournalDir(wizardState.defaultJournalDir || '');
  }

  function wizardCopyStoragePath() {
    const txt = wizardState.userDataDir || '';
    if (!txt) return;
    const done = () => {
      const btn = document.getElementById('edWizCopyDataBtn');
      if (btn) {
        btn.innerText = 'COPIED';
        setTimeout(() => { if (btn.isConnected) btn.innerText = 'COPY PATH'; }, 1400);
      }
    };
    if (window.edElectron && typeof window.edElectron.writeClipboard === 'function') {
      window.edElectron.writeClipboard(txt).then(done).catch(() => {});
      return;
    }
    fetch('/api/clipboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: txt })
    }).then(done).catch(() => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done).catch(() => {});
      }
    });
  }

  async function wizardSaveAndFinish(skipOnly = false) {
    if (wizardState.saving) return;
    unlockAudioForWizard();
    wizardState.saving = true;
    renderWizard();

    try {
      if (!skipOnly) {
        syncCovasFromWizardState();
        await saveUplinkFromWizardState();
        const res = await fetch('/api/setup/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            journalDir: wizardState.journalDir,
            markComplete: true
          })
        });
        const json = await res.json();
        if (json && json.ok) {
          wizardState.journalDir = json.journalDir || wizardState.journalDir;
          wizardState.journalStats = json.journalStats || wizardState.journalStats;
        }
      }
    } catch (err) {
      wizardState.statusNote = `Could not save setup configuration: ${err.message}`;
    } finally {
      wizardState.saving = false;
    }

    closeWizardOverlay();

    if (wizardFromSettings) {
      if (typeof window.refreshSystemSettingsSetupInfo === 'function') {
        window.refreshSystemSettingsSetupInfo();
      }
      return;
    }

    // Hand off seamlessly to Boot Screen / Cockpit Telemetry
    if (typeof onCompleteBootHandOff === 'function') {
      const cb = onCompleteBootHandOff;
      onCompleteBootHandOff = null;
      cb();
      // Audio is already unlocked by this click gesture — auto-start the crisp 2s boot bar!
      if (!skipOnly && typeof window.startCockpitBootSequence === 'function') {
        setTimeout(() => window.startCockpitBootSequence(), 60);
      }
    } else if (typeof window.connectToCockpit === 'function') {
      window.ED_BOOT_SCREEN_PENDING = false;
      window.connectToCockpit(true);
    }
  }

  function closeWizardOverlay() {
    wizardOpen = false;
    const ov = document.getElementById('edSetupWizardOverlay');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    window.removeEventListener('keydown', onWizardKeyDown);
  }

  function onWizardKeyDown(e) {
    if (!wizardOpen) return;
    if (e.key === 'Escape' && wizardFromSettings) {
      e.preventDefault();
      closeWizardOverlay();
    }
  }

  function buildStep1Html() {
    const st = wizardState.journalStats || {};
    const exists = !!st.exists && !!st.isDirectory;
    const cnt = Number(st.journalCount || 0);
    const tone = exists ? (cnt > 0 ? 'ok' : 'warn') : 'danger';
    const badgeCol = tone === 'ok' ? 'var(--ed-green)' : (tone === 'warn' ? 'var(--ed-warning)' : 'var(--ed-red)');
    const badgeTxt = wizardState.verifying
      ? 'SCANNING DIRECTORY...'
      : (tone === 'ok'
          ? `● VERIFIED — ${cnt.toLocaleString()} JOURNAL${cnt === 1 ? '' : 'S'} FOUND`
          : (tone === 'warn'
              ? '● FOLDER FOUND — 0 JOURNAL FILES YET'
              : '● DIRECTORY NOT FOUND'));

    const latestDate = st.latestMtimeIso ? new Date(st.latestMtimeIso).toLocaleString() : '';
    const detailLines = [];
    if (st.detectedCmdr) detailLines.push(`Detected Commander: <b style="color:#fff;">CMDR ${wizEsc(st.detectedCmdr.toUpperCase())}</b>`);
    if (st.latestJournal) detailLines.push(`Latest Log: <span style="color:#d6e4f2;">${wizEsc(st.latestJournal)}</span>${latestDate ? ` (${wizEsc(latestDate)})` : ''}`);
    if (exists) detailLines.push(`Live Telemetry Status.json: <b style="color:${st.hasStatusJson ? 'var(--ed-green)' : '#8fa3bc'};">${st.hasStatusJson ? 'PRESENT' : 'WAITING FOR GAME'}</b>`);
    if (!exists) detailLines.push('Elite Dangerous creates this folder automatically on first launch. Use <b>BROWSE</b> if your Saved Games folder is located on another drive.');

    return `
      <div class="ed-wiz-card">
        <div class="ed-wiz-label">ELITE DANGEROUS JOURNAL DIRECTORY</div>
        <div style="font-size:11px; color:#9bb0c9; margin-bottom:10px; line-height:1.45;">
          Command Center reads live telemetry, exploration cartography, fleet loadouts, and exobiology scans directly from your local Elite Dangerous Journal folder (read-only).
        </div>

        <input id="edWizJournalInput" type="text" class="ed-wiz-path-input"
               value="${wizEsc(wizardState.journalDir)}"
               placeholder="C:\\Users\\...\\Saved Games\\Frontier Developments\\Elite Dangerous"
               oninput="window._edWizSetJournalInput(this.value)">

        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:9px;">
          <button type="button" class="btn btn-small" onclick="window._edWizBrowse()" ${wizardState.browsing ? 'disabled' : ''}>
            ${wizardState.browsing ? 'OPENING DIALOG...' : 'BROWSE FOLDER...'}
          </button>
          <button type="button" class="btn btn-outline btn-small" onclick="window._edWizVerify()">VERIFY PATH</button>
          <button type="button" class="btn btn-outline btn-small" onclick="window._edWizAutoDetect()">AUTO-DETECT DEFAULT</button>
        </div>

        <div class="ed-wiz-status-box ${tone}">
          <div style="font-weight:bold; color:${badgeCol}; letter-spacing:0.8px; margin-bottom:4px;">${badgeTxt}</div>
          <div style="color:#9bb0c9;">${detailLines.join('<br>')}</div>
          ${wizardState.statusNote ? `<div style="color:var(--ed-warning); margin-top:5px;">${wizEsc(wizardState.statusNote)}</div>` : ''}
        </div>
      </div>

      <div style="font-size:10.5px; color:#7789a0; line-height:1.45;">
        Default Windows location: <span style="color:#a9bfd6;">${wizEsc(wizardState.defaultJournalDir || '%USERPROFILE%\\Saved Games\\Frontier Developments\\Elite Dangerous')}</span>
      </div>
    `;
  }

  function buildStep2Html() {
    const voices = getWizardVoices();
    const activeVoice = wizardState.covasVoiceName || (typeof window.resolveCovasVoice === 'function' && window.resolveCovasVoice() ? window.resolveCovasVoice().name : '');
    const voiceOpts = voices.length > 0
      ? voices.map(v => `<option value="${wizEsc(v.name)}" ${v.name === activeVoice ? 'selected' : ''}>${wizEsc(v.name)} (${wizEsc(v.lang)})</option>`).join('')
      : '<option value="">System Default Voice</option>';

    const volPct = Math.round(Number(wizardState.covasVolume ?? 0.9) * 100);
    const rateVal = Number(wizardState.covasRate ?? 1.02).toFixed(2);

    return `
      <div class="ed-wiz-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
          <div class="ed-wiz-label" style="margin:0;">COVAS 5.1 VOICE CORE</div>
          <button type="button" class="btn ${wizardState.covasEnabled ? '' : 'btn-outline'} btn-small" onclick="window._edWizToggleCovas()">
            ${wizardState.covasEnabled ? '● COVAS VOICE ENABLED' : '○ COVAS VOICE MUTED'}
          </button>
        </div>

        <div style="font-size:11px; color:#9bb0c9; margin-bottom:12px; line-height:1.45;">
          Select your preferred Windows Speech voice for real-time exploration, navigation, fuel, and tactical combat advisories. You can customize all 54 triggers anytime in <b>Settings → COVAS VOICE</b>.
        </div>

        <div style="margin-bottom:12px;">
          <div style="font-size:10px; color:#8fa3bc; margin-bottom:5px; letter-spacing:1px;">SYNTHESIS VOICE (${voices.length} AVAILABLE)</div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <select style="flex:1; min-width:240px; padding:7px 9px; background:rgba(4,8,16,0.92); border:1px solid rgba(140,172,208,0.36); color:#eef6ff; font-family:monospace; font-size:11.5px;"
                    onchange="window._edWizSetCovasProp('covasVoiceName', this.value, false)">
              ${voiceOpts}
            </select>
            <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="window._edWizTestVoice()">
              ▶ TEST VOICE
            </button>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div style="padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(140,172,208,0.18);">
            <div style="display:flex; justify-content:space-between; font-size:10.5px; margin-bottom:5px;">
              <span style="color:#c8d6e5;">VOICE VOLUME</span>
              <b id="edWizVolVal" style="color:var(--ed-orange);">${volPct}%</b>
            </div>
            <input type="range" min="0" max="1" step="0.05" value="${wizardState.covasVolume}"
                   oninput="window._edWizSetCovasProp('covasVolume', parseFloat(this.value), true)">
          </div>

          <div style="padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(140,172,208,0.18);">
            <div style="display:flex; justify-content:space-between; font-size:10.5px; margin-bottom:5px;">
              <span style="color:#c8d6e5;">SPEECH RATE</span>
              <b id="edWizRateVal" style="color:var(--ed-orange);">${rateVal}x</b>
            </div>
            <input type="range" min="0.70" max="1.40" step="0.02" value="${wizardState.covasRate}"
                   oninput="window._edWizSetCovasProp('covasRate', parseFloat(this.value), true)">
          </div>
        </div>
      </div>

      <div style="font-size:10.5px; color:#7789a0; line-height:1.45;">
        Tip: For more natural voices in Windows 11, install English (UK/US) voices under Windows Settings → Time &amp; Language → Speech.
      </div>
    `;
  }

  function buildStep3UplinkHtml() {
    const cmdrFb = wizardState.uplinkCommander || (wizardState.journalStats && wizardState.journalStats.detectedCmdr) || '';
    const eddnOn = !!wizardState.uplinkEddnEnabled;
    const edsmOn = !!wizardState.uplinkEdsmEnabled;
    const inaraOn = !!wizardState.uplinkInaraEnabled;
    const antiOn = !!wizardState.uplinkAntiSnipeEnabled;
    const antiMode = wizardState.uplinkAntiSnipeMode === 'all' ? 'all' : 'undiscovered';

    const fbHtml = (ch) => {
      const fb = wizardState.uplinkTestFb && wizardState.uplinkTestFb[ch];
      if (!fb || !fb.msg) return '';
      const col = fb.ok === true ? 'var(--ed-green)' : (fb.ok === false ? 'var(--ed-red)' : 'var(--ed-highlight)');
      const ic = fb.ok === true ? '\u2713 ' : (fb.ok === false ? '\u2715 ' : '\u27f3 ');
      return `<div style="font-size:10px; color:${col}; margin-top:4px;">${ic}${wizEsc(fb.msg)}</div>`;
    };

    const credRow = (ch, title, enabled, cmdrVal, keyVal, keyUrl, hint) => {
      const rev = !!(wizardState.uplinkReveal && wizardState.uplinkReveal[ch]);
      return `<div class="ed-wiz-card" style="padding:10px 12px; margin-bottom:9px; border-color:${enabled ? 'var(--ed-highlight)' : 'var(--ed-border)'};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:7px;">
          <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:11.5px; font-weight:bold; color:#fff;">
            <input type="checkbox" ${enabled ? 'checked' : ''} onchange="window._edWizUplinkToggle('${ch}', this.checked)">
            <span>${title}</span>
          </label>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-outline btn-small" onclick="window._edWizOpenUrl('${keyUrl}')">GET API KEY \u2197</button>
            <button type="button" class="btn btn-outline btn-small" onclick="window._edWizUplinkTest('${ch}')">TEST</button>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1.5fr auto; gap:6px; align-items:center;">
          <input type="text" class="ed-wiz-path-input" style="padding:5px 8px; font-size:11px;" value="${wizEsc(cmdrVal || cmdrFb)}" placeholder="Commander Name" oninput="window._edWizUplinkInput('${ch}', 'cmdr', this.value)">
          <input type="${rev ? 'text' : 'password'}" class="ed-wiz-path-input" style="padding:5px 8px; font-size:11px;" value="${wizEsc(keyVal)}" placeholder="${ch.toUpperCase()} API Key (optional)" oninput="window._edWizUplinkInput('${ch}', 'key', this.value)">
          <button type="button" class="btn btn-outline btn-small" style="padding:4px 7px;" onclick="window._edWizUplinkReveal('${ch}')">${rev ? 'HIDE' : 'SHOW'}</button>
        </div>
        <div style="font-size:9.5px; color:#7789a0; margin-top:4px;">${hint}</div>
        ${fbHtml(ch)}
      </div>`;
    };

    return `<div class="ed-wiz-card" style="padding:10px 12px; margin-bottom:9px; border-color:${eddnOn ? 'var(--ed-highlight)' : 'var(--ed-border)'};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <label style="display:flex; align-items:center; gap:8px; cursor:pointer; flex:1;">
            <input type="checkbox" ${eddnOn ? 'checked' : ''} onchange="window._edWizUplinkToggle('eddn', this.checked)">
            <div>
              <div style="font-size:11.5px; font-weight:bold; color:#fff;">EDDN <span style="font-size:10px; color:var(--ed-green); font-weight:normal;">(RECOMMENDED \u00b7 NO API KEY)</span></div>
              <div style="font-size:10px; color:#9bb0c9; margin-top:2px;">Command Center relies on shared galactic archives. Keeping EDDN enabled gives back automatically while Anti-Snipe holds discoveries until sold.</div>
            </div>
          </label>
          <button type="button" class="btn btn-outline btn-small" onclick="window._edWizUplinkTest('eddn')">TEST</button>
        </div>
        ${fbHtml('eddn')}
      </div>`
      + credRow('edsm', 'EDSM (OPTIONAL)', edsmOn, wizardState.uplinkEdsmCmdr, wizardState.uplinkEdsmKey, 'https://www.edsm.net/en/settings/api', 'Where to find: edsm.net \u2192 Top-right Account Menu \u2192 API Key')
      + credRow('inara', 'INARA (OPTIONAL)', inaraOn, wizardState.uplinkInaraCmdr, wizardState.uplinkInaraKey, 'https://inara.cz/elite/cmdr-settings-api/', 'Where to find: inara.cz \u2192 COMMANDER \u2192 Settings \u2192 Inara API (pending app approval)')
      + `<div class="ed-wiz-card" style="padding:10px 12px; margin-bottom:0;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <label style="display:flex; align-items:center; gap:8px; cursor:pointer; flex:1;">
            <input type="checkbox" ${antiOn ? 'checked' : ''} onchange="window._edWizUplinkAntiSnipe(this.checked)">
            <div>
              <div style="font-size:11px; font-weight:bold; color:var(--ed-orange);">HOLD EXPLORATION DATA UNTIL SOLD (ANTI-SNIPE)</div>
              <div style="font-size:9.5px; color:#8fa3bc;">Stores deep-space scans locally until sold at Universal Cartographics / Vista Genomics.</div>
            </div>
          </label>
          <div style="display:flex; gap:5px;">
            <button type="button" class="btn ${antiMode === 'undiscovered' ? '' : 'btn-outline'} btn-small" onclick="window._edWizUplinkAntiSnipe(true, 'undiscovered')">UNDISCOVERED</button>
            <button type="button" class="btn ${antiMode === 'all' ? '' : 'btn-outline'} btn-small" onclick="window._edWizUplinkAntiSnipe(true, 'all')">ALL SCANS</button>
          </div>
        </div>
      </div>`;
  }

  function buildStep3Html() {
    const st = wizardState.journalStats || {};
    const jReady = !!(st.exists && st.isDirectory);
    const jCnt = Number(st.journalCount || 0);
    const ulParts = [];
    if (wizardState.uplinkEddnEnabled) ulParts.push('EDDN');
    if (wizardState.uplinkEdsmEnabled) ulParts.push('EDSM');
    if (wizardState.uplinkInaraEnabled) ulParts.push('INARA');
    const ulSummary = ulParts.length > 0 ? ulParts.join(' + ') + (wizardState.uplinkAntiSnipeEnabled ? ' (ANTI-SNIPE ON)' : '') : 'ALL CHANNELS OFF';
    const runtimeLabel = wizardState.isElectron ? 'ELECTRON DESKTOP APP' : 'STANDALONE NODE SERVER';
    const storageBadge = wizardState.storageMode === 'APPDATA'
      ? '<span class="ed-badge ok" style="font-size:9.5px;">%APPDATA% PROTECTED</span>'
      : '<span class="ed-badge info" style="font-size:9.5px;">LOCAL USERDATA</span>';

    return `
      <div class="ed-wiz-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
          <div class="ed-wiz-label" style="margin:0;">PERSISTENT USER DATA STORAGE</div>
          ${storageBadge}
        </div>
        <div style="font-size:11px; color:#9bb0c9; margin-bottom:9px; line-height:1.45;">
          All window layouts, themes, COVAS triggers, System Ledger history, bookmarks, and notes are saved locally at the path below — safely separated from application updates.
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <input type="text" class="ed-wiz-path-input" readonly value="${wizEsc(wizardState.userDataDir || 'userdata')}">
          <button id="edWizCopyDataBtn" type="button" class="btn btn-outline btn-small" style="flex-shrink:0;" onclick="window._edWizCopyDataPath()">COPY PATH</button>
        </div>
        <div style="margin-top:8px; font-size:10px; color:#7f94ae; display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px;">
          <span>RUNTIME: <b style="color:#cfe0f2;">${runtimeLabel}</b></span>
          <span>VERSION: <b style="color:var(--ed-highlight);">v${wizEsc(wizardState.version)}</b></span>
        </div>
      </div>

      <div class="ed-wiz-card" style="margin-bottom:0;">
        <div class="ed-wiz-label">PRE-FLIGHT CONFIGURATION SUMMARY</div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div class="ed-wiz-check-row">
            <span style="color:#c8d6e5;">01 · JOURNAL SOURCE</span>
            <span style="color:${jReady ? 'var(--ed-green)' : 'var(--ed-warning)'}; font-weight:bold;">
              ${jReady ? `● READY (${jCnt.toLocaleString()} LOGS)` : '● PATH NOT FOUND YET'}
            </span>
          </div>
          <div class="ed-wiz-check-row">
            <span style="color:#c8d6e5;">02 · COVAS VOICE CORE</span>
            <span style="color:${wizardState.covasEnabled ? 'var(--ed-green)' : '#8fa3bc'}; font-weight:bold;">
              ${wizardState.covasEnabled ? `● ARMED (${wizEsc(wizardState.covasVoiceName || 'Neural UK English Male (Ryan) [RECOMMENDED]')})` : '○ MUTED'}
            </span>
          </div>
          <div class="ed-wiz-check-row">
            <span style="color:#c8d6e5;">03 \u00b7 DATA UPLINK</span>
            <span style="color:${ulParts.length > 0 ? 'var(--ed-green)' : '#8fa3bc'}; font-weight:bold;">${ulParts.length > 0 ? '\u25cf ' : '\u25cb '}${ulSummary}</span>
          </div>
          <div class="ed-wiz-check-row">
            <span style="color:#c8d6e5;">04 \u00b7 USER DATA STORAGE</span>
            <span style="color:var(--ed-green); font-weight:bold;">● LOCAL PERSISTENCE READY</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderWizard() {
    if (!wizardOpen) return;
    injectWizardStyles();

    let ov = document.getElementById('edSetupWizardOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'edSetupWizardOverlay';
      document.body.appendChild(ov);
    }

    const stepDefs = [
      { n: 1, num: '01', label: 'JOURNAL SOURCE' },
      { n: 2, num: '02', label: 'COVAS VOICE' },
      { n: 3, num: '03', label: 'DATA UPLINK' },
      { n: 4, num: '04', label: 'STORAGE & LAUNCH' }
    ];

    const stepPillsHtml = stepDefs.map(s => {
      const cls = wizardStep === s.n ? 'is-active' : (wizardStep > s.n ? 'is-done' : '');
      return `
        <button type="button" class="ed-wiz-step-pill ${cls}" onclick="window._edWizGoStep(${s.n})">
          <span class="ed-wiz-step-num">${wizardStep > s.n ? '✓' : s.num}</span>
          <span>${s.label}</span>
        </button>
      `;
    }).join('');

    let bodyHtml = '';
    if (wizardStep === 1) bodyHtml = buildStep1Html();
    else if (wizardStep === 2) bodyHtml = buildStep2Html();
    else if (wizardStep === 3) bodyHtml = buildStep3UplinkHtml();
    else bodyHtml = buildStep3Html();

    const leftAction = wizardFromSettings
      ? `<button type="button" class="btn btn-outline btn-small" onclick="window._edWizClose()">CLOSE</button>`
      : `<button type="button" class="btn btn-outline btn-small" onclick="window._edWizFinish(true)">SKIP FOR NOW</button>`;

    const backBtn = wizardStep > 1
      ? `<button type="button" class="btn btn-outline btn-small" onclick="window._edWizGoStep(${wizardStep - 1})">← BACK</button>`
      : '';

    const nextBtn = wizardStep < 4
      ? `<button type="button" class="btn btn-small" onclick="window._edWizGoStep(${wizardStep + 1})">NEXT STEP →</button>`
      : `<button type="button" class="btn btn-small" onclick="window._edWizFinish(false)" ${wizardState.saving ? 'disabled' : ''}>${wizardState.saving ? 'SAVING...' : (wizardFromSettings ? 'SAVE & APPLY' : 'SAVE & LAUNCH COCKPIT')}</button>`;

    ov.innerHTML = `
      <div class="ed-wiz-frame">
        <span class="ed-wiz-corner tl"></span>
        <span class="ed-wiz-corner tr"></span>
        <span class="ed-wiz-corner bl"></span>
        <span class="ed-wiz-corner br"></span>

        <div class="ed-wiz-header">
          <div>
            <div class="ed-wiz-kicker">PILOTS' FEDERATION · INITIALIZATION WIZARD</div>
            <h2 class="ed-wiz-title">COMMAND CENTER SETUP</h2>
          </div>
          <span class="ed-badge info" style="font-size:10px; flex-shrink:0;">STEP ${wizardStep} / 4</span>
        </div>

        <div class="ed-wiz-steps">${stepPillsHtml}</div>

        <div class="ed-wiz-body">${bodyHtml}</div>

        <div class="ed-wiz-footer">
          <div>${leftAction}</div>
          <div style="display:flex; gap:8px; align-items:center;">
            ${backBtn}
            ${nextBtn}
          </div>
        </div>
      </div>
    `;
  }

  async function openFirstRunSetupWizard(options = {}) {
    wizardFromSettings = !!options.fromSettings;
    onCompleteBootHandOff = typeof options.onComplete === 'function' ? options.onComplete : null;
    wizardStep = Number(options.initialStep || 1);
    wizardState.statusNote = '';
    loadCovasIntoWizardState();

    if (options.preloadedStatus) {
      applyStatusPayload(options.preloadedStatus);
    } else {
      try {
        const res = await fetch('/api/setup/status');
        if (res.ok) {
          const json = await res.json();
          if (json && json.ok) applyStatusPayload(json);
        }
      } catch (e) {}
    }

    await loadUplinkIntoWizardState();
    wizardOpen = true;
    window.addEventListener('keydown', onWizardKeyDown);
    renderWizard();
  }

  function applyStatusPayload(json) {
    wizardState.journalDir = json.journalDir || '';
    wizardState.defaultJournalDir = json.defaultJournalDir || '';
    wizardState.journalStats = json.journalStats || null;
    wizardState.userDataDir = json.userDataDir || '';
    wizardState.storageMode = json.storageMode || 'LOCAL_USERDATA';
    wizardState.isElectron = !!json.isElectron;
    wizardState.version = json.version || '0.9.0-beta.3';
  }

  async function checkFirstRunSetupBeforeBoot(proceedToBootFn) {
    try {
      const res = await fetch('/api/setup/status');
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok && json.isFirstRun) {
          openFirstRunSetupWizard({
            fromSettings: false,
            preloadedStatus: json,
            onComplete: proceedToBootFn
          });
          return;
        }
      }
    } catch (e) {}

    if (typeof proceedToBootFn === 'function') proceedToBootFn();
  }

  // Refresh voice dropdown cleanly if Chromium loads voices asynchronously
  try {
    if ('speechSynthesis' in window && typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        if (wizardOpen && wizardStep === 2) renderWizard();
      });
    }
  } catch (e) {}

  // Global bindings for inline UI handlers & external callers
  window.openFirstRunSetupWizard = openFirstRunSetupWizard;
  window.checkFirstRunSetupBeforeBoot = checkFirstRunSetupBeforeBoot;
  window._edWizGoStep = (n) => {
    wizardStep = Math.max(1, Math.min(4, Number(n || 1)));
    renderWizard();
  };
  window._edWizSetJournalInput = (val) => {
    wizardState.journalDir = String(val || '');
  };
  window._edWizBrowse = wizardBrowseJournalDir;
  window._edWizVerify = () => wizardValidateJournalDir(wizardState.journalDir);
  window._edWizAutoDetect = wizardAutoDetectJournalDir;
  window._edWizToggleCovas = () => {
    wizardState.covasEnabled = !wizardState.covasEnabled;
    syncCovasFromWizardState();
    renderWizard();
  };
  window._edWizSetCovasProp = (key, val, isSlider) => {
    wizardState[key] = val;
    syncCovasFromWizardState();
    if (isSlider) {
      if (key === 'covasVolume') {
        const el = document.getElementById('edWizVolVal');
        if (el) el.innerText = `${Math.round(Number(val) * 100)}%`;
      } else if (key === 'covasRate') {
        const el = document.getElementById('edWizRateVal');
        if (el) el.innerText = `${Number(val).toFixed(2)}x`;
      }
    } else {
      renderWizard();
    }
  };
  window._edWizTestVoice = wizardTestCovasVoice;
  window._edWizCopyDataPath = wizardCopyStoragePath;
  window._edWizFinish = wizardSaveAndFinish;
  window._edWizClose = closeWizardOverlay;
  window._edWizOpenUrl = wizOpenUrl;
  window._edWizUplinkToggle = (ch, on) => {
    if (ch === 'eddn') wizardState.uplinkEddnEnabled = !!on;
    else if (ch === 'edsm') wizardState.uplinkEdsmEnabled = !!on;
    else if (ch === 'inara') wizardState.uplinkInaraEnabled = !!on;
    renderWizard();
  };
  window._edWizUplinkInput = (ch, field, val) => {
    if (ch === 'edsm') {
      if (field === 'cmdr') wizardState.uplinkEdsmCmdr = val;
      else wizardState.uplinkEdsmKey = val;
    } else if (ch === 'inara') {
      if (field === 'cmdr') wizardState.uplinkInaraCmdr = val;
      else wizardState.uplinkInaraKey = val;
    }
  };
  window._edWizUplinkReveal = (ch) => {
    if (wizardState.uplinkReveal) wizardState.uplinkReveal[ch] = !wizardState.uplinkReveal[ch];
    renderWizard();
  };
  window._edWizUplinkTest = wizardTestUplink;
  window._edWizUplinkAntiSnipe = (on, mode) => {
    if (on !== undefined) wizardState.uplinkAntiSnipeEnabled = !!on;
    if (mode) wizardState.uplinkAntiSnipeMode = mode;
    renderWizard();
  };
})();
