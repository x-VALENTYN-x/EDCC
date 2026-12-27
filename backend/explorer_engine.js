// backend/explorer_engine.js
// Full-career Explorer & Exobiology Ledger Cache, Value Estimator, Notable Detector, Probable Bio Scorer & Scan Advice Engine
// Ronde P3-A (TODO-024): Stores full 6 Keplerian orbital elements + exact Scan timestamp (CACHE_VERSION = 7) for live Cosmic Event timers, preserving manual SOLD/IGNORED flags
// Update v9 (Ronde 1): Disabled automatic Pre-Charted/Inhabited Scan Advice suppression (only manual IGNORED suppresses) + exact FSS unidentified/accounted body counts.
// Update v10: Stores star Asteroid Belts separately (b.belts) + captures ReserveLevel on stars (CACHE_VERSION = 8) for 2D System Map & 3D Orrery rendering.
// Update v11: True 3D Keplerian MOID collision check + 1:1 Co-Orbital / Trojan pair recognition (eliminates Harma A 7 / A 8 false-positive collision alert).
// Update v12: Stores planetary Composition (Ice/Rock/Metal) from Scan events (CACHE_VERSION = 9) for realistic 3D procedural planet rendering.
// Update v13 (Ronde 1 Audit): Real dirty-diff detection (BUG-021), AutoScan sold-system guard (BUG-022), ring-scan pending hotspot merge without ghost bodies (BUG-025), abandoned Exobio active sample cleanup (BUG-026) & exact rotationPeriodSec (BUG-027).
// Update v14 (Ronde 4): Stores full ev.Parents hierarchy chain (CACHE_VERSION = 10) for exact multi-star dendrograms & nested 3D barycenters.
// Update v15: Tracks lastScannedBody (bodyId, bodyName, scanType, timestamp) per system for live FSS Auto-Follow in Body Info.

const fs = require('fs');
const { EXPLORER_CACHE_FILE, getSortedJournalFiles, writeJsonAtomicSync } = require('./storage');

const CACHE_VERSION = 10;
const EXPLORER_SAVE_DEBOUNCE_MS = 2500;
const EXPLORER_EVENT_REGEX = /"event"\s*:\s*"(Location|FSDJump|CarrierJump|StartJump|FSSDiscoveryScan|FSSAllBodiesFound|Scan|FSSBodySignals|SAASignalsFound|SAAScanComplete|ScanOrganic|Disembark|Touchdown|ApproachBody|SellExplorationData|MultiSellExplorationData|SellOrganicData|Died|FSSSignalDiscovered)"/;

const PRECHARTED_CORE_SYSTEMS = new Set([
 'sol', 'achenar', 'alioth', 'sirius', 'shinrarta dezhra',
 'alpha centauri', 'tau ceti', 'epsilon eridani', "barnard's star",
 'lave', 'diso', 'leesti', 'zaonce', 'reorte', 'orrere'
]);

function getStarFuelCategory(starType) {
 if (!starType) return 'nonscoop';
 const raw = String(starType).trim().toUpperCase();
 const primary = raw.split('_')[0];
 if (['O', 'B', 'A', 'F', 'G', 'K', 'M'].includes(primary)) return 'scoop';
 if (primary === 'N' || primary === 'D' || /^D[A-Z0-9]*$/.test(primary)) return 'boost';
 return 'nonscoop';
}

function getReputationStanding(repVal) {
 if (repVal === undefined || repVal === null || Number.isNaN(Number(repVal))) return '';
 const r = Number(repVal);
 if (r >= 90) return 'Allied';
 if (r >= 35) return 'Friendly';
 if (r >= 4) return 'Cordial';
 if (r <= -90) return 'Hostile';
 if (r <= -35) return 'Unfriendly';
 return 'Neutral';
}

function isSystemInhabited(sysRec) {
 if (!sysRec) return false;
 const sysLow = String(sysRec.systemName || '').trim().toLowerCase();
 if (sysLow && PRECHARTED_CORE_SYSTEMS.has(sysLow)) return true;
 if (Number(sysRec.population || 0) > 0) return true;
 const eco = String(sysRec.systemEconomy || '').trim();
 if (eco && !/^(none|---|unknown(\s+economy)?|\$economy_(none|undefined);?)$/i.test(eco)) return true;
 const sec = String(sysRec.systemSecurity || '').trim();
 if (sec && /\b(high|medium|low)\b/i.test(sec)) return true;
 return false;
}

// Only suppress Scan Advice in iconic pre-charted capitals or high-pop core systems (>= 1M pop) where 100% of bodies are already accounted for.
// Smaller inhabited systems, colonies, and any system with unidentified bodies keep full Scan Advice active.
function isSystemPreChartedCore(sysRec) {
 // Automatic suppression disabled per Commander preference; only manual IGNORED suppresses Scan Advice.
 return false;
}

// Odyssey surface disembarkation & First Footfall rules (CC-37):
// - Gravity >= 2.70G is a hard global block (NO FOOT — SRV Codex scan only, no Genetic Sampling or First Footfall).
// - Surface temp > 800K is local; night/shadow side can drop below 800K allowing on-foot disembarkation.
function isBodyDisembarkBlocked(body) {
 if (!body || body.bodyType === 'Star' || !body.landable) return false;
 return Number(body.gravityG || 0) >= 2.7;
}

function isBodyNightSideRequired(body) {
 if (!body || body.bodyType === 'Star' || !body.landable) return false;
 if (isBodyDisembarkBlocked(body)) return false;
 return Number(body.tempK || 0) > 800;
}

function canBodyHaveFirstFootfall(body, inhabitedSys = false) {
 if (!body || body.bodyType === 'Star') return false;
 if (inhabitedSys) return false;
 if (!body.landable) return false;
 if (isBodyDisembarkBlocked(body)) return false;
 return true;
}

// --- VISTA GENOMICS BASE VALUES & SAMPLE DISTANCES (METERS) ---
const EXOBIO_SPECIES_VALUES = {
 'fonticulua fluctus': 20000000,
 'stratum tectonicas': 19010800,
 'tussock stigmasis': 19010800,
 'concha biconcavis': 19010800,
 'fonticulua segmentatus': 19010800,
 'recepta deltahedronix': 16202800,
 'cactoida vermis': 16202800,
 'clypeus speculumi': 16202800,
 'stratum cucumisis': 16202800,
 'fumerola extremus': 16202800,
 'concha cercus': 16202800,
 'recepta conditivus': 14313700,
 'tussock virgam': 14313700,
 'recepta umbrux': 12934900,
 'aleoida gravis': 12934900,
 'osseus discus': 12934900,
 'clypeus margaritus': 11873200,
 'tubus cavas': 11873200,
 'frutexa flammasis': 10326000,
 'osseus pellebantus': 9739000,
 'clypeus lacrimam': 8418000,
 'bacterium informem': 8418000,
 'tubus compagibus': 7774700,
 'bacterium volu': 7774700,
 'concha aureolas': 7774700,
 'concha aureolabia': 7774700,
 'tussock triticum': 7774700,
 'frutexa acus': 7774700,
 'fumerola nitris': 7500900,
 'aleoida arcus': 7252500,
 'tussock capillum': 7025800,
 'electricae pluma': 6284600,
 'electricae radialem': 6284600,
 'fumerola aquatis': 6284600,
 'fumerola carbosis': 6284600,
 'aleoida coronamus': 6284600,
 'frutexa sponsae': 5988000,
 'tussock pennata': 5853800,
 'fonticulua upupam': 5727600,
 'tubus sororibus': 5727600,
 'bacterium nebulus': 5289900,
 'bacterium nebuleus': 5289900,
 'bacterium scopulum': 4934500,
 'bacterium omentum': 4638900,
 'concha renibus': 4572400,
 'tussock serrati': 4447100,
 'tussock serratus': 4447100,
 'osseus fractus': 4027800,
 'bacterium verrata': 3897000,
 'fungoida bullarum': 3703200,
 'cactoida cortexum': 3667600,
 'cactoida pullulanta': 3667600,
 'cactoida peulla': 3667600,
 'tussock caputus': 3472400,
 'aleoida laminiae': 3385200,
 'aleoida spica': 3385200,
 'fungoida gelata': 3330300,
 'tussock albata': 3252500,
 'tussock ventusa': 3227700,
 'osseus pumice': 3156300,
 'fonticulua lapida': 3111000,
 'stratum laminamus': 2788300,
 'fungoida stabilis': 2680300,
 'fungoida stabitis': 2680300,
 'tubus rosarium': 2637500,
 'tubus rosalis': 2637500,
 'stratum frigus': 2637500,
 'cactoida lapis': 2483600,
 'cactoida peperatis': 2483600,
 'stratum araneamus': 2448900,
 'stratum excutitus': 2448900,
 'tubus conifer': 2415500,
 'tubus concolor': 2415500,
 'osseus spiralis': 2404700,
 'concha labiata': 2352400,
 'bacterium tela': 1949000,
 'bacterium scylla': 1949000,
 'tussock ignis': 1849000,
 'frutexa flabellum': 1808900,
 'fonticulua digitos': 1804100,
 'tussock cultro': 1766600,
 'tussock divisa': 1766600,
 'tussock divisio': 1766600,
 'tussock catena': 1766600,
 'bacterium cerbrus': 1689800,
 'bacterium cerberus': 1689800,
 'fungoida setisis': 1670100,
 'bacterium alcyoneum': 1658500,
 'frutexa collum': 1639800,
 'frutexa metallicum': 1632500,
 'frutexa fera': 1632500,
 'osseus cornibus': 1483000,
 'stratum exiguus': 1362000,
 'stratum limaxus': 1362000,
 'stratum paleas': 1362000,
 'bacterium bullaris': 1152500,
 'bacterium acies': 1000000,
 'bacterium aurasus': 1000000,
 'bacterium vesicula': 1000000,
 'fonticulua campestris': 1000000,
 'tussock pennatis': 1000000,
 'tussock propagito': 1000000
};

const EXOBIO_GENUS_INFO = {
 'Stratum': { base: 2448900, dist: 500 },
 'Fonticulua': { base: 1804100, dist: 500 },
 'Clypeus': { base: 8418000, dist: 150 },
 'Cactoida': { base: 3667600, dist: 300 },
 'Osseus': { base: 4027800, dist: 800 },
 'Tubus': { base: 2637500, dist: 800 },
 'Tussock': { base: 3000000, dist: 200 },
 'Frutexa': { base: 1632500, dist: 150 },
 'Fungoida': { base: 2680300, dist: 300 },
 'Concha': { base: 4572400, dist: 150 },
 'Electricae': { base: 6284600, dist: 1000 },
 'Recepta': { base: 12934900, dist: 150 },
 'Aleoida': { base: 3385200, dist: 150 },
 'Bacterium': { base: 1000000, dist: 500 },
 'Fumerola': { base: 6284600, dist: 100 },
 'Sinuous': { base: 1514500, dist: 100 },
 'Anemone': { base: 1499900, dist: 100 },
 'Brain Tree': { base: 1593700, dist: 100 },
 'Bark Mounds': { base: 1471900, dist: 100 },
 'Amphora': { base: 3626400, dist: 100 }
};

const HIGH_GRADE_RAW_MATS = new Set(['polonium', 'yttrium', 'technetium', 'ruthenium', 'selenium', 'tellurium', 'antimony']);

function getGenusSampleDist(nameOrGenus) {
 const low = String(nameOrGenus || '').toLowerCase();
 for (const [g, info] of Object.entries(EXOBIO_GENUS_INFO)) {
 if (low.includes(g.toLowerCase())) return info.dist;
 }
 return 500;
}

function estimateExobioValue(speciesName, genusName) {
 const sp = String(speciesName || '').trim().toLowerCase();
 if (sp) {
 if (EXOBIO_SPECIES_VALUES[sp]) return EXOBIO_SPECIES_VALUES[sp];
 if (sp.includes(' ')) {
 for (const [key, val] of Object.entries(EXOBIO_SPECIES_VALUES)) {
 if (sp.includes(key) || key.includes(sp)) return val;
 }
 }
 }
 const gKey = Object.keys(EXOBIO_GENUS_INFO).find(k =>
 String(genusName || '').toLowerCase().includes(k.toLowerCase()) ||
 (sp && sp.includes(k.toLowerCase()))
 );
 return gKey ? EXOBIO_GENUS_INFO[gKey].base : 1000000;
}

// --- PROBABLE EXOBIOLOGY SCORER (PLANET TYPE, ATMO, TEMP, GRAVITY, VOLCANISM) ---
function predictBodyExobiology(body) {
 if (!body || body.bodyType === 'Star' || !body.landable || Number(body.bioSignals || 0) <= 0) {
 return [];
 }

 const pc = String(body.planetClass || '').toLowerCase();
 const atmo = String(body.atmosphereType || body.atmosphere || '').toLowerCase();
 const temp = Number(body.tempK || 0);
 const grav = Number(body.gravityG || 0);
 const volc = String(body.volcanism || '').toLowerCase();
 const hasVolc = !!volc && !/^(none|no volcanism)$/i.test(volc.trim());
 const sigCount = Math.max(1, Number(body.bioSignals || 1));

 const isHMC = pc.includes('high metal content');
 const isRocky = pc.includes('rocky body');
 const isRockyIce = pc.includes('rocky ice');
 const isIcy = pc.includes('icy') || isRockyIce;

 const gravMod = (tolerant = false) => {
 if (grav <= 0) return 0;
 if (tolerant) {
 if (grav <= 0.55) return 5;
 if (grav <= 0.85) return -4;
 return -14;
 }
 if (grav <= 0.27) return 7;
 if (grav <= 0.40) return -8;
 if (grav <= 0.60) return -22;
 return -36;
 };

 const preds = [];
 const addPred = (genus, species, baseVal, rawScore, tolerantGrav = false) => {
 const adjusted = Math.round(rawScore + gravMod(tolerantGrav));
 const existing = preds.find(p => p.genus === genus);
 if (existing) {
 if (adjusted > existing._score) {
 existing.species = species;
 existing.baseValue = baseVal;
 existing.firstValue = baseVal * 5;
 existing._score = adjusted;
 }
 return;
 }
 preds.push({
 genus,
 species,
 baseValue: baseVal,
 firstValue: baseVal * 5,
 minDistanceM: getGenusSampleDist(genus),
 _score: adjusted
 });
 };

 // Stratum
 if (isHMC && temp >= 165) {
 const strScore = (atmo.includes('oxygen') || atmo.includes('water') || atmo.includes('carbon') || atmo.includes('co2') || atmo.includes('sulphur') || atmo.includes('sulfur') || atmo.includes('ammonia'))
 ? 88 : 78;
 addPred('Stratum', 'Stratum Tectonicas', 19010800, strScore, true);
 } else if ((isRocky || isHMC) && temp >= 165 && temp <= 215) {
 addPred('Stratum', 'Stratum Paleas / Exiguus', 1362000, 62, true);
 }

 // Oxygen
 if (atmo.includes('oxygen')) {
 if (isIcy && temp >= 143 && temp <= 200) addPred('Fonticulua', 'Fonticulua Fluctus', 20000000, 82, false);
 if (isHMC) addPred('Stratum', 'Stratum Tectonicas', 19010800, temp >= 165 ? 90 : 72, true);
 else if (isRocky && temp >= 165) addPred('Stratum', 'Stratum Cucumisis / Exiguus', 16202800, 64, true);
 addPred('Bacterium', 'Bacterium Volu', 7774700, 86, true);
 }

 // Nitrogen
 if (atmo.includes('nitrogen')) {
 addPred('Bacterium', 'Bacterium Informem', 8418000, 87, true);
 if (isIcy) addPred('Fonticulua', 'Fonticulua Fluctus / Upupam', 5727600, (temp >= 140 && temp <= 200) ? 74 : 58, false);
 if (isRocky || isHMC) addPred('Concha', 'Concha Biconcavis', 19010800, 48, false);
 }

 // Water
 if (atmo.includes('water')) {
 addPred('Bacterium', 'Bacterium Cerbrus / Tela', 1949000, 84, true);
 if (isRocky || isHMC) addPred('Clypeus', 'Clypeus Speculumi / Margaritus', 11873200, temp >= 190 ? 78 : 60, false);
 if (isRocky || isHMC) addPred('Cactoida', 'Cactoida Vermis', 16202800, 72, false);
 if (isRocky || isHMC) addPred('Concha', 'Concha Biconcavis', 19010800, 56, false);
 }

 // Carbon Dioxide
 if (atmo.includes('carbon') || atmo.includes('co2')) {
 addPred('Bacterium', 'Bacterium Aurasus', 1000000, 89, true);
 if (temp >= 190 && (isRocky || isHMC)) addPred('Clypeus', 'Clypeus Lacrimam / Margaritus', 8418000, 72, false);
 if (isRocky || isHMC) {
 addPred('Tussock', 'Tussock Pennata / Caputus', 3472400, (temp >= 145 && temp <= 195) ? 79 : 66, false);
 addPred('Osseus', 'Osseus Discus / Fractus', 4027800, temp >= 180 ? 74 : 60, false);
 addPred('Aleoida', 'Aleoida Gravis / Arcus', 7252500, (temp >= 175 && temp <= 250) ? 70 : 54, false);
 addPred('Tubus', 'Tubus Compagibus / Rosalis', 2637500, grav > 0 && grav <= 0.16 ? 73 : 56, false);
 addPred('Frutexa', 'Frutexa Flammasis / Metallicum', 1632500, 62, false);
 }
 }

 // Ammonia
 if (atmo.includes('ammonia')) {
 addPred('Bacterium', 'Bacterium Alcyoneum', 1658500, 88, true);
 if (isRocky || isHMC) {
 addPred('Tussock', 'Tussock Propagito / Serratus', 4447100, 72, false);
 addPred('Aleoida', 'Aleoida Coronamus / Spica', 3385200, (temp >= 175 && temp <= 250) ? 74 : 58, false);
 addPred('Cactoida', 'Cactoida Cortexum / Lapis', 3667600, 66, false);
 addPred('Frutexa', 'Frutexa Flammasis / Metallicum', 1632500, 68, false);
 addPred('Osseus', 'Osseus Spiralis / Cornibus', 2404700, 58, false);
 }
 }

 // Methane / Argon / Neon
 if (atmo.includes('methane') || atmo.includes('argon') || atmo.includes('neon')) {
 addPred('Bacterium', 'Bacterium Acies / Vesicula', 1000000, 88, true);
 if (isIcy) {
 addPred('Fonticulua', 'Fonticulua Campestris / Digitos', 1804100, 81, false);
 if (temp > 0 && temp < 150 && (atmo.includes('argon') || atmo.includes('neon'))) {
 addPred('Electricae', 'Electricae Pluma / Radialem', 6284600, 62, false);
 }
 }
 if (isRocky || isHMC) {
 addPred('Tussock', 'Tussock Cultro / Ignis', 1849000, (temp >= 130 && temp <= 195) ? 76 : 60, false);
 addPred('Fungoida', 'Fungoida Setisis / Stabitis', 2680300, 58, false);
 }
 }

 // Sulphur Dioxide
 if (atmo.includes('sulphur') || atmo.includes('sulfur')) {
 addPred('Bacterium', 'Bacterium Cerbrus', 1689800, 86, true);
 if (isRocky || isHMC) {
 addPred('Recepta', 'Recepta Umbrux / Conditivus', 12934900, 72, false);
 addPred('Tussock', 'Tussock Stigmasis / Virgam', 14313700, 58, false);
 }
 }

 // Volcanism boosts Fumerola & Fungoida
 if (hasVolc) {
 addPred('Fumerola', 'Fumerola Carbosis / Extremus', 6284600, isIcy ? 80 : 72, true);
 if (isRocky || isHMC) {
 addPred('Fungoida', 'Fungoida Setisis / Stabitis', 2680300, 66, false);
 }
 }

 const usedFallback = preds.length === 0;
 if (usedFallback) {
 addPred('Bacterium', 'Bacterium (Unidentified)', 1000000, 82, true);
 }

 const certainByExclusion = !usedFallback && sigCount > 0 && preds.length > 0 && preds.length <= sigCount;
 const ratio = sigCount / Math.max(1, preds.length);
 const ratioBonus = ratio >= 1 ? 8 : (ratio >= 0.7 ? 4 : (ratio < 0.35 ? -8 : 0));

 preds.forEach(p => {
 if (certainByExclusion) {
 p.chancePct = 100;
 p.certainByExclusion = true;
 } else {
 const finalPct = Math.max(15, Math.min(96, Math.round(p._score + ratioBonus)));
 p.chancePct = finalPct;
 }
 delete p._score;
 });

 preds.sort((a, b) => (b.chancePct - a.chancePct) || (b.baseValue - a.baseValue));
 return preds.slice(0, Math.max(sigCount + 2, 5));
}

// --- 3D KEPLERIAN ORBIT GEOMETRY HELPERS (MOID + CO-ORBITAL / TROJAN CHECK) ---
function buildNotableOrbitBasis(b) {
 const DEG = Math.PI / 180;
 const a = Number(b.semiMajorAxisM || 0);
 const e = Math.max(0, Math.min(0.99, Number(b.eccentricity || 0)));
 const inc = Number(b.orbitalInclination || 0) * DEG;
 const omega = Number(b.periapsisDeg || 0) * DEG;
 const Omega = Number(b.ascendingNodeDeg || 0) * DEG;

 const cO = Math.cos(Omega), sO = Math.sin(Omega);
 const co = Math.cos(omega), so = Math.sin(omega);
 const ci = Math.cos(inc), si = Math.sin(inc);

 const Px = cO * co - sO * so * ci;
 const Py = sO * co + cO * so * ci;
 const Pz = so * si;

 const Qx = -cO * so - sO * co * ci;
 const Qy = -sO * so + cO * co * ci;
 const Qz = co * si;

 const pSec = Number(b.orbitalPeriodSec || (b.orbitalPeriodDays || 0) * 86400);
 const hasPhase = b.meanAnomalyDeg !== null && b.meanAnomalyDeg !== undefined &&
  Number(b.scanTimestampMs || 0) > 0 && pSec > 60;

 return {
  a,
  e,
  bSemi: a * Math.sqrt(Math.max(0, 1 - e * e)),
  Px, Py, Pz,
  Qx, Qy, Qz,
  hx: sO * si,
  hy: -cO * si,
  hz: ci,
  pSec,
  hasPhase,
  M0: hasPhase ? Number(b.meanAnomalyDeg) * DEG : 0,
  t0Sec: hasPhase ? Number(b.scanTimestampMs) / 1000 : 0,
  n: pSec > 60 ? (2 * Math.PI) / pSec : 0
 };
}

function evalNotableOrbitE(ob, E) {
 const xOrb = ob.a * (Math.cos(E) - ob.e);
 const yOrb = ob.bSemi * Math.sin(E);
 return [
  ob.Px * xOrb + ob.Qx * yOrb,
  ob.Py * xOrb + ob.Qy * yOrb,
  ob.Pz * xOrb + ob.Qz * yOrb
 ];
}

function solveEccAnomNotable(M, e) {
 const TWO_PI = 2 * Math.PI;
 let m = M % TWO_PI;
 if (m < 0) m += TWO_PI;
 let E = e < 0.8 ? m : Math.PI;
 for (let k = 0; k < 7; k++) {
  const f = E - e * Math.sin(E) - m;
  const fp = 1 - e * Math.cos(E);
  if (Math.abs(fp) < 1e-10) break;
  const dE = f / fp;
  E -= dE;
  if (Math.abs(dE) < 1e-9) break;
 }
 return E;
}

function evalNotableOrbitAtSec(ob, tSec) {
 const M = ob.M0 + ob.n * (tSec - ob.t0Sec);
 const E = solveEccAnomNotable(M, ob.e);
 return evalNotableOrbitE(ob, E);
}

function dist3DSq(p1, p2) {
 const dx = p1[0] - p2[0];
 const dy = p1[1] - p2[1];
 const dz = p1[2] - p2[2];
 return dx * dx + dy * dy + dz * dz;
}

// True 3D Minimum Orbit Intersection Distance (MOID) between two Keplerian ellipses
function computeOrbitMoid3D(obA, obB) {
 const N = 72;
 const TWO_PI = 2 * Math.PI;
 const ptsA = new Array(N);
 const ptsB = new Array(N);
 for (let k = 0; k < N; k++) {
  const E = (k / N) * TWO_PI;
  ptsA[k] = evalNotableOrbitE(obA, E);
  ptsB[k] = evalNotableOrbitE(obB, E);
 }

 let bestSq = Infinity;
 let bestEa = 0;
 let bestEb = 0;
 for (let i = 0; i < N; i++) {
  const pa = ptsA[i];
  for (let j = 0; j < N; j++) {
   const dSq = dist3DSq(pa, ptsB[j]);
   if (dSq < bestSq) {
    bestSq = dSq;
    bestEa = (i / N) * TWO_PI;
    bestEb = (j / N) * TWO_PI;
   }
  }
 }

 // Six-stage progressive refinement around the coarse minimum (< 200 km accuracy even at 1 AU)
 let span = TWO_PI / N;
 for (let pass = 0; pass < 6; pass++) {
  const steps = 10;
  const step = (span * 2) / steps;
  const cA = bestEa;
  const cB = bestEb;
  for (let ia = 0; ia <= steps; ia++) {
   const ea = cA - span + ia * step;
   const pa = evalNotableOrbitE(obA, ea);
   for (let ib = 0; ib <= steps; ib++) {
    const eb = cB - span + ib * step;
    const dSq = dist3DSq(pa, evalNotableOrbitE(obB, eb));
    if (dSq < bestSq) {
     bestSq = dSq;
     bestEa = ea;
     bestEb = eb;
    }
   }
  }
  span = step;
 }

 return Math.sqrt(bestSq);
}

// Minimum 3D physical separation over 1 full shared orbital period for a 1:1 co-orbital pair
function computeCoOrbitalMinDist3D(obA, obB) {
 const N = 96;
 const P = (obA.pSec + obB.pSec) * 0.5;
 const t0 = Math.max(obA.t0Sec, obB.t0Sec);
 let bestSq = Infinity;
 for (let k = 0; k < N; k++) {
  const t = t0 + (k / N) * P;
  const dSq = dist3DSq(evalNotableOrbitAtSec(obA, t), evalNotableOrbitAtSec(obB, t));
  if (dSq < bestSq) bestSq = dSq;
 }
 return Math.sqrt(bestSq);
}

// --- NOTABLE / SPECIAL EVENTS DETECTOR (TRUE 3D MOID + CO-ORBITAL / TROJAN AWARE) ---
function detectNotableBodies(bodiesList) {
 if (!Array.isArray(bodiesList) || bodiesList.length === 0) return;

 const byId = new Map();
 const byParent = new Map();

 bodiesList.forEach(b => {
  b.notable = [];
  byId.set(b.bodyId, b);
  const parentKey = b.parentKey || 'root';
  if (parentKey !== 'root' && b.parentId !== null && b.parentId !== undefined) {
   if (!byParent.has(parentKey)) byParent.set(parentKey, []);
   byParent.get(parentKey).push(b);
  }
 });

 bodiesList.forEach(b => {
  const isStar = b.bodyType === 'Star';
  const pc = String(b.planetClass || '').toLowerCase();
  const hasRings = Array.isArray(b.rings) && b.rings.length > 0;

  if (!isStar && b.landable && b.gravityG >= 2.5) {
   b.notable.push({ type: 'HIGH_G', label: `EXTREME HIGH-G (${b.gravityG.toFixed(2)}G)`, severity: 'danger' });
  }
  if (!isStar && hasRings && pc.includes('earthlike')) {
   b.notable.push({ type: 'RINGED_ELW', label: 'RINGED EARTH-LIKE WORLD', severity: 'ok' });
  } else if (!isStar && hasRings && pc.includes('water world')) {
   b.notable.push({ type: 'RINGED_WW', label: 'RINGED WATER WORLD', severity: 'info' });
  } else if (!isStar && hasRings && b.landable) {
   b.notable.push({ type: 'RINGED_LANDABLE', label: 'RINGED LANDABLE', severity: 'info' });
  }
  if (!isStar && b.orbitalPeriodDays !== null && b.orbitalPeriodDays > 0 && b.orbitalPeriodDays < 0.35) {
   b.notable.push({ type: 'FAST_ORBIT', label: `ULTRA-FAST ORBIT (${(b.orbitalPeriodDays * 24).toFixed(1)}h)`, severity: 'warn' });
  }

  if (!isStar && b.parentId !== null && b.parentId !== undefined && b.semiMajorAxisM > 0) {
   const parent = byId.get(b.parentId);
   if (parent && Array.isArray(parent.rings) && parent.rings.length > 0) {
    for (const r of parent.rings) {
     if (r.innerRad > 0 && r.outerRad > 0) {
      const peri = b.semiMajorAxisM * (1 - (b.eccentricity || 0));
      const apo = b.semiMajorAxisM * (1 + (b.eccentricity || 0));
      if (peri <= r.outerRad * 1.08 && apo >= r.innerRad * 0.92) {
       b.notable.push({ type: 'SHEPHERD_MOON', label: 'RING-GRAZING / SHEPHERD MOON', severity: 'warn' });
       break;
      }
     }
    }
   }
  }
 });

 for (const [parentKey, siblings] of byParent.entries()) {
  if (siblings.length < 2) continue;
  const planets = siblings.filter(x =>
   x.bodyType !== 'Star' &&
   x.semiMajorAxisM > 0 &&
   x.radiusKm > 0 &&
   x.orbitalPeriodDays > 0 &&
   x.eccentricity !== null &&
   x.orbitalInclination !== null
  );
  const isNullBarycenter = String(parentKey).startsWith('Null_');

  for (let i = 0; i < planets.length; i++) {
   for (let j = i + 1; j < planets.length; j++) {
    const a = planets[i];
    const b = planets[j];
    const periA = a.semiMajorAxisM * (1 - (a.eccentricity || 0));
    const apoA = a.semiMajorAxisM * (1 + (a.eccentricity || 0));
    const periB = b.semiMajorAxisM * (1 - (b.eccentricity || 0));
    const apoB = b.semiMajorAxisM * (1 + (b.eccentricity || 0));

    const sumRadiiM = ((a.radiusKm || 0) + (b.radiusKm || 0)) * 1000;
    if (sumRadiiM <= 0) continue;

    const pA = Number(a.orbitalPeriodSec || (a.orbitalPeriodDays || 0) * 86400);
    const pB = Number(b.orbitalPeriodSec || (b.orbitalPeriodDays || 0) * 86400);
    const periodDiffRatio = (pA > 0 && pB > 0) ? (Math.abs(pA - pB) / Math.max(pA, pB)) : 1;
    const samePeriod = periodDiffRatio < 0.02;

    if (isNullBarycenter && samePeriod) {
     const minCenterDist = periA + periB;
     if (minCenterDist <= sumRadiiM * 1.05) {
      a.notable.push({ type: 'COLLISION', label: `BINARY COLLISION (${b.shortName || b.name})`, severity: 'danger' });
      b.notable.push({ type: 'COLLISION', label: `BINARY COLLISION (${a.shortName || a.name})`, severity: 'danger' });
     } else if (minCenterDist <= sumRadiiM * 1.25) {
      a.notable.push({ type: 'COLLISION', label: `BINARY CLOSE-PASS (${b.shortName || b.name})`, severity: 'warn' });
      b.notable.push({ type: 'COLLISION', label: `BINARY CLOSE-PASS (${a.shortName || a.name})`, severity: 'warn' });
     }
     continue;
    }

    if (isNullBarycenter) continue;

    // Fast 1D bounding-shell rejection before any 3D math
    const gapM = Math.max(periB - apoA, periA - apoB);
    if (gapM > sumRadiiM * 1.25) continue;

    const has3DGeom = (
     a.periapsisDeg !== null && a.periapsisDeg !== undefined &&
     a.ascendingNodeDeg !== null && a.ascendingNodeDeg !== undefined &&
     b.periapsisDeg !== null && b.periapsisDeg !== undefined &&
     b.ascendingNodeDeg !== null && b.ascendingNodeDeg !== undefined
    );

    const smaDiffRatio = Math.abs(a.semiMajorAxisM - b.semiMajorAxisM) / Math.max(a.semiMajorAxisM, b.semiMajorAxisM);
    const isCoOrbitalResonance = periodDiffRatio < 0.005 && smaDiffRatio < 0.015;

    if (has3DGeom) {
     const obA = buildNotableOrbitBasis(a);
     const obB = buildNotableOrbitBasis(b);

     // 1:1 Co-orbital / Trojan resonance around same parent (e.g. Harma A 7 & A 8)
     if (isCoOrbitalResonance) {
      if (obA.hasPhase && obB.hasPhase) {
       const minSepM = computeCoOrbitalMinDist3D(obA, obB);
       if (minSepM <= sumRadiiM * 1.05) {
        a.notable.push({ type: 'COLLISION', label: `CO-ORBITAL COLLISION (${b.shortName || b.name})`, severity: 'danger' });
        b.notable.push({ type: 'COLLISION', label: `CO-ORBITAL COLLISION (${a.shortName || a.name})`, severity: 'danger' });
        continue;
       }
       if (minSepM <= sumRadiiM * 1.25) {
        a.notable.push({ type: 'COLLISION', label: `CO-ORBITAL CLOSE-PASS (${b.shortName || b.name})`, severity: 'warn' });
        b.notable.push({ type: 'COLLISION', label: `CO-ORBITAL CLOSE-PASS (${a.shortName || a.name})`, severity: 'warn' });
        continue;
       }
      }
      const dotH = Math.max(-1, Math.min(1, obA.hx * obB.hx + obA.hy * obB.hy + obA.hz * obB.hz));
      const mutualIncDeg = Math.acos(dotH) * (180 / Math.PI);
      if (mutualIncDeg < 5.0) {
       a.notable.push({ type: 'TROJAN', label: `CO-ORBITAL / TROJAN (${b.shortName || b.name})`, severity: 'info' });
       b.notable.push({ type: 'TROJAN', label: `CO-ORBITAL / TROJAN (${a.shortName || a.name})`, severity: 'info' });
      }
      continue;
     }

     // True 3D MOID between the two Keplerian ellipses (accounts for Periapsis, AscendingNode & true 3D inclination)
     const moidM = computeOrbitMoid3D(obA, obB);
     if (moidM <= sumRadiiM * 1.05) {
      a.notable.push({ type: 'COLLISION', label: `COLLISION ORBIT (${b.shortName || b.name})`, severity: 'danger' });
      b.notable.push({ type: 'COLLISION', label: `COLLISION ORBIT (${a.shortName || a.name})`, severity: 'danger' });
     } else if (moidM <= sumRadiiM * 1.18) {
      a.notable.push({ type: 'COLLISION', label: `NEAR-COLLISION ORBIT (${b.shortName || b.name})`, severity: 'warn' });
      b.notable.push({ type: 'COLLISION', label: `NEAR-COLLISION ORBIT (${a.shortName || a.name})`, severity: 'warn' });
     }
    } else {
     // Legacy fallback when Periapsis/AscendingNode were not present in old scan
     const incDiff = Math.abs((a.orbitalInclination || 0) - (b.orbitalInclination || 0));
     if (isCoOrbitalResonance && incDiff < 5.0) {
      a.notable.push({ type: 'TROJAN', label: `CO-ORBITAL / TROJAN (${b.shortName || b.name})`, severity: 'info' });
      b.notable.push({ type: 'TROJAN', label: `CO-ORBITAL / TROJAN (${a.shortName || a.name})`, severity: 'info' });
      continue;
     }
     if (gapM <= sumRadiiM && incDiff < 1.5) {
      a.notable.push({ type: 'COLLISION', label: `COLLISION ORBIT (${b.shortName || b.name})`, severity: 'danger' });
      b.notable.push({ type: 'COLLISION', label: `COLLISION ORBIT (${a.shortName || a.name})`, severity: 'danger' });
     } else if (gapM > sumRadiiM && gapM <= sumRadiiM * 1.15 && incDiff < 1.0) {
      a.notable.push({ type: 'COLLISION', label: `NEAR-COLLISION ORBIT (${b.shortName || b.name})`, severity: 'warn' });
      b.notable.push({ type: 'COLLISION', label: `NEAR-COLLISION ORBIT (${a.shortName || a.name})`, severity: 'warn' });
     }
    }
   }
  }
 }
}

// --- CARTOGRAPHY VALUE ESTIMATOR & BASE/BONUS BREAKDOWN ---
function computeCartoBreakdown(body, inhabitedSys = false) {
 if (!body) {
 return { baseFss: 0, fssTotal: 0, dssProjected: 0, currentEst: 0, hasFirstDisc: false, hasFirstMap: false, bonusTags: [] };
 }

 const isStar = body.bodyType === 'Star';
 const isFirstDisc = !inhabitedSys && body.wasDiscovered === false && (isStar || body.wasMapped !== true) && (!body.wasFootfalled || !!body.footfalledByCmdr);
 const isFirstMap = !inhabitedSys && !isStar && body.wasMapped === false;
 const isMapped = !!body.mappedByCmdr;
 const isTerraformable = body.terraformState && body.terraformState !== '' && body.terraformState !== 'None';

 if (isStar) {
 const st = String(body.starType || '');
 let k = 1200;
 if (st === 'H' || st === 'N') k = 22628;
 else if (st.startsWith('D')) k = 14057;
 const mass = Number(body.stellarMass || 1);
 const base = Math.round(k + (mass * k / 66.25));
 const fssTotal = isFirstDisc ? Math.round(base * 2.6) : base;
 return {
 baseFss: base,
 fssTotal,
 dssProjected: fssTotal,
 currentEst: fssTotal,
 hasFirstDisc: isFirstDisc,
 hasFirstMap: false,
 bonusTags: isFirstDisc ? ['FD 2.6x'] : []
 };
 }

 const pc = String(body.planetClass || '').toLowerCase();
 let k = 300;
 let bonusK = 0;

 if (pc.includes('earthlike')) {
 k = 64831; bonusK = 116295;
 } else if (pc.includes('water world')) {
 k = 64831; if (isTerraformable) bonusK = 116295;
 } else if (pc.includes('ammonia')) {
 k = 96932;
 } else if (pc.includes('metal rich')) {
 k = 21790;
 } else if (pc.includes('high metal content')) {
 k = 9654; if (isTerraformable) bonusK = 100677;
 } else if (pc.includes('rocky body')) {
 k = 300; if (isTerraformable) bonusK = 93328;
 } else if (pc.includes('class ii gas giant')) {
 k = 9654;
 } else if (pc.includes('sudarsky class i')) {
 k = 1656;
 } else {
 k = 300; if (isTerraformable) bonusK = 93328;
 }

 const mass = Math.max(0.01, Number(body.massEM || 1));
 const totalK = k + bonusK;
 const q = 0.56591828;
 const baseFss = Math.max(500, Math.round(totalK + (totalK * q * Math.pow(mass, 0.2))));
 const fssTotal = Math.max(500, Math.round(baseFss * (isFirstDisc ? 2.6 : 1)));

 let mapMult = 3.3333333;
 if (isFirstDisc && isFirstMap) mapMult = 3.699622554;
 else if (isFirstMap) mapMult = 8.0956;

 const effMult = body.mappedByCmdr ? (body.efficiencyBonus ? 1.25 : 1) : 1.25;
 const dssProjected = Math.max(500, Math.round(baseFss * mapMult * effMult * (isFirstDisc ? 2.6 : 1)));
 const currentEst = isMapped ? dssProjected : fssTotal;

 const bonusTags = [];
 if (isFirstDisc) bonusTags.push('FD 2.6x');
 if (isMapped) {
 if (isFirstMap) bonusTags.push('FM');
 if (body.efficiencyBonus) bonusTags.push('EFF +25%');
 } else if (isFirstMap) {
 bonusTags.push('FM AVAIL');
 }

 return {
 baseFss,
 fssTotal,
 dssProjected,
 currentEst,
 hasFirstDisc: isFirstDisc,
 hasFirstMap: isFirstMap,
 bonusTags
 };
}

// Deep Species Resolver for DSS-confirmed Genuses (SAASignalsFound gives Genus only — never Species!)
// Applies Elite Dangerous Odyssey body-class, atmosphere, temperature, gravity & volcanism spawn rules
// so Stratum on an HMC (>=165K) accurately resolves to Stratum Tectonicas (19.01M) instead of generic 2.45M.
function resolveSpeciesForConfirmedGenus(genusName, body) {
 const rawGenus = String(genusName || '').trim();
 const gLow = rawGenus.toLowerCase();
 const fallbackBase = estimateExobioValue('', rawGenus);
 if (!body) return { species: `${rawGenus} (Scan on surface)`, baseValue: fallbackBase, predicted: false };

 const pc = String(body.planetClass || '').toLowerCase();
 const atmo = String(body.atmosphereType || body.atmosphere || '').toLowerCase();
 const temp = Number(body.tempK || 0);
 const grav = Number(body.gravityG || 0);
 const volc = String(body.volcanism || '').toLowerCase();
 const hasVolc = !!volc && !/^(none|no volcanism)$/i.test(volc.trim());

 const isHMC = pc.includes('high metal content');
 const isRocky = pc.includes('rocky body') && !pc.includes('rocky ice');
 const isRockyIce = pc.includes('rocky ice');
 const isIcy = pc.includes('icy') || isRockyIce;

 const mk = (species, baseValue) => ({ species, baseValue, predicted: true });

 // 1. STRATUM — On High Metal Content worlds (>= 165K), Stratum is exclusively Stratum Tectonicas (19.01M)!
 if (gLow.includes('stratum')) {
  if (isHMC && (temp >= 165 || temp === 0)) return mk('Stratum Tectonicas', 19010800);
  if (isRocky && temp >= 190 && (atmo.includes('carbon') || atmo.includes('co2') || atmo.includes('sulphur') || atmo.includes('sulfur'))) {
   return mk('Stratum Cucumisis', 16202800);
  }
  if (isRocky && atmo.includes('ammonia') && temp >= 165) return mk('Stratum Laminamus', 2788300);
  if (isIcy) return mk('Stratum Frigus', 2637500);
  if (isRocky && atmo.includes('argon')) return mk('Stratum Araneamus', 2448900);
  if (isRocky && (atmo.includes('water') || atmo.includes('carbon') || atmo.includes('co2') || atmo.includes('oxygen') || atmo.includes('sulphur') || atmo.includes('sulfur'))) {
   return mk('Stratum Paleas / Exiguus', 1362000);
  }
 }

 // 2. FONTICULUA
 if (gLow.includes('fonticulua')) {
  if (atmo.includes('oxygen')) return mk('Fonticulua Fluctus', 20000000);
  if (atmo.includes('neon')) return mk('Fonticulua Segmentatus', 19010800);
  if (atmo.includes('nitrogen')) return mk('Fonticulua Upupam', 5727600);
  if (atmo.includes('carbon') || atmo.includes('co2') || atmo.includes('ammonia')) return mk('Fonticulua Lapida', 3111000);
  if (atmo.includes('methane')) return mk('Fonticulua Digitos', 1804100);
  if (atmo.includes('argon')) return mk('Fonticulua Campestris', 1000000);
 }

 // 3. BACTERIUM
 if (gLow.includes('bacterium')) {
  if (atmo.includes('nitrogen')) return mk('Bacterium Informem', 8418000);
  if (atmo.includes('oxygen')) return mk('Bacterium Volu', 7774700);
  if (atmo.includes('helium') || (hasVolc && (atmo.includes('argon') || atmo.includes('neon')))) return mk('Bacterium Nebulus / Scopulum', 5289900);
  if (atmo.includes('water')) return mk('Bacterium Tela / Cerberus', 1949000);
  if (atmo.includes('sulphur') || atmo.includes('sulfur')) return mk('Bacterium Cerbrus', 1689800);
  if (atmo.includes('ammonia')) return mk('Bacterium Alcyoneum', 1658500);
  if (atmo.includes('carbon') || atmo.includes('co2')) return mk('Bacterium Aurasus', 1000000);
  if (atmo.includes('methane') || atmo.includes('argon') || atmo.includes('neon')) return mk('Bacterium Acies / Vesicula', 1000000);
 }

 // 4. CLYPEUS
 if (gLow.includes('clypeus')) {
  if (atmo.includes('water')) return mk('Clypeus Speculumi', 16202800);
  if (atmo.includes('carbon') || atmo.includes('co2')) return mk('Clypeus Margaritus', 11873200);
  return mk('Clypeus Lacrimam', 8418000);
 }

 // 5. CACTOIDA
 if (gLow.includes('cactoida')) {
  if (atmo.includes('water')) return mk('Cactoida Vermis', 16202800);
  if (atmo.includes('carbon') || atmo.includes('co2') || atmo.includes('ammonia')) return mk('Cactoida Cortexum / Pullulanta', 3667600);
 }

 // 6. CONCHA
 if (gLow.includes('concha')) {
  if (atmo.includes('nitrogen')) return mk('Concha Biconcavis', 19010800);
  if (atmo.includes('water')) return mk('Concha Biconcavis / Aureolas', 11873200);
  if (atmo.includes('carbon') || atmo.includes('co2')) return mk('Concha Aureolas', 7774700);
  if (atmo.includes('ammonia')) return mk('Concha Renibus', 4572400);
 }

 // 7. TUSSOCK
 if (gLow.includes('tussock')) {
  if (atmo.includes('sulphur') || atmo.includes('sulfur')) return mk('Tussock Stigmasis', 19010800);
  if (atmo.includes('water')) return mk('Tussock Virgam', 14313700);
  if (atmo.includes('ammonia')) return mk('Tussock Serrati / Propagito', 4447100);
  if (atmo.includes('carbon') || atmo.includes('co2')) return mk('Tussock Caputus / Pennata', 3472400);
  if (atmo.includes('argon') || atmo.includes('methane')) return mk('Tussock Cultro / Ignis', 1849000);
 }

 // 8. RECEPTA
 if (gLow.includes('recepta')) {
  if (atmo.includes('sulphur') || atmo.includes('sulfur')) return mk('Recepta Deltahedronix', 16202800);
  if (atmo.includes('carbon') || atmo.includes('co2') || atmo.includes('argon')) return mk('Recepta Conditivus / Umbrux', 14313700);
  return mk('Recepta Umbrux', 12934900);
 }

 // 9. OSSEUS
 if (gLow.includes('osseus')) {
  if (atmo.includes('water')) return mk('Osseus Discus', 12934900);
  if (atmo.includes('carbon') || atmo.includes('co2')) return mk('Osseus Fractus / Cornibus', 4027800);
  if (atmo.includes('argon') || atmo.includes('nitrogen')) return mk('Osseus Pumice', 3156300);
  if (atmo.includes('ammonia')) return mk('Osseus Spiralis', 2404700);
 }

 // 10. ALEOIDA
 if (gLow.includes('aleoida')) {
  if ((atmo.includes('carbon') || atmo.includes('co2')) && temp >= 190) return mk('Aleoida Gravis', 12934900);
  if (atmo.includes('carbon') || atmo.includes('co2')) return mk('Aleoida Arcus', 7252500);
  if (atmo.includes('ammonia')) return mk('Aleoida Coronamus / Spica', 3385200);
 }

 // 11. TUBUS
 if (gLow.includes('tubus')) {
  if (atmo.includes('carbon') || atmo.includes('co2')) return mk('Tubus Compagibus', 7774700);
  if (atmo.includes('ammonia')) return mk('Tubus Sororibus / Rosarium', 4182500);
 }

 // 12. FUMEROLA
 if (gLow.includes('fumerola')) {
  if (hasVolc && (atmo.includes('nitrogen') || atmo.includes('methane') || atmo.includes('argon') || isIcy)) {
   return mk('Fumerola Extremus', 16202800);
  }
  return mk('Fumerola Carbosis', 6284600);
 }

 // 13. FRUTEXA
 if (gLow.includes('frutexa')) {
  if (isRocky && atmo.includes('ammonia')) return mk('Frutexa Flammasis', 10326000);
  if (atmo.includes('carbon') || atmo.includes('co2')) return mk('Frutexa Acus / Metallicum', 4700000);
  return mk('Frutexa Metallicum', 1632500);
 }

 // 14. FUNGOIDA
 if (gLow.includes('fungoida')) {
  if (atmo.includes('ammonia') || atmo.includes('water') || atmo.includes('carbon') || atmo.includes('co2')) return mk('Fungoida Gelata / Stabitis', 3330300);
  return mk('Fungoida Setisis', 1670100);
 }

 // 15. ELECTRICAE
 if (gLow.includes('electricae')) {
  return mk('Electricae Pluma / Radialem', 6284600);
 }

 // Fallback to predictBodyExobiology match if available
 const preds = predictBodyExobiology(body);
 const predMatch = preds.find(p => String(p.genus || '').toLowerCase() === gLow || gLow.includes(String(p.genus || '').toLowerCase()));
 if (predMatch) return mk(predMatch.species, predMatch.baseValue);

 return { species: `${rawGenus} (Scan on surface)`, baseValue: fallbackBase, predicted: false };
}

function estimateBodyBioValues(body, inhabitedSys = false) {
 if (!body || body.bodyType === 'Star') return { base: 0, potential: 0, unreachable: 0, exact: false, firstBonus: false };
 const genuses = Array.isArray(body.genuses) ? body.genuses : [];
 const sigCount = Number(body.bioSignals || 0);
 if (genuses.length === 0 && sigCount <= 0) return { base: 0, potential: 0, unreachable: 0, exact: false, firstBonus: false };

 let base = 0;
 let exact = false;
 if (genuses.length > 0) {
  base = genuses.reduce((sum, g) => sum + resolveSpeciesForConfirmedGenus(g, body).baseValue, 0);
  exact = true;
 } else {
  const preds = predictBodyExobiology(body);
  if (preds.length > 0) {
   base = preds.slice(0, sigCount).reduce((sum, p) => sum + p.baseValue, 0);
  } else {
   base = sigCount * 1000000;
  }
  exact = false;
 }
 if (isBodyDisembarkBlocked(body)) {
  return { base: 0, potential: 0, unreachable: base, exact, firstBonus: false };
 }
 const ffPossible = canBodyHaveFirstFootfall(body, inhabitedSys);
 const firstBonus = ffPossible && (!body.wasDiscovered || !body.wasFootfalled || !!body.footfalledByCmdr);
 const firstMult = firstBonus ? 5 : 1;
 return { base, potential: base * firstMult, unreachable: 0, exact, firstBonus };
}

function refreshBodyValues(body, inhabitedSys = false) {
 const isStar = body.bodyType === 'Star';
 body.scanStage = body.mappedByCmdr ? 'DSS' : 'FSS';
 body.isPopulated = !!inhabitedSys;
 body.footfalledByCmdr = !!body.footfalledByCmdr;
 body.isUnregistered = !inhabitedSys && body.wasDiscovered === false && (isStar || body.wasMapped !== true) && (!body.wasFootfalled || body.footfalledByCmdr);
 body.disembarkBlocked = isBodyDisembarkBlocked(body);
 body.nightSideRequired = isBodyNightSideRequired(body);
 body.canDisembark = !isStar && !!body.landable && !body.disembarkBlocked;
 body.disembarkBlockReason = body.disembarkBlocked ? 'HIGH_G' : (body.nightSideRequired ? 'HIGH_TEMP_NIGHT_SIDE' : '');
 body.canFirstFootfall = canBodyHaveFirstFootfall(body, inhabitedSys);
 body.firstFootfallEligible = body.canFirstFootfall && !body.wasFootfalled && !body.footfalledByCmdr;
 body.hasAtmoLandable = !isStar && !!body.landable && !!body.atmosphere && !/^(none|no atmosphere)$/i.test(String(body.atmosphere).trim());

 const cb = computeCartoBreakdown(body, inhabitedSys);
 body.estValue = cb.currentEst;
 body.cartoBreakdown = cb;
 if (isStar) {
 body.starCategory = getStarFuelCategory(body.starType);
 }
 const bio = estimateBodyBioValues(body, inhabitedSys);
 body.estBioBase = bio.base;
 body.estBioValue = bio.potential;
 body.estBioUnreachable = bio.unreachable || 0;
 body.estBioExact = bio.exact;
 body.bioFirstBonus = bio.firstBonus;
 body.totalWorth = (body.estValue || 0) + (body.estBioValue || 0);
}

function cleanSignalStateLabel(rawState) {
 const s = String(rawState || '').trim();
 if (!s || /^none$/i.test(s) || /^\$faction_state_none;?$/i.test(s)) return '';
 return s
  .replace(/^\$?Faction_State_/i, '')
  .replace(/;$/, '')
  .replace(/([a-z])([A-Z])/g, '$1 $2')
  .replace(/_/g, ' ')
  .trim();
}

function predictHGEDrop(allegiance, state) {
 const alg = String(allegiance || '').toLowerCase();
 const st = String(state || '').toLowerCase();
 if (st.includes('outbreak')) return 'Pharmaceutical Isolators (G5)';
 if (st.includes('civil unrest')) return 'Improvised Components (G5)';
 if (st.includes('war')) return 'Military Grade Alloys / Military Supercapacitors (G5)';
 if (alg.includes('empire')) return 'Imperial Shielding (G5)';
 if (alg.includes('federation')) return 'Core Dynamics Composites / Proprietary Composites (G5/G4)';
 if (st.includes('boom') || st.includes('investment')) return 'Proto Heat Radiators / Proto Radiolic Alloys / Proto Light Alloys (G5/G4)';
 return 'Proto Heat Radiators / Proto Light Alloys (G5/G4)';
}

function buildSpaceSignalIntel(category, sigName, ussType, threatLevel, spawningState, spawningFaction, spawningPower, opposingPower, activeAllegiance, activeState) {
 const thr = threatLevel !== null && threatLevel !== undefined ? Number(threatLevel) : null;
 const stateUse = spawningState || activeState || '';
 if (category === 'HGE') {
  return predictHGEDrop(activeAllegiance, stateUse);
 }
 if (category === 'ENCODED') {
  return 'Private Data Beacon + G2–G4 Manufactured (Chemical / Conductive / Shielding)';
 }
 if (category === 'DEGRADED') {
  return 'G1–G3 Salvage & Manufactured (Alloys / Composites / Shield Emitters)';
 }
 if (category === 'THARGOID') {
  if (/titan/i.test(sigName)) return 'Thargoid Maelstrom / Titan Site — Extreme Caustic Hazard';
  if (/conflict zone/i.test(sigName)) return 'AX Conflict Zone — Scouts, Interceptors & Glaives';
  if (thr !== null) {
   if (thr <= 3) return 'Non-Human Salvage / Sensors / Probes (Low Hostile Risk)';
   if (thr === 4) return 'Thargoid Scouts or Lone Cyclops Possible';
   if (thr === 5) return 'Cyclops Interceptor or Scout Wing';
   if (thr === 6) return 'Basilisk Interceptor or Cyclops + Scouts';
   if (thr === 7) return 'Medusa Interceptor — High AX Combat Threat';
   if (thr === 8) return 'Hydra Interceptor — Extreme AX Combat Threat';
   if (thr >= 9) return 'Hydra / Orthrus Heavy AX Encounter';
  }
  return 'Thargoid Non-Human Signal Source';
 }
 if (category === 'GUARDIAN') {
  return 'Guardian Beacon — Energize 3 Pylons with Energy Weapons for an Ancient Key (Guardian SLF Blueprint)';
 }
 if (category === 'MISSION') {
  return 'Mission Target Signal — Drop in to Progress or Complete Active Mission';
 }
 if (category === 'LORE') {
  if (/unregistered comms/i.test(sigName)) return 'Unregistered Comms Beacon — Periodic Coded Broadcast & Hidden POI Coordinates';
  if (/listening post/i.test(sigName)) return 'Listening Post — Scan Data Link for Encrypted Logs & Triangulation Clues';
  if (/voyager|new horizons|ancient probe/i.test(sigName)) return 'Historic Ancient Probe — Deep-Space Relic & Audio Transmission';
  return 'Deep-Space Comms / Lore Signal — Scan Data Link for Logs';
 }
 if (category === 'NSP') {
  return 'Notable Stellar Phenomena — Lagrange Cloud / Organic & Crystal Structures';
 }
 if (category === 'COMBAT') {
  if (spawningPower && opposingPower) return `Powerplay 2.0 Clash: ${spawningPower} vs ${opposingPower}`;
  if (/power conflict/i.test(sigName)) return 'Powerplay 2.0 Conflict Zone — Merits & Combat Bonds';
  if (/high intensity/i.test(sigName)) return 'High Intensity — Engineered NPCs, Capital Ships & Spec Ops';
  if (/medium intensity/i.test(sigName)) return 'Medium Intensity — Mixed Wing Combat & Objectives';
  if (/low intensity/i.test(sigName)) return 'Low Intensity — Standard Combat Bonds';
  if (/hazardous/i.test(sigName)) return 'Hazardous RES — High-Value Pirates, No System Security';
  if (/resource extraction/i.test(sigName)) return 'Resource Extraction Site — Bounty Hunting & Mining';
  if (/pirate activity/i.test(sigName)) return 'High-Grade Engineered Pirates — High Bounty Payouts';
  if (/weapons fire/i.test(sigName)) return thr !== null && thr >= 4 ? 'Active Skirmish — Wing / Engineered Hostiles Possible' : 'Active Skirmish — Distress / Bounty Opportunity';
  if (/compromised nav/i.test(sigName)) return 'Compromised Nav Beacon — Constant Wanted Ships, No Authority';
  if (/aftermath/i.test(sigName)) return 'Combat Aftermath — G2–G4 Salvage & Wreckage Components';
  return 'Active Combat Signal';
 }
 if (category === 'STRONGHOLD') {
  return spawningPower ? `Powerplay 2.0 Stronghold Carrier (${spawningPower})` : 'Powerplay 2.0 Stronghold Carrier';
 }
 if (category === 'MEGASHIP') {
  if (/generation ship/i.test(sigName)) return 'Ancient Generation Ship — Scan Ship Logs & Historical Voice Recordings';
  if (/dredger/i.test(sigName)) return 'Dredger Clan Megaship — Non-Dockable Salvage & Lore Vessel';
  if (/rescue ship/i.test(sigName)) return 'Search & Rescue Megaship — Emergency Services & Evacuation Hub';
 }
 if (category === 'OTHER') {
  if (/convoy dispersal/i.test(sigName)) return 'Convoy Signal — Transport Ships & Wake Data';
  if (/ceremonial comms/i.test(sigName)) return 'Ceremonial Comms — Wedding / Funeral Barge';
  if (/distress call/i.test(sigName)) return 'Distress Beacon — Refuel / Repair Rescue or Ambush';
  if (/nav beacon/i.test(sigName)) return 'System Nav Beacon — Full System & Signal Data Scan';
  if (/power wreckage|power convoy/i.test(sigName)) return spawningPower ? `Powerplay 2.0 Salvage (${spawningPower})` : 'Powerplay 2.0 Signal Source';
 }
 return '';
}

// --- CACHE STORAGE (DEBOUNCED + ATOMIC WRITES + PRESERVES MANUAL CLEANUP ON UPGRADE) ---
function createEmptyExplorerCache() {
 return {
 version: CACHE_VERSION,
 processedFiles: {},
 lastFullSyncMs: 0,
 systems: {},
 organics: {
 active: {},
 completed: {}
 },
 processedStateEvents: {}
 };
}

function extractPreservedUserFlags(oldSystems) {
 const ignores = {};
 const statuses = {};
 Object.values(oldSystems || {}).forEach(s => {
 if (!s || !s.systemName) return;
 if (s.ignored) ignores[s.systemName] = true;
 if (s.cartoStatus && s.cartoStatus !== 'unsold') {
 statuses[s.systemName] = {
 cartoStatus: s.cartoStatus,
 lastStatusChangeTs: s.lastStatusChangeTs || ''
 };
 }
 });
 return { ignores, statuses };
}

function reconcileCachedOrganicValues(cacheObj) {
 if (!cacheObj || !cacheObj.organics) return false;
 let changed = false;
 const fixBucket = (bucket) => {
  if (!bucket || typeof bucket !== 'object') return;
  Object.values(bucket).forEach(o => {
   if (!o || !o.species) return;
   const exactBase = estimateExobioValue(o.species, o.genus);
   const exactFirst = exactBase * 5;
   const exactEff = o.firstLogged ? exactFirst : exactBase;
   if (Number(o.baseValue) !== exactBase || Number(o.firstValue) !== exactFirst || Number(o.effectiveValue) !== exactEff) {
    o.baseValue = exactBase;
    o.firstValue = exactFirst;
    o.effectiveValue = exactEff;
    changed = true;
   }
  });
 };
 fixBucket(cacheObj.organics.active);
 fixBucket(cacheObj.organics.completed);
 return changed;
}

function loadExplorerCache() {
 try {
 if (fs.existsSync(EXPLORER_CACHE_FILE)) {
 const raw = fs.readFileSync(EXPLORER_CACHE_FILE, 'utf8');
 const parsed = JSON.parse(raw);
 if (parsed && typeof parsed === 'object' && parsed.systems) {
 if ((parsed.version || 0) < CACHE_VERSION) {
 const fresh = createEmptyExplorerCache();
 const preserved = extractPreservedUserFlags(parsed.systems);
 fresh._preservedIgnores = preserved.ignores;
 fresh._preservedStatuses = preserved.statuses;
 return fresh;
 }
 const loaded = {
 ...createEmptyExplorerCache(),
 ...parsed,
 processedFiles: parsed.processedFiles || {},
 organics: {
 active: (parsed.organics && parsed.organics.active) || {},
 completed: (parsed.organics && parsed.organics.completed) || {}
 },
 processedStateEvents: parsed.processedStateEvents || {}
 };
 reconcileCachedOrganicValues(loaded);
 return loaded;
 }
 }
 } catch (err) {
 console.error('[EXPLORER CACHE] Read error:', err.message);
 }
 return createEmptyExplorerCache();
}

let explorerLedgerVersion = 1;
let explorerCache = loadExplorerCache();
let cachedLedgerSummary = null;
let explorerSaveTimer = null;
let explorerSaveDirty = false;

function flushExplorerCacheNow() {
 if (explorerSaveTimer) {
 clearTimeout(explorerSaveTimer);
 explorerSaveTimer = null;
 }
 if (!explorerSaveDirty) return;
 explorerSaveDirty = false;
 try {
 writeJsonAtomicSync(EXPLORER_CACHE_FILE, JSON.stringify(explorerCache));
 } catch (err) {
 explorerSaveDirty = true;
 console.error('[EXPLORER CACHE] Save error:', err.message);
 }
}

function saveExplorerCache(immediate = false) {
 explorerLedgerVersion++;
 explorerSaveDirty = true;
 if (immediate) {
 flushExplorerCacheNow();
 return;
 }
 if (explorerSaveTimer) clearTimeout(explorerSaveTimer);
 explorerSaveTimer = setTimeout(flushExplorerCacheNow, EXPLORER_SAVE_DEBOUNCE_MS);
}

function ensureCachedSystem(sysName) {
 const clean = String(sysName || 'UNKNOWN').trim();
 if (!clean || clean === 'UNKNOWN') return null;
 if (!explorerCache.systems[clean]) {
 const preservedIgnore = !!(explorerCache._preservedIgnores && explorerCache._preservedIgnores[clean]);
 explorerCache.systems[clean] = {
 systemName: clean,
 systemAddress: null,
 starPos: null,
 starClass: '',
 population: 0,
 systemAllegiance: '---',
 systemState: 'None',
 systemEconomy: '---',
 systemSecurity: '---',
 bodyCount: 0,
 nonBodyCount: 0,
 allBodiesFound: false,
 fssProgress: 0,
 visitCount: 0,
 lastCountedVisitTs: '',
 lastHonk: null,
 lastScannedBody: null,
 lastVisited: '',
 cartoStatus: 'unsold',
 lastStatusChangeTs: '',
 ignored: preservedIgnore,
 bodies: {}
 };
 }
 return explorerCache.systems[clean];
}

function ensureCachedBody(sysRecord, bodyId, bodyName) {
 if (!sysRecord) return null;
 const key = (bodyId !== undefined && bodyId !== null) ? `id_${bodyId}` : `name_${bodyName}`;
 if (!sysRecord.bodies[key]) {
 const prefix = sysRecord.systemName ? `${sysRecord.systemName} ` : '';
 const name = bodyName || `Body ${bodyId}`;
 sysRecord.bodies[key] = {
 bodyId: bodyId ?? 999,
 parentId: null,
 parentKey: 'root',
 parents: [],
 name,
 shortName: (prefix && name.startsWith(prefix)) ? name.slice(prefix.length) : name,
 bodyType: 'Planet',
 scanStage: 'FSS',
 starType: '',
 subclass: null,
 planetClass: '',
 distanceLS: 0,
 landable: false,
 atmosphere: '',
 atmosphereType: '',
 atmosphereComposition: [],
 gravityG: 0,
 tempK: 0,
 pressureAtm: 0,
 massEM: 0,
 stellarMass: 0,
 radiusKm: 0,
 rotationPeriodDays: null,
 rotationPeriodSec: null,
 orbitalPeriodDays: null,
 orbitalPeriodSec: null,
 semiMajorAxisM: 0,
 semiMajorAxisAU: null,
 eccentricity: null,
 orbitalInclination: null,
 periapsisDeg: null,
 ascendingNodeDeg: null,
 meanAnomalyDeg: null,
 scanTimestampMs: null,
 axialTilt: null,
 tidalLock: false,
 ageMY: null,
 luminosity: '',
 absoluteMagnitude: null,
 terraformState: '',
 volcanism: '',
 wasDiscovered: null,
 wasMapped: null,
 wasFootfalled: false,
 footfalledByCmdr: false,
 firstFootfallTs: '',
 mappedByCmdr: false,
 efficiencyBonus: false,
 rings: [],
 belts: [],
 reserveLevel: '',
 ringHotspots: [],
 bioSignals: 0,
 geoSignals: 0,
 miningSignals: 0,
 humanSignals: 0,
 guardianSignals: 0,
 thargoidSignals: 0,
 otherSignals: [],
 genuses: [],
 composition: null,
 materials: [],
 notable: [],
 estValue: 0,
 estBioBase: 0,
 estBioValue: 0,
 estBioExact: false,
 totalWorth: 0
 };
 }
 return sysRecord.bodies[key];
}

function findBodyInSystemRecord(sysRec, bodyId, bodyName) {
 if (!sysRec || !sysRec.bodies) return null;
 if (bodyId !== undefined && bodyId !== null && sysRec.bodies[`id_${bodyId}`]) {
 return sysRec.bodies[`id_${bodyId}`];
 }
 const clean = String(bodyName || '').trim().toLowerCase();
 if (!clean) return null;
 return Object.values(sysRec.bodies).find(b =>
 String(b.name || '').trim().toLowerCase() === clean ||
 String(b.shortName || '').trim().toLowerCase() === clean
 ) || null;
}

// --- INGEST EXPLORER EVENTS FROM JOURNAL LINES ---
function ingestExplorerEventsFromLines(lines, liveSignalsMap) {
 let activeSysName = 'UNKNOWN';
 let activeAllegiance = '---';
 let activeState = 'None';
 let activeBodyId = null;
 let activeBodyName = '';
 let cacheDirty = false;
 let lastSigBurstTsMs = 0;
 const sigBurstCounts = new Map();
 const sigBurstMatchedKeys = new Set();

 for (let i = 0; i < lines.length; i++) {
 const line = lines[i];
 if (!line || !EXPLORER_EVENT_REGEX.test(line)) continue;

 let ev;
 try { ev = JSON.parse(line); } catch (e) { continue; }
 const type = ev.event;
 const ts = ev.timestamp || '';

 switch (type) {
 case 'Location':
 case 'FSDJump':
 case 'CarrierJump': {
 const newSys = ev.StarSystem || activeSysName;
 const changed = newSys !== activeSysName;
 activeSysName = newSys;
 activeAllegiance = ev.SystemAllegiance || '---';
 activeState = (ev.SystemFaction && ev.SystemFaction.FactionState) || 'None';
 if (changed || type === 'FSDJump' || type === 'CarrierJump') {
 activeBodyId = null;
 activeBodyName = '';
 } else if (ev.Body && ev.BodyType === 'Planet') {
 activeBodyId = ev.BodyID ?? null;
 activeBodyName = ev.Body || '';
 }

 const sysRec = ensureCachedSystem(newSys);
 if (sysRec) {
 if (ev.SystemAddress) sysRec.systemAddress = ev.SystemAddress;
 if (Array.isArray(ev.StarPos) && ev.StarPos.length === 3) sysRec.starPos = ev.StarPos;
 if (ev.StarClass) sysRec.starClass = ev.StarClass;
 if (ev.Population !== undefined) sysRec.population = Number(ev.Population || 0);
 sysRec.systemAllegiance = activeAllegiance;
 sysRec.systemState = activeState;
 sysRec.systemEconomy = ev.SystemEconomy_Localised || ev.SystemEconomy || 'None';
 sysRec.systemSecurity = ev.SystemSecurity_Localised || ev.SystemSecurity || '---';

 const prevLastTs = sysRec.lastCountedVisitTs || sysRec.lastVisited || '';
 if (type === 'FSDJump' || type === 'CarrierJump') {
 if (ts && ts > prevLastTs) {
 sysRec.visitCount = Number(sysRec.visitCount || (sysRec.lastVisited ? 1 : 0)) + 1;
 sysRec.lastCountedVisitTs = ts;
 cacheDirty = true;
 }
 } else if (type === 'Location' && !sysRec.visitCount) {
 sysRec.visitCount = 1;
 if (ts && ts > prevLastTs) sysRec.lastCountedVisitTs = ts;
 cacheDirty = true;
 }

 if (ts && ts > (sysRec.lastVisited || '')) {
 sysRec.lastVisited = ts;
 cacheDirty = true;
 }
 }
 if (liveSignalsMap && (changed || type === 'FSDJump' || type === 'CarrierJump')) {
 liveSignalsMap.clear();
 lastSigBurstTsMs = 0;
 sigBurstCounts.clear();
 sigBurstMatchedKeys.clear();
 }
 break;
 }

 case 'ApproachBody':
 case 'Touchdown': {
 if (ev.BodyID !== undefined && ev.BodyID !== null) activeBodyId = ev.BodyID;
 if (ev.Body) activeBodyName = ev.Body;
 break;
 }

 case 'Disembark': {
 if (ev.OnPlanet !== true || ev.OnStation === true) break;
 const sysName = ev.StarSystem || activeSysName;
 const sysRec = ensureCachedSystem(sysName);
 if (!sysRec) break;
 const bId = (ev.BodyID !== undefined && ev.BodyID !== null) ? ev.BodyID : activeBodyId;
 const bName = ev.Body || activeBodyName;
 const b = findBodyInSystemRecord(sysRec, bId, bName);
 if (b) {
 const inhabited = isSystemInhabited(sysRec);
 if (!b.wasFootfalled && !inhabited && canBodyHaveFirstFootfall(b, inhabited)) {
 b.footfalledByCmdr = true;
 b.wasFootfalled = true;
 if (ts && (!b.firstFootfallTs || ts < b.firstFootfallTs)) b.firstFootfallTs = ts;
 refreshBodyValues(b, inhabited);
 cacheDirty = true;
 }
 }
 break;
 }

 case 'StartJump':
 if (ev.StarSystem && ev.StarClass) {
 const sysRec = ensureCachedSystem(ev.StarSystem);
 if (sysRec && sysRec.starClass !== ev.StarClass) {
 sysRec.starClass = ev.StarClass;
 cacheDirty = true;
 }
 }
 break;

 case 'FSSDiscoveryScan': {
 const sysName = ev.SystemName || activeSysName;
 const sysRec = ensureCachedSystem(sysName);
 if (sysRec) {
 const bCount = Number(ev.BodyCount || sysRec.bodyCount || 0);
 const nbCount = Number(ev.NonBodyCount || sysRec.nonBodyCount || 0);
 const rawProg = Math.max(0, Math.min(1, Number(ev.Progress || 0)));
 const prog = Math.round(rawProg * 100);
 const discoveredInCache = Object.keys(sysRec.bodies || {}).length;
 const accountedNow = bCount > 0
  ? Math.min(bCount, Math.max(discoveredInCache, Math.round(bCount * rawProg)))
  : discoveredInCache;
 const allAccountedFor = (bCount > 0 && (prog >= 100 || !!sysRec.allBodiesFound || accountedNow >= bCount));
 const unidentifiedCount = allAccountedFor ? 0 : Math.max(0, bCount - accountedNow);

 if (prog >= 100 && bCount > 0 && !sysRec.allBodiesFound) {
 sysRec.allBodiesFound = true;
 cacheDirty = true;
 }
 if (ts && ts > (sysRec.lastHonk?.timestamp || '')) {
 sysRec.lastHonk = {
  timestamp: ts,
  bodyCount: bCount,
  nonBodyCount: nbCount,
  progress: prog,
  accountedCount: allAccountedFor ? bCount : accountedNow,
  unidentifiedCount,
  allAccountedFor
 };
 cacheDirty = true;
 }
 if (sysRec.bodyCount !== bCount || sysRec.nonBodyCount !== nbCount || sysRec.fssProgress < prog) {
 sysRec.bodyCount = bCount;
 sysRec.nonBodyCount = nbCount;
 sysRec.fssProgress = Math.max(sysRec.fssProgress || 0, prog);
 cacheDirty = true;
 }
 }
 break;
 }

 case 'FSSAllBodiesFound': {
 const sysName = ev.SystemName || activeSysName;
 const sysRec = ensureCachedSystem(sysName);
 if (sysRec && !sysRec.allBodiesFound) {
 sysRec.allBodiesFound = true;
 sysRec.fssProgress = 100;
 if (ev.Count) sysRec.bodyCount = Number(ev.Count);
 cacheDirty = true;
 }
 break;
 }

 case 'Scan': {
 if (ev.BodyName && /Belt Cluster/i.test(ev.BodyName)) break;
 const sysName = ev.StarSystem || activeSysName;
 const sysRec = ensureCachedSystem(sysName);
 if (!sysRec) break;

 const bodyKey = (ev.BodyID !== undefined && ev.BodyID !== null) ? `id_${ev.BodyID}` : `name_${ev.BodyName}`;
 const existingBody = sysRec.bodies[bodyKey] || null;
 const prevHadFullScan = !!(existingBody && (existingBody.starType || existingBody.planetClass));
 const prevBodySnap = existingBody ? JSON.stringify(existingBody) : '';
 const prevStarClass = sysRec.starClass;
 const prevCartoStatus = sysRec.cartoStatus;
 const prevLastVisited = sysRec.lastVisited;

 const b = ensureCachedBody(sysRec, ev.BodyID, ev.BodyName);
 const sysPrefix = sysRec.systemName ? `${sysRec.systemName} ` : '';
 b.name = ev.BodyName || b.name;
 b.shortName = (sysPrefix && b.name.startsWith(sysPrefix)) ? b.name.slice(sysPrefix.length) : b.name;
 b.distanceLS = Math.round(Number(ev.DistanceFromArrivalLS || 0));
 if (ev.WasDiscovered !== undefined) b.wasDiscovered = !!ev.WasDiscovered;
 if (ev.WasMapped !== undefined) b.wasMapped = !!ev.WasMapped;
 else if (ev.StarType || ev.WasDiscovered === false) b.wasMapped = false;
 if (ev.WasFootfalled !== undefined) b.wasFootfalled = !!ev.WasFootfalled || !!b.footfalledByCmdr;

 if (Array.isArray(ev.Parents) && ev.Parents.length > 0) {
 const chain = [];
 for (const entry of ev.Parents) {
     if (!entry || typeof entry !== 'object') continue;
     const k = Object.keys(entry)[0];
     if (!k) continue;
     const pid = entry[k];
     chain.push({ type: k, id: pid, key: `${k}_${pid}` });
 }
 if (chain.length > 0) {
     b.parents = chain;
     b.parentId = chain[0].id;
     b.parentKey = chain[0].key;
 }
 }

 if (ev.Radius !== undefined) b.radiusKm = Math.round(Number(ev.Radius) / 1000);
 if (ev.SurfaceTemperature !== undefined) b.tempK = Math.round(Number(ev.SurfaceTemperature));
 if (ev.RotationPeriod !== undefined) {
 b.rotationPeriodSec = Number(ev.RotationPeriod);
 b.rotationPeriodDays = Number((Number(ev.RotationPeriod) / 86400).toFixed(4));
 }
 if (ev.OrbitalPeriod !== undefined) {
 b.orbitalPeriodSec = Number(ev.OrbitalPeriod);
 b.orbitalPeriodDays = Number((Number(ev.OrbitalPeriod) / 86400).toFixed(2));
 }
 if (ev.SemiMajorAxis !== undefined) {
 b.semiMajorAxisM = Number(ev.SemiMajorAxis);
 b.semiMajorAxisAU = Number((Number(ev.SemiMajorAxis) / 149597870700).toFixed(3));
 }
 if (ev.Eccentricity !== undefined) b.eccentricity = Number(Number(ev.Eccentricity).toFixed(6));
 if (ev.OrbitalInclination !== undefined) b.orbitalInclination = Number(Number(ev.OrbitalInclination).toFixed(4));
 if (ev.Periapsis !== undefined) b.periapsisDeg = Number(Number(ev.Periapsis).toFixed(4));
 if (ev.AscendingNode !== undefined) b.ascendingNodeDeg = Number(Number(ev.AscendingNode).toFixed(4));
 if (ev.MeanAnomaly !== undefined) {
 b.meanAnomalyDeg = Number(Number(ev.MeanAnomaly).toFixed(4));
 const parsedMs = ts ? Date.parse(ts) : NaN;
 if (!Number.isNaN(parsedMs)) b.scanTimestampMs = parsedMs;
 }
 if (ev.AxialTilt !== undefined) b.axialTilt = Number(Number(ev.AxialTilt).toFixed(2));
 if (ev.TidalLock !== undefined) b.tidalLock = !!ev.TidalLock;

 if (ev.StarType) {
 b.bodyType = 'Star';
 b.starType = ev.StarType;
 if (ev.Subclass !== undefined) b.subclass = ev.Subclass;
 b.stellarMass = Number(ev.StellarMass || 0);
 if (ev.Age_MY !== undefined) b.ageMY = Math.round(Number(ev.Age_MY));
 if (ev.Luminosity) b.luminosity = ev.Luminosity;
 if (ev.AbsoluteMagnitude !== undefined) b.absoluteMagnitude = Number(Number(ev.AbsoluteMagnitude).toFixed(4));
 if (ev.BodyID === 0 || Number(ev.DistanceFromArrivalLS || 0) === 0) {
 sysRec.starClass = ev.StarType;
 }
 } else {
 b.bodyType = 'Planet';
 b.planetClass = ev.PlanetClass || b.planetClass;
 b.landable = !!ev.Landable;
 b.atmosphere = ev.Atmosphere || ev.AtmosphereType || '';
 b.atmosphereType = ev.AtmosphereType || '';
 if (Array.isArray(ev.AtmosphereComposition)) {
 b.atmosphereComposition = ev.AtmosphereComposition.map(a => ({
 name: a.Name,
 percent: Number((a.Percent || 0).toFixed(1))
 }));
 }
 b.gravityG = ev.SurfaceGravity ? Number((ev.SurfaceGravity / 9.80665).toFixed(2)) : 0;
 b.pressureAtm = ev.SurfacePressure ? Number((ev.SurfacePressure / 101325).toFixed(4)) : 0;
 b.massEM = Number(ev.MassEM || 0);
 b.terraformState = ev.TerraformState || '';
 b.volcanism = ev.Volcanism || '';
 if (ev.Composition && typeof ev.Composition === 'object') {
  b.composition = {
   ice: Number(ev.Composition.Ice || 0),
   rock: Number(ev.Composition.Rock || 0),
   metal: Number(ev.Composition.Metal || 0)
  };
 }
 }

 if (ev.ReserveLevel) b.reserveLevel = ev.ReserveLevel.replace('ReserveLevel_', '');

 if (Array.isArray(ev.Rings) && ev.Rings.length > 0) {
 const nonBelts = [];
 const belts = [];
 for (const r of ev.Rings) {
     const mapped = {
         name: r.Name,
         ringClass: (r.RingClass || '').replace('eRingClass_', ''),
         innerRad: Number(r.InnerRad || 0),
         outerRad: Number(r.OuterRad || 0),
         massMT: Number(r.MassMT || 0)
     };
     if (/Belt/i.test(r.Name || '')) belts.push(mapped);
     else nonBelts.push(mapped);
 }
 b.rings = nonBelts;
 b.belts = belts.sort((a, b2) => (a.innerRad || 0) - (b2.innerRad || 0));
 }

 if (Array.isArray(ev.Materials)) {
 b.materials = ev.Materials
 .map(m => ({
 name: m.Name_Localised || m.Name,
 raw: String(m.Name || '').toLowerCase(),
 percent: Number((m.Percent || 0).toFixed(1)),
 highGrade: HIGH_GRADE_RAW_MATS.has(String(m.Name || '').toLowerCase())
 }))
 .sort((a, b2) => b2.percent - a.percent);
 }

 // BUG-025: Merge any ring hotspots that were DSS-scanned before the parent planet was scanned
 if (sysRec.pendingRingHotspots && Array.isArray(sysRec.pendingRingHotspots[b.name])) {
 sysRec.pendingRingHotspots[b.name].forEach(ph => {
 const exists = b.ringHotspots.find(h => h.ring === ph.ring && h.name === ph.name);
 if (exists) exists.count = ph.count;
 else b.ringHotspots.push({ ring: ph.ring, name: ph.name, count: ph.count || 1 });
 });
 delete sysRec.pendingRingHotspots[b.name];
 if (Object.keys(sysRec.pendingRingHotspots).length === 0) delete sysRec.pendingRingHotspots;
 }

 refreshBodyValues(b, isSystemInhabited(sysRec));

 // BUG-022: Only mark a previously sold/cleaned system back to UNSOLD on a genuinely new body scan (not repeat AutoScan)
 if (!prevHadFullScan && ts && ts > (sysRec.lastStatusChangeTs || '') && sysRec.cartoStatus !== 'unsold') {
 sysRec.cartoStatus = 'unsold';
 }
 if (ts && ts > (sysRec.lastVisited || '')) sysRec.lastVisited = ts;

 // Track latest scanned body for Live FSS Auto-Follow in Body Info (prioritize Detailed FSS scans on same timestamp)
 if (ts) {
 const scanType = String(ev.ScanType || 'Detailed');
 const prevScanTs = sysRec.lastScannedBody?.timestamp || '';
 const isNewer = ts > prevScanTs;
 const isSameSecDetailed = (ts === prevScanTs && scanType === 'Detailed' && sysRec.lastScannedBody?.scanType !== 'Detailed');
 if (isNewer || isSameSecDetailed) {
 sysRec.lastScannedBody = {
 bodyId: b.bodyId,
 bodyName: b.name,
 shortName: b.shortName,
 scanType,
 timestamp: ts
 };
 }
 }

 // BUG-021: Only mark cache dirty if data actually changed
 if (!existingBody || JSON.stringify(b) !== prevBodySnap || sysRec.starClass !== prevStarClass || sysRec.cartoStatus !== prevCartoStatus || sysRec.lastVisited !== prevLastVisited) {
 cacheDirty = true;
 }
 break;
 }

 case 'FSSBodySignals':
 case 'SAASignalsFound': {
 const sysRec = ensureCachedSystem(activeSysName);
 if (!sysRec) break;
 const bodyName = ev.BodyName || '';
 const isRing = /Ring$/i.test(bodyName);

 if (isRing) {
 const parentName = bodyName.replace(/\s+[A-Z]\s+Ring$/i, '');
 const parentBody = Object.values(sysRec.bodies).find(val => val.name === parentName);
 if (Array.isArray(ev.Signals)) {
 const ringLabel = bodyName.replace(parentName, '').trim();
 if (parentBody) {
 const prevHsSnap = JSON.stringify(parentBody.ringHotspots || []);
 ev.Signals.forEach(sig => {
 const hsName = sig.Type_Localised || sig.Type;
 const exists = parentBody.ringHotspots.find(h => h.ring === ringLabel && h.name === hsName);
 if (exists) exists.count = sig.Count;
 else parentBody.ringHotspots.push({ ring: ringLabel, name: hsName, count: sig.Count || 1 });
 });
 if (JSON.stringify(parentBody.ringHotspots || []) !== prevHsSnap) cacheDirty = true;
 } else {
 // BUG-025: Never create a ghost planet using the ring's BodyID — queue hotspots until parent planet Scan arrives
 if (!sysRec.pendingRingHotspots) sysRec.pendingRingHotspots = {};
 if (!Array.isArray(sysRec.pendingRingHotspots[parentName])) sysRec.pendingRingHotspots[parentName] = [];
 const pendArr = sysRec.pendingRingHotspots[parentName];
 const prevPendSnap = JSON.stringify(pendArr);
 ev.Signals.forEach(sig => {
 const hsName = sig.Type_Localised || sig.Type;
 const exists = pendArr.find(h => h.ring === ringLabel && h.name === hsName);
 if (exists) exists.count = sig.Count;
 else pendArr.push({ ring: ringLabel, name: hsName, count: sig.Count || 1 });
 });
 if (JSON.stringify(pendArr) !== prevPendSnap) cacheDirty = true;
 }
 }
 } else {
 const bodyKey = (ev.BodyID !== undefined && ev.BodyID !== null) ? `id_${ev.BodyID}` : `name_${bodyName}`;
 const existingBody = sysRec.bodies[bodyKey] || null;
 const prevBodySnap = existingBody ? JSON.stringify(existingBody) : '';
 const b = ensureCachedBody(sysRec, ev.BodyID, bodyName);
 if (!Array.isArray(b.otherSignals)) b.otherSignals = [];
 if (Array.isArray(ev.Signals)) {
 ev.Signals.forEach(sig => {
 const t = String(sig.Type || '').toLowerCase();
 const tLoc = String(sig.Type_Localised || sig.Type || '').trim();
 const tLocLow = tLoc.toLowerCase();
 const cnt = Number(sig.Count || 0);

 if (t.includes('biological') || tLocLow === 'biological') b.bioSignals = cnt;
 else if (t.includes('geological') || tLocLow === 'geological') b.geoSignals = cnt;
 else if (t.includes('mining') || tLocLow.includes('mining')) b.miningSignals = cnt;
 else if (t.includes('human') || tLocLow === 'human') b.humanSignals = cnt;
 else if (t.includes('guardian') || tLocLow === 'guardian') b.guardianSignals = cnt;
 else if (t.includes('thargoid') || tLocLow === 'thargoid') b.thargoidSignals = cnt;
 else if (cnt > 0 && tLoc) {
 const ex = b.otherSignals.find(o => o.name === tLoc);
 if (ex) ex.count = cnt;
 else b.otherSignals.push({ name: tLoc, count: cnt });
 }
 });
 }
 if (Array.isArray(ev.Genuses)) {
 b.genuses = ev.Genuses.map(g => g.Genus_Localised || g.Genus);
 }
 refreshBodyValues(b, isSystemInhabited(sysRec));
 if (!existingBody || JSON.stringify(b) !== prevBodySnap) {
 cacheDirty = true;
 }
 }
 break;
 }

 case 'SAAScanComplete': {
 const sysRec = ensureCachedSystem(activeSysName);
 if (!sysRec) break;
 let targetBody = Object.values(sysRec.bodies).find(
 val => val.name === ev.BodyName || (ev.BodyID !== undefined && val.bodyId === ev.BodyID)
 );
 const existedBefore = !!targetBody;
 if (!targetBody && ev.BodyName && !/Ring$/i.test(ev.BodyName)) {
 targetBody = ensureCachedBody(sysRec, ev.BodyID, ev.BodyName);
 }
 if (targetBody) {
 const wasAlreadyMapped = !!targetBody.mappedByCmdr;
 const prevSnap = existedBefore ? JSON.stringify(targetBody) : '';
 const prevCartoStatus = sysRec.cartoStatus;
 targetBody.mappedByCmdr = true;
 targetBody.efficiencyBonus = (ev.ProbesUsed <= ev.EfficiencyTarget);
 refreshBodyValues(targetBody, isSystemInhabited(sysRec));
 if (!wasAlreadyMapped && ts && ts > (sysRec.lastStatusChangeTs || '') && sysRec.cartoStatus !== 'unsold') {
 sysRec.cartoStatus = 'unsold';
 }
 if (!existedBefore || JSON.stringify(targetBody) !== prevSnap || sysRec.cartoStatus !== prevCartoStatus) {
 cacheDirty = true;
 }
 }
 break;
 }

 case 'ScanOrganic': {
 const spName = ev.Species_Localised || ev.Species || 'Unknown Species';
 const genusName = ev.Genus_Localised || ev.Genus || '';
 const scanType = ev.ScanType || 'Log';
 const sysRec = ensureCachedSystem(activeSysName);
 const bodyRec = sysRec && ev.Body !== undefined ? sysRec.bodies[`id_${ev.Body}`] : null;
 const inhabited = isSystemInhabited(sysRec);

 // Scanning organic on foot on an unclaimed planet also proves Commander's First Footfall
 if (bodyRec && !bodyRec.wasFootfalled && !inhabited && canBodyHaveFirstFootfall(bodyRec, inhabited)) {
 bodyRec.footfalledByCmdr = true;
 bodyRec.wasFootfalled = true;
 if (ts && (!bodyRec.firstFootfallTs || ts < bodyRec.firstFootfallTs)) bodyRec.firstFootfallTs = ts;
 refreshBodyValues(bodyRec, inhabited);
 cacheDirty = true;
 }

 const firstLogged = !inhabited && (bodyRec
 ? (canBodyHaveFirstFootfall(bodyRec, inhabited) && (!bodyRec.wasFootfalled || !bodyRec.wasDiscovered || !!bodyRec.footfalledByCmdr))
 : true);

 const activeKey = `${ev.SystemAddress || activeSysName}|${ev.Body ?? ''}|${spName}`;
 const baseVal = estimateExobioValue(spName, genusName);
 const firstVal = baseVal * 5;
 const effectiveVal = firstLogged ? firstVal : baseVal;

 if (scanType === 'Log' || scanType === 'Sample') {
 // BUG-026: ED's Genetic Sampler holds only 1 incomplete species at a time; starting a new Log discards previous incomplete samples
 if (scanType === 'Log') {
 Object.keys(explorerCache.organics.active).forEach(k => {
 if (k !== activeKey) {
 const oldRec = explorerCache.organics.active[k];
 if (!oldRec || !oldRec.timestamp || !ts || ts >= oldRec.timestamp) {
 delete explorerCache.organics.active[k];
 cacheDirty = true;
 }
 }
 });
 }
 const samples = scanType === 'Sample' ? 2 : 1;
 const existing = explorerCache.organics.active[activeKey];
 if (!existing || existing.samples < samples || ts > (existing.timestamp || '')) {
 explorerCache.organics.active[activeKey] = {
 system: activeSysName,
 bodyId: ev.Body,
 bodyName: bodyRec ? (bodyRec.shortName || bodyRec.name) : `Body ${ev.Body ?? '?'}`,
 genus: genusName,
 species: spName,
 samples,
 firstLogged,
 baseValue: baseVal,
 firstValue: firstVal,
 effectiveValue: effectiveVal,
 minDistanceM: getGenusSampleDist(genusName || spName),
 timestamp: ts
 };
 cacheDirty = true;
 }
 } else if (scanType === 'Analyse') {
 if (explorerCache.organics.active[activeKey]) {
 delete explorerCache.organics.active[activeKey];
 }
 const compKey = `${activeKey}`;
 const existingComp = explorerCache.organics.completed[compKey];
 if (!existingComp || (ts && ts > (existingComp.timestamp || ''))) {
 explorerCache.organics.completed[compKey] = {
 id: compKey,
 system: activeSysName,
 bodyId: ev.Body,
 bodyName: bodyRec ? (bodyRec.shortName || bodyRec.name) : `Body ${ev.Body ?? '?'}`,
 genus: genusName,
 species: spName,
 samples: 3,
 firstLogged,
 baseValue: baseVal,
 firstValue: firstVal,
 effectiveValue: effectiveVal,
 minDistanceM: getGenusSampleDist(genusName || spName),
 status: 'unsold',
 timestamp: ts
 };
 cacheDirty = true;
 }
 }
 break;
 }

 case 'SellExplorationData':
 case 'MultiSellExplorationData': {
 const evKey = `${type}|${ts}`;
 if (explorerCache.processedStateEvents[evKey]) break;
 explorerCache.processedStateEvents[evKey] = true;

 const soldNames = new Set();
 if (Array.isArray(ev.Systems)) {
 ev.Systems.forEach(s => soldNames.add(String(s).toLowerCase()));
 }
 if (Array.isArray(ev.Discovered)) {
 ev.Discovered.forEach(d => {
 if (d && typeof d === 'object' && d.SystemName) {
 soldNames.add(String(d.SystemName).toLowerCase());
 }
 });
 }

 Object.values(explorerCache.systems).forEach(sys => {
 if (sys.cartoStatus !== 'unsold') return;
 const matchesListed = soldNames.size === 0 || soldNames.has(sys.systemName.toLowerCase());
 if (matchesListed && (!sys.lastVisited || sys.lastVisited <= ts)) {
 sys.cartoStatus = 'sold';
 sys.lastStatusChangeTs = ts;
 }
 });
 cacheDirty = true;
 break;
 }

 case 'SellOrganicData': {
 const evKey = `${type}|${ts}`;
 if (explorerCache.processedStateEvents[evKey]) break;
 explorerCache.processedStateEvents[evKey] = true;

 const bioItems = Array.isArray(ev.BioData) ? ev.BioData : [];
 if (bioItems.length > 0) {
 const soldCounts = new Map();
 bioItems.forEach(item => {
 const spKey = String(item.Species_Localised || item.Species || '').trim().toLowerCase();
 if (spKey) soldCounts.set(spKey, (soldCounts.get(spKey) || 0) + 1);
 });

 const candidates = Object.values(explorerCache.organics.completed)
 .filter(org => org.status === 'unsold' && (!org.timestamp || org.timestamp <= ts))
 .sort((a, b) => (a.timestamp || '').localeCompare(b.timestamp || ''));

 candidates.forEach(org => {
 const spLow = String(org.species || '').trim().toLowerCase();
 const remaining = soldCounts.get(spLow) || 0;
 if (remaining > 0) {
 org.status = 'sold';
 soldCounts.set(spLow, remaining - 1);
 }
 });
 } else {
 Object.values(explorerCache.organics.completed).forEach(org => {
 if (org.status === 'unsold' && (!org.timestamp || org.timestamp <= ts)) {
 org.status = 'sold';
 }
 });
 }
 cacheDirty = true;
 break;
 }

 case 'Died': {
 const evKey = `${type}|${ts}`;
 if (explorerCache.processedStateEvents[evKey]) break;
 explorerCache.processedStateEvents[evKey] = true;

 Object.values(explorerCache.systems).forEach(sys => {
 if (sys.cartoStatus === 'unsold' && (!sys.lastVisited || sys.lastVisited <= ts)) {
 sys.cartoStatus = 'lost';
 sys.lastStatusChangeTs = ts;
 }
 });
 Object.values(explorerCache.organics.completed).forEach(org => {
 if (org.status === 'unsold' && (!org.timestamp || org.timestamp <= ts)) {
 org.status = 'lost';
 }
 });
 explorerCache.organics.active = {};
 cacheDirty = true;
 break;
 }

 case 'FSSSignalDiscovered': {
                if (!liveSignalsMap) break;
                const rawSigName = String(ev.SignalName || '').trim();
                const sigName = ev.SignalName_Localised || rawSigName || 'Unknown Signal';
                const rawUssType = String(ev.USSType || '').trim();
                const ussType = ev.USSType_Localised || rawUssType || '';
                const rawSigType = String(ev.SignalType || '').trim();
                const sigTypeLow = rawSigType.toLowerCase();
                const bothNames = `${rawSigName} ${sigName}`;
                const fullSigText = `${rawSigName} ${sigName} ${rawUssType} ${ussType}`;

                // BUG-056: Guard named facilities (Stations, Fleet/Squadron/Stronghold Carriers, Megaships, Installations, Tourist Beacons)
                // so custom player/NPC names containing "Titan", "Xeno", "Thargoid", "Maelstrom", etc. never trigger false THARGOID/COMBAT alerts.
                const isConstructionFacility = /^(Orbital|Planetary) Construction Site\s*:/i.test(sigName) || /^System Colonisation Ship/i.test(sigName);
                const isNamedFacility = !!ev.IsStation ||
                  ['fleetcarrier', 'squadroncarrier', 'strongholdcarrier', 'megaship', 'stationmegaship', 'outpost', 'installation', 'touristbeacon'].includes(sigTypeLow) ||
                  sigTypeLow.startsWith('station') ||
                  isConstructionFacility;

                // 1. Pure Space Signals (NEVER appear as Space Objects on System Map)
                const isHGE = !isNamedFacility && (/High Grade Emissions/i.test(sigName) || /VeryValuableSalvage/i.test(rawUssType));
                const isEncoded = !isNamedFacility && (/Encoded Emissions/i.test(sigName) || /Encoded emissions/i.test(ussType));
                const isDegraded = !isNamedFacility && (/Degraded Emissions/i.test(sigName) || /Degraded emissions/i.test(ussType));
                const isMission = !isNamedFacility && (/MissionTarget/i.test(rawUssType) || /Mission Target/i.test(sigName) || /Mission Target/i.test(ussType));
                const isGuardian = !isNamedFacility && (
                  /Guardian\s*Beacon/i.test(bothNames) ||
                  /Ancient.*Beacon/i.test(bothNames) ||
                  sigTypeLow === 'guardianbeacon'
                );
                const isLore = !isNamedFacility && !isGuardian && (
                  /Listening Post|Unregistered Comms|Ancient Probe|\bVoyager\s*[12]\b|\bNew Horizons\b/i.test(bothNames)
                );
                const isNSP = !isNamedFacility && (/Notable Stellar Phenomena/i.test(fullSigText) || sigTypeLow === 'codex');
                const isNHSS = sigTypeLow === 'titan' || sigTypeLow === 'thargoid' || sigTypeLow === 'nonhuman' || (
                  !isNamedFacility && /Non[-\s]?Human|Thargoid|Xeno|Maelstrom|\bTitan\b|AX\s*Conflict|Anti[-\s]?Xeno|Glaive|Orthrus/i.test(fullSigText)
                );
                const isCombat = !isNamedFacility && !isNHSS && !isGuardian && (sigTypeLow === 'combat' || sigTypeLow === 'resourceextraction' ||
                  /Combat Zone|Conflict Zone|Power Conflict|Resource Extraction|Weapons\s*Fire|Compromised Nav|Pirate Activity|Aftermath|Checkpoint|Capital Ship/i.test(fullSigText));
                const isPureSignal = !isNamedFacility && (isNSP || isGuardian || isLore || isMission || sigTypeLow === 'uss' || sigTypeLow === 'navbeacon' || sigTypeLow === 'generic' ||
                  /^(Nav Beacon|Signal Source|Unidentified signal source|Distress Call|Ceremonial Comms|Convoy Dispersal|Power Wreckage|Power Convoy|Notable Stellar Phenomena|Unregistered Comms|Listening Post)/i.test(sigName));

                // 2. Persistent Space Objects — strict non-overlapping priority order:
                //    (a) Tourist Beacons (SEPARATE from Space Installations & Guardian Beacons!)
                const isBeacon = !isPureSignal && !isCombat && !isGuardian && (
                    sigTypeLow === 'touristbeacon' ||
                    /\btourist beacon\b/i.test(bothNames) ||
                    /^\$?touristbeacon/i.test(rawSigName)
                );

                //    (b) Powerplay 2.0 Stronghold Carriers (CHECKED BEFORE Fleet Carriers & Megaships!)
                const isStronghold = !isPureSignal && !isCombat && !isBeacon && (
                    sigTypeLow === 'strongholdcarrier' ||
                    /stronghold\s*carrier/i.test(bothNames) ||
                    /powerplaystrongholdcarrier/i.test(rawSigName)
                );

                //    (c) Megaships & Dredgers (BEFORE Fleet Carriers so Bulk Cruisers with XXX-XXX never hijack FC!)
                const isMegashipName = /\b(Dredger|Generation Ship|Rescue Ship|Detention Centre|Bulk Cruiser|Bulk Cargo|Flight Operations|Megaship|Mega Ship|Tanker|Science Vessel|Survey Vessel|Prison Ship|Hospital Ship|Agricultural Vessel|Research Vessel|Reformatory)\b/i.test(bothNames);
                const isMegaship = !isPureSignal && !isCombat && !isBeacon && !isStronghold && (
                    sigTypeLow === 'megaship' || sigTypeLow === 'stationmegaship' || isMegashipName
                );

                //    (d) Fleet Carriers & Squadron Carriers (ONLY real player/squadron carriers!)
                const isCarrier = !isPureSignal && !isCombat && !isBeacon && !isStronghold && !isMegaship && (
                    sigTypeLow === 'fleetcarrier' || sigTypeLow === 'squadroncarrier' ||
                    (!!ev.IsStation && /\b[A-Z0-9]{3}-[A-Z0-9]{3}\b/.test(sigName))
                );

                //    (e) Space Installations & Trailblazers Construction Sites (NO Tourist Beacons!)
                const isConstructionSite = /^(Orbital|Planetary) Construction Site\s*:/i.test(sigName) || /^System Colonisation Ship/i.test(sigName);
                const isInstallation = !isPureSignal && !isCombat && !isBeacon && !isStronghold && !isMegaship && !isCarrier && (
                    sigTypeLow === 'installation' || isConstructionSite
                );

                //    (f) Dockable Orbital Starports & Outposts
                const isStationSigType = sigTypeLow === 'outpost' || (sigTypeLow.startsWith('station') && sigTypeLow !== 'stationmegaship');
                const isStation = !isPureSignal && !isCombat && !isBeacon && !isStronghold && !isMegaship && !isCarrier && !isInstallation && (
                    isStationSigType || !!ev.IsStation
                );

                let category = 'OTHER';
                if (isGuardian) category = 'GUARDIAN';
                else if (isHGE) category = 'HGE';
                else if (isMission) category = 'MISSION';
                else if (isNSP) category = 'NSP';
                else if (isLore) category = 'LORE';
                else if (isEncoded) category = 'ENCODED';
                else if (isDegraded) category = 'DEGRADED';
                else if (isNHSS) category = 'THARGOID';
                else if (isCombat) category = 'COMBAT';
                else if (isPureSignal) category = 'OTHER';
                else if (isBeacon) category = 'BEACON';
                else if (isStronghold) category = 'STRONGHOLD';
                else if (isMegaship) category = 'MEGASHIP';
                else if (isCarrier) category = 'CARRIER';
                else if (isInstallation) category = 'INSTALLATION';
                else if (isStation) category = 'STATION';

                const tsMs = ts ? Date.parse(ts) : Date.now();
                const remSec = Number(ev.TimeRemaining || 0);
                const expiresAt = remSec > 0 ? tsMs + (remSec * 1000) : null;
                const spawningFaction = String(ev.SpawningFaction_Localised || ev.SpawningFaction || '').trim();
                const spawningState = cleanSignalStateLabel(ev.SpawningState_Localised || ev.SpawningState || '');
                const spawningPower = String(ev.SpawningPower || '').trim();
                const opposingPower = String(ev.OpposingPower || '').trim();
                const isPowerplay = !!(spawningPower || opposingPower || isStronghold || (!isNamedFacility && /Power Conflict|Power Wreckage|Power Convoy|Power Weapons/i.test(fullSigText)));
                const dispSigName = ussType && /Unidentified signal source/i.test(sigName) ? ussType : sigName;
                const signalIntel = buildSpaceSignalIntel(
                    category, dispSigName, ussType, ev.ThreatLevel ?? null,
                    spawningState, spawningFaction, spawningPower, opposingPower,
                    activeAllegiance, activeState
                );

                // Burst-aware & expiry-aware deduplication: preserves ALL distinct USS/CZ instances in a Nav Beacon/FSS dump while preventing duplicates on SC re-entry
                if (tsMs - lastSigBurstTsMs > 5000) {
                    sigBurstCounts.clear();
                    sigBurstMatchedKeys.clear();
                }
                lastSigBurstTsMs = tsMs;

                const isPersistentFacility = ['STATION', 'STRONGHOLD', 'MEGASHIP', 'CARRIER', 'INSTALLATION', 'BEACON', 'GUARDIAN', 'LORE'].includes(category);
                const normNameLow = String(dispSigName).trim().toLowerCase();
                const thrNum = ev.ThreatLevel !== undefined && ev.ThreatLevel !== null ? Number(ev.ThreatLevel) : null;
                const thrKey = thrNum !== null ? String(thrNum) : 'none';
                const facKey = spawningFaction.toLowerCase();

                let sigKey = '';
                let preservedInitDur = remSec > 0 ? Math.round(remSec) : null;
                if (isPersistentFacility) {
                    sigKey = `${category}_${normNameLow}`;
                } else if (expiresAt !== null) {
                    // Match an existing timed USS from an EARLIER burst (same type/threat/faction & matching expiry clock ±15s)
                    for (const [k, existing] of liveSignalsMap.entries()) {
                        if (sigBurstMatchedKeys.has(k)) continue;
                        if (!existing || !existing.expiresAt) continue;
                        if (Math.abs((existing.seenAtMs || 0) - tsMs) <= 4000) continue;
                        if (
                            existing.category === category &&
                            String(existing.name || '').trim().toLowerCase() === normNameLow &&
                            String(existing.threatLevel ?? 'none') === thrKey &&
                            String(existing.spawningFaction || '').toLowerCase() === facKey &&
                            Math.abs(existing.expiresAt - expiresAt) <= 15000
                        ) {
                            sigKey = k;
                            if (existing.initialDurationSec && (!preservedInitDur || existing.initialDurationSec > preservedInitDur)) {
                                preservedInitDur = existing.initialDurationSec;
                            }
                            break;
                        }
                    }
                    if (!sigKey) {
                        const expBucket = Math.round(expiresAt / 10000);
                        const bKey = `T|${category}|${normNameLow}|${thrKey}|${facKey}|${expBucket}`;
                        const occ = (sigBurstCounts.get(bKey) || 0) + 1;
                        sigBurstCounts.set(bKey, occ);
                        sigKey = `${category}_${normNameLow}_${thrKey}_${expBucket}_${occ}`;
                    }
                    sigBurstMatchedKeys.add(sigKey);
                } else {
                    // Untimed non-facility signals (e.g. multiple Conflict Zones / RES / NHSS in same burst)
                    const bKey = `U|${category}|${normNameLow}|${thrKey}|${facKey}`;
                    const occ = (sigBurstCounts.get(bKey) || 0) + 1;
                    sigBurstCounts.set(bKey, occ);
                    sigKey = `${category}_${normNameLow}_${thrKey}_${facKey}_${occ}`;
                }

                liveSignalsMap.set(sigKey, {
                    name: dispSigName,
                    rawName: rawSigName,
                    ussType,
                    signalType: rawSigType,
                    isStation: !!ev.IsStation,
                    isPersistentFacility,
                    isPowerplay,
                    isNSP,
                    isGuardian,
                    isLore,
                    isMission,
                    category,
                    isHGE,
                    predictedDrop: isHGE ? predictHGEDrop(activeAllegiance, spawningState || activeState) : (['ENCODED', 'DEGRADED'].includes(category) ? signalIntel : ''),
                    signalIntel,
                    spawningFaction,
                    spawningState,
                    spawningPower,
                    opposingPower,
                    threatLevel: thrNum,
                    initialDurationSec: preservedInitDur,
                    expiresAt,
                    seenAtMs: tsMs,
                    timestamp: ts
                });
                break;
            }
 }
 }

 return cacheDirty;
}

function syncAllHistoricalJournals(forceFullRescan = false) {
 const startMs = Date.now();
 const allFilesOldestFirst = getSortedJournalFiles().reverse();

 if (forceFullRescan) {
 const preserved = extractPreservedUserFlags(explorerCache.systems);
 explorerCache = createEmptyExplorerCache();
 explorerCache._preservedIgnores = preserved.ignores;
 explorerCache._preservedStatuses = preserved.statuses;
 }

 let filesScanned = 0;
 let anyDirty = forceFullRescan;

 for (const f of allFilesOldestFirst) {
 const prev = explorerCache.processedFiles[f.name];
 if (!forceFullRescan && prev && prev.mtimeMs === f.mtimeMs && prev.size === f.size) {
 continue;
 }
 try {
 const lines = fs.readFileSync(f.full, 'utf8').split(/\r?\n/);
 ingestExplorerEventsFromLines(lines, null);
 explorerCache.processedFiles[f.name] = { mtimeMs: f.mtimeMs, size: f.size };
 filesScanned++;
 anyDirty = true;
 } catch (err) {
 console.error(`[EXPLORER SYNC] Failed reading ${f.name}:`, err.message);
 }
 }

 if (explorerCache._preservedStatuses) {
 Object.entries(explorerCache._preservedStatuses).forEach(([sysName, saved]) => {
 const sys = explorerCache.systems[sysName];
 if (!sys || !saved) return;
 if (sys.cartoStatus === 'unsold' && (!sys.lastVisited || !saved.lastStatusChangeTs || saved.lastStatusChangeTs >= sys.lastVisited)) {
 sys.cartoStatus = saved.cartoStatus;
 sys.lastStatusChangeTs = saved.lastStatusChangeTs || new Date().toISOString();
 }
 });
 delete explorerCache._preservedStatuses;
 }

 if (explorerCache._preservedIgnores) {
 delete explorerCache._preservedIgnores;
 }

 const durationMs = Date.now() - startMs;
 if (anyDirty || !fs.existsSync(EXPLORER_CACHE_FILE)) {
 explorerCache.lastFullSyncMs = Date.now();
 saveExplorerCache(true);
 }

 const totalSystems = Object.keys(explorerCache.systems).length;
 if (filesScanned > 0) {
 console.log(`[EXPLORER SYNC] Processed ${filesScanned}/${allFilesOldestFirst.length} journal(s) in ${durationMs} ms (${totalSystems} systems indexed).`);
 }

 return {
 filesScanned,
 totalFiles: allFilesOldestFirst.length,
 totalSystems,
 durationMs
 };
}

// --- PER-BODY EXOBIOLOGY CHECKLIST, PROBABILITY SCORE, BREAKDOWN & SCAN ADVICE ---
function enrichBodiesWithLiveExobio(sysName, bodiesList, inhabitedSys = false, ignoredSys = false, preChartedCore = false) {
 if (!Array.isArray(bodiesList)) return;

 const suppressScanAdvice = !!preChartedCore || !!ignoredSys;
 const suppressedReason = ignoredSys ? 'ignored' : (preChartedCore ? 'precharted' : '');

 const sysActive = Object.values(explorerCache.organics.active || {}).filter(o => o.system === sysName);
 const sysDone = Object.values(explorerCache.organics.completed || {}).filter(o => o.system === sysName);

 bodiesList.forEach(b => {
 refreshBodyValues(b, inhabitedSys);

 const bActive = sysActive.filter(o => o.bodyId === b.bodyId);
 const bDone = sysDone.filter(o => o.bodyId === b.bodyId);
 const hasGenuses = Array.isArray(b.genuses) && b.genuses.length > 0;
 const bioSigCount = Number(b.bioSignals || 0);

 const checklist = [];
 const matchedDoneIds = new Set();
 const matchedActiveIds = new Set();

 const findScanForGenus = (genusName) => {
 const gLow = String(genusName || '').toLowerCase();
 const dMatch = bDone.find(o => !matchedDoneIds.has(o.id) && (String(o.genus || '').toLowerCase().includes(gLow) || String(o.species || '').toLowerCase().includes(gLow)));
 if (dMatch) {
 matchedDoneIds.add(dMatch.id);
 return { state: 'done', samples: 3, scan: dMatch };
 }
 const aMatch = bActive.find(o => !matchedActiveIds.has(o.species) && (String(o.genus || '').toLowerCase().includes(gLow) || String(o.species || '').toLowerCase().includes(gLow)));
 if (aMatch) {
 matchedActiveIds.add(aMatch.species);
 return { state: 'sampling', samples: aMatch.samples || 1, scan: aMatch };
 }
 return { state: 'pending', samples: 0, scan: null };
 };

 const firstMult = (b.canFirstFootfall && (!b.wasDiscovered || !b.wasFootfalled || b.footfalledByCmdr)) ? 5 : 1;

 if (hasGenuses) {
 b.genuses.forEach(g => {
 const match = findScanForGenus(g);
 const resolved = resolveSpeciesForConfirmedGenus(g, b);
 const baseVal = match.scan ? match.scan.baseValue : resolved.baseValue;
 const dispSpecies = match.scan
  ? match.scan.species
  : (resolved.predicted ? `${resolved.species} (DSS)` : `${g} (Scan on surface)`);
 checklist.push({
 source: 'dss',
 genus: g,
 species: dispSpecies,
 samples: match.samples,
 state: match.state,
 chancePct: 100,
 minDistanceM: getGenusSampleDist(g),
 baseValue: baseVal,
 effectiveValue: match.scan ? (match.scan.effectiveValue || baseVal * firstMult) : baseVal * firstMult
 });
 });
 } else if (bioSigCount > 0) {
 const preds = predictBodyExobiology(b);
 preds.forEach(p => {
 const match = findScanForGenus(p.genus);
 checklist.push({
 source: 'probable',
 genus: p.genus,
 species: match.scan ? match.scan.species : p.species,
 samples: match.samples,
 state: match.state,
 chancePct: match.scan ? 100 : p.chancePct,
 certainByExclusion: !match.scan && !!p.certainByExclusion,
 minDistanceM: p.minDistanceM,
 baseValue: match.scan ? match.scan.baseValue : p.baseValue,
 effectiveValue: match.scan ? (match.scan.effectiveValue || p.baseValue * firstMult) : p.baseValue * firstMult
 });
 });
 }

 bDone.forEach(o => {
 if (matchedDoneIds.has(o.id)) return;
 checklist.push({
 source: 'scanned',
 genus: o.genus || '',
 species: o.species,
 samples: 3,
 state: 'done',
 chancePct: 100,
 minDistanceM: o.minDistanceM || getGenusSampleDist(o.genus || o.species),
 baseValue: o.baseValue,
 effectiveValue: o.effectiveValue || o.firstValue
 });
 });
 bActive.forEach(o => {
 if (matchedActiveIds.has(o.species)) return;
 checklist.push({
 source: 'scanned',
 genus: o.genus || '',
 species: o.species,
 samples: o.samples || 1,
 state: 'sampling',
 chancePct: 100,
 minDistanceM: o.minDistanceM || getGenusSampleDist(o.genus || o.species),
 baseValue: o.baseValue,
 effectiveValue: o.effectiveValue || o.firstValue
 });
 });

 if (!hasGenuses && bioSigCount > 0) {
 // Dynamic elimination: if remaining unscanned signals >= remaining valid candidates, all remaining candidates are 100% guaranteed
 const confirmedOrActiveCount = checklist.filter(c => c.state === 'done' || c.state === 'sampling').length;
 const remainingSigs = Math.max(0, bioSigCount - confirmedOrActiveCount);
 const pendingCandidates = checklist.filter(c => c.state === 'pending' && c.source === 'probable' && !/unidentified/i.test(String(c.species || '')));
 if (remainingSigs > 0 && pendingCandidates.length > 0 && pendingCandidates.length <= remainingSigs) {
 pendingCandidates.forEach(c => {
 c.chancePct = 100;
 c.certainByExclusion = true;
 });
 }
 }

 if (!hasGenuses) {
 checklist.sort((a, b2) =>
 ((b2.chancePct || 0) - (a.chancePct || 0)) ||
 ((b2.effectiveValue || 0) - (a.effectiveValue || 0))
 );
 }

 const totalTarget = Math.max(bioSigCount, hasGenuses ? b.genuses.length : 0, bDone.length);
 const doneCount = bDone.length;

 b.bioProgress = {
 total: totalTarget,
 done: doneCount,
 active: bActive.length,
 complete: totalTarget > 0 && doneCount >= totalTarget,
 confirmedByDss: hasGenuses,
 checklist
 };

 // If confirmed by DSS or actual organic scans exist on this body, keep estBioBase/estBioValue synced with exact species values
 if (b.disembarkBlocked) {
  if (checklist.length > 0) {
   const sumBase = checklist.reduce((s, item) => s + Number(item.baseValue || 0), 0);
   if (sumBase > 0) b.estBioUnreachable = sumBase;
  }
  b.estBioBase = 0;
  b.estBioValue = 0;
  b.totalWorth = (b.estValue || 0);
 } else if ((hasGenuses || bDone.length > 0 || bActive.length > 0) && checklist.length > 0) {
  let itemsForSum = checklist;
  if (!hasGenuses) {
    const scannedItems = checklist.filter(item => item.state === 'done' || item.state === 'sampling');
    const remainingSlots = Math.max(0, bioSigCount - scannedItems.length);
    const pendingItems = checklist.filter(item => item.state !== 'done' && item.state !== 'sampling').slice(0, remainingSlots);
    itemsForSum = scannedItems.concat(pendingItems);
  }
  const sumBase = itemsForSum.reduce((s, item) => s + Number(item.baseValue || 0), 0);
  const sumEff = itemsForSum.reduce((s, item) => s + Number(item.effectiveValue || 0), 0);
  if (sumBase > 0) {
   b.estBioBase = sumBase;
   b.estBioValue = sumEff > 0 ? sumEff : sumBase * firstMult;
   b.totalWorth = (b.estValue || 0) + (b.estBioValue || 0);
  }
 }

 const pendingItem = checklist.find(c => c.state !== 'done') || checklist[0] || null;
 b.topBioHint = pendingItem
 ? {
 species: String(pendingItem.species || '').split('/')[0].replace(/\s*\(Scan on surface\)/i, '').trim(),
 confirmed: pendingItem.source === 'dss' || pendingItem.source === 'scanned',
 chancePct: pendingItem.chancePct ?? null,
 value: pendingItem.effectiveValue || pendingItem.baseValue || 0
 }
 : null;

 const isStar = b.bodyType === 'Star';
 const pc = String(b.planetClass || '').toLowerCase();
 const isTfc = !!(b.terraformState && b.terraformState !== '' && b.terraformState !== 'None');
 const rawHighValueCarto = !isStar && (
 pc.includes('earthlike') ||
 pc.includes('water world') ||
 pc.includes('ammonia') ||
 isTfc ||
 Number(b.estValue || 0) >= 350000
 );

 const isHighValueCarto = !suppressScanAdvice && rawHighValueCarto;
 const needsMap = !suppressScanAdvice && rawHighValueCarto && !b.mappedByCmdr;
 const hasBio = b.bioProgress.total > 0;
 const hasActionableBio = hasBio && !b.disembarkBlocked;
 const needsBio = !suppressScanAdvice && !isStar && hasActionableBio && !b.bioProgress.complete;
 const highBio = !suppressScanAdvice && needsBio && Number(b.estBioValue || 0) >= 10000000;
 const done = !suppressScanAdvice && (rawHighValueCarto || hasActionableBio) && !needsMap && !needsBio;

 const reasons = [];
 if (!suppressScanAdvice) {
 if (pc.includes('earthlike')) reasons.push('Earth-Like World');
 else if (pc.includes('water world')) reasons.push(isTfc ? 'Terraformable Water World' : 'Water World');
 else if (pc.includes('ammonia')) reasons.push('Ammonia World');
 else if (isTfc) reasons.push('Terraformable');
 else if (rawHighValueCarto) reasons.push('High-Value Cartography');
 if (highBio) reasons.push('High-Value Exobiology');
 else if (needsBio) reasons.push(`Exobiology (${b.bioProgress.total})`);
 }

 b.scanAdvice = {
 isHighValueCarto,
 needsMap,
 needsBio,
 highBio,
 done,
 suppressed: suppressScanAdvice,
 suppressedReason,
 reasons
 };
 });
}

// Accurate unregistered check: excludes populated systems & any system discovered/mapped/footfalled by others
function computeSystemUnregistered(sysRec, bodiesList) {
  if (!sysRec || isSystemInhabited(sysRec)) return false;
  if (!Array.isArray(bodiesList) || bodiesList.length === 0) return false;
  const scanned = bodiesList.filter(b => b.wasDiscovered === true || b.wasDiscovered === false);
  if (scanned.length === 0) return false;
  if (scanned.some(b =>
    b.wasDiscovered === true ||
    (b.bodyType !== 'Star' && b.wasMapped === true) ||
    (b.wasFootfalled === true && !b.footfalledByCmdr)
  )) return false;
  return scanned.every(b => b.wasDiscovered === false);
}

// --- AGGREGATED LEDGER & TOTALS BUILDER ---
function getLedgerSummary() {
 if (cachedLedgerSummary && cachedLedgerSummary.version === explorerLedgerVersion) {
 return cachedLedgerSummary;
 }

 const completedOrganics = Object.values(explorerCache.organics.completed || {})
 .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));

 const exoBySystem = {};
 completedOrganics.forEach(o => {
 const sKey = o.system || 'UNKNOWN';
 if (!exoBySystem[sKey]) {
 exoBySystem[sKey] = { count: 0, base: 0, first: 0, effective: 0, unsoldBase: 0, unsoldEffective: 0 };
 }
 const eff = Number(o.effectiveValue || o.firstValue || o.baseValue || 0);
 const base = Number(o.baseValue || 0);
 const first = Number(o.firstValue || base * 5);
 exoBySystem[sKey].count++;
 exoBySystem[sKey].base += base;
 exoBySystem[sKey].first += first;
 exoBySystem[sKey].effective += eff;
 if (o.status !== 'sold' && o.status !== 'lost') {
 exoBySystem[sKey].unsoldBase += base;
 exoBySystem[sKey].unsoldEffective += eff;
 }
 });

 const allSystems = Object.values(explorerCache.systems);
 const totals = {
 unsoldCarto: 0,
 soldCarto: 0,
 lostCarto: 0,
 ignoredCarto: 0,
 unsoldExoBase: 0,
 unsoldExoFirst: 0,
 unsoldExoEffective: 0,
 soldExoBase: 0,
 soldExoEffective: 0,
 lostExoBase: 0,
 lostExoEffective: 0,
 totalSystems: allSystems.length,
 unsoldSystems: 0,
 soldSystems: 0,
 lostSystems: 0,
 ignoredSystems: 0
 };

 const loggedSystems = allSystems.map(s => {
 const sBodies = Object.values(s.bodies || {});
 const cartoVal = sBodies.reduce((acc, b) => acc + (b.estValue || 0), 0);
 const bioEstVal = sBodies.reduce((acc, b) => acc + (isBodyDisembarkBlocked(b) ? 0 : (b.estBioValue || 0)), 0);
 const bioSigCount = sBodies.reduce((acc, b) => acc + Number(b.bioSignals || 0), 0);
 const exoSys = exoBySystem[s.systemName] || { count: 0, base: 0, first: 0, effective: 0 };

 if (s.ignored) {
 totals.ignoredSystems++;
 totals.ignoredCarto += cartoVal;
 } else if (s.cartoStatus === 'sold') {
 totals.soldSystems++;
 totals.soldCarto += cartoVal;
 } else if (s.cartoStatus === 'lost') {
 totals.lostSystems++;
 totals.lostCarto += cartoVal;
 } else {
 totals.unsoldSystems++;
 totals.unsoldCarto += cartoVal;
 }

 return {
 systemName: s.systemName,
 starClass: s.starClass || '',
 starPos: s.starPos || null,
 systemAllegiance: s.systemAllegiance || '---',
 systemState: s.systemState || 'None',
 bodyCount: Number(s.bodyCount || 0),
 discoveredCount: sBodies.length,
 allBodiesFound: !!s.allBodiesFound,
 visitCount: Number(s.visitCount || (s.lastVisited ? 1 : 0)),
 cartoValue: cartoVal,
 bioEstimateValue: bioEstVal,
 exoLoggedBase: exoSys.base,
 exoLoggedFirst: exoSys.first,
 exoLoggedEffective: exoSys.effective,
 exoCount: exoSys.count,
 bioSignalCount: bioSigCount,
 totalExplorationValue: cartoVal + exoSys.effective,
 totalPotentialValue: cartoVal + Math.max(bioEstVal, exoSys.effective),
 cartoStatus: s.cartoStatus || 'unsold',
 ignored: !!s.ignored,
 lastVisited: s.lastVisited || ''
 };
 }).sort((a, b) => (b.lastVisited || '').localeCompare(a.lastVisited || ''));

 completedOrganics.forEach(o => {
 const base = Number(o.baseValue || 0);
 const first = Number(o.firstValue || base * 5);
 const eff = Number(o.effectiveValue || first);
 if (o.status === 'sold') {
 totals.soldExoBase += base;
 totals.soldExoEffective += eff;
 } else if (o.status === 'lost') {
 totals.lostExoBase += base;
 totals.lostExoEffective += eff;
 } else {
 totals.unsoldExoBase += base;
 totals.unsoldExoFirst += first;
 totals.unsoldExoEffective += eff;
 }
 });

 cachedLedgerSummary = {
 version: explorerLedgerVersion,
 totals,
 loggedSystems,
 completedOrganics,
 exoBySystem
 };
 return cachedLedgerSummary;
}

// --- BUILD LIGHTWEIGHT LIVE EXPLORER PAYLOAD ---
function buildLiveExplorerPayload(currentSysName, liveSignalsMap) {
 const summary = getLedgerSummary();
 const sysRec = explorerCache.systems[currentSysName] || null;
 const inhabited = isSystemInhabited(sysRec);
 const ignored = !!(sysRec && sysRec.ignored);
 const preChartedCore = isSystemPreChartedCore(sysRec);
 const bodiesList = sysRec
 ? Object.values(sysRec.bodies).map(b => ({ ...b })).sort((a, b) => (a.bodyId ?? 999) - (b.bodyId ?? 999))
 : [];

 detectNotableBodies(bodiesList);
 enrichBodiesWithLiveExobio(currentSysName, bodiesList, inhabited, ignored, preChartedCore);

 const now = Date.now();
 const catRank = { GUARDIAN: 1, HGE: 2, MISSION: 3, NSP: 4, THARGOID: 5, LORE: 6, ENCODED: 7, COMBAT: 8, DEGRADED: 9, STRONGHOLD: 10, STATION: 11, MEGASHIP: 12, INSTALLATION: 13, BEACON: 14, CARRIER: 15, OTHER: 16 };
 const signals = liveSignalsMap
 ? Array.from(liveSignalsMap.values())
 .filter(s => !s.expiresAt || s.expiresAt > now)
 .sort((a, b) => {
 const cr = (catRank[a.category] || 9) - (catRank[b.category] || 9);
 if (cr !== 0) return cr;
 const ta = a.expiresAt ? a.expiresAt : Number.MAX_SAFE_INTEGER;
 const tb = b.expiresAt ? b.expiresAt : Number.MAX_SAFE_INTEGER;
 if (ta !== tb) return ta - tb;
 return String(a.name || '').localeCompare(String(b.name || ''));
 })
 : [];

 const activeOrganics = Object.values(explorerCache.organics.active || {});
 const currentCartoValue = bodiesList.reduce((acc, b) => acc + (b.estValue || 0), 0);
 const currentBioEstValue = bodiesList.reduce((acc, b) => acc + (b.estBioValue || 0), 0);
 const currentSysExo = summary.exoBySystem[currentSysName] || { count: 0, base: 0, first: 0, effective: 0 };
 const systemUnregistered = computeSystemUnregistered(sysRec, bodiesList);
 const bodyCount = sysRec ? Number(sysRec.bodyCount || 0) : 0;
 const discoveredCount = bodiesList.length;
 const fssProgress = sysRec ? Number(sysRec.fssProgress || 0) : 0;
 const allBodiesFound = !!(sysRec && (sysRec.allBodiesFound || (bodyCount > 0 && (fssProgress >= 100 || discoveredCount >= bodyCount))));
 const accountedCount = allBodiesFound && bodyCount > 0
 ? bodyCount
 : (bodyCount > 0
  ? Math.min(bodyCount, Math.max(discoveredCount, Math.round(bodyCount * (fssProgress / 100))))
  : discoveredCount);
 const unscannedCount = (bodyCount > 0 && !allBodiesFound) ? Math.max(0, bodyCount - accountedCount) : 0;
 const atmoLandableCount = bodiesList.filter(b => b.hasAtmoLandable).length;
 const scanAdviceSuppressed = preChartedCore || ignored;
 const scanAdviceSuppressedReason = ignored ? 'ignored' : (preChartedCore ? 'precharted' : '');

 return {
 ledgerVersion: explorerLedgerVersion,
 historyStats: {
 totalFiles: Object.keys(explorerCache.processedFiles || {}).length,
 totalSystems: summary.totals.totalSystems,
 lastFullSyncMs: explorerCache.lastFullSyncMs || 0
 },
 systemName: sysRec ? sysRec.systemName : (currentSysName || 'UNKNOWN'),
 starPos: sysRec ? (sysRec.starPos || null) : null,
 starClass: sysRec ? sysRec.starClass : '',
 starCategory: getStarFuelCategory(sysRec ? sysRec.starClass : ''),
 isPopulated: inhabited,
 isPreChartedCore: preChartedCore,
 population: sysRec ? Number(sysRec.population || 0) : 0,
 systemUnregistered,
 scanAdviceSuppressed,
 scanAdviceSuppressedReason,
 visitCount: sysRec ? Number(sysRec.visitCount || (sysRec.lastVisited ? 1 : 0)) : 0,
 lastVisited: sysRec ? (sysRec.lastVisited || '') : '',
 lastHonk: sysRec ? (sysRec.lastHonk || null) : null,
 lastScannedBody: sysRec ? (sysRec.lastScannedBody || null) : null,
 systemAllegiance: sysRec ? sysRec.systemAllegiance : '---',
 systemState: sysRec ? sysRec.systemState : 'None',
 systemEconomy: sysRec ? sysRec.systemEconomy : '---',
 systemSecurity: sysRec ? sysRec.systemSecurity : '---',
 cartoStatus: sysRec ? (sysRec.cartoStatus || 'unsold') : 'unsold',
 ignored,
 bodyCount,
 nonBodyCount: sysRec ? Number(sysRec.nonBodyCount || 0) : 0,
 discoveredCount,
 accountedCount,
 unscannedCount,
 atmoLandableCount,
 allBodiesFound,
 fssProgress,
 totalCartoValue: currentCartoValue,
 totalBioValue: currentBioEstValue,
 totalExoLoggedBase: currentSysExo.base,
 totalExoLoggedEffective: currentSysExo.effective,
 totalSystemWorth: currentCartoValue + Math.max(currentBioEstValue, currentSysExo.effective),
 hgePrediction: predictHGEDrop(sysRec ? sysRec.systemAllegiance : '', sysRec ? sysRec.systemState : ''),
 signalCounts: {
  total: signals.length,
  hge: signals.filter(s => s.isHGE).length,
  mats: signals.filter(s => ['HGE', 'ENCODED', 'DEGRADED'].includes(s.category)).length,
  combat: signals.filter(s => ['COMBAT', 'THARGOID'].includes(s.category) || s.isPowerplay).length,
  ax: signals.filter(s => s.category === 'THARGOID').length,
  guardian: signals.filter(s => s.category === 'GUARDIAN').length,
  orbital: signals.filter(s => ['STATION', 'STRONGHOLD', 'MEGASHIP', 'INSTALLATION', 'BEACON', 'CARRIER'].includes(s.category)).length,
  other: signals.filter(s => ['GUARDIAN', 'NSP', 'LORE', 'MISSION', 'OTHER'].includes(s.category)).length
 },
 bodies: bodiesList,
 signals,
 organics: {
 active: activeOrganics,
 completed: summary.completedOrganics.slice(0, 60),
 totalBaseValue: summary.totals.unsoldExoBase,
 totalFirstValue: summary.totals.unsoldExoFirst,
 totalEffectiveValue: summary.totals.unsoldExoEffective
 },
 totals: summary.totals
 };
}

function getSystemDetail(sysName) {
 const sysRec = explorerCache.systems[sysName];
 if (!sysRec) return null;

 const inhabited = isSystemInhabited(sysRec);
 const ignored = !!sysRec.ignored;
 const preChartedCore = isSystemPreChartedCore(sysRec);
 const bodiesList = Object.values(sysRec.bodies || {}).map(b => ({ ...b })).sort((a, b) => (a.bodyId ?? 999) - (b.bodyId ?? 999));
 detectNotableBodies(bodiesList);
 enrichBodiesWithLiveExobio(sysName, bodiesList, inhabited, ignored, preChartedCore);

 const sysOrganics = Object.values(explorerCache.organics.completed || {})
 .filter(o => o.system === sysName)
 .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));

 const exoBase = sysOrganics.reduce((s, o) => s + Number(o.baseValue || 0), 0);
 const exoEff = sysOrganics.reduce((s, o) => s + Number(o.effectiveValue || o.firstValue || o.baseValue || 0), 0);

 return {
 ...sysRec,
 starCategory: getStarFuelCategory(sysRec.starClass || ''),
 isPopulated: inhabited,
 isPreChartedCore: preChartedCore,
 scanAdviceSuppressed: preChartedCore || ignored,
 scanAdviceSuppressedReason: ignored ? 'ignored' : (preChartedCore ? 'precharted' : ''),
 systemUnregistered: computeSystemUnregistered(sysRec, bodiesList),
 bodies: bodiesList,
 organics: sysOrganics,
 discoveredCount: bodiesList.length,
 totalCartoValue: bodiesList.reduce((acc, b) => acc + (b.estValue || 0), 0),
 totalBioValue: bodiesList.reduce((acc, b) => acc + (b.estBioValue || 0), 0),
 totalExoLoggedBase: exoBase,
 totalExoLoggedEffective: exoEff
 };
}

function updateSystemFlags(payload) {
 const sysRec = explorerCache.systems[payload.systemName];
 if (!sysRec) return null;
 if (payload.ignored !== undefined) sysRec.ignored = !!payload.ignored;
 if (['unsold', 'sold', 'lost'].includes(payload.cartoStatus)) {
 sysRec.cartoStatus = payload.cartoStatus;
 sysRec.lastStatusChangeTs = new Date().toISOString();
 }
 saveExplorerCache(true);
 return explorerLedgerVersion;
}

// TODO-007: Bulk Cleanup ("Keep & Clear") for UNSOLD systems
function bulkCleanupUnsoldSystems(keepSystemNames = []) {
 const keepSet = new Set(
 (Array.isArray(keepSystemNames) ? keepSystemNames : [])
 .map(n => String(n || '').trim().toLowerCase())
 .filter(Boolean)
 );

 const nowIso = new Date().toISOString();
 let keptCount = 0;
 let markedSoldCount = 0;

 Object.values(explorerCache.systems || {}).forEach(sys => {
 if (!sys || sys.ignored) return;
 const st = sys.cartoStatus || 'unsold';
 if (st !== 'unsold') return;

 const key = String(sys.systemName || '').trim().toLowerCase();
 if (keepSet.has(key)) {
 keptCount++;
 } else {
 sys.cartoStatus = 'sold';
 sys.lastStatusChangeTs = nowIso;
 markedSoldCount++;
 }
 });

 if (markedSoldCount > 0) {
 saveExplorerCache(true);
 }

 return {
 ok: true,
 keptCount,
 markedSoldCount,
 ledgerVersion: explorerLedgerVersion
 };
}

function markExplorerFileProcessed(fileName, mtimeMs, size) {
 explorerCache.processedFiles[fileName] = { mtimeMs, size };
 saveExplorerCache(false);
}

function getExplorerCache() {
 return explorerCache;
}

function getLedgerVersion() {
 return explorerLedgerVersion;
}

module.exports = {
 getStarFuelCategory,
 getReputationStanding,
 isSystemInhabited,
 isSystemPreChartedCore,
 isBodyDisembarkBlocked,
 isBodyNightSideRequired,
 canBodyHaveFirstFootfall,
 ingestExplorerEventsFromLines,
 syncAllHistoricalJournals,
 getLedgerSummary,
 buildLiveExplorerPayload,
 getSystemDetail,
 updateSystemFlags,
 bulkCleanupUnsoldSystems,
 markExplorerFileProcessed,
 flushExplorerCacheNow,
 getExplorerCache,
 getLedgerVersion
};