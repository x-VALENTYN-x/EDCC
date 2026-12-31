// js/covas.js
// COVAS 5.1 Complete Modular Voice Engine (Animated Audio Wave Vectors + Instant Stop on All COVAS Buttons & Global Topbar Waveform Pill)
// BUG-038: Combat Target Intel Fix & Audit (Own SLF/Mothership Suppression, Strict Local Wanted Only, Shieldless Target Guard, Unified Heat Cooldown, Docked Shield Guard & Live Interdiction Flag)

const COVAS_V4_DEFAULTS = {
  enabled: true,
  voiceName: '',
  volume: 0.9,
  rate: 1.02,
  pitch: 1.0,
  activeProfile: 'default',
  includeCodexLore: true,
  startupOptions: {
    includeLocation: true,
    includeShip: true,
    includeMissions: true,
    includeUnsoldData: false
  },
  events: {
    // 1. Exploration & Scanning (13)
    honkCount: true,
    preFssHint: true,
    unregisteredSys: true,
    firstVisit: false,
    navBeaconScan: true,
    fssComplete: true,
    dssComplete: false,
    scanCarto: true,
    scanNotable: true,
    scanThargoid: true,
    scanGuardian: true,
    sysHighValComplete: true,
    newCareerRecord: true,

    // 2. Exobiology & Surface (8)
    firstFootfall: true,
    scanHighBio: true,
    scanAnyBio: false,
    dssBioGenuses: true,
    exoSamples: true,
    exoRangeReady: true,
    exoBodyComplete: true,
    codexNew: true,

    // 3. Navigation & Fuel (8)
    arrival: false,
    nonScoopable: true,
    boostStar: true,
    nextJumpNonScoop: true,
    fuelTrap: true,
    routeComplete: true,
    lowFuel: true,
    highGApproach: true,

    // 4. Farming & Mining (6)
    hgeDetected: true,
    ringHotspots: true,
    miningProspector: true,
    geoMiningFound: false,
    matFull: true,
    limpetsLow: true,

    // 5. Flight Ops, Docking & Trade (6)
    startupBriefing: true,
    stationVicinity: true,
    dockingPad: true,
    shipSystems: false,
    dockProfitCheck: true,
    tradeProfitRecap: true,
    tradeBetterMargin: true,

    // 6. Combat & Tactical (8)
    shieldsOffline: true,
    shieldsOnline: true,
    hullIntegrity: true,
    heatWarning: true,
    interdiction: true,
    fighterLost: true,
    targetWanted: true,
    targetShieldsDown: true,

    // 7. Standing, Law & On-Foot (4)
    systemStanding: true,
    ppMerits: false,
    lawAlert: true,
    onFootAlert: true
  }
};

// 7 Logical Collapsible Categories (54 triggers total)
const COVAS_CATEGORY_DEFS = [
  {
    id: 'exploration',
    title: 'EXPLORATION & SCANNING',
    desc: 'Discovery scanner, FSS/DSS, high-value worlds, notable phenomena, career records & xeno signals',
    items: [
      ['honkCount', 'Discovery Scanner Body Count'],
      ['preFssHint', 'Galactic Chart Pre-Scan Hint'],
      ['unregisteredSys', 'Unregistered System (UC Bonus)'],
      ['firstVisit', 'System Visit Counter (1st / Nth)'],
      ['navBeaconScan', 'Nav Beacon Scanned + Briefing'],
      ['fssComplete', 'FSS All Bodies Found'],
      ['dssComplete', 'DSS Mapped (+ Efficiency Bonus)'],
      ['scanCarto', 'High-Value Carto (ELW / WW / AW / TFC)'],
      ['scanNotable', 'Notable / Collision / Extreme High-G'],
      ['scanThargoid', 'Thargoid Signals Detected'],
      ['scanGuardian', 'Guardian Signals Detected'],
      ['sysHighValComplete', 'All High-Value Targets Done'],
      ['newCareerRecord', 'New Career Record / Codex Extreme']
    ]
  },
  {
    id: 'exobiology',
    title: 'EXOBIOLOGY & SURFACE',
    desc: 'First Footfall, organic signals, DSS genuses, sample diversity range & Codex',
    items: [
      ['firstFootfall', 'First Footfall / Unexplored Surface'],
      ['scanHighBio', 'High-Value Exobiology (≥ 10M CR)'],
      ['scanAnyBio', 'All Biological Signals (FSS)'],
      ['dssBioGenuses', 'DSS Confirmed Bio Genuses'],
      ['exoSamples', 'Exobiology Samples (1/3 – 3/3)'],
      ['exoRangeReady', 'Exobio Diversity Range Reached'],
      ['exoBodyComplete', 'All Bio Signals on Body Complete'],
      ['codexNew', 'New Regional Codex Discovery']
    ]
  },
  {
    id: 'navigation',
    title: 'NAVIGATION & FUEL',
    desc: 'System arrivals, scoopable/boost stars, route fuel traps, low fuel & high-G',
    items: [
      ['arrival', 'System Arrival Announcement'],
      ['nonScoopable', 'Non-Scoopable Main Star (Arrival)'],
      ['boostStar', 'Neutron / White Dwarf Boost Star'],
      ['nextJumpNonScoop', 'Next Route Jump Non-Scoopable'],
      ['fuelTrap', 'Route Fuel Trap (3+ Non-Scoop)'],
      ['routeComplete', 'Route Final Jump / Destination'],
      ['lowFuel', 'Low Fuel Warning (< 20%)'],
      ['highGApproach', 'High-G Approach (≥ 1.5G)']
    ]
  },
  {
    id: 'farming',
    title: 'FARMING & MINING',
    desc: 'HGE drops, planetary ring hotspots, surface mining/geo, material caps & limpets',
    items: [
      ['hgeDetected', 'High Grade Emissions + Drop'],
      ['ringHotspots', 'High-Value Ring Hotspots (DSS)'],
      ['miningProspector', 'Mining Prospector High-Value / Core Alert'],
      ['geoMiningFound', 'Planetary Mining / Geo Signals'],
      ['matFull', 'Material Storage Bin Full'],
      ['limpetsLow', 'Limpets Check (Undock / Low)']
    ]
  },
  {
    id: 'ops',
    title: 'FLIGHT OPS, DOCKING & TRADE',
    desc: 'Startup briefing, station vicinity, landing pad, dock/undock, docked cargo profit check & sale/build recaps',
    items: [
      ['startupBriefing', 'Welcome Greeting & Startup Briefing'],
      ['stationVicinity', 'Station / Settlement Vicinity'],
      ['dockingPad', 'Docking Pad Number Reminder'],
      ['shipSystems', 'Docked / Undocked Confirmations'],
      ['dockProfitCheck', 'Docked Cargo Profit Check (Market / Build)'],
      ['tradeProfitRecap', 'Cargo Sale & Build Delivery Profit Recap'],
      ['tradeBetterMargin', 'Better Profit Commodity Alert (Trade Loop)']
    ]
  },
  {
    id: 'combat',
    title: 'COMBAT & TACTICAL',
    desc: 'Shields, hull thresholds, thermal overload, interdictions, SLF & target status',
    items: [
      ['shieldsOffline', 'Shields Offline (Journal Verified)'],
      ['shieldsOnline', 'Shields Back Online (Recharged)'],
      ['hullIntegrity', 'Ship Hull Integrity (75 / 50 / 25%)'],
      ['heatWarning', 'Thermal Overload Warning'],
      ['interdiction', 'Interdiction Detected'],
      ['fighterLost', 'SLF Fighter Destroyed'],
      ['targetWanted', 'Target Wanted + Bounty (Scan 3/3)'],
      ['targetShieldsDown', 'Locked Target Shields Collapsed']
    ]
  },
  {
    id: 'standing',
    title: 'STANDING, LAW & ON-FOOT',
    desc: 'Powerplay standing/merits, legal status, contraband & Odyssey suit environment',
    items: [
      ['systemStanding', 'Allied System / Hostile Powerplay'],
      ['ppMerits', 'Powerplay 2.0 Merits Awarded'],
      ['lawAlert', 'Wanted / Illegal Cargo / Wanted Pax'],
      ['onFootAlert', 'On-Foot Suit Temp / Grav / O2 / Health']
    ]
  }
];

// COVAS Role Profiles
const COVAS_PROFILE_DEFS = {
  default: {
    label: 'DEFAULT',
    title: 'Balanced all-round Command Center profile',
    keys: null
  },
  explorer: {
    label: 'EXPLORER',
    title: 'Deep-space cartography, scanning, exobiology, career records & fuel safety',
    keys: [
      'startupBriefing', 'honkCount', 'preFssHint', 'unregisteredSys', 'firstVisit', 'navBeaconScan',
      'fssComplete', 'dssComplete', 'scanCarto', 'scanNotable', 'scanThargoid',
      'scanGuardian', 'sysHighValComplete', 'newCareerRecord', 'firstFootfall', 'scanHighBio',
      'dssBioGenuses', 'exoSamples', 'exoRangeReady', 'exoBodyComplete', 'codexNew',
      'nonScoopable', 'boostStar', 'nextJumpNonScoop', 'fuelTrap', 'routeComplete',
      'lowFuel', 'highGApproach', 'hullIntegrity', 'heatWarning', 'onFootAlert'
    ]
  },
  exobio: {
    label: 'EXOBIO',
    title: 'Focused on planetary biology, First Footfall, career records & surface safety',
    keys: [
      'startupBriefing', 'honkCount', 'preFssHint', 'unregisteredSys', 'fssComplete', 'scanNotable', 'newCareerRecord',
      'firstFootfall', 'scanHighBio', 'scanAnyBio', 'dssBioGenuses', 'exoSamples',
      'exoRangeReady', 'exoBodyComplete', 'codexNew',
      'nonScoopable', 'boostStar', 'fuelTrap', 'lowFuel', 'highGApproach',
      'hullIntegrity', 'onFootAlert'
    ]
  },
  combat: {
    label: 'COMBAT',
    title: 'Bounty hunting, conflict zones, AX warnings & docking ops',
    keys: [
      'startupBriefing', 'scanThargoid', 'navBeaconScan', 'stationVicinity', 'dockingPad', 'limpetsLow',
      'systemStanding', 'ppMerits', 'shieldsOffline', 'shieldsOnline', 'hullIntegrity',
      'heatWarning', 'interdiction', 'fighterLost', 'targetWanted', 'targetShieldsDown',
      'lawAlert', 'lowFuel', 'onFootAlert'
    ]
  },
  farming: {
    label: 'MINING & FARM',
    title: 'HGE farming, ring hotspots, material bin caps, limpets & survival',
    keys: [
      'startupBriefing', 'navBeaconScan', 'hgeDetected', 'ringHotspots', 'miningProspector', 'geoMiningFound', 'matFull',
      'limpetsLow', 'stationVicinity', 'dockingPad', 'dockProfitCheck', 'tradeProfitRecap', 'tradeBetterMargin', 'nonScoopable', 'routeComplete',
      'lowFuel', 'shieldsOffline', 'hullIntegrity', 'heatWarning', 'interdiction', 'lawAlert'
    ]
  },
  minimal: {
    label: 'MINIMAL',
    title: 'Critical flight, fuel, combat & suit safety warnings only',
    keys: [
      'scanThargoid', 'nonScoopable', 'boostStar', 'fuelTrap', 'lowFuel', 'highGApproach',
      'shieldsOffline', 'hullIntegrity', 'heatWarning', 'interdiction', 'fighterLost',
      'lawAlert', 'onFootAlert'
    ]
  },
  all: {
    label: 'ALL',
    title: 'Enable all 54 COVAS voice triggers',
    keys: 'ALL'
  },
  none: {
    label: 'NONE',
    title: 'Disable all automatic triggers (on-demand briefings still work)',
    keys: []
  }
};

const HIGH_VALUE_RING_MINERALS = [
  'platinum', 'tritium', 'monazite', 'alexandrite', 'musgravite',
  'benitoite', 'painite', 'grandidierite', 'void opals', 'low temperature diamonds',
  'rhodplumsite', 'serendibite', 'opal'
];

function loadCovasConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem('ed_covas_v2'));
    if (raw && typeof raw === 'object') {
      return {
        ...COVAS_V4_DEFAULTS,
        ...raw,
        startupOptions: { ...COVAS_V4_DEFAULTS.startupOptions, ...(raw.startupOptions || {}) },
        events: { ...COVAS_V4_DEFAULTS.events, ...(raw.events || {}) }
      };
    }
  } catch (e) {}
  return {
    ...COVAS_V4_DEFAULTS,
    startupOptions: { ...COVAS_V4_DEFAULTS.startupOptions },
    events: { ...COVAS_V4_DEFAULTS.events }
  };
}

let covasV2Config = loadCovasConfig();

function saveCovasConfig() {
  try {
    localStorage.setItem('ed_covas_v2', JSON.stringify(covasV2Config));
  } catch (e) {}
}

function loadCovasOpenCategories() {
  try {
    const raw = JSON.parse(localStorage.getItem('ed_covas_ui_open_cats'));
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  } catch (e) {}
  return { exploration: true };
}

let covasOpenCats = loadCovasOpenCategories();

function saveCovasOpenCategories() {
  try {
    localStorage.setItem('ed_covas_ui_open_cats', JSON.stringify(covasOpenCats));
  } catch (e) {}
}

// Shared state for Comms 2.0 & Explorer Live UI
const _covasSpeechQueue = [];
let _covasSpeaking = false;
let _covasSpeakWatchdog = null;
let _covasIdleResetTimer = null;
let _covasActiveBtnKey = '';
let _covasActiveBtnEl = null;
let _covasAudioLocked = false;
let _covasBlockedEntry = null;
const _covasCooldowns = {};
const _covasLastVariantIdx = {};
const _covasRecentLog = [];
window._covasRecentLog = _covasRecentLog;
window.edExobioDistanceState = [];

const _covasState = {
  initialized: false,
  startupBriefingSpoken: false,
  lastSystem: '',
  lastSystemArrivalWallMs: 0,
  standingEvaluatedSys: '',
  lastHonkTs: '',
  lastNavBeaconTs: '',
  lastDockingPadTs: '',
  lastCodexTs: '',
  lastMeritsTs: '',
  lastMatFullTs: '',
  lastProspectedTs: '',
  lastDockProfitKey: '',
  seenTradeRunIds: new Set(),
  pendingTradeRecap: [],
  tradeRecapTimer: null,
  lastBetterMarginKey: '',
  lastVicinityTs: '',
  lastFootfallTs: '',
  lastNextJumpWarnKey: '',
  lastFuelTrapKey: '',
  lastRouteFinalKey: '',
  lastRouteDestKey: '',
  lastTargetKey: '',
  lastTargetShieldKey: '',
  targetHadShields: false,
  targetShieldDownAnnounced: false,
  lastHullThreshold: 100,
  announcedUnregSys: '',
  seenCartoBodies: new Set(),
  seenHighBioBodies: new Set(),
  seenAnyBioBodies: new Set(),
  seenThargoidBodies: new Set(),
  seenGuardianBodies: new Set(),
  seenGeoMiningBodies: new Set(),
  seenNotableBodies: new Set(),
  seenNspSignals: new Set(),
  seenGuardianSpaceSignals: new Set(),
  seenThargoidSpaceSignals: new Set(),
  seenLoreSpaceSignals: new Set(),
  seenRingHotspots: new Set(),
  seenMapped: new Set(),
  seenConfirmedGenuses: new Set(),
  seenBioCompleteBodies: new Set(),
  announcedFootfallBodies: new Set(),
  seenHge: new Set(),
  seenSamples: new Map(),
  announcedAllFound: false,
  hadOpenHighValue: false,
  announcedSysHighValDone: false,
  highGAnnounced: false,
  announcedHighGBodies: new Set(),
  announcedOnFootEnvBodies: new Set(),
  prevLimpetCount: null,
  prevFlags: 0,
  prevFlags2: 0,
  prevOverheating: false,
  prevBeingInterdicted: false,
  prevFuelLow: false,
  prevWanted: false,
  prevIllegalCargo: false,
  prevWantedPax: false,
  prevOnFootPlanet: false,
  prevLowO2: false,
  prevLowHealth: false,
  prevVeryHot: false,
  prevVeryCold: false,
  prevOnFootShieldsUp: false,
  lastCommTs: '',
  recordBaseline: null,
  lastRecordCheckVersion: -1,
  recordCheckInFlight: false,
  recordCheckQueued: false
};

// =========================================================================
// BUG-010 & BUG-018 STRICT ELIGIBILITY HELPERS (POPULATED / UNREGISTERED / FIRST FOOTFALL)
// =========================================================================
function covasIsBodyPopulated(body, sysCtx = null) {
  if (body && body.isPopulated !== undefined) return !!body.isPopulated;
  if (sysCtx && sysCtx.isPopulated !== undefined) return !!sysCtx.isPopulated;
  return false;
}

function covasIsScanAdviceSuppressed(expCtx = null) {
  if (!expCtx) return false;
  return !!expCtx.ignored;
}

function covasIsBodyUnregistered(body, sysCtx = null) {
  if (!body) return false;
  if (covasIsBodyPopulated(body, sysCtx)) return false;
  if (body.isUnregistered !== undefined) return !!body.isUnregistered;
  return !body.wasDiscovered && !body.wasMapped && (!body.wasFootfalled || !!body.footfalledByCmdr);
}

function covasIsDisembarkBlocked(body) {
  if (!body || body.bodyType === 'Star' || !body.landable) return false;
  if (body.disembarkBlocked !== undefined) return !!body.disembarkBlocked;
  return Number(body.gravityG || 0) >= 2.7;
}

function covasIsNightSideRequired(body) {
  if (!body || body.bodyType === 'Star' || !body.landable) return false;
  if (covasIsDisembarkBlocked(body)) return false;
  if (body.nightSideRequired !== undefined) return !!body.nightSideRequired;
  return Number(body.tempK || 0) > 800;
}

function covasCanBodyHaveFirstFootfall(body, sysCtx = null) {
  if (!body || body.bodyType === 'Star') return false;
  if (covasIsBodyPopulated(body, sysCtx)) return false;
  if (body.canFirstFootfall !== undefined) return !!body.canFirstFootfall;
  if (!body.landable) return false;
  if (covasIsDisembarkBlocked(body)) return false;
  return true;
}

function covasIsBodyFirstFootfallEligible(body, sysCtx = null) {
  if (!covasCanBodyHaveFirstFootfall(body, sysCtx)) return false;
  if (body.footfalledByCmdr) return false;
  if (body.firstFootfallEligible !== undefined) return !!body.firstFootfallEligible;
  return !body.wasFootfalled;
}

function covasCalcDistSol(starPos) {
  if (!Array.isArray(starPos) || starPos.length !== 3) return null;
  const x = Number(starPos[0]);
  const y = Number(starPos[1]);
  const z = Number(starPos[2]);
  if (Number.isNaN(x) || Number.isNaN(y) || Number.isNaN(z)) return null;
  return Number(Math.sqrt(x * x + y * y + z * z).toFixed(2));
}

// =========================================================================
// TTS PRONUNCIATION SANITIZER & HELPERS (INCLUDES BUG-020 ROMAN NUMERAL FIX)
// =========================================================================
const TTS_LETTER_MAP = {
  a: 'ay', b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'eff', g: 'gee',
  h: 'aitch', i: 'eye', j: 'jay', k: 'kay', l: 'ell', m: 'em', n: 'en',
  o: 'oh', p: 'pee', q: 'cue', r: 'ar', s: 'ess', t: 'tee', u: 'you',
  v: 'vee', w: 'double you', x: 'ex', y: 'why', z: 'zee'
};

const TTS_ROMAN_NUMERALS = {
  i: '1', ii: '2', iii: '3', iv: '4', v: '5'
};

const TTS_STOPWORDS = new Set([
  'is', 'in', 'on', 'of', 'to', 'at', 'or', 'by', 'as', 'an', 'no', 'up', 'if', 'it', 'be', 'we', 'my', 'so', 'do'
]);

function spellLettersForTts(str) {
  return String(str || '').split('').map(ch => {
    const low = ch.toLowerCase();
    return TTS_LETTER_MAP[low] || ch;
  }).join(' ');
}

function formatBodyTokensForTts(segment) {
  const tokens = String(segment || '').trim().split(/\s+/);
  const out = [];
  let stopped = false;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (stopped) {
      out.push(tok);
      continue;
    }
    const low = tok.toLowerCase();
    if (TTS_STOPWORDS.has(low)) {
      stopped = true;
      out.push(tok);
      continue;
    }
    if (/^[A-Za-z]$/.test(tok)) {
      out.push(TTS_LETTER_MAP[low] || tok);
      continue;
    }
    const numLet = tok.match(/^(\d+)([A-Za-z])$/);
    if (numLet) {
      out.push(`${numLet[1]} ${TTS_LETTER_MAP[numLet[2].toLowerCase()] || numLet[2]}`);
      continue;
    }
    if (/^\d+$/.test(tok)) {
      out.push(tok);
      continue;
    }
    if (/^[A-H]{2,3}$/.test(tok)) {
      out.push(spellLettersForTts(tok));
      continue;
    }
    stopped = true;
    out.push(tok);
  }
  return out.join(' ');
}

function splitCamelWordsForTts(str) {
  return String(str || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
}

function prepareTextForTts(rawText) {
  let text = String(rawText || '');

  text = text.replace(/\bclass\s+([A-Za-z]{1,3})_([A-Za-z0-9_]+)/gi, (m, letters, sub) => {
    const spoken = spellLettersForTts(letters);
    const cleanSub = splitCamelWordsForTts(sub.replace(/_+/g, ' ')).trim();
    return `class ${spoken} ${cleanSub}`;
  });
  text = text.replace(/_+/g, ' ');
  text = text.replace(/\b([A-Za-z]+(?:SuperGiant|Giant|Dwarf|Star|Body))\b/g, (m) => splitCamelWordsForTts(m));

  text = text.replace(/(\d+(?:\.\d+)?)\s*G\b/g, '$1 gee');

  text = text.replace(/\bclass\s+(V|IV|III|II|I)\b/gi, (m, rom) => {
    const num = TTS_ROMAN_NUMERALS[String(rom).toLowerCase()];
    return num ? `class ${num}` : m;
  });
  text = text.replace(/\b(elite|mark|mk)\s+(V|IV|III|II|I)\b/gi, (m, word, rom) => {
    const num = TTS_ROMAN_NUMERALS[String(rom).toLowerCase()];
    return num ? `${word} ${num}` : m;
  });

  text = text.replace(/\bclass\s+([A-Z]{1,3})(\d*)\b/gi, (m, letters, digits) => {
    const spoken = spellLettersForTts(letters);
    return digits ? `class ${spoken} ${digits}` : `class ${spoken}`;
  });
  text = text.replace(/\b(body)\s+([^.,;:!?]+)/gi, (m, word, rest) => {
    return `${word} ${formatBodyTokensForTts(rest)}`;
  });
  text = text.replace(/\bCR\b/g, 'credits');
  text = text.replace(/\bLS\b/g, 'light seconds');
  text = text.replace(/\bLY\b/g, 'light years');
  text = text.replace(/\bFSS\b/g, 'F S S');
  text = text.replace(/\bDSS\b/g, 'D S S');
  text = text.replace(/\bHGE\b/g, 'High Grade Emissions');
  text = text.replace(/\bSLF\b/g, 'ship launched fighter');
  return text.replace(/\s{2,}/g, ' ').trim();
}

function formatOrdinal(n) {
  const num = Math.max(1, Math.round(Number(n || 1)));
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
  const mod10 = num % 10;
  if (mod10 === 1) return `${num}st`;
  if (mod10 === 2) return `${num}nd`;
  if (mod10 === 3) return `${num}rd`;
  return `${num}th`;
}

function pickCovasVariant(key, variants) {
  if (!Array.isArray(variants) || variants.length === 0) return '';
  if (variants.length === 1) return variants[0];
  const last = _covasLastVariantIdx[key];
  let idx = Math.floor(Math.random() * variants.length);
  if (idx === last) idx = (idx + 1 + Math.floor(Math.random() * (variants.length - 1))) % variants.length;
  _covasLastVariantIdx[key] = idx;
  return variants[idx];
}

function covasFmtCreditsSpeech(num) {
  const n = Number(num || 0);
  if (n >= 1000000000) return `${(n / 1000000000).toFixed(2)} billion credits`;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)} million credits`;
  if (n >= 1000) return `${Math.round(n / 1000)} thousand credits`;
  return `${Math.round(n)} credits`;
}

function formatSpokenList(items, maxItems = 4) {
  const list = (items || []).slice(0, maxItems);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  const extra = items.length > maxItems ? `, and ${items.length - maxItems} more` : '';
  return `${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}${extra}`;
}

function getLimpetCountFromCargo(cargo) {
  if (!cargo || !Array.isArray(cargo.Inventory)) return 0;
  return cargo.Inventory.reduce((sum, it) => {
    const n = String(it.Name || '').toLowerCase();
    const loc = String(it.Name_Localised || '').toLowerCase();
    if (n === 'drones' || loc.includes('limpet')) {
      return sum + Number(it.Count || 0);
    }
    return sum;
  }, 0);
}

// =========================================================================
// SPEECH SYNTHESIS CORE
// =========================================================================
function isCovasPopoutMuted() {
  return new URLSearchParams(window.location.search).get('popout') === '1';
}

function getSortedSpeechVoices() {
  if (!('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices() || [];
  return list.slice().sort((a, b) => {
    const aEn = /^en/i.test(a.lang) ? 0 : 1;
    const bEn = /^en/i.test(b.lang) ? 0 : 1;
    if (aEn !== bEn) return aEn - bEn;
    return a.name.localeCompare(b.name);
  });
}

function resolveCovasVoice() {
  const voices = getSortedSpeechVoices();
  if (voices.length === 0) return null;
  if (covasV2Config.voiceName) {
    const exact = voices.find(v => v.name === covasV2Config.voiceName);
    if (exact) return exact;
  }
  return (
    voices.find(v => /en-GB/i.test(v.lang) && /ryan/i.test(v.name)) ||
    voices.find(v => /en-GB/i.test(v.lang) && /female|hazel|libby|sonia|google uk english female/i.test(v.name)) ||
    voices.find(v => /en-US/i.test(v.lang) && /zira|aria|jenny|natural/i.test(v.name)) ||
    voices.find(v => /^en/i.test(v.lang)) ||
    voices[0]
  );
}

function detectCovasLevel(text, explicitLevel) {
  if (explicitLevel) return explicitLevel;
  const low = String(text || '').toLowerCase();
  if (low.startsWith('warning') || low.includes('offline') || low.includes('overload') || low.includes('interdiction') || low.includes('destroyed') || low.includes('fuel trap') || low.includes('hull critical') || low.includes('thargoid')) return 'danger';
  if (low.startsWith('caution') || low.includes('non-scoopable') || low.includes('notable') || low.includes('high gravity') || low.includes('hostile') || low.includes('hull integrity') || low.includes('white dwarf')) return 'warn';
  return 'info';
}

function recordCovasLog(displayText, explicitLevel = '') {
  const nowMs = Date.now();
  const t = new Date(nowMs).toLocaleTimeString();
  const level = detectCovasLevel(displayText, explicitLevel);
  _covasRecentLog.unshift({ tsMs: nowMs, time: t, text: displayText, level });
  if (_covasRecentLog.length > 50) _covasRecentLog.pop();

  const logEl = document.getElementById('covasLiveLogBox');
  if (logEl) logEl.innerHTML = buildCovasLogHtml();

  if (typeof renderLiveComms === 'function') renderLiveComms();
}

function buildCovasLogHtml() {
  if (_covasRecentLog.length === 0) {
    return `<span style="color:#66788e; font-style:italic;">No alerts spoken yet this session. Click any ▶ button above or scan a system in-game.</span>`;
  }
  return _covasRecentLog.slice(0, 6).map(item =>
    `<div><span style="color:var(--ed-highlight);">[${item.time}]</span> <span style="color:#ddd;">${item.text}</span></div>`
  ).join('');
}

function injectCovasWaveStylesOnce() {
  if (document.getElementById('edCovasWaveStyles')) return;
  const st = document.createElement('style');
  st.id = 'edCovasWaveStyles';
  st.textContent = `
    @keyframes covasBarPulse {
      0%, 100% { transform: scaleY(0.24); opacity: 0.72; }
      50% { transform: scaleY(1.00); opacity: 1.00; }
    }
    .covas-wave-svg {
      display: inline-block;
      vertical-align: middle;
      overflow: hidden;
      flex-shrink: 0;
    }
    .covas-wave-bar {
      transform-box: fill-box;
      transform-origin: center center;
      animation: covasBarPulse var(--cw-dur, 0.75s) ease-in-out infinite;
      animation-delay: var(--cw-del, 0s);
    }
    .covas-btn-speaking {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 4px !important;
      border-color: var(--ed-highlight, #00d1ff) !important;
      color: #ffffff !important;
      background: linear-gradient(90deg, rgba(0, 209, 255, 0.22), rgba(255, 113, 0, 0.20)) !important;
      box-shadow: 0 0 10px rgba(0, 209, 255, 0.38) !important;
    }
    .covas-btn-speaking .covas-stop-glyph {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 11px;
      height: 11px;
      border-radius: 2px;
      background: rgba(255, 68, 68, 0.22);
      border: 1px solid rgba(255, 85, 85, 0.78);
      color: #ff6666;
      margin-left: 0;
      flex-shrink: 0;
    }
    .covas-global-pill {
      display: none;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border: 1px solid var(--ed-highlight, #00d1ff);
      border-radius: 2px;
      background: linear-gradient(90deg, rgba(0, 209, 255, 0.16), rgba(255, 113, 0, 0.16));
      color: #ffffff;
      font-family: monospace;
      font-size: 10.5px;
      font-weight: bold;
      letter-spacing: 0.8px;
      cursor: pointer;
      box-shadow: 0 0 10px rgba(0, 209, 255, 0.30);
      transition: background 0.15s, border-color 0.15s;
      white-space: nowrap;
    }
    .covas-global-pill.is-speaking {
      display: inline-flex;
    }
    .covas-global-pill:hover {
      background: rgba(255, 68, 68, 0.24);
      border-color: #ff5555;
    }
    .covas-global-pill .covas-pill-stop {
      color: #ff6b6b;
      font-size: 10px;
      letter-spacing: 0.5px;
    }
    .covas-global-pill.is-locked {
      display: inline-flex;
      border-color: var(--ed-warning, #ffcc00);
      background: rgba(255, 180, 0, 0.16);
      box-shadow: 0 0 10px rgba(255, 180, 0, 0.32);
    }
    .covas-global-pill.is-locked:hover {
      background: rgba(0, 209, 255, 0.22);
      border-color: var(--ed-highlight, #00d1ff);
    }
  `;
  document.head.appendChild(st);
}

function buildCovasWaveSvgHtml(barCount = 11, heightPx = 14) {
  const heights = barCount >= 13
    ? [0.34, 0.56, 0.44, 0.76, 0.62, 0.92, 1.0, 0.88, 0.64, 0.78, 0.46, 0.58, 0.34]
    : (barCount <= 5
        ? [0.42, 0.82, 1.0, 0.76, 0.40]
        : [0.36, 0.62, 0.48, 0.86, 0.68, 1.0, 0.72, 0.88, 0.50, 0.64, 0.36]);
  const durs = [0.68, 0.54, 0.82, 0.48, 0.74, 0.44, 0.62, 0.52, 0.78, 0.58, 0.70, 0.50, 0.66];
  const dels = [-0.10, -0.34, -0.18, -0.46, -0.06, -0.28, -0.52, -0.16, -0.40, -0.22, -0.08, -0.36, -0.20];
  const w = heights.length * 3.1;
  const h = heightPx;
  const mid = h * 0.5;
  let rects = '';
  for (let i = 0; i < heights.length; i++) {
    const bh = Math.max(3, Math.round(h * heights[i]));
    const y = (mid - bh * 0.5).toFixed(1);
    const x = (i * 3.1 + 0.5).toFixed(1);
    rects += `<rect class="covas-wave-bar" x="${x}" y="${y}" width="1.7" height="${bh}" rx="0.85" fill="currentColor" style="--cw-dur:${durs[i % durs.length]}s; --cw-del:${dels[i % dels.length]}s;"/>`;
  }
  return `<svg class="covas-wave-svg" width="${w.toFixed(1)}" height="${h}" viewBox="0 0 ${w.toFixed(1)} ${h}" aria-hidden="true">${rects}</svg>`;
}

function getCovasButtonKey(btn) {
  if (!btn) return '';
  if (btn.id) return `id:${btn.id}`;
  const oc = String(btn.getAttribute('onclick') || '').trim();
  if (oc) return `oc:${oc}`;
  return '';
}

function isCovasTriggerButton(btn) {
  if (!btn || btn.tagName !== 'BUTTON') return false;
  if (btn.id === 'miniExpScanAdviceBtn' || btn.dataset.covasBtn) return true;
  const oc = String(btn.getAttribute('onclick') || '');
  return /speakSystemScanAdvice|expSpeakSystem|expSpeakSelectedBody|speakStationSummary|speakBeltSummary|speakExobioLore|speakActiveRecordHoloBriefing|speakSelectedCosmicEventBriefing|testCovasV2Sample|testCovasTrigger/.test(oc);
}

function ensureGlobalCovasTopbarPill() {
  injectCovasWaveStylesOnce();
  let pill = document.getElementById('covasGlobalWavePill');
  if (pill && document.body.contains(pill)) return pill;
  const host = document.querySelector('.global-topbar .header-right') || document.querySelector('.global-topbar');
  if (!host) return null;
  pill = document.createElement('button');
  pill.id = 'covasGlobalWavePill';
  pill.type = 'button';
  pill.className = 'covas-global-pill';
  pill.title = 'COVAS is speaking — click to stop immediately';
  pill.innerHTML = `<span style="color:var(--ed-highlight);">COVAS</span>${buildCovasWaveSvgHtml(13, 14)}<span class="covas-pill-stop">■ STOP</span>`;
  pill.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (_covasAudioLocked) {
      unlockCovasAudioAndReplay();
    } else {
      covasStop();
    }
  });
  host.insertBefore(pill, host.firstChild);
  return pill;
}

function restoreCovasSpeakingButtons() {
  document.querySelectorAll('.covas-btn-speaking').forEach(btn => {
    if (btn.dataset.covasOrigHtml !== undefined) {
      btn.innerHTML = btn.dataset.covasOrigHtml;
      delete btn.dataset.covasOrigHtml;
    }
    if (btn.dataset.covasOrigTitle !== undefined) {
      btn.title = btn.dataset.covasOrigTitle;
      delete btn.dataset.covasOrigTitle;
    }
    btn.classList.remove('covas-btn-speaking');
  });
}

function unlockCovasAudioAndReplay() {
  if (!_covasAudioLocked) return;
  _covasAudioLocked = false;
  const pending = _covasBlockedEntry;
  _covasBlockedEntry = null;
  syncCovasSpeakingUi();
  if (pending && pending.text) {
    _covasSpeechQueue.unshift({ ...pending, alreadyLogged: true });
    drainCovasQueue();
  } else if (_covasSpeechQueue.length > 0) {
    drainCovasQueue();
  }
}

function syncCovasSpeakingUi() {
  const pill = ensureGlobalCovasTopbarPill();
  if (pill) {
    if (_covasAudioLocked && !_covasSpeaking) {
      pill.classList.remove('is-speaking');
      pill.classList.add('is-locked');
      pill.title = 'Browser audio blocked until first click — click to enable COVAS voice';
      if (pill.dataset.pillMode !== 'locked') {
        pill.dataset.pillMode = 'locked';
        pill.innerHTML = `<span style="color:var(--ed-warning,#ffcc00);">COVAS AUDIO LOCKED · CLICK TO ENABLE</span>`;
      }
    } else {
      pill.classList.remove('is-locked');
      pill.classList.toggle('is-speaking', !!_covasSpeaking);
      pill.title = 'COVAS is speaking — click to stop immediately';
      if (pill.dataset.pillMode !== 'wave') {
        pill.dataset.pillMode = 'wave';
        pill.innerHTML = `<span style="color:var(--ed-highlight);">COVAS</span>${buildCovasWaveSvgHtml(13, 14)}<span class="covas-pill-stop">■ STOP</span>`;
      }
    }
  }

  if (!_covasSpeaking) {
    restoreCovasSpeakingButtons();
    return;
  }

  let btn = (_covasActiveBtnEl && document.body.contains(_covasActiveBtnEl)) ? _covasActiveBtnEl : null;
  if (!btn && _covasActiveBtnKey) {
    const allBtns = document.querySelectorAll('button');
    for (let i = 0; i < allBtns.length; i++) {
      if (getCovasButtonKey(allBtns[i]) === _covasActiveBtnKey) {
        btn = allBtns[i];
        _covasActiveBtnEl = btn;
        break;
      }
    }
  }

  document.querySelectorAll('.covas-btn-speaking').forEach(other => {
    if (other !== btn) {
      if (other.dataset.covasOrigHtml !== undefined) {
        other.innerHTML = other.dataset.covasOrigHtml;
        delete other.dataset.covasOrigHtml;
      }
      if (other.dataset.covasOrigTitle !== undefined) {
        other.title = other.dataset.covasOrigTitle;
        delete other.dataset.covasOrigTitle;
      }
      other.classList.remove('covas-btn-speaking');
    }
  });

  if (btn && !btn.classList.contains('covas-btn-speaking')) {
    btn.dataset.covasOrigHtml = btn.innerHTML;
    btn.dataset.covasOrigTitle = btn.title || '';
    const isTiny = btn.offsetWidth > 0 && btn.offsetWidth < 46;
    const waveHtml = isTiny ? buildCovasWaveSvgHtml(5, 11) : buildCovasWaveSvgHtml(11, 13);
    btn.innerHTML = `${waveHtml}<span class="covas-stop-glyph" title="Stop COVAS"><svg width="5" height="5" viewBox="0 0 5 5" aria-hidden="true"><rect width="5" height="5" rx="0.6" fill="currentColor"/></svg></span>`;
    btn.title = 'COVAS is speaking — click to STOP';
    btn.classList.add('covas-btn-speaking');
  }
}

function covasStop() {
  if (_covasSpeakWatchdog) {
    clearTimeout(_covasSpeakWatchdog);
    _covasSpeakWatchdog = null;
  }
  if (_covasIdleResetTimer) {
    clearTimeout(_covasIdleResetTimer);
    _covasIdleResetTimer = null;
  }
  _covasSpeechQueue.length = 0;
  _covasSpeaking = false;
  _covasActiveBtnKey = '';
  _covasActiveBtnEl = null;
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch (e) {}
  syncCovasSpeakingUi();
}
window.covasStop = covasStop;
window.isCovasSpeaking = () => !!_covasSpeaking;

function drainCovasQueue() {
  if (!('speechSynthesis' in window) || _covasSpeaking || _covasSpeechQueue.length === 0) return;
  const entry = _covasSpeechQueue.shift();
  if (!entry || !entry.text) return;

  if (_covasIdleResetTimer) {
    clearTimeout(_covasIdleResetTimer);
    _covasIdleResetTimer = null;
  }

  _covasSpeaking = true;
  syncCovasSpeakingUi();
  if (!entry.alreadyLogged) {
    recordCovasLog(entry.text, entry.level);
  }
  try {
    const spokenText = prepareTextForTts(entry.text);
    const utter = new SpeechSynthesisUtterance(spokenText);
    const voice = resolveCovasVoice();
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    } else {
      utter.lang = 'en-GB';
    }
    utter.volume = Math.max(0, Math.min(1, Number(covasV2Config.volume ?? 0.9)));
    utter.rate = Math.max(0.6, Math.min(1.6, Number(covasV2Config.rate ?? 1.02)));
    utter.pitch = Math.max(0.5, Math.min(1.5, Number(covasV2Config.pitch ?? 1.0)));

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      if (_covasSpeakWatchdog) {
        clearTimeout(_covasSpeakWatchdog);
        _covasSpeakWatchdog = null;
      }
      _covasSpeaking = false;
      if (_covasSpeechQueue.length > 0) {
        setTimeout(drainCovasQueue, 160);
      } else {
        _covasIdleResetTimer = setTimeout(() => {
          _covasIdleResetTimer = null;
          if (!_covasSpeaking && _covasSpeechQueue.length === 0) {
            _covasActiveBtnKey = '';
            _covasActiveBtnEl = null;
            syncCovasSpeakingUi();
          }
        }, 140);
      }
    };

    utter.onstart = () => {
      if (_covasAudioLocked) {
        _covasAudioLocked = false;
        _covasBlockedEntry = null;
        syncCovasSpeakingUi();
      }
    };
    utter.onend = done;
    utter.onerror = (ev) => {
      if (ev && ev.error === 'not-allowed') {
        _covasAudioLocked = true;
        _covasBlockedEntry = { text: entry.text, level: entry.level, alreadyLogged: true };
      }
      done();
    };

    const estMs = Math.max(8000, Math.min(45000, spokenText.length * 140));
    _covasSpeakWatchdog = setTimeout(done, estMs);

    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.speak(utter);
  } catch (e) {
    _covasSpeaking = false;
    _covasActiveBtnKey = '';
    _covasActiveBtnEl = null;
    syncCovasSpeakingUi();
  }
}

function covasSpeak(text, cooldownKey = '', cooldownMs = 6000, force = false, level = '') {
  if (!text || !('speechSynthesis' in window)) return;
  if (!force && (!covasV2Config.enabled || isCovasPopoutMuted())) return;

  if (!force && cooldownKey) {
    const now = Date.now();
    if (_covasCooldowns[cooldownKey] && (now - _covasCooldowns[cooldownKey]) < cooldownMs) return;
    _covasCooldowns[cooldownKey] = now;
  }

  if (!force && !_covasSpeaking && _covasSpeechQueue.length === 0) {
    _covasActiveBtnKey = '';
    _covasActiveBtnEl = null;
  }

  if (_covasSpeechQueue.length >= 8) _covasSpeechQueue.shift();
  _covasSpeechQueue.push({ text: String(text), level });
  drainCovasQueue();
}

function covasSpeakNow(text, level = 'info') {
  if (!text || !('speechSynthesis' in window)) return;
  if (_covasSpeakWatchdog) {
    clearTimeout(_covasSpeakWatchdog);
    _covasSpeakWatchdog = null;
  }
  if (_covasIdleResetTimer) {
    clearTimeout(_covasIdleResetTimer);
    _covasIdleResetTimer = null;
  }
  _covasSpeechQueue.length = 0;
  _covasSpeaking = false;

  const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
  if (wasBusy) {
    window.speechSynthesis.cancel();
    setTimeout(() => covasSpeak(text, '', 0, true, level), 60);
  } else {
    covasSpeak(text, '', 0, true, level);
  }
}

function testCovasV2Sample(mode = 'voice') {
  if (mode === 'scan') {
    covasSpeakNow('Scan advice. Sudarsky Class III gas giant on body A 2, and probable Stratum Tectonicas on body 3 c. Gravity 1.8 G.', 'info');
  } else if (mode === 'tactical') {
    covasSpeakNow('Warning. Hull integrity at fifty percent. Target shields offline.', 'danger');
  } else {
    covasSpeakNow('COVAS online. All 54 voice telemetry channels including startup briefing and career record tracking are armed.', 'info');
  }
}

// Per-trigger sample playback for every ▶ button in SETTINGS -> COVAS VOICE
function testCovasTrigger(evKey) {
  const samples = {
    honkCount: [
      'Discovery scan complete. 14 bodies, 10 unidentified.',
      'All 14 orbital bodies accounted for.'
    ],
    preFssHint: [
      'Galactic charts indicate 3 possible bodies of interest. Full Spectrum System Scan recommended.',
      "Pilots' Federation charts list 3 possible bodies of interest in this system. Recommend full spectrum scan.",
      'Commander, 3 possible bodies of interest noted in galactic charts. Full Spectrum System Scan advised.'
    ],
    unregisteredSys: [
      'Commander, this system is not yet registered with Universal Cartographics.',
      'Uncharted system detected. No prior Universal Cartographics claim on record.',
      'First discovery opportunity. This system is unregistered with Universal Cartographics.'
    ],
    firstVisit: [
      'This is your first recorded visit to this system.',
      'Commander, this is your first visit to this star system.',
      'You have visited this system for the 4th time.'
    ],
    firstFootfall: [
      'Commander, it appears humans have yet to set foot on this surface.',
      'Commander, no prior footfall recorded on this world.',
      'Unexplored terrain detected. You are eligible for First Footfall, Commander.'
    ],
    scanCarto: [
      'Undiscovered Earth-like world on body A 2.',
      'Body B 3 is a terraformable water world.'
    ],
    scanHighBio: [
      'High-value biology on body 2 a, probable Stratum Tectonicas.',
      'Body 2 a shows high-value biology, predicted Fonticulua Fluctus.'
    ],
    scanAnyBio: [
      '3 biological signals on body B 1.',
      'Body B 1 has 3 biological signals.'
    ],
    scanThargoid: [
      'Commander! 2 Thargoid signals detected on body A 4 a.',
      'Caution, 2 Thargoid signals detected on body A 4 a.',
      'Warning. Thargoid signature detected on body A 4 a. 2 signals confirmed.'
    ],
    scanGuardian: [
      'Commander, 2 Guardian signals detected on body B 3.',
      'Ancient Guardian signature detected on body B 3. 2 sites located.',
      'Surface scan notes 2 Guardian signals on body B 3.'
    ],
    scanNotable: [
      'Notable phenomenon on body A 1. Extreme High-G.',
      'Unusual orbital profile on body A 1: Ring-grazing shepherd moon.',
      'Commander, body A 1 flagged as notable: Ultra-fast orbit.'
    ],
    navBeaconScan: [
      'Navigation beacon scanned. 18 bodies on record. Empire allegiance, high security, state Boom.',
      'Nav beacon data acquired. System contains 18 bodies under Empire jurisdiction, high security.',
      'Beacon telemetry synchronized. 18 bodies logged. High security system in Boom state.'
    ],
    fssComplete: [
      'System scan complete. 2 mapping targets and 3 biological worlds detected.',
      'System scan complete. All 14 bodies catalogued. No high-value targets.'
    ],
    dssComplete: [
      'Surface mapping complete for body 2 a. Efficiency bonus achieved.',
      'Body 2 a fully mapped. Efficiency bonus achieved.',
      'Detailed surface scan finished on body 2 a.'
    ],
    dssBioGenuses: [
      'Surface scan confirmed Stratum, Bacterium, and Tussock on body 3 c.',
      'Detailed scan verified biological genuses on body 3 c: Stratum and Osseus.',
      'Confirmed organic signatures on body 3 c: Fonticulua and Electricae.'
    ],
    sysHighValComplete: [
      'All high-value bodies in this system have been scanned, Commander.',
      'System objectives complete. Every high-value mapping and exobiology target is done.',
      'Exploration sweep complete for this system. No high-value targets remain.'
    ],
    newCareerRecord: [
      'New career record logged, Commander. Highest landable gravity on body A 2, measured at 6.42 G.',
      'Personal exploration milestone achieved. Furthest distance from Sol at 25,900 light years.',
      'New Codex extreme recorded on body B 4: coldest landable world at 22 Kelvin.'
    ],
    exoSamples: [
      'Sample 2 of 3 logged for Stratum Tectonicas.',
      'Genetic sample 2 of 3 acquired: Stratum Tectonicas.',
      'Genetic analysis complete for Stratum Tectonicas.'
    ],
    exoRangeReady: [
      'Genetic diversity range reached for Stratum Tectonicas. Ready for next sample.',
      'Sufficient separation achieved for Stratum Tectonicas. You may collect the next sample.',
      'Commander, Stratum Tectonicas diversity threshold cleared. Next sample is ready.'
    ],
    exoBodyComplete: [
      'All 3 biological signals on body 2 a scanned. Cleared for departure.',
      'Exobiology complete on body 2 a. All 3 species logged.',
      'Commander, every biological signature on body 2 a has been catalogued.'
    ],
    codexNew: [
      'New Codex discovery confirmed: Stratum Tectonicas. Voucher logged.',
      "Pilots' Federation Codex updated with new entry: Fonticulua Fluctus.",
      'Commander, Electricae Pluma recorded as a new regional Codex discovery.'
    ],
    nonScoopable: [
      'Warning. Main star class L is non-scoopable.',
      'Caution. Class T primary star cannot be fuel scooped.',
      'Non-scoopable star detected, class Y. Monitor fuel reserves.'
    ],
    boostStar: [
      'Neutron star ahead. Frame Shift Drive supercharge available.',
      'White dwarf detected. Extreme exclusion zone. Approach jet cones with caution.',
      'Supercharge capable star on arrival. Verify fuel reserves before boosting.'
    ],
    nextJumpNonScoop: [
      'Caution. Next system in route is non-scoopable, class L.',
      'Route advisory. Upcoming star is class T, non-scoopable.',
      'Fuel note. Your next jump leads to a non-scoopable class L star.'
    ],
    fuelTrap: [
      'Warning. Fuel trap ahead. The next 4 systems in your route are non-scoopable.',
      'Route fuel alert. 4 consecutive non-scoopable stars ahead. Verify fuel reserves.',
      'Caution. Your plotted route enters a 4 jump non-scoopable stretch.'
    ],
    routeComplete: [
      'Final jump plotted. Next system is your route destination: Shinrarta Dezhra.',
      'Route destination reached: Shinrarta Dezhra.',
      'Plotted course complete. Welcome to Shinrarta Dezhra, Commander.'
    ],
    hgeDetected: [
      'High Grade Emissions detected. Expected Imperial Shielding.',
      'Grade 5 signal source located. Expected drop: Core Dynamics Composites.',
      'High Grade Emissions available in system. Likely Pharmaceutical Isolators.'
    ],
    ringHotspots: [
      'Ring scan complete. High-value Platinum hotspot detected.',
      'Mining telemetry confirmed: 2 Tritium hotspots in ring.',
      'Surface scanner located Monazite deposits in planetary ring.'
    ],
    miningProspector: [
      'Core asteroid confirmed: Monazite motherlode detected.',
      'High yield asteroid detected: 44 percent Platinum, high material content.',
      'Prospector hit: 38 percent Painite confirmed.'
    ],
    geoMiningFound: [
      '3 planetary mining locations on body A 4.',
      '4 geological signals on body A 4.',
      'Body A 4 shows 4 geological features.'
    ],
    matFull: [
      'Storage notice. Imperial Shielding bin is now at maximum capacity.',
      'Imperial Shielding storage full. Consider visiting a Material Trader.',
      'Maximum capacity reached for Pharmaceutical Isolators.'
    ],
    limpetsLow: [
      'Advisory. Limpet controller fitted, but cargo hold has no limpets.',
      'Advisory. Only 4 limpets remaining in cargo hold.',
      'Cargo hold out of limpets, Commander.'
    ],
    lowFuel: [
      'Warning. Main fuel reserves below twenty percent.',
      'Caution. Fuel tank critically low. Plan refueling.',
      'Fuel advisory. Less than twenty percent remaining in main tank.'
    ],
    highGApproach: [
      'Caution. High gravity approach, 2.4 G.',
      'Warning. Surface gravity is 2.4 G. Monitor descent rate.',
      'High gravity world detected at 2.4 G. Engage gentle vertical thrusters.'
    ],
    startupBriefing: [
      'Good afternoon, Commander. You are currently docked at Jameson Memorial in Shinrarta Dezhra. Active vessel: Mandalay, Crystal Exarch. You have 2 active missions logged. All systems nominal.',
      'Command Center online. Welcome back, Commander. Current position: Achenar system, aboard your Caspian Explorer, Prismatic Archon. No active missions on the board. Standing by.'
    ],
    stationVicinity: [
      'Entered the vicinity of Jameson Memorial.',
      'Supercruise drop complete. Approaching Jameson Memorial.',
      'Now in the vicinity of Jameson Memorial, Commander.'
    ],
    dockingPad: [
      'Docking granted. Proceed to landing pad 24.',
      'Clearance confirmed for pad 24, Commander.',
      'Landing pad 24 assigned.'
    ],
    shipSystems: [
      'Docked at Jameson Memorial.',
      'Touchdown confirmed at Jameson Memorial, Commander.',
      'Departed Jameson Memorial.'
    ],
    dockProfitCheck: [
      'Market synced. Profitable sale available here: estimated net profit 1.4 million credits, plus 18 percent.',
      'Construction depot synced. 720 tonnes in hold match build requirements for an estimated net profit of 420 thousand credits.',
      'Caution. Current market prices are below purchase cost: estimated net loss 65 thousand credits, minus 6 percent.'
    ],
    tradeProfitRecap: [
      'Station build delivery complete: 720 tonnes delivered for a net profit of 420 thousand credits, plus 14 percent.',
      'Cargo sold: 500 tonnes for a net profit of 1.2 million credits, plus 22 percent.',
      'Cargo sold: 120 tonnes at a net loss of 48 thousand credits, minus 5 percent.'
    ],
    tradeBetterMargin: [
      'Trade advisory. Titanium now yields 420 credits per tonne more than Steel on this route, estimated 1.9 million credits per load.',
      'Higher profit commodity available on this loop: Silver offers plus 350 credits per tonne over your selected cargo.'
    ],
    systemStanding: [
      'Caution. You are affiliated with a Power considered hostile in this system.',
      'You are allied in this system.',
      'Allied territory confirmed. Local authorities are friendly.'
    ],
    ppMerits: [
      '450 Powerplay merits awarded.',
      'Merit telemetry updated: plus 450 merits for your Power.',
      'Commander, 450 merits credited to your Powerplay standing.'
    ],
    arrival: [
      'Arrived in Sol.',
      'Entered system Sol.',
      'Welcome to Sol, Commander.'
    ],
    shieldsOffline: [
      'Warning. Shields offline.',
      'Shield generator collapsed. Hull exposed.',
      'Caution. Shields down.'
    ],
    shieldsOnline: [
      'Shields online.',
      'Shield generator restored.',
      'Defensive shields back online, Commander.'
    ],
    hullIntegrity: [
      'Caution. Hull integrity down to 75 percent.',
      'Warning. Hull integrity at 50 percent.',
      'Warning. Hull critical at 25 percent. Disengage immediately.'
    ],
    heatWarning: [
      'Warning. Thermal overload.',
      'Caution. Ship temperature critical.',
      'Heat levels exceeding safe operating margins.'
    ],
    interdiction: [
      'Warning. Interdiction detected.',
      'Frame Shift Drive interdiction in progress.',
      'Alert. Vessel being interdicted.'
    ],
    fighterLost: [
      'Warning. Ship launched fighter destroyed.',
      'Fighter telemetry lost. Craft destroyed.',
      'Alert. Ship launched fighter eliminated.'
    ],
    targetWanted: [
      'Target wanted. Bounty 350 thousand credits.',
      'Warrant confirmed. Bounty 350 thousand credits.',
      'Scan complete. Target is wanted.'
    ],
    targetShieldsDown: [
      'Target shields offline.',
      'Hostile shields collapsed. Hull exposed.',
      'Target shield generator down.'
    ],
    lawAlert: [
      'Warning. Vessel legal status wanted.',
      'Caution. Illegal cargo detected in hold.',
      'Caution. Wanted passenger aboard.'
    ],
    onFootAlert: [
      'Caution. Extreme surface heat at 690 Kelvin. Surface gravity 1.6 G.',
      'Caution. Sub-zero surface temperature at 48 Kelvin. Low gravity 0.08 G.',
      'Warning. Suit oxygen reserves critically low.'
    ]
  };

  const list = samples[evKey];
  if (!list) return;
  const msg = pickCovasVariant(`test_${evKey}`, list);
  covasSpeakNow(msg);
}
window.testCovasTrigger = testCovasTrigger;

// =========================================================================
// LIVE EXOBIOLOGY GENETIC DIVERSITY DISTANCE TRACKER
// =========================================================================
function loadExoCoordsStore() {
  try {
    const raw = JSON.parse(localStorage.getItem('ed_exobio_sample_coords'));
    if (raw && typeof raw === 'object') return raw;
  } catch (e) {}
  return {};
}

let _exoCoordsStore = loadExoCoordsStore();

function saveExoCoordsStore() {
  try {
    localStorage.setItem('ed_exobio_sample_coords', JSON.stringify(_exoCoordsStore));
  } catch (e) {}
}

function covasHaversineMeters(lat1, lon1, lat2, lon2, radiusMeters) {
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * radiusMeters * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function covasBearingDeg(lat1, lon1, lat2, lon2) {
  const toRad = d => (d * Math.PI) / 180;
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
}

function updateExobioLiveDistance(activeOrganics, curSys, status, evCfg) {
  const activeKeys = new Set();
  const hasPos = status && ((Number(status.Flags || 0) & 2097152) !== 0) && status.Latitude !== undefined && status.Longitude !== undefined;
  const curLat = hasPos ? Number(status.Latitude) : null;
  const curLon = hasPos ? Number(status.Longitude) : null;
  const radius = hasPos ? Number(status.PlanetRadius || 1000000) : 1000000;

  let storeDirty = false;
  const uiList = [];

  (activeOrganics || []).forEach(o => {
    if (o.system !== curSys) return;
    const sKey = `${o.system}|${o.bodyId}|${o.species}`;
    activeKeys.add(sKey);

    let rec = _exoCoordsStore[sKey];
    if (!rec) {
      rec = { samples: 0, points: [], readyAnnouncedForSample: 0 };
      _exoCoordsStore[sKey] = rec;
      storeDirty = true;
    }

    const curSamples = Number(o.samples || 1);
    if (curSamples > rec.samples && hasPos) {
      rec.samples = curSamples;
      rec.points.push({ lat: curLat, lon: curLon });
      rec.readyAnnouncedForSample = 0;
      storeDirty = true;
    }

    const minReq = Number(o.minDistanceM || 500);
    let minDistFromAny = null;
    const pointVectors = [];
    if (hasPos && rec.points.length > 0) {
      rec.points.forEach((pt, pIdx) => {
        const d = covasHaversineMeters(pt.lat, pt.lon, curLat, curLon, radius);
        const brg = covasBearingDeg(curLat, curLon, pt.lat, pt.lon);
        pointVectors.push({
          idx: pIdx + 1,
          lat: pt.lat,
          lon: pt.lon,
          distM: Math.round(d),
          bearingDeg: Math.round(brg) % 360
        });
        minDistFromAny = minDistFromAny === null ? d : Math.min(minDistFromAny, d);
      });
    }

    const ready = minDistFromAny !== null && minDistFromAny >= minReq;
    if (ready && rec.readyAnnouncedForSample < curSamples) {
      rec.readyAnnouncedForSample = curSamples;
      storeDirty = true;
      if (evCfg.exoRangeReady) {
        const msg = pickCovasVariant('exo_range', [
          `Genetic diversity range reached for ${o.species}. Ready for next sample.`,
          `Sufficient separation achieved for ${o.species}. You may collect the next sample.`,
          `Commander, ${o.species} diversity threshold cleared. Next sample is ready.`
        ]);
        covasSpeak(msg, `exo_range_${sKey}_${curSamples}`, 15000, false, 'info');
      }
    }

    uiList.push({
      system: o.system,
      bodyId: o.bodyId,
      bodyName: o.bodyName || '',
      species: o.species,
      samples: curSamples,
      minDistanceM: minReq,
      currentDistM: minDistFromAny !== null ? Math.round(minDistFromAny) : null,
      ready,
      headingDeg: (status && status.Heading !== undefined) ? Number(status.Heading) : null,
      points: pointVectors
    });
  });

  Object.keys(_exoCoordsStore).forEach(k => {
    if (!activeKeys.has(k)) {
      delete _exoCoordsStore[k];
      storeDirty = true;
    }
  });

  if (storeDirty) saveExoCoordsStore();
  window.edExobioDistanceState = uiList;
}

// =========================================================================
// LIVE CAREER RECORD & CODEX EXTREME ALERT ENGINE (TODO-026 — 41 RECORDS)
// =========================================================================
const COVAS_CAREER_RECORD_DEFS = {
  furthestFromSol: { group: 'milestones', dir: 'max', kind: 'system', cumulative: false, label: 'furthest distance from Sol' },
  mostValuableSystem: { group: 'milestones', dir: 'max', kind: 'system', cumulative: true, label: 'most valuable star system' },
  highestCartoSystem: { group: 'milestones', dir: 'max', kind: 'system', cumulative: true, label: 'highest cartography value system' },
  highestExobioSystem: { group: 'milestones', dir: 'max', kind: 'system', cumulative: true, label: 'highest exobiology value system' },
  mostVisitedSystem: { group: 'milestones', dir: 'max', kind: 'system', cumulative: true, label: 'most visited system' },
  largestSystem: { group: 'milestones', dir: 'max', kind: 'system', cumulative: true, label: 'largest star system' },
  bestSingleExobio: { group: 'milestones', dir: 'max', kind: 'exobio', cumulative: false, label: 'highest single exobiology discovery' },

  highestGravityLandable: { group: 'extremes', dir: 'max', kind: 'body', label: 'highest landable gravity' },
  lowestGravityLandable: { group: 'extremes', dir: 'min', kind: 'body', label: 'lowest landable gravity' },
  highestGravityAny: { group: 'extremes', dir: 'max', kind: 'body', label: 'highest planetary gravity' },
  highestValueBody: { group: 'extremes', dir: 'max', kind: 'body', label: 'highest single body cartography value' },
  mostBioSignalsBody: { group: 'extremes', dir: 'max', kind: 'body', label: 'most biological signals on a single world' },
  hottestPlanet: { group: 'extremes', dir: 'max', kind: 'body', label: 'hottest planet' },
  coldestPlanet: { group: 'extremes', dir: 'min', kind: 'body', label: 'coldest planet' },
  hottestLandable: { group: 'extremes', dir: 'max', kind: 'body', label: 'hottest landable world' },
  coldestLandable: { group: 'extremes', dir: 'min', kind: 'body', label: 'coldest landable world' },
  highestPressure: { group: 'extremes', dir: 'max', kind: 'body', label: 'highest atmospheric pressure' },
  lowestPressure: { group: 'extremes', dir: 'min', kind: 'body', label: 'lowest atmospheric pressure' },
  largestPlanet: { group: 'extremes', dir: 'max', kind: 'body', label: 'largest planet radius' },
  smallestPlanet: { group: 'extremes', dir: 'min', kind: 'body', label: 'smallest planet radius' },
  mostMassivePlanet: { group: 'extremes', dir: 'max', kind: 'body', label: 'most massive planet' },
  fastestOrbit: { group: 'extremes', dir: 'min', kind: 'body', label: 'fastest orbital period' },
  fastestRotation: { group: 'extremes', dir: 'min', kind: 'body', label: 'fastest planetary rotation' },
  slowestRotation: { group: 'extremes', dir: 'max', kind: 'body', label: 'slowest planetary rotation' },
  mostEccentricOrbit: { group: 'extremes', dir: 'max', kind: 'body', label: 'most eccentric orbit' },
  highestAxialTilt: { group: 'extremes', dir: 'max', kind: 'body', label: 'highest axial tilt' },
  furthestBodyLS: { group: 'extremes', dir: 'max', kind: 'body', label: 'furthest body from arrival' },
  closestBodyLS: { group: 'extremes', dir: 'min', kind: 'body', label: 'closest planet to arrival' },
  largestRingSystem: { group: 'extremes', dir: 'max', kind: 'body', label: 'largest planetary ring system' },
  mostRingsBody: { group: 'extremes', dir: 'max', kind: 'body', label: 'most rings on a single body' },

  largestStar: { group: 'extremes', dir: 'max', kind: 'body', label: 'largest star radius' },
  smallestStar: { group: 'extremes', dir: 'min', kind: 'body', label: 'smallest star radius' },
  hottestStar: { group: 'extremes', dir: 'max', kind: 'body', label: 'hottest star surface' },
  coldestStar: { group: 'extremes', dir: 'min', kind: 'body', label: 'coldest star surface' },
  mostMassiveStar: { group: 'extremes', dir: 'max', kind: 'body', label: 'most massive star' },
  oldestStar: { group: 'extremes', dir: 'max', kind: 'body', label: 'oldest star' },
  youngestStar: { group: 'extremes', dir: 'min', kind: 'body', label: 'youngest star' },

  mostElwSystem: { group: 'extremes', dir: 'max', kind: 'system', cumulative: true, label: 'most Earth-like worlds in a system' },
  mostWwSystem: { group: 'extremes', dir: 'max', kind: 'system', cumulative: true, label: 'most water worlds in a system' },
  mostBioSystem: { group: 'extremes', dir: 'max', kind: 'system', cumulative: true, label: 'most biological signals in a system' },
  mostLandablesSystem: { group: 'extremes', dir: 'max', kind: 'system', cumulative: true, label: 'most landable worlds in a system' }
};

const COVAS_RECORD_SHADOW_PAIRS = {
  highestGravityAny: 'highestGravityLandable',
  hottestPlanet: 'hottestLandable',
  coldestPlanet: 'coldestLandable',
  highestCartoSystem: 'mostValuableSystem'
};

function covasFmtRecordValueSpeech(val, unit) {
  if (val === null || val === undefined) return '';
  const n = Number(val);
  if (Number.isNaN(n)) return String(val);
  if (unit === 'CR') return covasFmtCreditsSpeech(n);
  if (unit === 'G') return `${n.toFixed(2)} G`;
  if (unit === 'LY') return `${Math.round(n).toLocaleString()} light years`;
  if (unit === 'h') return `${n.toFixed(2)} hours`;
  if (unit === 'd') return `${n.toLocaleString()} days`;
  if (unit === 'ls') return `${Math.round(n).toLocaleString()} light seconds`;
  if (unit === 'km') return `${Math.round(n).toLocaleString()} kilometers`;
  if (unit === 'K') return `${Math.round(n).toLocaleString()} Kelvin`;
  if (unit === 'atm') return `${n < 0.01 ? n.toFixed(4) : n.toLocaleString()} atmospheres`;
  if (unit === 'e') return `eccentricity ${n.toFixed(3)}`;
  if (unit === '°') return `${n.toFixed(1)} degrees`;
  if (unit === 'EM') return `${n.toFixed(2)} Earth masses`;
  if (unit === 'SM') return `${n.toFixed(2)} solar masses`;
  if (unit === 'MY') return `${Math.round(n).toLocaleString()} million years`;
  if (unit === 'rings') return `${n} planetary rings`;
  if (unit === 'ELW') return `${n} Earth-like worlds`;
  if (unit === 'WW') return `${n} water worlds`;
  if (unit === 'worlds') return `${n} landable worlds`;
  if (unit === 'bodies') return `${n} orbital bodies`;
  if (unit === 'signals') return `${n} biological signals`;
  if (unit === 'visits') return `${n} visits`;
  return `${n.toLocaleString()} ${unit || ''}`.trim();
}

function extractCareerRecordSnapshot(recordsJson) {
  const snap = {};
  if (!recordsJson || !recordsJson.ok) return snap;
  const ms = recordsJson.milestones || {};
  const ex = recordsJson.extremes || {};

  Object.entries(COVAS_CAREER_RECORD_DEFS).forEach(([key, def]) => {
    const src = def.group === 'milestones' ? ms[key] : ex[key];
    if (src && src.value !== null && src.value !== undefined) {
      snap[key] = {
        value: Number(src.value),
        unit: src.unit || '',
        systemName: String(src.systemName || ''),
        bodyName: String(src.bodyName || ''),
        shortName: String(src.shortName || src.bodyName || ''),
        bodyType: String(src.bodyType || ''),
        species: String(src.species || '')
      };
    }
  });
  return snap;
}

function checkCovasCareerRecordsAsync(curSys, ledgerVersion, isBaselineOnly = false) {
  if (!ledgerVersion || ledgerVersion <= 0) return;
  if (_covasState.recordCheckInFlight) {
    _covasState.recordCheckQueued = true;
    return;
  }

  _covasState.recordCheckInFlight = true;
  _covasState.recordCheckQueued = false;

  fetch('/api/explorer/records')
    .then(res => (res.ok ? res.json() : null))
    .then(json => {
      if (!json || !json.ok) return;

      window.explorerRecordsCache = json;
      window.explorerRecordsVersion = Number(json.ledgerVersion || ledgerVersion);

      const nextSnap = extractCareerRecordSnapshot(json);
      const prevSnap = _covasState.recordBaseline;
      _covasState.recordBaseline = nextSnap;
      _covasState.lastRecordCheckVersion = Number(json.ledgerVersion || ledgerVersion);

      if (isBaselineOnly || !prevSnap) return;
      const evCfg = covasV2Config.events || {};
      if (!evCfg.newCareerRecord || !curSys || curSys === 'UNKNOWN') return;

      const curSysLow = curSys.trim().toLowerCase();
      const broken = [];

      Object.entries(COVAS_CAREER_RECORD_DEFS).forEach(([key, def]) => {
        const next = nextSnap[key];
        const prev = prevSnap[key];
        if (!next || Number.isNaN(next.value)) return;
        if (!next.systemName || next.systemName.trim().toLowerCase() !== curSysLow) return;

        let isNewRecord = false;
        if (!prev || Number.isNaN(prev.value)) {
          isNewRecord = Number(json.counts?.systemsVisited || 0) >= 3;
        } else if (def.dir === 'max') {
          isNewRecord = next.value > prev.value + 1e-6;
        } else {
          isNewRecord = next.value < prev.value - 1e-6;
        }

        if (!isNewRecord) return;

        if (def.cumulative && prev && prev.systemName && prev.systemName.trim().toLowerCase() === curSysLow) {
          return;
        }

        broken.push({ key, def, next });
      });

      if (broken.length === 0) return;

      const brokenKeySet = new Set(broken.map(b => b.key));
      const filtered = broken.filter(b => {
        const preferred = COVAS_RECORD_SHADOW_PAIRS[b.key];
        if (preferred && brokenKeySet.has(preferred)) {
          const prefEntry = broken.find(x => x.key === preferred);
          if (prefEntry && prefEntry.next.shortName === b.next.shortName) return false;
        }
        return true;
      });

      filtered.slice(0, 2).forEach(({ key, def, next }) => {
        const valSpoken = covasFmtRecordValueSpeech(next.value, next.unit);
        let msg = '';

        if (def.kind === 'exobio') {
          const sp = next.species || 'exobiology specimen';
          msg = pickCovasVariant(`crec_${key}`, [
            `New exobiology career record, Commander. ${sp} worth ${valSpoken}.`,
            `Personal Vista Genomics milestone logged: ${sp} at ${valSpoken}.`,
            `Commander, ${sp} sets your highest single exobiology payout at ${valSpoken}.`
          ]);
        } else if (def.kind === 'system') {
          msg = pickCovasVariant(`crec_${key}`, [
            `New career milestone achieved, Commander. ${def.label.charAt(0).toUpperCase() + def.label.slice(1)} at ${valSpoken}.`,
            `Personal exploration record broken: ${def.label}, measured at ${valSpoken}.`,
            `Commander, this system sets a new career record for ${def.label} at ${valSpoken}.`
          ]);
        } else {
          const label = next.shortName || next.bodyName || '';
          const isPrimarySame = !!label && label.trim().toLowerCase() === curSysLow;
          const subj = isPrimarySame
            ? (next.bodyType === 'Star' ? `the primary star of ${curSys}` : curSys)
            : `body ${label}`;
          msg = pickCovasVariant(`crec_${key}`, [
            `New career record logged, Commander. ${def.label.charAt(0).toUpperCase() + def.label.slice(1)} on ${subj}, measured at ${valSpoken}.`,
            `Personal Codex extreme achieved on ${subj}: ${def.label} at ${valSpoken}.`,
            `Commander, ${subj} sets your new career record for ${def.label}, at ${valSpoken}.`
          ]);
        }

        covasSpeak(msg, `crec_${key}_${curSysLow}_${next.shortName || 'sys'}`, 30000, false, 'info');
      });
    })
    .catch(() => {})
    .finally(() => {
      _covasState.recordCheckInFlight = false;
      if (_covasState.recordCheckQueued) {
        const latestExp = window.latestExplorerData;
        if (latestExp && Number(latestExp.ledgerVersion || 0) !== _covasState.lastRecordCheckVersion) {
          checkCovasCareerRecordsAsync(
            String(latestExp.systemName || curSys),
            Number(latestExp.ledgerVersion || 0),
            false
          );
        }
      }
    });
}

// =========================================================================
// MAIN COVAS 5.1 ENGINE (51 TRIGGERS — CALLED ON EVERY TELEMETRY POLL)
// =========================================================================
function formatShipTitleForSpeech(rawName) {
  const s = String(rawName || '').trim();
  if (!s) return '';
  if (s === s.toUpperCase() && /[A-Z]{3,}/.test(s)) {
    return s.toLowerCase().replace(/(^|[\s\-'])([a-z])/g, (m, sep, ch) => sep + ch.toUpperCase());
  }
  return s;
}

function buildCovasStartupBriefingText(payload) {
  const p = payload || (typeof latestTelemetryPayload !== 'undefined' ? latestTelemetryPayload : null) || {};
  const j = p.journal || {};
  const status = p.status || {};
  const exp = p.explorer || window.latestExplorerData || {};
  const opts = { ...COVAS_V4_DEFAULTS.startupOptions, ...(covasV2Config.startupOptions || {}) };

  const cmdrRaw = String(j.cmdrName || '').trim();
  const cmdrSpoken = cmdrRaw ? `Commander ${formatShipTitleForSpeech(cmdrRaw)}` : 'Commander';

  const hr = new Date().getHours();
  let timeGreet = `Welcome back, ${cmdrSpoken}.`;
  if (hr >= 5 && hr < 12) timeGreet = `Good morning, ${cmdrSpoken}.`;
  else if (hr >= 12 && hr < 18) timeGreet = `Good afternoon, ${cmdrSpoken}.`;
  else if (hr >= 18 && hr < 24) timeGreet = `Good evening, ${cmdrSpoken}.`;

  const intro = pickCovasVariant('startup_greet', [
    `${timeGreet} Command Center online.`,
    `Command Center online. ${timeGreet}`,
    `${timeGreet} Flight telemetry synchronized.`
  ]);

  const parts = [intro];

  if (opts.includeLocation) {
    const curSys = String(exp.systemName || j.currentSystem || '').trim();
    const hasValidSys = !!(curSys && curSys.toUpperCase() !== 'UNKNOWN' && curSys.toUpperCase() !== 'UNKNOWN SYSTEM');
    const fl1 = Number(status.Flags || 0);
    const fl2 = Number(status.Flags2 || 0);
    const isDocked = !!(j.isDocked || (fl1 & 1) !== 0);
    const isOnFootInStation = (fl2 & (8 | 8192 | 16384)) !== 0;
    const isLandedOrSurface = ((fl1 & (2 | 67108864)) !== 0) || ((fl2 & 16) !== 0);
    const stationName = String(j.currentStation || status.StationName || '').trim();
    const bodyName = String(status.BodyName || j.currentBody?.bodyName || '').trim();

    if (hasValidSys) {
      if (isOnFootInStation && stationName) {
        parts.push(`You are currently on the concourse at ${stationName} in ${curSys}.`);
      } else if (isDocked && stationName) {
        parts.push(`You are currently docked at ${stationName} in ${curSys}.`);
      } else if (isLandedOrSurface && bodyName && bodyName.toLowerCase() !== curSys.toLowerCase()) {
        const shortBody = bodyName.toLowerCase().startsWith(curSys.toLowerCase() + ' ')
          ? bodyName.slice(curSys.length + 1).trim()
          : bodyName;
        parts.push(`You are currently stationed on body ${shortBody} in ${curSys}.`);
      } else {
        parts.push(`Current position: ${curSys} system.`);
      }
    }
  }

  if (opts.includeShip) {
    const model = String(j.shipModel || '').trim();
    const name = formatShipTitleForSpeech(j.shipName || '');
    if (model && name) {
      parts.push(`Active vessel: ${model}, ${name}.`);
    } else if (model) {
      parts.push(`Active vessel: ${model}.`);
    } else if (name) {
      parts.push(`Active vessel: ${name}.`);
    }
  }

  if (opts.includeMissions) {
    const missions = Array.isArray(j.activeMissions) ? j.activeMissions : [];
    const mCnt = Number(j.activeMissionCount ?? missions.length ?? 0);
    if (mCnt === 0) {
      parts.push('No active missions on the board.');
    } else if (mCnt === 1) {
      const m0 = missions[0] || {};
      const curSysLow = String(exp.systemName || j.currentSystem || '').trim().toLowerCase();
      const dest = String(m0.destinationSystem || '').trim();
      const destBit = (dest && dest.toLowerCase() !== curSysLow) ? ` bound for ${dest}` : '';
      parts.push(`You have 1 active mission${destBit}.`);
    } else {
      const uniqueDests = Array.from(new Set(missions.map(m => String(m.destinationSystem || '').trim()).filter(Boolean)));
      const destBit = (uniqueDests.length === 1) ? `, all bound for ${uniqueDests[0]}` : '';
      parts.push(`You have ${mCnt} active missions logged${destBit}.`);
    }
  }

  if (opts.includeUnsoldData) {
    const unsoldCarto = Number(exp.totals?.unsoldCarto || 0);
    const unsoldExo = Number(exp.organics?.totalEffectiveValue || exp.organics?.totalFirstValue || 0);
    const totalUnsold = unsoldCarto + unsoldExo;
    if (totalUnsold >= 1000000) {
      parts.push(`Advisory: you are carrying ${covasFmtCreditsSpeech(totalUnsold)} in unsold exploration data.`);
    }
  }

  parts.push(pickCovasVariant('startup_close', [
    'All systems nominal.',
    'Standing by.',
    'Ready for departure.'
  ]));

  return parts.join(' ');
}

window.ED_COVAS_CORE_PHRASES = [
  'Warning. Shields offline.',
  'Shield generator collapsed. Hull exposed.',
  'Caution. Shields down.',
  'Shields online.',
  'Shield generator restored.',
  'Warning. Thermal overload.',
  'Caution. Ship temperature critical.',
  'Warning. Interdiction detected.',
  'Frame Shift Drive interdiction in progress.',
  'Warning. Main fuel reserves below twenty percent.',
  'Target shields offline.',
  'Hostile shields collapsed. Hull exposed.',
  'Warning. Ship launched fighter destroyed.',
  'Cargo hold out of limpets, Commander.',
  'Warning. Vessel legal status wanted.',
  'Systems powering down. Fly safe.'
];

window.covasPrepareTextForTts = prepareTextForTts;

function prepareCovasStartupBriefing(payload = null) {
  const evCfg = covasV2Config.events || {};
  if (!covasV2Config.enabled || !evCfg.startupBriefing || isCovasPopoutMuted()) {
    window._covasPrewarmedStartupText = '';
    return null;
  }
  const rawText = buildCovasStartupBriefingText(payload);
  window._covasPrewarmedStartupText = rawText;
  return { rawText, ttsText: prepareTextForTts(rawText) };
}
window.prepareCovasStartupBriefing = prepareCovasStartupBriefing;

function speakCovasStartupBriefing(payload = null) {
  const msg = buildCovasStartupBriefingText(payload);
  covasSpeakNow(msg, 'info');
}
window.speakCovasStartupBriefing = speakCovasStartupBriefing;

function covasIsStarScoopable(starClass) {
  if (!starClass) return null;
  const primary = String(starClass).trim().split('_')[0].toUpperCase();
  return ['O', 'B', 'A', 'F', 'G', 'K', 'M'].includes(primary);
}

function covasGetBoostStarType(starClass) {
  if (!starClass) return null;
  const primary = String(starClass).trim().split('_')[0].toUpperCase();
  if (primary === 'N') return 'neutron';
  if (primary === 'D' || /^D[A-Z0-9]*$/.test(primary)) return 'whitedwarf';
  return null;
}

function getRouteContext(navData, curSys) {
  if (!navData || !Array.isArray(navData.Route) || navData.Route.length === 0) {
    return { nextHop: null, streak: 0, jumpsLeft: -1, destination: null };
  }
  const route = navData.Route;
  const idx = route.findIndex(x => x.StarSystem && x.StarSystem.toLowerCase() === curSys.toLowerCase());
  if (idx < 0) {
    return { nextHop: null, streak: 0, jumpsLeft: -1, destination: route[route.length - 1] || null };
  }
  const jumpsLeft = (route.length - 1) - idx;
  const nextHop = idx < route.length - 1 ? route[idx + 1] : null;
  let streak = 0;
  for (let i = idx + 1; i < route.length; i++) {
    const hop = route[i];
    if (hop && hop.StarClass && covasIsStarScoopable(hop.StarClass) === false) {
      streak++;
    } else {
      break;
    }
  }
  return { nextHop, streak, jumpsLeft, destination: route[route.length - 1] || null };
}

function getHullThresholdBucket(pct) {
  const p = Number(pct ?? 100);
  if (p <= 25) return 25;
  if (p <= 50) return 50;
  if (p <= 75) return 75;
  return 100;
}

function findMatchingBody(bodies, bodyId, bodyName) {
  if (!Array.isArray(bodies) || bodies.length === 0) return null;
  if (bodyId !== null && bodyId !== undefined && bodyId !== '') {
    const byId = bodies.find(b => Number(b.bodyId) === Number(bodyId));
    if (byId) return byId;
  }
  const clean = String(bodyName || '').trim().toLowerCase();
  if (!clean) return null;
  return bodies.find(b =>
    String(b.name || '').trim().toLowerCase() === clean ||
    String(b.shortName || '').trim().toLowerCase() === clean
  ) || null;
}

function resetSystemBodyTrackers() {
  _covasState.seenCartoBodies.clear();
  _covasState.seenHighBioBodies.clear();
  _covasState.seenAnyBioBodies.clear();
  _covasState.seenThargoidBodies.clear();
  _covasState.seenGuardianBodies.clear();
  _covasState.seenGeoMiningBodies.clear();
  _covasState.seenNotableBodies.clear();
  _covasState.seenNspSignals.clear();
  _covasState.seenGuardianSpaceSignals.clear();
  _covasState.seenThargoidSpaceSignals.clear();
  _covasState.seenLoreSpaceSignals.clear();
  _covasState.seenRingHotspots.clear();
  _covasState.seenMapped.clear();
  _covasState.seenConfirmedGenuses.clear();
  _covasState.seenBioCompleteBodies.clear();
  _covasState.announcedFootfallBodies.clear();
  _covasState.seenHge.clear();
  _covasState.announcedHighGBodies.clear();
  _covasState.announcedOnFootEnvBodies.clear();
}

function runCovasV3Engine(payload) {
  if (!payload) return;
  const j = payload.journal || {};
  const status = payload.status || {};
  const cargo = payload.cargo || null;
  const exp = payload.explorer || {};
  const law = (typeof normalizeShipLaw === 'function') ? normalizeShipLaw(payload.shipLaw, status) : (payload.shipLaw || {});
  const navData = payload.navRoute || null;
  const evCfg = covasV2Config.events || {};

  const curSys = String(exp.systemName || j.currentSystem || 'UNKNOWN');
  const bodies = Array.isArray(exp.bodies) ? exp.bodies : [];
  const signals = Array.isArray(exp.signals) ? exp.signals : [];
  const org = exp.organics || { active: [], completed: [] };
  const flags = Number(status.Flags || 0);
  const flags2 = Number(status.Flags2 || 0);
  const comms = Array.isArray(j.recentComms) ? j.recentComms : [];
  const target = j.target || {};
  const shipHullPct = Number(j.shipHull ?? 100);
  const limpetCount = getLimpetCountFromCargo(cargo);
  const hasLimpetCtrl = !!j.hasLimpetController;
  const scanSuppressed = covasIsScanAdviceSuppressed(exp);

  const isDockedNow = (flags & 1) !== 0;
  const isOnFoot = (flags2 & 1) !== 0;
  const isOnFootPlanet = isOnFoot && ((flags2 & 16) !== 0);
  const isLowO2 = isOnFoot && (((flags2 & 64) !== 0) || (status.Oxygen !== undefined && Number(status.Oxygen) > 0 && Number(status.Oxygen) < 0.25));
  const isLowHealth = isOnFoot && (((flags2 & 128) !== 0) || (status.Health !== undefined && Number(status.Health) > 0 && Number(status.Health) < 0.35));
  const isCold = isOnFootPlanet && ((flags2 & 256) !== 0);
  const isHot = isOnFootPlanet && ((flags2 & 512) !== 0);
  const isVeryCold = isOnFootPlanet && ((flags2 & 1024) !== 0);
  const isVeryHot = isOnFootPlanet && ((flags2 & 2048) !== 0);
  const onFootShieldsUp = isOnFoot && ((flags & 8) !== 0);

  let fuelPct = 100;
  if (status.Fuel && status.Fuel.FuelMain !== undefined) {
    const curF = Number(status.Fuel.FuelMain || 0);
    const maxF = (j.latestLoadout && j.latestLoadout.FuelCapacity && j.latestLoadout.FuelCapacity.Main)
      || [2, 4, 8, 16, 32, 64, 128, 256].find(v => v >= curF) || curF || 1;
    fuelPct = (curF / maxF) * 100;
  }

  const anyWanted = !!(law.localAuthorityWanted || law.localPowerWanted || law.pilotsFedWanted);
  const illegalCargo = !!law.illegalCargo;
  const wantedPax = !!law.wantedPassenger;
  const isOverheating = (flags & 1048576) !== 0;
  const isBeingInterdicted = (flags & 8388608) !== 0;

  const routeCtx = getRouteContext(navData, curSys);
  const { nextHop, streak: nonScoopStreak, jumpsLeft, destination } = routeCtx;
  const openHighValCount = scanSuppressed ? 0 : bodies.filter(b => b.scanAdvice && (b.scanAdvice.needsMap || b.scanAdvice.needsBio)).length;
  const doneHighValCount = scanSuppressed ? 0 : bodies.filter(b => b.scanAdvice && b.scanAdvice.done).length;

  if (_covasState.initialized) {
    updateExobioLiveDistance(org.active || [], curSys, status, evCfg);
  }

  // --- SILENT BASELINE SNAPSHOT ON FIRST POLL (NO STARTUP SPAM) ---
  if (!_covasState.initialized) {
    _covasState.initialized = true;
    _covasState.lastSystem = curSys;
    _covasState.lastSystemArrivalWallMs = Date.now();
    _covasState.standingEvaluatedSys = curSys;
    _covasState.lastHonkTs = exp.lastHonk?.timestamp || j.lastHonk?.timestamp || '';
    _covasState.lastNavBeaconTs = j.lastNavBeaconScan?.timestamp || '';
    _covasState.lastDockingPadTs = j.lastDockingGranted?.timestamp || '';
    _covasState.lastCodexTs = j.lastCodexDiscovery?.timestamp || '';
    _covasState.lastMeritsTs = j.lastMeritsEvent?.timestamp || '';
    _covasState.lastMatFullTs = j.lastMaterialFull?.timestamp || '';
    _covasState.lastProspectedTs = j.mining?.lastProspected?.timestamp || '';
    const initDm = j.trade?.dockedMarket;
    _covasState.lastDockProfitKey = (initDm && initDm.isDocked && initDm.source !== 'none')
      ? `${initDm.marketId || initDm.stationName}|${initDm.source}`
      : '';
    const initBm = typeof window.evaluateTradeRouteBetterMargin === 'function' ? window.evaluateTradeRouteBetterMargin(payload) : null;
    _covasState.lastBetterMarginKey = initBm ? initBm.alertKey : '';
    _covasState.seenTradeRunIds.clear();
    (j.trade?.recentRuns || []).forEach(r => { if (r && r.runId) _covasState.seenTradeRunIds.add(r.runId); });
    _covasState.lastVicinityTs = j.lastVicinity?.timestamp || '';
    _covasState.lastFootfallTs = j.lastFootfallEvent?.timestamp || '';
    _covasState.lastNextJumpWarnKey = nextHop ? `${curSys}|${nextHop.StarSystem}` : '';
    _covasState.lastFuelTrapKey = (nextHop && nonScoopStreak >= 3) ? `${curSys}|${nonScoopStreak}|${nextHop.StarSystem}` : '';
    _covasState.lastRouteFinalKey = (jumpsLeft === 1 && nextHop) ? `${curSys}|${nextHop.StarSystem}` : '';
    _covasState.lastRouteDestKey = (jumpsLeft === 0 && destination) ? `${curSys}|${destination.StarSystem}` : '';
    const tInitId = target.locked
      ? (Number(target.uid || 0) > 0 ? `uid:${target.uid}` : `${target.ship}|${target.pilotName}|${target.faction}`)
      : '';
    _covasState.lastTargetKey = tInitId;
    _covasState.lastTargetShieldKey = tInitId;
    _covasState.targetHadShields = !!(target.locked && target.shield !== null && target.shield !== undefined && Number(target.shield) > 0);
    _covasState.targetShieldDownAnnounced = !!(target.locked && target.shield !== null && target.shield !== undefined && Number(target.shield) <= 0);
    _covasState.lastHullThreshold = getHullThresholdBucket(shipHullPct);
    _covasState.announcedUnregSys = (!exp.isPopulated && exp.systemUnregistered) ? curSys : '';
    _covasState.announcedAllFound = !!exp.allBodiesFound;
    _covasState.hadOpenHighValue = openHighValCount > 0;
    _covasState.announcedSysHighValDone = openHighValCount === 0;
    _covasState.highGAnnounced = (flags & 2097152) !== 0;
    if ((flags & 2097152) !== 0) {
      const initBodyName = status.BodyName || j.currentBody?.bodyName || '';
      const initBody = findMatchingBody(bodies, j.currentBody?.bodyId ?? null, initBodyName);
      const initKey = initBody ? `${curSys}|${initBody.bodyId}` : (initBodyName ? `${curSys}|${initBodyName.toLowerCase()}` : '');
      if (initKey) _covasState.announcedHighGBodies.add(initKey);
    }
    _covasState.prevLimpetCount = limpetCount;
    _covasState.prevFlags = flags;
    _covasState.prevFlags2 = flags2;
    _covasState.prevOverheating = isOverheating;
    _covasState.prevBeingInterdicted = isBeingInterdicted;
    _covasState.prevFuelLow = fuelPct < 20;
    _covasState.prevWanted = anyWanted;
    _covasState.prevIllegalCargo = illegalCargo;
    _covasState.prevWantedPax = wantedPax;
    _covasState.prevOnFootPlanet = isOnFootPlanet;
    if (isOnFootPlanet) {
      const ofName = status.BodyName || j.currentBody?.bodyName || '';
      const ofBody = findMatchingBody(bodies, j.currentBody?.bodyId ?? null, ofName);
      const ofKey = ofBody ? `${curSys}|${ofBody.bodyId}` : (ofName ? `${curSys}|${ofName.toLowerCase()}` : '');
      if (ofKey) _covasState.announcedOnFootEnvBodies.add(ofKey);
    }
    _covasState.prevLowO2 = isLowO2;
    _covasState.prevLowHealth = isLowHealth;
    _covasState.prevVeryHot = isVeryHot;
    _covasState.prevVeryCold = isVeryCold;
    _covasState.prevOnFootShieldsUp = onFootShieldsUp;
    _covasState.lastCommTs = comms.length > 0 ? (comms[0].timestamp || '') : '';

    bodies.forEach(b => {
      const bKey = `${curSys}|${b.bodyId}`;
      const adv = b.scanAdvice || {};
      if (adv.needsMap) _covasState.seenCartoBodies.add(bKey);
      if (adv.highBio) _covasState.seenHighBioBodies.add(bKey);
      if (Number(b.bioSignals || 0) > 0) _covasState.seenAnyBioBodies.add(bKey);
      if (Number(b.thargoidSignals || 0) > 0) _covasState.seenThargoidBodies.add(bKey);
      if (Number(b.guardianSignals || 0) > 0) _covasState.seenGuardianBodies.add(bKey);
      if (Number(b.miningSignals || 0) > 0 || Number(b.geoSignals || 0) > 0) _covasState.seenGeoMiningBodies.add(bKey);
      if (Array.isArray(b.notable) && b.notable.length > 0) _covasState.seenNotableBodies.add(bKey);
      if (Array.isArray(b.ringHotspots)) {
        b.ringHotspots.forEach(h => _covasState.seenRingHotspots.add(`${bKey}|${String(h.name || '').toLowerCase()}`));
      }
      if (b.mappedByCmdr) _covasState.seenMapped.add(bKey);
      if (Array.isArray(b.genuses) && b.genuses.length > 0) _covasState.seenConfirmedGenuses.add(bKey);
      if (b.bioProgress && b.bioProgress.total > 0 && b.bioProgress.complete) _covasState.seenBioCompleteBodies.add(bKey);
    });
    signals.forEach(s => {
      if (s.isHGE) _covasState.seenHge.add(`${curSys}|${s.name}|${s.timestamp || ''}`);
      if (s.isNSP || /notable stellar phenomena/i.test(String(s.name || ''))) _covasState.seenNspSignals.add(`${curSys}|${s.name}`);
      if (s.category === 'GUARDIAN' || s.isGuardian) _covasState.seenGuardianSpaceSignals.add(`${curSys}|${s.name}`);
      if (s.category === 'THARGOID') _covasState.seenThargoidSpaceSignals.add(`${curSys}|${/titan/i.test(s.name) ? 'titan' : (/conflict zone/i.test(s.name) ? 'axcz' : 'nhss')}`);
      if (s.category === 'LORE' || s.isLore) _covasState.seenLoreSpaceSignals.add(`${curSys}|${s.name}`);
    });
    (org.active || []).forEach(o => _covasState.seenSamples.set(`${o.system}|${o.bodyId}|${o.species}`, Number(o.samples || 1)));
    (org.completed || []).forEach(o => _covasState.seenSamples.set(`${o.system}|${o.bodyId}|${o.species}`, 3));
    updateExobioLiveDistance(org.active || [], curSys, status, { exoRangeReady: false });

    if (Number(exp.ledgerVersion || 0) > 0) {
      checkCovasCareerRecordsAsync(curSys, Number(exp.ledgerVersion), true);
    }

    if (evCfg.startupBriefing && !_covasState.startupBriefingSpoken && curSys && curSys !== 'UNKNOWN') {
      _covasState.startupBriefingSpoken = true;
      const pre = window._covasPrewarmedStartupText || '';
      window._covasPrewarmedStartupText = '';
      const briefMsg = pre || buildCovasStartupBriefingText(payload);
      setTimeout(() => covasSpeak(briefMsg, 'startup_briefing', 60000, false, 'info'), pre ? 90 : 350);
    }
    return;
  }

  if (evCfg.startupBriefing && !_covasState.startupBriefingSpoken && curSys && curSys !== 'UNKNOWN') {
    _covasState.startupBriefingSpoken = true;
    const pre = window._covasPrewarmedStartupText || '';
    window._covasPrewarmedStartupText = '';
    const briefMsg = pre || buildCovasStartupBriefingText(payload);
    covasSpeak(briefMsg, 'startup_briefing', 60000, false, 'info');
  }

  const liveLedgerVer = Number(exp.ledgerVersion || 0);
  if (liveLedgerVer > 0 && liveLedgerVer !== _covasState.lastRecordCheckVersion) {
    checkCovasCareerRecordsAsync(curSys, liveLedgerVer, !_covasState.recordBaseline);
  }

  // 1. SYSTEM CHANGE / ARRIVAL / VISIT COUNT / BOOST STAR / NON-SCOOPABLE / STANDING / ROUTE DEST
  if (curSys !== 'UNKNOWN' && curSys !== _covasState.lastSystem) {
    _covasState.lastSystem = curSys;
    _covasState.lastSystemArrivalWallMs = Date.now();
    _covasState.standingEvaluatedSys = '';
    resetSystemBodyTrackers();
    _covasState.announcedAllFound = !!exp.allBodiesFound;
    _covasState.hadOpenHighValue = false;
    _covasState.announcedSysHighValDone = false;
    _covasState.highGAnnounced = false;
    _covasState.announcedUnregSys = '';

    bodies.forEach(b => {
      const bKey = `${curSys}|${b.bodyId}`;
      const adv = b.scanAdvice || {};
      if (adv.needsMap) _covasState.seenCartoBodies.add(bKey);
      if (adv.highBio) _covasState.seenHighBioBodies.add(bKey);
      if (Number(b.bioSignals || 0) > 0) _covasState.seenAnyBioBodies.add(bKey);
      if (Number(b.thargoidSignals || 0) > 0) _covasState.seenThargoidBodies.add(bKey);
      if (Number(b.guardianSignals || 0) > 0) _covasState.seenGuardianBodies.add(bKey);
      if (Number(b.miningSignals || 0) > 0 || Number(b.geoSignals || 0) > 0) _covasState.seenGeoMiningBodies.add(bKey);
      if (Array.isArray(b.notable) && b.notable.length > 0) _covasState.seenNotableBodies.add(bKey);
      if (Array.isArray(b.ringHotspots)) {
        b.ringHotspots.forEach(h => _covasState.seenRingHotspots.add(`${bKey}|${String(h.name || '').toLowerCase()}`));
      }
      if (b.mappedByCmdr) _covasState.seenMapped.add(bKey);
      if (Array.isArray(b.genuses) && b.genuses.length > 0) _covasState.seenConfirmedGenuses.add(bKey);
      if (b.bioProgress && b.bioProgress.total > 0 && b.bioProgress.complete) _covasState.seenBioCompleteBodies.add(bKey);
    });

    const starClass = exp.starClass || j.starClass || '';
    const scoop = starClass ? covasIsStarScoopable(starClass) : true;
    const boostType = starClass ? covasGetBoostStarType(starClass) : null;

    if (evCfg.arrival) {
      const arrMsg = pickCovasVariant('arrival', [
        `Arrived in ${curSys}.`,
        `Entered system ${curSys}.`,
        `Welcome to ${curSys}, Commander.`
      ]);
      covasSpeak(arrMsg, 'arrival', 6000, false, 'info');
    }

    if (evCfg.routeComplete && jumpsLeft === 0 && destination) {
      const destKey = `${curSys}|${destination.StarSystem}`;
      if (destKey !== _covasState.lastRouteDestKey) {
        _covasState.lastRouteDestKey = destKey;
        const rdMsg = pickCovasVariant('route_dest', [
          `Route destination reached: ${curSys}.`,
          `Plotted course complete. Welcome to ${curSys}, Commander.`,
          `Final waypoint arrived: ${curSys}.`
        ]);
        covasSpeak(rdMsg, `rd_${destKey}`, 20000, false, 'info');
      }
    }

    if (evCfg.firstVisit) {
      const visits = Number(exp.visitCount || 1);
      if (visits <= 1) {
        const fvMsg = pickCovasVariant('first_visit_1', [
          'This is your first recorded visit to this system.',
          'Commander, this is your first visit to this star system.',
          'New system logged. First visit on record.'
        ]);
        covasSpeak(fvMsg, `fv_${curSys}`, 20000, false, 'info');
      } else {
        const ord = formatOrdinal(visits);
        const rvMsg = pickCovasVariant('first_visit_n', [
          `You have visited this system for the ${ord} time.`,
          `Welcome back, Commander. This is your ${ord} recorded visit to this system.`,
          `System visit number ${visits} logged, Commander.`
        ]);
        covasSpeak(rvMsg, `fv_${curSys}`, 20000, false, 'info');
      }
    }

    let announcedBoostNow = false;
    if (evCfg.boostStar && boostType) {
      announcedBoostNow = true;
      if (boostType === 'neutron') {
        const nMsg = pickCovasVariant('boost_neutron', [
          'Neutron star ahead. Frame Shift Drive supercharge available.',
          'Supercharge capable neutron star on arrival. Verify fuel reserves before boosting.',
          'Commander, neutron star primary detected. Jet cone boost available.'
        ]);
        covasSpeak(nMsg, `boost_${curSys}`, 12000, false, 'info');
      } else {
        const wdMsg = pickCovasVariant('boost_wd', [
          'White dwarf detected. Extreme exclusion zone. Approach jet cones with caution.',
          'Caution. White dwarf primary star. Supercharge available, mind the wide exclusion zone.',
          'Warning. White dwarf arrival. Maintain safe distance from the exclusion zone.'
        ]);
        covasSpeak(wdMsg, `boost_${curSys}`, 12000, false, 'warn');
      }
    }

    if (!announcedBoostNow && evCfg.nonScoopable && starClass && scoop === false) {
      const nsMsg = pickCovasVariant('non_scoop', [
        `Warning. Main star class ${starClass} is non-scoopable.`,
        `Caution. Class ${starClass} primary star cannot be fuel scooped.`,
        `Non-scoopable star detected, class ${starClass}. Monitor fuel reserves.`
      ]);
      covasSpeak(nsMsg, 'non_scoop', 10000, false, 'warn');
    }

  }

  // 1b. BUG-055: Deferred & Journal-verified system standing check (prevents stale pre-jump Status.json Hostile/Allied)
  if (curSys !== 'UNKNOWN' && _covasState.standingEvaluatedSys !== curSys) {
    const ctrlPower = String(j.controllingPower || '').trim();
    const ownPower = String(j.ppPower || '').trim();
    const hasRivalPower = !!(ctrlPower && ownPower && ctrlPower.toLowerCase() !== ownPower.toLowerCase());
    const hasCtrlFaction = !!(j.faction && j.faction !== '---');
    const facStand = String(j.controllingFactionStanding || '');
    const legal = String(status.LegalState || 'Clean');

    const statusTsMs = status && status.timestamp ? (Date.parse(status.timestamp) || 0) : 0;
    const sysTsMs = j.lastSystemTs ? (Date.parse(j.lastSystemTs) || 0) : 0;
    const statusFreshAfterJump = !!(sysTsMs > 0 && statusTsMs > sysTsMs);
    const settleElapsed = (Date.now() - (_covasState.lastSystemArrivalWallMs || 0)) >= 2000;

    // Wait briefly for Status.json to catch up to FSDJump when the new system has a rival Power
    const readyToEvaluate = !hasRivalPower || statusFreshAfterJump || settleElapsed;

    if (readyToEvaluate) {
      _covasState.standingEvaluatedSys = curSys;
      if (evCfg.systemStanding) {
        if (hasRivalPower && legal === 'Hostile') {
          const hostMsg = pickCovasVariant('pp_hostile', [
            'Caution. You are affiliated with a Power considered hostile in this system.',
            'Advisory. This system is controlled by a hostile Powerplay faction.',
            'Warning. Hostile Power territory detected. Exercise caution around local patrols.'
          ]);
          covasSpeak(hostMsg, `pp_host_${curSys}`, 20000, false, 'warn');
        } else if (hasCtrlFaction && facStand === 'Hostile') {
          const facHostMsg = pickCovasVariant('fac_hostile', [
            'Caution. The controlling faction in this system considers you hostile.',
            'Warning. Local system authorities are hostile to your vessel.'
          ]);
          covasSpeak(facHostMsg, `fac_host_${curSys}`, 20000, false, 'warn');
        } else if (hasCtrlFaction && facStand === 'Allied') {
          const allyMsg = pickCovasVariant('sys_allied', [
            'You are allied in this system.',
            'Commander, you hold allied standing with the controlling faction here.',
            'Allied territory confirmed. Local authorities are friendly.'
          ]);
          covasSpeak(allyMsg, `ally_${curSys}`, 20000, false, 'info');
        }
      }
    }
  }

  // 2. UNREGISTERED SYSTEM WITH UNIVERSAL CARTOGRAPHICS
  if (evCfg.unregisteredSys && !exp.isPopulated && exp.systemUnregistered && curSys !== 'UNKNOWN' && _covasState.announcedUnregSys !== curSys) {
    _covasState.announcedUnregSys = curSys;
    const ucMsg = pickCovasVariant('unreg_uc', [
      'Commander, this system is not yet registered with Universal Cartographics.',
      'Uncharted system detected. No prior Universal Cartographics claim on record.',
      'First discovery opportunity. This system is unregistered with Universal Cartographics.'
    ]);
    covasSpeak(ucMsg, `uc_${curSys}`, 30000, false, 'info');
  }

  // 3. DISCOVERY SCANNER BODY COUNT
  const dScan = exp.lastHonk || j.lastHonk || null;
  if (dScan && dScan.timestamp && dScan.timestamp > _covasState.lastHonkTs) {
    _covasState.lastHonkTs = dScan.timestamp;
    if (evCfg.honkCount && Number(dScan.bodyCount || 0) > 0) {
      const cnt = Number(dScan.bodyCount);
      const prog = Number(dScan.progress ?? exp.fssProgress ?? 0);
      const accounted = Number(dScan.accountedCount ?? exp.accountedCount ?? exp.discoveredCount ?? bodies.length ?? 0);
      const unid = dScan.unidentifiedCount !== undefined
        ? Number(dScan.unidentifiedCount)
        : ((prog >= 100 || exp.allBodiesFound) ? 0 : Math.max(0, cnt - accounted));
      const allAccounted = !!dScan.allAccountedFor || prog >= 100 || (cnt > 0 && unid === 0);

      if (allAccounted) {
        _covasState.announcedAllFound = true;
        const hMsg = pickCovasVariant('discovery_scan_complete', [
          `Discovery scan complete. All ${cnt} ${cnt === 1 ? 'body' : 'bodies'} accounted for.`,
          `All ${cnt} orbital ${cnt === 1 ? 'body' : 'bodies'} accounted for.`
        ]);
        covasSpeak(hMsg, `dscan_${dScan.timestamp}`, 4000, false, 'info');
      } else {
        const hMsg = pickCovasVariant('discovery_scan', [
          `Discovery scan complete. ${cnt} ${cnt === 1 ? 'body' : 'bodies'}, ${unid} unidentified.`,
          `System scan complete. ${cnt} ${cnt === 1 ? 'body' : 'bodies'}, ${unid} remaining.`
        ]);
        covasSpeak(hMsg, `dscan_${dScan.timestamp}`, 4000, false, 'info');
      }
    }
  }

  // 4. NAV BEACON SCANNED + GENERAL SYSTEM INFO
  const navBcn = j.lastNavBeaconScan || null;
  if (navBcn && navBcn.timestamp && navBcn.timestamp > _covasState.lastNavBeaconTs) {
    _covasState.lastNavBeaconTs = navBcn.timestamp;
    if (evCfg.navBeaconScan) {
      const cnt = Number(navBcn.numBodies || exp.bodyCount || bodies.length || 0);
      const alg = (exp.systemAllegiance && exp.systemAllegiance !== '---') ? exp.systemAllegiance : (j.allegiance && j.allegiance !== '---' ? j.allegiance : 'Independent');
      const sec = String(exp.systemSecurity || j.sysSec || 'unknown security').replace(/\s*security$/i, '').trim();
      const st = String(exp.systemState || j.state || 'None');
      const stPhrase = st && st !== 'None' && st !== '---' ? `, state ${st}` : '';
      const nbMsg = pickCovasVariant('nav_beacon', [
        `Navigation beacon scanned. ${cnt} ${cnt === 1 ? 'body' : 'bodies'} on record. ${alg}, ${sec} security${stPhrase}.`,
        `Nav beacon data acquired. System contains ${cnt} ${cnt === 1 ? 'body' : 'bodies'} under ${alg} jurisdiction, ${sec} security${stPhrase}.`,
        `Beacon telemetry synchronized. ${cnt} ${cnt === 1 ? 'body' : 'bodies'} logged. ${sec} security system${stPhrase}.`
      ]);
      covasSpeak(nbMsg, `navbcn_${navBcn.timestamp}`, 8000, false, 'info');
    }
  }

  // 5. DOCKING GRANTED PAD REMINDER
  const dockPad = j.lastDockingGranted || null;
  if (dockPad && dockPad.timestamp && dockPad.timestamp > _covasState.lastDockingPadTs) {
    _covasState.lastDockingPadTs = dockPad.timestamp;
    if (evCfg.dockingPad && dockPad.landingPad) {
      const pad = dockPad.landingPad;
      const dpMsg = pickCovasVariant('dock_pad', [
        `Docking granted. Proceed to landing pad ${pad}.`,
        `Clearance confirmed for pad ${pad}, Commander.`,
        `Landing pad ${pad} assigned.`
      ]);
      covasSpeak(dpMsg, `dpad_${dockPad.timestamp}`, 6000, false, 'info');
    }
  }

  // 6. CODEX NEW DISCOVERY
  const codex = j.lastCodexDiscovery || null;
  if (codex && codex.timestamp && codex.timestamp > _covasState.lastCodexTs) {
    _covasState.lastCodexTs = codex.timestamp;
    if (evCfg.codexNew && codex.name) {
      const cxMsg = pickCovasVariant('codex_new', [
        `New Codex discovery confirmed: ${codex.name}. Voucher logged.`,
        `Pilots' Federation Codex updated with new entry: ${codex.name}.`,
        `Commander, ${codex.name} recorded as a new regional Codex discovery.`
      ]);
      covasSpeak(cxMsg, `codex_${codex.timestamp}`, 8000, false, 'info');
    }
  }

  // 7. POWERPLAY 2.0 MERITS EARNED
  const meritsEv = j.lastMeritsEvent || null;
  if (meritsEv && meritsEv.timestamp && meritsEv.timestamp > _covasState.lastMeritsTs) {
    _covasState.lastMeritsTs = meritsEv.timestamp;
    if (evCfg.ppMerits && Number(meritsEv.meritsGained || 0) > 0) {
      const m = Number(meritsEv.meritsGained);
      const pwr = meritsEv.power ? ` for ${meritsEv.power}` : '';
      const pmMsg = pickCovasVariant('pp_merits', [
        `${m} Powerplay merits awarded.`,
        `Merit telemetry updated: plus ${m} merits${pwr}.`,
        `Commander, ${m} merits credited to your Powerplay standing.`
      ]);
      covasSpeak(pmMsg, `merits_${meritsEv.timestamp}`, 6000, false, 'info');
    }
  }

  // 8a. MINING PROSPECTOR HIGH-VALUE / CORE ALERT
  const prosp = j.mining?.lastProspected || null;
  if (prosp && prosp.timestamp && prosp.timestamp > _covasState.lastProspectedTs) {
    _covasState.lastProspectedTs = prosp.timestamp;
    if (evCfg.miningProspector && !prosp.depleted) {
      if (prosp.motherlode) {
        const cMsg = pickCovasVariant('mine_core', [
          `Core asteroid confirmed: ${prosp.motherlode} motherlode detected.`,
          `Seismic target acquired, Commander. ${prosp.motherlode} core detected.`,
          `Prospector reports deep core fissures: ${prosp.motherlode} motherlode.`
        ]);
        covasSpeak(cMsg, `mine_core_${prosp.timestamp}`, 3500, false, 'info');
      } else if (prosp.isHighYield && prosp.topHighName && prosp.topHighPct >= 20) {
        const pct = Math.round(prosp.topHighPct);
        const contTxt = prosp.content === 'High' ? ', high material content' : '';
        const mMsg = pickCovasVariant('mine_high', [
          `High yield asteroid detected: ${pct} percent ${prosp.topHighName}${contTxt}.`,
          `Prospector hit: ${pct} percent ${prosp.topHighName} confirmed${contTxt}.`,
          `Rich mineral vein located: ${pct} percent ${prosp.topHighName}.`
        ]);
        covasSpeak(mMsg, `mine_high_${prosp.timestamp}`, 3500, false, 'info');
      }
    }
  }

  // 8b. DOCKED CARGO PROFIT CHECK (LIVE MARKET.JSON OR COLONISATION CONSTRUCTION DEPOT)
  const dm = j.trade?.dockedMarket || null;
  if (!dm || !dm.isDocked) {
    _covasState.lastDockProfitKey = '';
  } else if (dm.source !== 'none') {
    const dpKey = `${dm.marketId || dm.stationName}|${dm.source}`;
    if (dpKey !== _covasState.lastDockProfitKey) {
      const hasRelevantCargo = dm.source === 'depot'
        ? (Number(dm.buildMatchTonnes || 0) > 0)
        : (Number(dm.sellableItemsCount || 0) > 0);
      if (hasRelevantCargo) {
        _covasState.lastDockProfitKey = dpKey;
        if (evCfg.dockProfitCheck) {
          let dpMsg = '';
          let dpLvl = 'info';
          if (dm.source === 'depot') {
            const tMatch = Number(dm.buildMatchTonnes || 0);
            if (dm.hasKnownCostForAll && Number(dm.totalCostBasis || 0) > 0) {
              const net = Number(dm.totalNetProfit || 0);
              const pctBit = dm.totalProfitPct !== null ? `, ${dm.totalProfitPct >= 0 ? 'plus' : 'minus'} ${Math.round(Math.abs(dm.totalProfitPct))} percent` : '';
              if (net > 0) {
                dpMsg = `Construction depot synced. ${tMatch} tonnes in hold match build requirements for an estimated net profit of ${covasFmtCreditsSpeech(net)}${pctBit}.`;
              } else if (net < 0) {
                dpMsg = `Caution. Construction depot requires ${tMatch} tonnes from your hold, at an estimated net loss of ${covasFmtCreditsSpeech(Math.abs(net))}${pctBit}.`;
                dpLvl = 'warn';
              } else {
                dpMsg = `Construction depot synced. ${tMatch} tonnes in hold match build requirements at break-even.`;
              }
            } else {
              dpMsg = `Construction depot synced. ${tMatch} tonnes in hold match build requirements, paying ${covasFmtCreditsSpeech(dm.totalRevenue)}.`;
            }
          } else {
            if (Number(dm.totalCostBasis || 0) > 0) {
              const net = Number(dm.totalNetProfit || 0);
              const pctBit = dm.totalProfitPct !== null ? `, ${dm.totalProfitPct >= 0 ? 'plus' : 'minus'} ${Math.round(Math.abs(dm.totalProfitPct))} percent` : '';
              if (net > 0) {
                dpMsg = `Market synced. Profitable sale available here: estimated net profit ${covasFmtCreditsSpeech(net)}${pctBit}.`;
              } else if (net < 0) {
                dpMsg = `Caution. Current market prices are below purchase cost: estimated net loss ${covasFmtCreditsSpeech(Math.abs(net))}${pctBit}.`;
                dpLvl = 'warn';
              } else {
                dpMsg = 'Market synced. Current cargo breaks even at this station.';
              }
            } else if (Number(dm.totalRevenue || 0) > 0) {
              dpMsg = `Market synced. Current cargo can be sold here for ${covasFmtCreditsSpeech(dm.totalRevenue)}.`;
            }
          }
          if (dpMsg) covasSpeak(dpMsg, `dock_prof_${dpKey}`, 15000, false, dpLvl);
        }
      }
    }
  }

  // 8c. POST-SALE & STATION BUILD DELIVERY PROFIT RECAP (1.6s DEBOUNCE)
  const tradeRuns = Array.isArray(j.trade?.recentRuns) ? j.trade.recentRuns : [];
  const freshTradeSales = [];
  for (let ri = tradeRuns.length - 1; ri >= 0; ri--) {
    const r = tradeRuns[ri];
    if (!r || !r.runId || (r.type !== 'SELL' && r.type !== 'BUILD')) continue;
    if (_covasState.seenTradeRunIds.has(r.runId)) continue;
    _covasState.seenTradeRunIds.add(r.runId);
    freshTradeSales.push(r);
  }
  if (freshTradeSales.length > 0 && evCfg.tradeProfitRecap) {
    _covasState.pendingTradeRecap.push(...freshTradeSales);
    if (_covasState.tradeRecapTimer) clearTimeout(_covasState.tradeRecapTimer);
    _covasState.tradeRecapTimer = setTimeout(() => {
      _covasState.tradeRecapTimer = null;
      const batch = _covasState.pendingTradeRecap.splice(0);
      if (batch.length === 0 || !(covasV2Config.events && covasV2Config.events.tradeProfitRecap)) return;

      const totalT = batch.reduce((s, x) => s + Number(x.count || 0), 0);
      const totalRev = batch.reduce((s, x) => s + Number(x.total || 0), 0);
      const totalCost = batch.reduce((s, x) => s + Number(x.costBasis || 0), 0);
      const totalProf = batch.reduce((s, x) => s + Number(x.profit || 0), 0);
      const allBuild = batch.every(x => x.type === 'BUILD');
      const anyBuild = batch.some(x => x.type === 'BUILD');
      const allKnownCost = batch.every(x => !!x.hasCostBasis);
      const lead = allBuild ? 'Station build delivery complete' : (anyBuild ? 'Cargo delivery complete' : 'Cargo sold');
      const verb = allBuild ? 'delivered' : 'sold';

      let msg = '';
      let lvl = 'info';
      if (allKnownCost && (totalCost > 0 || totalRev > 0)) {
        const pct = totalCost > 0 ? Math.round((totalProf / totalCost) * 100) : null;
        const pctBit = pct !== null ? `, ${pct >= 0 ? 'plus' : 'minus'} ${Math.abs(pct)} percent` : '';
        if (totalProf > 0) {
          msg = `${lead}: ${totalT} tonnes ${verb} for a net profit of ${covasFmtCreditsSpeech(totalProf)}${pctBit}.`;
        } else if (totalProf < 0) {
          msg = `${lead}: ${totalT} tonnes ${verb} at a net loss of ${covasFmtCreditsSpeech(Math.abs(totalProf))}${pctBit}.`;
          lvl = 'warn';
        } else {
          msg = `${lead}: ${totalT} tonnes ${verb} at break-even.`;
        }
      } else if (totalRev > 0) {
        msg = `${lead}: ${totalT} tonnes ${verb} for ${covasFmtCreditsSpeech(totalRev)}.`;
      } else {
        msg = `${lead}: ${totalT} tonnes ${verb}.`;
      }
      covasSpeak(msg, '', 0, false, lvl);
    }, 1600);
  }

  // 8d. TRADE LOOP BETTER MARGIN ALERT (WHEN A NEW COMMODITY BEATS SELECTED BY >= 100 CR/t)
  if (evCfg.tradeBetterMargin && typeof window.evaluateTradeRouteBetterMargin === 'function') {
    const bm = window.evaluateTradeRouteBetterMargin(payload);
    if (bm && bm.alertKey && bm.alertKey !== _covasState.lastBetterMarginKey) {
      _covasState.lastBetterMarginKey = bm.alertKey;
      const estBit = bm.bestFullProfit > 0 ? `, estimated ${covasFmtCreditsSpeech(bm.bestFullProfit)} per load` : '';
      const bmMsg = `Trade advisory. ${bm.bestName} now yields ${bm.deltaPerT.toLocaleString()} credits per tonne more than ${bm.currentName} on this route${estBit}.`;
      covasSpeak(bmMsg, `bm_${bm.alertKey}`, 20000, false, 'info');
    }
  }

  // 8. MATERIAL BIN FULL
  const matFull = j.lastMaterialFull || null;
  if (matFull && matFull.timestamp && matFull.timestamp > _covasState.lastMatFullTs) {
    _covasState.lastMatFullTs = matFull.timestamp;
    if (evCfg.matFull && matFull.name) {
      const mfMsg = pickCovasVariant('mat_full', [
        `Storage notice. ${matFull.name} bin is now at maximum capacity.`,
        `${matFull.name} storage full. Consider visiting a Material Trader.`,
        `Maximum capacity reached for ${matFull.name}.`
      ]);
      covasSpeak(mfMsg, `matfull_${matFull.rawName}`, 20000, false, 'warn');
    }
  }

  // 9. STATION / SETTLEMENT VICINITY DROP
  const vic = j.lastVicinity || null;
  if (vic && vic.timestamp && vic.timestamp > _covasState.lastVicinityTs) {
    _covasState.lastVicinityTs = vic.timestamp;
    if (evCfg.stationVicinity && vic.name) {
      const vMsg = pickCovasVariant('vicinity', [
        `Entered the vicinity of ${vic.name}.`,
        `Supercruise drop complete. Approaching ${vic.name}.`,
        `Now in the vicinity of ${vic.name}, Commander.`
      ]);
      covasSpeak(vMsg, `vic_${vic.timestamp}`, 8000, false, 'info');
    }
  }

  // 10. FIRST FOOTFALL / UNEXPLORED SURFACE
  const ff = j.lastFootfallEvent || null;
  if (ff && ff.timestamp && ff.timestamp > _covasState.lastFootfallTs) {
    _covasState.lastFootfallTs = ff.timestamp;
    if (evCfg.firstFootfall && !exp.isPopulated) {
      const candidateBodyId = ff.bodyId ?? j.currentBody?.bodyId ?? null;
      const candidateBodyName = ff.bodyName || j.currentBody?.bodyName || status.BodyName || '';
      const matchBody = findMatchingBody(bodies, candidateBodyId, candidateBodyName);
      const ffBodyKey = matchBody ? `${curSys}|${matchBody.bodyId}` : `${curSys}|${candidateBodyName}`;

      if (matchBody && covasIsBodyFirstFootfallEligible(matchBody, exp) && !_covasState.announcedFootfallBodies.has(ffBodyKey)) {
        _covasState.announcedFootfallBodies.add(ffBodyKey);
        const ffMsg = pickCovasVariant('first_foot', [
          'Commander, it appears humans have yet to set foot on this surface.',
          'Commander, no prior footfall recorded on this world.',
          'Unexplored terrain detected. You are eligible for First Footfall, Commander.'
        ]);
        covasSpeak(ffMsg, `ff_${ffBodyKey}`, 60000, false, 'info');
      }
    }
  }

  // 11. ROUTE FUEL TRAP, NEXT JUMP NON-SCOOPABLE & FINAL JUMP ALERT
  let announcedFuelTrapNow = false;
  if (nextHop && nonScoopStreak >= 3 && evCfg.fuelTrap) {
    const ftKey = `${curSys}|${nonScoopStreak}|${nextHop.StarSystem}`;
    if (ftKey !== _covasState.lastFuelTrapKey) {
      _covasState.lastFuelTrapKey = ftKey;
      _covasState.lastNextJumpWarnKey = `${curSys}|${nextHop.StarSystem}`;
      announcedFuelTrapNow = true;
      const ftMsg = pickCovasVariant('fuel_trap', [
        `Warning. Fuel trap ahead. The next ${nonScoopStreak} systems in your route are non-scoopable.`,
        `Route fuel alert. ${nonScoopStreak} consecutive non-scoopable stars ahead. Verify fuel reserves.`,
        `Caution. Your plotted route enters a ${nonScoopStreak} jump non-scoopable stretch.`
      ]);
      covasSpeak(ftMsg, `ft_${ftKey}`, 25000, false, 'danger');
    }
  }
  if (!announcedFuelTrapNow && nextHop && evCfg.nextJumpNonScoop) {
    const njKey = `${curSys}|${nextHop.StarSystem}`;
    if (njKey !== _covasState.lastNextJumpWarnKey) {
      _covasState.lastNextJumpWarnKey = njKey;
      if (nextHop.StarClass && covasIsStarScoopable(nextHop.StarClass) === false) {
        const njMsg = pickCovasVariant('next_nonscoop', [
          `Caution. Next system in route is non-scoopable, class ${nextHop.StarClass}.`,
          `Route advisory. Upcoming star is class ${nextHop.StarClass}, non-scoopable.`,
          `Fuel note. Your next jump leads to a non-scoopable class ${nextHop.StarClass} star.`
        ]);
        covasSpeak(njMsg, `nj_${njKey}`, 20000, false, 'warn');
      }
    }
  }
  if (evCfg.routeComplete && jumpsLeft === 1 && nextHop) {
    const fjKey = `${curSys}|${nextHop.StarSystem}`;
    if (fjKey !== _covasState.lastRouteFinalKey) {
      _covasState.lastRouteFinalKey = fjKey;
      const fjMsg = pickCovasVariant('route_final', [
        `Final jump plotted. Next system is your route destination: ${nextHop.StarSystem}.`,
        `One jump remaining to destination: ${nextHop.StarSystem}.`,
        `Approaching end of route. Next jump is ${nextHop.StarSystem}.`
      ]);
      covasSpeak(fjMsg, `fj_${fjKey}`, 20000, false, 'info');
    }
  }

  // 12. PER-BODY SCAN ADVICE (SAME-BODY MERGE), THARGOID/GUARDIAN, RING HOTSPOTS & DSS+GENUSES MERGE
  const _indef = (s) => (/^[aeiou]/i.test(String(s || '').trim()) ? `an ${s}` : `a ${s}`);
  const _cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

  bodies.forEach(b => {
    const bKey = `${curSys}|${b.bodyId}`;
    const shortName = String(b.shortName || b.name || '').trim();
    const adv = b.scanAdvice || {};
    const bioCount = Number(b.bioSignals || 0);
    const bioBlocked = typeof covasIsDisembarkBlocked === 'function'
      ? covasIsDisembarkBlocked(b)
      : (!b.isStar && !!b.landable && Number(b.gravityG || 0) >= 2.7);

    // Collect newly detected FSS findings on this single body to speak once cleanly
    let cartoDesc = '';
    if (!scanSuppressed && adv.needsMap && !_covasState.seenCartoBodies.has(bKey)) {
      _covasState.seenCartoBodies.add(bKey);
      if (evCfg.scanCarto) {
        const pc = String(b.planetClass || '').toLowerCase();
        const isTfc = b.terraformState && b.terraformState !== '' && b.terraformState !== 'None';
        let desc = 'high-value world';
        if (pc.includes('earthlike')) desc = 'Earth-like world';
        else if (pc.includes('water world')) desc = isTfc ? 'terraformable water world' : 'water world';
        else if (pc.includes('ammonia')) desc = 'ammonia world';
        else if (isTfc) desc = 'terraformable planet';
        const firstPrefix = covasIsBodyUnregistered(b, exp) ? 'undiscovered ' : '';
        cartoDesc = `${firstPrefix}${desc}`;
      }
    }

    let highBioSpec = '';
    let hasNewHighBio = false;
    let hasNewAnyBio = false;
    if (!scanSuppressed && !bioBlocked && adv.highBio && !_covasState.seenHighBioBodies.has(bKey)) {
      _covasState.seenHighBioBodies.add(bKey);
      _covasState.seenAnyBioBodies.add(bKey);
      if (evCfg.scanHighBio) {
        hasNewHighBio = true;
        const topSpec = b.topBioHint?.species || b.bioProgress?.checklist?.[0]?.species || '';
        highBioSpec = topSpec ? topSpec.split('/')[0].replace(/\s*\(Scan on surface\)/i, '').trim() : '';
      }
    } else if (!scanSuppressed && !bioBlocked && bioCount > 0 && adv.needsBio && !_covasState.seenAnyBioBodies.has(bKey)) {
      _covasState.seenAnyBioBodies.add(bKey);
      if (evCfg.scanAnyBio) {
        hasNewAnyBio = true;
      }
    }

    let notableDesc = '';
    if (Array.isArray(b.notable) && b.notable.length > 0 && !_covasState.seenNotableBodies.has(bKey)) {
      _covasState.seenNotableBodies.add(bKey);
      if (evCfg.scanNotable) {
        notableDesc = b.notable[0].label.replace(/\([^)]*\)/g, '').trim();
      }
    }

    const findingCount = (cartoDesc ? 1 : 0) + ((hasNewHighBio || hasNewAnyBio) ? 1 : 0) + (notableDesc ? 1 : 0);
    if (findingCount >= 2) {
      const clauses = [];
      if (cartoDesc) clauses.push(_cap(cartoDesc));
      if (hasNewHighBio) {
        clauses.push(`high-value biology${highBioSpec ? `, probable ${highBioSpec}` : ''}`);
      } else if (hasNewAnyBio) {
        clauses.push(`${bioCount} biological signal${bioCount === 1 ? '' : 's'}`);
      }
      if (notableDesc) clauses.push(`notable: ${notableDesc}`);
      const mergedMsg = `Body ${shortName}: ${clauses.join(' with ')}.`;
      covasSpeak(mergedMsg, `fss_merge_${bKey}`, 30000, false, notableDesc ? 'warn' : 'info');
    } else if (cartoDesc) {
      const cMsg = pickCovasVariant('scan_carto', [
        `${_cap(cartoDesc)} on body ${shortName}.`,
        `Body ${shortName} is ${_indef(cartoDesc)}.`
      ]);
      covasSpeak(cMsg, `carto_${bKey}`, 30000, false, 'info');
    } else if (hasNewHighBio) {
      const hbMsg = pickCovasVariant('scan_hbio', [
        `High-value biology on body ${shortName}${highBioSpec ? `, probable ${highBioSpec}` : ''}.`,
        `Body ${shortName} shows high-value biology${highBioSpec ? `, predicted ${highBioSpec}` : ''}.`
      ]);
      covasSpeak(hbMsg, `hbio_${bKey}`, 30000, false, 'info');
    } else if (hasNewAnyBio) {
      const abMsg = pickCovasVariant('scan_abio', [
        `${bioCount} biological signal${bioCount === 1 ? '' : 's'} on body ${shortName}.`,
        `Body ${shortName} has ${bioCount} biological signal${bioCount === 1 ? '' : 's'}.`
      ]);
      covasSpeak(abMsg, `bio_${bKey}`, 30000, false, 'info');
    } else if (notableDesc) {
      const nMsg = pickCovasVariant('scan_notable', [
        `Notable body ${shortName}: ${notableDesc}.`,
        `Notable phenomenon on body ${shortName}: ${notableDesc}.`
      ]);
      covasSpeak(nMsg, `notable_${bKey}`, 30000, false, 'warn');
    }

    const thargCount = Number(b.thargoidSignals || 0);
    if (thargCount > 0 && !_covasState.seenThargoidBodies.has(bKey)) {
      _covasState.seenThargoidBodies.add(bKey);
      if (evCfg.scanThargoid) {
        const sigWord = thargCount === 1 ? 'signal' : 'signals';
        const tMsg = pickCovasVariant('scan_thargoid', [
          `Commander, ${thargCount} Thargoid ${sigWord} detected on body ${shortName}.`,
          `Warning. ${thargCount} Thargoid ${sigWord} on body ${shortName}.`
        ]);
        covasSpeak(tMsg, `tharg_${bKey}`, 30000, false, 'danger');
      }
    }

    const guardCount = Number(b.guardianSignals || 0);
    if (guardCount > 0 && !_covasState.seenGuardianBodies.has(bKey)) {
      _covasState.seenGuardianBodies.add(bKey);
      if (evCfg.scanGuardian) {
        const sigWord = guardCount === 1 ? 'signal' : 'signals';
        const gMsg = pickCovasVariant('scan_guardian', [
          `${guardCount} Guardian ${sigWord} detected on body ${shortName}.`,
          `Ancient Guardian signature on body ${shortName}, ${guardCount} ${sigWord}.`
        ]);
        covasSpeak(gMsg, `guard_${bKey}`, 30000, false, 'info');
      }
    }

    const mineCnt = Number(b.miningSignals || 0);
    const geoCnt = Number(b.geoSignals || 0);
    if ((mineCnt > 0 || geoCnt > 0) && !_covasState.seenGeoMiningBodies.has(bKey)) {
      _covasState.seenGeoMiningBodies.add(bKey);
      if (evCfg.geoMiningFound) {
        if (mineCnt > 0) {
          covasSpeak(`${mineCnt} planetary mining location${mineCnt === 1 ? '' : 's'} on body ${shortName}.`, `mine_${bKey}`, 25000, false, 'info');
        } else {
          covasSpeak(`${geoCnt} geological signal${geoCnt === 1 ? '' : 's'} on body ${shortName}.`, `geo_${bKey}`, 25000, false, 'info');
        }
      }
    }

    if (Array.isArray(b.ringHotspots) && b.ringHotspots.length > 0) {
      b.ringHotspots.forEach(h => {
        const mineral = String(h.name || '').trim();
        const lowMin = mineral.toLowerCase();
        const hsKey = `${bKey}|${lowMin}`;
        if (_covasState.seenRingHotspots.has(hsKey)) return;
        _covasState.seenRingHotspots.add(hsKey);

        const isHighVal = HIGH_VALUE_RING_MINERALS.some(m => lowMin.includes(m));
        if (evCfg.ringHotspots && isHighVal) {
          const cnt = Number(h.count || 1);
          const rhMsg = pickCovasVariant('ring_hotspot', [
            `Ring scan confirmed ${cnt > 1 ? `${cnt} ${mineral} hotspots` : `a ${mineral} hotspot`}.`,
            `High-value ${mineral} deposits detected in ring.`
          ]);
          covasSpeak(rhMsg, `ring_${hsKey}`, 20000, false, 'info');
        }
      });
    }

    // Merge DSS Complete + DSS Confirmed Bio Genuses when both fire together
    const justMapped = b.mappedByCmdr && !_covasState.seenMapped.has(bKey);
    const justGenuses = Array.isArray(b.genuses) && b.genuses.length > 0 && !_covasState.seenConfirmedGenuses.has(bKey);
    if (justMapped) _covasState.seenMapped.add(bKey);
    if (justGenuses) _covasState.seenConfirmedGenuses.add(bKey);

    if (justMapped && justGenuses && evCfg.dssComplete && evCfg.dssBioGenuses) {
      const eff = b.efficiencyBonus ? ' Efficiency bonus.' : '';
      const gPhrase = formatSpokenList(b.genuses, 4);
      covasSpeak(`Body ${shortName} mapped.${eff} Confirmed biology: ${gPhrase}.`, `dss_gen_${bKey}`, 12000, false, 'info');
    } else {
      if (justMapped && evCfg.dssComplete) {
        const eff = b.efficiencyBonus ? ' Efficiency bonus achieved.' : '';
        const dMsg = pickCovasVariant('dss_done', [
          `Body ${shortName} mapped.${eff}`,
          `Surface mapping complete for body ${shortName}.${eff}`
        ]);
        covasSpeak(dMsg, `dss_${bKey}`, 8000, false, 'info');
      }
      if (justGenuses && evCfg.dssBioGenuses) {
        const gPhrase = formatSpokenList(b.genuses, 4);
        const gMsg = pickCovasVariant('dss_genuses', [
          `Surface scan confirmed ${gPhrase} on body ${shortName}.`,
          `Confirmed biology on body ${shortName}: ${gPhrase}.`
        ]);
        covasSpeak(gMsg, `gen_${bKey}`, 20000, false, 'info');
      }
    }
  });

  // 13. AUTO SYSTEM HIGH-VALUE TARGETS COMPLETE
  if (!scanSuppressed) {
    if (openHighValCount > 0) {
      _covasState.hadOpenHighValue = true;
      _covasState.announcedSysHighValDone = false;
    } else if (_covasState.hadOpenHighValue && doneHighValCount > 0 && !_covasState.announcedSysHighValDone) {
      _covasState.announcedSysHighValDone = true;
      if (evCfg.sysHighValComplete) {
        const shvMsg = pickCovasVariant('sys_hv_done', [
          'All high-value bodies in this system have been scanned, Commander.',
          'System objectives complete. No high-value targets remain.'
        ]);
        covasSpeak(shvMsg, `syshv_${curSys}`, 30000, false, 'info');
      }
    }
  }

  // 14. FSS ALL BODIES FOUND — NATURAL COMPACT SUMMARY (FULL DETAILS VIA SCAN ADVICE BUTTON)
  if (exp.allBodiesFound && !_covasState.announcedAllFound && Number(exp.bodyCount || 0) > 0) {
    _covasState.announcedAllFound = true;
    if (evCfg.fssComplete && !scanSuppressed) {
      const totCnt = Number(exp.bodyCount || bodies.length || 0);
      const toMap = bodies.filter(b => b.scanAdvice && b.scanAdvice.needsMap);
      const toBio = bodies.filter(b => b.scanAdvice && b.scanAdvice.needsBio);
      const tharg = bodies.filter(b => Number(b.thargoidSignals || 0) > 0);
      const guard = bodies.filter(b => Number(b.guardianSignals || 0) > 0);
      const notable = bodies.filter(b => Array.isArray(b.notable) && b.notable.length > 0);

      const sumParts = ['System scan complete.'];
      if (tharg.length > 0) {
        sumParts.push(`Caution: Thargoid signals on ${tharg.slice(0, 2).map(b => `body ${b.shortName || b.name}`).join(' and ')}.`);
      }
      if (guard.length > 0) {
        sumParts.push(`Guardian signals on ${guard.slice(0, 2).map(b => `body ${b.shortName || b.name}`).join(' and ')}.`);
      }

      const tgtBits = [];
      if (toMap.length > 0) tgtBits.push(`${toMap.length} mapping ${toMap.length === 1 ? 'target' : 'targets'}`);
      if (toBio.length > 0) tgtBits.push(`${toBio.length} biological ${toBio.length === 1 ? 'world' : 'worlds'}`);

      if (tgtBits.length > 0) {
        sumParts.push(`${tgtBits.join(' and ')} detected.`);
      } else if (notable.length > 0) {
        const nTop = notable[0];
        sumParts.push(`Notable body ${nTop.shortName || nTop.name}: ${nTop.notable[0].label.replace(/\([^)]*\)/g, '').trim()}.`);
      } else if (tharg.length === 0 && guard.length === 0) {
        sumParts.push(`All ${totCnt} ${totCnt === 1 ? 'body' : 'bodies'} catalogued. No high-value targets.`);
      }

      covasSpeak(sumParts.join(' '), 'fss_done', 15000, false, tharg.length > 0 ? 'danger' : 'info');
    }
  }

  // 15. EXOBIOLOGY SAMPLE PROGRESS (1/3, 2/3, 3/3) — MERGED WITH BODY COMPLETE WHEN FINAL SPECIES FINISHES
  (org.active || []).forEach(o => {
    const sKey = `${o.system}|${o.bodyId}|${o.species}`;
    const prev = _covasState.seenSamples.get(sKey) || 0;
    const cur = Number(o.samples || 1);
    if (cur > prev) {
      _covasState.seenSamples.set(sKey, cur);
      if (evCfg.exoSamples) {
        const sMsg = pickCovasVariant('exo_sample', [
          `Sample ${cur} of 3 logged for ${o.species}.`,
          `${o.species}, sample ${cur} of 3 acquired.`
        ]);
        covasSpeak(sMsg, `exo_${sKey}_${cur}`, 5000, false, 'info');
      }
    }
  });
  (org.completed || []).slice(0, 12).forEach(o => {
    const sKey = `${o.system}|${o.bodyId}|${o.species}`;
    const prev = _covasState.seenSamples.get(sKey) || 0;
    if (prev < 3) {
      _covasState.seenSamples.set(sKey, 3);
      if (o.system === curSys) {
        const bMatch = findMatchingBody(bodies, o.bodyId, o.bodyName);
        const bKey = bMatch ? `${curSys}|${bMatch.bodyId}` : '';
        const justFinishedBody = !!(bMatch && bMatch.bioProgress && bMatch.bioProgress.total > 0 && bMatch.bioProgress.complete && !_covasState.seenBioCompleteBodies.has(bKey));

        if (justFinishedBody) {
          _covasState.seenBioCompleteBodies.add(bKey);
          const bShort = String(bMatch.shortName || bMatch.name || '').trim();
          const totBio = Number(bMatch.bioProgress.total);
          if (evCfg.exoSamples && evCfg.exoBodyComplete) {
            const doneTail = totBio === 1
              ? `Body ${bShort} exobiology complete. Cleared for departure.`
              : `All ${totBio} biological signals on body ${bShort} scanned. Cleared for departure.`;
            covasSpeak(`Genetic analysis complete for ${o.species}. ${doneTail}`, `exo_done_${sKey}`, 8000, false, 'info');
          } else if (evCfg.exoBodyComplete) {
            covasSpeak(`All ${totBio} biological signal${totBio === 1 ? '' : 's'} on body ${bShort} scanned. Cleared for departure.`, `exobody_${bKey}`, 20000, false, 'info');
          } else if (evCfg.exoSamples) {
            covasSpeak(`Genetic analysis complete for ${o.species}.`, `exo_done_${sKey}`, 5000, false, 'info');
          }
        } else if (evCfg.exoSamples) {
          const cMsg = pickCovasVariant('exo_done', [
            `Genetic analysis complete for ${o.species}.`,
            `${o.species} fully sequenced and logged.`
          ]);
          covasSpeak(cMsg, `exo_done_${sKey}`, 5000, false, 'info');
        }
      }
    }
  });

  // Fallback check if a body's bioProgress completed without a fresh org.completed transition
  bodies.forEach(b => {
    const bKey = `${curSys}|${b.bodyId}`;
    if (b.bioProgress && b.bioProgress.total > 0 && b.bioProgress.complete && !_covasState.seenBioCompleteBodies.has(bKey)) {
      _covasState.seenBioCompleteBodies.add(bKey);
      if (evCfg.exoBodyComplete) {
        const shortName = String(b.shortName || b.name || '').trim();
        const totBio = Number(b.bioProgress.total);
        covasSpeak(`All ${totBio} biological signal${totBio === 1 ? '' : 's'} on body ${shortName} scanned. Cleared for departure.`, `exobody_${bKey}`, 20000, false, 'info');
      }
    }
  });

  // 16a. NOTABLE STELLAR PHENOMENA, GUARDIAN BEACONS, THARGOID NHSS/TITANS & LORE SIGNALS IN VACUUM
  signals.forEach(s => {
    const sName = String(s.name || '');

    if (s.isNSP || /notable stellar phenomena/i.test(sName)) {
      const nspKey = `${curSys}|${sName}`;
      if (!_covasState.seenNspSignals.has(nspKey)) {
        _covasState.seenNspSignals.add(nspKey);
        if (evCfg.scanNotable) {
          const nspMsg = pickCovasVariant('nsp_sig', [
            'Commander, Notable Stellar Phenomena detected in this system.',
            'Sensors detect Notable Stellar Phenomena on arrival. Check navigation panel.',
            'Notable Stellar Phenomena signal logged in system.'
          ]);
          covasSpeak(nspMsg, `nsp_${curSys}`, 30000, false, 'warn');
        }
      }
    }

    if (s.category === 'GUARDIAN' || s.isGuardian) {
      const gKey = `${curSys}|${sName}`;
      if (!_covasState.seenGuardianSpaceSignals.has(gKey)) {
        _covasState.seenGuardianSpaceSignals.add(gKey);
        if (evCfg.scanGuardian) {
          const gbMsg = pickCovasVariant('grd_beacon_sig', [
            'Commander, Guardian Beacon detected in space. Charge the energy pylons to obtain an Ancient Key.',
            'Ancient Guardian Beacon acquired on full spectrum sensors, Commander.',
            'Concentrated Guardian signal confirmed in space: Guardian Beacon.'
          ]);
          covasSpeak(gbMsg, `grd_sp_${curSys}`, 30000, false, 'info');
        }
      }
    }

    if (s.category === 'THARGOID') {
      const tKind = /titan/i.test(sName) ? 'titan' : (/conflict zone/i.test(sName) ? 'axcz' : 'nhss');
      const tKey = `${curSys}|${tKind}`;
      if (!_covasState.seenThargoidSpaceSignals.has(tKey)) {
        _covasState.seenThargoidSpaceSignals.add(tKey);
        if (evCfg.scanThargoid) {
          let thMsg = '';
          if (tKind === 'titan') {
            thMsg = pickCovasVariant('tharg_titan_sig', [
              'Warning. Thargoid Titan site detected in this system. Extreme caustic hazard.',
              'Caution. Sensors detect a Thargoid Maelstrom or Titan site in system.'
            ]);
          } else if (tKind === 'axcz') {
            thMsg = pickCovasVariant('tharg_axcz_sig', [
              'Caution. Anti-Xeno Conflict Zone detected in this system.',
              'Warning. Active Thargoid Conflict Zone logged on sensors.'
            ]);
          } else {
            const thrBit = (s.threatLevel !== null && s.threatLevel !== undefined) ? `, threat level ${s.threatLevel}` : '';
            thMsg = pickCovasVariant('tharg_nhss_sig', [
              `Warning. Non-Human Signal Source detected in space${thrBit}.`,
              `Caution. Thargoid signature detected in system${thrBit}.`,
              `Non-Human Signal Source acquired on sensors${thrBit}.`
            ]);
          }
          covasSpeak(thMsg, `tharg_sp_${tKey}`, 30000, false, 'danger');
        }
      }
    }

    if (s.category === 'LORE' || s.isLore) {
      const lKey = `${curSys}|${sName}`;
      if (!_covasState.seenLoreSpaceSignals.has(lKey)) {
        _covasState.seenLoreSpaceSignals.add(lKey);
        if (evCfg.scanNotable) {
          const loreKind = /unregistered comms/i.test(sName)
            ? 'Unregistered Comms Beacon'
            : (/voyager|new horizons|probe/i.test(sName) ? 'Historic Ancient Probe' : 'Listening Post');
          const lMsg = pickCovasVariant('lore_space_sig', [
            `Commander, ${loreKind} detected in this system.`,
            `Deep-space telemetry notes a ${loreKind} on concentrated sensors.`
          ]);
          covasSpeak(lMsg, `lore_sp_${curSys}`, 25000, false, 'info');
        }
      }
    }
  });

  // 16. HGE SIGNAL DETECTED
  signals.forEach(s => {
    if (!s.isHGE) return;
    const hKey = `${curSys}|${s.name}|${s.timestamp || ''}`;
    if (!_covasState.seenHge.has(hKey)) {
      _covasState.seenHge.add(hKey);
      if (evCfg.hgeDetected) {
        const dropShort = String(s.predictedDrop || '').split('/')[0].replace(/\(G\d+\)/gi, '').trim();
        const hgeMsg = pickCovasVariant('hge', [
          `High Grade Emissions detected.${dropShort ? ` Expected ${dropShort}.` : ''}`,
          `Grade 5 signal source located.${dropShort ? ` Expected drop: ${dropShort}.` : ''}`,
          `High Grade Emissions available in system.${dropShort ? ` Likely ${dropShort}.` : ''}`
        ]);
        covasSpeak(hgeMsg, `hge_${curSys}`, 25000, false, 'info');
      }
    }
  });

  // 17. LIMPETS LOW / DEPLETED IN FLIGHT (ONLY IF LIMPET CONTROLLER FITTED)
  if (evCfg.limpetsLow && hasLimpetCtrl && _covasState.prevLimpetCount !== null) {
    if (_covasState.prevLimpetCount > 0 && limpetCount === 0) {
      const lm0 = pickCovasVariant('limpet_zero', [
        'Cargo hold out of limpets, Commander.',
        'Warning. Limpet reserves depleted.',
        'No limpets remaining in cargo hold.'
      ]);
      covasSpeak(lm0, 'limpet_zero', 25000, false, 'warn');
    } else if (_covasState.prevLimpetCount >= 5 && limpetCount > 0 && limpetCount < 5) {
      const lmLow = pickCovasVariant('limpet_low', [
        `Advisory. Only ${limpetCount} limpet${limpetCount === 1 ? '' : 's'} remaining in cargo hold.`,
        `Caution. Limpet reserves critically low, ${limpetCount} left.`,
        `Limpet count down to ${limpetCount}, Commander.`
      ]);
      covasSpeak(lmLow, 'limpet_low', 30000, false, 'warn');
    }
  }
  _covasState.prevLimpetCount = limpetCount;

  // 18. TARGET WANTED + BOUNTY & TARGET SHIELDS COLLAPSED (BUG-038 HARDENED)
  if (!target.locked || target.isOwnAsset) {
    _covasState.lastTargetKey = '';
    _covasState.lastTargetShieldKey = '';
    _covasState.targetHadShields = false;
    _covasState.targetShieldDownAnnounced = false;
  } else {
    const tKey = `${target.ship}|${target.pilotName}|${target.faction}`;
    const tUid = Number(target.uid || 0);
    const tId = tUid > 0 ? `uid:${tUid}` : tKey;
    const hasShieldVal = target.shield !== null && target.shield !== undefined;
    const shieldVal = hasShieldVal ? Number(target.shield) : null;
    const hasHullVal = target.hull !== null && target.hull !== undefined;
    const hullAlive = !hasHullVal || Number(target.hull) > 0;
    const legalLow = String(target.legalStatus || '').trim().toLowerCase();
    const isLocallyWanted = target.isLocallyWanted !== undefined
      ? !!target.isLocallyWanted
      : (legalLow === 'wanted' || legalLow === 'wantedenemy' || legalLow === 'warrant');
    const isHostileTarget = isLocallyWanted || legalLow === 'hostile' || legalLow === 'enemy';

    if (tId !== _covasState.lastTargetShieldKey) {
      _covasState.lastTargetShieldKey = tId;
      _covasState.targetHadShields = !!(hasShieldVal && shieldVal > 0);
      _covasState.targetShieldDownAnnounced = !!(hasShieldVal && shieldVal <= 0);
    } else if (hasShieldVal) {
      if (shieldVal > 0) {
        _covasState.targetHadShields = true;
      } else if (evCfg.targetShieldsDown && _covasState.targetHadShields && !_covasState.targetShieldDownAnnounced && hullAlive) {
        _covasState.targetShieldDownAnnounced = true;
        const shieldVariants = isHostileTarget
          ? [
              'Target shields offline.',
              'Hostile shields collapsed. Hull exposed.',
              'Target shield generator down.'
            ]
          : [
              'Target shields offline.',
              'Target shield generator down.'
            ];
        const tsdMsg = pickCovasVariant('tgt_sh_down', shieldVariants);
        covasSpeak(tsdMsg, `tgt_sh_${tKey}`, 10000, false, 'info');
      }
    }

    // Strictly announce Wanted + confirmed bounty ONLY when locally Wanted/Warrant (never on Clean/Hostile/Enemy/Lawless or own SLF)
    if (evCfg.targetWanted && Number(target.scanStage || 0) >= 3 && tId !== _covasState.lastTargetKey) {
      if (isLocallyWanted) {
        _covasState.lastTargetKey = tId;
        const primaryBnt = Number(target.localBounty || 0) + Number(target.bounty || 0);
        const globalBnt = Number(target.globalBounty || 0);
        const effBnt = primaryBnt > 0 ? primaryBnt : globalBnt;
        const bntPhrase = effBnt >= 1000 ? ` Bounty ${covasFmtCreditsSpeech(effBnt)}.` : '';
        const twMsg = pickCovasVariant('tgt_wanted', [
          `Target wanted.${bntPhrase}`,
          `Warrant confirmed.${bntPhrase}`,
          `Scan complete. Target is wanted.${bntPhrase}`
        ]);
        covasSpeak(twMsg, `tgt_${tKey}`, 10000, false, 'warn');
      }
    }
  }

  // 19. OWN SHIP HULL INTEGRITY WARNINGS (75% / 50% / 25%)
  if (shipHullPct > 80 || isDockedNow) {
    if (shipHullPct > 80) _covasState.lastHullThreshold = 100;
  } else if (evCfg.hullIntegrity && shipHullPct > 0) {
    if (shipHullPct <= 25 && _covasState.lastHullThreshold > 25) {
      _covasState.lastHullThreshold = 25;
      const h25 = pickCovasVariant('hull_25', [
        `Warning. Hull critical at ${shipHullPct} percent. Disengage immediately.`,
        `Critical hull breach. Integrity down to ${shipHullPct} percent.`,
        `Danger. Structural failure imminent, hull at ${shipHullPct} percent.`
      ]);
      covasSpeak(h25, 'hull_25', 15000, false, 'danger');
    } else if (shipHullPct <= 50 && _covasState.lastHullThreshold > 50) {
      _covasState.lastHullThreshold = 50;
      const h50 = pickCovasVariant('hull_50', [
        `Warning. Hull integrity at ${shipHullPct} percent.`,
        `Caution. Ship hull compromised, ${shipHullPct} percent remaining.`,
        `Alert. Half hull integrity lost, currently ${shipHullPct} percent.`
      ]);
      covasSpeak(h50, 'hull_50', 15000, false, 'danger');
    } else if (shipHullPct <= 75 && _covasState.lastHullThreshold > 75) {
      _covasState.lastHullThreshold = 75;
      const h75 = pickCovasVariant('hull_75', [
        `Caution. Hull integrity down to ${shipHullPct} percent.`,
        `Hull damage detected. Integrity at ${shipHullPct} percent.`,
        `Advisory. Armor taking damage, hull at ${shipHullPct} percent.`
      ]);
      covasSpeak(h75, 'hull_75', 15000, false, 'warn');
    }
  }

  // 20. ODYSSEY ON-FOOT ALERTS
  if (evCfg.onFootAlert && isOnFoot) {
    const surfBody = findMatchingBody(bodies, j.currentBody?.bodyId ?? null, status.BodyName || j.currentBody?.bodyName || '');
    const surfTempK = (status.Temperature !== undefined && Number(status.Temperature) > 0)
      ? Math.round(Number(status.Temperature))
      : (surfBody && surfBody.tempK ? Math.round(Number(surfBody.tempK)) : 0);
    const surfGravG = (status.Gravity !== undefined && Number(status.Gravity) > 0)
      ? Number(status.Gravity)
      : (surfBody && surfBody.gravityG ? Number(surfBody.gravityG) : 0);

    const ofKey = surfBody ? `${curSys}|${surfBody.bodyId}` : (status.BodyName ? `${curSys}|${String(status.BodyName).toLowerCase()}` : '');
    if (isOnFootPlanet && !_covasState.prevOnFootPlanet && (!ofKey || !_covasState.announcedOnFootEnvBodies.has(ofKey))) {
      if (ofKey) _covasState.announcedOnFootEnvBodies.add(ofKey);
      const envParts = [];
      let envLevel = 'info';

      if (isVeryHot || surfTempK >= 500) {
        envParts.push(`Extreme surface heat at ${surfTempK > 0 ? `${surfTempK} Kelvin` : 'hazardous levels'}. Monitor suit thermal limits.`);
        envLevel = 'danger';
      } else if (isHot) {
        envParts.push(`Elevated surface temperature at ${surfTempK > 0 ? `${surfTempK} Kelvin` : 'hot levels'}.`);
        envLevel = 'warn';
      } else if (isVeryCold || (surfTempK > 0 && surfTempK <= 85)) {
        envParts.push(`Extreme cryogenic cold at ${surfTempK > 0 ? `${surfTempK} Kelvin` : 'sub-zero levels'}. Suit battery drain elevated.`);
        envLevel = 'warn';
      } else if (isCold && surfTempK > 0) {
        envParts.push(`Cold surface environment at ${surfTempK} Kelvin.`);
        envLevel = 'warn';
      }

      if (surfGravG >= 1.5) {
        envParts.push(`High surface gravity at ${surfGravG.toFixed(2)} G. Watch fall impact.`);
        if (envLevel === 'info') envLevel = 'warn';
      } else if (surfGravG > 0 && surfGravG <= 0.12) {
        envParts.push(`Very low gravity at ${surfGravG.toFixed(2)} G.`);
      }

      if (envParts.length > 0) {
        const lead = envLevel === 'danger' ? 'Warning.' : 'Caution.';
        covasSpeak(`${lead} ${envParts.join(' ')}`, 'onfoot_env', 25000, false, envLevel);
      }
    } else if (isOnFootPlanet) {
      if (isVeryHot && !_covasState.prevVeryHot) {
        const tTxt = surfTempK > 0 ? ` at ${surfTempK} Kelvin` : '';
        covasSpeak(`Warning. Entering extreme heat zone${tTxt}. Seek shade or return to ship.`, 'suit_vhot', 25000, false, 'danger');
      } else if (isVeryCold && !_covasState.prevVeryCold) {
        const tTxt = surfTempK > 0 ? ` at ${surfTempK} Kelvin` : '';
        covasSpeak(`Caution. Entering extreme cold zone${tTxt}. Suit energy consumption increased.`, 'suit_vcold', 25000, false, 'warn');
      }
    }

    if (isLowO2 && !_covasState.prevLowO2) {
      const o2Msg = pickCovasVariant('suit_o2', [
        'Caution. Emergency oxygen levels dropping.',
        'Warning. Suit oxygen reserves critically low.',
        'Life support alert. Return to vessel or replenish oxygen.'
      ]);
      covasSpeak(o2Msg, 'suit_o2', 20000, false, 'danger');
    }
    if (isLowHealth && !_covasState.prevLowHealth) {
      const hpMsg = pickCovasVariant('suit_hp', [
        'Warning. Suit integrity critical. Seek cover.',
        'Caution. Commander health critically low.',
        'Medical alert. Immediate medkit advised.'
      ]);
      covasSpeak(hpMsg, 'suit_hp', 20000, false, 'danger');
    }
    const wasOnFoot = (_covasState.prevFlags2 & 1) !== 0;
    if (wasOnFoot && _covasState.prevOnFootShieldsUp && !onFootShieldsUp) {
      const ssMsg = pickCovasVariant('suit_sh', [
        'Suit shields offline, Commander.',
        'Caution. Personal shield generator depleted.',
        'Suit shields down.'
      ]);
      covasSpeak(ssMsg, 'suit_sh', 12000, false, 'warn');
    }
  }
  _covasState.prevOnFootPlanet = isOnFootPlanet;
  _covasState.prevLowO2 = isLowO2;
  _covasState.prevLowHealth = isLowHealth;
  _covasState.prevVeryHot = isVeryHot;
  _covasState.prevVeryCold = isVeryCold;
  _covasState.prevOnFootShieldsUp = onFootShieldsUp;

  // 21. TACTICAL STATUS TRANSITIONS (UNIFIED HEAT COOLDOWN + LIVE INTERDICTION FLAG)
  if (evCfg.heatWarning && isOverheating && !_covasState.prevOverheating) {
    const htMsg = pickCovasVariant('heat', [
      'Warning. Thermal overload.',
      'Caution. Ship temperature critical.',
      'Heat levels exceeding safe operating margins.'
    ]);
    covasSpeak(htMsg, 'heat_warn', 15000, false, 'danger');
  }
  _covasState.prevOverheating = isOverheating;

  if (evCfg.interdiction && isBeingInterdicted && !_covasState.prevBeingInterdicted) {
    const intMsg = pickCovasVariant('interdict', [
      'Warning. Interdiction detected.',
      'Frame Shift Drive interdiction in progress.',
      'Alert. Vessel being interdicted.'
    ]);
    covasSpeak(intMsg, 'interdict', 15000, false, 'danger');
  }
  _covasState.prevBeingInterdicted = isBeingInterdicted;

  const isFuelLow = fuelPct > 0 && fuelPct < 20;
  if (evCfg.lowFuel && isFuelLow && !_covasState.prevFuelLow) {
    const flMsg = pickCovasVariant('low_fuel', [
      'Warning. Main fuel reserves below twenty percent.',
      'Caution. Fuel tank critically low. Plan refueling.',
      'Fuel advisory. Less than twenty percent remaining in main tank.'
    ]);
    covasSpeak(flMsg, 'low_fuel', 45000, false, 'warn');
  }
  _covasState.prevFuelLow = isFuelLow;

  const wasOnSurface = (_covasState.prevFlags & 2097152) !== 0;
  const isOnSurface = (flags & 2097152) !== 0;
  const inMainShipNow = (flags & 16777216) !== 0;
  const inSlvNow = !inMainShipNow && ((flags2 & 4194304) !== 0);
  const inSrvNow = !inMainShipNow && ((flags & 67108864) !== 0) && !inSlvNow;
  const isLandedNow = (flags & 2) !== 0;
  if (!isOnSurface) {
    _covasState.highGAnnounced = false;
  } else if (!wasOnSurface && !_covasState.highGAnnounced && !isLandedNow && !inSrvNow && !inSlvNow && !isOnFoot && evCfg.highGApproach) {
    const bodyName = status.BodyName || j.currentBody?.bodyName || '';
    const matchBody = findMatchingBody(bodies, j.currentBody?.bodyId ?? null, bodyName);
    const hgKey = matchBody ? `${curSys}|${matchBody.bodyId}` : (bodyName ? `${curSys}|${bodyName.toLowerCase()}` : '');
    if (matchBody && Number(matchBody.gravityG || 0) >= 1.5 && (!hgKey || !_covasState.announcedHighGBodies.has(hgKey))) {
      _covasState.highGAnnounced = true;
      if (hgKey) _covasState.announcedHighGBodies.add(hgKey);
      const tempBit = matchBody.tempK ? ` Surface temperature ${matchBody.tempK} Kelvin.` : '';
      const footBit = covasIsDisembarkBlocked(matchBody)
        ? ' Surface disembarkation unavailable.'
        : (covasIsNightSideRequired(matchBody) ? ' Land on the night side to disembark.' : '');
      const hgMsg = pickCovasVariant('high_g', [
        `Caution. High gravity approach, ${matchBody.gravityG.toFixed(1)} G.${tempBit}${footBit}`,
        `Warning. Surface gravity is ${matchBody.gravityG.toFixed(1)} G. Monitor descent rate.${tempBit}${footBit}`,
        `High gravity world detected at ${matchBody.gravityG.toFixed(1)} G. Engage gentle vertical thrusters.${tempBit}${footBit}`
      ]);
      covasSpeak(hgMsg, 'high_g', 30000, false, 'warn');
    }
  }

  if (evCfg.lawAlert) {
    if (anyWanted && !_covasState.prevWanted) {
      const wMsg = pickCovasVariant('law_wanted', [
        'Warning. Vessel legal status wanted.',
        'Alert. Active bounty recorded in this jurisdiction.',
        'Caution. Local authorities now flag this vessel as wanted.'
      ]);
      covasSpeak(wMsg, 'law_wanted', 20000, false, 'danger');
    }
    if (illegalCargo && !_covasState.prevIllegalCargo) {
      const icMsg = pickCovasVariant('law_cargo', [
        'Caution. Illegal cargo detected in hold.',
        'Advisory. Illicit goods aboard. Avoid security scans.',
        'Warning. Contraband registered in cargo bay.'
      ]);
      covasSpeak(icMsg, 'law_cargo', 20000, false, 'warn');
    }
    if (wantedPax && !_covasState.prevWantedPax) {
      const wpMsg = pickCovasVariant('law_pax', [
        'Caution. Wanted passenger aboard.',
        'Security advisory. Cabin manifest includes a wanted passenger.',
        'Alert. High-profile wanted passenger detected onboard.'
      ]);
      covasSpeak(wpMsg, 'law_pax', 20000, false, 'warn');
    }
  }
  _covasState.prevWanted = anyWanted;
  _covasState.prevIllegalCargo = illegalCargo;
  _covasState.prevWantedPax = wantedPax;
  _covasState.prevFlags = flags;
  _covasState.prevFlags2 = flags2;

  // 22. NEW LIVE JOURNAL EVENTS (DOCKED SHIELD GUARD + UNIFIED HEAT & INTERDICTION COOLDOWNS)
  if (comms.length > 0) {
    const newestTs = comms[0].timestamp || '';
    if (newestTs && newestTs > _covasState.lastCommTs) {
      const freshEvents = comms.filter(ev => (ev.timestamp || '') > _covasState.lastCommTs).reverse();
      _covasState.lastCommTs = newestTs;
      freshEvents.forEach(ev => {
        if (ev.event === 'ShieldState' && ev.ShieldsUp === false && evCfg.shieldsOffline && !isDockedNow) {
          const shMsg = pickCovasVariant('shields_off', [
            'Warning. Shields offline.',
            'Shield generator collapsed. Hull exposed.',
            'Caution. Shields down.'
          ]);
          covasSpeak(shMsg, 'shields_off', 12000, false, 'danger');
        } else if (ev.event === 'ShieldState' && ev.ShieldsUp === true && evCfg.shieldsOnline && !isDockedNow) {
          const suMsg = pickCovasVariant('shields_on', [
            'Shields online.',
            'Shield generator restored.',
            'Defensive shields back online, Commander.'
          ]);
          covasSpeak(suMsg, 'shields_on', 12000, false, 'info');
        } else if (ev.event === 'HeatWarning' && evCfg.heatWarning) {
          const htMsg = pickCovasVariant('heat', [
            'Warning. Thermal overload.',
            'Caution. Ship temperature critical.',
            'Heat levels exceeding safe operating margins.'
          ]);
          covasSpeak(htMsg, 'heat_warn', 15000, false, 'danger');
        } else if (ev.event === 'Interdicted' && evCfg.interdiction) {
          const intMsg = ev.Submitted
            ? 'Interdiction submitted. Dropped to normal space.'
            : 'Warning. Interdiction failed. Dropped to normal space.';
          covasSpeak(intMsg, 'interdict', 15000, false, 'danger');
        } else if (ev.event === 'FighterDestroyed' && evCfg.fighterLost) {
          const fMsg = pickCovasVariant('slf_lost', [
            'Warning. Ship launched fighter destroyed.',
            'Fighter telemetry lost. Craft destroyed.',
            'Alert. Ship launched fighter eliminated.'
          ]);
          covasSpeak(fMsg, 'slf_lost', 10000, false, 'danger');
        } else if (ev.event === 'Docked' && evCfg.shipSystems) {
          const stn = ev.StationName || 'station';
          const dkMsg = pickCovasVariant('docked', [
            `Docked at ${stn}.`,
            `Landing clamps engaged at ${stn}.`,
            `Touchdown confirmed at ${stn}, Commander.`
          ]);
          covasSpeak(dkMsg, 'docked', 6000, false, 'info');
        } else if (ev.event === 'Undocked') {
          if (evCfg.shipSystems) {
            const stn = ev.StationName || 'station';
            const udMsg = pickCovasVariant('undocked', [
              `Departed ${stn}.`,
              `Undocked from ${stn}. Flight control disengaged.`,
              `Cleared docking bay at ${stn}.`
            ]);
            covasSpeak(udMsg, 'undocked', 6000, false, 'info');
          }
          if (evCfg.limpetsLow && hasLimpetCtrl && limpetCount === 0) {
            const noLimpMsg = pickCovasVariant('limpet_undock', [
              'Advisory. Limpet controller fitted, but cargo hold has no limpets.',
              'Commander, you departed without limpets in your cargo hold.',
              'Reminder: limpet controller installed, zero limpets aboard.'
            ]);
            covasSpeak(noLimpMsg, 'limpet_undock', 20000, false, 'warn');
          }
        }
      });
    }
  }
}

// =========================================================================
// ON-DEMAND BRIEFINGS (SCAN ADVICE, NATURAL SYSTEM & BODY BRIEFINGS + CODEX LORE)
// =========================================================================
function speakSystemScanAdvice() {
  const data = window.latestExplorerData;
  if (!data || !data.systemName || data.systemName === 'UNKNOWN') {
    covasSpeakNow('No system telemetry loaded yet.', 'warn');
    return;
  }

  const bodies = Array.isArray(data.bodies) ? data.bodies : [];
  const scanSuppressed = covasIsScanAdviceSuppressed(data);
  const thargBodies = bodies.filter(b => Number(b.thargoidSignals || 0) > 0);
  const guardBodies = bodies.filter(b => Number(b.guardianSignals || 0) > 0);
  const notable = bodies.filter(b => Array.isArray(b.notable) && b.notable.length > 0);

  const unscannedNow = Number(data.unscannedCount || 0);
  const totalBodiesNow = Number(data.bodyCount || bodies.length || 0);

  if (scanSuppressed && (data.ignored || unscannedNow === 0)) {
    const parts = [
      data.ignored
        ? `System ${data.systemName} is marked as ignored. Scan advice is suppressed.`
        : `Pre-charted core system ${data.systemName}. ${totalBodiesNow > 0 ? `All ${totalBodiesNow} bodies accounted for. ` : ''}Scan advice is quiet.`
    ];
    if (thargBodies.length > 0) {
      const list = thargBodies.slice(0, 3).map(b => `body ${b.shortName || b.name}, ${b.thargoidSignals} signal${b.thargoidSignals === 1 ? '' : 's'}`);
      parts.push(`Caution: Thargoid signals on ${list.join('; ')}.`);
    }
    if (guardBodies.length > 0) {
      const list = guardBodies.slice(0, 3).map(b => `body ${b.shortName || b.name}, ${b.guardianSignals} signal${b.guardianSignals === 1 ? '' : 's'}`);
      parts.push(`Guardian signals on ${list.join('; ')}.`);
    }
    if (notable.length > 0) {
      const nTop = notable[0];
      parts.push(`Note: ${nTop.notable[0].label.replace(/\([^)]*\)/g, '').trim()} on body ${nTop.shortName || nTop.name}.`);
    }
    covasSpeakNow(parts.join(' '), thargBodies.length > 0 ? 'danger' : 'info');
    return;
  }

  if (bodies.length === 0) {
    if (unscannedNow > 0 && totalBodiesNow > 0) {
      covasSpeakNow(`Discovery scan detected ${totalBodiesNow} ${totalBodiesNow === 1 ? 'body' : 'bodies'} — ${unscannedNow} unidentified. Full Spectrum System Scan recommended.`, 'info');
    } else {
      covasSpeakNow('No bodies scanned in this system yet. Run the Discovery Scanner or Full Spectrum System Scanner first.', 'warn');
    }
    return;
  }

  const toMap = bodies.filter(b => b.scanAdvice && b.scanAdvice.needsMap);
  const toBio = bodies.filter(b => b.scanAdvice && b.scanAdvice.needsBio)
    .sort((a, b) => (b.estBioValue || 0) - (a.estBioValue || 0));
  const doneHigh = bodies.filter(b => b.scanAdvice && b.scanAdvice.done);
  const unscanned = Number(data.unscannedCount || 0);
  const atmoNoBio = bodies.filter(b => b.hasAtmoLandable && Number(b.bioSignals || 0) === 0);

  if (toMap.length === 0 && toBio.length === 0 && thargBodies.length === 0 && guardBodies.length === 0) {
    let msg = '';
    if (unscanned > 0) {
      msg = `${unscanned} ${unscanned === 1 ? 'body remains' : 'bodies remain'} unscanned. Full Spectrum System Scan recommended.`;
      if (atmoNoBio.length > 0) {
        msg += ` ${atmoNoBio.length} possible ${atmoNoBio.length === 1 ? 'body' : 'bodies'} of interest already detected.`;
      }
    } else if (atmoNoBio.length > 0) {
      msg = `No confirmed mapping or biological targets, though ${atmoNoBio.length} possible ${atmoNoBio.length === 1 ? 'body' : 'bodies'} of interest ${atmoNoBio.length === 1 ? 'is' : 'are'} present.`;
    } else if (doneHigh.length > 0) {
      msg = pickCovasVariant('adv_all_done', [
        'All high-value bodies in this system have been scanned, Commander.',
        'Exploration objectives complete. No high-value mapping or exobiology targets remain.',
        'Every high-value body in this system is accounted for.'
      ]);
    } else {
      msg = 'Full Spectrum System Scan complete. No high-value mapping or exobiology targets detected in this system.';
    }

    if (notable.length > 0) {
      const nTop = notable[0];
      msg += ` Note: ${nTop.notable[0].label.replace(/\([^)]*\)/g, '').trim()} on body ${nTop.shortName || nTop.name}.`;
    }
    covasSpeakNow(msg, 'info');
    return;
  }

  const parts = [];
  if (thargBodies.length > 0) {
    const list = thargBodies.slice(0, 3).map(b => `body ${b.shortName || b.name}, ${b.thargoidSignals} signal${b.thargoidSignals === 1 ? '' : 's'}`);
    parts.push(`Caution: Thargoid signals on ${list.join('; ')}.`);
  }
  if (guardBodies.length > 0) {
    const list = guardBodies.slice(0, 3).map(b => `body ${b.shortName || b.name}, ${b.guardianSignals} signal${b.guardianSignals === 1 ? '' : 's'}`);
    parts.push(`Guardian signals on ${list.join('; ')}.`);
  }
  if (toMap.length > 0) {
    const list = toMap.slice(0, 4).map(b => {
      const pc = String(b.planetClass || '').toLowerCase();
      const isTfc = b.terraformState && b.terraformState !== '' && b.terraformState !== 'None';
      let kind = 'high value world';
      if (pc.includes('earthlike')) kind = 'Earth-like world';
      else if (pc.includes('water world')) kind = isTfc ? 'terraformable water world' : 'water world';
      else if (pc.includes('ammonia')) kind = 'ammonia world';
      else if (isTfc) kind = 'terraformable planet';
      return `body ${b.shortName || b.name}, ${kind}`;
    });
    parts.push(`Surface mapping recommended for ${list.join('; ')}.`);
    if (toMap.length > 4) parts.push(`Plus ${toMap.length - 4} more mapping targets.`);
  }

  if (toBio.length > 0) {
    const list = toBio.slice(0, 3).map(b => {
      const bp = b.bioProgress || { total: b.bioSignals || 0, done: 0 };
      const rem = Math.max(1, (bp.total || 0) - (bp.done || 0));
      const hint = b.topBioHint && b.topBioHint.species ? `, ${b.topBioHint.confirmed ? 'confirmed' : 'probable'} ${b.topBioHint.species}` : '';
      return `body ${b.shortName || b.name}, ${rem} signal${rem === 1 ? '' : 's'}${hint}`;
    });
    parts.push(`Exobiology remaining on ${list.join('; ')}.`);
    if (toBio.length > 3) parts.push(`Plus ${toBio.length - 3} more bio planets.`);
  }

  if (unscanned > 0) {
    parts.push(`${unscanned} ${unscanned === 1 ? 'body' : 'bodies'} still unscanned.`);
  }

  if (notable.length > 0) {
    const nTop = notable[0];
    parts.push(`Notable phenomenon on body ${nTop.shortName || nTop.name}: ${nTop.notable[0].label.replace(/\([^)]*\)/g, '').trim()}.`);
  }

  covasSpeakNow(`Scan advice. ${parts.join(' ')}`, thargBodies.length > 0 ? 'danger' : 'info');
}

function speakSystemSummary(sysObj) {
  const sys = sysObj || window.latestExplorerData;
  if (!sys || !sys.systemName || sys.systemName === 'UNKNOWN') {
    covasSpeakNow('No system telemetry loaded.', 'warn');
    return;
  }

  const L = window.EDCodexLore || null;
  const parts = [];
  const distSol = covasCalcDistSol(sys.starPos);
  const liveName = window.latestExplorerData ? String(window.latestExplorerData.systemName || '') : '';
  const isCurrentLive = liveName && liveName.toLowerCase() === String(sys.systemName).toLowerCase();

  if (sys.starClass) {
    const cat = sys.starCategory || (covasIsStarScoopable(sys.starClass) ? 'scoop' : 'nonscoop');
    const fuelWord = cat === 'scoop' ? 'fuel-scoopable' : (cat === 'boost' ? 'supercharge capable' : 'non-scoopable');
    const distBit = distSol !== null && distSol >= 50 ? `, ${Math.round(distSol).toLocaleString()} light years from Sol` : '';
    parts.push(`Commander, ${sys.systemName} is anchored by a ${fuelWord} class ${sys.starClass} primary star${distBit}.`);
  } else {
    const distBit = distSol !== null && distSol >= 50 ? `, lying ${Math.round(distSol).toLocaleString()} light years from Sol` : '';
    parts.push(`Here is your system briefing for ${sys.systemName}${distBit}.`);
  }

  const visits = Number(sys.visitCount || 0);
  if (sys.lastVisited && L && typeof L.buildRelativeDatePhrase === 'function') {
    const rel = L.formatRelativeTime(sys.lastVisited);
    const isJustArrived = isCurrentLive && (rel === 'just now' || rel === 'moments ago');
    if (!isJustArrived) {
      const visitLine = L.buildRelativeDatePhrase(sys.lastVisited, 'You last visited this system');
      if (visitLine) parts.push(visitLine);
    } else if (visits > 1) {
      parts.push(`This is your ${formatOrdinal(visits)} recorded visit to this system.`);
    }
  }

  const disc = Number(sys.discoveredCount || (Array.isArray(sys.bodies) ? sys.bodies.length : 0));
  const tot = Number(sys.bodyCount || 0);
  if (!sys.isPopulated && sys.systemUnregistered) {
    parts.push(`It remains unregistered with Universal Cartographics, with ${disc}${tot > 0 ? ` of ${tot}` : ''} orbital bodies catalogued.`);
  } else if (tot > 0 || disc > 0) {
    const bodyTxt = tot > 0 ? `${disc} of ${tot} orbital bodies scanned` : `${disc} scanned bodies on record`;
    const alg = sys.systemAllegiance && sys.systemAllegiance !== '---' ? ` under ${sys.systemAllegiance} jurisdiction` : '';
    const sec = sys.systemSecurity && sys.systemSecurity !== '---' ? `, ${String(sys.systemSecurity).toLowerCase()}` : '';
    parts.push(`Sensors show ${bodyTxt}${alg}${sec}.`);
  }

  if (L && typeof L.collectSystemNotables === 'function') {
    const sysNotes = L.collectSystemNotables(sys);
    if (sysNotes.length > 0) {
      const topTwo = sysNotes.slice(0, 2).map(n => `${n.label.toLowerCase()} on body ${n.body}`);
      parts.push(`Notable highlights include ${topTwo.join(' and ')}.`);
    }
  }

  const carto = Number(sys.totalCartoValue || sys.cartoValue || 0);
  const bio = Math.max(Number(sys.totalBioValue || sys.bioEstimateValue || 0), Number(sys.totalExoLoggedEffective || sys.exoLoggedEffective || 0));
  if (carto > 0 || bio > 0) {
    let valLine = `Universal Cartographics data is estimated at ${covasFmtCreditsSpeech(carto)}`;
    if (bio > 0) valLine += `, with ${covasFmtCreditsSpeech(bio)} in exobiology`;
    parts.push(`${valLine}.`);
  }

  if (covasV2Config.includeCodexLore !== false && L && sys.starClass && typeof L.getStarLore === 'function') {
    const stLore = L.getStarLore(sys.starClass);
    if (stLore && stLore.speech) parts.push(stLore.speech);
  }

  covasSpeakNow(parts.join(' '), 'info');
}

function speakBodySummary(bodyObj, sysCtx = null) {
  if (!bodyObj) {
    covasSpeakNow('Select a body first to hear its briefing.', 'warn');
    return;
  }

  const L = window.EDCodexLore || null;
  const isStar = bodyObj.bodyType === 'Star';
  const label = bodyObj.shortName || bodyObj.name || 'this body';
  const sysName = sysCtx && sysCtx.systemName ? String(sysCtx.systemName).trim() : '';
  const isPrimarySameName = !!sysName && label.trim().toLowerCase() === sysName.toLowerCase();
  const subjectPhrase = isPrimarySameName
    ? (isStar ? `the primary star of ${sysName}` : sysName)
    : `body ${label}`;
  const unreg = covasIsBodyUnregistered(bodyObj, sysCtx);
  const ffEligible = covasIsBodyFirstFootfallEligible(bodyObj, sysCtx);
  const cmdrFF = !!bodyObj.footfalledByCmdr;
  const parts = [];

  if (isStar) {
    const st = bodyObj.starType || 'unknown';
    const cat = bodyObj.starCategory || (covasIsStarScoopable(st) ? 'scoop' : 'nonscoop');
    const fuelWord = cat === 'scoop' ? 'fuel-scoopable' : (cat === 'boost' ? 'Frame Shift Drive supercharge capable' : 'non-scoopable');
    parts.push(`Commander, ${subjectPhrase} is a ${fuelWord} class ${st} star.`);
    const details = [];
    if (bodyObj.stellarMass) details.push(`${Number(bodyObj.stellarMass).toFixed(2)} solar masses`);
    if (bodyObj.tempK) details.push(`a surface temperature of ${Number(bodyObj.tempK).toLocaleString()} Kelvin`);
    if (bodyObj.ageMY) details.push(`an estimated age of ${Number(bodyObj.ageMY).toLocaleString()} million years`);
    if (details.length > 0) parts.push(`Telemetry measures ${formatSpokenList(details, 3)}.`);
    if (unreg) parts.push('It has not yet been registered with Universal Cartographics.');
  } else {
    const pc = String(bodyObj.planetClass || 'planet').replace(/Sudarsky /i, '');
    const isTfc = bodyObj.terraformState && bodyObj.terraformState !== '' && bodyObj.terraformState !== 'None';
    const landWord = bodyObj.landable ? 'landable' : 'non-landable';
    const gravTxt = bodyObj.gravityG ? ` with ${Number(bodyObj.gravityG).toFixed(2)} G gravity` : '';
    const tempTxt = bodyObj.tempK ? ` at ${Number(bodyObj.tempK).toLocaleString()} Kelvin` : '';
    parts.push(`Commander, ${subjectPhrase} is a ${landWord} ${isTfc ? 'terraformable ' : ''}${pc.toLowerCase()}${gravTxt}${tempTxt}.`);

    if (cmdrFF) {
      if (bodyObj.firstFootfallTs && L && typeof L.buildRelativeDatePhrase === 'function') {
        parts.push(L.buildRelativeDatePhrase(bodyObj.firstFootfallTs, 'You claimed First Footfall here'));
      } else {
        parts.push('You were the first Commander to set foot on its surface.');
      }
    } else if (unreg && ffEligible) {
      parts.push('This world is completely uncharted and still open for First Footfall.');
    } else if (unreg) {
      parts.push('It remains unregistered with Universal Cartographics.');
    } else if (ffEligible) {
      parts.push('No Commander has yet claimed First Footfall on its surface.');
    }

    const sigParts = [];
    if (Number(bodyObj.thargoidSignals || 0) > 0) sigParts.push(`${bodyObj.thargoidSignals} Thargoid`);
    if (Number(bodyObj.guardianSignals || 0) > 0) sigParts.push(`${bodyObj.guardianSignals} Guardian`);
    if (Number(bodyObj.bioSignals || 0) > 0) sigParts.push(`${bodyObj.bioSignals} biological`);
    if (Number(bodyObj.geoSignals || 0) > 0) sigParts.push(`${bodyObj.geoSignals} geological`);
    if (Number(bodyObj.miningSignals || 0) > 0) sigParts.push(`${bodyObj.miningSignals} planetary mining`);
    if (sigParts.length > 0) parts.push(`Surface sensors report ${formatSpokenList(sigParts, 4)} signals.`);

    const bodyNoFoot = covasIsDisembarkBlocked(bodyObj);
    const bodyNightSide = covasIsNightSideRequired(bodyObj);
    if (bodyNoFoot) {
      parts.push('Surface gravity exceeds 2.7 G. Disembarking on foot is unavailable; biological scans are limited to SRV Codex only.');
    } else if (bodyNightSide) {
      parts.push('Surface temperature exceeds 800 Kelvin. Land on the night side to disembark on foot.');
    }
    if (!bodyNoFoot && bodyObj.topBioHint && bodyObj.topBioHint.species) {
      parts.push(`Primary ${bodyObj.topBioHint.confirmed ? 'confirmed' : 'probable'} exobiology target: ${bodyObj.topBioHint.species}.`);
    }
  }

  if (L && typeof L.getBodyAllNotables === 'function') {
    const notes = L.getBodyAllNotables(bodyObj);
    if (notes.length > 0) {
      parts.push(`Notably, scans highlight ${notes.slice(0, 2).map(n => n.speech).join(' and ')}.`);
    }
  } else if (Array.isArray(bodyObj.notable) && bodyObj.notable.length > 0) {
    parts.push(`Notably, scans highlight ${bodyObj.notable[0].label.replace(/\([^)]*\)/g, '').trim()}.`);
  }

  const noFootValBlock = !isStar && covasIsDisembarkBlocked(bodyObj);
  const cartoVal = Number(bodyObj.estValue || 0);
  const bioVal = noFootValBlock ? 0 : Number(bodyObj.estBioValue || 0);
  if (cartoVal > 0 || bioVal > 0) {
    let pLine = `Cartography value is estimated at ${covasFmtCreditsSpeech(cartoVal)}`;
    if (bioVal > 0) pLine += `, alongside ${covasFmtCreditsSpeech(bioVal)} in exobiology`;
    parts.push(`${pLine}.`);
  }

  if (covasV2Config.includeCodexLore !== false && L) {
    if (!isStar && !noFootValBlock && bodyObj.topBioHint && bodyObj.topBioHint.species && typeof L.getExobioLore === 'function') {
      const bioLore = L.getExobioLore(bodyObj.topBioHint.species, '');
      if (bioLore && bioLore.speech) parts.push(bioLore.speech);
    } else if (typeof L.getBodyLore === 'function') {
      const bLore = L.getBodyLore(bodyObj);
      if (bLore && bLore.speech) parts.push(bLore.speech);
    }
  }

  covasSpeakNow(parts.join(' '), 'info');
}

function speakStationSummary(stationOrGroup, hostBody = null, sysCtx = null) {
  if (!stationOrGroup) {
    covasSpeakNow('No station or orbital facility selected.', 'warn');
    return;
  }

  const withIndefArticle = (phrase) => {
    const clean = String(phrase || 'facility').trim();
    return /^[aeiou]/i.test(clean) ? `an ${clean}` : `a ${clean}`;
  };

  const sysName = (sysCtx && sysCtx.systemName) ? String(sysCtx.systemName).trim() : '';
  const hostLabel = hostBody
    ? (hostBody.shortName || hostBody.name || '')
    : (stationOrGroup.hostNode ? (stationOrGroup.hostNode.displayLabel || stationOrGroup.hostNode.name || '') : '');
  const hostIsStar = !!(hostBody && hostBody.bodyType === 'Star');
  const hasHostBody = !!hostLabel;
  const hostPhrase = hasHostBody
    ? (hostIsStar && sysName && hostLabel.toLowerCase() === sysName.toLowerCase()
        ? `the primary star of ${sysName}`
        : `body ${hostLabel}`)
    : (sysName || 'this system');

  const grpT = String(stationOrGroup.groupType || '').toLowerCase();
  const items = Array.isArray(stationOrGroup.items) ? stationOrGroup.items : [];
  const total = Number(stationOrGroup.totalCount || items.length || 0);
  const isCarrKind = grpT === 'carriers' || (/carrier/.test(String(stationOrGroup.kind || '')) && grpT !== 'strongholds');
  const isGroupCall = !!(stationOrGroup.isGroup || items.length > 1 || total > 1 || (Array.isArray(stationOrGroup.items) && items.length === 0 && total > 0));

  if (isGroupCall) {
    const parts = [];
    const sampleNames = items.slice(0, 3).map(s => s.name).filter(Boolean);
    const sysLoc = hasHostBody ? `orbiting ${hostPhrase}` : `in ${hostPhrase}`;
    const nearLoc = hasHostBody ? `near ${hostPhrase}` : `in ${hostPhrase}`;
    if (isCarrKind) {
      parts.push(`Commander, sensors detect ${total} Fleet ${total === 1 ? 'Carrier' : 'Carriers'} ${sysLoc}.`);
      if (sampleNames.length > 0) parts.push(`Active transponders include ${formatSpokenList(sampleNames, 3)}.`);
    } else if (grpT === 'strongholds') {
      parts.push(`Commander, sensors detect ${total} Powerplay Stronghold ${total === 1 ? 'Carrier' : 'Carriers'} stationed ${nearLoc}.`);
      if (sampleNames.length > 0) parts.push(`Active strongholds include ${formatSpokenList(sampleNames, 3)}.`);
    } else if (grpT === 'engineers') {
      parts.push(`Commander, there are ${total} Engineer bases located on ${hostPhrase}.`);
      if (sampleNames.length > 0) parts.push(`Workshops include ${formatSpokenList(sampleNames, 3)}.`);
    } else if (grpT === 'beacons') {
      parts.push(`Commander, sensors detect ${total} tourist beacons ${nearLoc}.`);
      if (sampleNames.length > 0) parts.push(`Notable beacons include ${formatSpokenList(sampleNames, 3)}.`);
    } else if (grpT === 'surface') {
      parts.push(`Commander, there are ${total} planetary surface facilities on ${hostPhrase}.`);
      if (sampleNames.length > 0) parts.push(`Sites include ${formatSpokenList(sampleNames, 3)}.`);
    } else if (grpT === 'megaships') {
      parts.push(`Commander, there are ${total} megaships operating ${nearLoc}.`);
      if (sampleNames.length > 0) parts.push(`Detected vessels include ${formatSpokenList(sampleNames, 3)}.`);
    } else if (grpT === 'installations') {
      parts.push(`Commander, there are ${total} space installations detected ${nearLoc}.`);
      if (sampleNames.length > 0) parts.push(`Sites include ${formatSpokenList(sampleNames, 3)}.`);
    } else {
      parts.push(`Commander, there are ${total} orbital starports ${hasHostBody ? `around ${hostPhrase}` : `in ${hostPhrase}`}.`);
      if (sampleNames.length > 0) parts.push(`Key stations include ${formatSpokenList(sampleNames, 3)}.`);
    }
    covasSpeakNow(parts.join(' '), 'info');
    return;
  }

  const st = items.length > 0 ? items[0] : stationOrGroup;
  if (!st || !st.name) {
    covasSpeakNow('Facility telemetry unavailable.', 'warn');
    return;
  }

  const parts = [];
  const rawType = String(st.type || '').trim();
  const iconKind = String(st.stationIcon || stationOrGroup.kind || '').toLowerCase();
  const isSurf = !!(st.isSurface || st.stationCategory === 'surface' || st.stationCategory === 'settlement' || st.stationCategory === 'engineer' || grpT === 'surface' || grpT === 'engineers');
  const isCarr = isCarrKind || /fleet carrier|squadron carrier/i.test(rawType) || iconKind === 'fleet_carrier' || iconKind === 'squadron_carrier' || iconKind === 'fleet_carrier_decom';
  const isNonDock = !!(st.isNonDockable || ['installation', 'dredger', 'megaship_nondockable', 'tourist_beacon'].includes(iconKind));
  const typePhrase = rawType || (isCarr ? 'Fleet Carrier' : (isSurf ? 'planetary surface facility' : 'orbital starport'));
  const locPrep = isSurf ? 'located on the surface of' : (hasHostBody ? 'orbiting' : 'in');
  const locTarget = hasHostBody ? hostPhrase : (sysName || 'this system');
  const distBit = Number(st.distLS || 0) > 0
    ? `, ${Math.round(Number(st.distLS)).toLocaleString()} light seconds from arrival`
    : '';

  parts.push(`Commander, ${st.name} is ${withIndefArticle(typePhrase)} ${locPrep} ${locTarget}${distBit}.`);

  const padMap = { L: 'Large', M: 'Medium', S: 'Small' };
  const padWord = !isNonDock && st.pad && padMap[String(st.pad).toUpperCase()] ? padMap[String(st.pad).toUpperCase()] : '';
  const eco = (!isCarr && st.economy && st.economy !== '---' && st.economy !== 'None' && st.economy !== 'Private Enterprise') ? st.economy : '';
  const fac = (!isCarr && st.faction && st.faction !== '---' && st.faction !== 'Fleet Carrier') ? st.faction : '';

  if (isNonDock) {
    parts.push('This is a non-dockable orbital point of interest.');
  }
  const detailBits = [];
  if (padWord) detailBits.push(`${padWord} landing pads`);
  if (eco) detailBits.push(`${withIndefArticle(eco)} economy`);
  if (fac) detailBits.push(`controlled by ${fac}`);
  if (detailBits.length > 0) {
    parts.push(`Facility records list ${formatSpokenList(detailBits, 3)}.`);
  }

  const hasRestock = !!(st.hasRestock || st.hasRearm);
  const svcs = [];
  if (st.hasUC) svcs.push('Universal Cartographics');
  if (st.hasVista) svcs.push('Vista Genomics');
  if (st.hasShipyard) svcs.push('Shipyard');
  if (st.hasOutfitting) svcs.push('Outfitting');
  if (st.hasMarket) svcs.push('Commodities Market');
  if (st.hasRefuel && st.hasRepair && hasRestock) {
    svcs.push('full Refuel, Repair and Restock');
  } else {
    if (st.hasRefuel) svcs.push('Refuel');
    if (st.hasRepair) svcs.push('Repair');
    if (hasRestock) svcs.push('Restock');
  }
  if (st.hasBlackMarket) svcs.push('Black Market');

  if (svcs.length > 0) {
    parts.push(`Confirmed services include ${formatSpokenList(svcs, 6)}.`);
  } else if (!isNonDock && st.fromLiveJournal) {
    parts.push('Live scanner telemetry confirms this facility in the system, though full station services are not yet catalogued.');
  }

  covasSpeakNow(parts.join(' '), 'info');
}

function speakBeltSummary(beltObj, hostStar = null, sysCtx = null) {
  if (!beltObj) {
    covasSpeakNow('Select an asteroid belt first to hear its briefing.', 'warn');
    return;
  }

  const parts = [];
  const bName = beltObj.name || beltObj.shortLabel || 'this asteroid belt';
  const cls = beltObj.ringClassLabel || beltObj.ringClass || 'Rocky';
  const res = beltObj.reserveLabel ? ` with ${beltObj.reserveLabel.toLowerCase()}` : '';
  parts.push(`Commander, ${bName} is a ${cls.toLowerCase()} asteroid belt${res}.`);

  const fmtDist = (meters) => {
    const m = Number(meters || 0);
    if (m <= 0) return '';
    const ls = m / 299792458;
    if (ls >= 1) return `${ls >= 100 ? Math.round(ls).toLocaleString() : ls.toFixed(1)} light seconds`;
    const mm = m / 1e6;
    if (mm >= 1) return `${Math.round(mm).toLocaleString()} megameters`;
    return `${Math.round(m / 1000).toLocaleString()} kilometers`;
  };

  const inTxt = fmtDist(beltObj.innerRad);
  const outTxt = fmtDist(beltObj.outerRad);
  if (inTxt && outTxt) {
    parts.push(`It spans from ${inTxt} out to ${outTxt} from its host star.`);
  }

  const massMT = Number(beltObj.massMT || 0);
  if (massMT > 0) {
    const massSpeech = massMT >= 1e9
      ? `${(massMT / 1e9).toFixed(1)} billion megatonnes`
      : (massMT >= 1e6 ? `${(massMT / 1e6).toFixed(1)} million megatonnes` : `${Math.round(massMT).toLocaleString()} megatonnes`);
    parts.push(`Estimated total asteroid mass is ${massSpeech}.`);
  }

  if (/metallic|icy/i.test(cls)) {
    parts.push(`${cls} belts are prime targets for core and laser resource extraction.`);
  }

  covasSpeakNow(parts.join(' '), 'info');
}

const COVAS_EXOBIO_GENUS_LORE = {
  aleoida: 'Aleoida are hardy vascular organisms with splayed, petal-like fronds that capture faint solar radiation across tenuous atmospheres.',
  bacterium: 'Bacterium form dense colonial mats directly across planetary regolith, metabolizing trace atmospheric gases or volcanic minerals.',
  cactoida: 'Cactoida are thick-skinned succulent exoflora adapted to retain internal moisture across arid, high-radiation terrain.',
  clypeus: 'Clypeus feature broad, shield-shaped canopies engineered to collect atmospheric humidity and shield their central stalks from stellar radiation.',
  concha: 'Concha grow in rugged, shell-like casings anchored in rocky valleys, unfurling delicate inner membranes to absorb nutrients.',
  electricae: 'Electricae are rare bioluminescent organisms that harvest energy from intense stellar winds and high-energy radiation around luminous stars.',
  fonticulua: 'Fonticulua thrive on frigid icy worlds, drawing trace volatiles through porous dome structures that vent excess gases into thin atmospheres.',
  frutexa: 'Frutexa are low-lying, multi-branched shrub organisms that anchor into rough rocky ridges and hillsides.',
  fumerola: 'Fumerola are extremophile flora clustered tightly around active volcanic vents, thriving on superheated geothermal emissions.',
  fungoida: 'Fungoida are tough, fungal-like organisms favoring rugged mountain slopes and high-elevation rock formations.',
  osseus: 'Osseus form calcified, bone-like exoskeletons that withstand harsh surface conditions on rocky terrains.',
  recepta: 'Recepta are large, cup-shaped atmospheric organisms that filter airborne particulates and moisture across high-pressure or sulphur-rich worlds.',
  stratum: 'Stratum develop thick, layered organic plates across flat sedimentary plains, prized by Vista Genomics for their resilient cellular structure.',
  tubus: 'Tubus grow as tall, hollow chimney-like columns across flat terrain, regulating internal heat and dispersing spores on tenuous winds.',
  tussock: 'Tussock form dense clusters of fibrous grass-like blades that spread across wide flatlands in thin atmospheres.',
  anemone: 'Luteolum and Bioluminescent Anemones are vacuum-hardy organisms found near luminous stars, absorbing high-energy radiation directly.',
  'brain tree': 'Brain Trees are ancient, Guardian-associated neural flora that produce mineral-rich growths across volcanic surfaces.',
  'bark mound': 'Bark Mounds are resilient biological formations clustered around geothermal vents in nebula regions.'
};

function speakExobioLore(species, genus = '') {
  const sp = String(species || '').trim();
  const gn = String(genus || '').trim();
  if (!sp && !gn) {
    covasSpeakNow('No biological specimen selected.', 'warn');
    return;
  }
  const displayName = sp || gn;
  const L = window.EDCodexLore || null;
  let loreSpeech = '';
  if (L && typeof L.getExobioLore === 'function') {
    const entry = L.getExobioLore(sp, gn);
    if (entry) loreSpeech = String(entry.speech || entry.summary || '').trim();
  }
  if (!loreSpeech) {
    const lookup = `${gn} ${sp}`.toLowerCase();
    const matchKey = Object.keys(COVAS_EXOBIO_GENUS_LORE).find(k => lookup.includes(k));
    if (matchKey) loreSpeech = COVAS_EXOBIO_GENUS_LORE[matchKey];
  }
  const msg = loreSpeech
    ? `Codex analysis for ${displayName}. ${loreSpeech}`
    : `Codex analysis for ${displayName}. Complete genetic profile verified and archived for Vista Genomics.`;
  covasSpeakNow(msg, 'info');
}

window.speakSystemScanAdvice = speakSystemScanAdvice;
window.speakSystemSummary = speakSystemSummary;
window.speakBodySummary = speakBodySummary;
window.speakStationSummary = speakStationSummary;
window.speakBeltSummary = speakBeltSummary;
window.speakExobioLore = speakExobioLore;
window.runCovasV3Engine = runCovasV3Engine;
window.covasSpeak = covasSpeak;
window.covasSpeakNow = covasSpeakNow;

// =========================================================================
// COVAS 5.1 SETTINGS TAB UI (7 COLLAPSIBLE CATEGORIES + ROLE PROFILES + ▶ TEST)
// =========================================================================
function setCovasV2Prop(key, value, fromSlider = false) {
  covasV2Config[key] = value;
  saveCovasConfig();
  if (key === 'voiceName' && typeof window.edTtsPrewarm === 'function') {
    const coreTts = (window.ED_COVAS_CORE_PHRASES || []).map(prepareTextForTts);
    window.edTtsPrewarm(value, [], coreTts);
  }
  if (fromSlider) {
    if (key === 'volume') {
      const el = document.getElementById('covasVolVal');
      if (el) el.innerText = `${Math.round(value * 100)}%`;
    } else if (key === 'rate') {
      const el = document.getElementById('covasRateVal');
      if (el) el.innerText = `${Number(value).toFixed(2)}x`;
    } else if (key === 'pitch') {
      const el = document.getElementById('covasPitchVal');
      if (el) el.innerText = `${Number(value).toFixed(2)}`;
    }
  } else {
    refreshCovasV2SettingsUI();
  }
}

function updateCovasHeaderCounters() {
  const ev = covasV2Config.events || {};
  const total = Object.keys(COVAS_V4_DEFAULTS.events).length;
  const armed = Object.values(ev).filter(Boolean).length;
  const armedEl = document.getElementById('covasArmedCount');
  if (armedEl) {
    armedEl.innerText = `${armed}/${total} TRIGGERS ARMED`;
    armedEl.className = `ed-badge ${armed === 0 ? 'warn' : 'ok'}`;
  }

  COVAS_CATEGORY_DEFS.forEach(cat => {
    const badge = document.getElementById(`covasCatCount_${cat.id}`);
    if (!badge) return;
    const catTotal = cat.items.length;
    const catArmed = cat.items.filter(([k]) => !!ev[k]).length;
    badge.innerText = `${catArmed}/${catTotal}`;
    badge.style.color = catArmed === catTotal ? 'var(--ed-green)' : (catArmed > 0 ? 'var(--ed-highlight)' : '#6b7c93');
    badge.style.borderColor = catArmed === catTotal ? 'var(--ed-green)' : (catArmed > 0 ? 'var(--ed-highlight)' : '#2c3a4f');
  });

  document.querySelectorAll('.covas-profile-pill').forEach(btn => {
    const isActive = btn.dataset.profile === (covasV2Config.activeProfile || '');
    btn.style.borderColor = isActive ? 'var(--ed-orange)' : '';
    btn.style.background = isActive ? 'rgba(255, 113, 0, 0.22)' : '';
    btn.style.color = isActive ? '#fff' : '';
  });
}

function setCovasV2Event(evKey, checked) {
  covasV2Config.events[evKey] = !!checked;
  covasV2Config.activeProfile = 'custom';
  saveCovasConfig();
  updateCovasHeaderCounters();
}

function setCovasStartupOption(optKey, checked) {
  if (!covasV2Config.startupOptions) {
    covasV2Config.startupOptions = { ...COVAS_V4_DEFAULTS.startupOptions };
  }
  covasV2Config.startupOptions[optKey] = !!checked;
  saveCovasConfig();
}
window.setCovasStartupOption = setCovasStartupOption;

function setCovasIncludeCodexLore(checked) {
  covasV2Config.includeCodexLore = !!checked;
  saveCovasConfig();
}
window.setCovasIncludeCodexLore = setCovasIncludeCodexLore;

function setCovasCategoryAll(catId, enable) {
  const cat = COVAS_CATEGORY_DEFS.find(c => c.id === catId);
  if (!cat) return;
  cat.items.forEach(([k]) => {
    covasV2Config.events[k] = !!enable;
  });
  covasV2Config.activeProfile = 'custom';
  saveCovasConfig();
  refreshCovasV2SettingsUI();
}
window.setCovasCategoryAll = setCovasCategoryAll;

function toggleCovasCategory(catId) {
  covasOpenCats[catId] = !covasOpenCats[catId];
  saveCovasOpenCategories();
  refreshCovasV2SettingsUI();
}
window.toggleCovasCategory = toggleCovasCategory;

function setAllCovasCategoriesOpen(open) {
  COVAS_CATEGORY_DEFS.forEach(c => {
    covasOpenCats[c.id] = !!open;
  });
  saveCovasOpenCategories();
  refreshCovasV2SettingsUI();
}
window.setAllCovasCategoriesOpen = setAllCovasCategoriesOpen;

function setCovasV2Preset(mode) {
  const def = COVAS_PROFILE_DEFS[mode] || COVAS_PROFILE_DEFS.default;
  const allKeys = Object.keys(COVAS_V4_DEFAULTS.events);

  if (def.keys === null) {
    allKeys.forEach(k => { covasV2Config.events[k] = !!COVAS_V4_DEFAULTS.events[k]; });
  } else if (def.keys === 'ALL') {
    allKeys.forEach(k => { covasV2Config.events[k] = true; });
  } else {
    const allow = new Set(def.keys);
    allKeys.forEach(k => { covasV2Config.events[k] = allow.has(k); });
  }
  covasV2Config.activeProfile = mode;
  saveCovasConfig();
  refreshCovasV2SettingsUI();
}
window.setCovasV2Preset = setCovasV2Preset;

function buildCovasV2SettingsHtml() {
  const c = covasV2Config;
  const ev = c.events || {};
  const voices = getSortedSpeechVoices();
  const resolved = resolveCovasVoice();
  const activeVoiceName = c.voiceName || (resolved ? resolved.name : '');
  const totalTriggers = Object.keys(COVAS_V4_DEFAULTS.events).length;
  const armedTriggers = Object.values(ev).filter(Boolean).length;
  const audioIco = typeof window.edHudIcon === 'function' ? window.edHudIcon('audio') : '●';
  const activeProf = c.activeProfile || '';

  const voiceOptions = voices.length > 0
    ? voices.map(v => `<option value="${v.name.replace(/"/g, '&quot;')}" ${v.name === activeVoiceName ? 'selected' : ''}>${v.name} (${v.lang})</option>`).join('')
    : `<option value="">System Default Voice</option>`;

  const profilePillsHtml = Object.entries(COVAS_PROFILE_DEFS).map(([key, def]) => {
    const isActive = activeProf === key;
    const activeStyle = isActive
      ? 'border-color:var(--ed-orange); background:rgba(255,113,0,0.22); color:#fff;'
      : '';
    return `<button type="button" class="visual-pill covas-profile-pill" data-profile="${key}" style="${activeStyle}" title="${def.title}" onclick="setCovasV2Preset('${key}')">${def.label}</button>`;
  }).join('');

  const mkToggle = (key, label) => `
    <div style="display:flex; align-items:center; gap:4px; min-width:0;">
      <label class="covas-toggle-row" style="flex:1; padding:3px 7px; font-size:10.5px; margin:0; min-width:0;">
        <input type="checkbox" ${ev[key] ? 'checked' : ''} onchange="setCovasV2Event('${key}', this.checked)">
        <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${label}">${label}</span>
      </label>
      <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:9px; line-height:1.15; flex-shrink:0;" onclick="testCovasTrigger('${key}')" title="Test voice line for: ${label}">▶</button>
    </div>
  `;

  const categoriesHtml = COVAS_CATEGORY_DEFS.map(cat => {
    const isOpen = !!covasOpenCats[cat.id];
    const catTotal = cat.items.length;
    const catArmed = cat.items.filter(([k]) => !!ev[k]).length;
    const badgeCol = catArmed === catTotal ? 'var(--ed-green)' : (catArmed > 0 ? 'var(--ed-highlight)' : '#6b7c93');
    const badgeBorder = catArmed === catTotal ? 'var(--ed-green)' : (catArmed > 0 ? 'var(--ed-highlight)' : '#2c3a4f');

    return `
      <div style="background:rgba(0,0,0,0.42); border:1px solid ${isOpen ? 'var(--ed-highlight)' : 'var(--ed-border)'};">
        <div onclick="toggleCovasCategory('${cat.id}')" style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 10px; cursor:pointer; background:rgba(255,255,255,0.03); user-select:none;">
          <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
            <span style="color:var(--ed-highlight); font-size:11px; width:12px; flex-shrink:0;">${isOpen ? '▼' : '▶'}</span>
            <div style="min-width:0;">
              <div style="font-family:monospace; font-size:11.5px; font-weight:bold; letter-spacing:1.3px; color:#fff;">${cat.title}</div>
              <div style="font-size:10px; color:#8fa3bc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cat.desc}</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
            <span id="covasCatCount_${cat.id}" style="font-family:monospace; font-size:10.5px; font-weight:bold; padding:1px 6px; border:1px solid ${badgeBorder}; color:${badgeCol}; background:rgba(0,0,0,0.45);">${catArmed}/${catTotal}</span>
            <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="event.stopPropagation(); setCovasCategoryAll('${cat.id}', true)" title="Enable all triggers in ${cat.title}">ALL</button>
            <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="event.stopPropagation(); setCovasCategoryAll('${cat.id}', false)" title="Disable all triggers in ${cat.title}">NONE</button>
          </div>
        </div>
        ${isOpen ? `
          <div style="padding:8px 10px; border-top:1px dashed rgba(255,255,255,0.09); display:grid; grid-template-columns: 1fr 1fr; gap:5px 10px;">
            ${cat.items.map(([k, lbl]) => mkToggle(k, lbl)).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  return `
    <div id="covasV2Panel" style="display:flex; flex-direction:column; gap:8px;">
      <!-- TOP STATUS & VOICE BAR -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:7px 10px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div style="display:flex; align-items:center; gap:9px; flex-wrap:wrap;">
          <button type="button" class="btn ${c.enabled ? '' : 'btn-outline'} btn-small" onclick="setCovasV2Prop('enabled', ${!c.enabled}, false)">
            ${c.enabled ? `${audioIco} COVAS 5.1 ONLINE` : '○ COVAS MUTED'}
          </button>
          <div style="min-width:220px;">
            <select style="padding:4px 8px; font-size:11px;" onchange="setCovasV2Prop('voiceName', this.value, false)">
              ${voiceOptions}
            </select>
          </div>
          <span id="covasArmedCount" class="ed-badge ${armedTriggers === 0 ? 'warn' : 'ok'}" style="font-size:10px;">${armedTriggers}/${totalTriggers} TRIGGERS ARMED</span>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-small" onclick="testCovasV2Sample('voice')">▶ TEST VOICE</button>
          <button type="button" class="btn btn-outline btn-small" onclick="testCovasV2Sample('scan')">▶ TEST SCAN</button>
          <button type="button" class="btn btn-outline btn-small" onclick="testCovasV2Sample('tactical')">▶ TEST TACTICAL</button>
        </div>
      </div>

      <!-- SLIDERS + COVAS ROLE PROFILES -->
      <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:7px;">
        <div class="visual-control-card" style="padding:5px 9px;">
          <div class="visual-control-head" style="margin-bottom:2px;"><span>VOLUME</span><b id="covasVolVal">${Math.round((c.volume ?? 0.9) * 100)}%</b></div>
          <input type="range" min="0" max="1" step="0.05" value="${c.volume ?? 0.9}" oninput="setCovasV2Prop('volume', Number(this.value), true)">
        </div>
        <div class="visual-control-card" style="padding:5px 9px;">
          <div class="visual-control-head" style="margin-bottom:2px;"><span>SPEECH RATE</span><b id="covasRateVal">${Number(c.rate ?? 1.02).toFixed(2)}x</b></div>
          <input type="range" min="0.7" max="1.4" step="0.02" value="${c.rate ?? 1.02}" oninput="setCovasV2Prop('rate', Number(this.value), true)">
        </div>
        <div class="visual-control-card" style="padding:5px 9px;">
          <div class="visual-control-head" style="margin-bottom:2px;"><span>PITCH</span><b id="covasPitchVal">${Number(c.pitch ?? 1.0).toFixed(2)}</b></div>
          <input type="range" min="0.6" max="1.4" step="0.05" value="${c.pitch ?? 1.0}" oninput="setCovasV2Prop('pitch', Number(this.value), true)">
        </div>
      </div>

      <!-- COVAS PROFILES BAR + EXPAND/COLLAPSE ALL -->
      <div class="visual-control-card" style="padding:6px 10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span style="font-family:monospace; font-size:10.5px; color:var(--ed-orange); font-weight:bold; letter-spacing:1.2px; margin-right:2px;">COVAS PROFILES:</span>
          ${profilePillsHtml}
        </div>
        <div style="display:flex; gap:5px; flex-shrink:0;">
          <button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px;" onclick="setAllCovasCategoriesOpen(true)">▼ EXPAND ALL</button>
          <button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px;" onclick="setAllCovasCategoriesOpen(false)">▶ COLLAPSE ALL</button>
        </div>
      </div>

      <!-- STARTUP BRIEFING CONTENT OPTIONS (TODO-032) -->
      <div class="visual-control-card" style="padding:6px 10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span style="font-family:monospace; font-size:10.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1.1px;">STARTUP BRIEFING:</span>
          <label style="display:inline-flex; align-items:center; gap:4px; font-family:monospace; font-size:10.5px; color:#d8e4f2; cursor:pointer;">
            <input type="checkbox" ${c.startupOptions?.includeLocation !== false ? 'checked' : ''} onchange="setCovasStartupOption('includeLocation', this.checked)">
            <span>Location</span>
          </label>
          <label style="display:inline-flex; align-items:center; gap:4px; font-family:monospace; font-size:10.5px; color:#d8e4f2; cursor:pointer;">
            <input type="checkbox" ${c.startupOptions?.includeShip !== false ? 'checked' : ''} onchange="setCovasStartupOption('includeShip', this.checked)">
            <span>Active Ship</span>
          </label>
          <label style="display:inline-flex; align-items:center; gap:4px; font-family:monospace; font-size:10.5px; color:#d8e4f2; cursor:pointer;">
            <input type="checkbox" ${c.startupOptions?.includeMissions !== false ? 'checked' : ''} onchange="setCovasStartupOption('includeMissions', this.checked)">
            <span>Missions</span>
          </label>
          <label style="display:inline-flex; align-items:center; gap:4px; font-family:monospace; font-size:10.5px; color:#d8e4f2; cursor:pointer;">
            <input type="checkbox" ${c.startupOptions?.includeUnsoldData ? 'checked' : ''} onchange="setCovasStartupOption('includeUnsoldData', this.checked)">
            <span>Unsold Data</span>
          </label>
          <span style="color:#3e516b;">|</span>
          <label style="display:inline-flex; align-items:center; gap:4px; font-family:monospace; font-size:10.5px; color:#ffe0b2; cursor:pointer;" title="Include Codex Archive lore paragraphs when clicking manual COVAS buttons on System Map or Body Info">
            <input type="checkbox" ${c.includeCodexLore !== false ? 'checked' : ''} onchange="setCovasIncludeCodexLore(this.checked)">
            <span>Include Codex Lore on COVAS buttons</span>
          </label>
        </div>
        <button type="button" data-covas-btn="1" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange);" onclick="speakCovasStartupBriefing()" title="Play your live COVAS startup briefing right now">▶ PLAY BRIEFING</button>
      </div>

      <!-- 7 COLLAPSIBLE CATEGORIES ACCORDION LIST -->
      <div id="covasAccordionList" style="display:flex; flex-direction:column; gap:6px; max-height:375px; overflow-y:auto; padding-right:4px;">
        ${categoriesHtml}
      </div>

      <!-- LIVE VOICE LOG -->
      <div class="visual-control-card" style="padding:5px 9px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px; font-family:monospace; font-size:10px;">
          <span style="color:var(--ed-highlight); font-weight:bold; letter-spacing:1px;">LIVE COVAS VOICE LOG (SESSION)</span>
          <span style="color:#7789a0;">${isCovasPopoutMuted() ? '○ Muted in Pop-Out window (plays in main window)' : '● 7 Categories · 54 Triggers · Click ▶ to Preview'}</span>
        </div>
        <div id="covasLiveLogBox" style="font-family:monospace; font-size:10.5px; line-height:1.35; max-height:54px; overflow-y:auto;">
          ${buildCovasLogHtml()}
        </div>
      </div>
    </div>
  `;
}

function refreshCovasV2SettingsUI() {
  const panel = document.getElementById('covasV2Panel');
  const prevScroll = document.getElementById('covasAccordionList')?.scrollTop || 0;
  if (panel && panel.parentElement) {
    panel.parentElement.innerHTML = buildCovasV2SettingsHtml();
    const listEl = document.getElementById('covasAccordionList');
    if (listEl) listEl.scrollTop = prevScroll;
  }
}

function isCovasSettingsTabActive(win) {
  if (!win) return false;
  if (win.querySelector('#systemSettingsPanel, #mapVisualsSettingsPanel, #commsSettingsPanel, #immersionSettingsPanel')) return false;
  if (win.querySelector('.covas-events-grid')) return true;
  const tabBtn = win.querySelector('button[data-settings-tab="covas"]');
  if (tabBtn) return !tabBtn.classList.contains('btn-outline');
  const btns = Array.from(win.querySelectorAll('button'));
  return btns.some(b => /^COVAS(\s+VOICE)?$/i.test(String(b.textContent || '').trim()) && !b.classList.contains('btn-outline'));
}

function findSettingsContentBody(win) {
  let container = win;
  while (container && container.children.length === 1) {
    container = container.children[0];
  }
  const kids = Array.from(container.children);
  const headerIdx = kids.findIndex(el => /COMMAND CENTER SETTINGS/i.test(el.textContent || ''));
  if (headerIdx >= 0 && kids[headerIdx + 1]) {
    return kids[headerIdx + 1];
  }
  const legacy = win.querySelector('.covas-events-grid');
  if (legacy) return legacy.parentElement;
  return null;
}

function injectCovasV2IntoSettingsModal() {
  const win = document.querySelector('.settings-window');
  if (!win || win.querySelector('#covasV2Panel')) return;
  if (!isCovasSettingsTabActive(win)) return;

  const targetBody = findSettingsContentBody(win);
  if (targetBody) {
    targetBody.style.maxHeight = 'none';
    targetBody.style.overflow = 'visible';
    targetBody.innerHTML = buildCovasV2SettingsHtml();
  }
}

function initCovasV3Observer() {
  if (window._edCovasV2Init) return;
  window._edCovasV2Init = true;

  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
      if (document.getElementById('covasV2Panel')) refreshCovasV2SettingsUI();
    };
  }

  let scheduled = false;
  const obs = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      injectCovasV2IntoSettingsModal();
      ensureGlobalCovasTopbarPill();
      if (_covasSpeaking) syncCovasSpeakingUi();
    });
  });

  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!btn || btn.id === 'covasGlobalWavePill') return;
    if (btn.classList.contains('covas-btn-speaking')) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      covasStop();
      return;
    }
    if (isCovasTriggerButton(btn)) {
      restoreCovasSpeakingButtons();
      _covasActiveBtnEl = btn;
      _covasActiveBtnKey = getCovasButtonKey(btn);
    }
  }, true);

  const _onFirstGestureUnlock = () => {
    if (_covasAudioLocked) {
      unlockCovasAudioAndReplay();
    }
  };
  document.addEventListener('pointerdown', _onFirstGestureUnlock, true);
  document.addEventListener('keydown', _onFirstGestureUnlock, true);

  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
    injectCovasV2IntoSettingsModal();
    ensureGlobalCovasTopbarPill();
    syncCovasSpeakingUi();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCovasV3Observer);
} else {
  initCovasV3Observer();
}
