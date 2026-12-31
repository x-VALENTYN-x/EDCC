// js/telemetry.js
// Live Cockpit Telemetry v20:
// - Vertical Scrollable Fuel Strip integrated directly into Active Route jump rows
// - BUG-036: Mid-flight OFFLINE toggle race condition fix + SRV Fuel (0.50 T) detection
// - BUG-037: Full HTML escaping (telEsc) across Comms, Target, Route, Inventory, Law & Powerplay
// - BUG-038: Own-SLF / Mothership Target Badge, Clean LegalStatus Separation, Accurate Pre-Scan Shield/Hull Display & Separated Bounty Badges
// - BUG-039: Unified Neutron/White Dwarf [FSD BOOST] badges in Star Class & Next-Jump banner
// - BUG-041: Diff-based DOM updates with scroll-position preservation (no flicker / scroll-jump)

let cockpitDirHandle = null;
let cockpitTimer = null;
let isPollingTelemetry = false;
let latestTelemetryPayload = null;
let prevSurfaceSample = null; // { lat, lon, alt, time }
let _prevSupercruiseState = null;
let _dismissedTargetTs = '';

window.activeRouteViewMode = window.activeRouteViewMode || (localStorage.getItem('ed_route_view_mode') || 'full'); // 'full' | 'next3'

function telEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function setHtmlPreserveScroll(el, html) {
  if (!el) return;
  if (el.dataset.lastRenderHtml === html) return;
  const prevTop = el.scrollTop;
  const prevLeft = el.scrollLeft;
  el.innerHTML = html;
  el.dataset.lastRenderHtml = html;
  el.scrollTop = prevTop;
  el.scrollLeft = prevLeft;
}

function getStarFuelTag(starClass) {
  if (!starClass) {
    return { kind: 'unknown', scoopable: false, boost: false, label: '[UNKNOWN]', shortLabel: 'UNKNOWN', color: '#8fa3bc' };
  }
  const primary = String(starClass).trim().split('_')[0].toUpperCase();
  if (['O', 'B', 'A', 'F', 'G', 'K', 'M'].includes(primary)) {
    return { kind: 'scoop', scoopable: true, boost: false, label: '[SCOOPABLE]', shortLabel: 'SCOOP', color: 'var(--ed-green)' };
  }
  if (primary === 'N' || primary === 'D' || /^D[A-Z0-9]*$/.test(primary)) {
    return { kind: 'boost', scoopable: false, boost: true, label: '[FSD BOOST]', shortLabel: 'BOOST', color: 'var(--ed-highlight)' };
  }
  return { kind: 'nonscoop', scoopable: false, boost: false, label: '[NON-SCOOPABLE]', shortLabel: 'NO FUEL', color: 'var(--ed-red)' };
}

function toggleActiveRouteViewMode() {
  window.activeRouteViewMode = window.activeRouteViewMode === 'full' ? 'next3' : 'full';
  try {
    localStorage.setItem('ed_route_view_mode', window.activeRouteViewMode);
  } catch (e) {}
  if (latestTelemetryPayload) {
    renderActiveNavRoute(latestTelemetryPayload.navRoute, cachedJournalState.currentSystem || 'UNKNOWN');
  }
}

function clearStaleTargetDisplay() {
  const t = cachedJournalState.target || {};
  if (t.timestamp) _dismissedTargetTs = t.timestamp;
  cachedJournalState.target = { locked: false };
  renderTargetAndLawPanel();
}
window.clearStaleTargetDisplay = clearStaleTargetDisplay;

// =========================================================================
// LAW & DISORDER NORMALIZER (SPLITS POWERPLAY HOSTILE FROM REAL WANTED)
// =========================================================================
function normalizeShipLaw(shipLaw, statusData) {
  const sl = { ...(shipLaw || {}) };
  const legalState = String(sl.legalState || statusData?.LegalState || 'Clean');
  // BUG-055: Only flag Power Hostile when system actually has a rival ControllingPower
  const ctrlPwr = String((typeof cachedJournalState !== 'undefined' && cachedJournalState?.controllingPower) || '').trim();
  const isPowerHostile = sl.powerHostile !== undefined
    ? !!sl.powerHostile
    : (legalState === 'Hostile' && !!ctrlPwr);
  const isStatusWanted = legalState === 'Wanted' || legalState === 'Warrant';
  const hasPowerBounty = Number(sl.localPowerBounty || 0) > 0;
  const hasAuthBounty = Number(sl.localAuthorityBounty || 0) > 0;
  const hasPfbBounty = Number(sl.pilotsFedBounty || 0) > 0;

  sl.powerHostile = isPowerHostile;

  if (isPowerHostile && !hasPowerBounty && !isStatusWanted) {
    sl.localPowerWanted = false;
  }
  if (!hasAuthBounty && !isStatusWanted) {
    sl.localAuthorityWanted = false;
  }
  if (!hasPfbBounty) {
    sl.pilotsFedWanted = false;
  }
  return sl;
}
window.normalizeShipLaw = normalizeShipLaw;

// =========================================================================
// COMMS 2.0 RENDERER (ALL | LOGS | COVAS)
// =========================================================================
function formatJournalCommRow(ev) {
  const tsMs = ev.timestamp ? Date.parse(ev.timestamp) : 0;
  const time = ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString() : '--:--:--';
  let msg = '';
  let color = '#b7c4d4';

  if (ev.event === 'ReceiveText') {
    msg = `<span style="color:var(--ed-orange)">[COMMS]</span> ${telEsc(ev.From_Localised || ev.From || 'SYS')}: ${telEsc(ev.Message_Localised || ev.Message || '')}`;
    color = 'var(--ed-text)';
  } else if (ev.event === 'FSDJump') {
    msg = `<span style="color:var(--ed-highlight)">[NAV]</span> Jumped to: ${telEsc(ev.StarSystem || '')}`;
    color = 'var(--ed-highlight)';
  } else if (ev.event === 'Docked') {
    msg = `<span style="color:var(--ed-green)">[NAV]</span> Docked at ${telEsc(ev.StationName || '')}`;
  } else if (ev.event === 'Undocked') {
    msg = `<span style="color:var(--ed-highlight)">[NAV]</span> Departed ${telEsc(ev.StationName || '')}`;
  } else if (ev.event === 'Bounty') {
    msg = `<span style="color:var(--ed-green)">[BOUNTY]</span> +${Number(ev.TotalReward || 0).toLocaleString()} CR`;
  } else if (ev.event === 'FactionKillBond') {
    msg = `<span style="color:var(--ed-orange)">[BOND]</span> +${Number(ev.Reward || 0).toLocaleString()} CR`;
  } else if (ev.event === 'CommitCrime') {
    let detail = '';
    if (Array.isArray(ev.Jurisdictions) && ev.Jurisdictions.length > 0) {
      const bits = ev.Jurisdictions.map(j => {
        const amt = Number(j.Bounty || j.Fine || 0);
        const lbl = amt >= 1000000 ? `${(amt / 1000000).toFixed(2)}M` : (amt >= 1000 ? `${Math.round(amt / 1000)}K` : `${amt}`);
        const unc = j.Confirmed === false ? ' [UCB]' : '';
        return `${telEsc(j.Name || j.Type || 'Local')}${amt > 0 ? ` (${lbl} CR${unc})` : ''}`;
      });
      detail = ` — ${bits.join(' · ')}`;
    } else if (ev.Bounty || ev.Fine) {
      detail = ` — ${Number(ev.Bounty || ev.Fine || 0).toLocaleString()} CR`;
    }
    msg = `<span style="color:var(--ed-red)">[CRIME]</span> ${telEsc(ev.CrimeType || 'Crime')}${detail}`;
  } else if (ev.event === 'CrimeConfirm') {
    const bits = (Array.isArray(ev.Jurisdictions) ? ev.Jurisdictions : []).map(j => {
      const amt = Number(j.ConfirmedBounty || j.ConfirmedFine || 0);
      return `${telEsc(j.Name || j.Type || 'Local')}${amt > 0 ? ` (${amt.toLocaleString()} CR)` : ''}`;
    });
    msg = `<span style="color:var(--ed-warning)">[LAW]</span> Crimes confirmed: ${bits.join(' · ') || 'Local Authority'}`;
  } else if (ev.event === 'CrimeBountyPayoff' || ev.event === 'CrimeFinePayoff') {
    const bits = (Array.isArray(ev.Jurisdictions) ? ev.Jurisdictions : []).map(j => {
      const amt = Number(j.Bounty || 0) + Number(j.Fine || 0);
      const tierTag = Number(j.CrimeTier || 0) > 0 ? `T${Number(j.CrimeTier)} · ` : '';
      return `${telEsc(j.Name || j.Type || 'Local')}${(amt > 0 || tierTag) ? ` (${tierTag}${amt.toLocaleString()} CR)` : ''}`;
    });
    msg = `<span style="color:var(--ed-green)">[LAW]</span> ${ev.WasGlobalPayoff ? 'Record cleared' : 'Bounty paid off'}: ${bits.join(' · ') || 'All Jurisdictions'}`;
  } else if (ev.event === 'ShieldState') {
    msg = `<span style="color:${ev.ShieldsUp ? 'var(--ed-green)' : 'var(--ed-red)'}">[SHIELD]</span> Shields ${ev.ShieldsUp ? 'Online' : 'OFFLINE!'}`;
  } else if (ev.event === 'HeatWarning') {
    msg = `<span style="color:var(--ed-red)">[ALERT]</span> Thermal overload warning!`;
  } else if (ev.event === 'Interdicted') {
    msg = `<span style="color:var(--ed-red)">[ALERT]</span> Interdicted by ${telEsc(ev.Interdictor || 'Unknown')}`;
  } else if (ev.event === 'FighterDestroyed') {
    msg = `<span style="color:var(--ed-red)">[SLF]</span> Fighter destroyed!`;
  } else if (ev.event === 'SAAScanComplete') {
    msg = `<span style="color:var(--ed-highlight)">[DSS]</span> Mapped ${telEsc(ev.BodyName || '')}`;
  } else if (ev.event === 'ScanOrganic') {
    msg = `<span style="color:var(--ed-green)">[EXOBIO]</span> ${telEsc(ev.ScanType || '')}: ${telEsc(ev.Species_Localised || ev.Species || '')}`;
  } else if (ev.event === 'RedeemVoucher') {
    msg = `<span style="color:var(--ed-green)">[VOUCHER]</span> Redeemed ${Number(ev.Amount || 0).toLocaleString()} CR`;
  } else if (ev.event === 'ColonisationContribution') {
    const items = (Array.isArray(ev.Contributions) ? ev.Contributions : [])
      .map(c => `${Number(c.Amount || 0)}T ${telEsc(c.Name_Localised || c.Name || '')}`)
      .join(', ');
    msg = `<span style="color:var(--ed-highlight)">[BUILD]</span> Delivered ${items || 'construction materials'}`;
  } else {
    msg = `<span style="color:#7789a0">[SYS]</span> ${telEsc(ev.event || '')}`;
    color = '#8fa3bc';
  }

  return {
    tsMs,
    html: `<div style="padding: 4px 4px; border-bottom: 1px dashed rgba(255,255,255,0.08); color:${color};">[${telEsc(time)}] ${msg}</div>`
  };
}

function formatCovasCommRow(item) {
  const accent = item.level === 'danger'
    ? 'var(--ed-red)'
    : (item.level === 'warn' ? 'var(--ed-warning)' : 'var(--ed-highlight)');
  const safeText = telEsc(item.text || '');

  return {
    tsMs: item.tsMs || 0,
    html: `<div style="padding: 5px 6px; margin: 2px 0; border-left: 2px solid ${accent}; background: rgba(255,255,255,0.035); border-bottom: 1px dashed rgba(255,255,255,0.08); color: #eef6ff;">
      <span style="color:#8fa3bc;">[${telEsc(item.time || '--:--:--')}]</span>
      <span style="color:${accent}; font-weight:bold;">[COVAS]</span>
      <span>${safeText}</span>
    </div>`
  };
}

function renderLiveComms() {
  const box = document.getElementById('liveComms');
  if (!box) return;

  const tab = window.activeCommsTab || 'all';
  const rows = [];

  if (tab === 'logs' || tab === 'all') {
    const comms = Array.isArray(cachedJournalState.recentComms) ? cachedJournalState.recentComms : [];
    comms.forEach(ev => rows.push(formatJournalCommRow(ev)));
  }

  if (tab === 'covas' || tab === 'all') {
    const covasLog = Array.isArray(window._covasRecentLog) ? window._covasRecentLog : [];
    covasLog.forEach(item => rows.push(formatCovasCommRow(item)));
  }

  rows.sort((a, b) => (b.tsMs || 0) - (a.tsMs || 0));

  let nextHtml;
  if (rows.length === 0) {
    const emptyMsg = tab === 'covas'
      ? 'No COVAS announcements yet this session.'
      : 'No recent events in this journal.';
    nextHtml = `<div style="color:#7789a0; padding:12px 4px; font-style:italic;">${emptyMsg}</div>`;
  } else {
    nextHtml = rows.slice(0, 60).map(r => r.html).join('');
  }
  setHtmlPreserveScroll(box, nextHtml);
}

// =========================================================================
// MATERIAL STORAGE CAPS & TELEMETRY CORE
// =========================================================================
const ED_MATERIAL_MAX_CAPS = {
  carbon: 300, phosphorus: 300, sulphur: 300, iron: 300, nickel: 300, rhenium: 300, lead: 300,
  vanadium: 250, chromium: 250, manganese: 250, zinc: 250, germanium: 250, arsenic: 250, zirconium: 250,
  niobium: 200, molybdenum: 200, cadmium: 200, tin: 200, tungsten: 200, mercury: 200, boron: 200,
  yttrium: 150, technetium: 150, ruthenium: 150, selenium: 150, polonium: 150, tellurium: 150, antimony: 150,

  chemicalstorageunits: 300, chemicalprocessors: 250, chemicaldistillery: 200, chemicalmanipulators: 150, pharmaceuticalisolators: 100,
  temperedalloys: 300, heatresistantceramics: 250, precipitatedalloys: 200, thermicalloys: 150, militarygradealloys: 100,
  heatconductionwiring: 300, heatdispersionplate: 250, heatexchangers: 200, heatvanes: 150, protoheatradiators: 100,
  basicconductors: 300, conductivecomponents: 250, conductiveceramics: 200, conductivepolymers: 150, biotechconductors: 100,
  mechanicalscrap: 300, mechanicalequipment: 250, mechanicalcomponents: 200, configurablecomponents: 150, improvisedcomponents: 100,
  gridresistors: 300, hybridcapacitors: 250, electrochemicalarrays: 200, polymercapacitors: 150, militarysupercapacitors: 100,
  wornshieldemitters: 300, shieldemitters: 250, shieldingsensors: 200, compoundshielding: 150, imperialshielding: 100,
  compactcomposites: 300, filamentcomposites: 250, highdensitycomposites: 200,
  fedproprietarycomposites: 150, proprietarycomposites: 150,
  fedcorecomposites: 100, coredynamicscomposites: 100,
  crystalshards: 300, uncutfocuscrystals: 250, focuscrystals: 200, refinedfocuscrystals: 150, exquisitefocuscrystals: 100,
  salvagedalloys: 300, galvanisingalloys: 250, phasealloys: 200, protolightalloys: 150, protoradiolicalloys: 100,
  guardian_sentinel_wreckagecomponents: 300,
  guardian_powerconduit: 250,
  guardian_powercell: 200, guardian_techcomponent: 200, guardian_sentinel_weaponparts: 200,
  tg_causticshard: 300,
  tg_wreckagecomponents: 250, tg_causticgeneratorparts: 250, unknowncarapace: 250,
  tg_biomechanicalconduits: 200, tg_propulsionelement: 200, tg_weaponparts: 200, unknownenergycell: 200, tg_abrasion01: 200,
  tg_causticcrystal: 150, unknowntechnologycomponents: 150, tg_abrasion02: 150,
  unknownorganiccircuitry: 100, unknownenergysource: 100, tg_titandrivecomponent: 100, tg_abrasion03: 100,

  scrambledemissiondata: 300, archivedemissiondata: 250, emissiondata: 200, decodedemissiondata: 150,
  compactemissionsdata: 100, abnormalcompactemissiondata: 100,
  disruptedwakeechoes: 300, fsdtelemetry: 250, wakesolutions: 200, hyperspacetrajectories: 150, dataminedwake: 100,
  shieldcyclerecordings: 300, shieldsoakanalysis: 250, shielddensityreports: 200, shieldpatternanalysis: 150, shieldfrequencydata: 100,
  encryptedfiles: 300, encryptioncodes: 250, symmetrickeys: 200, encryptionarchives: 150, adaptiveencryptors: 100,
  bulkscandata: 300, scanarchives: 250, scandatabanks: 200, encodedscandata: 150, classifiedscandata: 100,
  legacyfirmware: 300, consumerfirmware: 250, industrialfirmware: 200, securityfirmware: 150, embeddedfirmware: 100,
  ancienthistoricaldata: 300,
  ancientculturaldata: 250, tg_structuraldata: 250, tg_compositiondata: 250,
  ancientbiologicaldata: 200, ancientlanguagedata: 200, tg_shipflightdata: 200, tg_shipsystemsdata: 200, tg_interdictiondata: 200, unknownshipsignature: 200,
  ancienttechnologicaldata: 150, guardian_moduleblueprint: 150, guardian_vesselblueprint: 150, guardian_weaponblueprint: 150,
  tg_residuedata: 150, tg_shutdowndata: 150, unknownwakedata: 150
};

function getMaterialMaxCap(rawName, localisedName) {
  const cleanRaw = String(rawName || '').toLowerCase().trim();
  if (ED_MATERIAL_MAX_CAPS[cleanRaw]) return ED_MATERIAL_MAX_CAPS[cleanRaw];
  const compactRaw = cleanRaw.replace(/[^a-z0-9_]/g, '');
  if (ED_MATERIAL_MAX_CAPS[compactRaw]) return ED_MATERIAL_MAX_CAPS[compactRaw];
  const compactLoc = String(localisedName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (ED_MATERIAL_MAX_CAPS[compactLoc]) return ED_MATERIAL_MAX_CAPS[compactLoc];
  return null;
}

function isStarScoopable(starClass) {
  if (!starClass) return null;
  const primary = String(starClass).trim().split('_')[0].toUpperCase();
  return ['O', 'B', 'A', 'F', 'G', 'K', 'M'].includes(primary);
}

let cachedJournalState = {
  shipId: null, shipName: "", shipIdent: "", shipModel: "", shipHull: 100, lastHullDamage: null, latestLoadout: null,
  currentSystem: "UNKNOWN", sysSec: "Unknown Security", sysGov: "", sysEco: "Unknown Economy", starClass: "",
  faction: "---", allegiance: "---", state: "---", controllingFactionStanding: "",
  controllingPower: "", powerplayState: "", ppReinforcement: 0, ppUndermining: 0, ppConflicts: [],
  materials: null, passengers: [], recentComms: [],
  ranks: null, progress: null, reputation: null, engineers: [], statistics: null, squadron: null,
  target: { locked: false },
  fighter: { status: "DOCKED", type: "", hull: 100 },
  law: { mercCoins: 0, mercCoinsTotal: 0, lastCrime: null, sessionBonds: 0, sessionBounties: 0 }
};

function setStatusDot(online) {
  const btn = document.getElementById('cockpitLinkToggleBtn');
  if (btn) {
    btn.classList.toggle('online', !!online);
    btn.classList.toggle('offline', !online);
    btn.title = online
      ? 'Live desktop telemetry link active — click to pause'
      : 'Telemetry paused / offline — click to reconnect';
  }
  const dot = document.getElementById('cockpitStatusDot');
  if (dot) {
    dot.style.color = online ? "var(--ed-green)" : "var(--ed-red)";
    dot.style.textShadow = online ? "0 0 6px var(--ed-green)" : "0 0 6px var(--ed-red)";
  }
  const cloudEl = document.getElementById('cloudStatus');
  if (cloudEl) {
    cloudEl.innerText = btn ? (online ? "LIVE" : "OFFLINE") : (online ? "DESKTOP LINK ACTIVE" : "OFFLINE");
    cloudEl.style.color = online ? "var(--ed-green)" : "var(--ed-red)";
  }
}

function toggleCockpitConnection() {
  if (cockpitDirHandle) {
    disconnectCockpit();
  } else {
    connectToCockpit(true);
  }
}
window.toggleCockpitConnection = toggleCockpitConnection;

function scheduleNextPoll(delayMs) {
  if (cockpitTimer) clearTimeout(cockpitTimer);
  if (!cockpitDirHandle) return;
  cockpitTimer = setTimeout(pollCockpitData, delayMs);
}

async function connectToCockpit(silent = false) {
  if (window.ED_DESKTOP_MODE) {
    cockpitDirHandle = 'DESKTOP_LOCAL';
    setStatusDot(true);

    if (cockpitTimer) clearTimeout(cockpitTimer);
    await pollCockpitData();

    if (!silent && typeof edAlert === "function") {
      edAlert("Automatic desktop telemetry link is active.", "COCKPIT LINK ACTIVE");
    }
    const isPopout = new URLSearchParams(window.location.search).get('popout') === '1';
    const targetInitView = window.ED_INITIAL_VIEW || 'dashboard';
    if ((!isPopout || targetInitView === 'dashboard') && typeof showView === "function" && document.getElementById('cockpitConnectCard')) {
      showView('dashboard', document.getElementById('navDash'));
    }
    return;
  }

  if (typeof edAlert === "function") {
    edAlert("Launch the app via 'Launch Command Center.vbs' or 'Start Command Center.bat' for automatic journal reading.", "DESKTOP MODE REQUIRED");
  }
}

function disconnectCockpit() {
  cockpitDirHandle = null;
  if (cockpitTimer) clearTimeout(cockpitTimer);
  cockpitTimer = null;
  setStatusDot(false);
  if (window.currentActiveView === 'dashboard' && typeof showView === "function") {
    showView('dashboard', document.getElementById('navDash'));
  }
}

function calcSurfaceDistanceMeters(lat1, lon1, lat2, lon2, radiusMeters) {
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * radiusMeters * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// --- FSD FUEL CONSUMPTION & DYNAMIC ROUTE FUEL SIMULATOR ---
const ED_FSD_MAX_FUEL = {
  '2a': 0.9, '2b': 0.8, '2c': 0.6, '2d': 0.6, '2e': 0.6,
  '3a': 1.8, '3b': 1.5, '3c': 1.2, '3d': 1.2, '3e': 1.2,
  '4a': 3.0, '4b': 2.5, '4c': 2.0, '4d': 2.0, '4e': 2.0,
  '5a': 5.0, '5b': 4.1, '5c': 3.3, '5d': 3.3, '5e': 3.3,
  '6a': 8.0, '6b': 6.6, '6c': 5.3, '6d': 5.3, '6e': 5.3,
  '7a': 12.8, '7b': 10.6, '7c': 8.5, '7d': 8.5, '7e': 8.5,
  '8a': 20.0, '8b': 16.5, '8c': 13.2, '8d': 13.2, '8e': 13.2
};
const ED_FSD_POWER_CONST = { 2: 2.0, 3: 2.15, 4: 2.3, 5: 2.45, 6: 2.6, 7: 2.75, 8: 2.9 };

function getShipFsdFuelProfile() {
  const ld = cachedJournalState.latestLoadout || {};
  const status = (latestTelemetryPayload && latestTelemetryPayload.status) || {};
  const liveFuel = (status.Fuel && status.Fuel.FuelMain !== undefined) ? Number(status.Fuel.FuelMain) : null;
  const tankMax = Number(ld.FuelCapacity?.Main || 0)
    || (liveFuel !== null ? ([2, 4, 8, 16, 32, 64, 128, 256].find(v => v >= liveFuel) || Math.max(8, liveFuel)) : 32);
  const maxJumpRange = Number(ld.MaxJumpRange || 0);

  let fsdSize = 5;
  let fsdClass = 'a';
  let isSco = false;
  if (Array.isArray(ld.Modules)) {
    const fsd = ld.Modules.find(m => m && String(m.Slot || '').toLowerCase() === 'frameshiftdrive');
    if (fsd && fsd.Item) {
      const it = String(fsd.Item).toLowerCase();
      isSco = it.includes('overcharge');
      const m = it.match(/size(\d+)_class(\d+)/);
      if (m) {
        fsdSize = Math.max(2, Math.min(8, Number(m[1])));
        const clsMap = { 1: 'e', 2: 'd', 3: 'c', 4: 'b', 5: 'a' };
        fsdClass = clsMap[Number(m[2])] || 'a';
      }
    }
  }
  const baseMaxFuel = ED_FSD_MAX_FUEL[`${fsdSize}${fsdClass}`] || Math.min(tankMax * 0.25, 5.0);
  const maxFuelPerJump = isSco ? Number((baseMaxFuel * 1.04).toFixed(2)) : baseMaxFuel;
  const powerConst = ED_FSD_POWER_CONST[fsdSize] || 2.45;

  return {
    liveFuel: liveFuel !== null ? liveFuel : tankMax,
    tankMax: Math.max(1, tankMax),
    maxJumpRange,
    maxFuelPerJump,
    powerConst
  };
}

function calcStarPosDistLY(p1, p2) {
  if (!Array.isArray(p1) || !Array.isArray(p2) || p1.length < 3 || p2.length < 3) return null;
  const dx = Number(p2[0]) - Number(p1[0]);
  const dy = Number(p2[1]) - Number(p1[1]);
  const dz = Number(p2[2]) - Number(p1[2]);
  if (Number.isNaN(dx) || Number.isNaN(dy) || Number.isNaN(dz)) return null;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function simulateDynamicRouteFuel(navData, currentIndex, remainingHops) {
  const prof = getShipFsdFuelProfile();
  const tankMax = prof.tankMax;
  const startFuel = Math.max(0, Math.min(tankMax, prof.liveFuel));
  const safetyReserve = Math.min(tankMax * 0.18, prof.maxFuelPerJump * 0.85);

  let prevPos = (navData.Route[currentIndex] && Array.isArray(navData.Route[currentIndex].StarPos))
    ? navData.Route[currentIndex].StarPos
    : (latestTelemetryPayload?.explorer?.starPos || null);

  const hops = remainingHops.map((hop, idx) => {
    const tag = getStarFuelTag(hop.StarClass);
    const distLY = (prevPos && Array.isArray(hop.StarPos)) ? calcStarPosDistLY(prevPos, hop.StarPos) : null;
    if (Array.isArray(hop.StarPos)) prevPos = hop.StarPos;

    let estFuel;
    if (distLY !== null && prof.maxJumpRange > 1) {
      const ratio = Math.max(0.05, Math.min(1.02, distLY / prof.maxJumpRange));
      estFuel = Math.max(0.15, Math.min(prof.maxFuelPerJump, prof.maxFuelPerJump * Math.pow(ratio, prof.powerConst)));
    } else {
      estFuel = Math.min(prof.maxFuelPerJump * 0.72, tankMax / 5.5);
    }

    return {
      idx,
      hop,
      tag,
      distLY,
      estFuel,
      remFuelNoScoop: 0,
      remFuelPlanned: 0,
      recommendedRefuel: false,
      dryWithoutScoop: false,
      unreachable: false
    };
  });

  let curNoScoop = startFuel;
  for (let i = 0; i < hops.length; i++) {
    curNoScoop -= hops[i].estFuel;
    hops[i].remFuelNoScoop = Math.max(0, curNoScoop);
    if (curNoScoop <= 0.05) hops[i].dryWithoutScoop = true;
  }

  let simFuel = startFuel;
  let lastScoopSeenIdx = -1;
  let firstRefuelIdx = -1;
  let criticalNoScoop = false;

  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const nextFuel = simFuel - h.estFuel;
    const needForNext = (i + 1 < hops.length) ? hops[i + 1].estFuel : 0;

    if (nextFuel < 0.05) {
      if (lastScoopSeenIdx >= 0 && !hops[lastScoopSeenIdx].recommendedRefuel) {
        hops[lastScoopSeenIdx].recommendedRefuel = true;
        if (firstRefuelIdx === -1) firstRefuelIdx = lastScoopSeenIdx;
        simFuel = tankMax;
        for (let j = lastScoopSeenIdx + 1; j <= i; j++) {
          simFuel -= hops[j].estFuel;
          hops[j].remFuelPlanned = Math.max(0, simFuel);
        }
        if (simFuel < 0.05) {
          h.unreachable = true;
          criticalNoScoop = true;
        }
      } else {
        h.unreachable = true;
        criticalNoScoop = true;
        simFuel = 0;
        h.remFuelPlanned = 0;
      }
    } else {
      simFuel = nextFuel;
      h.remFuelPlanned = Math.max(0, simFuel);
    }

    if (h.tag.scoopable && !h.unreachable) {
      lastScoopSeenIdx = i;
      const hasMoreJumps = i < hops.length - 1;
      const nextStarIsScoop = hasMoreJumps && hops[i + 1].tag.scoopable && (simFuel - needForNext >= safetyReserve * 0.45);
      if (hasMoreJumps && (simFuel < needForNext + 0.1 || (simFuel < safetyReserve && !nextStarIsScoop))) {
        h.recommendedRefuel = true;
        if (firstRefuelIdx === -1) firstRefuelIdx = i;
        simFuel = tankMax;
        h.remFuelPlanned = tankMax;
      }
    }
  }

  let pf = startFuel;
  for (let i = 0; i < hops.length; i++) {
    pf = Math.max(0, pf - hops[i].estFuel);
    hops[i].remFuelPlanned = pf;
    if (hops[i].recommendedRefuel) pf = tankMax;
  }

  return {
    prof,
    hops,
    firstRefuelIdx,
    criticalNoScoop,
    reachesDestNoScoop: hops.length > 0 && !hops[hops.length - 1].dryWithoutScoop && hops[hops.length - 1].remFuelNoScoop >= 0.05
  };
}

// --- FULL ACTIVE ROUTE RENDERER ---
function renderActiveNavRoute(navData, currentSys) {
  const hasSpanshActive = typeof window.hasActiveSpanshPlotterRoute === 'function' ? window.hasActiveSpanshPlotterRoute() : false;
  if (window.navRouteSource === 'spansh' && !hasSpanshActive && navData && Array.isArray(navData.Route) && navData.Route.length > 0 && !window._userForcedEmptySpanshTab) {
    window.navRouteSource = 'ingame';
    try { localStorage.setItem('ed_nav_route_source', 'ingame'); } catch (e) {}
  }
  if (typeof window.syncNavRouteSourceTabs === 'function') window.syncNavRouteSourceTabs();
  if (window.navRouteSource === 'spansh' && typeof window.renderSpanshHudRoute === 'function') {
    window.renderSpanshHudRoute();
    return;
  }
  const routeBox = document.getElementById('navRouteInfo');
  if (!routeBox) return;

  const prevList = document.getElementById('navRouteScrollList');
  const prevScroll = prevList ? prevList.scrollTop : 0;

  if (!navData || !Array.isArray(navData.Route) || navData.Route.length === 0) {
    const emptyHtml = `<span style="color:#7789a0;">No active route.</span>`;
    if (routeBox.dataset.lastRenderHtml !== emptyHtml) {
      routeBox.innerHTML = emptyHtml;
      routeBox.dataset.lastRenderHtml = emptyHtml;
    }
    return;
  }

  const dest = String(navData.Route[navData.Route.length - 1].StarSystem || 'UNKNOWN');
  const currentIndex = navData.Route.findIndex(x => x.StarSystem && x.StarSystem.toLowerCase() === String(currentSys || '').toLowerCase());

  if (currentIndex === navData.Route.length - 1) {
    const arrHtml = `Arrived at destination: <b style="color:var(--ed-green);">${telEsc(dest.toUpperCase())}</b>`;
    if (routeBox.dataset.lastRenderHtml !== arrHtml) {
      routeBox.innerHTML = arrHtml;
      routeBox.dataset.lastRenderHtml = arrHtml;
    }
    return;
  }
  if (currentIndex === -1) {
    const devHtml = `<span style="color:var(--ed-red);">Vessel deviated from active route (${telEsc(dest.toUpperCase())}).</span>`;
    if (routeBox.dataset.lastRenderHtml !== devHtml) {
      routeBox.innerHTML = devHtml;
      routeBox.dataset.lastRenderHtml = devHtml;
    }
    return;
  }

  const remainingHops = navData.Route.slice(currentIndex + 1);
  const jumpsLeft = remainingHops.length;
  const nextJump = remainingHops[0];
  const nextTag = getStarFuelTag(nextJump ? nextJump.StarClass : '');
  const showFull = (window.activeRouteViewMode || 'full') === 'full';

  const toggleBtn = jumpsLeft > 3
    ? `<button class="btn btn-outline btn-small" style="padding:1px 7px; font-size:10px;" onclick="toggleActiveRouteViewMode()">${showFull ? `FULL (${jumpsLeft})` : `NEXT 3 / ${jumpsLeft}`}</button>`
    : '';

  const fuelSim = simulateDynamicRouteFuel(navData, currentIndex, remainingHops);
  const tankMax = fuelSim.prof.tankMax;
  const simHopsToRender = showFull ? fuelSim.hops : fuelSim.hops.slice(0, 3);

  let fuelAdviceTxt = '✓ FUEL OK TO DEST';
  let fuelAdviceCol = 'var(--ed-green)';
  if (fuelSim.criticalNoScoop) {
    fuelAdviceTxt = '⚠ NO SCOOP BEFORE DRY!';
    fuelAdviceCol = 'var(--ed-red)';
  } else if (fuelSim.firstRefuelIdx === 0) {
    fuelAdviceTxt = `REFUEL NEXT JUMP (${String(remainingHops[0]?.StarClass || '?').split('_')[0]})`;
    fuelAdviceCol = 'var(--ed-warning)';
  } else if (fuelSim.firstRefuelIdx > 0) {
    const rh = remainingHops[fuelSim.firstRefuelIdx];
    fuelAdviceTxt = `REFUEL AT #${fuelSim.firstRefuelIdx + 1} (${String(rh?.StarClass || '?').split('_')[0]})`;
    fuelAdviceCol = fuelSim.firstRefuelIdx <= 2 ? 'var(--ed-warning)' : 'var(--ed-highlight)';
  } else if (!fuelSim.reachesDestNoScoop) {
    const nextScoopIdx = remainingHops.findIndex(h => getStarFuelTag(h.StarClass).scoopable);
    if (nextScoopIdx >= 0) {
      fuelAdviceTxt = `NEXT SCOOP: #${nextScoopIdx + 1}`;
      fuelAdviceCol = 'var(--ed-highlight)';
    } else {
      fuelAdviceTxt = '⚠ NO SCOOP ON ROUTE';
      fuelAdviceCol = 'var(--ed-red)';
    }
  }

  const hopsHtml = simHopsToRender.map((sh) => {
    const { idx, hop, tag, distLY, estFuel, remFuelPlanned, recommendedRefuel, dryWithoutScoop, unreachable } = sh;
    const isLast = idx === remainingHops.length - 1;
    const starShort = String(hop.StarClass || '?').split('_')[0].slice(0, 2).toUpperCase();
    const remPct = Math.max(0, Math.min(100, Math.round((remFuelPlanned / tankMax) * 100)));
    const gaugePct = recommendedRefuel ? 100 : remPct;
    const barCol = unreachable ? 'var(--ed-red)' : (recommendedRefuel ? '#ffd166' : (remPct < 22 ? 'var(--ed-red)' : (remPct < 45 ? 'var(--ed-warning)' : 'var(--ed-green)')));

    let tileBg = tag.kind === 'scoop'
      ? 'rgba(0, 255, 102, 0.14)'
      : (tag.kind === 'boost' ? 'rgba(0, 209, 255, 0.18)' : 'rgba(255, 59, 59, 0.16)');
    let tileBorder = idx === 0 ? '1px solid #ffffff' : `1px solid ${tag.color}`;
    let tileCol = idx === 0 ? '#ffffff' : tag.color;
    let rowBg = idx === 0 ? 'rgba(0, 209, 255, 0.07)' : 'transparent';

    if (recommendedRefuel) {
      tileBg = 'rgba(255, 196, 0, 0.25)';
      tileBorder = '1px solid #ffd166';
      tileCol = '#ffd166';
      rowBg = 'rgba(255, 196, 0, 0.08)';
    } else if (unreachable) {
      tileBg = 'rgba(255, 35, 35, 0.30)';
      tileBorder = '1px dashed var(--ed-red)';
      tileCol = '#ff8888';
      rowBg = 'rgba(255, 35, 35, 0.09)';
    }

    const distShort = distLY !== null ? `${distLY.toFixed(1)} LY` : '';
    const distTip = distLY !== null ? ` · ${distLY.toFixed(1)} LY` : '';
    const fuelTip = ` · ~${estFuel.toFixed(1)}T (Rem ${remFuelPlanned.toFixed(1)}T / ${remPct}%)`;
    const recTip = recommendedRefuel ? ' — RECOMMENDED REFUEL' : (unreachable ? ' — ⚠ UNREACHABLE WITHOUT FUEL' : (dryWithoutScoop ? ' — needs earlier scoop' : ''));
    const tip = `#${idx + 1}: ${hop.StarSystem || '?'} (Class ${hop.StarClass || '?'} · ${tag.shortLabel}${distTip}${fuelTip})${isLast ? ' ★ DEST' : ''}${recTip}`;

    const rightBadge = recommendedRefuel
      ? `<span style="color:#ffd166; font-weight:bold; font-size:10px; flex-shrink:0;">REFUEL</span>`
      : (unreachable
          ? `<span style="color:var(--ed-red); font-weight:bold; font-size:10px; flex-shrink:0;">⚠ DRY</span>`
          : `<span style="color:${tag.color}; font-weight:bold; font-size:10px; flex-shrink:0;">${tag.shortLabel}</span>`);

    const nameCol = idx === 0 ? '#fff' : (isLast ? 'var(--ed-orange)' : (unreachable ? '#ff9b9b' : '#c6d4e4'));

    return `
      <div title="${telEsc(tip)}" style="display:flex; align-items:center; gap:6px; padding:3px 4px 3px 2px; background:${rowBg}; border-bottom:1px dashed rgba(255,255,255,0.06); font-size:var(--ed-fs-table);">
        <div style="display:flex; align-items:stretch; gap:3px; flex-shrink:0;">
          <div style="width:5px; height:20px; background:rgba(0,0,0,0.68); border:1px solid rgba(140,172,208,0.28); display:flex; align-items:flex-end; overflow:hidden;" title="Planned tank after jump: ${remPct}% (${remFuelPlanned.toFixed(1)}T)">
            <div style="width:100%; height:${gaugePct}%; background:${barCol}; transition:height 0.25s;"></div>
          </div>
          <div style="min-width:26px; height:20px; padding:0 3px; display:flex; align-items:center; justify-content:center; gap:1px; background:${tileBg}; border:${tileBorder}; color:${tileCol}; font-family:monospace; font-size:9.5px; font-weight:bold; box-sizing:border-box;">
            ${telEsc(starShort)}
          </div>
        </div>
        <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:${nameCol}; font-weight:${(idx === 0 || isLast || recommendedRefuel) ? 'bold' : 'normal'};">
          <span style="color:#7789a0; font-size:10px;">${idx + 1}.</span> ${telEsc(hop.StarSystem || '')}${isLast ? ' <span style="color:var(--ed-orange);">★</span>' : ''}
        </span>
        ${distShort ? `<span style="color:#7f94ae; font-size:9.5px; flex-shrink:0;">${distShort}</span>` : ''}
        ${rightBadge}
      </div>
    `;
  }).join('');

  const fuelPlanHeaderHtml = `
    <div style="margin-bottom:4px; padding:3px 6px; background:rgba(0,0,0,0.44); border:1px solid ${fuelSim.criticalNoScoop ? 'rgba(255,59,59,0.55)' : (fuelSim.firstRefuelIdx === 0 ? 'rgba(255,204,0,0.55)' : 'rgba(140,172,208,0.20)')}; display:flex; justify-content:space-between; align-items:center; font-family:monospace; font-size:9.5px; gap:6px; flex-shrink:0;">
      <span style="color:#8fa3bc; letter-spacing:0.5px;">FUEL STRIP (${simHopsToRender.length}/${jumpsLeft})</span>
      <span style="color:${fuelAdviceCol}; font-weight:bold; letter-spacing:0.4px;">${fuelAdviceTxt}</span>
    </div>
  `;

  const nextHtml = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px; flex-wrap:wrap; flex-shrink:0;">
      <span>Dest: <b style="color:#fff;">${telEsc(dest.toUpperCase())}</b></span>
      <span style="display:inline-flex; align-items:center; gap:6px;">
        <span>Jumps: <b style="color:var(--ed-highlight);">${jumpsLeft}</b></span>
        ${toggleBtn}
      </span>
    </div>
    <div style="font-size:var(--ed-fs-table); margin-bottom:5px; padding:4px 6px; border:1px solid ${nextTag.color}; background:rgba(0,0,0,0.45); display:flex; justify-content:space-between; gap:6px; flex-shrink:0;">
      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Next: <b style="color:#fff;">${telEsc(nextJump.StarSystem || '')}</b> (${telEsc(nextJump.StarClass || '?')})</span>
      <span style="color:${nextTag.color}; font-weight:bold; flex-shrink:0;">${nextTag.label}</span>
    </div>
    ${fuelPlanHeaderHtml}
    <div id="navRouteScrollList" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px;">
      ${hopsHtml}
    </div>
  `;

  if (routeBox.dataset.lastRenderHtml !== nextHtml) {
    routeBox.innerHTML = nextHtml;
    routeBox.dataset.lastRenderHtml = nextHtml;
    const nextList = document.getElementById('navRouteScrollList');
    if (nextList) nextList.scrollTop = prevScroll;
  }
}

// --- INVENTORY RENDER (CLEAN & FAST CARGO HOLD + MATS/DATA/ODYSSEY) ---
function renderLiveInventory() {
  const box = document.getElementById('liveCargo');
  if (!box) return;

  const tab = (window.activeInventoryTab === 'cabins' ? 'cargo' : window.activeInventoryTab) || 'cargo';
  const query = (window.invSearchQuery || '').trim().toLowerCase();
  const sortMode = window.invSortMode || 'qty_desc';
  const payload = latestTelemetryPayload || {};

  if (tab === 'cargo') {
    const trade = cachedJournalState.trade || {};
    const inv = Array.isArray(payload.cargo?.Inventory) ? payload.cargo.Inventory : [];
    const cargoUsed = Number(trade.cargoUsed ?? payload.cargo?.Count ?? inv.reduce((s, r) => s + Math.max(0, Number(r.Count || 0)), 0));
    const cargoCap = Number(trade.cargoCapacity || cachedJournalState.latestLoadout?.CargoCapacity || 0);
    const fillPct = cargoCap > 0 ? Math.min(100, Math.round((cargoUsed / cargoCap) * 100)) : 0;
    const freeT = Math.max(0, cargoCap - cargoUsed);
    const barCol = fillPct >= 95 ? 'var(--ed-orange)' : (fillPct >= 70 ? 'var(--ed-highlight)' : 'var(--ed-green)');

    const holdStripHtml = `
      <div style="margin-bottom:7px; padding:5px 7px; background:rgba(0,0,0,0.46); border:1px solid var(--ed-border); font-family:monospace;">
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; margin-bottom:${cargoCap > 0 ? '4px' : '0'};">
          <span style="color:#9bb0c9;">HOLD: <b style="color:#fff;">${cargoUsed}${cargoCap > 0 ? ` / ${cargoCap}` : ''} T</b></span>
          ${cargoCap > 0 ? `<span style="color:${barCol}; font-weight:bold;">${freeT} T FREE (${fillPct}%)</span>` : ''}
        </div>
        ${cargoCap > 0 ? `<div class="ed-bar-track" style="height:4px;"><div class="ed-bar-fill" style="width:${fillPct}%; background:${barCol};"></div></div>` : ''}
      </div>
    `;

    const items = inv
      .filter(i => Number(i.Count || 0) > 0)
      .map(i => {
        const raw = String(i.Name || '').toLowerCase();
        const loc = String(i.Name_Localised || i.Name || 'Unknown');
        const stolen = Number(i.Stolen || 0) > 0;
        const isMission = i.MissionID !== undefined && i.MissionID !== null;
        const isLimpet = raw === 'drones' || loc.toLowerCase().includes('limpet');
        const cat = stolen ? 'STOLEN' : (isLimpet ? 'LIMPET' : (isMission ? 'MISSION' : 'CARGO'));
        const color = stolen ? 'var(--ed-red)' : (isLimpet ? '#9bb0c9' : (isMission ? 'var(--ed-highlight)' : 'var(--ed-orange)'));
        return {
          name: loc.toUpperCase(),
          qty: Number(i.Count || 0),
          cat,
          color
        };
      });

    let filtered = query
      ? items.filter(it => it.name.toLowerCase().includes(query) || it.cat.toLowerCase().includes(query))
      : items;

    filtered.sort((a, b) => {
      if (sortMode === 'qty_desc') return b.qty - a.qty || a.name.localeCompare(b.name);
      if (sortMode === 'qty_asc') return a.qty - b.qty || a.name.localeCompare(b.name);
      if (sortMode === 'name_asc') return a.name.localeCompare(b.name);
      if (sortMode === 'name_desc') return b.name.localeCompare(a.name);
      if (sortMode === 'cat_asc') return a.cat.localeCompare(b.cat) || b.qty - a.qty;
      return 0;
    });

    const listHtml = filtered.length === 0
      ? `<div style="color:#7789a0; text-align:center; padding:20px 8px; font-style:italic; font-family:monospace; font-size:11px;">${query ? `No cargo matches "${telEsc(query)}"` : 'CARGO HOLD EMPTY'}</div>`
      : filtered.map(it => `
          <div class="cargo-item">
            <span style="color:#eee; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding-right:8px;" title="${telEsc(it.name)}">
              <span class="inv-cat-tag" style="color:${it.color};">${telEsc(it.cat)}</span>${telEsc(it.name)}
            </span>
            <span style="color:${it.color}; font-weight:bold; flex-shrink:0;">${it.qty} T</span>
          </div>
        `).join('');

    setHtmlPreserveScroll(box, holdStripHtml + listHtml);
    return;
  }

  // --- MATS / DATA / ODYSSEY TABS ---
  const items = [];
  if (tab === 'mats') {
    const mats = cachedJournalState.materials;
    if (mats) {
      (mats.Raw || []).forEach(i => items.push({
        name: (i.Name_Localised || i.Name || '').toUpperCase(),
        qty: Number(i.Count || 0),
        max: getMaterialMaxCap(i.Name, i.Name_Localised),
        cat: 'RAW',
        color: 'var(--ed-orange)'
      }));
      (mats.Manufactured || []).forEach(i => items.push({
        name: (i.Name_Localised || i.Name || '').toUpperCase(),
        qty: Number(i.Count || 0),
        max: getMaterialMaxCap(i.Name, i.Name_Localised),
        cat: 'MFG',
        color: 'var(--ed-highlight)'
      }));
    }
  } else if (tab === 'data') {
    const enc = cachedJournalState.materials?.Encoded || [];
    enc.forEach(i => items.push({
      name: (i.Name_Localised || i.Name || '').toUpperCase(),
      qty: Number(i.Count || 0),
      max: getMaterialMaxCap(i.Name, i.Name_Localised),
      cat: 'ENC',
      color: 'var(--ed-highlight)'
    }));
  } else if (tab === 'odyssey') {
    const addLocker = (src, prefix) => {
      if (!src) return;
      (src.Items || []).forEach(i => items.push({ name: (i.Name_Localised || i.Name || '').toUpperCase(), qty: Number(i.Count || 0), max: null, cat: `${prefix}GOOD`, color: 'var(--ed-orange)' }));
      (src.Components || []).forEach(i => items.push({ name: (i.Name_Localised || i.Name || '').toUpperCase(), qty: Number(i.Count || 0), max: null, cat: `${prefix}COMP`, color: 'var(--ed-highlight)' }));
      (src.Consumables || []).forEach(i => items.push({ name: (i.Name_Localised || i.Name || '').toUpperCase(), qty: Number(i.Count || 0), max: null, cat: `${prefix}CONS`, color: 'var(--ed-green)' }));
      (src.Data || []).forEach(i => items.push({ name: (i.Name_Localised || i.Name || '').toUpperCase(), qty: Number(i.Count || 0), max: null, cat: `${prefix}DATA`, color: 'var(--ed-warning)' }));
    };
    addLocker(payload.backpack, 'BP:');
    addLocker(payload.shipLocker, '');
  }

  let filtered = query
    ? items.filter(it => it.name.toLowerCase().includes(query) || it.cat.toLowerCase().includes(query))
    : items;

  filtered.sort((a, b) => {
    if (sortMode === 'qty_desc') return b.qty - a.qty || a.name.localeCompare(b.name);
    if (sortMode === 'qty_asc') return a.qty - b.qty || a.name.localeCompare(b.name);
    if (sortMode === 'name_asc') return a.name.localeCompare(b.name);
    if (sortMode === 'name_desc') return b.name.localeCompare(a.name);
    if (sortMode === 'cat_asc') return a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name);
    return 0;
  });

  let nextHtml;
  if (filtered.length === 0) {
    const emptyMsg = query ? `No matches for "${telEsc(query)}"` : `NO ${telEsc(tab.toUpperCase())} ITEMS FOUND`;
    nextHtml = `<div style="color:#7789a0; text-align:center; margin-top:20px; font-style:italic;">${emptyMsg}</div>`;
  } else {
    nextHtml = filtered.map(it => {
      const isFull = it.max !== null && it.qty >= it.max;
      const qtyDisplay = it.max !== null
        ? `${it.qty}<span style="color:#7789a0;">/${it.max}</span>`
        : `${it.qty}`;
      const qtyColor = isFull ? 'var(--ed-green)' : it.color;
      const safeName = telEsc(it.name);
      const safeCat = telEsc(it.cat);

      return `
        <div class="cargo-item">
          <span style="color:#eee; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding-right:8px;" title="${safeName}">
            <span class="inv-cat-tag">${safeCat}</span>${safeName}
          </span>
          <span style="color:${qtyColor}; font-weight:bold; flex-shrink:0;">${qtyDisplay}</span>
        </div>
      `;
    }).join('');
  }
  setHtmlPreserveScroll(box, nextHtml);
}

// --- DEDICATED JURISDICTION STATUS PANEL RENDERER (ELITE 4.5.0.0 EXACT 6-ICON PIP SYSTEM) ---
const ED_CRIME_TIER_LABELS = ['CLEAN', 'TIER 1 · FINES', 'TIER 2 · LOW', 'TIER 3 · MED', 'TIER 4 · HIGH', 'TIER 5 · EXTREME'];

function fmtLawCrCompact(n) {
  const v = Number(n || 0);
  if (v >= 1000000) return `${(v / 1000000).toFixed(v >= 10000000 ? 1 : 2)}M`;
  if (v >= 1000) return `${Math.round(v / 1000)}K`;
  return `${Math.round(v)}`;
}

function resolveJurisdictionCrimeTier(sl, statusData, kind) {
  const st = statusData || {};
  const directCandidates = kind === 'faction'
    ? [st.LocalAuthorityCrimeTier, st.FactionCrimeTier, st.CrimeTier, sl.localAuthorityCrimeTier]
    : (kind === 'power'
        ? [st.PowerCrimeTier, st.LocalPowerCrimeTier, sl.localPowerCrimeTier]
        : [st.PilotsFedCrimeTier, st.PFBCrimeTier, sl.pilotsFedCrimeTier]);
  for (const v of directCandidates) {
    if (v !== undefined && v !== null && !Number.isNaN(Number(v))) {
      return Math.max(0, Math.min(5, Math.round(Number(v))));
    }
  }

  const confirmedBounty = Number(kind === 'faction' ? sl.localAuthorityBounty
    : (kind === 'power' ? sl.localPowerBounty : sl.pilotsFedBounty)) || 0;
  const unconfirmedBounty = Number(kind === 'faction' ? sl.localAuthorityUnconfirmedBounty
    : (kind === 'power' ? sl.localPowerUnconfirmedBounty : sl.pilotsFedUnconfirmedBounty)) || 0;
  const fine = Number(kind === 'faction' ? sl.localAuthorityFine
    : (kind === 'power' ? sl.localPowerFine : sl.pilotsFedFine)) || 0;
  const isWanted = kind === 'faction' ? !!sl.localAuthorityWanted
    : (kind === 'power' ? !!sl.localPowerWanted : !!sl.pilotsFedWanted);

  const effBounty = confirmedBounty > 0 ? confirmedBounty : 0;
  if (effBounty >= 40000000) return 5;
  if (effBounty >= 15000000) return 4;
  if (effBounty >= 500000) return 3;
  if (effBounty > 0 || isWanted) return 2;
  if (fine > 0 || unconfirmedBounty > 0) return 1;
  return 0;
}

function buildCrimeRingArcsSvg(tier, litColor) {
  const cx = 18, cy = 18, r = 14.3;
  const dimCol = 'rgba(130, 148, 170, 0.34)';
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const a0 = (-90 + k * 72 + 7) * Math.PI / 180;
    const a1 = (-90 + (k + 1) * 72 - 7) * Math.PI / 180;
    const x0 = (cx + r * Math.cos(a0)).toFixed(2);
    const y0 = (cy + r * Math.sin(a0)).toFixed(2);
    const x1 = (cx + r * Math.cos(a1)).toFixed(2);
    const y1 = (cy + r * Math.sin(a1)).toFixed(2);
    const isLit = k < tier;
    const stroke = isLit ? litColor : dimCol;
    parts.push(`<path d="M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}" fill="none" stroke="${stroke}" stroke-width="2.75" stroke-linecap="butt"/>`);
  }
  return parts.join('');
}

function buildLawSvgIcon(kind, levelOrAlert) {
  const dimStroke = '#72869e';
  const dimFill = 'rgba(114, 134, 158, 0.14)';

  if (kind === 'faction' || kind === 'power' || kind === 'pfb') {
    const tier = Math.max(0, Math.min(5, Number(levelOrAlert || 0)));
    const isLit = tier > 0;
    const accent = tier >= 4 ? '#ff2e2e' : (tier >= 1 ? '#ff9422' : dimStroke);
    const glow = isLit ? `filter: drop-shadow(0 0 4px ${tier >= 4 ? 'rgba(255,46,46,0.75)' : 'rgba(255,148,34,0.68)'});` : 'opacity: 0.78;';
    const ringSvg = buildCrimeRingArcsSvg(tier, accent);

    let centerSvg = '';
    if (kind === 'faction') {
      centerSvg = `
        <circle cx="18" cy="18" r="5.9" fill="none" stroke="${accent}" stroke-width="2.35"/>
        <line x1="18" y1="9.1" x2="18" y2="13.4" stroke="${accent}" stroke-width="2.35" stroke-linecap="butt"/>
        <line x1="18" y1="22.6" x2="18" y2="26.9" stroke="${accent}" stroke-width="2.35" stroke-linecap="butt"/>
        <line x1="9.1" y1="18" x2="13.4" y2="18" stroke="${accent}" stroke-width="2.35" stroke-linecap="butt"/>
        <line x1="22.6" y1="18" x2="26.9" y2="18" stroke="${accent}" stroke-width="2.35" stroke-linecap="butt"/>
      `;
    } else if (kind === 'power') {
      const pts = [];
      for (let i = 0; i < 16; i++) {
        const ang = (-90 + i * 22.5) * Math.PI / 180;
        const rad = i % 2 === 0 ? 8.3 : 5.4;
        pts.push(`${(18 + rad * Math.cos(ang)).toFixed(2)},${(18 + rad * Math.sin(ang)).toFixed(2)}`);
      }
      centerSvg = `<polygon points="${pts.join(' ')}" fill="none" stroke="${accent}" stroke-width="2.0" stroke-linejoin="miter"/>`;
    } else {
      centerSvg = `
        <path d="M 10.6 14.2 L 15.8 20.8 L 16.4 25.5 L 11.4 22.0 Z" fill="${isLit ? accent : 'none'}" stroke="${accent}" stroke-width="1.35" stroke-linejoin="round"/>
        <path d="M 25.4 14.2 L 20.2 20.8 L 19.6 25.5 L 24.6 22.0 Z" fill="${isLit ? accent : 'none'}" stroke="${accent}" stroke-width="1.35" stroke-linejoin="round"/>
        <polygon points="18,10.2 20.1,16.8 18,22.2 15.9,16.8" fill="${isLit ? accent : 'none'}" stroke="${accent}" stroke-width="1.35" stroke-linejoin="round"/>
      `;
    }

    return `<svg viewBox="0 0 36 36" width="26" height="26" style="flex-shrink:0; ${glow}" fill="none" xmlns="http://www.w3.org/2000/svg">${ringSvg}${centerSvg}</svg>`;
  }

  if (kind === 'notoriety') {
    const filledPips = Math.max(0, Math.min(4, Math.round(Number(levelOrAlert || 0))));
    const isLit = filledPips > 0;
    const hullStroke = isLit ? '#d4a6ff' : dimStroke;
    const pipLit = '#f3e8ff';
    const pipDim = 'rgba(114, 134, 158, 0.22)';
    const glow = isLit ? 'filter: drop-shadow(0 0 4px rgba(192,132,252,0.75));' : 'opacity: 0.78;';
    const clipId = `edShipNotorClip_${filledPips}`;
    const seg = (i) => (i < filledPips ? pipLit : pipDim);

    return `<svg viewBox="0 0 36 36" width="26" height="26" style="flex-shrink:0; ${glow}" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id="${clipId}">
          <path d="M 4 27.5 L 4 23.8 L 14.4 13.4 L 18 11.4 L 21.6 13.4 L 32 23.8 L 32 27.5 L 28.5 30 L 7.5 30 Z"/>
        </clipPath>
      </defs>
      <g clip-path="url(#${clipId})">
        <rect x="3.5" y="10" width="7.1" height="21" fill="${seg(0)}"/>
        <rect x="10.9" y="10" width="6.9" height="21" fill="${seg(1)}"/>
        <rect x="18.2" y="10" width="6.9" height="21" fill="${seg(2)}"/>
        <rect x="25.4" y="10" width="7.1" height="21" fill="${seg(3)}"/>
      </g>
      <path d="M 4 27.5 L 4 23.8 L 14.4 13.4 L 18 11.4 L 21.6 13.4 L 32 23.8 L 32 27.5 L 28.5 30 L 7.5 30 Z" stroke="${hullStroke}" stroke-width="1.85" stroke-linejoin="round"/>
      <line x1="10.75" y1="15.5" x2="10.75" y2="30" stroke="rgba(8,12,22,0.9)" stroke-width="1.15"/>
      <line x1="18" y1="11.8" x2="18" y2="30" stroke="rgba(8,12,22,0.9)" stroke-width="1.15"/>
      <line x1="25.25" y1="15.5" x2="25.25" y2="30" stroke="rgba(8,12,22,0.9)" stroke-width="1.15"/>
      <path d="M 28.8 3.2 C 29.2 5.4, 31.8 6.8, 31.8 9.6 C 31.8 11.9, 30.1 13.4, 28.1 13.4 C 26.0 13.4, 24.5 11.8, 24.5 9.7 C 24.5 8.1, 25.4 6.9, 26.2 6.0 C 26.1 7.1, 26.7 7.8, 27.3 7.9 C 26.8 6.2, 27.7 4.4, 28.8 3.2 Z" fill="${isLit ? '#ffffff' : 'none'}" stroke="${isLit ? '#f0d9ff' : dimStroke}" stroke-width="1.2" stroke-linejoin="round"/>
    </svg>`;
  }

  if (kind === 'cargo') {
    const isLit = !!levelOrAlert;
    const stroke = isLit ? '#f0d8ff' : dimStroke;
    const bg = isLit ? 'rgba(155, 77, 255, 0.36)' : dimFill;
    const glow = isLit ? 'filter: drop-shadow(0 0 4px rgba(176,102,255,0.8));' : 'opacity: 0.78;';
    return `<svg viewBox="0 0 36 36" width="26" height="26" style="flex-shrink:0; ${glow}" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${isLit ? `<rect x="2" y="2" width="32" height="32" rx="1.5" fill="${bg}" stroke="#c084fc" stroke-width="1.4"/>` : ''}
      <path d="M 10.5 8.2 L 14.5 5.2 L 21.5 5.2 L 25.5 8.2 L 25.5 27.8 L 21.5 30.8 L 14.5 30.8 L 10.5 27.8 Z" fill="${isLit ? 'rgba(56, 24, 96, 0.72)' : dimFill}" stroke="${stroke}" stroke-width="2.0" stroke-linejoin="round"/>
      <ellipse cx="18" cy="8.4" rx="5.2" ry="1.9" fill="none" stroke="${stroke}" stroke-width="1.4"/>
      <path d="M 18 13.0 L 18 22.0" stroke="${isLit ? '#ffffff' : stroke}" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="18" cy="26.1" r="1.55" fill="${isLit ? '#ffffff' : stroke}"/>
    </svg>`;
  }

  const isLit = !!levelOrAlert;
  const stroke = isLit ? '#ffd166' : dimStroke;
  const bg = isLit ? 'rgba(255, 166, 0, 0.24)' : dimFill;
  const glow = isLit ? 'filter: drop-shadow(0 0 4px rgba(255,180,40,0.75));' : 'opacity: 0.78;';
  return `<svg viewBox="0 0 36 36" width="26" height="26" style="flex-shrink:0; ${glow}" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M 13.2 10.2 L 13.2 6.8 C 13.2 5.9 13.9 5.2 14.8 5.2 L 21.2 5.2 C 22.1 5.2 22.8 5.9 22.8 6.8 L 22.8 10.2" stroke="${stroke}" stroke-width="2.0"/>
    <rect x="4.5" y="10.2" width="27" height="20.4" rx="1.6" fill="${bg}" stroke="${stroke}" stroke-width="2.0"/>
    <line x1="10.8" y1="10.4" x2="10.8" y2="30.4" stroke="${stroke}" stroke-width="1.75"/>
    <line x1="25.2" y1="10.4" x2="25.2" y2="30.4" stroke="${stroke}" stroke-width="1.75"/>
    <path d="M 18 14.2 L 18 22.4" stroke="${isLit ? '#ffffff' : stroke}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="18" cy="26.4" r="1.55" fill="${isLit ? '#ffffff' : stroke}"/>
  </svg>`;
}

try { localStorage.removeItem('ed_ship_notoriety_pips_v1'); } catch (e) {}

const ED_NOTORIETY_RESET_KEY = 'ed_notoriety_reset_offsets_v1';

function calcEstimatedNotorietyPipsFromCr(crimeValue) {
  const v = Math.max(0, Number(crimeValue || 0));
  if (v >= 900000) return 4;
  if (v >= 600000) return 3;
  if (v >= 400000) return 2;
  if (v > 0) return 1;
  return 0;
}
window.calcEstimatedNotorietyPipsFromCr = calcEstimatedNotorietyPipsFromCr;

function loadNotorietyResetOffsets() {
  try {
    const raw = localStorage.getItem(ED_NOTORIETY_RESET_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveNotorietyResetOffsets(map) {
  try { localStorage.setItem(ED_NOTORIETY_RESET_KEY, JSON.stringify(map || {})); } catch (e) {}
}

function getShipNotorietyResetOffset(shipId, currentCrimeValue) {
  const key = (shipId !== undefined && shipId !== null && shipId !== '') ? String(shipId) : 'active';
  const cur = Math.max(0, Number(currentCrimeValue || 0));
  const offsets = loadNotorietyResetOffsets();
  const saved = Math.max(0, Number(offsets[key] || 0));
  if (saved > 0 && cur < saved) {
    delete offsets[key];
    saveNotorietyResetOffsets(offsets);
    return 0;
  }
  return saved;
}
window.getShipNotorietyResetOffset = getShipNotorietyResetOffset;

function resetEstimatedShipNotoriety(ev, explicitShipId = null) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  const sl = latestTelemetryPayload?.shipLaw || {};
  const shipId = explicitShipId ?? sl.shipId ?? cachedJournalState?.shipId ?? 'active';
  const rawCr = Math.max(0, Number(sl.notorietyCrimeValue || 0));
  const key = String(shipId);
  const offsets = loadNotorietyResetOffsets();
  offsets[key] = rawCr;
  saveNotorietyResetOffsets(offsets);
  if (typeof renderLawPanel === 'function') {
    renderLawPanel(latestTelemetryPayload?.shipLaw, latestTelemetryPayload?.status);
  }
  if (window.currentActiveView === 'fleet' && window.fleetSelectedShipId !== null && typeof renderFleetShipDetail === 'function' && document.getElementById('fleetDetailRoot')) {
    renderFleetShipDetail(window.fleetSelectedShipId);
  } else if (typeof renderFleetCardsIntoDom === 'function' && document.getElementById('fleetCardsContainer')) {
    renderFleetCardsIntoDom();
  }
}
window.resetEstimatedShipNotoriety = resetEstimatedShipNotoriety;

function getEffectiveShipNotorietyPips(sl, statusData) {
  const st = statusData || {};
  const liveDirect = st.ShipNotoriety ?? st.Notoriety ?? sl.shipNotoriety;
  if (liveDirect !== undefined && liveDirect !== null && Number(liveDirect) > 0) {
    const n = Number(liveDirect);
    const pips = n <= 4 ? Math.round(n) : (n >= 9 ? 4 : (n >= 6 ? 3 : (n >= 3 ? 2 : 1)));
    return { pips: Math.max(0, Math.min(4, pips)), source: 'live', crimeValue: 0, shipId: sl.shipId ?? null };
  }
  const shipId = sl.shipId ?? cachedJournalState?.shipId ?? 'active';
  const rawCr = Math.max(0, Number(sl.notorietyCrimeValue || 0));
  const offset = getShipNotorietyResetOffset(shipId, rawCr);
  const effCr = Math.max(0, rawCr - offset);
  const estPips = calcEstimatedNotorietyPipsFromCr(effCr);
  return {
    pips: estPips,
    source: estPips > 0 ? 'estimated' : 'clean',
    crimeValue: effCr,
    rawCrimeValue: rawCr,
    shipId
  };
}
window.getEffectiveShipNotorietyPips = getEffectiveShipNotorietyPips;

function buildShipLawHtml(shipLaw, statusData) {
  const sl = normalizeShipLaw(shipLaw, statusData);
  const facTier = resolveJurisdictionCrimeTier(sl, statusData, 'faction');
  const pwrTier = resolveJurisdictionCrimeTier(sl, statusData, 'power');
  const pfbTier = resolveJurisdictionCrimeTier(sl, statusData, 'pfb');
  const notorInfo = getEffectiveShipNotorietyPips(sl, statusData);
  const notorPips = notorInfo.pips;

  const mkTile = (kind, val, label, statusText, accentBorder, accentBg, valCol, title, highlightLabel = false, actionHtml = '') => `
    <div class="law-hud-tile" style="position:relative; display:flex; align-items:center; gap:6px; padding:4px 6px; background:${accentBg}; border:1px solid ${accentBorder}; min-width:0;" title="${telEsc(title)}">
      ${buildLawSvgIcon(kind, val)}
      <div style="min-width:0; flex:1; line-height:1.18;">
        <div style="font-size:9.2px; font-weight:bold; color:${(val || highlightLabel) ? '#eef4fc' : '#8fa3bc'}; letter-spacing:0.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${telEsc(label)}</div>
        <div style="font-size:8.8px; font-weight:bold; color:${valCol}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${telEsc(statusText)}</div>
      </div>
      ${actionHtml}
    </div>
  `;

  const tierStyle = (t) => {
    if (t >= 4) return { b: 'rgba(255,46,46,0.72)', bg: 'rgba(255,46,46,0.13)', c: '#ff5252' };
    if (t >= 1) return { b: 'rgba(255,148,34,0.68)', bg: 'rgba(255,148,34,0.11)', c: '#ffaa3b' };
    return { b: 'rgba(108,128,154,0.24)', bg: 'rgba(6,12,22,0.52)', c: '#5d718b' };
  };

  const formatJurStatus = (tier, confBnt, unconfBnt, fine, wantedFallback) => {
    if (confBnt > 0) return `TIER ${tier} · ${fmtLawCrCompact(confBnt)}`;
    if (wantedFallback) return 'WANTED';
    if (unconfBnt > 0) return `UNCONF · ${fmtLawCrCompact(unconfBnt)}`;
    if (fine > 0) return `FINE · ${fmtLawCrCompact(fine)}`;
    return ED_CRIME_TIER_LABELS[tier];
  };

  const sFac = tierStyle(facTier);
  const isPowerHostileOnly = pwrTier === 0 && !!sl.powerHostile;
  const sPwr = isPowerHostileOnly
    ? { b: 'rgba(255,46,46,0.68)', bg: 'rgba(255,46,46,0.12)', c: '#ff5252' }
    : tierStyle(pwrTier);
  const sPfb = tierStyle(pfbTier);

  const isNotorEst = notorInfo.source === 'estimated' && notorPips > 0;
  const sNot = notorPips > 0
    ? { b: 'rgba(192,132,252,0.75)', bg: 'rgba(155,77,255,0.14)', c: '#e4c2ff' }
    : { b: 'rgba(108,128,154,0.24)', bg: 'rgba(6,12,22,0.52)', c: '#5d718b' };

  const sCrg = sl.illegalCargo
    ? { b: 'rgba(192,132,252,0.82)', bg: 'rgba(155,77,255,0.18)', c: '#e4c2ff' }
    : { b: 'rgba(108,128,154,0.24)', bg: 'rgba(6,12,22,0.52)', c: '#5d718b' };
  const sPax = sl.wantedPassenger
    ? { b: 'rgba(255,196,40,0.75)', bg: 'rgba(255,166,0,0.14)', c: '#ffd166' }
    : { b: 'rgba(108,128,154,0.24)', bg: 'rgba(6,12,22,0.52)', c: '#5d718b' };

  const facStatusTxt = formatJurStatus(facTier, sl.localAuthorityBounty, sl.localAuthorityUnconfirmedBounty, sl.localAuthorityFine, sl.localAuthorityWanted);
  const facNameTag = sl.localAuthorityName ? ` [${sl.localAuthorityName}]` : '';
  const localAuthTitle = `Local Authority${facNameTag} — ${ED_CRIME_TIER_LABELS[facTier]}${sl.localAuthorityBounty > 0 ? ` | Confirmed Bounty: ${sl.localAuthorityBounty.toLocaleString()} CR` : ''}${sl.localAuthorityUnconfirmedBounty > 0 ? ` | Unconfirmed: ${sl.localAuthorityUnconfirmedBounty.toLocaleString()} CR` : ''}${sl.localAuthorityFine > 0 ? ` | Fines: ${sl.localAuthorityFine.toLocaleString()} CR` : ''}`;

  const pwrStatusTxt = isPowerHostileOnly
    ? 'HOSTILE ZONE'
    : formatJurStatus(pwrTier, sl.localPowerBounty, sl.localPowerUnconfirmedBounty, sl.localPowerFine, sl.localPowerWanted);
  const pwrNameTag = sl.localPowerName ? ` [${sl.localPowerName}]` : '';
  const localPwrTitle = isPowerHostileOnly
    ? 'Rival Powerplay Territory (Hostile — 0 Power Crime Tier)'
    : `Power Crime${pwrNameTag} — ${ED_CRIME_TIER_LABELS[pwrTier]}${sl.localPowerBounty > 0 ? ` | Confirmed Bounty: ${sl.localPowerBounty.toLocaleString()} CR` : ''}${sl.localPowerUnconfirmedBounty > 0 ? ` | Unconfirmed: ${sl.localPowerUnconfirmedBounty.toLocaleString()} CR` : ''}`;

  const pfbStatusTxt = formatJurStatus(pfbTier, sl.pilotsFedBounty, sl.pilotsFedUnconfirmedBounty, sl.pilotsFedFine, sl.pilotsFedWanted);
  const pfbTitle = `Pilots' Federation — ${ED_CRIME_TIER_LABELS[pfbTier]}${sl.pilotsFedBounty > 0 ? ` | Confirmed Bounty: ${sl.pilotsFedBounty.toLocaleString()} CR` : ''}`;

  const notorLabel = notorInfo.source === 'live'
    ? `LEVEL ${notorPips}/4`
    : (isNotorEst ? `EST · ${notorPips}/4` : 'CLEAN');
  const notorTitle = notorInfo.source === 'live'
    ? `Ship Notoriety (${notorPips}/4 pips — Live Telemetry)`
    : (isNotorEst
        ? `Estimated Ship Notoriety (${notorPips}/4 pips · ${Number(notorInfo.crimeValue || 0).toLocaleString()} CR confirmed crimes on this vessel). Auto-resets on Record Cleaner global payoff, or click ↺ after using Clean Ship only.`
        : 'Ship Notoriety (0/4) — Tracks confirmed crimes on this vessel automatically and resets on Record Cleaner global payoff.');
  const notorResetBtn = isNotorEst
    ? `<button type="button" onclick="resetEstimatedShipNotoriety(event)" title="Reset estimated Ship Notoriety to 0 (after using Clean Ship only at a Record Cleaner)" style="flex-shrink:0; background:rgba(8,14,24,0.85); border:1px solid rgba(192,132,252,0.45); color:#d8b4fe; font-family:monospace; font-size:10px; line-height:1; padding:2px 4px; cursor:pointer;">↺</button>`
    : '';

  return `
    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:5px; font-family:monospace;">
      ${mkTile('faction', facTier, 'LOCAL AUTHORITY', facStatusTxt, sFac.b, sFac.bg, sFac.c, localAuthTitle)}
      ${mkTile('power', pwrTier, 'POWER CRIME', pwrStatusTxt, sPwr.b, sPwr.bg, sPwr.c, localPwrTitle, isPowerHostileOnly)}
      ${mkTile('pfb', pfbTier, "PILOTS' FED", pfbStatusTxt, sPfb.b, sPfb.bg, sPfb.c, pfbTitle)}
      ${mkTile('notoriety', notorPips, 'SHIP NOTORIETY', notorLabel, sNot.b, sNot.bg, sNot.c, notorTitle, isNotorEst, notorResetBtn)}
      ${mkTile('cargo', !!sl.illegalCargo, 'ILLEGAL CARGO', sl.illegalCargo ? 'ILLICIT ONBOARD' : 'CLEAN', sCrg.b, sCrg.bg, sCrg.c, 'Illegal Cargo — Carrying illicit or stolen goods in cargo hold')}
      ${mkTile('pax', !!sl.wantedPassenger, 'ILLEGAL PAX', sl.wantedPassenger ? 'WANTED PAX' : 'CLEAN', sPax.b, sPax.bg, sPax.c, 'Illegal Passenger — Carrying a wanted or secretive passenger')}
    </div>
  `;
}

window._lawBountiesExpanded = (function() {
  try { return localStorage.getItem('ed_law_bounties_expanded') === '1'; } catch (e) { return false; }
})();

function toggleLawActiveBounties() {
  window._lawBountiesExpanded = !window._lawBountiesExpanded;
  try { localStorage.setItem('ed_law_bounties_expanded', window._lawBountiesExpanded ? '1' : '0'); } catch (e) {}
  if (typeof renderLawPanel === 'function') {
    renderLawPanel(latestTelemetryPayload?.shipLaw, latestTelemetryPayload?.status);
  }
}
window.toggleLawActiveBounties = toggleLawActiveBounties;

function renderLawPanel(shipLaw, statusData) {
  const law = cachedJournalState.law || {};
  const sl = normalizeShipLaw(shipLaw, statusData);
  const legal = String(statusData?.LegalState || 'Clean');

  const badgeEl = document.getElementById('lawPanelLegalBadge');
  if (badgeEl) {
    let label = 'CLEAN';
    let cls = 'ok';
    let title = `Jurisdiction legal state: ${legal}`;

    if (legal === 'Wanted' || legal === 'Warrant' || sl.localAuthorityWanted || sl.localPowerWanted || sl.pilotsFedWanted) {
      label = legal === 'Warrant' ? 'WARRANT' : 'WANTED';
      cls = 'danger';
      title = 'Active ship is Wanted in current jurisdiction';
    } else if (sl.illegalCargo || legal === 'IllegalCargo') {
      label = 'ILLEGAL CARGO';
      cls = 'danger';
    } else if (sl.wantedPassenger || legal === 'PassengerWanted') {
      label = 'WANTED PAX';
      cls = 'warn';
    } else if (sl.powerHostile || legal === 'Hostile') {
      label = 'POWER HOSTILE';
      cls = 'danger';
      title = 'Hostile Powerplay territory (not Wanted)';
    } else if (sl.shipHot) {
      label = 'HOT SHIP';
      cls = 'warn';
      title = 'Active ship has unpaid bounties in another jurisdiction (Hot Ship)';
    } else if (legal === 'Lawless') {
      label = 'LAWLESS';
      cls = 'warn';
    } else if (legal === 'Allied' || legal === 'Friendly') {
      label = legal.toUpperCase();
      cls = 'ok';
    }

    badgeEl.className = `ed-badge ${cls}`;
    badgeEl.innerText = label;
    badgeEl.title = title;
  }

  const mcEl = document.getElementById('mercCoinsBadge');
  if (mcEl) {
    mcEl.innerText = `MC: ${Number(law.mercCoins || 0).toLocaleString()}`;
  }

  const indEl = document.getElementById('lawShipIndicators');
  if (indEl) {
    setHtmlPreserveScroll(indEl, buildShipLawHtml(shipLaw, statusData));
  }

  const activeBox = document.getElementById('lawActiveBountiesBox');
  if (activeBox) {
    const list = Array.isArray(sl.activeBounties) ? sl.activeBounties : [];
    if (list.length === 0) {
      activeBox.style.display = 'none';
    } else {
      activeBox.style.display = 'block';
      const totConf = Number(sl.totalActiveBounty || 0);
      const totUnc = Number(sl.totalUnconfirmedBounty || 0);
      const totFine = Number(sl.totalActiveFines || 0);
      const isExpanded = !!window._lawBountiesExpanded;

      const hdrRightParts = [];
      if (totConf > 0) hdrRightParts.push(`<span style="color:var(--ed-orange);">${totConf.toLocaleString()} CR</span>`);
      if (totUnc > 0) hdrRightParts.push(`<span style="color:#9bb0c9; font-size:9.5px;">+${fmtLawCrCompact(totUnc)} UCB</span>`);
      if (totFine > 0 && totConf === 0 && totUnc === 0) hdrRightParts.push(`<span style="color:#ffd166;">FINE ${totFine.toLocaleString()} CR</span>`);

      const rowsHtml = isExpanded ? list.map(item => {
        const tagLbl = item.type === 'power' ? 'PWR' : (item.type === 'pfb' ? 'PFB' : 'FAC');
        const tagCol = item.type === 'pfb' ? '#ff6b6b' : (item.type === 'power' ? 'var(--ed-orange)' : 'var(--ed-highlight)');
        const herePill = item.inCurrentSystem
          ? `<span style="font-size:8px; padding:0 3px; border:1px solid rgba(255,148,34,0.55); color:var(--ed-orange); flex-shrink:0;">HERE</span>`
          : '';
        const fineSum = Number(item.confirmedFine || 0) + Number(item.unconfirmedFine || 0);
        const valParts = [];
        if (item.confirmedBounty > 0) {
          valParts.push(`<span style="color:#eef4fc; font-weight:bold;">${item.confirmedBounty.toLocaleString()} CR</span>`);
        }
        if (item.unconfirmedBounty > 0) {
          valParts.push(`<span style="color:#ffaa3b; font-size:9.5px;" title="Unconfirmed Bounty — becomes Wanted if scanned by authorities">+${fmtLawCrCompact(item.unconfirmedBounty)} UCB</span>`);
        }
        if (fineSum > 0) {
          valParts.push(`<span style="color:#ffd166; font-size:9.5px;">FINE ${fmtLawCrCompact(fineSum)}</span>`);
        }
        return `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 0; border-top:1px dashed rgba(255,255,255,0.08); font-size:10.5px;">
            <div style="display:flex; align-items:center; gap:5px; min-width:0; flex:1;">
              <span style="font-size:8.5px; font-weight:bold; padding:0 4px; border:1px solid ${tagCol}; color:${tagCol}; flex-shrink:0;">${tagLbl}</span>
              ${item.type === 'power' && typeof window.edPowerplayIcon === 'function' ? window.edPowerplayIcon(item.name, 13) : ''}
              <span style="color:${item.inCurrentSystem ? '#fff' : '#b7c4d4'}; font-weight:${item.inCurrentSystem ? 'bold' : 'normal'}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${telEsc(item.name)}">${telEsc(item.name)}</span>
              ${herePill}
            </div>
            <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">${valParts.join(' ')}</div>
          </div>
        `;
      }).join('') : '';

      const bntHtml = `
        <div style="background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); padding:6px 9px; font-family:monospace;">
          <div onclick="toggleLawActiveBounties()" style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:10px; font-weight:bold; letter-spacing:0.6px; cursor:pointer; user-select:none;" title="${isExpanded ? 'Click to collapse active bounties' : 'Click to expand active bounties breakdown'}">
            <span style="color:#b7c4d4; display:flex; align-items:center; gap:5px;">
              <span style="color:var(--ed-highlight); font-size:9px;">${isExpanded ? '▼' : '▶'}</span>
              <span>ACTIVE BOUNTIES (${list.length})</span>
            </span>
            <span style="display:flex; gap:6px; align-items:center;">${hdrRightParts.join(' ')}</span>
          </div>
          ${isExpanded ? `<div style="margin-top:5px;">${rowsHtml}</div>` : ''}
        </div>
      `;
      setHtmlPreserveScroll(activeBox, bntHtml);
    }
  }

  const bondsEl = document.getElementById('lawSessionBonds');
  const bntEl = document.getElementById('lawSessionBounties');
  const crimeEl = document.getElementById('lawLastCrime');
  if (bondsEl) bondsEl.innerText = `${Number(law.sessionBonds || 0).toLocaleString()} CR`;
  if (bntEl) bntEl.innerText = `${Number(law.sessionBounties || 0).toLocaleString()} CR`;
  if (crimeEl) {
    let crimeHtml;
    if (law.lastCrime) {
      const c = law.lastCrime;
      const uncTag = c.confirmed === false ? ' [UNCONF]' : '';
      const penalty = c.bounty > 0
        ? `BOUNTY ${Number(c.bounty).toLocaleString()} CR${uncTag}`
        : (c.fine > 0 ? `FINE ${Number(c.fine).toLocaleString()} CR${uncTag}` : 'LOGGED');
      crimeHtml = `<span style="color:var(--ed-red); font-weight:bold;">LAST CRIME:</span> ${telEsc(c.type || 'Crime')} (${telEsc(c.faction || 'Local')}) — <span style="color:var(--ed-warning);">${penalty}</span>`;
    } else {
      crimeHtml = `<span style="color:var(--ed-green);">●</span> Clean jurisdiction record this session.`;
    }
    setHtmlPreserveScroll(crimeEl, crimeHtml);
  }
}
window.renderLawPanel = renderLawPanel;

// --- TARGET & SLF RENDER (CC-36: FIXED DOM + SMOOTH CSS TRANSITIONS) ---
function ensureSmoothTelemetryStyles() {
  if (document.getElementById('edSmoothTelemetryStyles')) return;
  const st = document.createElement('style');
  st.id = 'edSmoothTelemetryStyles';
  st.textContent = `
    .ed-bar-fill {
      transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.22s linear;
    }
    #fuelBar {
      transition: width 0.26s linear, background-color 0.25s linear !important;
    }
    #fuelRefuelClip {
      transition: width 0.26s linear !important;
    }
  `;
  document.head.appendChild(st);
}

function setSmoothBar(el, pct, bgColor, snapInstant = false) {
  if (!el) return;
  const widthStr = `${pct}%`;
  if (snapInstant) {
    el.style.transition = 'none';
    el.style.width = widthStr;
    if (bgColor) el.style.background = bgColor;
    void el.offsetWidth;
    el.style.transition = '';
    return;
  }
  if (el.style.width !== widthStr) el.style.width = widthStr;
  if (bgColor && el.style.background !== bgColor) el.style.background = bgColor;
}

function renderTargetAndLawPanel() {
  ensureSmoothTelemetryStyles();
  const tBox = document.getElementById('liveTargetBox');
  const t = cachedJournalState.target || {};
  const f = cachedJournalState.fighter || { status: "DOCKED", type: "", hull: 100 };

  if (tBox) {
    if (!t.locked) {
      delete tBox.dataset.targetMode;
      delete tBox.dataset.targetIdKey;
      setHtmlPreserveScroll(tBox, `<div style="color:#7789a0; text-align:center; padding:14px 0; font-style:italic;">NO TARGET LOCKED</div>`);
    } else {
      const isOwnAsset = !!t.isOwnAsset;
      const legalLow = String(t.legalStatus || '').trim().toLowerCase();
      const isLocallyWanted = !isOwnAsset && (
        t.isLocallyWanted !== undefined
          ? !!t.isLocallyWanted
          : (legalLow === 'wanted' || legalLow === 'wantedenemy' || legalLow === 'warrant')
      );

      let legalClass = 'info';
      let legalLabel = t.legalStatus || 'Scanning';
      if (isOwnAsset) {
        legalClass = 'ok';
        legalLabel = t.ownAssetRole || 'OWN SLF';
      } else if (isLocallyWanted) {
        legalClass = 'danger';
      } else if (legalLow === 'hostile' || legalLow === 'enemy' || legalLow === 'lawless' || legalLow === 'hunter') {
        legalClass = 'warn';
      } else if (legalLow === 'clean' || legalLow === 'ally') {
        legalClass = 'ok';
      }

      const hasShield = t.shield !== null && t.shield !== undefined;
      const hasHull = t.hull !== null && t.hull !== undefined;
      const shieldPct = hasShield ? Math.max(0, Math.min(100, Math.round(Number(t.shield)))) : 0;
      const hullPct = hasHull ? Math.max(0, Math.min(100, Math.round(Number(t.hull)))) : 0;
      const shieldText = hasShield ? `${shieldPct}%` : '---';
      const hullText = hasHull ? `${hullPct}%` : '---';

      const stdBounty = Number(t.bounty || 0);
      const localBounty = Number(t.localBounty || 0);
      const globalBounty = Number(t.globalBounty || 0);
      const unconfBounty = Number(t.unconfirmedBounty || 0);
      const totalFine = Number(t.globalFine || 0) + Number(t.localFine || 0);
      const scanStage = t.scanStage !== undefined ? `SCAN ${t.scanStage}/3` : 'LOCKED';

      const curTargetKey = Number(t.uid || 0) > 0
        ? `uid:${t.uid}`
        : `${t.ship || ''}|${t.pilotName || ''}|${t.faction || ''}`;
      const needMount = tBox.dataset.targetMode !== 'locked' || !document.getElementById('tgtShieldBar');
      const targetSwitched = !needMount && tBox.dataset.targetIdKey && tBox.dataset.targetIdKey !== curTargetKey;

      if (needMount) {
        tBox.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:6px; gap:8px;">
            <div style="min-width:0;">
              <div id="tgtShipName" style="color:var(--ed-orange); font-weight:bold; font-size:14px;">UNKNOWN</div>
              <div style="color:#ddd; font-size:12px;"><span id="tgtPilotName">Unknown Pilot</span> <span id="tgtPilotRank" style="color:var(--ed-highlight);">[---]</span></div>
              <div id="tgtFactionRow" style="color:#9bb0c9; font-size:11px; display:flex; align-items:center; flex-wrap:wrap; gap:4px;"></div>
            </div>
            <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px; flex-shrink:0;">
              <div style="display:flex; align-items:center; gap:5px;">
                <span id="tgtLegalBadge" class="ed-badge info">Scanning</span>
                <button type="button" class="btn btn-outline btn-small" style="padding:1px 5px; font-size:10px; line-height:1.1;" onclick="clearStaleTargetDisplay()" title="Clear target display">✕</button>
              </div>
              <span id="tgtScanStage" style="font-size:10px; color:#8fa3bc;">LOCKED</span>
            </div>
          </div>

          <div style="margin-top:6px;">
            <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:2px;">
              <span style="color:var(--ed-highlight);">SHIELD</span>
              <span id="tgtShieldText" style="color:#fff;">---</span>
            </div>
            <div class="ed-bar-track" style="margin-bottom:5px;"><div id="tgtShieldBar" class="ed-bar-fill" style="width:0%; background:var(--ed-highlight);"></div></div>
            <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:2px;">
              <span style="color:var(--ed-orange);">HULL</span>
              <span id="tgtHullText" style="color:#fff;">---</span>
            </div>
            <div class="ed-bar-track"><div id="tgtHullBar" class="ed-bar-fill" style="width:0%; background:var(--ed-orange);"></div></div>
          </div>

          <div id="tgtSubWrap" style="display:none; margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border);">
            <div style="display:flex; justify-content:space-between; font-size:11.5px; margin-bottom:2px;">
              <span id="tgtSubName" style="color:var(--ed-orange);">SUBSYSTEM</span>
              <span id="tgtSubText" style="color:#fff; font-weight:bold;">0%</span>
            </div>
            <div class="ed-bar-track"><div id="tgtSubBar" class="ed-bar-fill" style="width:0%; background:var(--ed-warning);"></div></div>
          </div>

          <div id="tgtBountyWrap" style="display:none; margin-top:6px; gap:8px; flex-wrap:wrap; font-size:11px;"></div>
        `;
        tBox.dataset.targetMode = 'locked';
        tBox.dataset.lastRenderHtml = '';
      }
      tBox.dataset.targetIdKey = curTargetKey;

      const snapBars = needMount || targetSwitched;
      const shipEl = document.getElementById('tgtShipName');
      if (shipEl) {
        const sTxt = String(t.ship || 'UNKNOWN').toUpperCase();
        if (shipEl.textContent !== sTxt) shipEl.textContent = sTxt;
        shipEl.style.color = isOwnAsset ? 'var(--ed-green)' : 'var(--ed-orange)';
      }
      const pilotEl = document.getElementById('tgtPilotName');
      if (pilotEl) {
        const pTxt = t.pilotName || 'Unknown Pilot';
        if (pilotEl.textContent !== pTxt) pilotEl.textContent = pTxt;
      }
      const rankEl = document.getElementById('tgtPilotRank');
      if (rankEl) {
        const rTxt = `[${t.pilotRank || '---'}]`;
        if (rankEl.textContent !== rTxt) rankEl.textContent = rTxt;
      }
      const facEl = document.getElementById('tgtFactionRow');
      if (facEl) {
        const powerHtml = t.power ? (() => {
          const pm = typeof window.edPowerplayMeta === 'function' ? window.edPowerplayMeta(t.power) : null;
          const pi = typeof window.edPowerplayIcon === 'function' ? window.edPowerplayIcon(t.power, 13) : '';
          return `<span>·</span><span style="display:inline-flex; align-items:center; gap:3px; color:${pm ? pm.color : 'var(--ed-orange)'}; font-weight:bold;">${pi}<span>${telEsc(t.power)}</span></span>`;
        })() : '';
        const facHtml = `<span>${telEsc(isOwnAsset ? 'FRIENDLY DEPLOYED ASSET' : (t.faction || '---'))}</span>${powerHtml}`;
        setHtmlPreserveScroll(facEl, facHtml);
      }
      const legEl = document.getElementById('tgtLegalBadge');
      if (legEl) {
        const nextCls = `ed-badge ${legalClass}`;
        if (legEl.className !== nextCls) legEl.className = nextCls;
        if (legEl.textContent !== legalLabel) legEl.textContent = legalLabel;
      }
      const stgEl = document.getElementById('tgtScanStage');
      if (stgEl && stgEl.textContent !== scanStage) stgEl.textContent = scanStage;

      const shTxtEl = document.getElementById('tgtShieldText');
      if (shTxtEl && shTxtEl.textContent !== shieldText) shTxtEl.textContent = shieldText;
      setSmoothBar(document.getElementById('tgtShieldBar'), shieldPct, 'var(--ed-highlight)', snapBars);

      const hlTxtEl = document.getElementById('tgtHullText');
      if (hlTxtEl && hlTxtEl.textContent !== hullText) hlTxtEl.textContent = hullText;
      const hullCol = (hasHull && hullPct < 30) ? 'var(--ed-red)' : 'var(--ed-orange)';
      setSmoothBar(document.getElementById('tgtHullBar'), hullPct, hullCol, snapBars);

      const subWrap = document.getElementById('tgtSubWrap');
      if (subWrap) {
        if (t.subsystem) {
          const subKey = String(t.subsystem).toUpperCase();
          const subSwitched = subWrap.dataset.lastSub && subWrap.dataset.lastSub !== subKey;
          subWrap.dataset.lastSub = subKey;
          subWrap.style.display = 'block';
          const subPct = Math.max(0, Math.min(100, Math.round(t.subsystemHealth || 0)));
          const subNameEl = document.getElementById('tgtSubName');
          const subTxtEl = document.getElementById('tgtSubText');
          const subTitle = `SUBSYSTEM: ${subKey}`;
          if (subNameEl && subNameEl.textContent !== subTitle) subNameEl.textContent = subTitle;
          if (subTxtEl && subTxtEl.textContent !== `${subPct}%`) subTxtEl.textContent = `${subPct}%`;
          setSmoothBar(document.getElementById('tgtSubBar'), subPct, subPct < 30 ? 'var(--ed-red)' : 'var(--ed-warning)', snapBars || subSwitched);
        } else {
          subWrap.style.display = 'none';
          delete subWrap.dataset.lastSub;
        }
      }

      const bntWrap = document.getElementById('tgtBountyWrap');
      if (bntWrap) {
        if (!isOwnAsset && (stdBounty > 0 || localBounty > 0 || globalBounty > 0 || unconfBounty > 0 || totalFine > 0)) {
          const badges = [];
          if (stdBounty > 0) badges.push(`<span class="ed-badge ${isLocallyWanted ? 'danger' : 'info'}">BOUNTY: ${stdBounty.toLocaleString()} CR</span>`);
          if (localBounty > 0) badges.push(`<span class="ed-badge ${isLocallyWanted ? 'danger' : 'warn'}">LOCAL BOUNTY: ${localBounty.toLocaleString()} CR</span>`);
          if (globalBounty > 0) {
            const gLabel = isLocallyWanted ? 'GLOBAL BOUNTY' : 'OTHER SYS BOUNTY';
            badges.push(`<span class="ed-badge ${isLocallyWanted ? 'danger' : 'info'}">${gLabel}: ${globalBounty.toLocaleString()} CR</span>`);
          }
          if (unconfBounty > 0) badges.push(`<span class="ed-badge warn">UNCONF BOUNTY: ${unconfBounty.toLocaleString()} CR</span>`);
          if (totalFine > 0) badges.push(`<span class="ed-badge info">FINE: ${totalFine.toLocaleString()} CR</span>`);
          bntWrap.style.display = 'flex';
          setHtmlPreserveScroll(bntWrap, badges.join(''));
        } else {
          bntWrap.style.display = 'none';
        }
      }
    }
  }

  const fStatusEl = document.getElementById('fighterStatusText');
  const fHullRow = document.getElementById('fighterHullRow');
  if (fStatusEl) {
    fStatusEl.innerText = f.status || 'DOCKED';
    if (f.status === 'DEPLOYED') fStatusEl.style.color = 'var(--ed-green)';
    else if (String(f.status).includes('DESTROYED')) fStatusEl.style.color = 'var(--ed-red)';
    else fStatusEl.style.color = '#9bb0c9';
  }
  if (fHullRow) {
    if (f.status === 'DEPLOYED' || String(f.status).includes('DESTROYED')) {
      fHullRow.style.display = 'block';
      const fTypeEl = document.getElementById('fighterTypeText');
      const fPctEl = document.getElementById('fighterHullPct');
      const fBarEl = document.getElementById('fighterHullBar');
      const fHull = Math.max(0, Math.min(100, Math.round(f.hull || 0)));
      if (fTypeEl) fTypeEl.innerText = (f.type || 'FIGHTER').toUpperCase();
      if (fPctEl) {
        fPctEl.innerText = `${fHull}%`;
        fPctEl.style.color = fHull < 35 ? 'var(--ed-red)' : 'var(--ed-green)';
      }
      setSmoothBar(fBarEl, fHull, fHull < 35 ? 'var(--ed-red)' : 'var(--ed-green)', false);
    } else {
      fHullRow.style.display = 'none';
    }
  }

  renderLawPanel(latestTelemetryPayload?.shipLaw, latestTelemetryPayload?.status);
}

async function syncLiveShip() {
  if (!cockpitDirHandle) {
    if (typeof edAlert === "function") edAlert("Connect to Cockpit first.", "SYNC FAILED");
    return;
  }
  try {
    await fetch('/api/fleet/resync', { method: 'POST' });
    if (typeof edAlert === "function") edAlert("Fleet synced automatically from your Elite Dangerous journals.", "FLEET SYNCED");
    if (typeof showView === 'function') showView('fleet', document.getElementById('navFleet'));
  } catch (e) { console.error(e); }
}

async function pollCockpitData() {
  if (!cockpitDirHandle || isPollingTelemetry) return;
  isPollingTelemetry = true;
  let nextDelay = 1000;

  try {
    const res = await fetch('/api/telemetry');
    if (!res.ok) throw new Error('Server unreachable');
    const payload = await res.json();

    if (!cockpitDirHandle) return;

    latestTelemetryPayload = payload;
    setStatusDot(true);

    const statusData = payload.status;
    const navData = payload.navRoute;
    const j = payload.journal || {};

    const flagsNow = Number(statusData?.Flags || 0);
    const flags2Now = Number(statusData?.Flags2 || 0);
    const inSupercruiseNow = (flagsNow & 16) !== 0;

    if (_prevSupercruiseState !== null && inSupercruiseNow !== _prevSupercruiseState) {
      if (j.target && j.target.locked && j.target.timestamp) {
        _dismissedTargetTs = j.target.timestamp;
      }
    }
    _prevSupercruiseState = inSupercruiseNow;

    const cannotHoldTarget = ((flagsNow & (1 | 2 | 67108864 | 1073741824)) !== 0) || ((flags2Now & 1) !== 0);
    if (j.target && j.target.locked) {
      const isDismissed = !!(_dismissedTargetTs && j.target.timestamp && j.target.timestamp <= _dismissedTargetTs);
      if (cannotHoldTarget || isDismissed) {
        j.target = { locked: false };
      }
    }

    Object.assign(cachedJournalState, j);

    if (typeof window.handleLiveShipAutoFlightMode === 'function') {
      window.handleLiveShipAutoFlightMode(cachedJournalState);
    }

    if (typeof runCovasV3Engine === 'function') {
      runCovasV3Engine(payload);
    }
    if (typeof window.runSpanshRouteTelemetryWatcher === 'function') {
      window.runSpanshRouteTelemetryWatcher(payload);
    }

    if (payload.explorer && typeof updateExplorerLiveUI === 'function') {
      updateExplorerLiveUI(payload.explorer);
    }
    if (!window._edMiniWidgetsHooked && typeof updateDashboardMiniWidgets === 'function') {
      updateDashboardMiniWidgets(payload);
    }

    if (typeof updateCmdrProfileLiveUI === 'function' && document.getElementById('cmdrLayoutGrid')) {
      updateCmdrProfileLiveUI(payload);
    }

    const hasTarget = !!cachedJournalState.target?.locked;
    const onSurface = (flagsNow & 2097152) !== 0;
    const isScoopingNow = (flagsNow & 2048) !== 0 || !!(window._edFuelDeltaRefuelUntil && Date.now() < window._edFuelDeltaRefuelUntil);
    const hasActiveBio = Array.isArray(window.edExobioDistanceState) && window.edExobioDistanceState.length > 0;
    const isDocked = (flagsNow & 1) !== 0;

    if (onSurface || isScoopingNow || hasTarget || hasActiveBio) nextDelay = 250;
    else if (isDocked) nextDelay = 1000;
    else nextDelay = 350;

    let profileChanged = false;
    if (j.cmdrName && profile.cmdrName !== j.cmdrName) { profile.cmdrName = j.cmdrName; profileChanged = true; }
    const liveCredits = (statusData && statusData.Balance !== undefined) ? statusData.Balance : j.credits;
    if (liveCredits !== null && liveCredits !== undefined && Number(profile.credits) !== Number(liveCredits)) {
      profile.credits = liveCredits;
      profileChanged = true;
    }
    if (j.ppPower && profile.ppPower !== j.ppPower) { profile.ppPower = j.ppPower; profileChanged = true; }
    if (j.ppMerits !== null && j.ppMerits !== undefined && Number(profile.ppMerits) !== Number(j.ppMerits)) { profile.ppMerits = j.ppMerits; profileChanged = true; }
    if (j.ppRank !== null && j.ppRank !== undefined && Number(profile.ppRank) !== Number(j.ppRank)) { profile.ppRank = j.ppRank; profileChanged = true; }

    if (j.rankImp !== null && j.rankImp !== undefined && typeof impRanks !== 'undefined') {
      const impName = impRanks[j.rankImp] || profile.rankImp;
      if (profile.rankImp !== impName) { profile.rankImp = impName; profileChanged = true; }
    }
    if (j.rankFed !== null && j.rankFed !== undefined && typeof fedRanks !== 'undefined') {
      const fedName = fedRanks[j.rankFed] || profile.rankFed;
      if (profile.rankFed !== fedName) { profile.rankFed = fedName; profileChanged = true; }
    }

    if (profileChanged) {
      localStorage.setItem('ed_profile', JSON.stringify(profile));
      if (typeof updateHeader === 'function') updateHeader();
    }

    if (!document.getElementById('liveDashboardGrid')) return;

    renderLiveComms();
    renderLiveInventory();
    renderTargetAndLawPanel();

    const currentSys = cachedJournalState.currentSystem || 'UNKNOWN';
    const navSysEl = document.getElementById('navSystem');
    if (navSysEl) navSysEl.innerText = currentSys.toUpperCase();

    let starClass = cachedJournalState.starClass || '';
    if (!starClass && navData && Array.isArray(navData.Route)) {
      const matchHop = navData.Route.find(x => x.StarSystem && x.StarSystem.toLowerCase() === currentSys.toLowerCase());
      if (matchHop && matchHop.StarClass) starClass = matchHop.StarClass;
    }
    const starEl = document.getElementById('navStarClass');
    if (starEl) {
      let starHtml;
      if (starClass) {
        const tag = getStarFuelTag(starClass);
        starHtml = `<span style="color:#fff; font-weight:bold;">Class ${telEsc(starClass)}</span><span style="color:${tag.color}; font-weight:bold; margin-left:6px;">${tag.label}</span>`;
      } else {
        starHtml = `<span style="color:#8fa3bc;">Unknown (updates on jump)</span>`;
      }
      setHtmlPreserveScroll(starEl, starHtml);
    }

    const secEl = document.getElementById('navSecurity');
    if (secEl) {
      const sec = cachedJournalState.sysSec || '---';
      const isCriminal = /criminal|anarchy/i.test(sec);
      secEl.innerText = sec;
      secEl.style.color = isCriminal ? 'var(--ed-red)' : '#fff';
      secEl.style.fontWeight = isCriminal ? 'bold' : 'normal';
    }
    if (document.getElementById('navEconomy')) document.getElementById('navEconomy').innerText = cachedJournalState.sysEco || '---';
    if (document.getElementById('navFaction')) document.getElementById('navFaction').innerText = cachedJournalState.faction || '---';
    const navAlgEl = document.getElementById('navAllegiance');
    if (navAlgEl) {
      const algName = cachedJournalState.allegiance || '---';
      const spMeta = (typeof window.edSuperpowerMeta === 'function') ? window.edSuperpowerMeta(algName) : null;
      const spSvg = (typeof window.edSuperpowerIcon === 'function') ? window.edSuperpowerIcon(algName, 14) : '';
      const algHtml = spSvg
        ? `<span style="display:inline-flex; align-items:center; gap:5px; color:${spMeta ? spMeta.color : '#fff'}; font-weight:bold;">${spSvg}<span>${telEsc(algName)}</span></span>`
        : telEsc(algName);
      if (navAlgEl.dataset.lastHtml !== algHtml) {
        navAlgEl.innerHTML = algHtml;
        navAlgEl.dataset.lastHtml = algHtml;
      }
    }
    if (document.getElementById('navState')) document.getElementById('navState').innerText = cachedJournalState.state || 'None';

    const ppBox = document.getElementById('navPowerplayBox');
    if (ppBox) {
      let ppHtml = '';
      if (cachedJournalState.controllingPower || cachedJournalState.powerplayState) {
        const stateBadge = cachedJournalState.powerplayState || 'Active';
        const ctrl = cachedJournalState.controllingPower || 'Contested / Unoccupied';
        const reinf = Number(cachedJournalState.ppReinforcement || 0);
        const under = Number(cachedJournalState.ppUndermining || 0);
        const hasScores = (reinf > 0 || under > 0);
        const ppMeta = (typeof window.edPowerplayMeta === 'function') ? window.edPowerplayMeta(ctrl) : null;
        const logoSize = hasScores ? 58 : 40;
        const ppLogoSvg = (typeof window.edPowerplayIcon === 'function' && ppMeta)
          ? window.edPowerplayIcon(ctrl, logoSize)
          : '';
        const ppAccent = ppMeta ? ppMeta.color : 'var(--ed-orange)';
        const stLow = String(stateBadge).toLowerCase();
        const stMeta = (typeof window.edPowerplayStateMeta === 'function') ? window.edPowerplayStateMeta(stateBadge) : null;
        const stIco = (typeof window.edPowerplayStateIcon === 'function') ? window.edPowerplayStateIcon(stateBadge, 12) : '';
        const stCls = stMeta ? stMeta.badgeCls
          : (stLow.includes('stronghold') ? 'ok'
          : (stLow.includes('fortified') ? 'info'
          : (stLow.includes('contested') ? 'warn' : 'info')));
        const stStateClass = stMeta ? `pp-state-${stMeta.key}` : '';
        ppHtml = `
          <div style="background:rgba(0,0,0,0.45); border-left:3px solid ${ppAccent}; padding:6px 10px 6px 8px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
            <div style="flex:1; min-width:0; display:grid; grid-template-columns: 110px minmax(0, 1fr); row-gap:3px; column-gap:8px; align-items:center;">
              <span style="color:${ppAccent}; font-weight:bold;">Powerplay:</span>
              <span style="color:#fff; font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${telEsc(ctrl)}">${telEsc(ctrl)}</span>

              <span style="color:var(--ed-highlight); font-weight:bold;">Power State:</span>
              <span><span class="ed-badge ${stCls} ${stStateClass}" style="font-size:10px; display:inline-flex; align-items:center; gap:5px;">${stIco}<span>${telEsc(stateBadge)}</span></span></span>

              ${hasScores ? `
                <span style="color:var(--ed-highlight); font-weight:bold;">Reinforcement:</span>
                <span style="color:var(--ed-green); font-weight:bold;">+${reinf.toLocaleString()}</span>

                <span style="color:var(--ed-highlight); font-weight:bold;">Undermining:</span>
                <span style="color:var(--ed-red); font-weight:bold;">-${under.toLocaleString()}</span>
              ` : ''}
            </div>
            ${ppLogoSvg ? `
              <div style="flex-shrink:0; display:flex; align-items:center; justify-content:center; padding-left:4px; filter:drop-shadow(0 0 6px color-mix(in srgb, ${ppAccent} 45%, transparent));" title="${telEsc(ctrl)}">
                ${ppLogoSvg}
              </div>
            ` : ''}
          </div>
        `;
      }
      setHtmlPreserveScroll(ppBox, ppHtml);
    }

    renderActiveNavRoute(navData, currentSys);

    if (document.getElementById('statusVesselName')) {
      let vName = cachedJournalState.shipName ? cachedJournalState.shipName.toUpperCase() : "UNNAMED";
      let vId = cachedJournalState.shipIdent ? cachedJournalState.shipIdent.toUpperCase() : "ID";
      document.getElementById('statusVesselName').innerText = `[${vName}] - [${vId}]`;
      if (document.getElementById('statusVesselType')) {
        let rawType = cachedJournalState.shipModel || (cachedJournalState.latestLoadout && cachedJournalState.latestLoadout.Ship) || "TYPE UNKNOWN";
        document.getElementById('statusVesselType').innerText = rawType.replace(/_/g, ' ').toUpperCase();
      }
    }

    if (statusData) {
      let flags = statusData.Flags || 0;
      const hasLatLon = (flags & 2097152) !== 0;
      const inMainShip = (flags & 16777216) !== 0;
      const inSlv = !inMainShip && ((flags2Now & 4194304) !== 0);
      const inSrv = !inMainShip && ((flags & 67108864) !== 0) && !inSlv;

      const prevMot = window._edLiveSurfaceMotion || { hasLatLon: false, gndSpeed: 0, vertSpeed: 0, lastUpdateWallMs: 0 };
      let gndSpeed = 0;
      let vertSpeed = 0;
      const wallNowMs = Date.now();

      if (hasLatLon && statusData.Latitude !== undefined && statusData.Longitude !== undefined) {
        const nowMs = statusData.timestamp ? Date.parse(statusData.timestamp) : wallNowMs;
        const curLat = Number(statusData.Latitude);
        const curLon = Number(statusData.Longitude);
        const curAlt = Number(statusData.Altitude || 0);
        const radius = Number(statusData.PlanetRadius || 1000000);

        if (prevSurfaceSample) {
          const tsDt = (nowMs - prevSurfaceSample.time) / 1000;
          const wallDt = (wallNowMs - (prevSurfaceSample.wallTime || wallNowMs)) / 1000;
          const posChanged = (curAlt !== prevSurfaceSample.alt) || (curLat !== prevSurfaceSample.lat) || (curLon !== prevSurfaceSample.lon);
          const dt = tsDt > 0.15 ? tsDt : (posChanged && wallDt > 0.18 ? wallDt : 0);
          if (dt > 0.15 && dt < 6) {
            const dist = calcSurfaceDistanceMeters(prevSurfaceSample.lat, prevSurfaceSample.lon, curLat, curLon, radius);
            const rawSpd = dist / dt;
            const rawV = (curAlt - prevSurfaceSample.alt) / dt;
            const cleanSpd = (rawSpd < 50000) ? (rawSpd < 0.2 ? 0 : rawSpd) : prevMot.gndSpeed;
            const cleanV = (Math.abs(rawV) < 25000) ? (Math.abs(rawV) < 0.1 ? 0 : rawV) : prevMot.vertSpeed;

            gndSpeed = prevMot.hasLatLon ? (prevMot.gndSpeed * 0.15 + cleanSpd * 0.85) : cleanSpd;
            vertSpeed = prevMot.hasLatLon ? (prevMot.vertSpeed * 0.15 + cleanV * 0.85) : cleanV;
            if (cleanSpd === 0 && gndSpeed < 0.4) gndSpeed = 0;
            if (cleanV === 0 && Math.abs(vertSpeed) < 0.2) vertSpeed = 0;

            prevSurfaceSample = { lat: curLat, lon: curLon, alt: curAlt, time: nowMs, wallTime: wallNowMs };
            prevMot.lastUpdateWallMs = wallNowMs;
          } else if (dt <= 0.15) {
            const staleSec = (wallNowMs - (prevMot.lastUpdateWallMs || wallNowMs)) / 1000;
            if (staleSec < 2.0) {
              gndSpeed = prevMot.gndSpeed || 0;
              vertSpeed = prevMot.vertSpeed || 0;
            } else {
              gndSpeed = 0;
              vertSpeed = 0;
            }
          } else {
            prevSurfaceSample = { lat: curLat, lon: curLon, alt: curAlt, time: nowMs, wallTime: wallNowMs };
            prevMot.lastUpdateWallMs = wallNowMs;
          }
        } else {
          prevSurfaceSample = { lat: curLat, lon: curLon, alt: curAlt, time: nowMs, wallTime: wallNowMs };
          prevMot.lastUpdateWallMs = wallNowMs;
        }
      } else {
        prevSurfaceSample = null;
      }
      window._edLiveSurfaceMotion = { hasLatLon, gndSpeed, vertSpeed, lastUpdateWallMs: prevMot.lastUpdateWallMs || wallNowMs };
      if (typeof window.updateVariometerPanel === 'function') {
        window.updateVariometerPanel(payload, window._edLiveSurfaceMotion);
      }

      if (statusData.Pips && document.getElementById('pipContainer')) {
        const createPipCol = (halfPips, label) => {
          let html = `<div class="pip-col">`;
          let blocks = []; let left = halfPips;
          for (let i = 0; i < 4; i++) {
            if (left >= 2) { blocks.push('full'); left -= 2; }
            else if (left === 1) { blocks.push('half'); left -= 1; }
            else { blocks.push('empty'); }
          }
          blocks.reverse().forEach(b => {
            if (b === 'full') html += `<div class="pip-block pip-full"></div>`;
            else if (b === 'half') html += `<div class="pip-block pip-half"></div>`;
            else html += `<div class="pip-block"></div>`;
          });
          html += `<div class="pip-label">${label}</div></div>`;
          return html;
        };
        const pipHtml =
          createPipCol(statusData.Pips[0], "SYS") +
          createPipCol(statusData.Pips[1], "ENG") +
          createPipCol(statusData.Pips[2], "WEP");
        setHtmlPreserveScroll(document.getElementById('pipContainer'), pipHtml);
      }

      // BUG-042: Semantic cockpit status pip colors (ok=green, info=cyan, warn=amber, orange=orange, danger=red)
      const createInd = (isActive, label, tone = 'info') => {
        const mode = tone === true ? 'danger' : (tone === false ? 'info' : String(tone || 'info'));
        const toneMap = {
          ok:     { cls: 'ok active',     col: 'var(--ed-green)' },
          info:   { cls: 'active',        col: 'var(--ed-highlight)' },
          warn:   { cls: 'warn active',   col: 'var(--ed-warning)' },
          orange: { cls: 'orange active', col: '#ff8800' },
          danger: { cls: 'danger active', col: 'var(--ed-red)' }
        };
        const cfg = toneMap[mode] || toneMap.info;
        const colorClass = isActive ? cfg.cls : '';
        const textCol = isActive ? `color:${cfg.col}` : 'color:#6b7a8f';
        return `<div class="hud-indicator" style="${textCol}; margin-bottom:0;"><div class="hud-box ${colorClass}"></div> ${label}</div>`;
      };
      const groupDiv = (html, isLast = false) =>
        `<div style="display:flex; gap:10px; flex-wrap:wrap; ${isLast ? '' : 'border-bottom: 1px dashed #222; padding-bottom: 5px;'}">${html}</div>`;

      const hudLightsEl = document.getElementById('hudLights');
      if (hudLightsEl) {
        let group1 = createInd(flags & 1, "DOCKED", 'ok') + createInd(flags & 2, "LANDED", 'ok');
        let group3 = createInd(flags & 65536, "MASS LOCKED", 'orange') + createInd(flags & 4, "LANDING GEAR", 'warn') + createInd(flags & 512, "CARGO SCOOP", 'warn');
        setHtmlPreserveScroll(hudLightsEl, groupDiv(group1) + groupDiv(group3, true));
      }

      const telLightsEl = document.getElementById('telemetryLights');
      if (telLightsEl) {
        let group2 = createInd(flags & 8, "SHIELDS", 'info') + createInd(flags & 16, "SUPERCRUISE", 'info') + createInd(flags & 64, "HARDPOINTS", 'danger');
        setHtmlPreserveScroll(telLightsEl, group2);
      }

      if (document.getElementById('hudLegal')) {
        const hudLegalEl = document.getElementById('hudLegal');
        let legal = statusData.LegalState || "Clean";
        let legalColor = 'var(--ed-highlight)';
        if (legal === "Hostile" || legal === "Wanted" || legal === "Warrant" || legal === "IllegalCargo" || legal === "PassengerWanted") legalColor = 'var(--ed-red)';
        else if (legal === "Lawless") legalColor = 'var(--ed-warning)';
        else if (legal === "Allied" || legal === "Friendly") legalColor = 'var(--ed-green)';
        hudLegalEl.dataset.baseLegal = legal;
        hudLegalEl.innerText = legal;
        hudLegalEl.style.color = legalColor;
        if (typeof window.updateHudLegalStatus === 'function' && /^clean$/i.test(legal)) {
          window.updateHudLegalStatus(payload);
        }
      }

      if (statusData.Fuel && document.getElementById('fuelText')) {
        const fuelLabelEl = document.getElementById('fuelLabel');
        let current = Number(statusData.Fuel.FuelMain || 0);
        let maxTank;
        const fuelCtxKey = inSlv
          ? 'SLV'
          : (inSrv ? 'SRV' : `SHIP|${cachedJournalState.latestLoadout?.ShipID ?? cachedJournalState.currentShip ?? ''}`);
        if (window._edFuelPrevContextKey !== fuelCtxKey) {
          window._edFuelPrevContextKey = fuelCtxKey;
          window._edPrevMainFuel = undefined;
          window._edPrevMainFuelTs = 0;
          window._edFuelDeltaRefuelUntil = 0;
          window._edFuelScoopRate = 0;
        }
        if (inSrv || inSlv) {
          if (fuelLabelEl) fuelLabelEl.innerText = inSlv ? 'SLV FUEL' : 'SRV FUEL';
          current = Number(statusData.Fuel.FuelMain || 0) > 0
            ? Number(statusData.Fuel.FuelMain)
            : Number(statusData.Fuel.FuelReservoir || 0);
          maxTank = Math.max(0.5, current);
          const pct = Math.min((current / maxTank) * 100, 100);
          document.getElementById('fuelText').innerText = `${current.toFixed(2)} / ${maxTank.toFixed(2)} T`;
          const fuelBarEl = document.getElementById('fuelBar');
          if (fuelBarEl) {
            fuelBarEl.style.width = `${pct}%`;
            fuelBarEl.style.background = pct < 20 ? 'var(--ed-red)' : 'var(--ed-highlight)';
          }
          if (document.getElementById('fuelPct')) document.getElementById('fuelPct').innerText = `${pct.toFixed(1)}%`;
          const _tSrv = document.getElementById('fuelRefuelTrack');
          if (_tSrv) _tSrv.style.display = 'none';
          const _tagSrv = document.getElementById('fuelScoopTag');
          if (_tagSrv) _tagSrv.style.display = 'none';
        } else {
          if (fuelLabelEl) fuelLabelEl.innerText = 'MAIN FUEL';
          maxTank = (cachedJournalState.latestLoadout && cachedJournalState.latestLoadout.FuelCapacity && cachedJournalState.latestLoadout.FuelCapacity.Main)
            || [2, 4, 8, 16, 32, 64, 128, 256].find(v => v >= current) || current || 1;
          const pct = Math.min((current / maxTank) * 100, 100);
          const isScoopingEarly = (flagsNow & 2048) !== 0 || !!(window._edFuelDeltaRefuelUntil && Date.now() < window._edFuelDeltaRefuelUntil);
          document.getElementById('fuelText').innerText = isScoopingEarly
            ? `${current.toFixed(2)} / ${maxTank.toFixed(1)} T`
            : `${current.toFixed(1)} / ${maxTank.toFixed(1)} T`;
          const fuelBarEl = document.getElementById('fuelBar');
          if (fuelBarEl) {
            fuelBarEl.style.width = `${pct}%`;
            fuelBarEl.style.background = pct < 20 ? 'var(--ed-red)' : 'var(--ed-orange)';
          }
          if (document.getElementById('fuelPct')) document.getElementById('fuelPct').innerText = `${pct.toFixed(1)}%`;

          if (!document.getElementById('edFuelRefuelWaveStyle')) {
            const stEl = document.createElement('style');
            stEl.id = 'edFuelRefuelWaveStyle';
            stEl.textContent = `
              @keyframes edFuelScoopWave {
                0% { background-position: 200% 0; }
                100% { background-position: -200% 0; }
              }
              .ed-fuel-scoop-chevrons {
                background: linear-gradient(
                  90deg,
                  rgba(255, 113, 0, 0.25) 0%,
                  rgba(255, 113, 0, 0.45) 32%,
                  #00e5ff 50%,
                  rgba(255, 190, 64, 0.95) 60%,
                  rgba(255, 113, 0, 0.25) 85%
                );
                background-size: 220% 100%;
                -webkit-background-clip: text;
                background-clip: text;
                color: transparent;
                animation: edFuelScoopWave 1.15s linear infinite;
              }
            `;
            document.head.appendChild(stEl);
          }

          const nowMs = Date.now();
          const prevFuel = window._edPrevMainFuel;
          const prevTs = window._edPrevMainFuelTs || 0;
          if (prevFuel !== undefined && current > prevFuel + 0.005) {
            window._edFuelDeltaRefuelUntil = nowMs + 2500;
            const dtSec = (nowMs - prevTs) / 1000;
            if (dtSec > 0.15 && dtSec < 5) {
              const instRate = (current - prevFuel) / dtSec;
              if (instRate > 0.01 && instRate < 12) {
                window._edFuelScoopRate = window._edFuelScoopRate
                  ? (window._edFuelScoopRate * 0.65 + instRate * 0.35)
                  : instRate;
              }
            }
          } else if (prevFuel !== undefined && current <= prevFuel) {
            if (!window._edFuelDeltaRefuelUntil || nowMs >= window._edFuelDeltaRefuelUntil) {
              window._edFuelScoopRate = 0;
            }
          }
          window._edPrevMainFuel = current;
          window._edPrevMainFuelTs = nowMs;

          const isScoopingFlag = (flagsNow & 2048) !== 0;
          const isDeltaRefuel = !!(window._edFuelDeltaRefuelUntil && nowMs < window._edFuelDeltaRefuelUntil);
          const showRefuel = (isScoopingFlag || isDeltaRefuel) && pct < 99.85;

          let etaSuffix = '';
          if (showRefuel && window._edFuelScoopRate > 0.02) {
            const remT = Math.max(0, maxTank - current);
            const secLeft = Math.max(1, Math.round(remT / window._edFuelScoopRate));
            if (secLeft < 600) {
              etaSuffix = secLeft >= 60
                ? ` · FULL ~${Math.floor(secLeft / 60)}m ${String(secLeft % 60).padStart(2, '0')}s`
                : ` · FULL ~${secLeft}s`;
            }
          }

          const trackEl = document.getElementById('fuelRefuelTrack');
          const clipEl = document.getElementById('fuelRefuelClip');
          const tagEl = document.getElementById('fuelScoopTag');
          if (trackEl && clipEl) {
            trackEl.style.display = showRefuel ? 'block' : 'none';
            clipEl.style.width = `${pct.toFixed(1)}%`;
          }
          if (tagEl) {
            tagEl.style.display = showRefuel ? 'inline-block' : 'none';
            tagEl.innerText = `${isScoopingFlag ? 'FUEL SCOOPING' : 'REFUELING'}${etaSuffix}`;
          }
        }
      }
    }
  } catch (err) {
    setStatusDot(false);
    nextDelay = 2000;
  } finally {
    isPollingTelemetry = false;
    scheduleNextPoll(nextDelay);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (window.ED_DESKTOP_MODE) {
    const isPopout = new URLSearchParams(window.location.search).get('popout') === '1';
    if (isPopout || !window.ED_BOOT_SCREEN_PENDING) {
      connectToCockpit(true);
    }
  }
});
