// js/immersion.js
// Reactive Cockpit Immersion Effects Engine + SETTINGS -> IMMERSION Tab
// Includes Thargoid Hyperdiction / EMP Shutdown glitch, Shields Offline flicker, Overheat, Critical Hull, Interdiction, Silent Running Frost & FSD Surge.
// v12: Visibility-aware Settings modal check, mutual COMMS tab reset & closeSettingsModal flag cleanup.

const IMMERSION_DEFAULTS = {
  enabled: true,
  intensity: 'standard', // 'subtle' | 'standard' | 'heavy'
  effects: {
    thargoidEmp: true,
    shieldsOffline: true,
    overheat: true,
    criticalHull: true,
    interdiction: true,
    silentFrost: true,
    fsdSurge: true
  }
};

const IMMERSION_EFFECT_DEFS = [
  {
    key: 'thargoidEmp',
    title: 'Thargoid Hyperdiction & EMP Shutdown',
    desc: 'Xeno green/cyan glitch bursts, power-down dimout, SYSTEMS OFFLINE overlay & reboot sweep',
    badge: 'XENO / EMP',
    color: '#00ff88'
  },
  {
    key: 'shieldsOffline',
    title: 'Shields Offline Impact Glitch',
    desc: 'Brief static flicker & blue-red perimeter shockwave when shields collapse',
    badge: 'COMBAT',
    color: '#4da6ff'
  },
  {
    key: 'overheat',
    title: 'Thermal Overload (Overheating)',
    desc: 'Pulsing amber-red heat haze along screen edges while ship heat exceeds 100%',
    badge: 'THERMAL',
    color: '#ff7100'
  },
  {
    key: 'criticalHull',
    title: 'Critical Hull Red Alert',
    desc: 'Urgent red perimeter pulse when ship hull drops to 50% or 25% critical',
    badge: 'DAMAGE',
    color: '#ff3b3b'
  },
  {
    key: 'interdiction',
    title: 'Interdiction Perimeter Alert',
    desc: 'Rapid tactical warning strobe around viewport edges during interdictions',
    badge: 'ALERT',
    color: '#ffcc00'
  },
  {
    key: 'silentFrost',
    title: 'Silent Running / Low O2 Frost',
    desc: 'Subtle cryogenic ice-blue edge tint during Silent Running or suit oxygen emergency',
    badge: 'STEALTH / O2',
    color: '#7de8ff'
  },
  {
    key: 'fsdSurge',
    title: 'FSD Charge & Hyperspace Surge',
    desc: 'Short cyan-amber energy surge when charging Frame Shift Drive or arriving from jump',
    badge: 'FSD',
    color: '#00d1ff'
  }
];

function loadImmersionConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem('ed_immersion_v1'));
    if (raw && typeof raw === 'object') {
      return {
        ...IMMERSION_DEFAULTS,
        ...raw,
        effects: { ...IMMERSION_DEFAULTS.effects, ...(raw.effects || {}) }
      };
    }
  } catch (e) {}
  return {
    ...IMMERSION_DEFAULTS,
    effects: { ...IMMERSION_DEFAULTS.effects }
  };
}

let immersionConfig = loadImmersionConfig();
window._edImmersionTabActive = false;

function saveImmersionConfig() {
  try {
    localStorage.setItem('ed_immersion_v1', JSON.stringify(immersionConfig));
  } catch (e) {}
}

function getImmersionAlphaScale() {
  if (immersionConfig.intensity === 'subtle') return 0.52;
  if (immersionConfig.intensity === 'heavy') return 1.32;
  return 1.0;
}

// =========================================================================
// CSS & OVERLAY DOM INJECTION (100% POINTER-EVENTS: NONE)
// =========================================================================
function injectImmersionStylesOnce() {
  if (document.getElementById('edImmersionStyles')) return;
  const st = document.createElement('style');
  st.id = 'edImmersionStyles';
  st.textContent = `
    :root {
      --imm-scale: 1;
    }
    #edImmersionLayer {
      position: fixed;
      inset: 0;
      pointer-events: none !important;
      z-index: 9999;
      overflow: hidden;
    }
    #edImmersionLayer * {
      pointer-events: none !important;
    }

    /* Edge Vignette / Pulse Overlays */
    .imm-vignette {
      position: absolute;
      inset: 0;
      opacity: 0;
      transition: opacity 0.35s ease;
    }
    .imm-vignette.is-overheat {
      opacity: calc(0.75 * var(--imm-scale));
      box-shadow: inset 0 0 95px rgba(255, 92, 0, 0.58), inset 0 0 28px rgba(255, 36, 0, 0.55);
      animation: immPulseSlow 1.35s ease-in-out infinite;
    }
    .imm-vignette.is-hull-warn {
      opacity: calc(0.65 * var(--imm-scale));
      box-shadow: inset 0 0 85px rgba(255, 45, 45, 0.48), inset 0 0 22px rgba(255, 25, 25, 0.45);
      animation: immPulseSlow 1.5s ease-in-out infinite;
    }
    .imm-vignette.is-hull-crit {
      opacity: calc(0.92 * var(--imm-scale));
      box-shadow: inset 0 0 120px rgba(255, 24, 24, 0.78), inset 0 0 36px rgba(255, 0, 0, 0.72);
      animation: immPulseFast 0.65s ease-in-out infinite;
    }
    .imm-vignette.is-interdict {
      opacity: calc(0.88 * var(--imm-scale));
      box-shadow: inset 0 0 105px rgba(255, 168, 0, 0.62), inset 0 0 30px rgba(255, 42, 0, 0.68);
      animation: immPulseFast 0.48s ease-in-out infinite;
    }
    .imm-vignette.is-frost {
      opacity: calc(0.70 * var(--imm-scale));
      box-shadow: inset 0 0 110px rgba(105, 224, 255, 0.42), inset 0 0 32px rgba(180, 244, 255, 0.28);
      background: radial-gradient(circle at center, transparent 58%, rgba(80, 195, 240, 0.12) 100%);
    }
    .imm-vignette.is-fsd {
      opacity: calc(0.85 * var(--imm-scale));
      box-shadow: inset 0 0 110px rgba(0, 209, 255, 0.55), inset 0 0 34px rgba(255, 130, 0, 0.42);
      animation: immFsdSurge 1.55s ease-out forwards;
    }
    .imm-vignette.is-shield-hit {
      opacity: calc(0.95 * var(--imm-scale));
      box-shadow: inset 0 0 130px rgba(40, 160, 255, 0.78), inset 0 0 40px rgba(255, 48, 48, 0.65);
      animation: immShieldFlicker 1.25s steps(2, end) forwards;
    }

    /* Thargoid EMP / Hyperdiction Multi-Phase Overlay */
    .imm-xeno-scanlines {
      position: absolute;
      inset: 0;
      opacity: 0;
      background: repeating-linear-gradient(
        0deg,
        rgba(0, 255, 136, 0.08) 0px,
        rgba(0, 255, 136, 0.08) 2px,
        rgba(0, 0, 0, 0.24) 2px,
        rgba(0, 0, 0, 0.24) 5px
      );
      transition: opacity 0.2s ease;
    }
    .imm-xeno-scanlines.active-glitch {
      opacity: calc(0.92 * var(--imm-scale));
      animation: immXenoJitter 0.14s steps(2, end) infinite;
    }
    .imm-xeno-scanlines.active-blackout {
      opacity: calc(0.65 * var(--imm-scale));
      background:
        radial-gradient(circle at center, rgba(0, 28, 18, 0.58) 0%, rgba(0, 8, 6, 0.86) 100%),
        repeating-linear-gradient(0deg, rgba(0, 255, 136, 0.06) 0px, rgba(0, 255, 136, 0.06) 1px, transparent 1px, transparent 4px);
      box-shadow: inset 0 0 140px rgba(0, 255, 128, 0.35);
    }

    .imm-xeno-banner {
      position: absolute;
      left: 50%;
      top: 46%;
      transform: translate(-50%, -50%);
      min-width: 340px;
      max-width: 86vw;
      padding: 16px 24px;
      background: rgba(2, 12, 10, 0.90);
      border: 1px solid #00ff88;
      border-left: 4px solid #00ff88;
      border-right: 4px solid #00ff88;
      box-shadow: 0 0 36px rgba(0, 255, 136, 0.36), inset 0 0 18px rgba(0, 255, 136, 0.16);
      font-family: monospace;
      text-align: center;
      opacity: 0;
      transition: opacity 0.22s ease;
    }
    .imm-xeno-banner.visible {
      opacity: 1;
    }
    .imm-xeno-title {
      color: #00ff88;
      font-size: 16px;
      font-weight: bold;
      letter-spacing: 3px;
      text-shadow: 2px 0 rgba(0, 209, 255, 0.7), -2px 0 rgba(255, 45, 85, 0.65);
      animation: immTextGlitch 0.28s steps(2, end) infinite;
    }
    .imm-xeno-sub {
      color: #9ff7cb;
      font-size: 11px;
      letter-spacing: 1.6px;
      margin-top: 6px;
    }
    .imm-xeno-bar-track {
      width: 100%;
      height: 5px;
      background: rgba(0, 255, 136, 0.15);
      border: 1px solid rgba(0, 255, 136, 0.45);
      margin-top: 11px;
      overflow: hidden;
    }
    .imm-xeno-bar-fill {
      width: 0%;
      height: 100%;
      background: linear-gradient(90deg, #00ff88, #00d1ff);
      transition: width 0.25s linear;
    }

    .imm-reboot-sweep {
      position: absolute;
      left: 0;
      right: 0;
      height: 22vh;
      bottom: -24vh;
      background: linear-gradient(180deg, rgba(0, 209, 255, 0) 0%, rgba(0, 255, 170, 0.36) 50%, rgba(0, 209, 255, 0) 100%);
      opacity: 0;
    }
    .imm-reboot-sweep.sweeping {
      opacity: calc(0.95 * var(--imm-scale));
      animation: immRebootSweep 1.15s cubic-bezier(0.22, 0.61, 0.36, 1) forwards;
    }

    /* Subtle HUD body glitch / power-down transforms */
    body.imm-body-glitch #contentArea {
      animation: immHudShake 0.18s steps(2, end) infinite;
      filter: hue-rotate(48deg) contrast(1.22) saturate(1.45);
    }
    body.imm-body-blackout #contentArea {
      filter: brightness(0.32) saturate(0.25) contrast(1.15);
      transition: filter 0.35s ease;
    }
    body.imm-body-shield-hit #contentArea {
      animation: immShieldShake 0.22s steps(2, end) 4;
    }

    @keyframes immPulseSlow {
      0%, 100% { opacity: calc(0.45 * var(--imm-scale)); }
      50% { opacity: calc(0.88 * var(--imm-scale)); }
    }
    @keyframes immPulseFast {
      0%, 100% { opacity: calc(0.32 * var(--imm-scale)); }
      50% { opacity: calc(0.98 * var(--imm-scale)); }
    }
    @keyframes immFsdSurge {
      0% { opacity: 0; }
      25% { opacity: calc(0.92 * var(--imm-scale)); }
      100% { opacity: 0; }
    }
    @keyframes immShieldFlicker {
      0% { opacity: calc(0.95 * var(--imm-scale)); }
      18% { opacity: 0.15; }
      34% { opacity: calc(0.85 * var(--imm-scale)); }
      55% { opacity: 0.1; }
      72% { opacity: calc(0.55 * var(--imm-scale)); }
      100% { opacity: 0; }
    }
    @keyframes immXenoJitter {
      0% { transform: translate(0, 0) skewX(0deg); }
      25% { transform: translate(-3px, 1px) skewX(1.2deg); }
      50% { transform: translate(3px, -1px) skewX(-1.0deg); }
      75% { transform: translate(-2px, 0) skewX(0.6deg); }
      100% { transform: translate(0, 0) skewX(0deg); }
    }
    @keyframes immHudShake {
      0% { transform: translate(0, 0); }
      25% { transform: translate(-2px, 1px); }
      50% { transform: translate(2px, -1px); }
      75% { transform: translate(-1px, -1px); }
      100% { transform: translate(1px, 1px); }
    }
    @keyframes immShieldShake {
      0% { transform: translate(0, 0); }
      50% { transform: translate(-2px, 1px); }
      100% { transform: translate(2px, -1px); }
    }
    @keyframes immTextGlitch {
      0%, 100% { transform: translate(0, 0); opacity: 1; }
      33% { transform: translate(-2px, 0); opacity: 0.88; }
      66% { transform: translate(2px, 0); opacity: 0.96; }
    }
    @keyframes immRebootSweep {
      0% { bottom: -24vh; opacity: 0.95; }
      100% { bottom: 112vh; opacity: 0; }
    }
  `;
  document.head.appendChild(st);
}

function ensureImmersionLayer() {
  injectImmersionStylesOnce();
  document.documentElement.style.setProperty('--imm-scale', String(getImmersionAlphaScale()));
  let layer = document.getElementById('edImmersionLayer');
  if (layer && document.body.contains(layer)) return layer;
  layer = document.createElement('div');
  layer.id = 'edImmersionLayer';
  layer.innerHTML = `
    <div id="immVigPersistent" class="imm-vignette"></div>
    <div id="immVigTransient" class="imm-vignette"></div>
    <div id="immXenoScanlines" class="imm-xeno-scanlines"></div>
    <div id="immXenoBanner" class="imm-xeno-banner">
      <div id="immXenoTitle" class="imm-xeno-title">SYSTEMS OFFLINE</div>
      <div id="immXenoSub" class="imm-xeno-sub">XENO EMP INTERFERENCE DETECTED // REBOOTING</div>
      <div class="imm-xeno-bar-track"><div id="immXenoBarFill" class="imm-xeno-bar-fill"></div></div>
    </div>
    <div id="immRebootSweep" class="imm-reboot-sweep"></div>
  `;
  document.body.appendChild(layer);
  return layer;
}

// =========================================================================
// EFFECT RUNNERS & STOPPER
// =========================================================================
const _immTimers = [];
let _immTestOverrideUntil = 0;

function clearImmTimers() {
  while (_immTimers.length > 0) {
    clearTimeout(_immTimers.pop());
  }
}

function stopAllImmersionEffects() {
  clearImmTimers();
  _immTestOverrideUntil = 0;
  document.body.classList.remove('imm-body-glitch', 'imm-body-blackout', 'imm-body-shield-hit');
  const vigP = document.getElementById('immVigPersistent');
  const vigT = document.getElementById('immVigTransient');
  const scan = document.getElementById('immXenoScanlines');
  const ban = document.getElementById('immXenoBanner');
  const sweep = document.getElementById('immRebootSweep');
  if (vigP) vigP.className = 'imm-vignette';
  if (vigT) vigT.className = 'imm-vignette';
  if (scan) scan.className = 'imm-xeno-scanlines';
  if (ban) ban.classList.remove('visible');
  if (sweep) sweep.classList.remove('sweeping');
}
window.stopAllImmersionEffects = stopAllImmersionEffects;

function triggerThargoidEmpEffect(force = false) {
  if (!force && (!immersionConfig.enabled || !immersionConfig.effects.thargoidEmp)) return;
  ensureImmersionLayer();
  stopAllImmersionEffects();
  _immTestOverrideUntil = Date.now() + 6500;

  const scan = document.getElementById('immXenoScanlines');
  const ban = document.getElementById('immXenoBanner');
  const titleEl = document.getElementById('immXenoTitle');
  const subEl = document.getElementById('immXenoSub');
  const barEl = document.getElementById('immXenoBarFill');
  const sweep = document.getElementById('immRebootSweep');

  // Phase 1: Violent Xeno Glitch (0 - 1.3s)
  document.body.classList.add('imm-body-glitch');
  if (scan) scan.classList.add('active-glitch');
  if (titleEl) titleEl.innerText = '⚠ HYPERDICTION // EMP SURGE';
  if (subEl) subEl.innerText = 'UNKNOWN THARGOID INTERFERENCE DETECTED';
  if (barEl) barEl.style.width = '8%';
  if (ban) ban.classList.add('visible');

  // Phase 2: Systems Offline Power-Down (1.3s - 4.7s)
  _immTimers.push(setTimeout(() => {
    document.body.classList.remove('imm-body-glitch');
    document.body.classList.add('imm-body-blackout');
    if (scan) {
      scan.classList.remove('active-glitch');
      scan.classList.add('active-blackout');
    }
    if (titleEl) titleEl.innerText = 'SYSTEMS OFFLINE';
    if (subEl) subEl.innerText = 'SHUTDOWN FIELD ACTIVE — REBOOTING CORE BUS...';
    if (barEl) barEl.style.width = '38%';
  }, 1300));

  _immTimers.push(setTimeout(() => {
    if (barEl) barEl.style.width = '76%';
    if (subEl) subEl.innerText = 'RESTORING TELEMETRY & NAVIGATION...';
  }, 3000));

  // Phase 3: Power Restore Sweep (4.7s - 6.1s)
  _immTimers.push(setTimeout(() => {
    document.body.classList.remove('imm-body-blackout');
    if (scan) scan.classList.remove('active-blackout');
    if (titleEl) titleEl.innerText = 'SYSTEMS RESTORED';
    if (subEl) subEl.innerText = 'COMMAND CENTER TELEMETRY ONLINE';
    if (barEl) barEl.style.width = '100%';
    if (sweep) {
      sweep.classList.remove('sweeping');
      void sweep.offsetWidth;
      sweep.classList.add('sweeping');
    }
  }, 4700));

  _immTimers.push(setTimeout(() => {
    if (ban) ban.classList.remove('visible');
    if (sweep) sweep.classList.remove('sweeping');
    _immTestOverrideUntil = 0;
  }, 6100));
}

function triggerTransientEffect(clsName, durationMs, bodyCls = '') {
  ensureImmersionLayer();
  const vigT = document.getElementById('immVigTransient');
  if (!vigT) return;
  vigT.className = 'imm-vignette';
  void vigT.offsetWidth;
  vigT.classList.add(clsName);
  if (bodyCls) document.body.classList.add(bodyCls);

  _immTimers.push(setTimeout(() => {
    vigT.classList.remove(clsName);
    if (bodyCls) document.body.classList.remove(bodyCls);
  }, durationMs));
}

function testImmersionEffect(key) {
  ensureImmersionLayer();
  if (key === 'thargoidEmp') {
    triggerThargoidEmpEffect(true);
    return;
  }
  stopAllImmersionEffects();
  _immTestOverrideUntil = Date.now() + 4200;

  if (key === 'shieldsOffline') {
    triggerTransientEffect('is-shield-hit', 1350, 'imm-body-shield-hit');
    _immTestOverrideUntil = Date.now() + 1450;
  } else if (key === 'overheat') {
    triggerTransientEffect('is-overheat', 3800);
  } else if (key === 'criticalHull') {
    triggerTransientEffect('is-hull-crit', 3800);
  } else if (key === 'interdiction') {
    triggerTransientEffect('is-interdict', 3800);
  } else if (key === 'silentFrost') {
    triggerTransientEffect('is-frost', 3800);
  } else if (key === 'fsdSurge') {
    triggerTransientEffect('is-fsd', 1650);
    _immTestOverrideUntil = Date.now() + 1750;
  }
}
window.testImmersionEffect = testImmersionEffect;

// =========================================================================
// LIVE TELEMETRY WATCHER (SILENT BASELINE ON FIRST POLL)
// =========================================================================
const _immState = {
  initialized: false,
  lastCommTs: '',
  lastSystem: '',
  prevFsdCharging: false
};

function runImmersionTelemetryEngine(payload) {
  if (!payload) return;
  const j = payload.journal || {};
  const status = payload.status || {};
  const flags = Number(status.Flags || 0);
  const flags2 = Number(status.Flags2 || 0);
  const comms = Array.isArray(j.recentComms) ? j.recentComms : [];
  const curSys = String(payload.explorer?.systemName || j.currentSystem || '');
  const fsdCharging = (flags & 131072) !== 0;

  if (!_immState.initialized) {
    _immState.initialized = true;
    _immState.lastCommTs = comms.length > 0 ? (comms[0].timestamp || '') : '';
    _immState.lastSystem = curSys;
    _immState.prevFsdCharging = fsdCharging;
    return;
  }

  if (!immersionConfig.enabled) {
    stopAllImmersionEffects();
    _immState.prevFsdCharging = fsdCharging;
    _immState.lastSystem = curSys;
    if (comms.length > 0 && comms[0].timestamp) _immState.lastCommTs = comms[0].timestamp;
    return;
  }

  ensureImmersionLayer();
  const ef = immersionConfig.effects || {};

  // 1. Persistent state vignette (skip while manual test preview is running)
  if (Date.now() > _immTestOverrideUntil) {
    const vigP = document.getElementById('immVigPersistent');
    if (vigP) {
      const isOverheating = (flags & 1048576) !== 0;
      const isSilent = (flags & 1024) !== 0;
      const isInterdictedFlag = (flags & 8388608) !== 0;
      const isLowO2 = ((flags2 & 1) !== 0) && ((flags2 & 64) !== 0);
      const hullPct = Number(j.shipHull ?? 100);

      let nextCls = 'imm-vignette';
      if (ef.interdiction && isInterdictedFlag) nextCls += ' is-interdict';
      else if (ef.criticalHull && hullPct > 0 && hullPct <= 25) nextCls += ' is-hull-crit';
      else if (ef.overheat && isOverheating) nextCls += ' is-overheat';
      else if (ef.criticalHull && hullPct > 0 && hullPct <= 50) nextCls += ' is-hull-warn';
      else if (ef.silentFrost && (isSilent || isLowO2)) nextCls += ' is-frost';

      if (vigP.className !== nextCls) vigP.className = nextCls;
    }
  }

  // 2. FSD Charge / System Jump Surge
  if (ef.fsdSurge) {
    if ((fsdCharging && !_immState.prevFsdCharging) || (curSys && curSys !== 'UNKNOWN' && curSys !== _immState.lastSystem)) {
      triggerTransientEffect('is-fsd', 1600);
    }
  }
  _immState.prevFsdCharging = fsdCharging;
  _immState.lastSystem = curSys;

  // 3. Event-driven glitches (Thargoid Hyperdiction/EMP, Shields Offline, Interdiction)
  if (comms.length > 0) {
    const newestTs = comms[0].timestamp || '';
    if (newestTs && newestTs > _immState.lastCommTs) {
      const fresh = comms.filter(ev => (ev.timestamp || '') > _immState.lastCommTs).reverse();
      _immState.lastCommTs = newestTs;
      fresh.forEach(ev => {
        const evName = String(ev.event || '');
        const txt = `${ev.Message_Localised || ev.Message || ''} ${ev.From_Localised || ev.From || ''} ${ev.Interdictor || ''}`;
        if (ef.thargoidEmp && (
          evName === 'SystemsShutdown' ||
          /thargoid|hyperdict|shutdown field|xeno/i.test(txt)
        )) {
          triggerThargoidEmpEffect(false);
        } else if (ef.shieldsOffline && evName === 'ShieldState' && ev.ShieldsUp === false) {
          triggerTransientEffect('is-shield-hit', 1350, 'imm-body-shield-hit');
        } else if (ef.interdiction && evName === 'Interdicted') {
          triggerTransientEffect('is-interdict', 3500);
        }
      });
    }
  }
}

// Non-invasive hook into COVAS telemetry loop
(function hookImmersionIntoTelemetry() {
  if (window._edImmersionHooked) return;
  window._edImmersionHooked = true;
  const orig = window.runCovasV3Engine;
  if (typeof orig === 'function') {
    window.runCovasV3Engine = function (payload) {
      try { runImmersionTelemetryEngine(payload); } catch (e) {}
      return orig.apply(this, arguments);
    };
  }
})();

// =========================================================================
// SETTINGS -> IMMERSION TAB UI & INJECTION
// =========================================================================
function setImmersionEnabled(val) {
  immersionConfig.enabled = !!val;
  saveImmersionConfig();
  if (!immersionConfig.enabled) stopAllImmersionEffects();
  refreshImmersionSettingsUI();
}
window.setImmersionEnabled = setImmersionEnabled;

function setImmersionIntensity(level) {
  if (!['subtle', 'standard', 'heavy'].includes(level)) return;
  immersionConfig.intensity = level;
  saveImmersionConfig();
  document.documentElement.style.setProperty('--imm-scale', String(getImmersionAlphaScale()));
  refreshImmersionSettingsUI();
}
window.setImmersionIntensity = setImmersionIntensity;

function setImmersionEffectToggle(key, checked) {
  immersionConfig.effects[key] = !!checked;
  saveImmersionConfig();
  refreshImmersionSettingsUI();
}
window.setImmersionEffectToggle = setImmersionEffectToggle;

function applyImmersionPreset(preset) {
  if (preset === 'all') {
    immersionConfig.enabled = true;
    Object.keys(IMMERSION_DEFAULTS.effects).forEach(k => { immersionConfig.effects[k] = true; });
  } else if (preset === 'ax') {
    immersionConfig.enabled = true;
    immersionConfig.intensity = 'heavy';
    immersionConfig.effects = {
      thargoidEmp: true, shieldsOffline: true, overheat: true,
      criticalHull: true, interdiction: true, silentFrost: false, fsdSurge: false
    };
  } else if (preset === 'subtle') {
    immersionConfig.enabled = true;
    immersionConfig.intensity = 'subtle';
    immersionConfig.effects = {
      thargoidEmp: true, shieldsOffline: true, overheat: true,
      criticalHull: true, interdiction: true, silentFrost: true, fsdSurge: false
    };
  } else if (preset === 'none') {
    Object.keys(IMMERSION_DEFAULTS.effects).forEach(k => { immersionConfig.effects[k] = false; });
    stopAllImmersionEffects();
  }
  saveImmersionConfig();
  document.documentElement.style.setProperty('--imm-scale', String(getImmersionAlphaScale()));
  refreshImmersionSettingsUI();
}
window.applyImmersionPreset = applyImmersionPreset;

function buildImmersionSettingsHtml() {
  const c = immersionConfig;
  const ef = c.effects || {};
  const armedCount = IMMERSION_EFFECT_DEFS.filter(d => !!ef[d.key]).length;

  const mkPill = (active, label, onclick) =>
    `<button type="button" class="visual-pill ${active ? 'active' : ''}" onclick="${onclick}">${label}</button>`;

  const rowsHtml = IMMERSION_EFFECT_DEFS.map(def => `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 9px; background:rgba(0,0,0,0.46); border:1px solid ${ef[def.key] ? 'rgba(0,209,255,0.32)' : 'var(--ed-border)'}; border-left:3px solid ${ef[def.key] ? def.color : '#2c3a4f'};">
      <label style="display:flex; align-items:flex-start; gap:8px; cursor:pointer; flex:1; min-width:0; margin:0;">
        <input type="checkbox" ${ef[def.key] ? 'checked' : ''} onchange="setImmersionEffectToggle('${def.key}', this.checked)" style="margin-top:2px; accent-color:var(--ed-highlight);">
        <div style="min-width:0;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <b style="color:#fff; font-family:monospace; font-size:11.5px;">${def.title}</b>
            <span style="font-family:monospace; font-size:9px; padding:1px 5px; border:1px solid ${def.color}; color:${def.color}; background:rgba(0,0,0,0.4);">${def.badge}</span>
          </div>
          <div style="font-size:10.5px; color:#8fa3bc; margin-top:2px;">${def.desc}</div>
        </div>
      </label>
      <button type="button" class="btn btn-outline btn-small" style="padding:3px 9px; font-size:10px; border-color:${def.color}; color:${def.color}; flex-shrink:0;" onclick="testImmersionEffect('${def.key}')" title="Live preview: ${def.title}">▶ TEST</button>
    </div>
  `).join('');

  return `
    <div id="immersionSettingsPanel" style="display:flex; flex-direction:column; gap:9px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:8px 11px; background:rgba(0,0,0,0.48); border:1px solid var(--ed-border);">
        <div style="display:flex; align-items:center; gap:9px; flex-wrap:wrap;">
          <button type="button" class="btn ${c.enabled ? '' : 'btn-outline'} btn-small" onclick="setImmersionEnabled(${!c.enabled})">
            ${c.enabled ? '● IMMERSION ONLINE' : '○ IMMERSION OFF'}
          </button>
          <span class="ed-badge ${armedCount === 0 ? 'warn' : 'ok'}" style="font-size:10px;">${armedCount}/${IMMERSION_EFFECT_DEFS.length} EFFECTS ARMED</span>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-small" style="border-color:#00ff88; color:#00ff88;" onclick="testImmersionEffect('thargoidEmp')">▶ TEST THARGOID EMP</button>
          <button type="button" class="btn btn-danger btn-small" onclick="stopAllImmersionEffects()" title="Immediately clear any active immersion overlay">■ STOP EFFECTS</button>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
        <div class="visual-control-card" style="padding:7px 10px;">
          <div class="visual-control-head" style="margin-bottom:5px;"><span>EFFECT INTENSITY</span><b style="color:var(--ed-orange);">${c.intensity.toUpperCase()}</b></div>
          <div class="visual-pill-row">
            ${mkPill(c.intensity === 'subtle', 'SUBTLE', "setImmersionIntensity('subtle')")}
            ${mkPill(c.intensity === 'standard', 'STANDARD', "setImmersionIntensity('standard')")}
            ${mkPill(c.intensity === 'heavy', 'HEAVY', "setImmersionIntensity('heavy')")}
          </div>
        </div>
        <div class="visual-control-card" style="padding:7px 10px;">
          <div class="visual-control-head" style="margin-bottom:5px;"><span>QUICK PRESETS</span></div>
          <div class="visual-pill-row">
            ${mkPill(false, 'ALL ON', "applyImmersionPreset('all')")}
            ${mkPill(false, 'COMBAT & AX', "applyImmersionPreset('ax')")}
            ${mkPill(false, 'SUBTLE', "applyImmersionPreset('subtle')")}
            ${mkPill(false, 'NONE', "applyImmersionPreset('none')")}
          </div>
        </div>
      </div>

      <div style="display:flex; flex-direction:column; gap:6px; max-height:360px; overflow-y:auto; padding-right:4px;">
        ${rowsHtml}
      </div>

      <div style="font-family:monospace; font-size:10.5px; color:#7789a0; padding:4px 2px;">
        All immersion overlays are click-through (pointer-events: none) and GPU-composited with zero impact on cockpit controls.
      </div>
    </div>
  `;
}

function refreshImmersionSettingsUI() {
  const panel = document.getElementById('immersionSettingsPanel');
  if (panel && panel.parentElement) {
    panel.parentElement.innerHTML = buildImmersionSettingsHtml();
  }
}

function findImmersionSettingsBody(win) {
  if (!win) return null;
  if (typeof findSettingsContentBody === 'function') return findSettingsContentBody(win);
  let container = win;
  while (container && container.children.length === 1) {
    container = container.children[0];
  }
  const kids = Array.from(container.children);
  const headerIdx = kids.findIndex(el => /COMMAND CENTER SETTINGS/i.test(el.textContent || ''));
  return (headerIdx >= 0 && kids[headerIdx + 1]) ? kids[headerIdx + 1] : null;
}

function getVisibleSettingsWindowForImmersion() {
  const overlay = document.getElementById('settingsModalOverlay');
  if (overlay && overlay.style.display === 'none') return null;
  const win = overlay ? overlay.querySelector('.settings-window') : document.querySelector('.settings-window');
  if (!win) return null;
  if (overlay && getComputedStyle(overlay).display === 'none') return null;
  return win;
}

function activateImmersionSettingsTab() {
  const win = getVisibleSettingsWindowForImmersion();
  if (!win) return;
  window._edImmersionTabActive = true;
  window._edCommsSettingsTabActive = false;

  const tabBtn = win.querySelector('#btnSettingsTabImmersion');
  if (tabBtn && tabBtn.parentElement) {
    Array.from(tabBtn.parentElement.querySelectorAll('button')).forEach(b => {
      b.classList.toggle('btn-outline', b.id !== 'btnSettingsTabImmersion');
    });
  }

  const body = findImmersionSettingsBody(win);
  if (body) {
    body.style.maxHeight = 'none';
    body.style.overflow = 'visible';
    body.innerHTML = buildImmersionSettingsHtml();
  }
}

function injectImmersionTabIntoSettingsModal() {
  const win = getVisibleSettingsWindowForImmersion();
  if (!win) {
    window._edImmersionTabActive = false;
    return;
  }

  const anchorBtn = win.querySelector('#btnSettingsTabComms')
    || Array.from(win.querySelectorAll('button')).find(b => /COVAS/i.test(b.textContent || ''));
  if (!anchorBtn || !anchorBtn.parentElement) return;

  if (!win.querySelector('#btnSettingsTabImmersion')) {
    const btn = document.createElement('button');
    btn.id = 'btnSettingsTabImmersion';
    btn.type = 'button';
    btn.className = `btn ${window._edImmersionTabActive ? '' : 'btn-outline'} btn-small`;
    btn.innerText = 'IMMERSION';
    btn.addEventListener('click', activateImmersionSettingsTab);
    anchorBtn.insertAdjacentElement('afterend', btn);
  }

  Array.from(anchorBtn.parentElement.querySelectorAll('button')).forEach(other => {
    if (other.id === 'btnSettingsTabImmersion' || other.dataset.immResetBound) return;
    other.dataset.immResetBound = '1';
    other.addEventListener('click', () => {
      window._edImmersionTabActive = false;
      const iBtn = win.querySelector('#btnSettingsTabImmersion');
      if (iBtn) iBtn.classList.add('btn-outline');
    });
  });

  if (window._edImmersionTabActive && !win.querySelector('#immersionSettingsPanel')) {
    activateImmersionSettingsTab();
  }
}

(function initImmersionObserver() {
  if (window._edImmersionInit) return;
  window._edImmersionInit = true;

  if (typeof window.closeSettingsModal === 'function' && !window._edImmersionCloseHooked) {
    window._edImmersionCloseHooked = true;
    const origClose = window.closeSettingsModal;
    window.closeSettingsModal = function () {
      window._edImmersionTabActive = false;
      window._edCommsSettingsTabActive = false;
      return origClose.apply(this, arguments);
    };
  }

  let scheduled = false;
  const obs = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      injectImmersionTabIntoSettingsModal();
    });
  });

  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
    injectImmersionTabIntoSettingsModal();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      obs.observe(document.body, { childList: true, subtree: true });
      injectImmersionTabIntoSettingsModal();
    });
  }
})();
