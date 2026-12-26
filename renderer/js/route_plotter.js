// js/route_plotter.js
// In-App Spansh Route Plotter (Neutron Jet Boost Highway + Exact Galaxy Plotter)
// Features:
//  - Dedicated ROUTE PLOTTER page between FLEET and CMDR PROFILE
//  - Live Spansh system autocomplete + live ship Loadout auto-sync (Standard FSD, exact SCO FSD, Guardian FSD Booster & Caspian Mk II 6x)
//  - BUG-040 Fix: Uses true Full-Tank Laden Jump Range (incl. Main Tank + Reserve + Live Cargo/Limpets) instead of empty-tank MaxJumpRange,
//    eliminates optimal_mass inflation in Galaxy Plotter, and adds optional Safety Margin (0 / -0.5 / -1 / -2 LY).
//  - Background Windows Clipboard Auto-Copy (/api/clipboard) with live ON/OFF toggle in both Route Plotter & Dashboard HUD
//  - Auto-Advance on FSDJump + optional COVAS next-waypoint callouts + persistent storage across restarts

const SPANSH_ACTIVE_ROUTE_KEY = 'ed_spansh_active_route_v1';
const SPANSH_SAVED_ROUTES_KEY = 'ed_spansh_saved_routes_v1';
const SPANSH_PREFS_KEY = 'ed_spansh_prefs_v1';

const SPANSH_PREFS_DEFAULTS = {
  mode: 'neutron',          // 'neutron' | 'galaxy'
  autoCopy: true,           // Toggleable anytime during plotting or on HUD
  covasCallouts: true,      // Announce next waypoint + Neutron/Refuel alert on arrival
  efficiency: 60,           // 1..100 (Neutron Plotter)
  superchargeMultiplier: 4, // 4 = Standard Neutron, 6 = Caspian Explorer Mk II
  safetyMarginLy: 0,        // 0 | 0.5 | 1 | 2 LY conservative buffer subtracted when plotting
  useSupercharge: true,     // Galaxy Plotter
  isSupercharged: false,
  useInjections: false,
  excludeSecondary: false,
  refuelEveryScoopable: false,
  algorithm: 'optimistic'
};

// Standard Frontier FSD base parameters (Size 2..8, Rating A..E)
const RP_FSD_POWER = { 2: 2.0, 3: 2.15, 4: 2.3, 5: 2.45, 6: 2.6, 7: 2.75, 8: 2.9 };
const RP_FSD_MULT_STD = { a: 0.012, b: 0.010, c: 0.008, d: 0.010, e: 0.011 };
const RP_FSD_MULT_SCO = { a: 0.013, b: 0.012, c: 0.012, d: 0.009, e: 0.008 };

const RP_FSD_MAX_FUEL_STD = {
  '2a': 0.9, '2b': 0.8, '2c': 0.6, '2d': 0.6, '2e': 0.6,
  '3a': 1.8, '3b': 1.5, '3c': 1.2, '3d': 1.2, '3e': 1.2,
  '4a': 3.0, '4b': 2.5, '4c': 2.0, '4d': 2.0, '4e': 2.0,
  '5a': 5.0, '5b': 4.1, '5c': 3.3, '5d': 3.3, '5e': 3.3,
  '6a': 8.0, '6b': 6.6, '6c': 5.3, '6d': 5.3, '6e': 5.3,
  '7a': 12.8, '7b': 10.6, '7c': 8.5, '7d': 8.5, '7e': 8.5,
  '8a': 20.0, '8b': 16.5, '8c': 13.2, '8d': 13.2, '8e': 13.2
};

const RP_FSD_MAX_FUEL_SCO = {
  '2a': 1.0, '2b': 0.9, '2c': 0.9, '2d': 0.6, '2e': 0.6,
  '3a': 1.9, '3b': 1.8, '3c': 1.8, '3d': 1.2, '3e': 1.2,
  '4a': 3.2, '4b': 3.0, '4c': 3.0, '4d': 2.0, '4e': 2.0,
  '5a': 5.2, '5b': 5.0, '5c': 5.0, '5d': 3.3, '5e': 3.3,
  '6a': 8.3, '6b': 8.0, '6c': 8.0, '6d': 5.3, '6e': 5.3,
  '7a': 12.8, '7b': 12.8, '7c': 12.8, '7d': 8.5, '7e': 8.5,
  '8a': 20.4, '8b': 20.0, '8c': 20.0, '8d': 13.2, '8e': 13.2
};

const RP_FSD_OPT_MASS_STD = {
  '2a': 90, '2b': 75, '2c': 60, '2d': 54, '2e': 48,
  '3a': 150, '3b': 125, '3c': 100, '3d': 90, '3e': 80,
  '4a': 525, '4b': 438, '4c': 350, '4d': 315, '4e': 280,
  '5a': 1050, '5b': 875, '5c': 700, '5d': 630, '5e': 560,
  '6a': 1800, '6b': 1500, '6c': 1200, '6d': 1080, '6e': 960,
  '7a': 2700, '7b': 2250, '7c': 1800, '7d': 1620, '7e': 1440,
  '8a': 4200, '8b': 3500, '8c': 2800, '8d': 2520, '8e': 2240
};

const RP_FSD_OPT_MASS_SCO = {
  '2a': 100, '2b': 90, '2c': 90, '2d': 90, '2e': 60,
  '3a': 167, '3b': 150, '3c': 150, '3d': 150, '3e': 100,
  '4a': 585, '4b': 525, '4c': 525, '4d': 525, '4e': 350,
  '5a': 1175, '5b': 1050, '5c': 1050, '5d': 1050, '5e': 700,
  '6a': 2000, '6b': 1800, '6c': 1800, '6d': 1800, '6e': 1200,
  '7a': 3000, '7b': 2700, '7c': 2700, '7d': 2700, '7e': 1800,
  '8a': 4670, '8b': 4200, '8c': 4200, '8d': 4200, '8e': 2800
};

const RP_GUARDIAN_BOOST = { 1: 4.0, 2: 6.0, 3: 7.75, 4: 9.25, 5: 10.5 };

const RP_QUICK_DESTS = [
  'Colonia',
  'Sagittarius A*',
  'Beagle Point',
  'Sol',
  'Shinrarta Dezhra',
  "Jackson's Lighthouse"
];

function rpEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function rpCleanSysName(val, fallback = '') {
  if (typeof val === 'string') {
    const s = val.trim();
    if (s && !/^\[object\s+[^\]]+\]$/i.test(s)) return s;
  } else if (val && typeof val === 'object') {
    const nested = val.name || val.system || val.system_name || val.StarSystem || val.label || '';
    if (typeof nested === 'string') {
      const s = nested.trim();
      if (s && !/^\[object\s+[^\]]+\]$/i.test(s)) return s;
    }
  }
  if (typeof fallback === 'string') {
    const fb = fallback.trim();
    if (fb && !/^\[object\s+[^\]]+\]$/i.test(fb)) return fb;
  }
  return '';
}

function rpSanitizeRouteObj(routeObj, fallbackFrom = '', fallbackTo = '') {
  if (!routeObj || typeof routeObj !== 'object') return routeObj;
  const jumps = Array.isArray(routeObj.jumps) ? routeObj.jumps : [];
  jumps.forEach(wp => {
    if (wp && typeof wp === 'object') {
      wp.system = rpCleanSysName(wp.system, rpCleanSysName(wp.name || wp.system_name, 'Unknown System'));
    }
  });
  const lastWpSys = jumps.length > 0 ? rpCleanSysName(jumps[jumps.length - 1]?.system) : '';
  routeObj.from = rpCleanSysName(routeObj.from, fallbackFrom) || 'Start';
  routeObj.to = rpCleanSysName(routeObj.to, lastWpSys || fallbackTo) || 'Destination';
  return routeObj;
}

function rpCalcJumpRange(optMass, totalMass, maxFuel, fuelMult, fuelPower, rangeBoost) {
  const m = Math.max(10, Number(totalMass || 0));
  const om = Math.max(1, Number(optMass || 0));
  const mf = Math.max(0.1, Number(maxFuel || 0.5));
  const fm = Math.max(0.001, Number(fuelMult || 0.012));
  const fp = Math.max(1.0, Number(fuelPower || 2.45));
  const rb = Math.max(0, Number(rangeBoost || 0));
  return (om / m) * Math.pow(mf / fm, 1 / fp) + rb;
}

function loadSpanshPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(SPANSH_PREFS_KEY));
    if (raw && typeof raw === 'object') {
      return { ...SPANSH_PREFS_DEFAULTS, ...raw };
    }
  } catch (e) {}
  return { ...SPANSH_PREFS_DEFAULTS };
}

function saveSpanshPrefs() {
  try {
    localStorage.setItem(SPANSH_PREFS_KEY, JSON.stringify(rpState.prefs));
  } catch (e) {}
}

function loadActiveSpanshRoute() {
  try {
    const raw = JSON.parse(localStorage.getItem(SPANSH_ACTIVE_ROUTE_KEY));
    if (raw && typeof raw === 'object' && Array.isArray(raw.jumps) && raw.jumps.length > 0) {
      return rpSanitizeRouteObj(raw);
    }
  } catch (e) {}
  return null;
}

function saveActiveSpanshRoute(routeObj) {
  try {
    if (routeObj) {
      localStorage.setItem(SPANSH_ACTIVE_ROUTE_KEY, JSON.stringify(routeObj));
    } else {
      localStorage.removeItem(SPANSH_ACTIVE_ROUTE_KEY);
    }
  } catch (e) {}
}

function loadSavedSpanshRoutes() {
  try {
    const raw = JSON.parse(localStorage.getItem(SPANSH_SAVED_ROUTES_KEY));
    if (Array.isArray(raw)) return raw.slice(0, 6).map(r => rpSanitizeRouteObj(r));
  } catch (e) {}
  return [];
}

function saveSavedSpanshRoutes(list) {
  try {
    localStorage.setItem(SPANSH_SAVED_ROUTES_KEY, JSON.stringify((list || []).slice(0, 6)));
  } catch (e) {}
}

const rpState = {
  prefs: loadSpanshPrefs(),
  activeRoute: loadActiveSpanshRoute(),
  previewRoute: null,
  savedRoutes: loadSavedSpanshRoutes(),
  form: {
    from: '',
    to: '',
    range: 60.0,
    maxRange: 60.0,
    fullTankRange: 60.0,
    rangeManuallyEdited: false,
    tankSize: 32,
    internalTankSize: 0.5,
    baseMass: 320,
    optimalMass: 1050,
    maxFuelPerJump: 5.0,
    fuelPower: 2.45,
    fuelMultiplier: 0.012,
    rangeBoost: 0,
    cargo: 0,
    shipLabel: '',
    fsdLabel: ''
  },
  isPlotting: false,
  plotStatusText: '',
  plotError: '',
  pollTimer: null,
  activeJobId: '',
  lastCopiedText: '',
  lastCopiedAt: 0,
  lastTelemetrySystem: '',
  acTimers: {},
  acResults: { from: [], to: [] }
};

function hasActiveSpanshPlotterRoute() {
  const r = rpState.activeRoute;
  if (!r || !Array.isArray(r.jumps) || r.jumps.length === 0) return false;
  const idx = Math.max(0, Number(r.currentIndex || 0));
  return idx < r.jumps.length;
}
window.hasActiveSpanshPlotterRoute = hasActiveSpanshPlotterRoute;

// Default to ACTIVE ROUTE (in-game) unless an active Galaxy Plotter route is running
window.navRouteSource = hasActiveSpanshPlotterRoute() ? 'spansh' : 'ingame';
try { localStorage.setItem('ed_nav_route_source', window.navRouteSource); } catch (e) {}

// =========================================================================
// LIVE SHIP PROFILE EXTRACTION FROM JOURNAL LOADOUT (EXACT FRONTIER FSD MATH)
// =========================================================================
function extractLiveShipParams() {
  const j = (typeof cachedJournalState !== 'undefined' && cachedJournalState) ? cachedJournalState : {};
  const ld = j.latestLoadout || {};
  const payload = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) ? latestTelemetryPayload : {};
  const liveSys = String(payload.explorer?.systemName || j.currentSystem || '').trim();

  let fsdSize = 5;
  let fsdRating = 'a';
  let isSco = false;
  let isMkII = false;
  let optMass = 0;
  let maxFuel = 0;
  let rangeBoost = 0;

  if (Array.isArray(ld.Modules)) {
    const fsd = ld.Modules.find(m => m && String(m.Slot || '').toLowerCase() === 'frameshiftdrive');
    if (fsd && fsd.Item) {
      const it = String(fsd.Item).toLowerCase();
      isSco = it.includes('overcharge');
      isMkII = it.includes('mkii') || it.includes('mk2');
      const m = it.match(/size(\d+)_class(\d+)/);
      if (m) {
        fsdSize = Math.max(2, Math.min(8, Number(m[1])));
        const clsMap = { 1: 'e', 2: 'd', 3: 'c', 4: 'b', 5: 'a' };
        fsdRating = clsMap[Number(m[2])] || 'a';
      }
      const key = `${fsdSize}${fsdRating}`;
      optMass = (isSco ? RP_FSD_OPT_MASS_SCO[key] : RP_FSD_OPT_MASS_STD[key]) || RP_FSD_OPT_MASS_STD[key] || 1050;
      maxFuel = (isSco ? RP_FSD_MAX_FUEL_SCO[key] : RP_FSD_MAX_FUEL_STD[key]) || RP_FSD_MAX_FUEL_STD[key] || 5.0;

      // Apply live Engineering modifiers directly from Loadout (exact FSDOptimalMass & MaxFuelPerJump!)
      if (fsd.Engineering && Array.isArray(fsd.Engineering.Modifiers)) {
        fsd.Engineering.Modifiers.forEach(mod => {
          if (!mod || !mod.Label) return;
          const lbl = String(mod.Label).toLowerCase();
          if (lbl === 'fsdoptimalmass' && Number(mod.Value) > 0) {
            optMass = Number(mod.Value);
          } else if (lbl === 'maxfuelperjump' && Number(mod.Value) > 0) {
            maxFuel = Number(mod.Value);
          }
        });
      }
    }

    // Detect Guardian FSD Booster
    const booster = ld.Modules.find(m => m && String(m.Item || '').toLowerCase().includes('int_guardianfsdbooster'));
    if (booster && booster.Item) {
      const bm = String(booster.Item).toLowerCase().match(/size(\d+)/);
      if (bm && RP_GUARDIAN_BOOST[Number(bm[1])]) {
        rangeBoost = RP_GUARDIAN_BOOST[Number(bm[1])];
      }
    }
  }

  const fuelPower = RP_FSD_POWER[fsdSize] || 2.45;
  const fuelMultiplier = (isSco ? RP_FSD_MULT_SCO[fsdRating] : RP_FSD_MULT_STD[fsdRating]) || 0.012;
  const fsdKey = `${fsdSize}${fsdRating}`;
  if (!optMass) optMass = (isSco ? RP_FSD_OPT_MASS_SCO[fsdKey] : RP_FSD_OPT_MASS_STD[fsdKey]) || 1050;
  if (!maxFuel) maxFuel = (isSco ? RP_FSD_MAX_FUEL_SCO[fsdKey] : RP_FSD_MAX_FUEL_STD[fsdKey]) || 5.0;

  const tankSize = Number(ld.FuelCapacity?.Main || 32);
  const internalTankSize = Number(ld.FuelCapacity?.Reserve || 0.5);
  const baseMass = Number(ld.UnladenMass || 320);
  const journalMaxRange = Number(ld.MaxJumpRange || 0);

  // Prefer real-time Status.json Cargo (tracks limpets & cargo every 500ms), fallback to Cargo.json
  const statusCargo = (payload.status && payload.status.Cargo !== undefined && payload.status.Cargo !== null)
    ? Number(payload.status.Cargo)
    : null;
  const fileCargo = (payload.cargo && payload.cargo.Count !== undefined) ? Number(payload.cargo.Count) : 0;
  const cargoCount = Math.max(0, Math.round(statusCargo !== null && !Number.isNaN(statusCargo) ? statusCargo : fileCargo));

  // Cross-calibrate optMass against Frontier's exact Loadout.MaxJumpRange formula:
  // Frontier computes MaxJumpRange with 0 cargo and EXACTLY 1 jump of fuel (UnladenMass + maxFuelPerJump) — NOT a full tank!
  const minJumpMass = Math.max(10, baseMass + Math.min(tankSize, maxFuel));
  const formulaMaxRange = rpCalcJumpRange(optMass, minJumpMass, maxFuel, fuelMultiplier, fuelPower, rangeBoost);

  if (journalMaxRange > rangeBoost + 1 && baseMass > 10) {
    // Only adjust optMass when a special/unlisted FSD (e.g., Pre-Engineered V1 or Mk II) differs from base table
    if (Math.abs(formulaMaxRange - journalMaxRange) > 0.03) {
      const calcOpt = (journalMaxRange - rangeBoost) * minJumpMass / Math.pow(maxFuel / fuelMultiplier, 1 / fuelPower);
      if (calcOpt > 20 && calcOpt < 45000) {
        optMass = Number(calcOpt.toFixed(2));
      }
    }
  }

  // Compute BOTH true empty-tank MaxJumpRange AND true Full-Tank Laden Jump Range (main + reserve + cargo/limpets)
  const trueMaxRange = journalMaxRange > 1
    ? journalMaxRange
    : rpCalcJumpRange(optMass, minJumpMass, maxFuel, fuelMultiplier, fuelPower, rangeBoost);
  const fullLadenMass = Math.max(10, baseMass + tankSize + internalTankSize + cargoCount);
  const fullTankLadenRange = rpCalcJumpRange(optMass, fullLadenMass, maxFuel, fuelMultiplier, fuelPower, rangeBoost);

  const shipModel = String(j.shipModel || ld.Ship || '').replace(/_/g, ' ').toUpperCase();
  const shipName = String(j.shipName || '').toUpperCase();
  const shipLabel = shipModel ? (shipName ? `${shipName} (${shipModel})` : shipModel) : '';
  const fsdLabel = `${fsdSize}${fsdRating.toUpperCase()}${isSco ? ' SCO' : ''}${isMkII ? ' Mk II' : ''}`;
  const isCaspian = /caspian/i.test(shipModel) || /caspian/i.test(shipName);

  return {
    liveSys: (liveSys && liveSys !== 'UNKNOWN') ? liveSys : '',
    range: Number(Math.max(5, fullTankLadenRange).toFixed(2)),
    fullTankRange: Number(Math.max(5, fullTankLadenRange).toFixed(2)),
    maxRange: Number(Math.max(5, trueMaxRange).toFixed(2)),
    tankSize: Number(tankSize.toFixed(1)),
    internalTankSize: Number(internalTankSize.toFixed(2)),
    baseMass: Number(baseMass.toFixed(1)),
    optimalMass: Number(optMass.toFixed(1)),
    maxFuelPerJump: Number(maxFuel.toFixed(2)),
    fuelPower,
    fuelMultiplier,
    rangeBoost,
    cargo: cargoCount,
    shipLabel,
    fsdLabel,
    isCaspian
  };
}

function applyExtractedShipInfoToForm(info, forceFrom = false) {
  if (!info) return;
  if ((forceFrom || !rpState.form.from) && info.liveSys) {
    rpState.form.from = info.liveSys;
  }
  rpState.form.range = info.fullTankRange;
  rpState.form.fullTankRange = info.fullTankRange;
  rpState.form.maxRange = info.maxRange;
  rpState.form.rangeManuallyEdited = false;
  rpState.form.tankSize = info.tankSize;
  rpState.form.internalTankSize = info.internalTankSize;
  rpState.form.baseMass = info.baseMass;
  rpState.form.optimalMass = info.optimalMass;
  rpState.form.maxFuelPerJump = info.maxFuelPerJump;
  rpState.form.fuelPower = info.fuelPower;
  rpState.form.fuelMultiplier = info.fuelMultiplier;
  rpState.form.rangeBoost = info.rangeBoost;
  rpState.form.cargo = info.cargo;
  rpState.form.shipLabel = info.shipLabel;
  rpState.form.fsdLabel = info.fsdLabel;

  // Auto-select 6x supercharge multiplier if flying the Caspian Explorer
  if (info.isCaspian && rpState.prefs.superchargeMultiplier === 4) {
    rpState.prefs.superchargeMultiplier = 6;
    saveSpanshPrefs();
  }
}

function syncRoutePlotterFromLiveShip(forceFrom = false) {
  const info = extractLiveShipParams();
  applyExtractedShipInfoToForm(info, forceFrom);
  refreshRoutePlotterPanels();
}
window.syncRoutePlotterFromLiveShip = syncRoutePlotterFromLiveShip;

function recomputeRangeAfterMassEdit() {
  const f = rpState.form;
  if (f.rangeManuallyEdited) return;
  const fullMass = Math.max(10, Number(f.baseMass || 320) + Number(f.tankSize || 32) + Number(f.internalTankSize || 0.5) + Math.max(0, Number(f.cargo || 0)));
  const minMass = Math.max(10, Number(f.baseMass || 320) + Math.min(Number(f.tankSize || 32), Number(f.maxFuelPerJump || 5)));
  const newFull = rpCalcJumpRange(f.optimalMass, fullMass, f.maxFuelPerJump, f.fuelMultiplier, f.fuelPower, f.rangeBoost);
  const newMax = rpCalcJumpRange(f.optimalMass, minMass, f.maxFuelPerJump, f.fuelMultiplier, f.fuelPower, f.rangeBoost);
  f.fullTankRange = Number(Math.max(5, newFull).toFixed(2));
  f.maxRange = Number(Math.max(5, newMax).toFixed(2));
  f.range = f.fullTankRange;

  const rInp = document.getElementById('rpInputRange');
  if (rInp) rInp.value = f.range.toFixed(2);
  updateRangeMetaSummaryDom();
}

function updateRangeMetaSummaryDom() {
  const el = document.getElementById('rpRangeMetaLine');
  if (!el) return;
  const f = rpState.form;
  const margin = Math.max(0, Number(rpState.prefs.safetyMarginLy || 0));
  const effPlot = Math.max(5, Number(f.range || 0) - margin);
  const maxBit = f.maxRange > 0 ? ` · Empty Max: <span style="color:#9bb0c9;">${Number(f.maxRange).toFixed(2)} LY</span>` : '';
  const marginBit = margin > 0
    ? ` · <b style="color:var(--ed-orange);">Plot: ${effPlot.toFixed(2)} LY (-${margin} LY)</b>`
    : '';
  el.innerHTML = `Full Tank (${Number(f.tankSize || 0)}T + ${Number(f.cargo || 0)}T cargo): <b style="color:var(--ed-green);">${Number(f.fullTankRange || f.range || 0).toFixed(2)} LY</b>${maxBit}${marginBit}`;
}

// =========================================================================
// BACKGROUND CLIPBOARD HELPER (WORKS WHILE ELITE DANGEROUS IS FOCUSED)
// =========================================================================
async function copyWaypointToClipboard(systemName, silent = false) {
  const txt = String(systemName || '').trim();
  if (!txt) return false;
  let ok = false;

  if (window.ED_DESKTOP_MODE) {
    try {
      const res = await fetch('/api/clipboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: txt })
      });
      const json = await res.json();
      if (res.ok && json && json.ok) ok = true;
    } catch (e) {}
  }

  if (!ok && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(txt);
      ok = true;
    } catch (e) {}
  }

  if (ok) {
    rpState.lastCopiedText = txt;
    rpState.lastCopiedAt = Date.now();
    if (!silent) {
      refreshRoutePlotterRightPanel();
      renderSpanshHudRoute();
    }
  }
  return ok;
}
window.copyWaypointToClipboard = copyWaypointToClipboard;

// =========================================================================
// LIVE TOGGLES (AUTO-COPY / COVAS / MODE / SAFETY MARGIN / HUD ROUTE SOURCE)
// =========================================================================
function toggleSpanshAutoCopy() {
  rpState.prefs.autoCopy = !rpState.prefs.autoCopy;
  saveSpanshPrefs();
  refreshRoutePlotterPanels();
  renderSpanshHudRoute();
}
window.toggleSpanshAutoCopy = toggleSpanshAutoCopy;

function toggleSpanshCovasCallouts() {
  rpState.prefs.covasCallouts = !rpState.prefs.covasCallouts;
  saveSpanshPrefs();
  refreshRoutePlotterLeftPanel();
}
window.toggleSpanshCovasCallouts = toggleSpanshCovasCallouts;

function setSpanshPlotterMode(mode) {
  rpState.prefs.mode = mode === 'galaxy' ? 'galaxy' : 'neutron';
  saveSpanshPrefs();
  refreshRoutePlotterLeftPanel();
}
window.setSpanshPlotterMode = setSpanshPlotterMode;

function setSpanshSafetyMargin(ly) {
  const val = Math.max(0, Math.min(5, Number(ly || 0)));
  rpState.prefs.safetyMarginLy = val;
  saveSpanshPrefs();
  refreshRoutePlotterLeftPanel();
}
window.setSpanshSafetyMargin = setSpanshSafetyMargin;

function setSpanshPrefField(key, value) {
  rpState.prefs[key] = value;
  saveSpanshPrefs();
  if (key === 'efficiency' || key === 'superchargeMultiplier') {
    const effValEl = document.getElementById('rpEffValLabel');
    if (effValEl && key === 'efficiency') effValEl.innerText = `${value}%`;
  }
}
window.setSpanshPrefField = setSpanshPrefField;

function setSpanshFormField(key, value) {
  rpState.form[key] = value;
  if (key === 'range') {
    rpState.form.rangeManuallyEdited = true;
    updateRangeMetaSummaryDom();
  } else if (key === 'tankSize' || key === 'cargo' || key === 'rangeBoost') {
    recomputeRangeAfterMassEdit();
  }
}
window.setSpanshFormField = setSpanshFormField;

function setSpanshQuickDestination(sysName) {
  rpState.form.to = sysName;
  const el = document.getElementById('rpInputTo');
  if (el) el.value = sysName;
  closeSpanshAutocomplete('to');
}
window.setSpanshQuickDestination = setSpanshQuickDestination;

function pullCurrentSystemToFrom() {
  const info = extractLiveShipParams();
  if (info.liveSys) {
    rpState.form.from = info.liveSys;
    const el = document.getElementById('rpInputFrom');
    if (el) el.value = info.liveSys;
    closeSpanshAutocomplete('from');
  }
}
window.pullCurrentSystemToFrom = pullCurrentSystemToFrom;

function swapSpanshFromTo() {
  const tmp = rpState.form.from;
  rpState.form.from = rpState.form.to;
  rpState.form.to = tmp;
  const fEl = document.getElementById('rpInputFrom');
  const tEl = document.getElementById('rpInputTo');
  if (fEl) fEl.value = rpState.form.from;
  if (tEl) tEl.value = rpState.form.to;
}
window.swapSpanshFromTo = swapSpanshFromTo;

function switchNavRouteSource(src) {
  window.navRouteSource = src === 'spansh' ? 'spansh' : 'ingame';
  window._userForcedEmptySpanshTab = (window.navRouteSource === 'spansh' && !hasActiveSpanshPlotterRoute());
  try { localStorage.setItem('ed_nav_route_source', window.navRouteSource); } catch (e) {}
  syncNavRouteSourceTabs();
  if (window.navRouteSource === 'spansh') {
    renderSpanshHudRoute();
  } else if (typeof renderActiveNavRoute === 'function' && typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
    const routeBox = document.getElementById('navRouteInfo');
    if (routeBox) routeBox.dataset.lastRenderHtml = '';
    renderActiveNavRoute(latestTelemetryPayload.navRoute, cachedJournalState.currentSystem || 'UNKNOWN');
  }
}
window.switchNavRouteSource = switchNavRouteSource;

function syncNavRouteSourceTabs() {
  const tIn = document.getElementById('navSrcTabIngame');
  const tSp = document.getElementById('navSrcTabSpansh');
  if (tIn) tIn.classList.toggle('active-tab', window.navRouteSource !== 'spansh');
  if (tSp) {
    tSp.classList.toggle('active-tab', window.navRouteSource === 'spansh');
    const rem = getActiveSpanshRemainingCount();
    tSp.innerText = rpState.activeRoute ? `GALAXY PLOTTER (${rem})` : 'GALAXY PLOTTER';
  }
}
window.syncNavRouteSourceTabs = syncNavRouteSourceTabs;

function getActiveSpanshRemainingCount() {
  const r = rpState.activeRoute;
  if (!r || !Array.isArray(r.jumps)) return 0;
  const idx = Math.max(0, Number(r.currentIndex || 0));
  return Math.max(0, r.jumps.length - idx);
}

// =========================================================================
// LIVE SPANSH AUTOCOMPLETE
// =========================================================================
function closeSpanshAutocomplete(field) {
  const box = document.getElementById(field === 'from' ? 'rpAcFrom' : 'rpAcTo');
  if (box) box.style.display = 'none';
}

function selectSpanshAutocomplete(field, sysName) {
  rpState.form[field] = sysName;
  const inp = document.getElementById(field === 'from' ? 'rpInputFrom' : 'rpInputTo');
  if (inp) inp.value = sysName;
  closeSpanshAutocomplete(field);
}
window.selectSpanshAutocomplete = selectSpanshAutocomplete;

function onSpanshSystemInput(field, val) {
  rpState.form[field] = val;
  if (rpState.acTimers[field]) clearTimeout(rpState.acTimers[field]);
  const clean = String(val || '').trim();
  if (clean.length < 2) {
    closeSpanshAutocomplete(field);
    return;
  }
  rpState.acTimers[field] = setTimeout(async () => {
    try {
      const res = await fetch(`/api/spansh/systems?q=${encodeURIComponent(clean)}`);
      if (!res.ok) return;
      const json = await res.json();
      const list = (json && Array.isArray(json.systems)) ? json.systems : [];
      rpState.acResults[field] = list;
      const box = document.getElementById(field === 'from' ? 'rpAcFrom' : 'rpAcTo');
      if (!box) return;
      if (list.length === 0) {
        box.style.display = 'none';
        return;
      }
      box.innerHTML = list.map(name => `
        <div onmousedown="event.preventDefault(); selectSpanshAutocomplete('${field}', '${rpEsc(name).replace(/'/g, "\\'")}')" style="padding:5px 8px; cursor:pointer; font-family:monospace; font-size:11.5px; color:#e6eff9; border-bottom:1px solid rgba(255,255,255,0.06);" onmouseover="this.style.background='rgba(0,209,255,0.18)'" onmouseout="this.style.background='transparent'">${rpEsc(name)}</div>
      `).join('');
      box.style.display = 'block';
    } catch (e) {}
  }, 240);
}
window.onSpanshSystemInput = onSpanshSystemInput;

// =========================================================================
// ROUTE SUBMISSION & ASYNC JOB POLLING
// =========================================================================
function cancelSpanshPlot() {
  if (rpState.pollTimer) {
    clearTimeout(rpState.pollTimer);
    rpState.pollTimer = null;
  }
  rpState.isPlotting = false;
  rpState.activeJobId = '';
  rpState.plotStatusText = 'Plot cancelled.';
  refreshRoutePlotterPanels();
}
window.cancelSpanshPlot = cancelSpanshPlot;

async function startSpanshRoutePlot() {
  if (rpState.isPlotting) return;
  closeSpanshAutocomplete('from');
  closeSpanshAutocomplete('to');

  const from = String(rpState.form.from || '').trim();
  const to = String(rpState.form.to || '').trim();
  const rawRange = Number(rpState.form.range || 0);
  const safetyMargin = Math.max(0, Number(rpState.prefs.safetyMarginLy || 0));
  const plotRange = Number(Math.max(1.5, rawRange - safetyMargin).toFixed(2));
  const mode = rpState.prefs.mode === 'galaxy' ? 'galaxy' : 'neutron';

  if (!from || !to) {
    rpState.plotError = 'Enter both a starting system and destination system.';
    refreshRoutePlotterLeftPanel();
    return;
  }
  if (from.toLowerCase() === to.toLowerCase()) {
    rpState.plotError = 'Start and destination systems cannot be identical.';
    refreshRoutePlotterLeftPanel();
    return;
  }
  if (!(rawRange > 1 && rawRange <= 500)) {
    rpState.plotError = 'Jump range must be between 1 and 500 LY.';
    refreshRoutePlotterLeftPanel();
    return;
  }

  rpState.isPlotting = true;
  rpState.plotError = '';
  rpState.plotStatusText = `Submitting ${mode === 'galaxy' ? 'Galaxy' : 'Neutron'} route to Spansh...`;
  refreshRoutePlotterPanels();

  const tankSize = Math.max(2, Number(rpState.form.tankSize || 32));
  const internalTank = Math.max(0.1, Number(rpState.form.internalTankSize || 0.5));
  const baseMass = Math.max(20, Number(rpState.form.baseMass || 320));
  const maxFuel = Math.max(0.5, Number(rpState.form.maxFuelPerJump || 5.0));
  const fuelPower = Number(rpState.form.fuelPower || 2.45);
  const fuelMult = Number(rpState.form.fuelMultiplier || 0.012);
  const rangeBoost = Math.max(0, Number(rpState.form.rangeBoost || 0));
  const cargo = Math.max(0, Math.round(Number(rpState.form.cargo || 0)));

  // Use true calibrated optimal_mass directly when unedited & no safety margin;
  // if user edited Jump Range or applied a safety margin, derive exact full-tank laden optimal_mass cleanly (zero inflation!)
  let optMass = Number(rpState.form.optimalMass || 1050);
  if ((rpState.form.rangeManuallyEdited || safetyMargin > 0) && plotRange > rangeBoost + 1) {
    const fullLadenMass = baseMass + tankSize + internalTank + cargo;
    const derived = (plotRange - rangeBoost) * fullLadenMass / Math.pow(maxFuel / fuelMult, 1 / fuelPower);
    if (derived > 20 && derived < 45000) optMass = Number(derived.toFixed(1));
  }

  const reqBody = mode === 'galaxy'
    ? {
        mode: 'galaxy',
        from,
        to,
        isSupercharged: !!rpState.prefs.isSupercharged,
        useSupercharge: !!rpState.prefs.useSupercharge,
        useInjections: !!rpState.prefs.useInjections,
        excludeSecondary: !!rpState.prefs.excludeSecondary,
        refuelEveryScoopable: !!rpState.prefs.refuelEveryScoopable,
        algorithm: rpState.prefs.algorithm || 'optimistic',
        cargo,
        superchargeMultiplier: Number(rpState.prefs.superchargeMultiplier || 4),
        fuelPower,
        fuelMultiplier: fuelMult,
        optimalMass: optMass,
        baseMass,
        tankSize,
        internalTankSize: internalTank,
        maxFuelPerJump: maxFuel,
        rangeBoost
      }
    : {
        mode: 'neutron',
        from,
        to,
        range: plotRange,
        efficiency: Number(rpState.prefs.efficiency || 60),
        superchargeMultiplier: Number(rpState.prefs.superchargeMultiplier || 4)
      };

  try {
    const res = await fetch('/api/spansh/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reqBody)
    });
    const json = await res.json();
    if (!res.ok || !json || !json.ok || !json.job) {
      throw new Error((json && json.error) || 'Failed to start Spansh route calculation.');
    }

    rpState.activeJobId = json.job;
    rpState.plotStatusText = 'Spansh is calculating route...';
    refreshRoutePlotterPanels();
    pollSpanshRouteJob(json.job, mode, 0);
  } catch (err) {
    rpState.isPlotting = false;
    rpState.plotError = err.message || 'Could not reach Spansh.';
    rpState.plotStatusText = '';
    refreshRoutePlotterPanels();
  }
}
window.startSpanshRoutePlot = startSpanshRoutePlot;

async function pollSpanshRouteJob(jobId, mode, attempt) {
  if (!rpState.isPlotting || rpState.activeJobId !== jobId) return;
  if (attempt > 60) {
    rpState.isPlotting = false;
    rpState.plotError = 'Spansh calculation timed out (over 90s). Try a shorter distance or Neutron mode.';
    rpState.plotStatusText = '';
    refreshRoutePlotterPanels();
    return;
  }

  try {
    const res = await fetch(`/api/spansh/results?job=${encodeURIComponent(jobId)}&mode=${encodeURIComponent(mode)}`);
    const json = await res.json();

    if (!rpState.isPlotting || rpState.activeJobId !== jobId) return;

    if (json && json.status === 'ok' && json.route) {
      rpState.isPlotting = false;
      rpState.activeJobId = '';
      rpState.plotStatusText = '';
      rpState.plotError = '';

      const safetyMargin = Math.max(0, Number(rpState.prefs.safetyMarginLy || 0));
      const routeObj = rpSanitizeRouteObj({
        ...json.route,
        id: `sp_${Date.now()}`,
        createdAt: new Date().toISOString(),
        currentIndex: 0,
        rangeLy: Number(Math.max(1.5, Number(rpState.form.range || 0) - safetyMargin).toFixed(2)),
        tankSize: Math.max(2, Number(rpState.form.tankSize || 32)),
        superchargeMultiplier: Number(rpState.prefs.superchargeMultiplier || 4)
      }, rpState.form.from, rpState.form.to);
      rpState.previewRoute = routeObj;
      addRouteToSavedHistory(routeObj);
      // Automatically activate the newly calculated route on the Dashboard HUD
      activateSpanshRouteOnHud(true);
      return;
    }

    if (json && (json.status === 'error' || json.ok === false)) {
      throw new Error(json.error || 'Spansh returned an error for this route.');
    }

    rpState.plotStatusText = `Calculating on Spansh (${Math.round((attempt + 1) * 1.4)}s)...`;
    refreshRoutePlotterRightPanel();
    rpState.pollTimer = setTimeout(() => pollSpanshRouteJob(jobId, mode, attempt + 1), 1400);
  } catch (err) {
    rpState.isPlotting = false;
    rpState.activeJobId = '';
    rpState.plotError = err.message || 'Spansh polling error.';
    rpState.plotStatusText = '';
    refreshRoutePlotterPanels();
  }
}

function addRouteToSavedHistory(routeObj) {
  if (!routeObj) return;
  const filtered = rpState.savedRoutes.filter(r => !(r.from === routeObj.from && r.to === routeObj.to && r.mode === routeObj.mode));
  filtered.unshift(routeObj);
  rpState.savedRoutes = filtered.slice(0, 6);
  saveSavedSpanshRoutes(rpState.savedRoutes);
}

// =========================================================================
// ACTIVATE / ADVANCE / CLEAR / LOAD SAVED ROUTES
// =========================================================================
function activateSpanshRouteOnHud(usePreview = true) {
  const src = usePreview ? (rpState.previewRoute || rpState.activeRoute) : rpState.activeRoute;
  if (!src || !Array.isArray(src.jumps) || src.jumps.length === 0) return;

  const cloned = rpSanitizeRouteObj(JSON.parse(JSON.stringify(src)), rpState.form.from, rpState.form.to);
  if (cloned.currentIndex === undefined || cloned.currentIndex >= cloned.jumps.length) {
    cloned.currentIndex = 0;
  }
  rpState.activeRoute = cloned;
  rpState.previewRoute = cloned;
  saveActiveSpanshRoute(cloned);

  // Switch Dashboard Navigation & Route panel to SPANSH automatically
  window._userForcedEmptySpanshTab = false;
  window.navRouteSource = 'spansh';
  try { localStorage.setItem('ed_nav_route_source', 'spansh'); } catch (e) {}

  // If Auto-Copy is ON, copy the first waypoint immediately so the Commander can paste right away
  const nextWp = cloned.jumps[cloned.currentIndex];
  if (rpState.prefs.autoCopy && nextWp && nextWp.system) {
    copyWaypointToClipboard(nextWp.system, true);
  }

  if (rpState.prefs.covasCallouts && nextWp && typeof window.covasSpeakNow === 'function') {
    const tag = nextWp.isNeutron ? ' Neutron supercharge.' : (nextWp.mustRefuel ? ' Refuel stop.' : '');
    const destSpoken = rpCleanSysName(cloned.to, cloned.jumps[cloned.jumps.length - 1]?.system || 'destination');
    window.covasSpeakNow(
      `Route plotted to ${destSpoken}. ${cloned.totalJumps} jumps. First waypoint${rpState.prefs.autoCopy ? ' copied' : ''}: ${nextWp.system}.${tag}`,
      'info'
    );
  }

  refreshRoutePlotterPanels();
  syncNavRouteSourceTabs();
  renderSpanshHudRoute();
}
window.activateSpanshRouteOnHud = activateSpanshRouteOnHud;

function clearActiveSpanshRoute() {
  rpState.activeRoute = null;
  rpState.previewRoute = null;
  saveActiveSpanshRoute(null);
  window._userForcedEmptySpanshTab = false;
  window.navRouteSource = 'ingame';
  try { localStorage.setItem('ed_nav_route_source', 'ingame'); } catch (e) {}
  refreshRoutePlotterPanels();
  syncNavRouteSourceTabs();
  const routeBox = document.getElementById('navRouteInfo');
  if (routeBox) routeBox.dataset.lastRenderHtml = '';
  if (typeof renderActiveNavRoute === 'function') {
    const navData = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) ? latestTelemetryPayload.navRoute : null;
    const curSys = (typeof cachedJournalState !== 'undefined' && cachedJournalState?.currentSystem) ? cachedJournalState.currentSystem : 'UNKNOWN';
    renderActiveNavRoute(navData, curSys);
  }
}
window.clearActiveSpanshRoute = clearActiveSpanshRoute;

function loadSavedSpanshRouteById(routeId) {
  const found = rpState.savedRoutes.find(r => r.id === routeId);
  if (!found) return;
  rpState.previewRoute = JSON.parse(JSON.stringify(found));
  rpState.form.from = found.from || rpState.form.from;
  rpState.form.to = found.to || rpState.form.to;
  refreshRoutePlotterPanels();
}
window.loadSavedSpanshRouteById = loadSavedSpanshRouteById;

function deleteSavedSpanshRouteById(routeId) {
  rpState.savedRoutes = rpState.savedRoutes.filter(r => r.id !== routeId);
  saveSavedSpanshRoutes(rpState.savedRoutes);
  refreshRoutePlotterLeftPanel();
}
window.deleteSavedSpanshRouteById = deleteSavedSpanshRouteById;

function setSpanshRouteProgressIndex(newIdx, autoCopyIfEnabled = true) {
  const targetRoute = getDisplayedRouteInPlotter();
  if (!targetRoute || !Array.isArray(targetRoute.jumps)) return;
  const clamped = Math.max(0, Math.min(targetRoute.jumps.length, Number(newIdx || 0)));
  targetRoute.currentIndex = clamped;

  if (rpState.activeRoute && rpState.activeRoute.id === targetRoute.id) {
    rpState.activeRoute.currentIndex = clamped;
    saveActiveSpanshRoute(rpState.activeRoute);
  }

  const wp = targetRoute.jumps[clamped];
  if (autoCopyIfEnabled && rpState.prefs.autoCopy && wp && wp.system) {
    copyWaypointToClipboard(wp.system, true);
  }

  refreshRoutePlotterRightPanel();
  syncNavRouteSourceTabs();
  renderSpanshHudRoute();
}
window.setSpanshRouteProgressIndex = setSpanshRouteProgressIndex;

function copyNextSpanshWaypoint() {
  const r = rpState.activeRoute || rpState.previewRoute;
  if (!r || !Array.isArray(r.jumps)) return;
  const idx = Math.max(0, Math.min(r.jumps.length - 1, Number(r.currentIndex || 0)));
  const wp = r.jumps[idx];
  if (wp && wp.system) {
    copyWaypointToClipboard(wp.system, false);
  }
}
window.copyNextSpanshWaypoint = copyNextSpanshWaypoint;

function getDisplayedRouteInPlotter() {
  return rpState.previewRoute || rpState.activeRoute || null;
}

// =========================================================================
// LIVE TELEMETRY AUTO-ADVANCE + AUTO-COPY WATCHER
// =========================================================================
function resolveRouteTankMax(routeObj) {
  if (routeObj && Number(routeObj.tankSize || 0) > 1) {
    return Number(routeObj.tankSize);
  }
  const j = (typeof cachedJournalState !== 'undefined' && cachedJournalState) ? cachedJournalState : {};
  const liveTank = Number(j.latestLoadout?.FuelCapacity?.Main || 0);
  if (liveTank > 1) return liveTank;

  // Infer tank capacity from Spansh route's own fuel telemetry (works immediately on restart even before loadout loads)
  if (routeObj && Array.isArray(routeObj.jumps)) {
    let peakFuel = 0;
    for (let i = 0; i < routeObj.jumps.length; i++) {
      const wp = routeObj.jumps[i];
      if (wp && wp.fuelInTank !== null && wp.fuelInTank !== undefined) {
        const f = Number(wp.fuelInTank || 0);
        const u = Number(wp.fuelUsed || 0);
        if (f + u > peakFuel) peakFuel = f + u;
        if (f > peakFuel) peakFuel = f;
      }
    }
    if (peakFuel > 1) {
      const stdTanks = [2, 4, 8, 16, 32, 64, 128, 256, 512];
      return stdTanks.find(t => t >= peakFuel - 0.5) || Math.ceil(peakFuel);
    }
  }
  return Math.max(1, Number(rpState.form.tankSize || 32));
}

function runSpanshRouteTelemetryWatcher(payload) {
  if (!payload) return;
  const j = payload.journal || {};
  const curSys = String(payload.explorer?.systemName || j.currentSystem || '').trim();

  // Background ship-loadout + cargo sync so tankSize, cargo/limpets & full-tank jump range stay accurate live
  const liveLd = j.latestLoadout || {};
  const liveTankMain = Number(liveLd.FuelCapacity?.Main || 0);
  const liveCargo = (payload.status && payload.status.Cargo !== undefined && payload.status.Cargo !== null)
    ? Math.max(0, Math.round(Number(payload.status.Cargo)))
    : Math.max(0, Math.round(Number(payload.cargo?.Count || 0)));
  const liveShipIdKey = `${liveLd.Ship || ''}|${liveLd.ShipID ?? ''}|${liveLd.ShipIdent || ''}`;
  const liveShipKey = `${liveShipIdKey}|${liveTankMain}|${Number(liveLd.MaxJumpRange || 0).toFixed(2)}|${liveCargo}`;

  if (liveTankMain > 1 && rpState._lastSyncedShipKey !== liveShipKey) {
    const prevTank = Number(rpState.form.tankSize || 0);
    const shipSwapped = !!(rpState._lastSyncedShipIdKey && rpState._lastSyncedShipIdKey !== liveShipIdKey);
    const info = extractLiveShipParams();
    rpState._lastSyncedShipIdKey = liveShipIdKey;
    rpState._lastSyncedShipKey = liveShipKey;

    if (shipSwapped || !rpState.form.rangeManuallyEdited) {
      applyExtractedShipInfoToForm(info, false);
      if (shipSwapped && !info.isCaspian && rpState.prefs.superchargeMultiplier === 6) {
        rpState.prefs.superchargeMultiplier = 4;
        saveSpanshPrefs();
      }
      if (document.getElementById('rpConfigBody') && !rpState.isPlotting) {
        refreshRoutePlotterLeftPanel();
      }
    } else {
      rpState.form.fullTankRange = info.fullTankRange;
      rpState.form.maxRange = info.maxRange;
      rpState.form.tankSize = info.tankSize;
      rpState.form.cargo = info.cargo;
      updateRangeMetaSummaryDom();
    }
    if (prevTank !== info.tankSize && window.navRouteSource === 'spansh' && rpState.activeRoute) {
      renderSpanshHudRoute();
    }
  }

  if (!curSys || curSys === 'UNKNOWN') return;

  // Auto-fill FROM once if empty
  if (!rpState.form.from) {
    rpState.form.from = curSys;
  }

  const r = rpState.activeRoute;
  if (!r || !Array.isArray(r.jumps) || r.jumps.length === 0) {
    rpState.lastTelemetrySystem = curSys;
    return;
  }

  const curLow = curSys.toLowerCase();
  if (curLow === String(rpState.lastTelemetrySystem || '').toLowerCase()) return;
  rpState.lastTelemetrySystem = curSys;

  const startIdx = Math.max(0, Number(r.currentIndex || 0));
  if (startIdx >= r.jumps.length) return;

  // Match current waypoint or any upcoming waypoint (handles jumping ahead cleanly)
  let matchedIdx = -1;
  for (let i = startIdx; i < r.jumps.length; i++) {
    if (String(r.jumps[i].system || '').trim().toLowerCase() === curLow) {
      matchedIdx = i;
      break;
    }
  }

  if (matchedIdx < 0) return;

  const nextIdx = matchedIdx + 1;
  r.currentIndex = nextIdx;
  if (rpState.previewRoute && rpState.previewRoute.id === r.id) {
    rpState.previewRoute.currentIndex = nextIdx;
  }
  saveActiveSpanshRoute(r);

  // CC-02: Queue plotter callouts behind regular COVAS arrival / visit / unregistered briefings (never cancel speech queue!)
  const queuePlotterCovas = (msg, key, level = 'info') => {
    if (!rpState.prefs.covasCallouts || !msg) return;
    setTimeout(() => {
      if (typeof window.covasSpeak === 'function') {
        window.covasSpeak(msg, key, 10000, false, level);
      } else if (typeof window.covasSpeakNow === 'function') {
        window.covasSpeakNow(msg, level);
      }
    }, 450);
  };

  if (nextIdx >= r.jumps.length) {
    // Arrived at final destination!
    queuePlotterCovas(`Plotted course complete. Arrived at ${r.to}.`, `sp_done_${r.id}`, 'info');
  } else {
    const nextWp = r.jumps[nextIdx];
    if (rpState.prefs.autoCopy && nextWp && nextWp.system) {
      copyWaypointToClipboard(nextWp.system, true);
    }
    if (nextWp) {
      const notes = [];
      if (nextWp.isNeutron) notes.push('Neutron supercharge');
      if (nextWp.mustRefuel) notes.push('Refuel required');
      const rem = r.jumps.length - nextIdx;
      const suffix = notes.length > 0 ? `. ${notes.join(', ')}.` : '.';
      queuePlotterCovas(
        `Next waypoint${rpState.prefs.autoCopy ? ' copied' : ''}: ${nextWp.system}. ${rem} remaining${suffix}`,
        `sp_wp_${r.id}_${nextIdx}`,
        nextWp.mustRefuel ? 'warn' : 'info'
      );
    }
  }

  syncNavRouteSourceTabs();
  renderSpanshHudRoute();
  refreshRoutePlotterRightPanel();
}
window.runSpanshRouteTelemetryWatcher = runSpanshRouteTelemetryWatcher;

// =========================================================================
// DASHBOARD HUD INTEGRATION: NAVIGATION & ROUTE -> SPANSH TAB
// =========================================================================
function renderSpanshHudRoute() {
  syncNavRouteSourceTabs();
  if (window.navRouteSource !== 'spansh') return;
  const routeBox = document.getElementById('navRouteInfo');
  if (!routeBox) return;

  const prevList = document.getElementById('spanshHudScrollList');
  const prevScroll = prevList ? prevList.scrollTop : 0;

  const r = rpState.activeRoute;
  if (!r || !Array.isArray(r.jumps) || r.jumps.length === 0) {
    const emptyHtml = `
      <div style="display:flex; flex-direction:column; gap:8px; padding:10px 4px; text-align:center;">
        <span style="color:#7789a0;">No plotted course active.</span>
        <div>
          <button type="button" class="btn btn-outline btn-small" onclick="showView('route', document.getElementById('navRoute'))">OPEN GALAXY PLOTTER ↗</button>
        </div>
      </div>
    `;
    routeBox.innerHTML = emptyHtml;
    routeBox.dataset.lastRenderHtml = emptyHtml;
    return;
  }

  const curIdx = Math.max(0, Number(r.currentIndex || 0));
  const totalWps = r.jumps.length;
  const remaining = r.jumps.slice(curIdx);
  const isComplete = remaining.length === 0;
  const nextWp = !isComplete ? remaining[0] : null;
  const autoOn = !!rpState.prefs.autoCopy;
  const copiedRecently = rpState.lastCopiedText && (Date.now() - rpState.lastCopiedAt < 12000);

  rpSanitizeRouteObj(r);
  const destLabel = String(r.to || 'DESTINATION').toUpperCase();
  const headerBar = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px; flex-wrap:wrap; flex-shrink:0;">
      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
        Dest: <b style="color:#fff;">${rpEsc(destLabel)}</b>
        <span style="color:#8fa3bc; font-size:9.5px; margin-left:4px;">[${r.mode === 'galaxy' ? 'GALAXY' : 'NEUTRON'}]</span>
      </span>
      <span style="display:inline-flex; align-items:center; gap:5px; flex-shrink:0;">
        <span>Left: <b style="color:var(--ed-highlight);">${remaining.length}/${totalWps}</b></span>
        <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="showView('route', document.getElementById('navRoute'))" title="Open Galaxy Plotter">PLOTTER ↗</button>
      </span>
    </div>
  `;

  let nextBanner = '';
  if (isComplete) {
    nextBanner = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 8px; border:1px solid var(--ed-green); background:rgba(0,255,102,0.10); color:var(--ed-green); font-weight:bold; margin-bottom:5px; flex-shrink:0;">
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">✓ ARRIVED AT ${rpEsc(destLabel)}</span>
        <button type="button" class="btn btn-danger btn-small" style="padding:1px 6px; font-size:9.5px; flex-shrink:0;" onclick="clearActiveSpanshRoute()" title="Dismiss completed route &amp; return to Active Route">✕ CLEAR</button>
      </div>
    `;
  } else if (nextWp) {
    const accentCol = nextWp.mustRefuel ? '#ffd166' : (nextWp.isNeutron ? 'var(--ed-highlight)' : (nextWp.hasScoopable ? 'var(--ed-green)' : 'var(--ed-orange)'));
    const badgeTxt = nextWp.mustRefuel ? 'REFUEL' : (nextWp.isNeutron ? 'NEUTRON' : (nextWp.hasScoopable ? 'SCOOP' : 'JUMP'));
    const isCopied = copiedRecently && rpState.lastCopiedText === nextWp.system;

    nextBanner = `
      <div style="padding:5px 7px; border:1px solid ${accentCol}; background:rgba(0,0,0,0.52); margin-bottom:5px; flex-shrink:0;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
            Next: <b style="color:#fff;">${rpEsc(nextWp.system)}</b>
            <span style="color:#8fa3bc; font-size:10px;">(${nextWp.distanceLy.toFixed(1)} LY)</span>
          </span>
          <span style="color:${accentCol}; font-weight:bold; font-size:10px; flex-shrink:0;">[${badgeTxt}]</span>
        </div>
        <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
          <button type="button" class="btn btn-small" style="padding:2px 8px; font-size:9.5px;" onclick="copyNextSpanshWaypoint()" title="Copy next system to clipboard (Ctrl+V in Galaxy Map)">
            ${isCopied ? '✓ COPIED' : 'COPY NEXT'}
          </button>
          <button type="button" class="btn ${autoOn ? '' : 'btn-outline'} btn-small" style="padding:2px 7px; font-size:9.5px; ${autoOn ? 'border-color:var(--ed-green); color:#04101a; background:var(--ed-green);' : ''}" onclick="toggleSpanshAutoCopy()" title="Toggle automatic clipboard copy on arrival at each waypoint">
            ${autoOn ? 'AUTO-COPY: ON' : 'MANUAL COPY'}
          </button>
          <button type="button" class="btn btn-danger btn-small" style="padding:2px 7px; font-size:9.5px;" onclick="clearActiveSpanshRoute()" title="Deactivate active Galaxy Plotter route from HUD (stays saved under Recent Plotted Routes)">
            ✕ STOP
          </button>
          <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:9.5px; margin-left:auto;" onclick="setSpanshRouteProgressIndex(${curIdx + 1}, true)" title="Skip to next waypoint">SKIP ▸</button>
        </div>
      </div>
    `;
  }

  const tankMax = resolveRouteTankMax(r);
  const listHtml = remaining.map((wp, relIdx) => {
    const absIdx = curIdx + relIdx;
    const isFirst = relIdx === 0;
    const isLast = absIdx === totalWps - 1;
    const isCopied = copiedRecently && rpState.lastCopiedText === wp.system;

    const hasFuelData = wp.fuelInTank !== null && wp.fuelInTank !== undefined && !Number.isNaN(Number(wp.fuelInTank));
    const fuelVal = hasFuelData ? Number(wp.fuelInTank) : null;
    const barPct = hasFuelData
      ? Math.max(4, Math.min(100, Math.round((fuelVal / tankMax) * 100)))
      : (wp.isNeutron ? 100 : 70);
    const barCol = wp.mustRefuel
      ? '#ffd166'
      : (hasFuelData
        ? (barPct < 22 ? 'var(--ed-red)' : (barPct < 45 ? 'var(--ed-warning)' : 'var(--ed-green)'))
        : (wp.isNeutron ? 'var(--ed-highlight)' : (wp.hasScoopable ? 'var(--ed-green)' : '#7f94ae')));
    const fuelTip = hasFuelData ? ` · Fuel ${fuelVal.toFixed(1)}T / ${tankMax}T (${barPct}%)` : '';
    const tileTxt = wp.isNeutron ? 'N' : (wp.mustRefuel ? 'RF' : (wp.hasScoopable ? 'SC' : (wp.jumpsSegment > 1 ? `${wp.jumpsSegment}J` : 'WP')));
    const tileCol = wp.mustRefuel ? '#ffd166' : (wp.isNeutron ? 'var(--ed-highlight)' : (wp.hasScoopable ? 'var(--ed-green)' : '#b7c4d4'));
    const rightBadge = wp.mustRefuel
      ? `<span style="color:#ffd166; font-weight:bold; font-size:9.5px;">REFUEL</span>`
      : (wp.isNeutron
        ? `<span style="color:var(--ed-highlight); font-weight:bold; font-size:9.5px;">BOOST</span>`
        : (wp.hasScoopable
          ? `<span style="color:var(--ed-green); font-weight:bold; font-size:9.5px;">SCOOP</span>`
          : `<span style="color:#8fa3bc; font-size:9.5px;">${wp.jumpsSegment > 1 ? `~${wp.jumpsSegment}j` : 'JUMP'}</span>`));

    const safeSysArg = rpEsc(wp.system).replace(/'/g, "\\'");
    return `
      <div onclick="copyWaypointToClipboard('${safeSysArg}', false)" title="Click to copy ${rpEsc(wp.system)} · ${wp.distanceLy.toFixed(1)} LY · Rem ${wp.distanceLeftLy.toLocaleString()} LY${fuelTip}" style="display:flex; align-items:center; gap:6px; padding:3px 4px 3px 2px; cursor:pointer; background:${isFirst ? 'rgba(0,209,255,0.09)' : 'transparent'}; border-bottom:1px dashed rgba(255,255,255,0.06); font-size:var(--ed-fs-table);">
        <div style="display:flex; align-items:stretch; gap:3px; flex-shrink:0;">
          <div title="${hasFuelData ? `Tank after jump: ${fuelVal.toFixed(1)}T / ${tankMax}T (${barPct}%)` : 'Estimated route leg'}" style="width:5px; height:20px; background:rgba(0,0,0,0.68); border:1px solid rgba(140,172,208,0.28); display:flex; align-items:flex-end; overflow:hidden;">
            <div style="width:100%; height:${barPct}%; background:${barCol};"></div>
          </div>
          <div style="min-width:26px; height:20px; padding:0 3px; display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,0.45); border:1px solid ${isFirst ? '#fff' : tileCol}; color:${isFirst ? '#fff' : tileCol}; font-family:monospace; font-size:9px; font-weight:bold; box-sizing:border-box;">
            ${tileTxt}
          </div>
        </div>
        <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:${isFirst ? '#fff' : (isLast ? 'var(--ed-orange)' : '#c6d4e4')}; font-weight:${(isFirst || isLast) ? 'bold' : 'normal'};">
          <span style="color:#7789a0; font-size:10px;">${wp.index}.</span> ${rpEsc(wp.system)}${isCopied ? ' <span style="color:var(--ed-green); font-size:9.5px;">✓</span>' : ''}${isLast ? ' <span style="color:var(--ed-orange);">★</span>' : ''}
        </span>
        <span style="color:#7f94ae; font-size:9.5px; flex-shrink:0;">${wp.distanceLy.toFixed(0)} LY</span>
        <span style="flex-shrink:0;">${rightBadge}</span>
      </div>
    `;
  }).join('');

  const html = `
    ${headerBar}
    ${nextBanner}
    <div id="spanshHudScrollList" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px;">
      ${listHtml}
    </div>
  `;

  routeBox.innerHTML = html;
  routeBox.dataset.lastRenderHtml = html;
  const nextList = document.getElementById('spanshHudScrollList');
  if (nextList) nextList.scrollTop = prevScroll;
}
window.renderSpanshHudRoute = renderSpanshHudRoute;

// =========================================================================
// DEDICATED ROUTE PLOTTER PAGE VIEW (BETWEEN FLEET & CMDR PROFILE)
// =========================================================================
function buildRoutePlotterLeftHtml() {
  const p = rpState.prefs;
  const f = rpState.form;
  const isGalaxy = p.mode === 'galaxy';
  const curMargin = Math.max(0, Number(p.safetyMarginLy || 0));
  const effPlot = Math.max(5, Number(f.range || 0) - curMargin);

  const quickDestBtns = RP_QUICK_DESTS.map(d =>
    `<button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:9.5px;" onclick="setSpanshQuickDestination('${rpEsc(d).replace(/'/g, "\\'")}')">${rpEsc(d)}</button>`
  ).join('');

  const marginBtn = (val, lbl) => {
    const act = Math.abs(curMargin - val) < 0.01;
    return `<button type="button" class="btn ${act ? '' : 'btn-outline'} btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="setSpanshSafetyMargin(${val})">${lbl}</button>`;
  };

  const savedHtml = rpState.savedRoutes.length > 0
    ? rpState.savedRoutes.map(sr => {
        const isActive = rpState.activeRoute && rpState.activeRoute.id === sr.id;
        return `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 7px; background:rgba(0,0,0,0.45); border:1px solid ${isActive ? 'var(--ed-green)' : 'var(--ed-border)'}; font-family:monospace; font-size:10.5px;">
            <div onclick="loadSavedSpanshRouteById('${rpEsc(sr.id)}')" style="cursor:pointer; min-width:0; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              <span style="color:${isActive ? 'var(--ed-green)' : 'var(--ed-highlight)'}; font-weight:bold;">${sr.mode === 'galaxy' ? '[GAL]' : '[NEU]'}</span>
              <span style="color:#fff;">${rpEsc(sr.from)}</span> → <b style="color:var(--ed-orange);">${rpEsc(sr.to)}</b>
              <span style="color:#8fa3bc; font-size:9.5px;"> (${sr.totalJumps}j · ${Number(sr.totalDistanceLy || 0).toLocaleString()} LY)</span>
            </div>
            <button type="button" class="btn btn-danger btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="deleteSavedSpanshRouteById('${rpEsc(sr.id)}')">✕</button>
          </div>
        `;
      }).join('')
    : `<div style="color:#6d8099; font-size:10.5px; font-style:italic;">Plotted routes are saved automatically here for quick resume.</div>`;

  const maxBit = f.maxRange > 0 ? ` · Empty Max: <span style="color:#9bb0c9;">${Number(f.maxRange).toFixed(2)} LY</span>` : '';
  const marginBit = curMargin > 0 ? ` · <b style="color:var(--ed-orange);">Plot: ${effPlot.toFixed(2)} LY (-${curMargin} LY)</b>` : '';

  return `
    <div style="display:flex; flex-direction:column; gap:10px; font-family:monospace;">
      <!-- PLOTTER MODE SWITCH -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
        <button type="button" class="btn ${!isGalaxy ? '' : 'btn-outline'} btn-small" style="padding:7px 8px; font-size:11px;" onclick="setSpanshPlotterMode('neutron')">
          NEUTRON PLOTTER
        </button>
        <button type="button" class="btn ${isGalaxy ? '' : 'btn-outline'} btn-small" style="padding:7px 8px; font-size:11px;" onclick="setSpanshPlotterMode('galaxy')">
          GALAXY PLOTTER
        </button>
      </div>
      <div style="font-size:10.5px; color:#8fa3bc; line-height:1.35; padding:5px 8px; background:rgba(0,209,255,0.06); border-left:2px solid var(--ed-highlight);">
        ${isGalaxy
          ? '<b>Galaxy Plotter:</b> Exact jump-by-jump simulation including fuel mass, mandatory scoop stops, tank reserves &amp; Neutron supercharging.'
          : '<b>Neutron Plotter:</b> Ultra-fast Jet Boost highway routing via Neutron Stars calibrated to your true full-tank laden jump range.'}
      </div>

      <!-- FROM / TO WITH LIVE SPANSH AUTOCOMPLETE -->
      <div style="display:flex; flex-direction:column; gap:8px;">
        <div style="position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
            <label style="font-size:10.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1px;">START SYSTEM (FROM)</label>
            <div style="display:flex; gap:4px;">
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="pullCurrentSystemToFrom()" title="Fill with current live system">⌖ CURRENT</button>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="swapSpanshFromTo()" title="Swap From &amp; To">⇅ SWAP</button>
            </div>
          </div>
          <input id="rpInputFrom" type="text" value="${rpEsc(f.from)}" placeholder="e.g. Sol, Shinrarta Dezhra..." autocomplete="off"
            oninput="onSpanshSystemInput('from', this.value)"
            onblur="setTimeout(() => closeSpanshAutocomplete('from'), 180)"
            style="width:100%; box-sizing:border-box; padding:7px 9px; font-family:monospace; font-size:12.5px;">
          <div id="rpAcFrom" style="display:none; position:absolute; left:0; right:0; top:100%; z-index:80; max-height:170px; overflow-y:auto; background:#09111d; border:1px solid var(--ed-highlight); box-shadow:0 8px 20px rgba(0,0,0,0.8);"></div>
        </div>

        <div style="position:relative;">
          <label style="display:block; font-size:10.5px; color:var(--ed-orange); font-weight:bold; letter-spacing:1px; margin-bottom:3px;">DESTINATION SYSTEM (TO)</label>
          <input id="rpInputTo" type="text" value="${rpEsc(f.to)}" placeholder="e.g. Colonia, Sagittarius A*..." autocomplete="off"
            oninput="onSpanshSystemInput('to', this.value)"
            onblur="setTimeout(() => closeSpanshAutocomplete('to'), 180)"
            onkeydown="if(event.key==='Enter') startSpanshRoutePlot();"
            style="width:100%; box-sizing:border-box; padding:7px 9px; font-family:monospace; font-size:12.5px;">
          <div id="rpAcTo" style="display:none; position:absolute; left:0; right:0; top:100%; z-index:80; max-height:170px; overflow-y:auto; background:#09111d; border:1px solid var(--ed-orange); box-shadow:0 8px 20px rgba(0,0,0,0.8);"></div>
          <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;">
            ${quickDestBtns}
          </div>
        </div>
      </div>

      <!-- SHIP & FSD PARAMETERS -->
      <div style="padding:8px 10px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
          <span style="font-size:10.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1px;">
            SHIP FSD PROFILE ${f.shipLabel ? `<span style="color:#fff; font-weight:normal;">· ${rpEsc(f.shipLabel)}</span>` : ''}${f.fsdLabel ? ` <span style="color:var(--ed-orange); font-size:9.5px;">[${rpEsc(f.fsdLabel)}]</span>` : ''}
          </span>
          <button type="button" class="btn btn-outline btn-small" style="padding:1px 7px; font-size:9.5px;" onclick="syncRoutePlotterFromLiveShip(true)">⟳ SYNC SHIP</button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <div>
            <label style="display:block; font-size:9.5px; color:#9bb0c9; margin-bottom:2px;">FULL-TANK RANGE (LY)</label>
            <input id="rpInputRange" type="number" step="0.1" min="5" max="500" value="${Number(f.range || 60).toFixed(2)}" oninput="setSpanshFormField('range', Number(this.value || 0))" style="width:100%; box-sizing:border-box; padding:5px 7px; font-family:monospace; font-size:12px;">
          </div>
          <div>
            <label style="display:block; font-size:9.5px; color:#9bb0c9; margin-bottom:2px;">SUPERCHARGE BOOST</label>
            <select onchange="setSpanshPrefField('superchargeMultiplier', Number(this.value))" style="width:100%; box-sizing:border-box; padding:5px 7px; font-family:monospace; font-size:11.5px;">
              <option value="4" ${Number(p.superchargeMultiplier) === 4 ? 'selected' : ''}>4× Standard Neutron</option>
              <option value="6" ${Number(p.superchargeMultiplier) === 6 ? 'selected' : ''}>6× Caspian Mk II Boost</option>
              <option value="1.5" ${Number(p.superchargeMultiplier) === 1.5 ? 'selected' : ''}>1.5× White Dwarf</option>
            </select>
          </div>
        </div>

        <div id="rpRangeMetaLine" style="font-size:9.8px; color:#8fa3bc; line-height:1.35; padding:4px 6px; background:rgba(0,0,0,0.38); border-left:2px solid var(--ed-green);">
          Full Tank (${Number(f.tankSize || 0)}T + ${Number(f.cargo || 0)}T cargo): <b style="color:var(--ed-green);">${Number(f.fullTankRange || f.range || 0).toFixed(2)} LY</b>${maxBit}${marginBit}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
          <span style="font-size:9.5px; color:#9bb0c9; letter-spacing:0.6px;" title="Optional safety buffer subtracted from jump range to guarantee 1-jump legs">SAFETY MARGIN:</span>
          <div style="display:flex; gap:4px;">
            ${marginBtn(0, 'EXACT')}
            ${marginBtn(0.5, '-0.5 LY')}
            ${marginBtn(1, '-1 LY')}
            ${marginBtn(2, '-2 LY')}
          </div>
        </div>

        ${!isGalaxy ? `
          <div>
            <div style="display:flex; justify-content:space-between; font-size:10px; color:#9bb0c9; margin-bottom:2px;">
              <span>EFFICIENCY (HIGHER = FEWER JUMPS, LOWER = STRAIGHTER)</span>
              <b id="rpEffValLabel" style="color:var(--ed-orange);">${Number(p.efficiency || 60)}%</b>
            </div>
            <input type="range" min="10" max="100" step="5" value="${Number(p.efficiency || 60)}" oninput="setSpanshPrefField('efficiency', Number(this.value))" style="width:100%; accent-color:var(--ed-orange);">
          </div>
        ` : `
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px;">
            <div>
              <label style="display:block; font-size:9.5px; color:#9bb0c9; margin-bottom:2px;">TANK (T)</label>
              <input type="number" step="1" min="2" max="512" value="${Number(f.tankSize || 32)}" oninput="setSpanshFormField('tankSize', Number(this.value || 32))" style="width:100%; box-sizing:border-box; padding:4px 6px; font-family:monospace; font-size:11.5px;">
            </div>
            <div>
              <label style="display:block; font-size:9.5px; color:#9bb0c9; margin-bottom:2px;">CARGO (T)</label>
              <input type="number" step="1" min="0" max="1500" value="${Number(f.cargo || 0)}" oninput="setSpanshFormField('cargo', Number(this.value || 0))" style="width:100%; box-sizing:border-box; padding:4px 6px; font-family:monospace; font-size:11.5px;">
            </div>
            <div>
              <label style="display:block; font-size:9.5px; color:#9bb0c9; margin-bottom:2px;">FSD BOOST (LY)</label>
              <input type="number" step="0.25" min="0" max="15" value="${Number(f.rangeBoost || 0)}" oninput="setSpanshFormField('rangeBoost', Number(this.value || 0))" style="width:100%; box-sizing:border-box; padding:4px 6px; font-family:monospace; font-size:11.5px;">
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px 10px; font-size:10.5px; color:#d6e4f5;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" ${p.useSupercharge ? 'checked' : ''} onchange="setSpanshPrefField('useSupercharge', this.checked)" style="accent-color:var(--ed-highlight);">
              <span>Use Neutron Boost</span>
            </label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" ${p.isSupercharged ? 'checked' : ''} onchange="setSpanshPrefField('isSupercharged', this.checked)" style="accent-color:var(--ed-highlight);">
              <span>Already Supercharged</span>
            </label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" ${p.refuelEveryScoopable ? 'checked' : ''} onchange="setSpanshPrefField('refuelEveryScoopable', this.checked)" style="accent-color:var(--ed-highlight);">
              <span>Refuel Every Scoop</span>
            </label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" ${p.useInjections ? 'checked' : ''} onchange="setSpanshPrefField('useInjections', this.checked)" style="accent-color:var(--ed-highlight);">
              <span>Allow FSD Injections</span>
            </label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer; grid-column:1 / 3;">
              <input type="checkbox" ${p.excludeSecondary ? 'checked' : ''} onchange="setSpanshPrefField('excludeSecondary', this.checked)" style="accent-color:var(--ed-highlight);">
              <span>Exclude Secondary Stars</span>
            </label>
          </div>
        `}
      </div>

      <!-- CLIPBOARD & COVAS LIVE OPTIONS (TOGGLEABLE ANYTIME) -->
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <button type="button" class="btn ${p.autoCopy ? '' : 'btn-outline'} btn-small" style="flex:1; padding:6px 8px; font-size:10.5px; ${p.autoCopy ? 'background:var(--ed-green); color:#04101a; border-color:var(--ed-green);' : ''}" onclick="toggleSpanshAutoCopy()" title="Switch anytime between automatic clipboard copy on FSDJump or manual copy">
          ${p.autoCopy ? '● AUTO-COPY: ON' : '○ MANUAL COPY'}
        </button>
        <button type="button" class="btn ${p.covasCallouts ? '' : 'btn-outline'} btn-small" style="flex:1; padding:6px 8px; font-size:10.5px;" onclick="toggleSpanshCovasCallouts()" title="Announce next waypoint &amp; Neutron/Refuel alerts via COVAS">
          ${p.covasCallouts ? '● COVAS CALLOUTS: ON' : '○ COVAS CALLOUTS: OFF'}
        </button>
      </div>

      <!-- PLOT / CANCEL BUTTON -->
      <div style="display:flex; gap:6px;">
        <button type="button" class="btn" style="flex:1; padding:9px 12px; font-size:12.5px; letter-spacing:1.4px;" ${rpState.isPlotting ? 'disabled' : ''} onclick="startSpanshRoutePlot()">
          ${rpState.isPlotting ? '⟳ CALCULATING VIA SPANSH...' : `PLOT ${isGalaxy ? 'GALAXY' : 'NEUTRON'} ROUTE`}
        </button>
        ${rpState.isPlotting ? `<button type="button" class="btn btn-danger btn-small" onclick="cancelSpanshPlot()">CANCEL</button>` : ''}
      </div>

      ${rpState.plotError ? `<div style="padding:7px 9px; background:rgba(255,51,51,0.12); border:1px solid var(--ed-red); color:#ffb3b3; font-size:11px;">${rpEsc(rpState.plotError)}</div>` : ''}

      <!-- RECENT / SAVED ROUTES -->
      <div style="border-top:1px dashed var(--ed-border); padding-top:8px; display:flex; flex-direction:column; gap:5px;">
        <div style="font-size:10px; color:#8fa3bc; font-weight:bold; letter-spacing:1px;">RECENT PLOTTED ROUTES (${rpState.savedRoutes.length})</div>
        ${savedHtml}
      </div>
    </div>
  `;
}

function buildRoutePlotterRightHtml() {
  if (rpState.isPlotting) {
    return `
      <div style="flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:30px; text-align:center; font-family:monospace;">
        <div style="color:var(--ed-highlight); font-size:14px; font-weight:bold; letter-spacing:1.5px;">${rpEsc(rpState.plotStatusText || 'Querying Spansh...')}</div>
        <div style="color:#8fa3bc; font-size:11.5px; max-width:380px;">Spansh is computing your optimal jet-boost trajectory. Long deep-space routes (20,000+ LY) may take 10–30 seconds.</div>
      </div>
    `;
  }

  const r = getDisplayedRouteInPlotter();
  if (!r || !Array.isArray(r.jumps) || r.jumps.length === 0) {
    return `
      <div style="flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:30px; text-align:center; font-family:monospace; color:#7789a0;">
        <div style="color:var(--ed-orange); font-size:13px; font-weight:bold; letter-spacing:1.5px;">AWAITING COURSE PLOT</div>
        <div style="font-size:11.5px; max-width:420px; line-height:1.5;">
          Configure your destination on the left and click <b>PLOT ROUTE</b>. Once calculated, the course is automatically activated on your Dashboard <b>NAVIGATION</b> window (<b>GALAXY PLOTTER</b> tab) with automatic progress tracking and optional Auto-Copy to clipboard.
        </div>
      </div>
    `;
  }

  const isActiveOnHud = !!(rpState.activeRoute && rpState.activeRoute.id === r.id);
  const curIdx = Math.max(0, Number(r.currentIndex || 0));
  const remWps = Math.max(0, r.jumps.length - curIdx);
  const copiedRecently = rpState.lastCopiedText && (Date.now() - rpState.lastCopiedAt < 12000);

  const rowsHtml = r.jumps.map((wp, idx) => {
    const isDone = idx < curIdx;
    const isNext = idx === curIdx;
    const isCopied = copiedRecently && rpState.lastCopiedText === wp.system;
    const badges = [];
    if (isDone) badges.push(`<span class="ed-badge ok" style="font-size:9px; padding:1px 5px;">DONE</span>`);
    if (isNext) badges.push(`<span class="ed-badge info" style="font-size:9px; padding:1px 5px;">NEXT</span>`);
    if (wp.isNeutron) badges.push(`<span style="font-size:9.5px; font-weight:bold; color:var(--ed-highlight); border:1px solid var(--ed-highlight); padding:0 4px;">NEUTRON</span>`);
    if (wp.mustRefuel) badges.push(`<span style="font-size:9.5px; font-weight:bold; color:#ffd166; border:1px solid #ffd166; padding:0 4px;">REFUEL</span>`);
    else if (wp.hasScoopable) badges.push(`<span style="font-size:9.5px; font-weight:bold; color:var(--ed-green); border:1px solid rgba(0,255,102,0.5); padding:0 4px;">SCOOP</span>`);

    const safeSysArg = rpEsc(wp.system).replace(/'/g, "\\'");
    return `
      <tr style="background:${isNext ? 'rgba(0,209,255,0.14)' : (isDone ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.40)')}; opacity:${isDone ? '0.55' : '1'}; border-bottom:1px solid rgba(255,255,255,0.05);">
        <td style="padding:5px 7px; color:#7f94ae; width:34px;">${wp.index}</td>
        <td onclick="copyWaypointToClipboard('${safeSysArg}', false)" style="padding:5px 7px; cursor:pointer; color:${isNext ? '#fff' : '#dce6f2'}; font-weight:${isNext ? 'bold' : 'normal'};" title="Click to copy ${rpEsc(wp.system)}">
          ${rpEsc(wp.system)}
          ${isCopied ? '<span style="color:var(--ed-green); font-size:10px; margin-left:5px;">✓ COPIED</span>' : ''}
        </td>
        <td style="padding:5px 7px; text-align:right; color:#b7c4d4; white-space:nowrap;">${wp.distanceLy.toFixed(1)} LY${wp.jumpsSegment > 1 ? ` <span style="color:#7789a0;">(~${wp.jumpsSegment}j)</span>` : ''}</td>
        <td style="padding:5px 7px; text-align:right; color:#8fa3bc; white-space:nowrap;">${Number(wp.distanceLeftLy || 0).toLocaleString()} LY</td>
        <td style="padding:5px 7px; white-space:nowrap;"><div style="display:flex; gap:4px; align-items:center;">${badges.join('') || '<span style="color:#526378;">—</span>'}</div></td>
        <td style="padding:4px 7px; text-align:right; white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="copyWaypointToClipboard('${safeSysArg}', false)">COPY</button>
          <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="setSpanshRouteProgressIndex(${idx}, false)" title="Set this waypoint as your current next target">SET</button>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div style="display:flex; flex-direction:column; gap:8px; flex:1; min-height:0; font-family:monospace;">
      <!-- ROUTE SUMMARY KPIs -->
      <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; flex-shrink:0;">
        <div class="mini-kpi-box" style="padding:5px 7px;">
          <div class="mini-kpi-label">DISTANCE</div>
          <div class="mini-kpi-val" style="color:var(--ed-orange); font-size:13px;">${Number(r.totalDistanceLy || 0).toLocaleString()} LY</div>
        </div>
        <div class="mini-kpi-box" style="padding:5px 7px;">
          <div class="mini-kpi-label">${r.mode === 'galaxy' ? 'TOTAL JUMPS' : 'WAYPOINTS / JUMPS'}</div>
          <div class="mini-kpi-val" style="color:var(--ed-highlight); font-size:13px;">${r.mode === 'galaxy' ? r.totalJumps : `${r.waypointCount} / ~${r.totalJumps}`}</div>
        </div>
        <div class="mini-kpi-box" style="padding:5px 7px;">
          <div class="mini-kpi-label">NEUTRON STARS</div>
          <div class="mini-kpi-val" style="color:var(--ed-highlight); font-size:13px;">${r.neutronCount || 0}</div>
        </div>
        <div class="mini-kpi-box" style="padding:5px 7px;">
          <div class="mini-kpi-label">PROGRESS</div>
          <div class="mini-kpi-val" style="color:var(--ed-green); font-size:13px;">${curIdx}/${r.jumps.length} (${remWps} left)</div>
        </div>
      </div>

      <!-- HUD ACTIVATION & COPY TOOLBAR -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; padding:7px 9px; background:rgba(0,0,0,0.48); border:1px solid ${isActiveOnHud ? 'var(--ed-green)' : 'var(--ed-border)'}; flex-shrink:0;">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-small" style="${isActiveOnHud ? 'background:var(--ed-green); color:#04101a; border-color:var(--ed-green);' : ''}" onclick="activateSpanshRouteOnHud(true)">
            ${isActiveOnHud ? '● ACTIVE ON DASHBOARD HUD' : 'ACTIVATE ON HUD'}
          </button>
          <button type="button" class="btn btn-outline btn-small" onclick="copyNextSpanshWaypoint()">COPY NEXT</button>
          <button type="button" class="btn ${rpState.prefs.autoCopy ? '' : 'btn-outline'} btn-small" style="font-size:10px;" onclick="toggleSpanshAutoCopy()">
            ${rpState.prefs.autoCopy ? 'AUTO-COPY: ON' : 'MANUAL COPY'}
          </button>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          ${isActiveOnHud ? `<button type="button" class="btn btn-outline btn-small" onclick="showView('dashboard', document.getElementById('navDash'))">VIEW ON HUD ↗</button>` : ''}
          <button type="button" class="btn btn-danger btn-small" onclick="clearActiveSpanshRoute()">CLEAR</button>
        </div>
      </div>

      <!-- SCROLLABLE WAYPOINTS TABLE -->
      <div style="flex:1; min-height:0; overflow-y:auto; border:1px solid var(--ed-border); background:rgba(0,0,0,0.35);">
        <table style="width:100%; border-collapse:collapse; font-size:11.5px;">
          <thead style="position:sticky; top:0; background:#0b1322; z-index:2;">
            <tr style="border-bottom:1px solid var(--ed-border); color:#8fa3bc; font-size:10px; text-align:left;">
              <th style="padding:6px 7px;">#</th>
              <th style="padding:6px 7px;">SYSTEM (CLICK TO COPY)</th>
              <th style="padding:6px 7px; text-align:right;">JUMP</th>
              <th style="padding:6px 7px; text-align:right;">REMAINING</th>
              <th style="padding:6px 7px;">TYPE</th>
              <th style="padding:6px 7px; text-align:right;">ACTIONS</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function refreshRoutePlotterLeftPanel() {
  const el = document.getElementById('rpConfigBody');
  if (el) el.innerHTML = buildRoutePlotterLeftHtml();
}

function refreshRoutePlotterRightPanel() {
  const el = document.getElementById('rpRouteBody');
  if (el) el.innerHTML = buildRoutePlotterRightHtml();
}

function refreshRoutePlotterPanels() {
  refreshRoutePlotterLeftPanel();
  refreshRoutePlotterRightPanel();
}

function renderRoutePlotterView(content) {
  // Auto-sync live ship data the first time the plotter opens
  if (!rpState.form.from || !rpState.form.shipLabel) {
    const info = extractLiveShipParams();
    if (!rpState.form.from && info.liveSys) rpState.form.from = info.liveSys;
    if (!rpState.form.shipLabel && info.shipLabel) {
      applyExtractedShipInfoToForm(info, false);
    }
  }

  if (typeof setSubNavPageActions === 'function') {
    setSubNavPageActions(`
      <div class="subnav-actions-group">
        <span class="subnav-meta-text">GALAXY PLOTTER · JET BOOST &amp; DEEP-SPACE ASTROGATION</span>
      </div>
      <div class="subnav-actions-group">
        <button type="button" class="btn btn-outline btn-small" onclick="syncRoutePlotterFromLiveShip(true)">⟳ SYNC LIVE SHIP</button>
        <button type="button" class="btn ${rpState.prefs.autoCopy ? '' : 'btn-outline'} btn-small" onclick="toggleSpanshAutoCopy()">${rpState.prefs.autoCopy ? '● AUTO-COPY: ON' : '○ MANUAL COPY'}</button>
      </div>
    `);
  }

  content.innerHTML = `
    <div id="routePlotterLayoutGrid" class="editable-layout-root" data-layout-key="ed_layout_route_plotter" style="flex:1; min-height:0; display:grid; grid-template-columns: minmax(340px, 430px) 1fr; gap:14px; align-items:stretch;">
      <div id="rpPanelConfig" class="hud-panel card layout-panel" style="margin:0; padding:14px;">
        <h3 class="hud-title layout-drag-handle" style="margin-top:0; margin-bottom:10px; border-bottom:1px solid var(--ed-border); padding-bottom:6px; flex-shrink:0;">PLOTTER &amp; SHIP CONFIG</h3>
        <div id="rpConfigBody" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px;">
          ${buildRoutePlotterLeftHtml()}
        </div>
        <div class="panel-resize-handle"></div>
      </div>

      <div id="rpPanelRoute" class="hud-panel card layout-panel" style="margin:0; padding:14px;">
        <h3 class="hud-title layout-drag-handle" style="margin-top:0; margin-bottom:10px; border-bottom:1px solid var(--ed-border); padding-bottom:6px; flex-shrink:0;">CALCULATED ROUTE &amp; HUD DISPATCH</h3>
        <div id="rpRouteBody" style="flex:1; min-height:0; display:flex; flex-direction:column; overflow:hidden;">
          ${buildRoutePlotterRightHtml()}
        </div>
        <div class="panel-resize-handle"></div>
      </div>
    </div>
  `;

  if (typeof initPageLayout === 'function') initPageLayout('routePlotterLayoutGrid');
}
window.renderRoutePlotterView = renderRoutePlotterView;
