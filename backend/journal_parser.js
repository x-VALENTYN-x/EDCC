// backend/journal_parser.js
// Live Journal Parser, Law & Disorder Aggregator, Active Missions + Massacre Stack Tracker,
// Passenger Manifest + Fitted Cabin Capacities, Docking Context, Ship/Fighter Hull Tracking & /api/telemetry Builder
// BUG-038: Strict Own-SLF / Own-Mothership Detection, Stale Target Bounty Isolation, Clean LegalStatus Separation & Crew Tracking
// CC-18: Live Journal Snapshot Listener Hook for Silent Background Uplink Service (EDDN / EDSM / Inara)

const fs = require('fs');
const path = require('path');
const _storage = require('./storage');
const { safeReadJson, writeJsonAtomicSync, getSortedJournalFiles, TRADE_CACHE_FILE } = _storage;

// CC-45B: Persistent local Market & Construction Depot Cache (%APPDATA%\trade_cache.json)
let _tradeCacheMem = null;
function getTradeCache() {
  if (_tradeCacheMem) return _tradeCacheMem;
  const disk = TRADE_CACHE_FILE ? safeReadJson(TRADE_CACHE_FILE) : null;
  _tradeCacheMem = (disk && typeof disk === 'object') ? {
    markets: (disk.markets && typeof disk.markets === 'object') ? disk.markets : {},
    depots: (disk.depots && typeof disk.depots === 'object') ? disk.depots : {},
    recentMarketIds: Array.isArray(disk.recentMarketIds) ? disk.recentMarketIds : []
  } : { markets: {}, depots: {}, recentMarketIds: [] };
  return _tradeCacheMem;
}

function saveTradeCacheToDisk() {
  if (!TRADE_CACHE_FILE || !_tradeCacheMem || typeof writeJsonAtomicSync !== 'function') return;
  try {
    const mEntries = Object.entries(_tradeCacheMem.markets)
      .sort((a, b) => Number(b[1]?.updatedMs || 0) - Number(a[1]?.updatedMs || 0))
      .slice(0, 40);
    _tradeCacheMem.markets = Object.fromEntries(mEntries);
    const dEntries = Object.entries(_tradeCacheMem.depots)
      .sort((a, b) => (a[1]?.complete ? 1 : 0) - (b[1]?.complete ? 1 : 0) || Number(b[1]?.updatedMs || 0) - Number(a[1]?.updatedMs || 0))
      .slice(0, 20);
    _tradeCacheMem.depots = Object.fromEntries(dEntries);
    writeJsonAtomicSync(TRADE_CACHE_FILE, JSON.stringify(_tradeCacheMem));
  } catch (e) {}
}

function upsertDepotInTradeCache(depObj) {
  if (!depObj || !depObj.marketId) return false;
  const tc = getTradeCache();
  const mId = String(depObj.marketId);
  const ts = String(depObj.timestamp || '');
  const tsMs = ts ? (Date.parse(ts) || Date.now()) : Date.now();
  const resList = Array.isArray(depObj.resources) ? depObj.resources : (depObj.resources instanceof Map ? Array.from(depObj.resources.values()) : []);
  if (resList.length === 0) return false;
  const prev = tc.depots[mId];
  const nextSig = `${ts}|${Number(depObj.progress || 0).toFixed(4)}|${depObj.complete ? 1 : 0}|${resList.reduce((s, r) => s + Number(r.provided || 0), 0)}`;
  if (prev && prev.sig === nextSig) return false;
  if (prev && Number(prev.updatedMs || 0) > tsMs && !depObj.complete) return false;
  const resObj = {};
  resList.forEach(r => {
    if (!r || !r.key) return;
    resObj[r.key] = {
      name: r.name || r.key,
      required: Math.max(0, Number(r.required || 0)),
      provided: Math.max(0, Number(r.provided || 0)),
      remaining: Math.max(0, Number(r.remaining ?? (Number(r.required || 0) - Number(r.provided || 0)))),
      payment: Math.max(0, Number(r.payment || 0))
    };
  });
  tc.depots[mId] = {
    marketId: mId,
    stationName: depObj.stationName || prev?.stationName || 'Construction Site',
    starSystem: depObj.systemName || depObj.starSystem || prev?.starSystem || '',
    updatedAt: ts || new Date().toISOString(),
    updatedMs: tsMs,
    progress: Number(depObj.progress || 0),
    complete: !!depObj.complete,
    failed: !!depObj.failed,
    sig: nextSig,
    resources: resObj
  };
  return true;
}

function upsertMarketInTradeCache(market, fallbackSystem, fallbackStation) {
  if (!market || !Array.isArray(market.Items) || market.MarketID === undefined) return false;
  const tc = getTradeCache();
  const mId = String(market.MarketID);
  const ts = String(market.timestamp || '');
  const tsMs = ts ? (Date.parse(ts) || Date.now()) : Date.now();
  const prev = tc.markets[mId];
  const recIdx = tc.recentMarketIds.indexOf(mId);
  let orderChanged = false;
  if (recIdx !== 0) {
    if (recIdx > 0) tc.recentMarketIds.splice(recIdx, 1);
    tc.recentMarketIds.unshift(mId);
    if (tc.recentMarketIds.length > 20) tc.recentMarketIds.length = 20;
    orderChanged = true;
  }
  if (prev && prev.updatedAt === ts && !orderChanged) return false;
  if (prev && prev.updatedAt === ts && orderChanged) return true;
  const itemsObj = {};
  market.Items.forEach(mi => {
    if (!mi || !mi.Name) return;
    const k = normCommodityKey(mi.Name);
    if (!k) return;
    const buyP = Math.max(0, Number(mi.BuyPrice || 0));
    const sellP = Math.max(0, Number(mi.SellPrice || 0));
    const stock = Math.max(0, Number(mi.Stock || 0));
    const demand = Math.max(0, Number(mi.Demand || 0));
    if (buyP === 0 && sellP === 0 && stock === 0 && demand === 0) return;
    itemsObj[k] = {
      name: cleanCommodityDisplayName(mi.Name, mi.Name_Localised),
      buyPrice: buyP,
      sellPrice: sellP,
      stock,
      demand
    };
  });
  tc.markets[mId] = {
    marketId: mId,
    stationName: String(market.StationName || fallbackStation || prev?.stationName || 'Station'),
    starSystem: String(market.StarSystem || fallbackSystem || prev?.starSystem || ''),
    updatedAt: ts || new Date().toISOString(),
    updatedMs: tsMs,
    items: itemsObj
  };
  return true;
}
const getJournalDir = typeof _storage.getJournalDir === 'function'
  ? _storage.getJournalDir
  : () => _storage.JOURNAL_DIR || '';
const {
  formatShipDisplayName,
  summarizeShipLawLedger,
  ingestFleetEventsFromLines,
  getFleetCache,
  markFleetFileProcessed
} = require('./fleet_engine');
const {
  getReputationStanding,
  ingestExplorerEventsFromLines,
  buildLiveExplorerPayload,
  getExplorerCache,
  markExplorerFileProcessed
} = require('./explorer_engine');

// Complete Elite Dangerous Material Grade Caps using exact internal Journal names + localised fallbacks
const MATERIAL_GRADE_CAPS = {
  // Raw (G1=300, G2=250, G3=200, G4=150)
  carbon: 300, phosphorus: 300, sulphur: 300, iron: 300, nickel: 300, rhenium: 300, lead: 300,
  vanadium: 250, chromium: 250, manganese: 250, zinc: 250, germanium: 250, arsenic: 250, zirconium: 250,
  niobium: 200, molybdenum: 200, cadmium: 200, tin: 200, tungsten: 200, mercury: 200, boron: 200,
  yttrium: 150, technetium: 150, ruthenium: 150, selenium: 150, polonium: 150, tellurium: 150, antimony: 150,

  // Manufactured (G1=300, G2=250, G3=200, G4=150, G5=100)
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
  crystalshards: 300, uncutfocuscrystals: 250, flawedfocuscrystals: 250, focuscrystals: 200, refinedfocuscrystals: 150, exquisitefocuscrystals: 100,
  salvagedalloys: 300, galvanisingalloys: 250, phasealloys: 200, protolightalloys: 150, protoradiolicalloys: 100,

  // Guardian & Thargoid Manufactured
  guardian_sentinel_wreckagecomponents: 300,
  guardian_powerconduit: 250,
  guardian_powercell: 200, guardian_techcomponent: 200, guardian_sentinel_weaponparts: 200,
  tg_causticshard: 300,
  tg_wreckagecomponents: 250, tg_causticgeneratorparts: 250, unknowncarapace: 250,
  tg_biomechanicalconduits: 200, tg_propulsionelement: 200, tg_weaponparts: 200, unknownenergycell: 200, tg_abrasion01: 200,
  tg_causticcrystal: 150, unknowntechnologycomponents: 150, tg_abrasion02: 150,
  unknownorganiccircuitry: 100, unknownenergysource: 100, tg_titandrivecomponent: 100, tg_abrasion03: 100,

  // Encoded (internal Journal names + localised aliases)
  scrambledemissiondata: 300, exceptionalscrambledemissiondata: 300,
  archivedemissiondata: 250, irregularemissiondata: 250,
  emissiondata: 200, unexpectedemissiondata: 200,
  decodedemissiondata: 150,
  compactemissionsdata: 100, abnormalcompactemissiondata: 100, abnormalcompactemissionsdata: 100,

  disruptedwakeechoes: 300, atypicaldisruptedwakeechoes: 300,
  fsdtelemetry: 250, anomalousfsdtelemetry: 250,
  wakesolutions: 200, strangewakesolutions: 200,
  hyperspacetrajectories: 150, eccentrichyperspacetrajectories: 150, eccentrichyperspace: 150,
  dataminedwake: 100, dataminedwakeexceptions: 100,

  shieldcyclerecordings: 300, distortedshieldcyclerecordings: 300,
  shieldsoakanalysis: 250, inconsistentShieldSoakAnalysis: 250, inconsistentshieldsoakanalysis: 250, disturbedshieldcycles: 250,
  shielddensityreports: 200, untypicalshieldscans: 200,
  shieldpatternanalysis: 150, aberrantshieldpatternanalysis: 150,
  shieldfrequencydata: 100, peculiarshieldfrequencydata: 100,

  encryptedfiles: 300, unusualencryptedfiles: 300,
  encryptioncodes: 250, taggedencryptioncodes: 250,
  symmetrickeys: 200, opensymmetrickeys: 200,
  encryptionarchives: 150, atypicalencryptionarchives: 150,
  adaptiveencryptors: 100, adaptiveencryptorscapture: 100,

  bulkscandata: 300, anomalousbulkscandata: 300,
  scanarchives: 250, unidentifiedscanarchives: 250,
  scandatabanks: 200, classifiedscandatabanks: 200, classifiedscanfragment: 200,
  encodedscandata: 150, divergentscandata: 150,
  classifiedscandata: 100, classifiedscanfragments: 100,

  legacyfirmware: 300, specialisedlegacyfirmware: 300,
  consumerfirmware: 250, modifiedconsumerfirmware: 250,
  industrialfirmware: 200, crackedindustrialfirmware: 200,
  securityfirmware: 150, securityfirmwarepatch: 150,
  embeddedfirmware: 100, modifiedembeddedfirmware: 100,

  // Guardian & Thargoid Encoded
  ancienthistoricaldata: 300,
  ancientculturaldata: 250, tg_structuraldata: 250, tg_compositiondata: 250,
  ancientbiologicaldata: 200, ancientlanguagedata: 200, tg_shipflightdata: 200, tg_shipsystemsdata: 200, tg_interdictiondata: 200, unknownshipsignature: 200,
  ancienttechnologicaldata: 150, guardian_moduleblueprint: 150, guardian_vesselblueprint: 150, guardian_weaponblueprint: 150,
  tg_residuedata: 150, tg_shutdowndata: 150, unknownwakedata: 150
};

function getMaterialCap(rawName, localisedName = '') {
  const cleanRaw = String(rawName || '').toLowerCase().trim();
  if (cleanRaw && MATERIAL_GRADE_CAPS[cleanRaw]) return MATERIAL_GRADE_CAPS[cleanRaw];
  const underscoreRaw = cleanRaw.replace(/[^a-z0-9_]/g, '');
  if (underscoreRaw && MATERIAL_GRADE_CAPS[underscoreRaw]) return MATERIAL_GRADE_CAPS[underscoreRaw];
  const compactRaw = cleanRaw.replace(/[^a-z0-9]/g, '');
  if (compactRaw && MATERIAL_GRADE_CAPS[compactRaw]) return MATERIAL_GRADE_CAPS[compactRaw];
  const compactLoc = String(localisedName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (compactLoc && MATERIAL_GRADE_CAPS[compactLoc]) return MATERIAL_GRADE_CAPS[compactLoc];
  return null;
}

// Reference galactic average prices (CR/t) for live mined cargo valuation
const MINING_REF_PRICES = {
  monazite: 750000,
  musgravite: 720000,
  benitoite: 680000,
  alexandrite: 650000,
  grandidierite: 640000,
  rhodplumsite: 620000,
  serendibite: 600000,
  opal: 550000,
  voidopals: 550000,
  lowtemperaturediamond: 450000,
  platinum: 275000,
  osmium: 260000,
  painite: 250000,
  bromellite: 120000,
  tritium: 51500,
  palladium: 52000,
  gold: 48000,
  silver: 42000,
  samarium: 20000,
  praseodymium: 12000,
  bertrandite: 18000,
  indite: 10000,
  gallite: 11000,
  coltan: 7000,
  uraninite: 4000,
  cobalt: 4500,
  methanolmonohydratecrystals: 4500,
  lithiumhydroxide: 6000,
  methaneclathrate: 3000,
  liquidoxygen: 2500,
  water: 1500,
  hydrogenperoxide: 3500
};

const HIGH_VALUE_MINING_RAW = new Set([
  'platinum', 'painite', 'osmium', 'tritium', 'lowtemperaturediamond',
  'opal', 'voidopals', 'monazite', 'musgravite', 'alexandrite',
  'benitoite', 'grandidierite', 'rhodplumsite', 'serendibite', 'bromellite'
]);

// Elite Dangerous Passenger Cabin capacities by [size][classNum] (1=Economy, 2=Business, 3=First, 4=Luxury)
const PASSENGER_CABIN_CAPS = {
  2: { 1: 2 },
  3: { 1: 4, 2: 3 },
  4: { 1: 8, 2: 6, 3: 3 },
  5: { 1: 16, 2: 10, 3: 6, 4: 4 },
  6: { 1: 32, 2: 16, 3: 12, 4: 8 },
  7: { 1: 64, 2: 32, 3: 24, 4: 16 }
};
const PASSENGER_CABIN_CLASS_NAMES = { 1: 'Economy', 2: 'Business', 3: 'First Class', 4: 'Luxury' };
const PASSENGER_CABIN_RATINGS = { 1: 'E', 2: 'D', 3: 'C', 4: 'B' };

function extractPassengerCabinsFromLoadout(loadoutEv) {
  const out = { totalSeats: 0, cabinCount: 0, cabins: [] };
  if (!loadoutEv || !Array.isArray(loadoutEv.Modules)) return out;
  loadoutEv.Modules.forEach(m => {
    if (!m || !m.Item) return;
    const it = String(m.Item).toLowerCase();
    if (!it.includes('passengercompartment') && !it.includes('passengercabin')) return;
    const match = it.match(/size(\d+)_class(\d+)/);
    if (!match) return;
    const size = Number(match[1]);
    const cls = Number(match[2]);
    const seats = (PASSENGER_CABIN_CAPS[size] && PASSENGER_CABIN_CAPS[size][cls]) || Math.pow(2, Math.max(1, size - 1));
    const cabinClass = PASSENGER_CABIN_CLASS_NAMES[cls] || 'Economy';
    const rating = PASSENGER_CABIN_RATINGS[cls] || 'E';
    out.cabins.push({
      slot: m.Slot || '',
      size,
      classNum: cls,
      rating,
      cabinClass,
      label: `${size}${rating} ${cabinClass}`,
      seats
    });
    out.totalSeats += seats;
  });
  out.cabins.sort((a, b) => b.classNum - a.classNum || b.size - a.size);
  out.cabinCount = out.cabins.length;
  return out;
}

function normCommodityKey(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/^\$/, '')
    .replace(/_name;?$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function cleanCommodityDisplayName(raw, localised = '') {
  if (localised && String(localised).trim()) return String(localised).trim();
  const s = String(raw || '')
    .replace(/^\$/, '')
    .replace(/_name;?$/i, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim();
  if (!s) return 'Unknown';
  return s.replace(/(^|\s)([a-z])/g, (m, sep, ch) => sep + ch.toUpperCase());
}

function cleanAsteroidContentLabel(rawContent, localised = '') {
  const src = String(localised || rawContent || '').trim();
  if (/high/i.test(src)) return 'High';
  if (/medium/i.test(src)) return 'Medium';
  if (/low/i.test(src)) return 'Low';
  return src.replace(/^\$AsteroidMaterialContent_/i, '').replace(/;$/, '').trim() || 'Unknown';
}

function getMiningRefPrice(rawName, localisedName = '') {
  const k1 = normCommodityKey(rawName);
  if (k1 && MINING_REF_PRICES[k1]) return MINING_REF_PRICES[k1];
  const k2 = normCommodityKey(localisedName);
  if (k2 && MINING_REF_PRICES[k2]) return MINING_REF_PRICES[k2];
  return 0;
}

function isHighValueMiningMineral(rawName, localisedName = '') {
  const k1 = normCommodityKey(rawName);
  const k2 = normCommodityKey(localisedName);
  return HIGH_VALUE_MINING_RAW.has(k1) || HIGH_VALUE_MINING_RAW.has(k2);
}

function cleanMissionInternalName(rawName) {
  const raw = String(rawName || '').trim();
  if (!raw) return 'Active Mission';
  if (!/^Mission_/i.test(raw)) return raw;
  return raw
    .replace(/^Mission_/i, '')
    .replace(/_name$/i, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Active Mission';
}

function classifyMissionCategory(rawName, name, opts = {}) {
  const s = `${rawName || ''} ${name || ''}`.toLowerCase();
  if (opts.passenger || /passenger|sightseeing|vip|evacuat|transport/i.test(s) && /passenger|sightseeing|refugee|wounded|vip/i.test(s)) {
    return 'PASSENGER';
  }
  if (opts.killCount > 0 || /massacre/i.test(s)) return 'MASSACRE';
  if (/assassinat|piratelord|deserter|terrorist/i.test(s)) return 'ASSASSINATION';
  if (/mining|mine_/i.test(s)) return 'MINING';
  if (/delivery|collect|source|smuggl|supply|haul|colonis/i.test(s) || Number(opts.commodityCount || 0) > 0) return 'DELIVERY';
  if (/courier|data|boomtime|elections/i.test(s)) return 'COURIER';
  if (/salvage|rescue|blackbox|wreck/i.test(s)) return 'SALVAGE';
  if (/onfoot|settlement|restore|heist|sabotage|raid|scaveng/i.test(s)) return 'ONFOOT';
  return 'OTHER';
}

function isSecretivePassengerType(pType, missionName = '', rawName = '') {
  const s = `${pType || ''} ${missionName || ''} ${rawName || ''}`.toLowerCase();
  return /criminal|rebel|terrorist|smuggl|secretive|wanted|fugitive|spy|head ?of ?state|celebrity|famous/i.test(s);
}

function cleanPassengerTypeLabel(rawType) {
  const s = String(rawType || '').trim();
  if (!s) return 'Passengers';
  return s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim();
}

function buildMassacreStacks(missionsList) {
  const massacres = (Array.isArray(missionsList) ? missionsList : [])
    .filter(m => m && (m.category === 'MASSACRE' || Number(m.killCount || 0) > 0));
  if (massacres.length === 0) return [];

  const byTarget = new Map();
  massacres.forEach(m => {
    const tgt = String(m.targetFaction || 'Unknown Target Faction').trim();
    const key = tgt.toLowerCase();
    let grp = byTarget.get(key);
    if (!grp) {
      grp = {
        targetFaction: tgt,
        destinationSystem: m.destinationSystem || '',
        missions: [],
        byIssuer: new Map()
      };
      byTarget.set(key, grp);
    }
    if (!grp.destinationSystem && m.destinationSystem) grp.destinationSystem = m.destinationSystem;
    grp.missions.push(m);

    const iss = String(m.faction || 'Unknown Faction').trim();
    const issKey = iss.toLowerCase();
    let fRec = grp.byIssuer.get(issKey);
    if (!fRec) {
      fRec = {
        faction: iss,
        killCount: 0,
        killsLogged: 0,
        missionCount: 0,
        reward: 0,
        readyCount: 0
      };
      grp.byIssuer.set(issKey, fRec);
    }
    const req = Math.max(0, Number(m.killCount || 0));
    const done = Math.min(req, Math.max(0, Number(m.killsLogged || 0)));
    fRec.killCount += req;
    fRec.killsLogged += done;
    fRec.missionCount += 1;
    fRec.reward += Number(m.reward || 0);
    if (m.redirected || (req > 0 && done >= req)) fRec.readyCount += 1;
  });

  return Array.from(byTarget.values()).map(grp => {
    const perFaction = Array.from(grp.byIssuer.values())
      .sort((a, b) => (b.killCount - b.killsLogged) - (a.killCount - a.killsLogged) || b.reward - a.reward);
    let maxKillsRequired = 0;
    let maxRemaining = 0;
    let sumAllKills = 0;
    let totalReward = 0;
    perFaction.forEach(f => {
      if (f.killCount > maxKillsRequired) maxKillsRequired = f.killCount;
      const rem = Math.max(0, f.killCount - f.killsLogged);
      if (rem > maxRemaining) maxRemaining = rem;
      sumAllKills += f.killCount;
      totalReward += f.reward;
    });
    const effectiveKillsDone = Math.max(0, maxKillsRequired - maxRemaining);
    const allComplete = maxKillsRequired > 0 && maxRemaining === 0;
    const rewardPerKill = maxKillsRequired > 0 ? Math.round(totalReward / maxKillsRequired) : 0;

    return {
      targetFaction: grp.targetFaction,
      destinationSystem: grp.destinationSystem,
      issuingFactionCount: perFaction.length,
      missionCount: grp.missions.length,
      totalReward,
      rewardPerKill,
      maxKillsRequired,
      effectiveKillsDone,
      killsRemaining: maxRemaining,
      sumAllKills,
      stackMultiplier: maxKillsRequired > 0 ? Number((sumAllKills / maxKillsRequired).toFixed(2)) : 1,
      allComplete,
      perFaction
    };
  }).sort((a, b) => b.totalReward - a.totalReward || b.missionCount - a.missionCount);
}

const REFINERY_BINS_MAP = {
  1: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 4 },
  2: { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 },
  3: { 1: 4, 2: 5, 3: 6, 4: 7, 5: 8 },
  4: { 1: 6, 2: 7, 3: 8, 4: 9, 5: 10 }
};

function extractRefineryFromLoadout(loadoutEv) {
  if (!loadoutEv || !Array.isArray(loadoutEv.Modules)) return { fitted: false, bins: 0, label: '' };
  const ratings = { 1: 'E', 2: 'D', 3: 'C', 4: 'B', 5: 'A' };
  for (const m of loadoutEv.Modules) {
    if (!m || !m.Item) continue;
    const it = String(m.Item).toLowerCase();
    if (!it.includes('refinery')) continue;
    const match = it.match(/size(\d+)_class(\d+)/);
    if (match) {
      const sz = Number(match[1]), cls = Number(match[2]);
      const bins = (REFINERY_BINS_MAP[sz] && REFINERY_BINS_MAP[sz][cls]) || (sz * 2 + 2);
      return { fitted: true, bins, label: `${sz}${ratings[cls] || 'A'} Refinery (${bins} bins)` };
    }
    return { fitted: true, bins: 6, label: 'Refinery' };
  }
  return { fitted: false, bins: 0, label: '' };
}

function loadoutHasLimpetController(loadoutEv) {
  if (!loadoutEv || !Array.isArray(loadoutEv.Modules)) return false;
  return loadoutEv.Modules.some(m => {
    const item = String(m.Item || '').toLowerCase();
    return item.includes('dronecontrol') || item.includes('limpet') || item.includes('multilimpet');
  });
}

// =========================================================================
// BUG-038: OWN SLF / MOTHERSHIP & STRICT TARGET LEGAL STATUS HELPERS
// =========================================================================
const OWN_SLF_SHIP_RE = /^(empire_fighter|federation_fighter|independent_fighter|gdn_hybrid_fighter_v\d+)$/i;
const OWN_SLF_NAME_RE = /\b(imperial fighter|gu-97|f63 condor|condor|taipan|trident|javelin|lance|ship[- ]?launched fighter)\b/i;

function normalizePilotCompare(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  const deco = s.match(/#name=([^;]+);?/i);
  if (deco && deco[1]) s = deco[1];
  s = s.replace(/^\$rolepanel2_crew;\s*/i, '')
    .replace(/^\$cmdr_decorate:/i, '')
    .replace(/^\$npc_name_decorate:/i, '')
    .replace(/^crew\s+/i, '')
    .replace(/^cmdr\s+/i, '')
    .replace(/;$/, '')
    .trim()
    .toLowerCase();
  return s;
}

function isTargetLegalWanted(legalStatus) {
  const low = String(legalStatus || '').trim().toLowerCase();
  return low === 'wanted' || low === 'wantedenemy' || low === 'warrant';
}

function detectOwnAssetTarget(ev, state, prevT = {}) {
  const rawShip = String(ev.Ship || prevT.rawShip || '').trim();
  const locShip = String(ev.Ship_Localised || ev.Ship || prevT.ship || '').trim();
  const isFighterShip = OWN_SLF_SHIP_RE.test(rawShip) || /_fighter$/i.test(rawShip) || OWN_SLF_NAME_RE.test(locShip);

  const pilotRaw = ev.PilotName_Localised || ev.PilotName || prevT.pilotName || '';
  const pilotNorm = normalizePilotCompare(pilotRaw);
  const cmdrNorm = normalizePilotCompare(state.cmdrName);
  const crewNorm = normalizePilotCompare(state.activeCrewName);

  const pilotMatchesCmdr = !!(cmdrNorm && pilotNorm && pilotNorm === cmdrNorm);
  const pilotMatchesCrew = !!(crewNorm && pilotNorm && pilotNorm === crewNorm);
  const isCmdrPrefix = /^cmdr\s+/i.test(String(pilotRaw).trim()) || /\$cmdr_decorate/i.test(String(ev.PilotName || ''));
  const isOtherCmdr = isCmdrPrefix && !pilotMatchesCmdr;

  const evFaction = String(ev.Faction || prevT.faction || '').trim();
  const hasNpcFaction = !!(evFaction && evFaction !== '---');
  const fighterDeployed = !!(state.fighter && state.fighter.status === 'DEPLOYED');

  const isOwnFighter = isFighterShip && (
    pilotMatchesCmdr ||
    pilotMatchesCrew ||
    (fighterDeployed && !isOtherCmdr && !hasNpcFaction)
  );
  const isOwnMothership = !isFighterShip && fighterDeployed && (pilotMatchesCmdr || pilotMatchesCrew);

  if (isOwnFighter) return { isOwnAsset: true, ownAssetRole: 'OWN SLF' };
  if (isOwnMothership) return { isOwnAsset: true, ownAssetRole: 'MOTHERSHIP' };
  return { isOwnAsset: false, ownAssetRole: '' };
}

function doesKillMatchLockedTarget(target, ev) {
  if (!target || !target.locked) return false;
  if (target.isOwnAsset) return false;
  if (target.hull !== null && target.hull !== undefined && Number(target.hull) <= 20) return true;

  const evShipRaw = String(ev.Target || '').trim().toLowerCase();
  const evShipLoc = String(ev.Target_Localised || '').trim().toLowerCase();
  const tgtRaw = String(target.rawShip || '').trim().toLowerCase();
  const tgtShip = String(target.ship || '').trim().toLowerCase();
  if ((evShipRaw && tgtRaw && evShipRaw === tgtRaw) || (evShipLoc && tgtShip && evShipLoc === tgtShip)) {
    return true;
  }

  const evFac = String(ev.VictimFaction || '').trim().toLowerCase();
  const tgtFac = String(target.faction || '').trim().toLowerCase();
  if (evFac && tgtFac && tgtFac !== '---' && evFac === tgtFac) {
    return true;
  }
  return false;
}

// CC-18: Live journal snapshot listeners (fed silently whenever latest journal updates)
const liveJournalListeners = new Set();

function registerLiveJournalListener(fn) {
  if (typeof fn === 'function') {
    liveJournalListeners.add(fn);
  }
}

let journalCache = {
  fileName: '',
  mtimeMs: 0,
  size: 0,
  journalState: null,
  liveSignalsMap: new Map()
};

function invalidateJournalCache() {
  journalCache.fileName = '';
}

function parseJournalState() {
  const files = getSortedJournalFiles();
  if (files.length === 0) {
    return { journal: {}, explorer: buildLiveExplorerPayload('UNKNOWN', new Map()) };
  }

  const latest = files[0];
  const unchanged = (
    journalCache.journalState &&
    journalCache.fileName === latest.name &&
    journalCache.mtimeMs === latest.mtimeMs &&
    journalCache.size === latest.size
  );

  if (unchanged) {
    return {
      journal: journalCache.journalState,
      explorer: buildLiveExplorerPayload(journalCache.journalState.currentSystem, journalCache.liveSignalsMap)
    };
  }

  const state = {
    cmdrName: '',
    activeCrewName: '',
    credits: null,
    gameMode: '',
    ppPower: '',
    ppMerits: null,
    ppRank: null,
    rankImp: null,
    rankFed: null,
    ranks: null,
    progress: null,
    reputation: null,
    engineers: [],
    statistics: null,
    squadron: null,
    shipId: null,
    shipName: '',
    shipIdent: '',
    shipModel: '',
    shipHull: 100,
    lastHullDamage: null,
    latestLoadout: null,
    hasLimpetController: false,
    currentSystem: 'UNKNOWN',
    lastSystemTs: '',
    currentBody: { bodyName: '', bodyId: null },
    currentStation: '',
    currentStationType: '',
    stationFaction: '',
    currentMarketId: null,
    isDocked: false,
    population: 0,
    sysSec: 'Unknown Security',
    sysGov: '',
    sysEco: 'Unknown Economy',
    starClass: '',
    faction: '---',
    controllingFactionStanding: '',
    allegiance: '---',
    state: '---',
    controllingPower: '',
    powerplayState: '',
    ppReinforcement: 0,
    ppUndermining: 0,
    ppConflicts: [],
    activeMissions: [],
    activeMissionCount: 0,
    massacreStacks: [],
    passengerManifest: [],
    passengerCabins: { totalSeats: 0, cabinCount: 0, cabins: [] },
    lastHonk: null,
    lastNavBeaconScan: null,
    lastDockingGranted: null,
    lastCodexDiscovery: null,
    lastMeritsEvent: null,
    lastMaterialFull: null,
    lastVicinity: null,
    lastApproachBody: null,
    lastFootfallEvent: null,
    materials: null,
    passengers: [],
    recentComms: [],
    target: { locked: false },
    fighter: { status: 'DOCKED', type: '', hull: 100, playerControlled: false },
    mining: {
      lastProspected: null,
      recentProspects: [],
      prospectedCount: 0,
      highValueProspectCount: 0,
      coreCount: 0,
      crackedCount: 0,
      refinedTotal: 0,
      refinedList: [],
      sessionStartMs: 0,
      lastRefinedMs: 0,
      estCargoValue: 0,
      cargoMinedTonnes: 0,
      cargoMinedItems: []
    },
    trade: {
      journalFile: latest.name,
      sessionRevenue: 0,
      sessionSpent: 0,
      sessionProfit: 0,
      sessionCostBasisSold: 0,
      sessionTonnesSold: 0,
      sessionTonnesBought: 0,
      sessionBuildTonnes: 0,
      sessionBuildProfit: 0,
      tradesCount: 0,
      lastTrade: null,
      recentRuns: [],
      activeHoldings: [],
      cargoCostBasisTotal: 0,
      activeDepot: null,
      prevBuyPrices: {}
    },
    law: {
      mercCoins: 0,
      mercCoinsTotal: 0,
      lastCrime: null,
      sessionBonds: 0,
      sessionBounties: 0,
      localAuthorityBounty: 0,
      localAuthorityUnconfirmedBounty: 0,
      localAuthorityFine: 0,
      localAuthorityName: '',
      localPowerBounty: 0,
      localPowerUnconfirmedBounty: 0,
      localPowerFine: 0,
      localPowerName: '',
      pilotsFedBounty: 0,
      pilotsFedUnconfirmedBounty: 0,
      pilotsFedFine: 0,
      shipNotoriety: 0,
      sessionMurders: 0,
      shipHot: false,
      wantedPassenger: false,
      jurisdictions: []
    }
  };

  let nextTargetUid = 1;
  const missionMap = new Map();
  const refinedMap = new Map();
  const tradeHoldings = new Map();
  const colonisationDepots = new Map();
  let nextTradeRunSeq = 1;
  const sessionKillEvents = [];
  const lawByShip = new Map();
  const getActiveLawShipKey = () => (state.shipId !== null && state.shipId !== undefined) ? String(state.shipId) : 'active';
  const getActiveShipLawLedger = () => {
    const k = getActiveLawShipKey();
    if (!lawByShip.has(k)) {
      lawByShip.set(k, { jurisdictions: new Map(), murders: 0, notorietyCrimeValue: 0, hot: false });
    }
    return lawByShip.get(k);
  };
  const normalizeLawJurType = (rawType, nameHint = '', crimeHint = '') => {
    const t = String(rawType || '').toLowerCase();
    if (t === 'power' || t.includes('power')) return 'power';
    if (t === 'pilotsfederation' || t.includes('pilot') || t === 'pfb') return 'pfb';
    if (t === 'faction') return 'faction';
    const comb = `${nameHint} ${crimeHint}`;
    if (/pilots'? ?federation|pfb/i.test(comb)) return 'pfb';
    if (/powerplay/i.test(comb)) return 'power';
    return 'faction';
  };
  const getOrCreateLawJur = (ledger, type, name) => {
    const cleanType = normalizeLawJurType(type, name);
    const cleanName = String(name || (cleanType === 'pfb' ? "Pilots' Federation" : 'Local')).trim();
    const key = `${cleanType}:${cleanName.toLowerCase()}`;
    if (!ledger.jurisdictions.has(key)) {
      ledger.jurisdictions.set(key, {
        type: cleanType,
        name: cleanName,
        confirmedBounty: 0,
        unconfirmedBounty: 0,
        confirmedFine: 0,
        unconfirmedFine: 0,
        hostile: false
      });
    }
    return ledger.jurisdictions.get(key);
  };

  const applyMaterialDelta = (category, rawName, delta, localisedName = '', evTimestamp = '') => {
    if (!state.materials || !category || !rawName) return;
    const catMap = { raw: 'Raw', manufactured: 'Manufactured', encoded: 'Encoded' };
    const arrName = catMap[String(category).toLowerCase()];
    if (!arrName || !Array.isArray(state.materials[arrName])) return;
    const arr = state.materials[arrName];
    const lower = String(rawName).toLowerCase();
    let found = arr.find(m => String(m.Name || '').toLowerCase() === lower);
    const prevCount = found ? Number(found.Count || 0) : 0;
    let newCount = prevCount;
    if (found) {
      newCount = Math.max(0, prevCount + Number(delta || 0));
      found.Count = newCount;
      if (localisedName && !found.Name_Localised) found.Name_Localised = localisedName;
    } else if (delta > 0) {
      newCount = Number(delta || 0);
      found = { Name: rawName, Name_Localised: localisedName || rawName, Count: newCount };
      arr.push(found);
    }

    if (delta > 0 && evTimestamp) {
      const cap = getMaterialCap(rawName, localisedName || (found && found.Name_Localised) || '');
      if (cap && newCount >= cap && prevCount < cap) {
        state.lastMaterialFull = {
          timestamp: evTimestamp,
          rawName,
          name: localisedName || (found && found.Name_Localised) || rawName,
          category: arrName,
          count: newCount,
          cap
        };
      }
    }
  };

  const COMMS_EVENTS = new Set([
    'ReceiveText', 'FSDJump', 'Docked', 'Undocked', 'Bounty',
    'FactionKillBond', 'CommitCrime', 'CrimeConfirm', 'CrimeBountyPayoff', 'CrimeFinePayoff', 'ShieldState', 'HeatWarning',
    'Interdicted', 'FighterDestroyed', 'RedeemVoucher', 'SAAScanComplete', 'ScanOrganic', 'ColonisationContribution'
  ]);

  const lines = fs.readFileSync(latest.full, 'utf8').split(/\r?\n/);

  // CC-18: Forward latest journal snapshot silently to registered live listeners (e.g. uplink_service)
  if (liveJournalListeners.size > 0) {
    liveJournalListeners.forEach(fn => {
      try {
        fn({ fileName: latest.name, fullPath: latest.full, lines });
      } catch (listenerErr) {}
    });
  }

  const liveSignalsMap = new Map();
  const expDirty = ingestExplorerEventsFromLines(lines, liveSignalsMap);
  if (expDirty) {
    markExplorerFileProcessed(latest.name, latest.mtimeMs, latest.size);
  }
  const fleetDirty = ingestFleetEventsFromLines(lines, latest.name);
  if (fleetDirty) {
    markFleetFileProcessed(latest.name, latest.mtimeMs, latest.size);
  }

  const explorerCache = getExplorerCache();
  const fleetCache = getFleetCache();

  const populateMissionFromAccepted = (rec, ev) => {
    const rawName = ev.Name || rec.rawName || '';
    const name = ev.LocalisedName || ev.Name_Localised || cleanMissionInternalName(rawName) || rec.name;
    const killCount = Number(ev.KillCount || rec.killCount || 0);
    const commodity = ev.Commodity ? cleanCommodityDisplayName(ev.Commodity, ev.Commodity_Localised) : (rec.commodity || '');
    const commodityCount = Number(ev.Count || rec.commodityCount || 0);
    const passenger = !!(ev.PassengerMission || ev.PassengerCount || rec.passenger);
    const passengerCount = Number(ev.PassengerCount || rec.passengerCount || 0);
    const passengerVIPs = !!(ev.PassengerVIPs || rec.passengerVIPs);
    const passengerWanted = !!(ev.PassengerWanted || rec.passengerWanted);
    const passengerType = cleanPassengerTypeLabel(ev.PassengerType || rec.passengerType || '');
    const expiry = ev.Expiry || rec.expiry || '';
    const expiryMs = expiry ? (Date.parse(expiry) || rec.expiryMs || 0) : (rec.expiryMs || 0);
    const acceptedMs = ev.timestamp ? (Date.parse(ev.timestamp) || rec.acceptedMs || 0) : (rec.acceptedMs || 0);

    rec.name = name;
    rec.rawName = rawName;
    rec.faction = ev.Faction || rec.faction || '';
    rec.targetFaction = ev.TargetFaction || rec.targetFaction || '';
    rec.targetType = ev.TargetType_Localised || ev.TargetType || rec.targetType || '';
    rec.targetName = ev.Target || rec.targetName || '';
    rec.destinationSystem = rec.redirected && rec.destinationSystem ? rec.destinationSystem : (ev.DestinationSystem || rec.destinationSystem || '');
    rec.destinationStation = rec.redirected && rec.destinationStation ? rec.destinationStation : (ev.DestinationStation || rec.destinationStation || '');
    rec.destinationSettlement = ev.DestinationSettlement || rec.destinationSettlement || '';
    rec.commodity = commodity;
    rec.commodityCount = commodityCount;
    rec.killCount = killCount;
    if (rec.redirected && killCount > 0) rec.killsLogged = killCount;
    rec.reward = Number(ev.Reward || rec.reward || 0);
    rec.influence = ev.Influence || rec.influence || '';
    rec.reputation = ev.Reputation || rec.reputation || '';
    rec.expiry = expiry;
    rec.expiryMs = expiryMs;
    rec.acceptedMs = acceptedMs;
    rec.passenger = passenger;
    rec.passengerCount = passengerCount;
    rec.passengerVIPs = passengerVIPs;
    rec.passengerWanted = passengerWanted;
    rec.passengerType = passengerType;
    rec.passengerSecretive = isSecretivePassengerType(passengerType, name, rawName);
    rec.wing = !!(ev.Wing || rec.wing);
    rec.category = classifyMissionCategory(rawName, name, { passenger, killCount, commodityCount });
    rec.hasDetails = true;
  };

  for (const line of lines) {
    if (!line.trim()) continue;
    let ev;
    try { ev = JSON.parse(line); } catch (e) { continue; }
    const type = ev.event;

    if (COMMS_EVENTS.has(type)) state.recentComms.push(ev);

    switch (type) {
      case 'Commander':
        if (ev.Name) state.cmdrName = ev.Name;
        break;

      case 'CrewAssign': {
        const roleLow = String(ev.Role || '').trim().toLowerCase();
        const cName = String(ev.Name || '').trim();
        if (roleLow === 'active' || roleLow === 'onduty') {
          if (cName) state.activeCrewName = cName;
        } else if (roleLow === 'idle' && cName && state.activeCrewName.toLowerCase() === cName.toLowerCase()) {
          state.activeCrewName = '';
        }
        break;
      }

      case 'CrewHire':
        if (!state.activeCrewName && ev.Name) state.activeCrewName = String(ev.Name).trim();
        break;

      case 'CrewFire': {
        const cName = String(ev.Name || '').trim();
        if (cName && state.activeCrewName.toLowerCase() === cName.toLowerCase()) {
          state.activeCrewName = '';
        }
        break;
      }

      case 'LoadGame': {
        if (ev.Commander) state.cmdrName = ev.Commander;
        if (ev.Credits !== undefined) state.credits = ev.Credits;
        if (ev.GameMode) state.gameMode = ev.GameMode;
        const isSuitOrSrv = (ev.ShipID !== undefined && Number(ev.ShipID) >= 4000000000) || /suit|testbuggy|_srv/i.test(String(ev.Ship || ''));
        if (!isSuitOrSrv) {
          if (ev.ShipID !== undefined) state.shipId = Number(ev.ShipID);
          if (ev.Ship_Localised || ev.Ship) state.shipModel = formatShipDisplayName(ev.Ship, ev.Ship_Localised);
          state.shipName = ev.ShipName || '';
          state.shipIdent = ev.ShipIdent || '';
        }
        if (ev.ShipNotoriety !== undefined) state.law.shipNotoriety = Number(ev.ShipNotoriety);
        else if (ev.Notoriety !== undefined) state.law.shipNotoriety = Number(ev.Notoriety);
        state.shipHull = 100;
        state.target = { locked: false };
        break;
      }

      case 'ShipyardSwap':
        if (ev.ShipID !== undefined) state.shipId = Number(ev.ShipID);
        if (ev.ShipType_Localised || ev.ShipType) {
          state.shipModel = formatShipDisplayName(ev.ShipType, ev.ShipType_Localised);
        }
        state.shipName = '';
        state.shipIdent = '';
        state.shipHull = 100;
        state.law.shipHot = false;
        state.target = { locked: false };
        break;

      case 'ShipyardNew':
        if (ev.NewShipID !== undefined) state.shipId = Number(ev.NewShipID);
        if (ev.ShipType_Localised || ev.ShipType) {
          state.shipModel = formatShipDisplayName(ev.ShipType, ev.ShipType_Localised);
        }
        state.shipName = '';
        state.shipIdent = '';
        state.law.shipHot = false;
        state.shipHull = 100;
        state.target = { locked: false };
        break;

      case 'SetUserShipName':
        if (ev.ShipID === undefined || state.shipId === null || Number(ev.ShipID) === Number(state.shipId)) {
          if (ev.UserShipName !== undefined) state.shipName = ev.UserShipName || '';
          if (ev.UserShipId !== undefined) state.shipIdent = ev.UserShipId || '';
        }
        break;

      case 'Loadout': {
        const prevShipId = state.shipId;
        const shipChanged = ev.ShipID !== undefined && prevShipId !== null && Number(ev.ShipID) !== Number(prevShipId);
        state.latestLoadout = ev;
        state.hasLimpetController = loadoutHasLimpetController(ev);
        state.passengerCabins = extractPassengerCabinsFromLoadout(ev);
        if (ev.ShipID !== undefined) state.shipId = Number(ev.ShipID);
        if (ev.Ship && (!state.shipModel || shipChanged)) {
          state.shipModel = formatShipDisplayName(ev.Ship, null);
        }
        if (ev.ShipName !== undefined) state.shipName = ev.ShipName || '';
        else if (shipChanged) state.shipName = '';
        if (ev.ShipIdent !== undefined) state.shipIdent = ev.ShipIdent || '';
        else if (shipChanged) state.shipIdent = '';
        if (ev.HullHealth !== undefined) state.shipHull = Math.round(Number(ev.HullHealth) * 100);
        if (ev.Hot !== undefined) state.law.shipHot = !!ev.Hot;
        else if (shipChanged) state.law.shipHot = false;
        if (ev.Notoriety !== undefined) state.law.shipNotoriety = Number(ev.Notoriety);
        break;
      }

      case 'RepairAll':
        state.shipHull = 100;
        break;

      case 'Resurrect': {
        state.shipHull = 100;
        state.isDocked = false;
        const ledger = getActiveShipLawLedger();
        ledger.hot = false;
        ledger.murders = 0;
        ledger.notorietyCrimeValue = 0;
        ledger.jurisdictions.forEach(rec => {
          rec.unconfirmedBounty = 0;
          rec.unconfirmedFine = 0;
        });
        state.currentStation = '';
        state.currentStationType = '';
        state.currentMarketId = null;
        state.target = { locked: false };
        break;
      }

      case 'Docked':
        state.isDocked = true;
        state.currentStation = ev.StationName || '';
        state.currentStationType = ev.StationType || '';
        state.stationFaction = (ev.StationFaction && ev.StationFaction.Name) ? ev.StationFaction.Name : '';
        state.currentMarketId = ev.MarketID !== undefined ? String(ev.MarketID) : null;
        state.target = { locked: false };
        break;

      case 'Undocked':
        state.isDocked = false;
        state.currentStation = '';
        state.currentStationType = '';
        state.currentMarketId = null;
        state.target = { locked: false };
        break;

      case 'SupercruiseEntry':
        state.isDocked = false;
        state.currentStation = '';
        state.currentStationType = '';
        state.stationFaction = '';
        state.currentMarketId = null;
        state.target = { locked: false };
        break;

      case 'Died':
        state.isDocked = false;
        state.currentStation = '';
        state.currentStationType = '';
        state.currentMarketId = null;
        state.target = { locked: false };
        break;

      case 'Shutdown':
      case 'SupercruiseExit':
      case 'LaunchSRV':
        state.target = { locked: false };
        break;

      case 'VehicleSwitch':
        if (ev.To === 'Fighter') state.fighter.playerControlled = true;
        else if (ev.To === 'Mothership') state.fighter.playerControlled = false;
        state.target = { locked: false };
        break;

      case 'Repair':
        if (!ev.Item || /hull|all/i.test(String(ev.Item))) {
          state.shipHull = 100;
        }
        break;

      case 'Missions': {
        const evTsMs = ev.timestamp ? (Date.parse(ev.timestamp) || Date.now()) : Date.now();
        const nextActiveIds = new Set();
        if (Array.isArray(ev.Active)) {
          ev.Active.forEach(m => {
            if (!m || m.MissionID === undefined) return;
            const id = String(m.MissionID);
            nextActiveIds.add(id);
            const existing = missionMap.get(id);
            const expSec = Number(m.Expires || 0);
            const estExpMs = expSec > 0 ? (evTsMs + expSec * 1000) : 0;
            const rawName = m.Name || (existing ? existing.rawName : '');
            const name = (existing && existing.hasDetails) ? existing.name : (m.Name_Localised || cleanMissionInternalName(rawName));
            const passenger = !!(m.PassengerMission || (existing && existing.passenger));
            missionMap.set(id, {
              id,
              name,
              rawName,
              category: existing ? existing.category : classifyMissionCategory(rawName, name, { passenger }),
              faction: existing ? existing.faction : '',
              targetFaction: existing ? existing.targetFaction : '',
              targetType: existing ? existing.targetType : '',
              targetName: existing ? existing.targetName : '',
              destinationSystem: existing ? existing.destinationSystem : '',
              destinationStation: existing ? existing.destinationStation : '',
              destinationSettlement: existing ? existing.destinationSettlement : '',
              commodity: existing ? existing.commodity : '',
              commodityCount: existing ? existing.commodityCount : 0,
              itemsDelivered: existing ? existing.itemsDelivered : 0,
              killCount: existing ? existing.killCount : 0,
              killsLogged: existing ? existing.killsLogged : 0,
              reward: existing ? existing.reward : 0,
              influence: existing ? existing.influence : '',
              reputation: existing ? existing.reputation : '',
              expiry: existing ? existing.expiry : '',
              expiryMs: (existing && existing.expiryMs) ? existing.expiryMs : estExpMs,
              acceptedMs: existing ? existing.acceptedMs : 0,
              expiresSec: expSec,
              passenger,
              passengerCount: existing ? existing.passengerCount : 0,
              passengerVIPs: existing ? existing.passengerVIPs : false,
              passengerWanted: existing ? existing.passengerWanted : false,
              passengerType: existing ? existing.passengerType : '',
              passengerSecretive: existing ? existing.passengerSecretive : false,
              wing: !!(existing && existing.wing),
              redirected: !!(existing && existing.redirected),
              hasDetails: !!(existing && existing.hasDetails)
            });
          });
        }
        for (const key of Array.from(missionMap.keys())) {
          if (!nextActiveIds.has(key)) missionMap.delete(key);
        }
        break;
      }

      case 'MissionAccepted': {
        if (ev.MissionID !== undefined) {
          const id = String(ev.MissionID);
          const rec = missionMap.get(id) || {
            id,
            name: '',
            rawName: '',
            category: 'OTHER',
            faction: '',
            targetFaction: '',
            targetType: '',
            targetName: '',
            destinationSystem: '',
            destinationStation: '',
            destinationSettlement: '',
            commodity: '',
            commodityCount: 0,
            itemsDelivered: 0,
            killCount: 0,
            killsLogged: 0,
            reward: 0,
            influence: '',
            reputation: '',
            expiry: '',
            expiryMs: 0,
            acceptedMs: 0,
            expiresSec: 0,
            passenger: false,
            passengerCount: 0,
            passengerVIPs: false,
            passengerWanted: false,
            passengerType: '',
            passengerSecretive: false,
            wing: false,
            redirected: false,
            hasDetails: false
          };
          populateMissionFromAccepted(rec, ev);
          missionMap.set(id, rec);
        }
        break;
      }

      case 'MissionRedirected': {
        if (ev.MissionID !== undefined) {
          const id = String(ev.MissionID);
          const rec = missionMap.get(id);
          if (rec) {
            rec.redirected = true;
            if (ev.NewDestinationSystem) rec.destinationSystem = ev.NewDestinationSystem;
            if (ev.NewDestinationStation) rec.destinationStation = ev.NewDestinationStation;
            if (rec.killCount > 0) rec.killsLogged = rec.killCount;
          }
        }
        break;
      }

      case 'CargoDepot': {
        if (ev.MissionID !== undefined) {
          const rec = missionMap.get(String(ev.MissionID));
          if (rec) {
            if (ev.ItemsDelivered !== undefined) rec.itemsDelivered = Number(ev.ItemsDelivered);
            if (ev.TotalItemsToDeliver !== undefined) rec.commodityCount = Number(ev.TotalItemsToDeliver);
          }
        }
        break;
      }

      case 'MissionCompleted':
      case 'MissionAbandoned':
      case 'MissionFailed': {
        if (ev.MissionID !== undefined) {
          const id = String(ev.MissionID);
          missionMap.delete(id);
          if (Array.isArray(state.passengers) && state.passengers.length > 0) {
            state.passengers = state.passengers.filter(p => String(p.MissionID) !== id);
          }
        }
        break;
      }

      case 'Rank':
        state.ranks = {
          Combat: Number(ev.Combat ?? 0),
          Trade: Number(ev.Trade ?? 0),
          Explore: Number(ev.Explore ?? 0),
          Soldier: Number(ev.Soldier ?? 0),
          Exobiologist: Number(ev.Exobiologist ?? 0),
          Empire: Number(ev.Empire ?? 0),
          Federation: Number(ev.Federation ?? 0),
          CQC: Number(ev.CQC ?? 0)
        };
        if (ev.Empire !== undefined) state.rankImp = ev.Empire;
        if (ev.Federation !== undefined) state.rankFed = ev.Federation;
        break;

      case 'Progress':
        state.progress = {
          Combat: Number(ev.Combat ?? 0),
          Trade: Number(ev.Trade ?? 0),
          Explore: Number(ev.Explore ?? 0),
          Soldier: Number(ev.Soldier ?? 0),
          Exobiologist: Number(ev.Exobiologist ?? 0),
          Empire: Number(ev.Empire ?? 0),
          Federation: Number(ev.Federation ?? 0),
          CQC: Number(ev.CQC ?? 0)
        };
        break;

      case 'Reputation':
        state.reputation = {
          Empire: Number(ev.Empire ?? 0),
          Federation: Number(ev.Federation ?? 0),
          Alliance: Number(ev.Alliance ?? 0),
          Independent: Number(ev.Independent ?? 0)
        };
        break;

      case 'EngineerProgress':
        if (Array.isArray(ev.Engineers)) {
          state.engineers = ev.Engineers.map(e => ({
            name: e.Engineer,
            progress: e.Progress || 'Known',
            rank: Number(e.Rank || 0),
            rankProgress: Number(e.RankProgress || 0)
          }));
        } else if (ev.Engineer) {
          const idx = state.engineers.findIndex(e => e.name === ev.Engineer);
          const rec = {
            name: ev.Engineer,
            progress: ev.Progress || 'Known',
            rank: Number(e.Rank || 0),
            rankProgress: Number(e.RankProgress || 0)
          };
          if (idx >= 0) state.engineers[idx] = rec;
          else state.engineers.push(rec);
        }
        break;

      case 'Statistics':
        state.statistics = ev;
        if (ev.Bank_Account) {
          if (ev.Bank_Account.MercCoins_Current !== undefined) state.law.mercCoins = Number(ev.Bank_Account.MercCoins_Current);
          if (ev.Bank_Account.MercCoins_Total_Earned !== undefined) state.law.mercCoinsTotal = Number(ev.Bank_Account.MercCoins_Total_Earned);
        }
        break;

      case 'SquadronStartup':
        state.squadron = {
          name: ev.SquadronName || '',
          rank: ev.CurrentRank ?? 0
        };
        break;

      case 'Powerplay':
        if (ev.Power) state.ppPower = ev.Power;
        if (ev.Rank !== undefined) state.ppRank = ev.Rank;
        if (ev.Merits !== undefined) state.ppMerits = ev.Merits;
        break;

      case 'PowerplayMerits':
        if (ev.TotalMerits !== undefined) state.ppMerits = ev.TotalMerits;
        if (ev.Power) state.ppPower = ev.Power;
        if (Number(ev.MeritsGained || 0) > 0) {
          state.lastMeritsEvent = {
            timestamp: ev.timestamp || '',
            power: ev.Power || state.ppPower || '',
            meritsGained: Number(ev.MeritsGained || 0),
            totalMerits: Number(ev.TotalMerits || state.ppMerits || 0)
          };
        }
        break;

      case 'PowerplayRank':
        if (ev.Rank !== undefined) state.ppRank = ev.Rank;
        break;

      case 'Materials':
        state.materials = {
          Raw: Array.isArray(ev.Raw) ? ev.Raw.map(x => ({ ...x })) : [],
          Manufactured: Array.isArray(ev.Manufactured) ? ev.Manufactured.map(x => ({ ...x })) : [],
          Encoded: Array.isArray(ev.Encoded) ? ev.Encoded.map(x => ({ ...x })) : []
        };
        break;

      case 'MaterialCollected':
        applyMaterialDelta(ev.Category, ev.Name, ev.Count || 1, ev.Name_Localised || '', ev.timestamp || '');
        break;

      case 'MaterialDiscarded':
        applyMaterialDelta(ev.Category, ev.Name, -(ev.Count || 1));
        break;

      case 'MaterialTrade':
        if (ev.Paid) applyMaterialDelta(ev.Paid.Category, ev.Paid.Material, -(ev.Paid.Quantity || 0));
        if (ev.Received) applyMaterialDelta(ev.Received.Category, ev.Received.Material, ev.Received.Quantity || 0, ev.Received.Material_Localised || '', ev.timestamp || '');
        break;

      case 'Passengers':
        state.passengers = Array.isArray(ev.Manifest) ? ev.Manifest.map(p => ({ ...p })) : [];
        state.law.wantedPassenger = state.passengers.some(p => !!p.Wanted);
        break;

      case 'Location':
      case 'FSDJump':
      case 'CarrierJump': {
        const newSys = ev.StarSystem || state.currentSystem;
        const changed = newSys !== state.currentSystem;
        state.currentSystem = newSys;
        state.lastSystemTs = ev.timestamp || '';
        state.population = ev.Population !== undefined ? Number(ev.Population || 0) : 0;
        state.sysSec = ev.SystemSecurity_Localised || ev.SystemSecurity || '---';
        state.sysGov = ev.SystemGovernment_Localised || ev.SystemGovernment || '';
        state.sysEco = ev.SystemEconomy_Localised || ev.SystemEconomy || 'None';
        if (ev.StarClass) state.starClass = ev.StarClass;
        else if (explorerCache.systems[newSys]?.starClass) state.starClass = explorerCache.systems[newSys].starClass;
        const ctrlFacName = (ev.SystemFaction && ev.SystemFaction.Name) || '---';
        state.faction = ctrlFacName;
        state.state = (ev.SystemFaction && ev.SystemFaction.FactionState) || 'None';
        state.allegiance = ev.SystemAllegiance || '---';
        state.controllingPower = ev.ControllingPower || '';
        state.powerplayState = ev.PowerplayState || '';
        state.ppReinforcement = ev.PowerplayStateReinforcement || 0;
        state.ppUndermining = ev.PowerplayStateUndermining || 0;
        state.ppConflicts = ev.PowerplayConflictProgress || [];

        state.controllingFactionStanding = '';
        if (ctrlFacName !== '---' && Array.isArray(ev.Factions)) {
          const matchF = ev.Factions.find(f => f && f.Name === ctrlFacName);
          if (matchF && matchF.MyReputation !== undefined) {
            state.controllingFactionStanding = getReputationStanding(matchF.MyReputation);
          }
        }

        if (type === 'Location') {
          state.target = { locked: false };
          state.isDocked = !!ev.Docked;
          state.currentStation = ev.Docked ? (ev.StationName || '') : '';
          state.currentStationType = ev.Docked ? (ev.StationType || '') : '';
          state.stationFaction = (ev.Docked && ev.StationFaction && ev.StationFaction.Name) ? ev.StationFaction.Name : '';
          state.currentMarketId = (ev.Docked && ev.MarketID !== undefined) ? String(ev.MarketID) : null;
          if (ev.Body) state.currentBody = { bodyName: ev.Body, bodyId: ev.BodyID ?? null };
        } else if (type === 'FSDJump' || type === 'CarrierJump' || changed) {
          state.target = { locked: false };
          state.isDocked = type === 'CarrierJump' ? !!ev.Docked : false;
          state.currentStation = (type === 'CarrierJump' && ev.Docked) ? (ev.StationName || '') : '';
          state.currentStationType = (type === 'CarrierJump' && ev.Docked) ? (ev.StationType || '') : '';
          state.stationFaction = (type === 'CarrierJump' && ev.Docked && ev.StationFaction && ev.StationFaction.Name) ? ev.StationFaction.Name : '';
          state.currentMarketId = (type === 'CarrierJump' && ev.Docked && ev.MarketID !== undefined) ? String(ev.MarketID) : null;
          state.currentBody = { bodyName: '', bodyId: null };
        }
        break;
      }

      case 'StartJump':
        if (ev.StarClass) state.starClass = ev.StarClass;
        state.target = { locked: false };
        break;

      case 'FSSDiscoveryScan':
        state.lastHonk = {
          timestamp: ev.timestamp || '',
          systemName: ev.SystemName || state.currentSystem,
          bodyCount: Number(ev.BodyCount || 0),
          nonBodyCount: Number(ev.NonBodyCount || 0),
          progress: Math.round(Number(ev.Progress || 0) * 100)
        };
        break;

      case 'NavBeaconScan':
        state.lastNavBeaconScan = {
          timestamp: ev.timestamp || '',
          systemName: state.currentSystem,
          numBodies: Number(ev.NumBodies || 0)
        };
        break;

      case 'DockingGranted':
        state.lastDockingGranted = {
          timestamp: ev.timestamp || '',
          stationName: ev.StationName || '',
          landingPad: ev.LandingPad ?? null
        };
        break;

      case 'CodexEntry':
        if (ev.IsNewEntry) {
          state.lastCodexDiscovery = {
            timestamp: ev.timestamp || '',
            name: ev.Name_Localised || ev.Name || 'Unknown Discovery',
            category: ev.Category_Localised || ev.Category || '',
            subCategory: ev.SubCategory_Localised || ev.SubCategory || '',
            system: ev.System || state.currentSystem,
            voucherAmount: Number(ev.VoucherAmount || 0)
          };
        }
        break;

      case 'SupercruiseDestinationDrop': {
        state.target = { locked: false };
        const rawType = String(ev.Type || '');
        const dispName = String(ev.Type_Localised || ev.Type || '').trim();
        const isStationLike = !!ev.MarketID || (
          dispName &&
          !rawType.startsWith('$') &&
          !/Belt Cluster|Ring|Nav Beacon|Resource Extraction|Conflict Zone|Signal|USS|Star|Tourist Beacon/i.test(dispName)
        );
        if (isStationLike && dispName) {
          state.lastVicinity = {
            timestamp: ev.timestamp || '',
            name: dispName,
            marketId: ev.MarketID || null,
            event: type
          };
        }
        break;
      }

      case 'ApproachSettlement': {
        const sName = String(ev.Name_Localised || ev.Name || '').trim();
        if (sName) {
          state.lastVicinity = {
            timestamp: ev.timestamp || '',
            name: sName,
            marketId: ev.MarketID || null,
            event: type
          };
        }
        break;
      }

      case 'ApproachBody':
        state.currentBody = {
          bodyName: ev.Body || '',
          bodyId: ev.BodyID ?? null
        };
        state.lastApproachBody = {
          timestamp: ev.timestamp || '',
          bodyName: ev.Body || '',
          bodyId: ev.BodyID ?? null
        };
        break;

      case 'LeaveBody':
        state.currentBody = { bodyName: '', bodyId: null };
        break;

      case 'Touchdown':
        state.target = { locked: false };
        if (ev.PlayerControlled !== false) {
          const bName = ev.Body || state.currentBody.bodyName || '';
          const bId = ev.BodyID ?? state.currentBody.bodyId ?? null;
          if (bName) state.currentBody = { bodyName: bName, bodyId: bId };
          state.lastFootfallEvent = {
            timestamp: ev.timestamp || '',
            bodyName: bName,
            bodyId: bId,
            event: 'Touchdown'
          };
        }
        break;

      case 'Disembark':
        state.target = { locked: false };
        if (ev.OnStation && ev.StationName) {
          state.currentStation = ev.StationName;
          if (ev.StationType) state.currentStationType = ev.StationType;
        } else if (ev.OnPlanet) {
          state.isDocked = false;
          const bName = ev.Body || state.currentBody.bodyName || '';
          const bId = ev.BodyID ?? state.currentBody.bodyId ?? null;
          if (bName) state.currentBody = { bodyName: bName, bodyId: bId };
          state.lastFootfallEvent = {
            timestamp: ev.timestamp || '',
            bodyName: bName,
            bodyId: bId,
            event: 'Disembark'
          };
        }
        break;

      case 'Scan':
        if (ev.StarType && (ev.BodyID === 0 || Number(ev.DistanceFromArrivalLS || 0) === 0)) {
          state.starClass = ev.StarType;
        }
        break;

      case 'ShipTargeted': {
        if (!ev.TargetLocked || (ev.HullHealth !== undefined && Number(ev.HullHealth) <= 0)) {
          state.target = { locked: false };
        } else {
          const curT = (state.target && state.target.locked) ? state.target : null;
          const nextStage = ev.ScanStage !== undefined ? Number(ev.ScanStage) : (curT ? Number(curT.scanStage || 0) : 0);
          const prevStage = curT ? Number(curT.scanStage || 0) : -1;
          const shipChanged = !!(curT && ev.Ship && curT.rawShip && String(ev.Ship).toLowerCase() !== String(curT.rawShip).toLowerCase());
          const nextPilot = ev.PilotName_Localised || ev.PilotName || '';
          const pilotChanged = !!(curT && nextPilot && curT.pilotName && curT.pilotName !== 'Scanning...' &&
            String(nextPilot).toLowerCase() !== String(curT.pilotName).toLowerCase());
          const nextFaction = ev.Faction || '';
          const factionChanged = !!(curT && nextFaction && curT.faction && curT.faction !== '---' &&
            String(nextFaction).toLowerCase() !== String(curT.faction).toLowerCase());
          const nextLegal = ev.LegalStatus || '';
          const legalChanged = !!(curT && nextLegal && curT.legalStatus && curT.legalStatus !== 'Scanning' &&
            String(nextLegal).toLowerCase() !== String(curT.legalStatus).toLowerCase());
          const hullJumpedUp = !!(curT && ev.HullHealth !== undefined && curT.hull !== null && curT.hull !== undefined &&
            Number(ev.HullHealth) > Number(curT.hull) + 15);
          const shieldJumpedUp = !!(curT && ev.ShieldHealth !== undefined && curT.shield !== null && curT.shield !== undefined &&
            Number(ev.ShieldHealth) > Number(curT.shield) + 45);

          const isNewTarget = !curT || nextStage < prevStage || shipChanged || pilotChanged || factionChanged || legalChanged || hullJumpedUp || shieldJumpedUp;
          const prevT = isNewTarget ? {} : curT;
          const targetUid = isNewTarget ? (nextTargetUid++) : (prevT.uid || (nextTargetUid++));

          // Strictly isolate Stage 3 bounty/fine fields so stale bounties NEVER leak across targets or onto non-wanted ships
          const hasStage3Snapshot = nextStage >= 3 && ev.LegalStatus !== undefined;
          let effLegalStatus = 'Scanning';
          let bounty = 0;
          let globalBounty = 0;
          let localBounty = 0;
          let unconfirmedBounty = 0;
          let globalFine = 0;
          let localFine = 0;

          if (nextStage >= 3) {
            effLegalStatus = ev.LegalStatus || prevT.legalStatus || 'Clean';
            if (hasStage3Snapshot || isNewTarget) {
              bounty = Number(ev.Bounty || 0);
              globalBounty = Number(ev.GlobalBounty || 0);
              localBounty = Number(ev.LocalBounty || 0);
              unconfirmedBounty = Number(ev.LocalUnconfirmedFactionBounty || 0) + Number(ev.LocalUnconfirmedPowerBounty || 0);
              globalFine = Number(ev.GlobalFine || 0);
              localFine = Number(ev.LocalFine || 0) + Number(ev.LocalUnconfirmedFactionFine || 0) + Number(ev.LocalUnconfirmedPowerFine || 0);
            } else {
              bounty = ev.Bounty !== undefined ? Number(ev.Bounty) : Number(prevT.bounty || 0);
              globalBounty = ev.GlobalBounty !== undefined ? Number(ev.GlobalBounty) : Number(prevT.globalBounty || 0);
              localBounty = ev.LocalBounty !== undefined ? Number(ev.LocalBounty) : Number(prevT.localBounty || 0);
              const evUnconf = Number(ev.LocalUnconfirmedFactionBounty || 0) + Number(ev.LocalUnconfirmedPowerBounty || 0);
              unconfirmedBounty = (ev.LocalUnconfirmedFactionBounty !== undefined || ev.LocalUnconfirmedPowerBounty !== undefined)
                ? evUnconf : Number(prevT.unconfirmedBounty || 0);
              globalFine = ev.GlobalFine !== undefined ? Number(ev.GlobalFine) : Number(prevT.globalFine || 0);
              const evLocFine = Number(ev.LocalFine || 0) + Number(ev.LocalUnconfirmedFactionFine || 0) + Number(ev.LocalUnconfirmedPowerFine || 0);
              localFine = (ev.LocalFine !== undefined || ev.LocalUnconfirmedFactionFine !== undefined || ev.LocalUnconfirmedPowerFine !== undefined)
                ? evLocFine : Number(prevT.localFine || 0);
            }
          }

          const ownInfo = detectOwnAssetTarget(ev, state, prevT);
          const isLocallyWanted = !ownInfo.isOwnAsset && nextStage >= 3 && isTargetLegalWanted(effLegalStatus);

          state.target = {
            locked: true,
            uid: targetUid,
            timestamp: ev.timestamp || '',
            rawShip: ev.Ship || prevT.rawShip || '',
            scanStage: nextStage,
            ship: ev.Ship_Localised || ev.Ship || prevT.ship || 'Unknown',
            pilotName: nextPilot || prevT.pilotName || 'Scanning...',
            pilotRank: ev.PilotRank || prevT.pilotRank || '---',
            faction: nextFaction || prevT.faction || '---',
            power: ev.Power || prevT.power || '',
            legalStatus: effLegalStatus,
            isOwnAsset: ownInfo.isOwnAsset,
            ownAssetRole: ownInfo.ownAssetRole,
            isLocallyWanted,
            shield: ev.ShieldHealth !== undefined ? Number(ev.ShieldHealth) : (prevT.shield !== undefined ? prevT.shield : null),
            hull: ev.HullHealth !== undefined ? Number(ev.HullHealth) : (prevT.hull !== undefined ? prevT.hull : null),
            subsystem: ev.Subsystem_Localised || ev.Subsystem || '',
            subsystemHealth: ev.SubsystemHealth !== undefined ? Number(ev.SubsystemHealth) : 0,
            bounty,
            globalBounty,
            localBounty,
            unconfirmedBounty,
            globalFine,
            localFine
          };
        }
        break;
      }

      case 'LaunchFighter':
        state.fighter = {
          status: 'DEPLOYED',
          type: ev.PlayerControlled ? 'CMDR SLF' : (ev.Loadout || 'SLF'),
          hull: 100,
          playerControlled: !!ev.PlayerControlled
        };
        break;

      case 'DockFighter':
        state.fighter = { status: 'DOCKED', type: state.fighter.type || '', hull: 100, playerControlled: false };
        break;

      case 'FighterDestroyed':
        state.fighter = { status: 'DESTROYED', type: state.fighter.type || 'SLF', hull: 0, playerControlled: false };
        break;

      case 'FighterRebuilt':
        state.fighter = { status: 'DOCKED', type: ev.Loadout || state.fighter.type || '', hull: 100, playerControlled: false };
        break;

      case 'HullDamage':
        if (ev.Health !== undefined) {
          const pct = Math.round(Number(ev.Health) * 100);
          if (ev.Fighter) {
            state.fighter.hull = pct;
          } else if (ev.PlayerPilot !== false) {
            state.shipHull = pct;
            state.lastHullDamage = {
              timestamp: ev.timestamp || '',
              healthPct: pct
            };
          }
        }
        break;

      case 'Bounty':
        state.law.sessionBounties += Number(ev.TotalReward || ev.Reward || 0);
        if (ev.MercenaryCoins) state.law.mercCoins += Number(ev.MercenaryCoins);
        if (ev.VictimFaction) {
          sessionKillEvents.push({
            victimFaction: String(ev.VictimFaction).trim().toLowerCase(),
            tsMs: ev.timestamp ? (Date.parse(ev.timestamp) || 0) : 0
          });
        }
        if (doesKillMatchLockedTarget(state.target, ev)) {
          state.target = { locked: false };
        }
        break;

      case 'FactionKillBond':
        state.law.sessionBonds += Number(ev.Reward || 0);
        if (ev.MercenaryCoins) state.law.mercCoins += Number(ev.MercenaryCoins);
        if (ev.VictimFaction) {
          sessionKillEvents.push({
            victimFaction: String(ev.VictimFaction).trim().toLowerCase(),
            tsMs: ev.timestamp ? (Date.parse(ev.timestamp) || 0) : 0
          });
        }
        if (doesKillMatchLockedTarget(state.target, ev)) {
          state.target = { locked: false };
        }
        break;

      case 'CommitCrime': {
        const ledger = getActiveShipLawLedger();
        const cType = String(ev.CrimeType || 'Crime');
        const victim = String(ev.Victim_Localised || ev.Victim || '').trim();
        if (/murder/i.test(cType)) {
          ledger.murders = Number(ledger.murders || 0) + 1;
        }

        if (Array.isArray(ev.Jurisdictions) && ev.Jurisdictions.length > 0) {
          let totBnt = 0;
          let totFine = 0;
          let anyConfirmed = false;
          const names = [];
          const jurSummary = [];

          ev.Jurisdictions.forEach(jItem => {
            if (!jItem) return;
            const jType = normalizeLawJurType(jItem.Type, jItem.Name, cType);
            const jName = String(jItem.Name || (jType === 'pfb' ? "Pilots' Federation" : (state.faction || 'Local'))).trim();
            const bnt = Number(jItem.Bounty || 0);
            const fine = Number(jItem.Fine || 0);
            const confirmed = jItem.Confirmed !== false;
            if (confirmed) anyConfirmed = true;
            totBnt += bnt;
            totFine += fine;
            if (jName && !names.includes(jName)) names.push(jName);
            jurSummary.push({ type: jType, name: jName, bounty: bnt, fine, confirmed, hostile: !!jItem.Hostile });

            const rec = getOrCreateLawJur(ledger, jType, jName);
            if (bnt > 0) {
              if (confirmed) {
                rec.confirmedBounty += bnt;
                ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + bnt;
                ledger.hot = true;
              } else {
                rec.unconfirmedBounty += bnt;
              }
            }
            if (fine > 0) {
              if (confirmed) {
                rec.confirmedFine += fine;
                ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + fine;
              } else {
                rec.unconfirmedFine += fine;
              }
            }
            if (jItem.Hostile) rec.hostile = true;
          });

          state.law.lastCrime = {
            type: cType,
            victim,
            faction: names.join(' / ') || (state.faction || 'Local'),
            bounty: totBnt,
            fine: totFine,
            confirmed: anyConfirmed,
            jurisdictions: jurSummary,
            timestamp: ev.timestamp
          };
        } else {
          const bnt = Number(ev.Bounty || 0);
          const fine = Number(ev.Fine || 0);
          const fac = String(ev.Faction || state.faction || 'Local');
          const jType = ev.Power ? 'power' : normalizeLawJurType('', fac, cType);
          const rec = getOrCreateLawJur(ledger, jType, fac);
          if (bnt > 0) {
            rec.confirmedBounty += bnt;
            ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + bnt;
            ledger.hot = true;
          }
          if (fine > 0) {
            rec.confirmedFine += fine;
            ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + fine;
          }
          state.law.lastCrime = {
            type: cType,
            victim,
            faction: fac,
            bounty: bnt,
            fine,
            confirmed: true,
            jurisdictions: [{ type: jType, name: fac, bounty: bnt, fine, confirmed: true }],
            timestamp: ev.timestamp
          };
        }

        if (ev.ShipNotoriety !== undefined) state.law.shipNotoriety = Number(ev.ShipNotoriety);
        else if (ev.Notoriety !== undefined) state.law.shipNotoriety = Number(ev.Notoriety);
        break;
      }

      case 'CrimeConfirm': {
        const ledger = getActiveShipLawLedger();
        if (Array.isArray(ev.Jurisdictions)) {
          ev.Jurisdictions.forEach(jItem => {
            if (!jItem) return;
            const jType = normalizeLawJurType(jItem.Type, jItem.Name);
            const jName = String(jItem.Name || (jType === 'pfb' ? "Pilots' Federation" : (state.faction || 'Local'))).trim();
            const cBnt = Number(jItem.ConfirmedBounty || jItem.Bounty || 0);
            const cFine = Number(jItem.ConfirmedFine || jItem.Fine || 0);
            const rec = getOrCreateLawJur(ledger, jType, jName);
            if (cBnt > 0) {
              rec.confirmedBounty += cBnt;
              rec.unconfirmedBounty = Math.max(0, rec.unconfirmedBounty - cBnt);
              ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + cBnt;
              ledger.hot = true;
            }
            if (cFine > 0) {
              rec.confirmedFine += cFine;
              rec.unconfirmedFine = Math.max(0, rec.unconfirmedFine - cFine);
              ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + cFine;
            }
          });
        }
        if (ev.ShipNotoriety !== undefined) state.law.shipNotoriety = Number(ev.ShipNotoriety);
        else if (ev.Notoriety !== undefined) state.law.shipNotoriety = Number(ev.Notoriety);
        break;
      }

      case 'CrimeBountyPayoff':
      case 'CrimeFinePayoff': {
        const ledger = getActiveShipLawLedger();
        const isGlobalPayoff = !!ev.WasGlobalPayoff;
        if (isGlobalPayoff) {
          // 4.5.x Record Cleaner global payoff clears ALL jurisdictions & resets Ship Notoriety even when Jurisdictions[] is populated
          ledger.jurisdictions.forEach(rec => {
            rec.confirmedBounty = 0;
            rec.unconfirmedBounty = 0;
            rec.confirmedFine = 0;
            rec.unconfirmedFine = 0;
          });
          ledger.notorietyCrimeValue = 0;
          ledger.murders = 0;
          ledger.hot = false;
          state.law.shipNotoriety = 0;
          state.law.shipHot = false;
          state.law.lastCrime = null;
        } else if (Array.isArray(ev.Jurisdictions) && ev.Jurisdictions.length > 0) {
          ev.Jurisdictions.forEach(jItem => {
            if (!jItem) return;
            const jType = normalizeLawJurType(jItem.Type, jItem.Name);
            const nameLow = String(jItem.Name || '').trim().toLowerCase();
            const key = `${jType}:${nameLow}`;
            let rec = ledger.jurisdictions.get(key);
            if (!rec && nameLow) {
              for (const cand of ledger.jurisdictions.values()) {
                if (cand && String(cand.name || '').trim().toLowerCase() === nameLow) {
                  rec = cand;
                  break;
                }
              }
            }
            if (rec) {
              if (Number(jItem.Bounty || 0) > 0 || type === 'CrimeBountyPayoff') {
                rec.confirmedBounty = 0;
                rec.unconfirmedBounty = 0;
              }
              if (Number(jItem.Fine || 0) > 0 || type === 'CrimeFinePayoff') {
                rec.confirmedFine = 0;
                rec.unconfirmedFine = 0;
              }
            }
          });
        }
        let anyBountyLeft = false;
        let anyDebtLeft = false;
        ledger.jurisdictions.forEach(rec => {
          if (rec.confirmedBounty > 0) anyBountyLeft = true;
          if ((rec.confirmedBounty + rec.unconfirmedBounty + rec.confirmedFine + rec.unconfirmedFine) > 0) anyDebtLeft = true;
        });
        if (!anyBountyLeft) {
          ledger.hot = false;
          state.law.shipHot = false;
        }
        if (!anyDebtLeft) {
          state.law.lastCrime = null;
        }
        break;
      }

      case 'PayBounties': {
        const ledger = getActiveShipLawLedger();
        const pFac = String(ev.Faction || '').trim();
        const clearAll = !!ev.AllFines || ev.BrokerPercentage !== undefined || (!pFac && !Array.isArray(ev.Jurisdictions));
        if (Array.isArray(ev.Jurisdictions) && ev.Jurisdictions.length > 0) {
          ev.Jurisdictions.forEach(jItem => {
            const jType = normalizeLawJurType(jItem.Type, jItem.Name);
            const key = `${jType}:${String(jItem.Name || '').trim().toLowerCase()}`;
            const rec = ledger.jurisdictions.get(key);
            if (rec) {
              rec.confirmedBounty = 0;
              rec.unconfirmedBounty = 0;
            }
          });
        } else if (clearAll) {
          ledger.jurisdictions.forEach(rec => {
            rec.confirmedBounty = 0;
            rec.unconfirmedBounty = 0;
          });
          ledger.hot = false;
        } else {
          const pLow = pFac.toLowerCase();
          ledger.jurisdictions.forEach(rec => {
            if (rec.name.toLowerCase() === pLow || (rec.type === 'pfb' && /pilots'? ?federation|pfb/i.test(pFac))) {
              rec.confirmedBounty = 0;
              rec.unconfirmedBounty = 0;
            }
          });
        }
        let anyLeft = false;
        ledger.jurisdictions.forEach(rec => { if (rec.confirmedBounty > 0) anyLeft = true; });
        if (!anyLeft) ledger.hot = false;
        break;
      }

      case 'PayFines': {
        const ledger = getActiveShipLawLedger();
        const pFac = String(ev.Faction || '').trim();
        const clearAll = !!ev.AllFines || ev.BrokerPercentage !== undefined || !pFac;
        if (clearAll) {
          ledger.jurisdictions.forEach(rec => {
            rec.confirmedFine = 0;
            rec.unconfirmedFine = 0;
          });
        } else {
          const pLow = pFac.toLowerCase();
          ledger.jurisdictions.forEach(rec => {
            if (rec.name.toLowerCase() === pLow) {
              rec.confirmedFine = 0;
              rec.unconfirmedFine = 0;
            }
          });
        }
        break;
      }

      case 'ProspectedAsteroid': {
        const ts = ev.timestamp || '';
        const tsMs = ts ? Date.parse(ts) : Date.now();
        if (!state.mining.sessionStartMs && !Number.isNaN(tsMs)) state.mining.sessionStartMs = tsMs;
        const content = cleanAsteroidContentLabel(ev.Content, ev.Content_Localised);
        const remaining = ev.Remaining !== undefined ? Math.round(Number(ev.Remaining)) : 100;
        const motherlodeRaw = ev.MotherlodeMaterial || '';
        const motherlode = motherlodeRaw ? cleanCommodityDisplayName(motherlodeRaw, ev.MotherlodeMaterial_Localised) : '';
        const mats = Array.isArray(ev.Materials)
          ? ev.Materials.map(m => {
              const raw = String(m.Name || '');
              const name = cleanCommodityDisplayName(raw, m.Name_Localised);
              const prop = Number(Number(m.Proportion || 0).toFixed(1));
              return {
                rawName: normCommodityKey(raw),
                name,
                proportion: prop,
                isHighValue: isHighValueMiningMineral(raw, name),
                refPrice: getMiningRefPrice(raw, name)
              };
            }).sort((a, b) => b.proportion - a.proportion)
          : [];

        const topHighMat = mats.find(m => m.isHighValue) || null;
        const isHighYield = !!motherlode || !!(topHighMat && (topHighMat.proportion >= 25 || (topHighMat.proportion >= 20 && content === 'High')));

        const rec = {
          timestamp: ts,
          tsMs: Number.isNaN(tsMs) ? 0 : tsMs,
          content,
          remaining,
          motherlode,
          motherlodePrice: motherlode ? getMiningRefPrice(motherlodeRaw, motherlode) : 0,
          materials: mats,
          topHighName: motherlode || (topHighMat ? topHighMat.name : (mats[0]?.name || '')),
          topHighPct: topHighMat ? topHighMat.proportion : (mats[0]?.proportion || 0),
          isHighYield,
          depleted: remaining <= 0
        };

        state.mining.prospectedCount++;
        if (motherlode) state.mining.coreCount++;
        if (isHighYield) state.mining.highValueProspectCount++;
        state.mining.lastProspected = rec;
        state.mining.recentProspects.unshift(rec);
        if (state.mining.recentProspects.length > 15) state.mining.recentProspects.pop();
        break;
      }

      case 'AsteroidCracked':
        state.mining.crackedCount++;
        break;

      case 'MiningRefined': {
        const ts = ev.timestamp || '';
        const tsMs = ts ? Date.parse(ts) : Date.now();
        if (!state.mining.sessionStartMs && !Number.isNaN(tsMs)) state.mining.sessionStartMs = tsMs;
        if (!Number.isNaN(tsMs)) state.mining.lastRefinedMs = tsMs;
        const raw = String(ev.Type || '');
        const key = normCommodityKey(raw);
        const name = cleanCommodityDisplayName(raw, ev.Type_Localised);
        const refPrice = getMiningRefPrice(raw, name);
        state.mining.refinedTotal++;
        const prev = refinedMap.get(key) || { key, name, count: 0, refPrice, isHighValue: isHighValueMiningMineral(raw, name) };
        prev.count++;
        if (!prev.refPrice && refPrice) prev.refPrice = refPrice;
        refinedMap.set(key, prev);
        break;
      }

      case 'MarketBuy': {
        const ts = ev.timestamp || '';
        const tsMs = ts ? Date.parse(ts) : Date.now();
        const raw = String(ev.Type || '');
        const key = normCommodityKey(raw);
        const name = cleanCommodityDisplayName(raw, ev.Type_Localised);
        const count = Math.max(0, Number(ev.Count || 0));
        const buyPrice = Number(ev.BuyPrice || 0);
        const totalCost = Number(ev.TotalCost ?? (count * buyPrice));
        if (count > 0) {
          const curMId = ev.MarketID !== undefined ? String(ev.MarketID) : (state.currentMarketId ? String(state.currentMarketId) : '');
          const curStn = state.currentStation || '';
          const h = tradeHoldings.get(key) || { key, name, count: 0, totalCost: 0, buyMarketId: curMId, buyStation: curStn, mixedOrigins: false };
          if (h.count > 0) {
            const sameMId = curMId && h.buyMarketId && curMId === h.buyMarketId;
            const sameStn = !curMId && curStn && h.buyStation && curStn.toLowerCase() === h.buyStation.toLowerCase();
            if ((curMId || curStn) && (h.buyMarketId || h.buyStation) && !sameMId && !sameStn) {
              h.mixedOrigins = true;
            }
          } else {
            h.buyMarketId = curMId;
            h.buyStation = curStn;
            h.mixedOrigins = false;
          }
          h.count += count;
          h.totalCost += totalCost;
          tradeHoldings.set(key, h);

          state.trade.sessionSpent += totalCost;
          state.trade.sessionTonnesBought += count;
          state.trade.tradesCount++;
          const run = {
            type: 'BUY',
            timestamp: ts,
            tsMs: Number.isNaN(tsMs) ? 0 : tsMs,
            key,
            name,
            count,
            unitPrice: buyPrice,
            total: totalCost,
            profit: 0,
            profitPerTonne: 0,
            station: state.currentStation || '',
            system: state.currentSystem || ''
          };
          state.trade.lastTrade = run;
          state.trade.recentRuns.unshift(run);
          if (state.trade.recentRuns.length > 20) state.trade.recentRuns.pop();
        }
        break;
      }

      case 'MarketSell': {
        const ts = ev.timestamp || '';
        const tsMs = ts ? Date.parse(ts) : Date.now();
        const raw = String(ev.Type || '');
        const key = normCommodityKey(raw);
        const name = cleanCommodityDisplayName(raw, ev.Type_Localised);
        const count = Math.max(0, Number(ev.Count || 0));
        const sellPrice = Number(ev.SellPrice || 0);
        const totalSale = Number(ev.TotalSale ?? (count * sellPrice));
        const avgPricePaid = Number(ev.AvgPricePaid || 0);

        if (count > 0) {
          let costBasis = 0;
          let hasCostBasis = false;
          const h = tradeHoldings.get(key);
          if (h && h.count > 0) {
            const avgH = h.totalCost / h.count;
            const matched = Math.min(count, h.count);
            costBasis = Math.round(avgH * matched);
            hasCostBasis = true;
            h.count -= matched;
            h.totalCost = Math.max(0, h.totalCost - costBasis);
            if (h.count <= 0) tradeHoldings.delete(key);
            if (count > matched && avgPricePaid > 0) {
              costBasis += Math.round(avgPricePaid * (count - matched));
            }
          } else if (avgPricePaid > 0) {
            costBasis = Math.round(avgPricePaid * count);
            hasCostBasis = true;
          }

          const isMinedSale = costBasis === 0 && getMiningRefPrice(raw, name) > 0;
          const profit = totalSale - costBasis;
          const profitPerTonne = Math.round(profit / Math.max(1, count));
          const marginPct = (hasCostBasis && costBasis > 0) ? Number(((profit / costBasis) * 100).toFixed(2)) : null;
          state.trade.sessionRevenue += totalSale;
          state.trade.sessionProfit += profit;
          if (hasCostBasis && costBasis > 0) state.trade.sessionCostBasisSold += costBasis;
          state.trade.sessionTonnesSold += count;
          state.trade.tradesCount++;

          const run = {
            runId: `${ts}|SELL|${key}|${count}|${nextTradeRunSeq++}`,
            type: 'SELL',
            timestamp: ts,
            tsMs: Number.isNaN(tsMs) ? 0 : tsMs,
            key,
            name,
            count,
            unitPrice: sellPrice,
            total: totalSale,
            costBasis,
            hasCostBasis: hasCostBasis || isMinedSale,
            profit,
            profitPerTonne,
            marginPct,
            isMinedSale,
            station: state.currentStation || '',
            system: state.currentSystem || '',
            marketId: state.currentMarketId || null
          };
          state.trade.lastTrade = run;
          state.trade.recentRuns.unshift(run);
          if (state.trade.recentRuns.length > 100) state.trade.recentRuns.pop();
        }
        break;
      }

      case 'ColonisationConstructionDepot': {
        const mId = ev.MarketID !== undefined ? String(ev.MarketID) : (state.currentMarketId || '');
        if (mId) {
          if (!state.currentMarketId && state.isDocked) state.currentMarketId = mId;
          const resMap = new Map();
          if (Array.isArray(ev.ResourcesRequired)) {
            ev.ResourcesRequired.forEach(r => {
              if (!r || !r.Name) return;
              const k = normCommodityKey(r.Name);
              if (!k) return;
              const req = Math.max(0, Number(r.RequiredAmount || 0));
              const prov = Math.max(0, Number(r.ProvidedAmount || 0));
              resMap.set(k, {
                key: k,
                name: cleanCommodityDisplayName(r.Name, r.Name_Localised),
                required: req,
                provided: prov,
                remaining: Math.max(0, req - prov),
                payment: Math.max(0, Number(r.Payment || 0))
              });
            });
          }
          colonisationDepots.set(mId, {
            marketId: mId,
            timestamp: ev.timestamp || '',
            stationName: state.currentStation || 'Construction Site',
            systemName: state.currentSystem || '',
            progress: Number(ev.ConstructionProgress || 0),
            complete: !!ev.ConstructionComplete,
            failed: !!ev.ConstructionFailed,
            resources: resMap
          });
        }
        break;
      }

      case 'ColonisationContribution': {
        const ts = ev.timestamp || '';
        const tsMs = ts ? Date.parse(ts) : Date.now();
        const mId = ev.MarketID !== undefined ? String(ev.MarketID) : (state.currentMarketId || '');
        const depot = mId ? colonisationDepots.get(mId) : null;
        const contribs = Array.isArray(ev.Contributions) ? ev.Contributions : [];

        contribs.forEach(c => {
          if (!c) return;
          const raw = String(c.Name || '');
          const key = normCommodityKey(raw);
          const name = cleanCommodityDisplayName(raw, c.Name_Localised);
          const count = Math.max(0, Number(c.Amount || 0));
          if (!key || count <= 0) return;

          const depotRes = depot && depot.resources ? depot.resources.get(key) : null;
          const unitPayment = Number(depotRes?.payment || c.Payment || 0);
          const totalRevenue = Math.round(unitPayment * count);

          let costBasis = 0;
          let hasCostBasis = false;
          const h = tradeHoldings.get(key);
          if (h && h.count > 0) {
            const avgH = h.totalCost / h.count;
            const matched = Math.min(count, h.count);
            costBasis = Math.round(avgH * matched);
            hasCostBasis = true;
            h.count -= matched;
            h.totalCost = Math.max(0, h.totalCost - costBasis);
            if (h.count <= 0) tradeHoldings.delete(key);
          }

          if (depotRes) {
            depotRes.provided = Math.min(depotRes.required, depotRes.provided + count);
            depotRes.remaining = Math.max(0, depotRes.required - depotRes.provided);
          }

          const isMinedSale = !hasCostBasis && getMiningRefPrice(raw, name) > 0;
          const profit = unitPayment > 0 ? (totalRevenue - costBasis) : 0;
          const profitPerTonne = unitPayment > 0 ? Math.round(profit / Math.max(1, count)) : 0;
          const marginPct = (hasCostBasis && costBasis > 0 && unitPayment > 0) ? Number(((profit / costBasis) * 100).toFixed(2)) : null;

          state.trade.sessionRevenue += totalRevenue;
          state.trade.sessionProfit += profit;
          if (hasCostBasis && costBasis > 0 && unitPayment > 0) state.trade.sessionCostBasisSold += costBasis;
          state.trade.sessionTonnesSold += count;
          state.trade.sessionBuildTonnes += count;
          state.trade.sessionBuildProfit += profit;
          state.trade.tradesCount++;

          const run = {
            runId: `${ts}|BUILD|${key}|${count}|${nextTradeRunSeq++}`,
            type: 'BUILD',
            timestamp: ts,
            tsMs: Number.isNaN(tsMs) ? 0 : tsMs,
            key,
            name,
            count,
            unitPrice: unitPayment,
            total: totalRevenue,
            costBasis,
            hasCostBasis: hasCostBasis || isMinedSale,
            profit,
            profitPerTonne,
            marginPct,
            isMinedSale,
            station: state.currentStation || (depot ? depot.stationName : 'Construction Site'),
            system: state.currentSystem || '',
            marketId: mId || null
          };
          state.trade.lastTrade = run;
          state.trade.recentRuns.unshift(run);
          if (state.trade.recentRuns.length > 100) state.trade.recentRuns.pop();
        });
        break;
      }
    }
  }

  // Backfill profile/materials/loadout/crew & mission details across up to 5 recent journals (newest-first)
  const maxBackfillFiles = Math.min(files.length, 6);
  const prevKillEvents = [];
  const prevBuyPrices = new Map();
  const prevMinedKeys = new Set();
  const prevDepotPayments = new Map();
  for (let fIdx = 1; fIdx < maxBackfillFiles; fIdx++) {
    const needsMissionBackfill = Array.from(missionMap.values()).some(m => !m.hasDetails);
    const needsCrewBackfill = !state.activeCrewName;
    const hasUnpricedBuild = state.trade.recentRuns.some(r => r.type === 'BUILD' && (!r.hasCostBasis || r.unitPrice === 0));
    const needsTradeBackfill = fIdx <= 3 && (hasUnpricedBuild || tradeHoldings.size === 0 || (state.isDocked && state.currentMarketId && !colonisationDepots.has(state.currentMarketId)));
    const needsCoreBackfill = fIdx === 1 && (
      !state.materials || !state.latestLoadout || !state.ranks || !state.progress ||
      !state.reputation || state.engineers.length === 0 || !state.statistics
    );
    if (!needsMissionBackfill && !needsCoreBackfill && !needsCrewBackfill && !needsTradeBackfill) break;

    try {
      const prevLines = fs.readFileSync(files[fIdx].full, 'utf8').split(/\r?\n/);
      for (let idx = prevLines.length - 1; idx >= 0; idx--) {
        const line = prevLines[idx];
        if (!line || !line.trim()) continue;
        let ev;
        try { ev = JSON.parse(line); } catch (e) { continue; }

        if (!state.activeCrewName && ev.event === 'CrewAssign') {
          const roleLow = String(ev.Role || '').trim().toLowerCase();
          if ((roleLow === 'active' || roleLow === 'onduty') && ev.Name) {
            state.activeCrewName = String(ev.Name).trim();
          }
        } else if (!state.activeCrewName && ev.event === 'CrewHire' && ev.Name) {
          state.activeCrewName = String(ev.Name).trim();
        }

        if (ev.event === 'MissionAccepted' && ev.MissionID !== undefined) {
          const mid = String(ev.MissionID);
          const rec = missionMap.get(mid);
          if (rec && !rec.hasDetails) {
            populateMissionFromAccepted(rec, ev);
          }
        } else if (ev.event === 'MissionRedirected' && ev.MissionID !== undefined) {
          const rec = missionMap.get(String(ev.MissionID));
          if (rec && !rec.redirected) {
            rec.redirected = true;
            if (!rec.destinationSystem && ev.NewDestinationSystem) rec.destinationSystem = ev.NewDestinationSystem;
            if (!rec.destinationStation && ev.NewDestinationStation) rec.destinationStation = ev.NewDestinationStation;
          }
        } else if ((ev.event === 'Bounty' || ev.event === 'FactionKillBond') && ev.VictimFaction && fIdx <= 2) {
          prevKillEvents.push({
            victimFaction: String(ev.VictimFaction).trim().toLowerCase(),
            tsMs: ev.timestamp ? (Date.parse(ev.timestamp) || 0) : 0
          });
        } else if (ev.event === 'MarketBuy' && ev.Type && Number(ev.BuyPrice || 0) > 0) {
          const bk = normCommodityKey(ev.Type);
          if (bk && !prevBuyPrices.has(bk) && !prevMinedKeys.has(bk)) {
            prevBuyPrices.set(bk, Number(ev.BuyPrice));
          }
        } else if (ev.event === 'MiningRefined' && ev.Type) {
          const mk = normCommodityKey(ev.Type);
          if (mk && !prevBuyPrices.has(mk)) prevMinedKeys.add(mk);
        } else if (ev.event === 'ColonisationConstructionDepot' && ev.MarketID !== undefined && Array.isArray(ev.ResourcesRequired)) {
          const dmId = String(ev.MarketID);
          if (!prevDepotPayments.has(dmId)) {
            const rMap = new Map();
            ev.ResourcesRequired.forEach(r => {
              if (!r || !r.Name) return;
              const rk = normCommodityKey(r.Name);
              if (!rk) return;
              const req = Math.max(0, Number(r.RequiredAmount || 0));
              const prov = Math.max(0, Number(r.ProvidedAmount || 0));
              rMap.set(rk, {
                key: rk,
                name: cleanCommodityDisplayName(r.Name, r.Name_Localised),
                required: req,
                provided: prov,
                remaining: Math.max(0, req - prov),
                payment: Math.max(0, Number(r.Payment || 0))
              });
            });
            prevDepotPayments.set(dmId, {
              marketId: dmId,
              timestamp: ev.timestamp || '',
              stationName: state.currentStation || 'Construction Site',
              systemName: state.currentSystem || '',
              progress: Number(ev.ConstructionProgress || 0),
              complete: !!ev.ConstructionComplete,
              failed: !!ev.ConstructionFailed,
              resources: rMap
            });
          }
        }

        if (fIdx === 1) {
          if (!state.materials && ev.event === 'Materials') {
            state.materials = { Raw: ev.Raw || [], Manufactured: ev.Manufactured || [], Encoded: ev.Encoded || [] };
          }
          if (!state.latestLoadout && ev.event === 'Loadout') {
            state.latestLoadout = ev;
            state.hasLimpetController = loadoutHasLimpetController(ev);
            state.passengerCabins = extractPassengerCabinsFromLoadout(ev);
            if (state.shipId === null && ev.ShipID !== undefined) state.shipId = Number(ev.ShipID);
            if (!state.shipModel && ev.Ship) state.shipModel = formatShipDisplayName(ev.Ship, null);
            if (!state.shipName && ev.ShipName) state.shipName = ev.ShipName;
            if (!state.shipIdent && ev.ShipIdent) state.shipIdent = ev.ShipIdent;
          }
          if (!state.ranks && ev.event === 'Rank') {
            state.ranks = {
              Combat: Number(ev.Combat ?? 0), Trade: Number(ev.Trade ?? 0), Explore: Number(ev.Explore ?? 0),
              Soldier: Number(ev.Soldier ?? 0), Exobiologist: Number(ev.Exobiologist ?? 0),
              Empire: Number(ev.Empire ?? 0), Federation: Number(ev.Federation ?? 0), CQC: Number(ev.CQC ?? 0)
            };
            if (state.rankImp === null && ev.Empire !== undefined) state.rankImp = ev.Empire;
            if (state.rankFed === null && ev.Federation !== undefined) state.rankFed = ev.Federation;
          }
          if (!state.progress && ev.event === 'Progress') {
            state.progress = {
              Combat: Number(ev.Combat ?? 0), Trade: Number(ev.Trade ?? 0), Explore: Number(ev.Explore ?? 0),
              Soldier: Number(ev.Soldier ?? 0), Exobiologist: Number(ev.Exobiologist ?? 0),
              Empire: Number(ev.Empire ?? 0), Federation: Number(ev.Federation ?? 0), CQC: Number(ev.CQC ?? 0)
            };
          }
          if (!state.reputation && ev.event === 'Reputation') {
            state.reputation = {
              Empire: Number(ev.Empire ?? 0), Federation: Number(ev.Federation ?? 0),
              Alliance: Number(ev.Alliance ?? 0), Independent: Number(ev.Independent ?? 0)
            };
          }
          if (state.engineers.length === 0 && ev.event === 'EngineerProgress' && Array.isArray(ev.Engineers)) {
            state.engineers = ev.Engineers.map(e => ({
              name: e.Engineer, progress: e.Progress || 'Known',
              rank: Number(e.Rank || 0), rankProgress: Number(e.RankProgress || 0)
            }));
          }
          if (!state.statistics && ev.event === 'Statistics') {
            state.statistics = ev;
          }
        }
      }
    } catch (e) {}
  }

  // Re-verify locked target against backfilled activeCrewName (so SLF is always caught even if CrewAssign was in a previous journal)
  if (state.target && state.target.locked && !state.target.isOwnAsset && state.activeCrewName) {
    const recheck = detectOwnAssetTarget(
      { Ship: state.target.rawShip, Ship_Localised: state.target.ship, PilotName_Localised: state.target.pilotName, Faction: state.target.faction },
      state,
      state.target
    );
    if (recheck.isOwnAsset) {
      state.target.isOwnAsset = true;
      state.target.ownAssetRole = recheck.ownAssetRole;
      state.target.isLocallyWanted = false;
    }
  }

  // Apply Massacre Stack kill progress chronologically across active massacre missions
  const allKills = [...prevKillEvents.reverse(), ...sessionKillEvents].sort((a, b) => (a.tsMs || 0) - (b.tsMs || 0));
  const activeMassacres = Array.from(missionMap.values())
    .filter(m => m && (m.category === 'MASSACRE' || Number(m.killCount || 0) > 0) && m.targetFaction)
    .sort((a, b) => (a.acceptedMs || 0) - (b.acceptedMs || 0));

  activeMassacres.forEach(m => {
    if (m.redirected && m.killCount > 0) m.killsLogged = m.killCount;
    else m.killsLogged = 0;
  });

  if (activeMassacres.length > 0 && allKills.length > 0) {
    for (const k of allKills) {
      if (!k.victimFaction) continue;
      const creditedIssuers = new Set();
      for (const m of activeMassacres) {
        if (m.redirected || m.killsLogged >= m.killCount) continue;
        if (m.acceptedMs > 0 && k.tsMs > 0 && k.tsMs < m.acceptedMs) continue;
        if (String(m.targetFaction || '').trim().toLowerCase() !== k.victimFaction) continue;
        const issuerKey = String(m.faction || m.id).trim().toLowerCase();
        if (creditedIssuers.has(issuerKey)) continue;
        creditedIssuers.add(issuerKey);
        m.killsLogged = Math.min(m.killCount, m.killsLogged + 1);
      }
    }
  }

  // Resolve active ship's persistent cross-session 4.5.x bounties & fines (single source of truth via fleetCache)
  {
    const effShipId = (state.shipId !== null && state.shipId !== undefined) ? state.shipId : fleetCache.activeShipId;
    const fsShip = (effShipId !== null && effShipId !== undefined) ? fleetCache.ships[String(effShipId)] : null;
    const persisted = fsShip ? summarizeShipLawLedger(fsShip) : null;
    const sessionLedger = getActiveShipLawLedger();

    const usePersisted = !!(persisted && fsShip && fsShip.lawLedger);

    const rawList = usePersisted
      ? persisted.activeBounties
      : Array.from(sessionLedger.jurisdictions.values())
          .filter(r => (r.confirmedBounty + r.unconfirmedBounty + r.confirmedFine + r.unconfirmedFine) > 0);

    const effLocalFaction = state.stationFaction || state.faction || '';
    const curFacLow = String(effLocalFaction).trim().toLowerCase();
    const curPwrLow = String(state.controllingPower || '').trim().toLowerCase();

    let locAuthConfB = 0, locAuthUncB = 0, locAuthFine = 0, locAuthName = effLocalFaction;
    let locPwrConfB = 0, locPwrUncB = 0, locPwrFine = 0, locPwrName = state.controllingPower || '';
    let pfbConfB = 0, pfbUncB = 0, pfbFine = 0;

    const enrichedList = rawList.map(rec => {
      const nLow = String(rec.name || '').trim().toLowerCase();
      let inCurrentSystem = false;
      if (rec.type === 'pfb') {
        inCurrentSystem = true;
        pfbConfB += Number(rec.confirmedBounty || 0);
        pfbUncB += Number(rec.unconfirmedBounty || 0);
        pfbFine += Number(rec.confirmedFine || 0) + Number(rec.unconfirmedFine || 0);
      } else if (rec.type === 'power') {
        if (curPwrLow && nLow === curPwrLow) {
          inCurrentSystem = true;
          locPwrConfB += Number(rec.confirmedBounty || 0);
          locPwrUncB += Number(rec.unconfirmedBounty || 0);
          locPwrFine += Number(rec.confirmedFine || 0) + Number(rec.unconfirmedFine || 0);
          locPwrName = rec.name;
        }
      } else if (rec.type === 'faction') {
        if (curFacLow && curFacLow !== '---' && nLow === curFacLow) {
          inCurrentSystem = true;
          locAuthConfB += Number(rec.confirmedBounty || 0);
          locAuthUncB += Number(rec.unconfirmedBounty || 0);
          locAuthFine += Number(rec.confirmedFine || 0) + Number(rec.unconfirmedFine || 0);
          locAuthName = rec.name;
        }
      }
      return {
        type: rec.type || 'faction',
        name: rec.name || 'Local',
        confirmedBounty: Number(rec.confirmedBounty || 0),
        unconfirmedBounty: Number(rec.unconfirmedBounty || 0),
        confirmedFine: Number(rec.confirmedFine || 0),
        unconfirmedFine: Number(rec.unconfirmedFine || 0),
        inCurrentSystem,
        lastUpdated: rec.lastUpdated || ''
      };
    }).sort((a, b) =>
      (b.inCurrentSystem ? 1 : 0) - (a.inCurrentSystem ? 1 : 0) ||
      (b.confirmedBounty - a.confirmedBounty) ||
      (b.unconfirmedBounty - a.unconfirmedBounty) ||
      ((b.confirmedFine + b.unconfirmedFine) - (a.confirmedFine + a.unconfirmedFine)) ||
      a.name.localeCompare(b.name)
    );

    const totalActiveBounty = enrichedList.reduce((s, r) => s + r.confirmedBounty, 0);
    const totalUnconfirmedBounty = enrichedList.reduce((s, r) => s + r.unconfirmedBounty, 0);
    const totalActiveFines = enrichedList.reduce((s, r) => s + r.confirmedFine + r.unconfirmedFine, 0);

    state.law.localAuthorityBounty = locAuthConfB;
    state.law.localAuthorityUnconfirmedBounty = locAuthUncB;
    state.law.localAuthorityFine = locAuthFine;
    state.law.localAuthorityName = locAuthName;
    state.law.localPowerBounty = locPwrConfB;
    state.law.localPowerUnconfirmedBounty = locPwrUncB;
    state.law.localPowerFine = locPwrFine;
    state.law.localPowerName = locPwrName;
    state.law.pilotsFedBounty = pfbConfB;
    state.law.pilotsFedUnconfirmedBounty = pfbUncB;
    state.law.pilotsFedFine = pfbFine;
    state.law.activeBounties = enrichedList;
    state.law.totalActiveBounty = totalActiveBounty;
    state.law.totalUnconfirmedBounty = totalUnconfirmedBounty;
    state.law.totalActiveFines = totalActiveFines;
    state.law.shipId = (effShipId !== null && effShipId !== undefined) ? Number(effShipId) : null;
    state.law.notorietyCrimeValue = usePersisted
      ? Number(persisted.notorietyCrimeValue || 0)
      : Number(sessionLedger.notorietyCrimeValue || 0);
    state.law.sessionMurders = Number(sessionLedger.murders || 0);
    state.law.persistedMurders = persisted ? Number(persisted.murders || 0) : 0;
    if (!state.law.lastCrime && persisted && persisted.lastCrime && (totalActiveBounty + totalUnconfirmedBounty + totalActiveFines) > 0) {
      state.law.lastCrime = persisted.lastCrime;
    }
    if (sessionLedger.hot || totalActiveBounty > 0 || (fsShip && fsShip.hot)) state.law.shipHot = true;
    state.law.jurisdictions = enrichedList;
    if (fsShip && fsShip.notoriety > state.law.shipNotoriety) state.law.shipNotoriety = fsShip.notoriety;
  }

  state.mining.refinedList = Array.from(refinedMap.values())
    .sort((a, b) => (b.count * (b.refPrice || 1)) - (a.count * (a.refPrice || 1)) || b.count - a.count);
  // Reconcile any BUILD deliveries in current session that lacked depot payment or prior-session buy cost
  if (state.trade.recentRuns.length > 0 && (prevBuyPrices.size > 0 || prevDepotPayments.size > 0)) {
    state.trade.recentRuns.forEach(run => {
      if (run.type !== 'BUILD') return;
      let changed = false;
      const oldRev = Number(run.total || 0);
      const oldProf = Number(run.profit || 0);
      const oldCost = Number(run.costBasis || 0);

      if (run.unitPrice === 0 && run.marketId && prevDepotPayments.has(String(run.marketId))) {
        const pDep = prevDepotPayments.get(String(run.marketId));
        const pRes = pDep && pDep.resources ? pDep.resources.get(run.key) : null;
        if (pRes && pRes.payment > 0) {
          run.unitPrice = pRes.payment;
          run.total = Math.round(pRes.payment * run.count);
          changed = true;
        }
      }
      if (!run.hasCostBasis && prevBuyPrices.has(run.key)) {
        const pBuy = prevBuyPrices.get(run.key);
        run.costBasis = Math.round(pBuy * run.count);
        run.hasCostBasis = true;
        run.isMinedSale = false;
        changed = true;
      }
      if (changed && run.unitPrice > 0) {
        run.profit = run.total - run.costBasis;
        run.profitPerTonne = Math.round(run.profit / Math.max(1, run.count));
        run.marginPct = (run.hasCostBasis && run.costBasis > 0) ? Number(((run.profit / run.costBasis) * 100).toFixed(2)) : null;
        state.trade.sessionRevenue += (run.total - oldRev);
        state.trade.sessionProfit += (run.profit - oldProf);
        state.trade.sessionBuildProfit += (run.profit - oldProf);
        if (run.hasCostBasis && run.costBasis > oldCost) state.trade.sessionCostBasisSold += (run.costBasis - oldCost);
      }
    });
  }

  // Expose active docked construction depot if present
  if (state.isDocked && state.currentMarketId) {
    const dep = colonisationDepots.get(state.currentMarketId) || prevDepotPayments.get(state.currentMarketId) || null;
    if (dep) {
      state.trade.activeDepot = {
        marketId: dep.marketId,
        timestamp: dep.timestamp,
        stationName: state.currentStation || dep.stationName || 'Construction Site',
        systemName: state.currentSystem || dep.systemName || '',
        progress: dep.progress,
        complete: !!dep.complete,
        failed: !!dep.failed,
        resources: Array.from(dep.resources.values())
      };
    }
  }

  // Sync discovered session & backfill construction depots into persistent trade_cache.json
  let depotCacheDirty = false;
  prevDepotPayments.forEach(dep => { if (upsertDepotInTradeCache(dep)) depotCacheDirty = true; });
  colonisationDepots.forEach(dep => { if (upsertDepotInTradeCache(dep)) depotCacheDirty = true; });
  if (depotCacheDirty) saveTradeCacheToDisk();

  state.trade.prevBuyPrices = Object.fromEntries(prevBuyPrices);
  state.trade.activeHoldings = Array.from(tradeHoldings.values())
    .filter(h => h.count > 0)
    .map(h => ({
      key: h.key,
      name: h.name,
      count: h.count,
      totalCost: Math.round(h.totalCost),
      avgBuyPrice: Math.round(h.totalCost / Math.max(1, h.count)),
      buyMarketId: h.buyMarketId || '',
      buyStation: h.buyStation || '',
      mixedOrigins: !!h.mixedOrigins
    }));
  state.trade.cargoCostBasisTotal = state.trade.activeHoldings.reduce((s, h) => s + h.totalCost, 0);

  // Enrich Passenger Manifest by linking Passengers event with active mission details
  const paxByMissionId = new Map();
  if (Array.isArray(state.passengers)) {
    state.passengers.forEach(p => {
      if (!p) return;
      const mid = p.MissionID !== undefined ? String(p.MissionID) : `pax_${paxByMissionId.size}`;
      const m = missionMap.get(mid);
      const pType = cleanPassengerTypeLabel(p.Type || (m && m.passengerType) || 'Passenger');
      const mName = (m && m.name) || `${pType} Transport`;
      paxByMissionId.set(mid, {
        missionId: mid,
        missionName: mName,
        type: pType,
        count: Number(p.Count || (m && m.passengerCount) || 1),
        vip: !!(p.VIP || (m && m.passengerVIPs)),
        wanted: !!(p.Wanted || (m && m.passengerWanted)),
        secretive: isSecretivePassengerType(pType, mName, m ? m.rawName : ''),
        faction: (m && m.faction) || '',
        destinationSystem: (m && m.destinationSystem) || '',
        destinationStation: (m && m.destinationStation) || '',
        reward: Number((m && m.reward) || 0),
        expiryMs: Number((m && m.expiryMs) || 0),
        redirected: !!(m && m.redirected)
      });
    });
  }
  missionMap.forEach((m, mid) => {
    if (!m.passenger || paxByMissionId.has(mid)) return;
    const pType = m.passengerType || 'Passenger';
    paxByMissionId.set(mid, {
      missionId: mid,
      missionName: m.name || `${pType} Transport`,
      type: pType,
      count: Number(m.passengerCount || 1),
      vip: !!m.passengerVIPs,
      wanted: !!m.passengerWanted,
      secretive: !!m.passengerSecretive || isSecretivePassengerType(pType, m.name, m.rawName),
      faction: m.faction || '',
      destinationSystem: m.destinationSystem || '',
      destinationStation: m.destinationStation || '',
      reward: Number(m.reward || 0),
      expiryMs: Number(m.expiryMs || 0),
      redirected: !!m.redirected
    });
  });

  state.passengerManifest = Array.from(paxByMissionId.values())
    .sort((a, b) => (b.wanted ? 1 : 0) - (a.wanted ? 1 : 0) || (b.vip ? 1 : 0) - (a.vip ? 1 : 0) || b.reward - a.reward);
  state.law.wantedPassenger = state.passengerManifest.some(p => !!p.wanted);

  state.activeMissions = Array.from(missionMap.values())
    .sort((a, b) => (b.redirected ? 1 : 0) - (a.redirected ? 1 : 0) || (a.expiryMs || Number.MAX_SAFE_INTEGER) - (b.expiryMs || Number.MAX_SAFE_INTEGER));
  state.activeMissionCount = state.activeMissions.length;
  state.massacreStacks = buildMassacreStacks(state.activeMissions);
  state.recentComms = state.recentComms.slice(-40).reverse();

  journalCache = {
    fileName: latest.name,
    mtimeMs: latest.mtimeMs,
    size: latest.size,
    journalState: state,
    liveSignalsMap
  };

  return {
    journal: state,
    explorer: buildLiveExplorerPayload(state.currentSystem, liveSignalsMap)
  };
}

function buildTelemetryPayload() {
  const parsed = parseJournalState();
  const status = safeReadJson(path.join(getJournalDir(), 'Status.json'));
  const cargo = safeReadJson(path.join(getJournalDir(), 'Cargo.json'));
  const market = safeReadJson(path.join(getJournalDir(), 'Market.json'));

  // BUG-055: Sanitize stale Status.json LegalState across jumps & verify rival ControllingPower
  const rawLegalState = (status && status.LegalState) || 'Clean';
  const statusTsMs = status && status.timestamp ? (Date.parse(status.timestamp) || 0) : 0;
  const sysTsMs = parsed.journal && parsed.journal.lastSystemTs ? (Date.parse(parsed.journal.lastSystemTs) || 0) : 0;
  const statusIsPreJump = !!(sysTsMs > 0 && statusTsMs > 0 && statusTsMs < sysTsMs);
  const curCtrlPower = String(parsed.journal?.controllingPower || '').trim();
  const curOwnPower = String(parsed.journal?.ppPower || '').trim();
  const hasRivalPower = !!(curCtrlPower && (!curOwnPower || curCtrlPower.toLowerCase() !== curOwnPower.toLowerCase()));
  const hasCtrlFaction = !!(parsed.journal?.faction && parsed.journal.faction !== '---');
  const facHostile = String(parsed.journal?.controllingFactionStanding || '') === 'Hostile';
  const staleHostile = rawLegalState === 'Hostile' && (statusIsPreJump || (!hasRivalPower && (!hasCtrlFaction || !facHostile)));
  const staleAllied = rawLegalState === 'Allied' && (statusIsPreJump || !hasCtrlFaction);
  const legalState = (staleHostile || staleAllied) ? 'Clean' : rawLegalState;
  const effectiveStatus = (status && (staleHostile || staleAllied)) ? { ...status, LegalState: legalState } : status;
  const cargoInv = (cargo && Array.isArray(cargo.Inventory)) ? cargo.Inventory : [];
  const hasStolenCargo = cargoInv.some(it => Number(it.Stolen || 0) > 0);
  const jLaw = (parsed.journal && parsed.journal.law) || {};
  const crimeStats = (parsed.journal && parsed.journal.statistics && parsed.journal.statistics.Crime) || {};

  // Auto-clear stale ship target when Docked (1), Landed (2), InSRV (67108864), FsdJump (1073741824), or OnFoot (Flags2 bit 1)
  const flags = Number(status?.Flags || 0);
  const flags2 = Number(status?.Flags2 || 0);
  const cannotHoldShipTarget = ((flags & (1 | 2 | 67108864 | 1073741824)) !== 0) || ((flags2 & 1) !== 0);

  // Compute live mined cargo valuation & trade hold sync directly from Cargo.json
  let miningLive = parsed.journal?.mining ? { ...parsed.journal.mining } : null;
  let tradeLive = parsed.journal?.trade ? { ...parsed.journal.trade } : null;
  const cargoTotalUsed = cargo && cargo.Count !== undefined
    ? Number(cargo.Count)
    : cargoInv.reduce((sum, it) => sum + Math.max(0, Number(it.Count || 0)), 0);
  const cargoCapacity = Number(parsed.journal?.latestLoadout?.CargoCapacity || 0);
  let limpetCount = 0;
  let missionCargoTonnes = 0;
  cargoInv.forEach(it => {
    const cnt = Math.max(0, Number(it.Count || 0));
    if (cnt <= 0) return;
    const k = normCommodityKey(it.Name || '');
    const locLow = String(it.Name_Localised || '').toLowerCase();
    if (k === 'drones' || locLow.includes('limpet')) limpetCount += cnt;
    if (it.MissionID !== undefined && it.MissionID !== null) missionCargoTonnes += cnt;
  });
  const refineryInfo = extractRefineryFromLoadout(parsed.journal?.latestLoadout);

  if (miningLive) {
    const cargoMinedItems = [];
    let estCargoVal = 0;
    let cargoMinedTonnes = 0;
    cargoInv.forEach(it => {
      const raw = String(it.Name || '');
      const loc = String(it.Name_Localised || '');
      const cnt = Number(it.Count || 0);
      if (cnt <= 0) return;
      const k = normCommodityKey(raw);
      if (k === 'drones' || loc.toLowerCase().includes('limpet')) return;
      const refP = getMiningRefPrice(raw, loc);
      if (refP > 0) {
        const name = cleanCommodityDisplayName(raw, loc);
        const val = cnt * refP;
        estCargoVal += val;
        cargoMinedTonnes += cnt;
        cargoMinedItems.push({ key: k, name, count: cnt, refPrice: refP, estValue: val, isHighValue: isHighValueMiningMineral(raw, name) });
      }
    });
    cargoMinedItems.sort((a, b) => b.estValue - a.estValue);
    miningLive.estCargoValue = estCargoVal;
    miningLive.cargoMinedTonnes = cargoMinedTonnes;
    miningLive.cargoMinedItems = cargoMinedItems;
    miningLive.limpetCount = limpetCount;
    miningLive.hasLimpetController = !!parsed.journal?.hasLimpetController;
    miningLive.cargoUsed = cargoTotalUsed;
    miningLive.cargoCapacity = cargoCapacity;
    miningLive.refinery = refineryInfo;
  }
  if (tradeLive) {
    tradeLive.cargoUsed = cargoTotalUsed;
    tradeLive.cargoCapacity = cargoCapacity;
    tradeLive.limpetCount = limpetCount;
    tradeLive.missionCargoTonnes = missionCargoTonnes;

    const holdingByKey = new Map();
    if (Array.isArray(tradeLive.activeHoldings)) {
      tradeLive.activeHoldings.forEach(h => {
        if (h && h.key) holdingByKey.set(h.key, h);
      });
    }
    const prevBuyMap = (tradeLive.prevBuyPrices && typeof tradeLive.prevBuyPrices === 'object') ? tradeLive.prevBuyPrices : {};

    // Sync activeHoldings with live Cargo.json (including prior-session bought cargo via prevBuyPrices)
    if (cargo) {
      const syncedHoldings = [];
      const seenKeys = new Set();
      cargoInv.forEach(it => {
        const cnt = Math.max(0, Number(it.Count || 0));
        if (cnt <= 0) return;
        const k = normCommodityKey(it.Name || '');
        const locLow = String(it.Name_Localised || '').toLowerCase();
        if (!k || k === 'drones' || locLow.includes('limpet')) return;
        if (seenKeys.has(k)) return;
        const totalLiveCnt = cargoInv.reduce((s, x) => normCommodityKey(x.Name || '') === k ? s + Math.max(0, Number(x.Count || 0)) : s, 0);
        seenKeys.add(k);

        const h = holdingByKey.get(k);
        if (h && h.avgBuyPrice > 0) {
          syncedHoldings.push({
            ...h,
            count: totalLiveCnt,
            totalCost: Math.round(h.avgBuyPrice * totalLiveCnt)
          });
        } else if (Number(prevBuyMap[k] || 0) > 0 && it.MissionID === undefined) {
          const bp = Number(prevBuyMap[k]);
          syncedHoldings.push({
            key: k,
            name: cleanCommodityDisplayName(it.Name, it.Name_Localised),
            count: totalLiveCnt,
            avgBuyPrice: bp,
            totalCost: Math.round(bp * totalLiveCnt)
          });
        }
      });
      tradeLive.activeHoldings = syncedHoldings;
      tradeLive.cargoCostBasisTotal = syncedHoldings.reduce((s, h) => s + h.totalCost, 0);
    }

    // Re-index synced holdings for docked market / construction depot valuation
    const effHoldingByKey = new Map();
    (tradeLive.activeHoldings || []).forEach(h => effHoldingByKey.set(h.key, h));

    const isDockedNow = ((flags & 1) !== 0) || !!parsed.journal?.isDocked;
    const curMarketId = parsed.journal?.currentMarketId ? String(parsed.journal.currentMarketId) : '';
    const curStationName = String(parsed.journal?.currentStation || '');
    const activeDepot = (isDockedNow && tradeLive.activeDepot && (!curMarketId || String(tradeLive.activeDepot.marketId) === curMarketId))
      ? tradeLive.activeDepot
      : null;

    const marketMatchesDocked = !!(
      isDockedNow &&
      market &&
      Array.isArray(market.Items) &&
      (
        (curMarketId && market.MarketID !== undefined && String(market.MarketID) === curMarketId) ||
        (!curMarketId && curStationName && String(market.StationName || '').toLowerCase() === curStationName.toLowerCase())
      )
    );

    const depotResByKey = new Map();
    if (activeDepot && Array.isArray(activeDepot.resources)) {
      activeDepot.resources.forEach(r => depotResByKey.set(r.key, r));
    }
    const marketItemByKey = new Map();
    if (marketMatchesDocked) {
      market.Items.forEach(mi => {
        if (!mi || !mi.Name) return;
        const k = normCommodityKey(mi.Name);
        if (k) marketItemByKey.set(k, mi);
      });
    }

    const marketSource = activeDepot ? 'depot' : (marketMatchesDocked ? 'market' : 'none');
    const cargoRows = [];
    let sellableItemsCount = 0;
    let profitableItemsCount = 0;
    let lossItemsCount = 0;
    let totalRevenue = 0;
    let totalCostBasis = 0;
    let totalNetProfit = 0;
    let buildMatchTonnes = 0;
    let knownCostItems = 0;
    let unknownCostItems = 0;

    cargoInv.forEach(it => {
      const cnt = Math.max(0, Number(it.Count || 0));
      if (cnt <= 0) return;
      const raw = String(it.Name || '');
      const loc = String(it.Name_Localised || '');
      const key = normCommodityKey(raw);
      const name = cleanCommodityDisplayName(raw, loc);
      const stolen = Number(it.Stolen || 0) > 0;
      const isMission = it.MissionID !== undefined && it.MissionID !== null;
      const isLimpet = key === 'drones' || loc.toLowerCase().includes('limpet');

      const h = effHoldingByKey.get(key);
      const avgBuyPrice = (!isLimpet && !isMission && h && h.avgBuyPrice > 0) ? Number(h.avgBuyPrice) : 0;
      const boughtHere = !!(
        isDockedNow &&
        marketSource === 'market' &&
        h &&
        !h.mixedOrigins &&
        (
          (curMarketId && h.buyMarketId && String(h.buyMarketId) === curMarketId) ||
          (!curMarketId && curStationName && h.buyStation && h.buyStation.toLowerCase() === curStationName.toLowerCase())
        )
      );
      const hasCostBasis = avgBuyPrice > 0;
      const isMined = !hasCostBasis && !isLimpet && !isMission && getMiningRefPrice(raw, loc) > 0;
      const costTotal = hasCostBasis ? Math.round(avgBuyPrice * cnt) : 0;

      let sellPrice = 0;
      let neededForBuild = 0;
      let deliverableTonnes = cnt;
      let revenueTotal = 0;
      let netProfit = null;
      let profitPct = null;
      let priceSource = 'none';
      let rowStatus = isLimpet ? 'limpet' : (isMission ? 'mission' : (stolen ? 'stolen' : 'cargo'));

      if (!isLimpet && !isMission && !stolen) {
        if (marketSource === 'depot') {
          const dr = depotResByKey.get(key);
          if (dr && dr.remaining > 0 && dr.payment > 0) {
            priceSource = 'depot';
            sellPrice = Number(dr.payment);
            neededForBuild = Number(dr.remaining);
            deliverableTonnes = Math.min(cnt, dr.remaining);
            revenueTotal = Math.round(sellPrice * deliverableTonnes);
            buildMatchTonnes += deliverableTonnes;
            sellableItemsCount++;

            if (hasCostBasis) {
              const delivCost = Math.round(avgBuyPrice * deliverableTonnes);
              netProfit = revenueTotal - delivCost;
              profitPct = Number((((sellPrice - avgBuyPrice) / avgBuyPrice) * 100).toFixed(2));
              totalRevenue += revenueTotal;
              totalCostBasis += delivCost;
              totalNetProfit += netProfit;
              knownCostItems++;
              if (netProfit > 0) { profitableItemsCount++; rowStatus = 'profit'; }
              else if (netProfit < 0) { lossItemsCount++; rowStatus = 'loss'; }
              else rowStatus = 'even';
            } else if (isMined) {
              netProfit = revenueTotal;
              totalRevenue += revenueTotal;
              totalNetProfit += revenueTotal;
              knownCostItems++;
              profitableItemsCount++;
              rowStatus = 'profit';
            } else {
              totalRevenue += revenueTotal;
              unknownCostItems++;
              rowStatus = 'build_needed';
            }
          }
        } else if (marketSource === 'market') {
          if (boughtHere) {
            rowStatus = 'bought_here';
          } else {
          const mi = marketItemByKey.get(key);
          if (mi && Number(mi.SellPrice || 0) > 0) {
            priceSource = 'market';
            sellPrice = Number(mi.SellPrice);
            revenueTotal = Math.round(sellPrice * cnt);
            sellableItemsCount++;

            if (hasCostBasis) {
              netProfit = revenueTotal - costTotal;
              profitPct = Number((((sellPrice - avgBuyPrice) / avgBuyPrice) * 100).toFixed(2));
              totalRevenue += revenueTotal;
              totalCostBasis += costTotal;
              totalNetProfit += netProfit;
              knownCostItems++;
              if (netProfit > 0) { profitableItemsCount++; rowStatus = 'profit'; }
              else if (netProfit < 0) { lossItemsCount++; rowStatus = 'loss'; }
              else rowStatus = 'even';
            } else if (isMined) {
              netProfit = revenueTotal;
              totalRevenue += revenueTotal;
              totalNetProfit += revenueTotal;
              knownCostItems++;
              profitableItemsCount++;
              rowStatus = 'mined';
            } else {
              totalRevenue += revenueTotal;
              unknownCostItems++;
              rowStatus = 'sellable';
            }
          } else {
            rowStatus = 'no_demand';
          }
          }
        }
      }

      cargoRows.push({
        key,
        name,
        count: cnt,
        stolen,
        isMission,
        isLimpet,
        isMined,
        avgBuyPrice,
        hasCostBasis,
        costTotal,
        sellPrice,
        neededForBuild,
        deliverableTonnes,
        revenueTotal,
        netProfit,
        profitPct,
        priceSource,
        rowStatus,
        boughtHere
      });
    });

    const totalProfitPct = totalCostBasis > 0 ? Number(((totalNetProfit / totalCostBasis) * 100).toFixed(2)) : null;
    tradeLive.cargoRows = cargoRows;
    tradeLive.dockedMarket = {
      isDocked: isDockedNow,
      source: marketSource,
      needsMarketOpen: isDockedNow && marketSource === 'none',
      stationName: curStationName || (marketMatchesDocked ? String(market.StationName || '') : (activeDepot ? activeDepot.stationName : '')),
      marketId: curMarketId || (marketMatchesDocked && market.MarketID ? String(market.MarketID) : (activeDepot ? activeDepot.marketId : '')),
      timestamp: activeDepot ? activeDepot.timestamp : (marketMatchesDocked ? (market.timestamp || '') : ''),
      depotProgress: activeDepot ? Number(activeDepot.progress || 0) : null,
      sellableItemsCount,
      profitableItemsCount,
      lossItemsCount,
      totalRevenue,
      totalCostBasis,
      totalNetProfit,
      totalProfitPct,
      buildMatchTonnes,
      hasKnownCostForAll: knownCostItems > 0 && unknownCostItems === 0
    };

    // CC-45B: Update persistent Market cache & build compact routeCache + Construction Supply Matches
    if (marketMatchesDocked) {
      const mChanged = upsertMarketInTradeCache(market, parsed.journal?.currentSystem || '', curStationName);
      if (mChanged) saveTradeCacheToDisk();
    }
    const tc = getTradeCache();
    const cachedMarketsCompact = Object.values(tc.markets)
      .sort((a, b) => Number(b.updatedMs || 0) - Number(a.updatedMs || 0))
      .slice(0, 12)
      .map(m => ({
        marketId: m.marketId,
        stationName: m.stationName,
        starSystem: m.starSystem,
        updatedAt: m.updatedAt,
        updatedMs: m.updatedMs,
        items: Object.entries(m.items || {}).map(([k, it]) => [k, it.name, it.buyPrice, it.sellPrice, it.stock, it.demand])
      }));
    const cachedDepotsCompact = Object.values(tc.depots)
      .sort((a, b) => (a.complete ? 1 : 0) - (b.complete ? 1 : 0) || Number(b.updatedMs || 0) - Number(a.updatedMs || 0))
      .slice(0, 10)
      .map(d => ({
        marketId: d.marketId,
        stationName: d.stationName,
        starSystem: d.starSystem,
        updatedAt: d.updatedAt,
        updatedMs: d.updatedMs,
        progress: Number(d.progress || 0),
        complete: !!d.complete,
        failed: !!d.failed,
        resources: Object.entries(d.resources || {}).map(([k, r]) => [k, r.name, r.required, r.provided, r.remaining, r.payment])
      }));

    // Live Market-Highlight for Active Construction Depots when docked at a normal station
    const buildSupplyMatches = [];
    if (marketSource === 'market') {
      const effCap = cargoCapacity > 0 ? cargoCapacity : 100;
      Object.values(tc.depots).forEach(dep => {
        if (!dep || dep.complete || dep.failed) return;
        const matches = [];
        Object.entries(dep.resources || {}).forEach(([k, res]) => {
          if (!res || Number(res.remaining || 0) <= 0 || Number(res.payment || 0) <= 0) return;
          const mi = marketItemByKey.get(k);
          if (!mi || Number(mi.Stock || 0) <= 0 || Number(mi.BuyPrice || 0) <= 0) return;
          const buyP = Number(mi.BuyPrice);
          const payP = Number(res.payment);
          const profitPerT = payP - buyP;
          const profitPct = Number(((profitPerT / buyP) * 100).toFixed(2));
          const loadable = Math.min(effCap, Number(mi.Stock), Number(res.remaining));
          matches.push({
            key: k,
            name: res.name || cleanCommodityDisplayName(mi.Name, mi.Name_Localised),
            buyPrice: buyP,
            depotPay: payP,
            profitPerTonne: profitPerT,
            profitPct,
            stock: Number(mi.Stock),
            remaining: Number(res.remaining),
            loadable,
            fullHoldProfit: Math.round(profitPerT * loadable)
          });
        });
        if (matches.length > 0) {
          matches.sort((a, b) => b.fullHoldProfit - a.fullHoldProfit || b.profitPerTonne - a.profitPerTonne);
          buildSupplyMatches.push({
            depotMarketId: dep.marketId,
            depotStation: dep.stationName,
            depotSystem: dep.starSystem,
            depotProgress: Number(dep.progress || 0),
            totalMatchedTypes: matches.length,
            matches: matches.slice(0, 8)
          });
        }
      });
      buildSupplyMatches.sort((a, b) => b.totalMatchedTypes - a.totalMatchedTypes);
    }

    const prevOtherMarketId = (tc.recentMarketIds || []).find(id => id && id !== curMarketId) || '';
    tradeLive.routeCache = {
      current: {
        isDocked: isDockedNow,
        source: marketSource,
        marketId: curMarketId || (marketMatchesDocked && market.MarketID ? String(market.MarketID) : (activeDepot ? activeDepot.marketId : '')),
        stationName: curStationName || (marketMatchesDocked ? String(market.StationName || '') : (activeDepot ? activeDepot.stationName : '')),
        starSystem: String(parsed.journal?.currentSystem || ''),
        timestamp: activeDepot ? activeDepot.timestamp : (marketMatchesDocked ? (market.timestamp || '') : '')
      },
      prevOtherMarketId,
      markets: cachedMarketsCompact,
      depots: cachedDepotsCompact,
      buildSupplyMatches
    };
  }

  const journalPayload = parsed.journal
    ? {
        ...parsed.journal,
        ...(cannotHoldShipTarget && parsed.journal.target?.locked ? { target: { locked: false } } : {}),
        ...(miningLive ? { mining: miningLive } : {}),
        ...(tradeLive ? { trade: tradeLive } : {})
      }
    : parsed.journal;

  const shipLaw = {
    legalState,
    powerHostile: legalState === 'Hostile' && hasRivalPower,
    localAuthorityWanted: legalState === 'Wanted' || legalState === 'Warrant' || Number(jLaw.localAuthorityBounty || 0) > 0,
    localAuthorityBounty: Number(jLaw.localAuthorityBounty || 0),
    localAuthorityUnconfirmedBounty: Number(jLaw.localAuthorityUnconfirmedBounty || 0),
    localAuthorityFine: Number(jLaw.localAuthorityFine || 0),
    localAuthorityName: jLaw.localAuthorityName || '',
    localPowerWanted: Number(jLaw.localPowerBounty || 0) > 0,
    localPowerBounty: Number(jLaw.localPowerBounty || 0),
    localPowerUnconfirmedBounty: Number(jLaw.localPowerUnconfirmedBounty || 0),
    localPowerFine: Number(jLaw.localPowerFine || 0),
    localPowerName: jLaw.localPowerName || '',
    pilotsFedWanted: Number(jLaw.pilotsFedBounty || 0) > 0,
    pilotsFedBounty: Number(jLaw.pilotsFedBounty || 0),
    pilotsFedUnconfirmedBounty: Number(jLaw.pilotsFedUnconfirmedBounty || 0),
    pilotsFedFine: Number(jLaw.pilotsFedFine || 0),
    shipId: jLaw.shipId ?? null,
    shipNotoriety: Number(jLaw.shipNotoriety || 0),
    notorietyCrimeValue: Number(jLaw.notorietyCrimeValue || 0),
    sessionMurders: Number(jLaw.sessionMurders || 0),
    persistedMurders: Number(jLaw.persistedMurders || 0),
    activeBounties: Array.isArray(jLaw.activeBounties) ? jLaw.activeBounties : [],
    totalActiveBounty: Number(jLaw.totalActiveBounty || 0),
    totalUnconfirmedBounty: Number(jLaw.totalUnconfirmedBounty || 0),
    totalActiveFines: Number(jLaw.totalActiveFines || 0),
    shipHot: !!jLaw.shipHot,
    illegalCargo: legalState === 'IllegalCargo' || hasStolenCargo,
    wantedPassenger: legalState === 'PassengerWanted' || !!jLaw.wantedPassenger,
    careerPP2Bounties: Number(crimeStats.PP2_Bounties_Received || 0),
    careerPfbReceived: Number(crimeStats.pfb_received || 0)
  };

  return {
    status: effectiveStatus,
    cargo,
    navRoute: safeReadJson(path.join(getJournalDir(), 'NavRoute.json')),
    backpack: safeReadJson(path.join(getJournalDir(), 'Backpack.json')),
    shipLocker: safeReadJson(path.join(getJournalDir(), 'ShipLocker.json')),
    journal: journalPayload,
    shipLaw,
    explorer: parsed.explorer
  };
}

module.exports = {
  parseJournalState,
  buildTelemetryPayload,
  invalidateJournalCache,
  registerLiveJournalListener
};