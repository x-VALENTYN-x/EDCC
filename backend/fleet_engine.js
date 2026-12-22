// backend/fleet_engine.js
// Automatic Fleet Cache & Loadout Module Parser (userdata/fleet_cache.json)
// CC-24 Overhaul: Landing Pad Sizes (S/M/L), Tactical Shield/Armour/Thrusters/FSD Summaries,
// Top G5 Modules, Passenger Seat Totals, Live Per-Ship Notoriety/Hot Tracking & Raw Loadout for 1-Click EDSY/Coriolis Export

const fs = require('fs');
const { FLEET_CACHE_FILE, getSortedJournalFiles, writeJsonAtomicSync } = require('./storage');

const FLEET_CACHE_VERSION = 7;
const FLEET_SAVE_DEBOUNCE_MS = 1200;
const FLEET_EVENT_REGEX = /"event"\s*:\s*"(Fileheader|Location|FSDJump|CarrierJump|Docked|LoadGame|Loadout|StoredShips|ShipyardSwap|ShipyardSell|ShipyardNew|SetUserShipName|CommitCrime|CrimeConfirm|CrimeBountyPayoff|CrimeFinePayoff|PayBounties|PayFines|PayLegacyFines|Resurrect)"/;

function isLawDisorderJournalVersion(verStr) {
    const m = String(verStr || '').trim().match(/^(\d+)\.(\d+)/);
    if (!m) return false;
    const major = Number(m[1]);
    const minor = Number(m[2]);
    return major > 4 || (major === 4 && minor >= 5);
}

function normalizeFleetLawJurType(rawType, nameHint = '', crimeHint = '') {
    const t = String(rawType || '').toLowerCase();
    if (t === 'power' || t.includes('power')) return 'power';
    if (t === 'pilotsfederation' || t.includes('pilot') || t === 'pfb') return 'pfb';
    if (t === 'faction') return 'faction';
    const comb = `${nameHint} ${crimeHint}`;
    if (/pilots'? ?federation|pfb/i.test(comb)) return 'pfb';
    if (/powerplay/i.test(comb)) return 'power';
    return 'faction';
}

function calcEstimatedNotorietyPips(crimeValue) {
    const v = Math.max(0, Number(crimeValue || 0));
    if (v >= 900000) return 4;
    if (v >= 600000) return 3;
    if (v >= 400000) return 2;
    if (v > 0) return 1;
    return 0;
}

function createEmptyLawLedger() {
    return {
        jurisdictions: {},
        murders: 0,
        notorietyCrimeValue: 0,
        lastCrime: null
    };
}

function ensureShipLawLedger(sh) {
    if (!sh) return null;
    if (!sh.lawLedger || typeof sh.lawLedger !== 'object') {
        sh.lawLedger = createEmptyLawLedger();
    }
    if (!sh.lawLedger.jurisdictions || typeof sh.lawLedger.jurisdictions !== 'object') {
        sh.lawLedger.jurisdictions = {};
    }
    if (typeof sh.lawLedger.notorietyCrimeValue !== 'number' || Number.isNaN(sh.lawLedger.notorietyCrimeValue)) {
        sh.lawLedger.notorietyCrimeValue = 0;
    }
    return sh.lawLedger;
}

function getOrCreateFleetLawJur(ledger, type, name) {
    const cleanType = normalizeFleetLawJurType(type, name);
    const cleanName = String(name || (cleanType === 'pfb' ? "Pilots' Federation" : 'Local')).trim();
    const key = `${cleanType}:${cleanName.toLowerCase()}`;
    if (!ledger.jurisdictions[key]) {
        ledger.jurisdictions[key] = {
            type: cleanType,
            name: cleanName,
            confirmedBounty: 0,
            unconfirmedBounty: 0,
            confirmedFine: 0,
            unconfirmedFine: 0,
            hostile: false,
            lastUpdated: ''
        };
    }
    return ledger.jurisdictions[key];
}

function summarizeShipLawLedger(sh) {
    const ledger = (sh && sh.lawLedger && sh.lawLedger.jurisdictions) ? sh.lawLedger : createEmptyLawLedger();
    const list = Object.values(ledger.jurisdictions || {})
        .map(r => ({
            type: r.type || 'faction',
            name: r.name || 'Local',
            confirmedBounty: Math.max(0, Number(r.confirmedBounty || 0)),
            unconfirmedBounty: Math.max(0, Number(r.unconfirmedBounty || 0)),
            confirmedFine: Math.max(0, Number(r.confirmedFine || 0)),
            unconfirmedFine: Math.max(0, Number(r.unconfirmedFine || 0)),
            hostile: !!r.hostile,
            lastUpdated: r.lastUpdated || ''
        }))
        .filter(r => (r.confirmedBounty + r.unconfirmedBounty + r.confirmedFine + r.unconfirmedFine) > 0)
        .sort((a, b) =>
            (b.confirmedBounty - a.confirmedBounty) ||
            (b.unconfirmedBounty - a.unconfirmedBounty) ||
            ((b.confirmedFine + b.unconfirmedFine) - (a.confirmedFine + a.unconfirmedFine)) ||
            a.name.localeCompare(b.name)
        );

    const totalActiveBounty = list.reduce((s, r) => s + r.confirmedBounty, 0);
    const totalUnconfirmedBounty = list.reduce((s, r) => s + r.unconfirmedBounty, 0);
    const totalActiveFines = list.reduce((s, r) => s + r.confirmedFine + r.unconfirmedFine, 0);
    const notorietyCrimeValue = Math.max(0, Number(ledger.notorietyCrimeValue || 0));
    return {
        activeBounties: list,
        totalActiveBounty,
        totalUnconfirmedBounty,
        totalActiveFines,
        murders: Number(ledger.murders || 0),
        notorietyCrimeValue,
        estimatedNotorietyPips: calcEstimatedNotorietyPips(notorietyCrimeValue),
        lastCrime: ledger.lastCrime || null
    };
}

const SHIP_TYPE_NAMES = {
    'explorer_nx': 'Caspian Explorer',
    'mandalay': 'Mandalay',
    'python_nx': 'Python Mk II',
    'type8': 'Type-8 Transporter',
    'cobramkv': 'Cobra Mk V',
    'corsair': 'Corsair',
    'panthermkii': 'Panther Clipper Mk II',
    'kestrel': 'Kestrel',
    'copperhead': 'Copperhead',
    'lynx_highliner': 'Lynx Highliner',
    'mediumtransport01': 'Lynx Highliner',
    'lakonminer': 'Type-11 Prospector',
    'smallcombat01_nx': 'Kestrel Mk II',
    'anaconda': 'Anaconda',
    'anaconda_mkii': 'Anaconda Mk II',
    'federation_corvette': 'Federal Corvette',
    'cutter': 'Imperial Cutter',
    'empire_cutter': 'Imperial Cutter',
    'empire_courier': 'Imperial Courier',
    'empire_trader': 'Imperial Clipper',
    'empire_eagle': 'Imperial Eagle',
    'ferdelance': 'Fer-de-Lance',
    'krait_mkii': 'Krait Mk II',
    'krait_light': 'Krait Phantom',
    'asp': 'Asp Explorer',
    'asp_scout': 'Asp Scout',
    'diamondbackxl': 'Diamondback Explorer',
    'diamondback': 'Diamondback Scout',
    'belugaliner': 'Beluga Liner',
    'orca': 'Orca',
    'dolphin': 'Dolphin',
    'type9': 'Type-9 Heavy',
    'type9_military': 'Type-10 Defender',
    'type7': 'Type-7 Transporter',
    'type6': 'Type-6 Transporter',
    'federation_dropship': 'Federal Dropship',
    'federation_dropship_mkii': 'Federal Assault Ship',
    'federation_gunship': 'Federal Gunship',
    'independant_trader': 'Keelback',
    'typex': 'Alliance Chieftain',
    'typex_2': 'Alliance Crusader',
    'typex_3': 'Alliance Challenger',
    'mamba': 'Mamba',
    'vulture': 'Vulture',
    'viper': 'Viper Mk III',
    'viper_mkiv': 'Viper Mk IV',
    'cobramkiii': 'Cobra Mk III',
    'cobramkiv': 'Cobra Mk IV',
    'sidewinder': 'Sidewinder',
    'eagle': 'Eagle',
    'hauler': 'Hauler',
    'adder': 'Adder'
};

const SHIP_PAD_SIZES = {
    // Small (S)
    'sidewinder': 'S', 'eagle': 'S', 'empire_eagle': 'S', 'hauler': 'S', 'adder': 'S',
    'viper': 'S', 'viper_mkiv': 'S', 'cobramkiii': 'S', 'cobramkiv': 'S', 'cobramkv': 'S',
    'diamondback': 'S', 'diamondbackxl': 'S', 'empire_courier': 'S', 'vulture': 'S', 'dolphin': 'S', 'smallcombat01_nx': 'S', 'kestrel': 'S',
    // Medium (M)
    'type6': 'M', 'independant_trader': 'M', 'asp': 'M', 'asp_scout': 'M',
    'federation_dropship': 'M', 'federation_dropship_mkii': 'M', 'federation_gunship': 'M',
    'typex': 'M', 'typex_2': 'M', 'typex_3': 'M',
    'krait_mkii': 'M', 'krait_light': 'M', 'python': 'M', 'python_nx': 'M',
    'ferdelance': 'M', 'mamba': 'M', 'type8': 'M', 'mandalay': 'M', 'corsair': 'M',
    'mediumtransport01': 'M', 'lynx_highliner': 'M', 'lakonminer': 'M', 'copperhead': 'M',
    // Large (L)
    'type7': 'L', 'empire_trader': 'L', 'orca': 'L', 'belugaliner': 'L',
    'type9': 'L', 'type9_military': 'L', 'anaconda': 'L', 'anaconda_mkii': 'L',
    'federation_corvette': 'L', 'cutter': 'L', 'empire_cutter': 'L',
    'panthermkii': 'L', 'explorer_nx': 'L'
};

const PASSENGER_CABIN_CAPS = {
    2: { 1: 2 },
    3: { 1: 4, 2: 3 },
    4: { 1: 8, 2: 6, 3: 3 },
    5: { 1: 16, 2: 10, 3: 6, 4: 4 },
    6: { 1: 32, 2: 16, 3: 12, 4: 8 },
    7: { 1: 64, 2: 32, 3: 24, 4: 16 }
};

function resolveShipPadSize(rawType, modelName = '') {
    const k = String(rawType || '').toLowerCase().trim();
    if (k && SHIP_PAD_SIZES[k]) return SHIP_PAD_SIZES[k];
    const m = String(modelName || '').toLowerCase();
    if (/sidewinder|eagle|hauler|adder|viper|cobra|diamondback|courier|vulture|dolphin|kestrel/.test(m)) return 'S';
    if (/anaconda|corvette|cutter|clipper|beluga|orca|type-?7|type-?9|type-?10|panther|caspian/.test(m)) return 'L';
    if (/python|krait|mandalay|corsair|copperhead|lynx|type-?11|prospector|fer-de-lance|mamba|chieftain|challenger|crusader|dropship|assault|gunship|keelback|asp|type-?6|type-?8/.test(m)) return 'M';
    return '?';
}

function formatShipDisplayName(rawType, localised) {
    if (localised && !String(localised).startsWith('$')) return localised;
    const key = String(rawType || '').toLowerCase();
    if (SHIP_TYPE_NAMES[key]) return SHIP_TYPE_NAMES[key];
    return String(rawType || 'Unknown Ship').replace(/_/g, ' ');
}

function normalizeModuleName(item) {
    if (!item) return 'Unknown Module';
    const raw = String(item).toLowerCase();
    let name = 'Module';
    if (raw.includes('hyperdrive_overcharge') && raw.includes('mkii')) name = 'FSD (SCO Mk II)';
    else if (raw.includes('hyperdrive_overcharge')) name = 'FSD (SCO)';
    else if (raw.includes('hyperdrive')) name = 'Frame Shift Drive';
    else if (raw.includes('guardianfsdbooster')) name = 'Guardian FSD Booster';
    else if (raw.includes('guardianshieldreinforcement')) name = 'Guardian Shield Reinforcement';
    else if (raw.includes('guardianhullreinforcement')) name = 'Guardian Hull Reinforcement';
    else if (raw.includes('guardianmodulereinforcement')) name = 'Guardian Module Reinforcement';
    else if (raw.includes('powerplant')) name = 'Power Plant';
    else if (raw.includes('engine') && raw.includes('mkii')) name = 'Thrusters (Mk II)';
    else if (raw.includes('engine')) name = 'Thrusters';
    else if (raw.includes('lifesupport')) name = 'Life Support';
    else if (raw.includes('powerdistributor')) name = 'Power Distributor';
    else if (raw.includes('sensors') || raw.includes('radar')) name = 'Sensors';
    else if (raw.includes('fueltank')) name = 'Fuel Tank';
    else if (raw.includes('shieldgenerator')) {
        if (raw.includes('fast')) name = 'Bi-Weave Shield';
        else if (raw.includes('strong')) name = 'Prismatic Shield';
        else name = 'Shield Generator';
    } else if (raw.includes('passengercompartment') || raw.includes('passengercabin')) name = 'Passenger Cabin';
    else if (raw.includes('largecargorack')) name = 'Large Cargo Rack';
    else if (raw.includes('cargorack')) name = 'Cargo Rack';
    else if (raw.includes('fuelscoop')) name = 'Fuel Scoop';
    else if (raw.includes('refinery')) name = 'Refinery';
    else if (raw.includes('fighterbaymk2')) name = 'Fighter Hangar Mk II';
    else if (raw.includes('fighterbay')) name = 'Fighter Hangar';
    else if (raw.includes('buggybay')) name = 'Planetary Vehicle Hangar';
    else if (raw.includes('shieldcellbank')) name = 'Shield Cell Bank';
    else if (raw.includes('hullreinforcement')) name = 'Hull Reinforcement';
    else if (raw.includes('modulereinforcement')) name = 'Module Reinforcement';
    else if (raw.includes('repairer')) name = 'AFMU';
    else if (raw.includes('dronecontrol_repair')) name = 'Repair Limpet Controller';
    else if (raw.includes('dronecontrol_collection')) name = 'Collector Limpet Controller';
    else if (raw.includes('dronecontrol_prospector')) name = 'Prospector Limpet Controller';
    else if (raw.includes('multidronecontrol')) name = 'Multi-Limpet Controller';
    else if (raw.includes('supercruiseassist')) name = 'Supercruise Assist';
    else if (raw.includes('dockingcomputer_advanced')) name = 'Advanced Docking Computer';
    else if (raw.includes('dockingcomputer')) name = 'Docking Computer';
    else if (raw.includes('detailedsurfacescanner')) name = 'Detailed Surface Scanner';
    else if (raw.includes('planetapproachsuite')) name = 'Planetary Approach Suite';
    else if (raw.includes('shieldbooster')) name = 'Shield Booster';
    else if (raw.includes('heatsink')) name = 'Heat Sink Launcher';
    else if (raw.includes('chaff')) name = 'Chaff Launcher';
    else if (raw.includes('pointdefence')) name = 'Point Defence';
    else if (raw.includes('multicannon')) name = 'Multi-Cannon';
    else if (raw.includes('pulselaserburst')) name = 'Burst Laser';
    else if (raw.includes('pulselaser')) name = 'Pulse Laser';
    else if (raw.includes('beamlaser')) name = 'Beam Laser';
    else if (raw.includes('railgun')) name = 'Rail Gun';
    else if (raw.includes('plasmaaccelerator')) name = 'Plasma Accelerator';
    else if (raw.includes('slugshot')) name = 'Frag Cannon';
    else if (raw.includes('armour_grade1')) name = 'Lightweight Alloy';
    else if (raw.includes('armour_grade2')) name = 'Reinforced Alloy';
    else if (raw.includes('armour_grade3')) name = 'Military Grade Composite';
    else if (raw.includes('armour_mirrored')) name = 'Mirrored Surface Composite';
    else if (raw.includes('armour_reactive')) name = 'Reactive Surface Composite';
    else name = raw.replace(/^int_/, '').replace(/^hpt_/, '').replace(/_/g, ' ').toUpperCase();

    let prefix = '';
    const sizeMatch = raw.match(/size(\d+)/);
    const classMatch = raw.match(/class(\d+)/);

    if (raw.includes('hpt_') && !raw.includes('tiny') && !raw.includes('size0')) {
        const wSize = raw.includes('small') ? '1' : raw.includes('medium') ? '2' : raw.includes('large') ? '3' : raw.includes('huge') ? '4' : '';
        const mount = raw.includes('fixed') ? 'F' : raw.includes('gimbal') ? 'G' : raw.includes('turret') ? 'T' : '';
        if (wSize || mount) prefix = `${wSize}${mount} `;
    } else if (sizeMatch) {
        const size = sizeMatch[1];
        let rating = '';
        if (classMatch) {
            const ratings = { 1: 'E', 2: 'D', 3: 'C', 4: 'B', 5: 'A' };
            rating = ratings[parseInt(classMatch[1], 10)] || classMatch[1];
        }
        prefix = `${size}${rating} `;
    }
    return (prefix + name).trim();
}

function parseLoadoutModules(modulesArr) {
    const out = {
        armour: [], hardpoints: [], utility: [], core: [], internal: [], military: [],
        engCount: 0, g5Count: 0, maxGrade: 0,
        shieldSummary: 'Shieldless', armourSummary: 'Lightweight', thrustersSummary: '', fsdSummary: '',
        passengerSeats: 0, hasScoop: false, hasBooster: false, hasSrv: false, hasSlf: false,
        keyG5Modules: []
    };
    if (!Array.isArray(modulesArr)) return out;

    const skipSlots = /paintjob|decal|shipname|shipid|shipkit|weaponcolour|enginecolour|vesselvoice|cockpit|cargohatch|bobble|stringlights|spoiler|wings|bumper|tail/i;
    const g5Candidates = [];

    modulesArr.forEach(mod => {
        if (!mod || !mod.Slot || skipSlots.test(mod.Slot)) return;
        let eng = null;
        let lvl = 0;
        if (mod.Engineering) {
            lvl = Number(mod.Engineering.Level || 0);
            const expRaw = mod.Engineering.ExperimentalEffect_Localised || mod.Engineering.ExperimentalEffect || '';
            const cleanExp = String(expRaw).startsWith('$')
                ? String(mod.Engineering.ExperimentalEffect || '').replace(/^special_/, '').replace(/_/g, ' ')
                : expRaw;
            eng = {
                blueprint: String(mod.Engineering.BlueprintName || '').replace(/_/g, ' '),
                grade: lvl > 0 ? `G${lvl}` : '',
                experimental: cleanExp
            };
            out.engCount++;
            if (lvl >= 5) out.g5Count++;
            if (lvl > out.maxGrade) out.maxGrade = lvl;
        }
        const niceName = normalizeModuleName(mod.Item);
        const modObj = {
            slot: mod.Slot,
            name: niceName,
            symbol: mod.Item,
            on: mod.On !== false,
            priority: mod.Priority ?? 0,
            eng
        };

        const rawItem = String(mod.Item || '').toLowerCase();
        const slot = mod.Slot.toLowerCase();

        // Tactical summary extraction
        if (rawItem.includes('shieldgenerator')) {
            out.shieldSummary = niceName.replace(/ Generator$/i, '');
        }
        if (slot.includes('armour')) {
            if (rawItem.includes('reactive')) out.armourSummary = 'Reactive';
            else if (rawItem.includes('mirrored')) out.armourSummary = 'Mirrored';
            else if (rawItem.includes('grade3')) out.armourSummary = 'Military';
            else if (rawItem.includes('grade2')) out.armourSummary = 'Reinforced';
            else out.armourSummary = 'Lightweight';
        }
        if (slot.includes('mainengines')) out.thrustersSummary = niceName;
        if (slot.includes('frameshiftdrive')) out.fsdSummary = niceName;
        if (rawItem.includes('fuelscoop')) out.hasScoop = true;
        if (rawItem.includes('guardianfsdbooster')) out.hasBooster = true;
        if (rawItem.includes('buggybay')) out.hasSrv = true;
        if (rawItem.includes('fighterbay')) out.hasSlf = true;
        if (rawItem.includes('passengercompartment') || rawItem.includes('passengercabin')) {
            const pm = rawItem.match(/size(\d+)_class(\d+)/);
            if (pm) {
                const sz = Number(pm[1]), cls = Number(pm[2]);
                out.passengerSeats += (PASSENGER_CABIN_CAPS[sz] && PASSENGER_CABIN_CAPS[sz][cls]) || Math.pow(2, Math.max(1, sz - 1));
            }
        }

        if (lvl >= 5) {
            const prio = slot.includes('frameshiftdrive') ? 1
                : (slot.includes('mainengines') ? 2
                : (rawItem.includes('shieldgenerator') ? 3
                : (slot.includes('powerplant') ? 4
                : (slot.includes('powerdistributor') ? 5
                : (slot.includes('armour') ? 6 : 10)))));
            g5Candidates.push({ prio, label: niceName });
        }

        if (slot.includes('armour')) out.armour.push(modObj);
        else if (slot.includes('tinyhardpoint')) out.utility.push(modObj);
        else if (slot.includes('hardpoint')) out.hardpoints.push(modObj);
        else if (slot.includes('powerplant') || slot.includes('mainengines') || slot.includes('frameshiftdrive') || slot.includes('lifesupport') || slot.includes('powerdistributor') || slot.includes('radar') || slot.includes('fueltank')) out.core.push(modObj);
        else if (slot.includes('military')) out.military.push(modObj);
        else if (slot.includes('slot') || slot.includes('planetaryapproachsuite')) out.internal.push(modObj);
    });

    g5Candidates.sort((a, b) => a.prio - b.prio);
    const uniqG5 = [];
    g5Candidates.forEach(c => {
        if (!uniqG5.includes(c.label) && uniqG5.length < 4) uniqG5.push(c.label);
    });
    out.keyG5Modules = uniqG5;

    return out;
}

function buildCompactRawLoadout(ev) {
    if (!ev || !Array.isArray(ev.Modules)) return null;
    const cosmeticRe = /paintjob|decal|shipname|shipid|shipkit|weaponcolour|enginecolour|vesselvoice|bobble|stringlights|spoiler|wings|bumper|tail/i;
    return {
        timestamp: ev.timestamp || new Date().toISOString(),
        event: 'Loadout',
        Ship: ev.Ship,
        ShipID: ev.ShipID,
        ShipName: ev.ShipName || '',
        ShipIdent: ev.ShipIdent || '',
        HullValue: ev.HullValue,
        ModulesValue: ev.ModulesValue,
        HullHealth: ev.HullHealth,
        UnladenMass: ev.UnladenMass,
        CargoCapacity: ev.CargoCapacity,
        MaxJumpRange: ev.MaxJumpRange,
        FuelCapacity: ev.FuelCapacity,
        Rebuy: ev.Rebuy,
        Modules: ev.Modules.filter(m => m && m.Slot && !cosmeticRe.test(m.Slot))
    };
}

function createEmptyFleetCache() {
    return {
        version: FLEET_CACHE_VERSION,
        processedFiles: {},
        lawCursor: {},
        activeShipId: null,
        lastSyncMs: 0,
        ships: {}
    };
}

function loadFleetCache() {
    try {
        if (fs.existsSync(FLEET_CACHE_FILE)) {
            const raw = fs.readFileSync(FLEET_CACHE_FILE, 'utf8');
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && parsed.version === FLEET_CACHE_VERSION && parsed.ships) {
                return {
                    ...createEmptyFleetCache(),
                    ...parsed,
                    processedFiles: parsed.processedFiles || {},
                    lawCursor: parsed.lawCursor || {},
                    ships: parsed.ships || {}
                };
            }
        }
    } catch (err) {
        console.error('[FLEET CACHE] Read error:', err.message);
    }
    return createEmptyFleetCache();
}

let fleetCache = loadFleetCache();
let fleetSaveTimer = null;
let fleetSaveDirty = false;

function flushFleetCacheNow() {
    if (fleetSaveTimer) {
        clearTimeout(fleetSaveTimer);
        fleetSaveTimer = null;
    }
    if (!fleetSaveDirty) return;
    fleetSaveDirty = false;
    try {
        writeJsonAtomicSync(FLEET_CACHE_FILE, JSON.stringify(fleetCache));
    } catch (err) {
        fleetSaveDirty = true;
        console.error('[FLEET CACHE] Save error:', err.message);
    }
}

function saveFleetCache(immediate = false) {
    fleetSaveDirty = true;
    if (immediate) {
        flushFleetCacheNow();
        return;
    }
    if (fleetSaveTimer) clearTimeout(fleetSaveTimer);
    fleetSaveTimer = setTimeout(flushFleetCacheNow, FLEET_SAVE_DEBOUNCE_MS);
}

function isNonShipVehicle(shipType, shipId) {
    const idNum = Number(shipId);
    if (!Number.isNaN(idNum) && idNum >= 4000000000) return true;
    const t = String(shipType || '').toLowerCase();
    return /suit|testbuggy|combat_multicrew_srv|_srv|fighter|taxi|shuttle/i.test(t);
}

function ensureFleetShip(shipId) {
    if (shipId === undefined || shipId === null) return null;
    const key = String(shipId);
    if (!fleetCache.ships[key]) {
        fleetCache.ships[key] = {
            shipId: Number(shipId),
            shipType: '',
            model: 'Unknown Ship',
            padSize: '?',
            name: '',
            ident: '',
            starSystem: '',
            stationName: '',
            value: 0,
            rebuy: 0,
            maxJumpRange: 0,
            unladenMass: 0,
            cargoCapacity: 0,
            passengerSeats: 0,
            fuelMain: 0,
            hot: false,
            notoriety: 0,
            inTransit: false,
            sold: false,
            engStatus: 'None',
            engCount: 0,
            g5Count: 0,
            shieldSummary: '',
            armourSummary: '',
            thrustersSummary: '',
            fsdSummary: '',
            keyG5Modules: [],
            hasScoop: false,
            hasBooster: false,
            hasSrv: false,
            hasSlf: false,
            armour: [],
            hardpoints: [],
            utility: [],
            core: [],
            internal: [],
            military: [],
            rawLoadout: null,
            lawLedger: createEmptyLawLedger(),
            lastUpdated: ''
        };
    }
    return fleetCache.ships[key];
}

function ingestFleetEventsFromLines(lines, fileName = '') {
    let curSys = '';
    let curStation = '';
    let curFaction = '';
    let is45Journal = false;
    let curShipId = fleetCache.activeShipId;
    if (!fleetCache.lawCursor || typeof fleetCache.lawCursor !== 'object') {
        fleetCache.lawCursor = {};
    }
    const prevLawLine = fileName ? (fleetCache.lawCursor[fileName] ?? -1) : -1;
    let lastProcessedLine = prevLawLine;

    const beforeState = JSON.stringify({
        activeShipId: fleetCache.activeShipId,
        ships: fleetCache.ships
    });

    const getLawTargetShip = () => {
        const sid = (curShipId !== null && curShipId !== undefined) ? curShipId : fleetCache.activeShipId;
        if (sid === null || sid === undefined) return null;
        return fleetCache.ships[String(sid)] || null;
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line || !line.trim()) continue;
        if (!FLEET_EVENT_REGEX.test(line)) {
            if (i > lastProcessedLine) lastProcessedLine = i;
            continue;
        }
        let ev;
        try { ev = JSON.parse(line); } catch (e) { continue; }
        if (i > lastProcessedLine) lastProcessedLine = i;
        const type = ev.event;
        const ts = ev.timestamp || '';

        switch (type) {
            case 'Fileheader':
                if (isLawDisorderJournalVersion(ev.gameversion)) is45Journal = true;
                break;
            case 'Location':
            case 'FSDJump':
            case 'CarrierJump':
                if (ev.StarSystem) curSys = ev.StarSystem;
                curStation = ev.StationName || '';
                if (ev.SystemFaction && ev.SystemFaction.Name) curFaction = ev.SystemFaction.Name;
                if (fleetCache.activeShipId !== null && fleetCache.ships[String(fleetCache.activeShipId)]) {
                    const act = fleetCache.ships[String(fleetCache.activeShipId)];
                    if (curSys) act.starSystem = curSys;
                    if (curStation) act.stationName = curStation;
                }
                break;

            case 'Docked':
                if (ev.StarSystem) curSys = ev.StarSystem;
                if (ev.StationName) curStation = ev.StationName;
                if (fleetCache.activeShipId !== null && fleetCache.ships[String(fleetCache.activeShipId)]) {
                    const act = fleetCache.ships[String(fleetCache.activeShipId)];
                    if (curSys) act.starSystem = curSys;
                    if (curStation) act.stationName = curStation;
                }
                break;

            case 'LoadGame': {
                if (isLawDisorderJournalVersion(ev.gameversion)) is45Journal = true;
                if (ev.ShipID === undefined || isNonShipVehicle(ev.Ship, ev.ShipID)) break;
                const sh = ensureFleetShip(ev.ShipID);
                if (!sh) break;
                curShipId = Number(ev.ShipID);
                fleetCache.activeShipId = Number(ev.ShipID);
                sh.sold = false;
                if (ev.Ship) sh.shipType = ev.Ship;
                sh.model = formatShipDisplayName(ev.Ship || sh.shipType, ev.Ship_Localised);
                sh.padSize = resolveShipPadSize(sh.shipType, sh.model);
                if (ev.ShipName) sh.name = ev.ShipName;
                if (ev.ShipIdent) sh.ident = ev.ShipIdent;
                if (ev.ShipNotoriety !== undefined) sh.notoriety = Number(ev.ShipNotoriety);
                else if (ev.Notoriety !== undefined) sh.notoriety = Number(ev.Notoriety);
                if (curSys) sh.starSystem = curSys;
                if (curStation) sh.stationName = curStation;
                if (ts > (sh.lastUpdated || '')) sh.lastUpdated = ts;
                break;
            }

            case 'Loadout': {
                if (ev.ShipID === undefined || isNonShipVehicle(ev.Ship, ev.ShipID)) break;
                const sh = ensureFleetShip(ev.ShipID);
                if (!sh) break;
                curShipId = Number(ev.ShipID);
                fleetCache.activeShipId = Number(ev.ShipID);
                sh.sold = false;
                if (ev.Ship) sh.shipType = ev.Ship;
                if (!sh.model || sh.model === 'Unknown Ship' || sh.model.includes('_')) {
                    sh.model = formatShipDisplayName(ev.Ship || sh.shipType, null);
                }
                sh.padSize = resolveShipPadSize(sh.shipType, sh.model);
                if (ev.ShipName) sh.name = ev.ShipName;
                if (ev.ShipIdent) sh.ident = ev.ShipIdent;
                if (ev.HullValue !== undefined || ev.ModulesValue !== undefined) {
                    sh.value = Number(ev.HullValue || 0) + Number(ev.ModulesValue || 0);
                }
                if (ev.Rebuy !== undefined) sh.rebuy = Number(ev.Rebuy);
                if (ev.MaxJumpRange !== undefined) sh.maxJumpRange = Number(Number(ev.MaxJumpRange).toFixed(2));
                if (ev.UnladenMass !== undefined) sh.unladenMass = Math.round(Number(ev.UnladenMass));
                if (ev.CargoCapacity !== undefined) sh.cargoCapacity = Number(ev.CargoCapacity);
                if (ev.FuelCapacity && ev.FuelCapacity.Main !== undefined) sh.fuelMain = Number(ev.FuelCapacity.Main);
                if (ev.Hot !== undefined) sh.hot = !!ev.Hot;
                if (ev.ShipNotoriety !== undefined) sh.notoriety = Number(ev.ShipNotoriety);
                else if (ev.Notoriety !== undefined) sh.notoriety = Number(ev.Notoriety);
                if (curSys) sh.starSystem = curSys;
                if (curStation) sh.stationName = curStation;

                if (Array.isArray(ev.Modules)) {
                    const mods = parseLoadoutModules(ev.Modules);
                    sh.armour = mods.armour;
                    sh.hardpoints = mods.hardpoints;
                    sh.utility = mods.utility;
                    sh.core = mods.core;
                    sh.internal = mods.internal;
                    sh.military = mods.military;
                    sh.engCount = mods.engCount;
                    sh.g5Count = mods.g5Count;
                    sh.engStatus = mods.maxGrade >= 5 ? 'G5' : (mods.engCount > 0 ? 'Partial' : 'None');
                    sh.shieldSummary = mods.shieldSummary;
                    sh.armourSummary = mods.armourSummary;
                    sh.thrustersSummary = mods.thrustersSummary;
                    sh.fsdSummary = mods.fsdSummary;
                    sh.passengerSeats = mods.passengerSeats;
                    sh.keyG5Modules = mods.keyG5Modules;
                    sh.hasScoop = mods.hasScoop;
                    sh.hasBooster = mods.hasBooster;
                    sh.hasSrv = mods.hasSrv;
                    sh.hasSlf = mods.hasSlf;
                    sh.rawLoadout = buildCompactRawLoadout(ev);
                }
                if (ts > (sh.lastUpdated || '')) sh.lastUpdated = ts;
                break;
            }

            case 'StoredShips': {
                const hereSys = ev.StarSystem || curSys;
                const hereStation = ev.StationName || curStation;
                const seenIds = new Set();
                if (fleetCache.activeShipId !== null) seenIds.add(Number(fleetCache.activeShipId));

                (ev.ShipsHere || []).forEach(item => {
                    const sh = ensureFleetShip(item.ShipID);
                    if (!sh) return;
                    seenIds.add(Number(item.ShipID));
                    sh.sold = false;
                    if (item.ShipType) sh.shipType = item.ShipType;
                    sh.model = formatShipDisplayName(item.ShipType || sh.shipType, item.ShipType_Localised);
                    sh.padSize = resolveShipPadSize(sh.shipType, sh.model);
                    if (item.Name) sh.name = item.Name;
                    sh.starSystem = hereSys;
                    sh.stationName = hereStation;
                    if (item.Value !== undefined) sh.value = Number(item.Value);
                    sh.hot = !!item.Hot || summarizeShipLawLedger(sh).totalActiveBounty > 0;
                    sh.inTransit = false;
                    if (item.ShipNotoriety !== undefined) sh.notoriety = Number(item.ShipNotoriety);
                    else if (item.Notoriety !== undefined) sh.notoriety = Number(item.Notoriety);
                    if (ts > (sh.lastUpdated || '')) sh.lastUpdated = ts;
                });

                (ev.ShipsRemote || []).forEach(item => {
                    const sh = ensureFleetShip(item.ShipID);
                    if (!sh) return;
                    seenIds.add(Number(item.ShipID));
                    sh.sold = false;
                    if (item.ShipType) sh.shipType = item.ShipType;
                    sh.model = formatShipDisplayName(item.ShipType || sh.shipType, item.ShipType_Localised);
                    sh.padSize = resolveShipPadSize(sh.shipType, sh.model);
                    if (item.Name) sh.name = item.Name;
                    sh.starSystem = item.StarSystem || (item.InTransit ? 'In Transit' : sh.starSystem);
                    if (item.StarSystem && item.StarSystem !== hereSys) sh.stationName = '';
                    if (item.Value !== undefined) sh.value = Number(item.Value);
                    sh.hot = !!item.Hot || summarizeShipLawLedger(sh).totalActiveBounty > 0;
                    sh.inTransit = !!item.InTransit;
                    if (item.ShipNotoriety !== undefined) sh.notoriety = Number(item.ShipNotoriety);
                    else if (item.Notoriety !== undefined) sh.notoriety = Number(item.Notoriety);
                    if (ts > (sh.lastUpdated || '')) sh.lastUpdated = ts;
                });

                Object.values(fleetCache.ships).forEach(s => {
                    if (!seenIds.has(Number(s.shipId)) && (ts >= (s.lastUpdated || ''))) {
                        s.sold = true;
                    }
                });
                break;
            }

            case 'ShipyardSwap': {
                if (ev.ShipID !== undefined) {
                    curShipId = Number(ev.ShipID);
                    fleetCache.activeShipId = Number(ev.ShipID);
                    const sh = ensureFleetShip(ev.ShipID);
                    if (sh) {
                        sh.sold = false;
                        if (ev.ShipType) sh.shipType = ev.ShipType;
                        sh.model = formatShipDisplayName(ev.ShipType || sh.shipType, ev.ShipType_Localised);
                        sh.padSize = resolveShipPadSize(sh.shipType, sh.model);
                        if (curSys) sh.starSystem = curSys;
                        if (curStation) sh.stationName = curStation;
                        if (ts > (sh.lastUpdated || '')) sh.lastUpdated = ts;
                    }
                }
                if (ev.SellShipID !== undefined && fleetCache.ships[String(ev.SellShipID)]) {
                    fleetCache.ships[String(ev.SellShipID)].sold = true;
                }
                break;
            }

            case 'ShipyardSell': {
                if (ev.SellShipID !== undefined && fleetCache.ships[String(ev.SellShipID)]) {
                    fleetCache.ships[String(ev.SellShipID)].sold = true;
                }
                break;
            }

            case 'ShipyardNew': {
                if (ev.NewShipID !== undefined) {
                    curShipId = Number(ev.NewShipID);
                    fleetCache.activeShipId = Number(ev.NewShipID);
                    const sh = ensureFleetShip(ev.NewShipID);
                    if (sh) {
                        sh.sold = false;
                        sh.shipType = ev.ShipType || '';
                        sh.model = formatShipDisplayName(ev.ShipType, ev.ShipType_Localised);
                        sh.padSize = resolveShipPadSize(sh.shipType, sh.model);
                        if (curSys) sh.starSystem = curSys;
                        if (curStation) sh.stationName = curStation;
                        if (ts > (sh.lastUpdated || '')) sh.lastUpdated = ts;
                    }
                }
                break;
            }

            case 'SetUserShipName': {
                if (ev.ShipID !== undefined) {
                    const sh = ensureFleetShip(ev.ShipID);
                    if (sh) {
                        if (ev.UserShipName) sh.name = ev.UserShipName;
                        if (ev.UserShipId) sh.ident = ev.UserShipId;
                        if (ts > (sh.lastUpdated || '')) sh.lastUpdated = ts;
                    }
                }
                break;
            }

            case 'CommitCrime': {
                if (Array.isArray(ev.Jurisdictions)) is45Journal = true;
                const act = getLawTargetShip();
                if (!act) break;
                if (ev.ShipNotoriety !== undefined) act.notoriety = Number(ev.ShipNotoriety);
                else if (ev.Notoriety !== undefined) act.notoriety = Number(ev.Notoriety);
                if (!is45Journal || i <= prevLawLine) break;

                const ledger = ensureShipLawLedger(act);
                const cType = String(ev.CrimeType || 'Crime');
                const victim = String(ev.Victim_Localised || ev.Victim || '').trim();
                if (/murder/i.test(cType)) ledger.murders = Number(ledger.murders || 0) + 1;

                if (Array.isArray(ev.Jurisdictions) && ev.Jurisdictions.length > 0) {
                    let totBnt = 0;
                    let totFine = 0;
                    let anyConfirmed = false;
                    const names = [];
                    const jurSummary = [];

                    ev.Jurisdictions.forEach(jItem => {
                        if (!jItem) return;
                        const jType = normalizeFleetLawJurType(jItem.Type, jItem.Name, cType);
                        const jName = String(jItem.Name || (jType === 'pfb' ? "Pilots' Federation" : (curFaction || 'Local'))).trim();
                        const bnt = Number(jItem.Bounty || 0);
                        const fine = Number(jItem.Fine || 0);
                        const confirmed = jItem.Confirmed !== false;
                        if (confirmed) anyConfirmed = true;
                        totBnt += bnt;
                        totFine += fine;
                        if (jName && !names.includes(jName)) names.push(jName);
                        jurSummary.push({ type: jType, name: jName, bounty: bnt, fine, confirmed, hostile: !!jItem.Hostile });

                        const rec = getOrCreateFleetLawJur(ledger, jType, jName);
                        if (bnt > 0) {
                            if (confirmed) {
                                rec.confirmedBounty += bnt;
                                ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + bnt;
                                act.hot = true;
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
                        if (ts) rec.lastUpdated = ts;
                    });

                    ledger.lastCrime = {
                        type: cType,
                        victim,
                        faction: names.join(' / ') || (curFaction || 'Local'),
                        bounty: totBnt,
                        fine: totFine,
                        confirmed: anyConfirmed,
                        jurisdictions: jurSummary,
                        timestamp: ts
                    };
                } else {
                    const bnt = Number(ev.Bounty || 0);
                    const fine = Number(ev.Fine || 0);
                    const fac = String(ev.Faction || curFaction || 'Local');
                    const jType = ev.Power ? 'power' : normalizeFleetLawJurType('', fac, cType);
                    const rec = getOrCreateFleetLawJur(ledger, jType, fac);
                    if (bnt > 0) {
                        rec.confirmedBounty += bnt;
                        ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + bnt;
                        act.hot = true;
                    }
                    if (fine > 0) {
                        rec.confirmedFine += fine;
                        ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + fine;
                    }
                    if (ts) rec.lastUpdated = ts;
                    ledger.lastCrime = {
                        type: cType,
                        victim,
                        faction: fac,
                        bounty: bnt,
                        fine,
                        confirmed: true,
                        jurisdictions: [{ type: jType, name: fac, bounty: bnt, fine, confirmed: true }],
                        timestamp: ts
                    };
                }
                break;
            }

            case 'CrimeConfirm': {
                is45Journal = true;
                const act = getLawTargetShip();
                if (!act) break;
                if (ev.ShipNotoriety !== undefined) act.notoriety = Number(ev.ShipNotoriety);
                else if (ev.Notoriety !== undefined) act.notoriety = Number(ev.Notoriety);
                if (i <= prevLawLine) break;

                const ledger = ensureShipLawLedger(act);
                if (Array.isArray(ev.Jurisdictions)) {
                    ev.Jurisdictions.forEach(jItem => {
                        if (!jItem) return;
                        const jType = normalizeFleetLawJurType(jItem.Type, jItem.Name);
                        const jName = String(jItem.Name || (jType === 'pfb' ? "Pilots' Federation" : (curFaction || 'Local'))).trim();
                        const cBnt = Number(jItem.ConfirmedBounty || jItem.Bounty || 0);
                        const cFine = Number(jItem.ConfirmedFine || jItem.Fine || 0);
                        const rec = getOrCreateFleetLawJur(ledger, jType, jName);
                        if (cBnt > 0) {
                            rec.confirmedBounty += cBnt;
                            rec.unconfirmedBounty = Math.max(0, rec.unconfirmedBounty - cBnt);
                            ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + cBnt;
                            act.hot = true;
                        }
                        if (cFine > 0) {
                            rec.confirmedFine += cFine;
                            rec.unconfirmedFine = Math.max(0, rec.unconfirmedFine - cFine);
                            ledger.notorietyCrimeValue = Number(ledger.notorietyCrimeValue || 0) + cFine;
                        }
                        if (ts) rec.lastUpdated = ts;
                    });
                }
                break;
            }

            case 'CrimeBountyPayoff':
            case 'CrimeFinePayoff': {
                is45Journal = true;
                const act = getLawTargetShip();
                if (!act || i <= prevLawLine) break;
                const ledger = ensureShipLawLedger(act);
                const isGlobalPayoff = !!ev.WasGlobalPayoff;
                if (isGlobalPayoff) {
                    // 4.5.x Record Cleaner global payoff clears ALL jurisdictions & resets Ship Notoriety even when Jurisdictions[] is populated
                    Object.values(ledger.jurisdictions).forEach(rec => {
                        rec.confirmedBounty = 0;
                        rec.unconfirmedBounty = 0;
                        rec.confirmedFine = 0;
                        rec.unconfirmedFine = 0;
                    });
                    ledger.notorietyCrimeValue = 0;
                    ledger.murders = 0;
                    ledger.lastCrime = null;
                    act.notoriety = 0;
                } else if (Array.isArray(ev.Jurisdictions) && ev.Jurisdictions.length > 0) {
                    ev.Jurisdictions.forEach(jItem => {
                        if (!jItem) return;
                        const jType = normalizeFleetLawJurType(jItem.Type, jItem.Name);
                        const nameLow = String(jItem.Name || '').trim().toLowerCase();
                        const key = `${jType}:${nameLow}`;
                        let rec = ledger.jurisdictions[key];
                        if (!rec && nameLow) {
                            rec = Object.values(ledger.jurisdictions).find(r => r && String(r.name || '').trim().toLowerCase() === nameLow);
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
                Object.keys(ledger.jurisdictions).forEach(k => {
                    const r = ledger.jurisdictions[k];
                    if ((r.confirmedBounty + r.unconfirmedBounty + r.confirmedFine + r.unconfirmedFine) <= 0) {
                        delete ledger.jurisdictions[k];
                    }
                });
                const postLaw = summarizeShipLawLedger(act);
                act.hot = postLaw.totalActiveBounty > 0;
                if ((postLaw.totalActiveBounty + postLaw.totalUnconfirmedBounty + postLaw.totalActiveFines) <= 0) {
                    ledger.lastCrime = null;
                }
                break;
            }

            case 'PayBounties': {
                const act = getLawTargetShip();
                if (!act || !is45Journal || i <= prevLawLine) break;
                const ledger = ensureShipLawLedger(act);
                const pFac = String(ev.Faction || '').trim();
                const pPwr = String(ev.Power || '').trim();
                const clearAll = !!ev.AllFines || ev.BrokerPercentage !== undefined || (!pFac && !pPwr && !Array.isArray(ev.Jurisdictions));

                if (Array.isArray(ev.Jurisdictions) && ev.Jurisdictions.length > 0) {
                    ev.Jurisdictions.forEach(jItem => {
                        const jType = normalizeFleetLawJurType(jItem.Type, jItem.Name);
                        const key = `${jType}:${String(jItem.Name || '').trim().toLowerCase()}`;
                        const rec = ledger.jurisdictions[key];
                        if (rec) {
                            rec.confirmedBounty = 0;
                            rec.unconfirmedBounty = 0;
                        }
                    });
                } else if (clearAll) {
                    Object.values(ledger.jurisdictions).forEach(rec => {
                        rec.confirmedBounty = 0;
                        rec.unconfirmedBounty = 0;
                    });
                } else {
                    const targetLow = (pFac || pPwr).toLowerCase();
                    Object.values(ledger.jurisdictions).forEach(rec => {
                        if (rec.name.toLowerCase() === targetLow || (rec.type === 'pfb' && /pilots'? ?federation|pfb/i.test(pFac))) {
                            rec.confirmedBounty = 0;
                            rec.unconfirmedBounty = 0;
                        }
                    });
                }

                // Prune zeroed records & sync hot flag
                Object.keys(ledger.jurisdictions).forEach(k => {
                    const r = ledger.jurisdictions[k];
                    if ((r.confirmedBounty + r.unconfirmedBounty + r.confirmedFine + r.unconfirmedFine) <= 0) {
                        delete ledger.jurisdictions[k];
                    }
                });
                act.hot = summarizeShipLawLedger(act).totalActiveBounty > 0;
                break;
            }

            case 'PayFines':
            case 'PayLegacyFines': {
                const act = getLawTargetShip();
                if (!act || !is45Journal || i <= prevLawLine) break;
                const ledger = ensureShipLawLedger(act);
                const pFac = String(ev.Faction || '').trim();
                const clearAll = !!ev.AllFines || ev.BrokerPercentage !== undefined || !pFac;
                if (clearAll) {
                    Object.values(ledger.jurisdictions).forEach(rec => {
                        rec.confirmedFine = 0;
                        rec.unconfirmedFine = 0;
                    });
                } else {
                    const pLow = pFac.toLowerCase();
                    Object.values(ledger.jurisdictions).forEach(rec => {
                        if (rec.name.toLowerCase() === pLow) {
                            rec.confirmedFine = 0;
                            rec.unconfirmedFine = 0;
                        }
                    });
                }
                Object.keys(ledger.jurisdictions).forEach(k => {
                    const r = ledger.jurisdictions[k];
                    if ((r.confirmedBounty + r.unconfirmedBounty + r.confirmedFine + r.unconfirmedFine) <= 0) {
                        delete ledger.jurisdictions[k];
                    }
                });
                break;
            }

            case 'Resurrect': {
                const act = getLawTargetShip();
                if (!act || !is45Journal || i <= prevLawLine) break;
                const ledger = ensureShipLawLedger(act);
                const opt = String(ev.Option || '');
                const clearedByDetention = !!ev.Bankrupt || /prison|handin|detention/i.test(opt);
                Object.values(ledger.jurisdictions).forEach(rec => {
                    rec.unconfirmedBounty = 0;
                    rec.unconfirmedFine = 0;
                    if (clearedByDetention) {
                        rec.confirmedBounty = 0;
                        rec.confirmedFine = 0;
                    }
                });
                if (clearedByDetention) { ledger.murders = 0; ledger.notorietyCrimeValue = 0; }
                Object.keys(ledger.jurisdictions).forEach(k => {
                    const r = ledger.jurisdictions[k];
                    if ((r.confirmedBounty + r.unconfirmedBounty + r.confirmedFine + r.unconfirmedFine) <= 0) {
                        delete ledger.jurisdictions[k];
                    }
                });
                act.hot = summarizeShipLawLedger(act).totalActiveBounty > 0;
                break;
            }
        }
    }

    if (fileName && lastProcessedLine > prevLawLine) {
        fleetCache.lawCursor[fileName] = lastProcessedLine;
    }

    const afterState = JSON.stringify({
        activeShipId: fleetCache.activeShipId,
        ships: fleetCache.ships
    });
    return afterState !== beforeState;
}

function syncAllFleetJournals(forceFullRescan = false) {
    const startMs = Date.now();
    const allFilesOldestFirst = getSortedJournalFiles().reverse();

    if (forceFullRescan) {
        fleetCache = createEmptyFleetCache();
    }

    let filesScanned = 0;
    let anyDirty = forceFullRescan;

    for (const f of allFilesOldestFirst) {
        const prev = fleetCache.processedFiles[f.name];
        if (!forceFullRescan && prev && prev.mtimeMs === f.mtimeMs && prev.size === f.size) {
            continue;
        }
        try {
            const lines = fs.readFileSync(f.full, 'utf8').split(/\r?\n/);
            ingestFleetEventsFromLines(lines, f.name);
            fleetCache.processedFiles[f.name] = { mtimeMs: f.mtimeMs, size: f.size };
            filesScanned++;
            anyDirty = true;
        } catch (err) {
            console.error(`[FLEET SYNC] Failed reading ${f.name}:`, err.message);
        }
    }

    const durationMs = Date.now() - startMs;
    if (anyDirty || !fs.existsSync(FLEET_CACHE_FILE)) {
        fleetCache.lastSyncMs = Date.now();
        saveFleetCache(true);
    }

    const activeList = getOwnedFleetList();
    if (filesScanned > 0) {
        console.log(`[FLEET SYNC] Processed ${filesScanned}/${allFilesOldestFirst.length} journal(s) in ${durationMs} ms (${activeList.length} ships indexed).`);
    }
    return { filesScanned, totalFiles: allFilesOldestFirst.length, shipCount: activeList.length, durationMs };
}

function getOwnedFleetList() {
    const hasActive = fleetCache.activeShipId !== null && fleetCache.activeShipId !== undefined;
    return Object.values(fleetCache.ships || {})
        .filter(s => s && !s.sold && !isNonShipVehicle(s.shipType, s.shipId))
        .map(s => {
            const lawSum = summarizeShipLawLedger(s);
            return {
                ...s,
                hot: !!s.hot || lawSum.totalActiveBounty > 0,
                activeBounties: lawSum.activeBounties,
                totalActiveBounty: lawSum.totalActiveBounty,
                totalUnconfirmedBounty: lawSum.totalUnconfirmedBounty,
                totalActiveFines: lawSum.totalActiveFines,
                notorietyCrimeValue: lawSum.notorietyCrimeValue,
                estimatedNotorietyPips: lawSum.estimatedNotorietyPips,
                padSize: s.padSize && s.padSize !== '?' ? s.padSize : resolveShipPadSize(s.shipType, s.model),
                isActive: hasActive && Number(s.shipId) === Number(fleetCache.activeShipId)
            };
        })
        .sort((a, b) => (b.isActive ? 1 : 0) - (a.isActive ? 1 : 0) || (a.name || a.model).localeCompare(b.name || b.model));
}

function getFleetCache() {
    return fleetCache;
}

function markFleetFileProcessed(fileName, mtimeMs, size) {
    fleetCache.processedFiles[fileName] = { mtimeMs, size };
    saveFleetCache(false);
}

module.exports = {
    SHIP_TYPE_NAMES,
    SHIP_PAD_SIZES,
    resolveShipPadSize,
    formatShipDisplayName,
    normalizeModuleName,
    parseLoadoutModules,
    summarizeShipLawLedger,
    ingestFleetEventsFromLines,
    syncAllFleetJournals,
    getOwnedFleetList,
    getFleetCache,
    markFleetFileProcessed,
    flushFleetCacheNow
};
