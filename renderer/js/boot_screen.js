// js/boot_screen.js
// CC-04: Neutral Cockpit Startup Screen with 1-Click CONNECT TO COCKPIT (unlocks COVAS audio immediately)
//        and a crisp 2-second tactical boot bar with rotating in-universe flavor text.
// CC-30: Mirrored Cockpit Shutdown Sequence with real telemetry/layout flush, green -> amber -> red OFFLINE
//        subsystem pip cascade, optional power-down tone & COVAS farewell, instant ESC/click skip, and safe Settings preview.

(function initEdBootAndShutdownScreens() {
  const isPopout = new URLSearchParams(window.location.search).get('popout') === '1';
  if (isPopout) {
    window.ED_BOOT_SCREEN_PENDING = false;
    return;
  }

  // Signal to telemetry.js to wait for the Commander's CONNECT TO COCKPIT gesture before polling & speaking
  window.ED_BOOT_SCREEN_PENDING = true;
  let bootStarted = false;
  let bootCompleted = false;
  let shutdownActive = false;

  const BOOT_FLAVOR_STEPS = [
    { pct: 0, text: 'ESTABLISHING COCKPIT TELEMETRY LINK...' },
    { pct: 22, text: 'SYNCHRONIZING UNIVERSAL CARTOGRAPHICS LEDGER...' },
    { pct: 48, text: 'CALIBRATING STELLAR ORRERY & SURFACE SENSORS...' },
    { pct: 72, text: 'ARMING COVAS 5.1 VOICE CORE & AUDIO CHANNELS...' },
    { pct: 92, text: 'ALL SYSTEMS NOMINAL — WELCOME ABOARD, COMMANDER' }
  ];

  const SHUTDOWN_FLAVOR_STEPS = [
    { t: 0.00, text: 'SAVING TELEMETRY & MONITOR PREFERENCES...' },
    { t: 0.24, text: 'FLUSHING UNIVERSAL CARTOGRAPHICS & USER DATA...' },
    { t: 0.50, text: 'DISENGAGING SYSTEM MAP & SENSOR ARRAY...' },
    { t: 0.74, text: 'COVAS VOICE CORE ENTERING STANDBY...' },
    { t: 0.94, text: 'ALL SYSTEMS OFFLINE — FLY SAFE, COMMANDER' }
  ];

  function getCmdrLabelPrefix() {
    try {
      const p = JSON.parse(localStorage.getItem('ed_profile') || '{}');
      if (p && p.cmdrName && p.cmdrName !== 'UNKNOWN') {
        return `CMDR ${String(p.cmdrName).toUpperCase()} · `;
      }
    } catch (e) {}
    return '';
  }

  function injectBootStyles() {
    if (document.getElementById('edBootScreenStyles')) return;
    const st = document.createElement('style');
    st.id = 'edBootScreenStyles';
    st.textContent = `
      #edBootOverlay,
      #edShutdownOverlay {
        position: fixed;
        inset: 0;
        z-index: 9800;
        display: flex;
        align-items: center;
        justify-content: center;
        background:
          radial-gradient(circle at 50% 44%, rgba(20, 32, 52, 0.96) 0%, rgba(8, 12, 20, 0.99) 62%, #04070d 100%);
        font-family: monospace;
        color: #c8d6e5;
        opacity: 1;
        transition: opacity 0.34s ease;
        user-select: none;
      }
      #edShutdownOverlay {
        z-index: 9950;
        background:
          radial-gradient(circle at 50% 44%, rgba(28, 14, 18, 0.96) 0%, rgba(9, 10, 16, 0.99) 62%, #03050a 100%);
        animation: edShutdownFadeIn 0.18s ease-out;
      }
      @keyframes edShutdownFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      #edBootOverlay.is-fading,
      #edShutdownOverlay.is-fading {
        opacity: 0;
        pointer-events: none;
      }
      .ed-boot-frame {
        position: relative;
        width: min(520px, 90vw);
        padding: 34px 36px 28px;
        background: rgba(9, 14, 24, 0.94);
        border: 1px solid var(--ed-border, #2a3c5a);
        box-shadow: 0 18px 50px rgba(0, 0, 0, 0.78);
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        box-sizing: border-box;
      }
      .ed-boot-frame.is-shutdown {
        background: rgba(11, 12, 19, 0.96);
        border-color: rgba(255, 72, 72, 0.38);
      }
      .ed-boot-corner {
        position: absolute;
        width: 12px;
        height: 12px;
        pointer-events: none;
      }
      .ed-boot-corner.tl { top: -1px; left: -1px; border-top: 2px solid var(--ed-highlight, #00d1ff); border-left: 2px solid var(--ed-highlight, #00d1ff); }
      .ed-boot-corner.tr { top: -1px; right: -1px; border-top: 2px solid var(--ed-highlight, #00d1ff); border-right: 2px solid var(--ed-highlight, #00d1ff); }
      .ed-boot-corner.bl { bottom: -1px; left: -1px; border-bottom: 2px solid var(--ed-orange, #ff7100); border-left: 2px solid var(--ed-orange, #ff7100); }
      .ed-boot-corner.br { bottom: -1px; right: -1px; border-bottom: 2px solid var(--ed-orange, #ff7100); border-right: 2px solid var(--ed-orange, #ff7100); }

      .ed-boot-frame.is-shutdown .ed-boot-corner.tl { border-color: var(--ed-orange, #ff7100); }
      .ed-boot-frame.is-shutdown .ed-boot-corner.tr { border-color: var(--ed-orange, #ff7100); }
      .ed-boot-frame.is-shutdown .ed-boot-corner.bl { border-color: var(--ed-red, #ff3b3b); }
      .ed-boot-frame.is-shutdown .ed-boot-corner.br { border-color: var(--ed-red, #ff3b3b); }

      .ed-boot-emblem {
        margin-bottom: 14px;
        color: var(--ed-orange, #ff7100);
        transition: color 0.35s ease, opacity 0.35s ease;
      }
      .ed-boot-emblem.is-powering-down {
        color: var(--ed-red, #ff3b3b);
        opacity: 0.72;
      }
      .ed-boot-emblem.is-dark {
        color: #6b2328;
        opacity: 0.45;
      }
      .ed-boot-kicker {
        font-size: 10.5px;
        letter-spacing: 3px;
        color: var(--ed-highlight, #00d1ff);
        margin-bottom: 6px;
        font-weight: bold;
      }
      .ed-boot-frame.is-shutdown .ed-boot-kicker {
        color: var(--ed-orange, #ff7100);
      }
      .ed-boot-title {
        margin: 0;
        font-size: 23px;
        letter-spacing: 4px;
        color: #ffffff;
        font-weight: bold;
      }
      .ed-boot-sub {
        margin-top: 8px;
        font-size: 11.5px;
        letter-spacing: 1.2px;
        color: #8fa3bc;
      }
      .ed-boot-divider {
        width: 100%;
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(140, 172, 208, 0.35), transparent);
        margin: 22px 0;
      }
      .ed-boot-frame.is-shutdown .ed-boot-divider {
        background: linear-gradient(90deg, transparent, rgba(255, 72, 72, 0.38), transparent);
      }
      .ed-boot-action-wrap {
        width: 100%;
        min-height: 76px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
      }
      .ed-boot-connect-btn {
        padding: 13px 34px;
        font-family: monospace;
        font-size: 14px;
        font-weight: bold;
        letter-spacing: 2.4px;
        text-transform: uppercase;
        cursor: pointer;
        color: #ffffff;
        background: color-mix(in srgb, var(--ed-orange, #ff7100) 18%, rgba(12, 18, 30, 0.95));
        border: 1px solid var(--ed-orange, #ff7100);
        border-radius: 0;
        transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
      }
      .ed-boot-connect-btn:hover,
      .ed-boot-connect-btn:focus-visible {
        outline: none;
        background: var(--ed-orange, #ff7100);
        color: #050911;
      }
      .ed-boot-hint {
        margin-top: 10px;
        font-size: 10.5px;
        color: #6d8099;
        letter-spacing: 0.6px;
      }
      .ed-boot-progress-wrap {
        width: 100%;
        display: none;
        flex-direction: column;
        gap: 9px;
      }
      .ed-boot-progress-wrap.is-active {
        display: flex;
      }
      .ed-boot-progress-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        font-size: 11px;
        letter-spacing: 0.9px;
      }
      .ed-boot-flavor {
        color: var(--ed-highlight, #00d1ff);
        text-align: left;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ed-boot-pct {
        color: var(--ed-orange, #ff7100);
        font-weight: bold;
        flex-shrink: 0;
        min-width: 38px;
        text-align: right;
      }
      .ed-boot-bar-track {
        width: 100%;
        height: 10px;
        background: rgba(0, 0, 0, 0.72);
        border: 1px solid rgba(140, 172, 208, 0.34);
        overflow: hidden;
        box-sizing: border-box;
      }
      .ed-boot-bar-fill {
        width: 0%;
        height: 100%;
        background: linear-gradient(90deg, var(--ed-orange, #ff7100), var(--ed-highlight, #00d1ff));
      }
      .ed-boot-sys-checks {
        display: flex;
        justify-content: space-between;
        font-size: 9.5px;
        color: #6d8099;
        letter-spacing: 0.8px;
        margin-top: 2px;
      }
      .ed-boot-sys-checks span.is-ready {
        color: var(--ed-green, #00ff66);
      }

      /* CC-30 Shutdown Subsystem Cascade Grid */
      .ed-shut-bar-fill {
        width: 100%;
        height: 100%;
        background: linear-gradient(90deg, var(--ed-red, #ff3b3b), var(--ed-orange, #ff7100), var(--ed-green, #00ff66));
        transition: background 0.25s ease;
      }
      .ed-shut-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        width: 100%;
        margin-top: 4px;
      }
      .ed-shut-node {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        padding: 6px 9px;
        background: rgba(0, 0, 0, 0.52);
        border: 1px solid rgba(0, 255, 102, 0.34);
        font-size: 10px;
        letter-spacing: 0.8px;
        transition: border-color 0.22s ease, background 0.22s ease;
      }
      .ed-shut-node-left {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: #dce6f2;
        font-weight: bold;
      }
      .ed-shut-pip {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--ed-green, #00ff66);
        box-shadow: 0 0 7px rgba(0, 255, 102, 0.85);
        flex-shrink: 0;
        transition: background 0.22s ease, box-shadow 0.22s ease;
      }
      .ed-shut-state {
        font-size: 9px;
        font-weight: bold;
        color: var(--ed-green, #00ff66);
        letter-spacing: 0.9px;
      }
      .ed-shut-node.is-flushing {
        border-color: rgba(255, 196, 40, 0.58);
        background: rgba(255, 166, 0, 0.08);
      }
      .ed-shut-node.is-flushing .ed-shut-pip {
        background: var(--ed-warning, #ffcc00);
        box-shadow: 0 0 7px rgba(255, 204, 0, 0.85);
      }
      .ed-shut-node.is-flushing .ed-shut-state {
        color: var(--ed-warning, #ffcc00);
      }
      .ed-shut-node.is-offline {
        border-color: rgba(255, 59, 59, 0.55);
        background: rgba(255, 46, 46, 0.08);
      }
      .ed-shut-node.is-offline .ed-shut-pip {
        background: var(--ed-red, #ff3b3b);
        box-shadow: 0 0 6px rgba(255, 59, 59, 0.78);
      }
      .ed-shut-node.is-offline .ed-shut-node-left {
        color: #8fa3bc;
      }
      .ed-shut-node.is-offline .ed-shut-state {
        color: var(--ed-red, #ff3b3b);
      }
      .ed-shut-footer {
        width: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        margin-top: 14px;
        padding-top: 10px;
        border-top: 1px dashed rgba(255, 255, 255, 0.09);
      }
      .ed-shut-skip-btn {
        padding: 4px 12px;
        font-family: monospace;
        font-size: 10px;
        font-weight: bold;
        letter-spacing: 1.2px;
        cursor: pointer;
        color: #dce6f2;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(140, 172, 208, 0.35);
      }
      .ed-shut-skip-btn:hover {
        border-color: var(--ed-orange, #ff7100);
        color: #ffffff;
        background: rgba(255, 113, 0, 0.16);
      }
    `;
    document.head.appendChild(st);
  }

  function unlockBrowserAudioOnGesture() {
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const primer = new SpeechSynthesisUtterance('');
        primer.volume = 0;
        primer.rate = 2;
        window.speechSynthesis.speak(primer);
      }
    } catch (e) {}

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        setTimeout(() => { try { ctx.close(); } catch (e) {} }, 120);
      }
    } catch (e) {}

    window.edCovasAudioUnlocked = true;
  }

  function playShutdownPowerDownTone(durationSec = 0.52) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const now = ctx.currentTime;
      const oscMain = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscMain.type = 'sawtooth';
      oscSub.type = 'sine';
      oscMain.frequency.setValueAtTime(340, now);
      oscMain.frequency.exponentialRampToValueAtTime(74, now + durationSec);
      oscSub.frequency.setValueAtTime(170, now);
      oscSub.frequency.exponentialRampToValueAtTime(42, now + durationSec);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + durationSec);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      oscMain.connect(filter);
      oscSub.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      oscMain.start(now);
      oscSub.start(now);
      oscMain.stop(now + durationSec + 0.04);
      oscSub.stop(now + durationSec + 0.04);

      setTimeout(() => { try { ctx.close(); } catch (e) {} }, Math.round((durationSec + 0.18) * 1000));
    } catch (e) {}
  }

  function speakShutdownCovasLine() {
    try {
      if (!('speechSynthesis' in window)) return;
      let covasEnabled = true;
      let rate = 1.05;
      let pitch = 1.0;
      let volume = 0.85;
      let preferredVoice = '';
      try {
        const cfg = JSON.parse(localStorage.getItem('ed_covas_v2') || '{}');
        if (cfg && typeof cfg === 'object') {
          if (cfg.enabled === false) covasEnabled = false;
          if (cfg.rate !== undefined) rate = Math.max(0.7, Math.min(1.5, Number(cfg.rate) || 1.05));
          if (cfg.pitch !== undefined) pitch = Math.max(0.5, Math.min(1.6, Number(cfg.pitch) || 1.0));
          if (cfg.volume !== undefined) volume = Math.max(0, Math.min(1, Number(cfg.volume) || 0.85));
          if (cfg.voiceName) preferredVoice = String(cfg.voiceName);
        }
      } catch (e) {}
      if (!covasEnabled) return;

      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance('Systems powering down. Fly safe.');
      utt.rate = rate;
      utt.pitch = pitch;
      utt.volume = volume;
      if (preferredVoice) {
        const match = window.speechSynthesis.getVoices().find(v => v.name === preferredVoice);
        if (match) utt.voice = match;
      }
      window.speechSynthesis.speak(utt);
    } catch (e) {}
  }

  function mountBootOverlay() {
    if (bootCompleted || document.getElementById('edBootOverlay')) return;
    injectBootStyles();

    const cmdrLabel = getCmdrLabelPrefix();
    const overlay = document.createElement('div');
    overlay.id = 'edBootOverlay';
    overlay.innerHTML = `
      <div class="ed-boot-frame">
        <span class="ed-boot-corner tl"></span>
        <span class="ed-boot-corner tr"></span>
        <span class="ed-boot-corner bl"></span>
        <span class="ed-boot-corner br"></span>

        <div class="ed-boot-emblem" aria-hidden="true">
          <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
            <polygon points="32,4 58,19 58,45 32,60 6,45 6,19" stroke="currentColor" stroke-width="1.8" opacity="0.9"/>
            <polygon points="32,12 50,23 50,41 32,52 14,41 14,23" stroke="#00d1ff" stroke-width="1.2" opacity="0.65"/>
            <circle cx="32" cy="32" r="7" stroke="currentColor" stroke-width="1.8"/>
            <line x1="32" y1="14" x2="32" y2="23" stroke="#00d1ff" stroke-width="1.4"/>
            <line x1="32" y1="41" x2="32" y2="50" stroke="#00d1ff" stroke-width="1.4"/>
            <line x1="16" y1="32" x2="23" y2="32" stroke="#00d1ff" stroke-width="1.4"/>
            <line x1="41" y1="32" x2="48" y2="32" stroke="#00d1ff" stroke-width="1.4"/>
          </svg>
        </div>

        <div class="ed-boot-kicker">PILOTS' FEDERATION TELEMETRY INTERFACE</div>
        <h1 class="ed-boot-title">COMMAND CENTER</h1>
        <div class="ed-boot-sub">${cmdrLabel}COCKPIT UPLINK &amp; COVAS VOICE BRIDGE STANDBY</div>

        <div class="ed-boot-divider"></div>

        <div class="ed-boot-action-wrap">
          <div id="edBootIdleState">
            <button id="edBootConnectBtn" type="button" class="ed-boot-connect-btn">
              CONNECT TO COCKPIT
            </button>
            <div class="ed-boot-hint">Activates live journal telemetry &amp; COVAS voice audio · Press ENTER</div>
          </div>

          <div id="edBootProgressState" class="ed-boot-progress-wrap">
            <div class="ed-boot-progress-head">
              <span id="edBootFlavorTxt" class="ed-boot-flavor">ESTABLISHING COCKPIT TELEMETRY LINK...</span>
              <span id="edBootPctTxt" class="ed-boot-pct">0%</span>
            </div>
            <div class="ed-boot-bar-track">
              <div id="edBootBarFill" class="ed-boot-bar-fill"></div>
            </div>
            <div class="ed-boot-sys-checks">
              <span id="edBootChkLink">○ TELEMETRY</span>
              <span id="edBootChkCarto">○ CARTOGRAPHY</span>
              <span id="edBootChkMap">○ SYSTEM MAP</span>
              <span id="edBootChkCovas">○ COVAS AUDIO</span>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const btn = document.getElementById('edBootConnectBtn');
    if (btn) {
      btn.addEventListener('click', startCockpitBootSequence);
      setTimeout(() => { try { btn.focus(); } catch (e) {} }, 40);
    }

    const onBootKey = (e) => {
      if (bootStarted || bootCompleted) {
        window.removeEventListener('keydown', onBootKey);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        window.removeEventListener('keydown', onBootKey);
        startCockpitBootSequence();
      }
    };
    window.addEventListener('keydown', onBootKey);
  }

  function startCockpitBootSequence() {
    if (bootStarted || bootCompleted) return;
    bootStarted = true;

    // 1. Immediately unlock browser SpeechSynthesis & WebAudio inside the click gesture
    unlockBrowserAudioOnGesture();

    const idleEl = document.getElementById('edBootIdleState');
    const progEl = document.getElementById('edBootProgressState');
    const flavorEl = document.getElementById('edBootFlavorTxt');
    const pctEl = document.getElementById('edBootPctTxt');
    const fillEl = document.getElementById('edBootBarFill');
    const chkLink = document.getElementById('edBootChkLink');
    const chkCarto = document.getElementById('edBootChkCarto');
    const chkMap = document.getElementById('edBootChkMap');
    const chkCovas = document.getElementById('edBootChkCovas');

    if (idleEl) idleEl.style.display = 'none';
    if (progEl) progEl.classList.add('is-active');

    const markReady = (el, label) => {
      if (!el || el.classList.contains('is-ready')) return;
      el.classList.add('is-ready');
      el.innerText = '● ' + label;
    };

    const setFlavor = (txt) => {
      if (flavorEl && txt && flavorEl.innerText !== txt) flavorEl.innerText = txt;
    };

    let displayPct = 4;
    let targetPct = 14;
    let allTasksFinished = false;
    let bootFinalized = false;
    const startPerf = performance.now();
    const MIN_VISUAL_MS = 950;
    const HARD_TIMEOUT_MS = 4600;

    // Resolve configured COVAS voice & core alert phrases for real disk-cache prewarm
    let chosenVoiceName = '';
    try {
      const cfg = JSON.parse(localStorage.getItem('ed_covas_v2') || '{}');
      if (cfg && cfg.voiceName) chosenVoiceName = String(cfg.voiceName);
    } catch (_) {}

    const prepTts = (s) => (typeof window.covasPrepareTextForTts === 'function' ? window.covasPrepareTextForTts(s) : s);
    const CORE_PREWARM_PHRASES = (Array.isArray(window.ED_COVAS_CORE_PHRASES) && window.ED_COVAS_CORE_PHRASES.length > 0
      ? window.ED_COVAS_CORE_PHRASES
      : [
          'Warning. Shields offline.',
          'Shields online.',
          'Warning. Thermal overload.',
          'Warning. Interdiction detected.',
          'Warning. Main fuel reserves below twenty percent.',
          'Target shields offline.',
          'Systems powering down. Fly safe.'
        ]
    ).map(prepTts);

    let covasEnabled = true;
    try {
      const cfg = JSON.parse(localStorage.getItem('ed_covas_v2') || '{}');
      if (cfg && cfg.enabled === false) covasEnabled = false;
    } catch (_) {}

    const safeFetchJson = (url, timeoutMs = 2400) => {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = setTimeout(() => { try { if (ctrl) ctrl.abort(); } catch (_) {} }, timeoutMs);
      return fetch(url, ctrl ? { signal: ctrl.signal } : {})
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null)
        .finally(() => clearTimeout(timer));
    };

    // Real parallel subsystem preload pipeline
    const taskTelemetry = safeFetchJson('/api/telemetry', 2400).then((data) => {
      if (data && typeof data === 'object') {
        try { if (typeof latestTelemetryPayload !== 'undefined') latestTelemetryPayload = data; } catch (_) {}
      }
      markReady(chkLink, 'TELEMETRY');
      targetPct = Math.max(targetPct, 34);
      setFlavor(BOOT_FLAVOR_STEPS[1].text);
      return data;
    });

    const taskRecords = safeFetchJson('/api/explorer/records', 2600).then((rec) => {
      if (rec && rec.ok) {
        window.explorerRecordsCache = rec;
        window.explorerRecordsVersion = Number(rec.ledgerVersion || 0);
      }
      markReady(chkCarto, 'CARTOGRAPHY');
      targetPct = Math.max(targetPct, 58);
      setFlavor(BOOT_FLAVOR_STEPS[2].text);
      return rec;
    });

    const taskFleet = safeFetchJson('/api/fleet', 2400).then((fl) => {
      if (fl && fl.ok) {
        window.autoFleetData = fl;
      }
      markReady(chkMap, 'SYSTEM MAP');
      targetPct = Math.max(targetPct, 78);
      setFlavor(BOOT_FLAVOR_STEPS[3].text);
      return fl;
    });

    // Prewarm the exact Startup Briefing once telemetry arrives, and queue static alerts in background
    const taskCovas = taskTelemetry.then((telData) => {
      if (!covasEnabled || typeof window.edTtsPrewarm !== 'function') {
        return { ok: false, skipped: true };
      }
      const priorityList = [];
      if (telData && typeof window.prepareCovasStartupBriefing === 'function') {
        const prep = window.prepareCovasStartupBriefing(telData);
        if (prep && prep.ttsText) priorityList.push(prep.ttsText);
      }
      return window.edTtsPrewarm(chosenVoiceName, priorityList, CORE_PREWARM_PHRASES);
    }).then((res) => {
      markReady(chkCovas, 'COVAS AUDIO');
      targetPct = 100;
      setFlavor(BOOT_FLAVOR_STEPS[4].text);
      return res;
    });

    const safetyCap = new Promise((resolve) => setTimeout(resolve, HARD_TIMEOUT_MS));
    Promise.race([
      Promise.allSettled([taskTelemetry, taskRecords, taskFleet, taskCovas]),
      safetyCap
    ]).then(() => {
      markReady(chkLink, 'TELEMETRY');
      markReady(chkCarto, 'CARTOGRAPHY');
      markReady(chkMap, 'SYSTEM MAP');
      markReady(chkCovas, 'COVAS AUDIO');
      targetPct = 100;
      setFlavor(BOOT_FLAVOR_STEPS[4].text);
      allTasksFinished = true;
    });

    const finalizeBoot = () => {
      if (bootFinalized) return;
      bootFinalized = true;
      bootCompleted = true;
      window.ED_BOOT_SCREEN_PENDING = false;

      if (typeof connectToCockpit === 'function') {
        connectToCockpit(true);
      }

      const overlay = document.getElementById('edBootOverlay');
      if (overlay) {
        overlay.classList.add('is-fading');
        setTimeout(() => {
          if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
          if (window.edOrreryInstances) {
            Object.values(window.edOrreryInstances).forEach(inst => {
              if (inst && typeof inst.resize === 'function') inst.resize();
            });
          }
          if (typeof updateHeader === 'function') updateHeader();
        }, 320);
      }
    };

    const tick = (now) => {
      const elapsed = now - startPerf;
      const goal = allTasksFinished ? 100 : Math.min(94, targetPct);
      displayPct += (goal - displayPct) * 0.16;
      if (allTasksFinished && displayPct > 98.5) displayPct = 100;
      const pctInt = Math.min(100, Math.max(0, Math.round(displayPct)));

      if (fillEl) fillEl.style.width = pctInt + '%';
      if (pctEl) pctEl.innerText = pctInt + '%';

      if (allTasksFinished && pctInt >= 100 && elapsed >= MIN_VISUAL_MS) {
        finalizeBoot();
        return;
      }
      if (elapsed >= HARD_TIMEOUT_MS + 400) {
        if (fillEl) fillEl.style.width = '100%';
        if (pctEl) pctEl.innerText = '100%';
        finalizeBoot();
        return;
      }
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }

  // =========================================================================
  // CC-30: COCKPIT SHUTDOWN SCREEN & REAL TELEMETRY FLUSH SEQUENCE
  // =========================================================================
  function getShutdownCfg() {
    if (typeof window.getShutdownSequenceConfig === 'function') {
      return window.getShutdownSequenceConfig();
    }
    try {
      const s = JSON.parse(localStorage.getItem('ed_settings') || '{}');
      return {
        mode: ['full', 'fast', 'off'].includes(s.shutdownMode) ? s.shutdownMode : 'full',
        sound: s.shutdownSound !== false,
        covas: s.shutdownCovas !== false
      };
    } catch (e) {
      return { mode: 'full', sound: true, covas: true };
    }
  }

  function performRealShutdownFlush(onFlushCb) {
    // 1. Quietly halt live telemetry polling so no half-request hangs on exit
    try {
      if (typeof cockpitTimer !== 'undefined' && cockpitTimer) {
        clearTimeout(cockpitTimer);
        cockpitTimer = null;
      }
      if (typeof cockpitDirHandle !== 'undefined') {
        cockpitDirHandle = null;
      }
      if (typeof setStatusDot === 'function') {
        setStatusDot(false);
      }
    } catch (e) {}

    // 2. Persist current Dashboard Flight Mode snapshot if on Dashboard
    try {
      if (window.currentActiveView === 'dashboard' && typeof window.saveCurrentLayoutToActiveFlightMode === 'function') {
        window.saveCurrentLayoutToActiveFlightMode(null, true);
      }
    } catch (e) {}

    // 3. Flush window/monitor anchor preference
    try {
      if (typeof onFlushCb === 'function') onFlushCb();
      else if (typeof saveCurrentMonitorPreference === 'function') saveCurrentMonitorPreference(true);
    } catch (e) {}

    // 4. BUG-042 Fix: Immediately flush queued localStorage -> backend storage writes before server shutdown
    try {
      if (typeof window.flushEdDesktopStorage === 'function') {
        window.flushEdDesktopStorage();
      }
    } catch (e) {}
  }

  function fireBackendShutdownAndClose(finalHintEl) {
    try {
      if (typeof window.flushEdDesktopStorage === 'function') {
        window.flushEdDesktopStorage();
      }
    } catch (e) {}

    if (window.edElectron && typeof window.edElectron.quitApp === 'function') {
      setTimeout(() => {
        try { window.edElectron.quitApp(); } catch (e) {}
      }, 85);
      return;
    }
    try {
      fetch('/api/shutdown', { method: 'POST', keepalive: true }).catch(() => {});
    } catch (e) {}

    setTimeout(() => {
      try { window.close(); } catch (e) {}
      if (finalHintEl && finalHintEl.isConnected) {
        finalHintEl.style.color = 'var(--ed-orange, #ff7100)';
        finalHintEl.innerText = 'COMMAND CENTER SHUT DOWN — YOU MAY CLOSE THIS WINDOW';
      }
    }, 150);
  }

  function runCockpitShutdownSequence(options = {}) {
    if (shutdownActive) return;
    const isPreview = !!options.preview;
    const cfg = getShutdownCfg();
    const effectiveMode = (isPreview && cfg.mode === 'off') ? 'full' : cfg.mode;

    // Instant exit mode (only for real exit, never preview)
    if (!isPreview && effectiveMode === 'off') {
      shutdownActive = true;
      performRealShutdownFlush(options.onFlush);
      try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
      fireBackendShutdownAndClose(null);
      return;
    }

    shutdownActive = true;
    injectBootStyles();

    // Remove any existing shutdown overlay just in case
    const old = document.getElementById('edShutdownOverlay');
    if (old && old.parentNode) old.parentNode.removeChild(old);

    // Real flush happens immediately at the start of the shutdown sequence (never during preview!)
    if (!isPreview) {
      performRealShutdownFlush(options.onFlush);
    }

    const cmdrLabel = getCmdrLabelPrefix();
    const durationMs = effectiveMode === 'fast' ? 750 : 1650;
    const overlay = document.createElement('div');
    overlay.id = 'edShutdownOverlay';
    overlay.innerHTML = `
      <div class="ed-boot-frame is-shutdown">
        <span class="ed-boot-corner tl"></span>
        <span class="ed-boot-corner tr"></span>
        <span class="ed-boot-corner bl"></span>
        <span class="ed-boot-corner br"></span>

        <div id="edShutEmblem" class="ed-boot-emblem" aria-hidden="true">
          <svg width="54" height="54" viewBox="0 0 64 64" fill="none">
            <polygon points="32,4 58,19 58,45 32,60 6,45 6,19" stroke="currentColor" stroke-width="1.8" opacity="0.9"/>
            <polygon points="32,12 50,23 50,41 32,52 14,41 14,23" stroke="#ff3b3b" stroke-width="1.2" opacity="0.58"/>
            <circle cx="32" cy="32" r="7" stroke="currentColor" stroke-width="1.8"/>
            <line x1="32" y1="14" x2="32" y2="23" stroke="#ff7100" stroke-width="1.4"/>
            <line x1="32" y1="41" x2="32" y2="50" stroke="#ff7100" stroke-width="1.4"/>
            <line x1="16" y1="32" x2="23" y2="32" stroke="#ff7100" stroke-width="1.4"/>
            <line x1="41" y1="32" x2="48" y2="32" stroke="#ff7100" stroke-width="1.4"/>
          </svg>
        </div>

        <div class="ed-boot-kicker">${isPreview ? 'SHUTDOWN SEQUENCE PREVIEW · SERVER STAYS ONLINE' : "PILOTS' FEDERATION TELEMETRY INTERFACE"}</div>
        <h1 id="edShutTitle" class="ed-boot-title">SYSTEMS POWERING DOWN</h1>
        <div class="ed-boot-sub">${cmdrLabel}SECURING FLIGHT DATA &amp; ENTERING COLD &amp; DARK</div>

        <div class="ed-boot-divider"></div>

        <div class="ed-boot-progress-wrap is-active">
          <div class="ed-boot-progress-head">
            <span id="edShutFlavorTxt" class="ed-boot-flavor" style="color:var(--ed-orange, #ff7100);">${SHUTDOWN_FLAVOR_STEPS[0].text}</span>
            <span id="edShutPctTxt" class="ed-boot-pct" style="color:var(--ed-green, #00ff66);">100%</span>
          </div>
          <div class="ed-boot-bar-track">
            <div id="edShutBarFill" class="ed-shut-bar-fill"></div>
          </div>

          <div class="ed-shut-grid">
            <div id="edShutNodeTel" class="ed-shut-node">
              <span class="ed-shut-node-left"><span class="ed-shut-pip"></span>TELEMETRY</span>
              <span class="ed-shut-state">ONLINE</span>
            </div>
            <div id="edShutNodeCarto" class="ed-shut-node">
              <span class="ed-shut-node-left"><span class="ed-shut-pip"></span>CARTOGRAPHY</span>
              <span class="ed-shut-state">ONLINE</span>
            </div>
            <div id="edShutNodeMap" class="ed-shut-node">
              <span class="ed-shut-node-left"><span class="ed-shut-pip"></span>SYSTEM MAP</span>
              <span class="ed-shut-state">ONLINE</span>
            </div>
            <div id="edShutNodeCovas" class="ed-shut-node">
              <span class="ed-shut-node-left"><span class="ed-shut-pip"></span>COVAS AUDIO</span>
              <span class="ed-shut-state">ONLINE</span>
            </div>
          </div>
        </div>

        <div class="ed-shut-footer">
          <span id="edShutHintTxt" style="font-size:10px; color:#7789a0; text-align:left;">
            ${isPreview ? 'Preview only — press ESC or click to return' : 'Press ESC or ENTER to skip delay'}
          </span>
          <button id="edShutSkipBtn" type="button" class="ed-shut-skip-btn">
            ${isPreview ? 'CLOSE PREVIEW' : 'SKIP & EXIT NOW'}
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Optional audio cues
    if (cfg.sound) {
      playShutdownPowerDownTone(effectiveMode === 'fast' ? 0.36 : 0.54);
    }
    if (cfg.covas && effectiveMode === 'full') {
      speakShutdownCovasLine();
    } else if (!isPreview) {
      try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
    }

    const titleEl = document.getElementById('edShutTitle');
    const emblemEl = document.getElementById('edShutEmblem');
    const flavorEl = document.getElementById('edShutFlavorTxt');
    const pctEl = document.getElementById('edShutPctTxt');
    const fillEl = document.getElementById('edShutBarFill');
    const hintEl = document.getElementById('edShutHintTxt');
    const skipBtn = document.getElementById('edShutSkipBtn');

    const nodes = [
      { el: document.getElementById('edShutNodeTel'), flushAt: 0.04, offAt: 0.28, flushTxt: 'SAVING', offTxt: 'OFFLINE' },
      { el: document.getElementById('edShutNodeCarto'), flushAt: 0.24, offAt: 0.52, flushTxt: 'SYNCED', offTxt: 'OFFLINE' },
      { el: document.getElementById('edShutNodeMap'), flushAt: 0.48, offAt: 0.74, flushTxt: 'STANDBY', offTxt: 'OFFLINE' },
      { el: document.getElementById('edShutNodeCovas'), flushAt: 0.70, offAt: 0.92, flushTxt: 'STANDBY', offTxt: 'OFFLINE' }
    ];

    const setNodePhase = (node, phase) => {
      if (!node.el || node._phase === phase) return;
      node._phase = phase;
      node.el.classList.remove('is-flushing', 'is-offline');
      const stEl = node.el.querySelector('.ed-shut-state');
      if (phase === 'flushing') {
        node.el.classList.add('is-flushing');
        if (stEl) stEl.innerText = node.flushTxt;
      } else if (phase === 'offline') {
        node.el.classList.add('is-offline');
        if (stEl) stEl.innerText = node.offTxt;
      }
    };

    let finished = false;
    let rafId = null;

    const cleanupListeners = () => {
      window.removeEventListener('keydown', onShutKey);
    };

    const finishShutdown = (wasSkipped = false) => {
      if (finished) return;
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      cleanupListeners();

      // Snap all UI indicators to final Cold & Dark OFFLINE state
      nodes.forEach(n => setNodePhase(n, 'offline'));
      if (fillEl) fillEl.style.width = '0%';
      if (pctEl) {
        pctEl.innerText = '0%';
        pctEl.style.color = 'var(--ed-red, #ff3b3b)';
      }
      if (flavorEl) {
        flavorEl.innerText = SHUTDOWN_FLAVOR_STEPS[SHUTDOWN_FLAVOR_STEPS.length - 1].text;
        flavorEl.style.color = 'var(--ed-red, #ff3b3b)';
      }
      if (titleEl) titleEl.innerText = 'SYSTEMS OFFLINE';
      if (emblemEl) {
        emblemEl.classList.remove('is-powering-down');
        emblemEl.classList.add('is-dark');
      }

      if (isPreview) {
        if (wasSkipped) {
          try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
          if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
          shutdownActive = false;
          return;
        }
        setTimeout(() => {
          overlay.classList.add('is-fading');
          setTimeout(() => {
            if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
            shutdownActive = false;
          }, 340);
        }, 700);
        return;
      }

      if (wasSkipped) {
        try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
      }
      if (skipBtn) skipBtn.style.display = 'none';
      const holdMs = wasSkipped ? 40 : 180;
      setTimeout(() => {
        fireBackendShutdownAndClose(hintEl);
      }, holdMs);
    };

    const onShutKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finishShutdown(true);
      }
    };
    window.addEventListener('keydown', onShutKey);
    if (skipBtn) {
      skipBtn.addEventListener('click', () => finishShutdown(true));
    }

    const startPerf = performance.now();
    const tick = (now) => {
      if (finished) return;
      const elapsed = now - startPerf;
      const rawT = Math.max(0, Math.min(1, elapsed / durationMs));
      const remPct = Math.max(0, Math.round((1 - rawT) * 100));

      if (fillEl) {
        fillEl.style.width = `${remPct}%`;
        if (remPct <= 30) {
          fillEl.style.background = 'var(--ed-red, #ff3b3b)';
        } else if (remPct <= 65) {
          fillEl.style.background = 'linear-gradient(90deg, var(--ed-red, #ff3b3b), var(--ed-orange, #ff7100))';
        }
      }
      if (pctEl) {
        pctEl.innerText = `${remPct}%`;
        pctEl.style.color = remPct <= 30 ? 'var(--ed-red, #ff3b3b)' : (remPct <= 65 ? 'var(--ed-orange, #ff7100)' : 'var(--ed-green, #00ff66)');
      }
      if (emblemEl && rawT >= 0.45) {
        emblemEl.classList.add('is-powering-down');
      }

      let activeFlavor = SHUTDOWN_FLAVOR_STEPS[0].text;
      for (let i = 0; i < SHUTDOWN_FLAVOR_STEPS.length; i++) {
        if (rawT >= SHUTDOWN_FLAVOR_STEPS[i].t) activeFlavor = SHUTDOWN_FLAVOR_STEPS[i].text;
      }
      if (flavorEl && flavorEl.innerText !== activeFlavor) {
        flavorEl.innerText = activeFlavor;
        if (rawT >= 0.90) flavorEl.style.color = 'var(--ed-red, #ff3b3b)';
      }

      nodes.forEach(n => {
        if (rawT >= n.offAt) setNodePhase(n, 'offline');
        else if (rawT >= n.flushAt) setNodePhase(n, 'flushing');
      });

      if (rawT < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        finishShutdown(false);
      }
    };

    rafId = requestAnimationFrame(tick);
  }

  window.startCockpitBootSequence = startCockpitBootSequence;
  window.runCockpitShutdownSequence = runCockpitShutdownSequence;
  window.previewCockpitShutdownSequence = function() {
    runCockpitShutdownSequence({ preview: true });
  };

  window.mountEdBootOverlay = mountBootOverlay;

  function startBootOrFirstRunWizard() {
    if (typeof window.checkFirstRunSetupBeforeBoot === 'function') {
      window.checkFirstRunSetupBeforeBoot(mountBootOverlay);
    } else {
      mountBootOverlay();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startBootOrFirstRunWizard);
  } else {
    startBootOrFirstRunWizard();
  }
})();
