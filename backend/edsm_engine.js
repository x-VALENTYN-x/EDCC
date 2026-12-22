// backend/edsm_engine.js
// EDSM API Proxy, In-Memory Cache, Pre-FSS Analyzer & Full Normalized Bodies Fallback (v2.1 — Station Body Mapping & Fleet Carriers)

const https = require('https');

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CACHE_ENTRIES = 200;
const AU_METERS = 149597870700;
const SOLAR_RADIUS_KM = 695700;
const HIGH_GRADE_RAW_MATS = new Set(['polonium', 'yttrium', 'technetium', 'ruthenium', 'selenium', 'tellurium', 'antimony']);

const edsmCache = new Map();
const inFlightRequests = new Map();

function fetchJsonHttps(url, timeoutMs = 7000) {
    return new Promise((resolve, reject) => {
        const req = https.get(url, {
            headers: {
                'User-Agent': 'ED-Command-Center/1.0',
                'Accept': 'application/json'
            }
        }, (res) => {
            if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
                res.resume();
                reject(new Error(`HTTP ${res.statusCode}`));
                return;
            }
            let raw = '';
            res.setEncoding('utf8');
            res.on('data', chunk => { raw += chunk; });
            res.on('end', () => {
                try {
                    resolve(raw ? JSON.parse(raw) : null);
                } catch (e) {
                    reject(new Error('Invalid JSON from EDSM'));
                }
            });
        });

        req.setTimeout(timeoutMs, () => {
            req.destroy(new Error('EDSM request timed out'));
        });
        req.on('error', reject);
    });
}

function shortBodyName(fullName, sysName) {
    const f = String(fullName || '').trim();
    const prefix = sysName ? `${sysName} ` : '';
    if (prefix && f.toLowerCase().startsWith(prefix.toLowerCase())) {
        return f.slice(prefix.length).trim();
    }
    return f;
}

function isEdsmHighValueBody(b) {
    if (!b || b.type === 'Star') return false;
    const sub = String(b.subType || '').toLowerCase();
    const tf = String(b.terraformingState || '').toLowerCase();
    return (
        sub.includes('earth-like') ||
        sub.includes('earthlike') ||
        sub.includes('water world') ||
        sub.includes('ammonia world') ||
        tf.includes('candidate for terraforming')
    );
}

function isEdsmAtmoLandable(b) {
    if (!b || b.type === 'Star' || !b.isLandable) return false;
    const atmo = String(b.atmosphereType || '').trim();
    if (!atmo) return false;
    return !/^(no atmosphere|none)$/i.test(atmo);
}

function getStarFuelCategory(starType) {
    if (!starType) return 'nonscoop';
    const raw = String(starType).trim().toUpperCase();
    const primary = raw.split('_')[0];
    if (['O', 'B', 'A', 'F', 'G', 'K', 'M'].includes(primary)) return 'scoop';
    if (primary === 'N' || primary === 'D' || /^D[A-Z0-9]*$/.test(primary)) return 'boost';
    return 'nonscoop';
}

function parseEdsmStarType(subType, spectralClass) {
    const sub = String(subType || '').trim();
    const subLow = sub.toLowerCase();
    const spec = String(spectralClass || '').trim();
    let starType = '';
    let subclass = null;

    const specMatch = spec.match(/^([A-Za-z]+?)(\d+)$/);
    if (specMatch) {
        subclass = Number(specMatch[2]);
    }

    if (subLow.includes('supermassive black hole')) {
        starType = 'SupermassiveBlackHole';
    } else if (subLow.includes('black hole')) {
        starType = 'H';
    } else if (subLow.includes('neutron')) {
        starType = 'N';
    } else if (subLow.includes('white dwarf')) {
        const wdMatch = sub.match(/\((D[A-Z0-9]*)\)/i) || spec.match(/^(D[A-Z0-9]*)/i);
        starType = wdMatch ? wdMatch[1].toUpperCase() : 'D';
    } else if (subLow.includes('t tauri')) {
        starType = 'TTS';
    } else if (subLow.includes('herbig')) {
        starType = 'AeBe';
    } else if (subLow.includes('wolf-rayet')) {
        const wrMatch = sub.match(/\b(WNC|WN|WC|WO|W)\b/i) || spec.match(/^(WNC|WN|WC|WO|W)/i);
        starType = wrMatch ? wrMatch[1].toUpperCase() : 'W';
    } else if (subLow.includes('carbon') || /^c\b/i.test(subLow)) {
        starType = 'C';
    } else if (subLow.includes('s-type')) {
        starType = 'S';
    } else if (specMatch) {
        starType = specMatch[1].toUpperCase();
    } else if (spec && /^[OBAFGKMLTY]/i.test(spec)) {
        starType = spec.charAt(0).toUpperCase();
    } else {
        const lead = sub.match(/^([OBAFGKMLTY])\b/i);
        starType = lead ? lead[1].toUpperCase() : 'G';
    }

    return { starType, subclass };
}

function normalizeEdsmPlanetClass(subType) {
    const raw = String(subType || '').trim();
    if (!raw) return 'Planet';
    const low = raw.toLowerCase();
    if (low.includes('earth-like') || low.includes('earthlike')) return 'Earthlike body';
    if (low.includes('high metal content')) return 'High metal content body';
    if (low.includes('metal-rich') || low.includes('metal rich')) return 'Metal rich body';
    if (low.includes('rocky ice')) return 'Rocky ice body';
    if (low === 'class i gas giant') return 'Sudarsky class I gas giant';
    if (low === 'class ii gas giant') return 'Sudarsky class II gas giant';
    if (low === 'class iii gas giant') return 'Sudarsky class III gas giant';
    if (low === 'class iv gas giant') return 'Sudarsky class IV gas giant';
    if (low === 'class v gas giant') return 'Sudarsky class V gas giant';
    return raw;
}

function normalizeEdsmBody(b, cleanName, inhabitedSys, idx) {
    if (!b || !b.name) return null;
    const rawType = String(b.type || '').trim();
    const lowType = rawType.toLowerCase();
    if (lowType === 'barycentre' || lowType === 'barycenter' || lowType === 'null') return null;
    if (/Belt Cluster/i.test(b.name)) return null;

    const isStar = lowType === 'star';
    const bodyId = (b.bodyId !== undefined && b.bodyId !== null) ? Number(b.bodyId) : (900 + idx);
    const shortName = shortBodyName(b.name, cleanName);

    // Build exact parent chain matching ED Journal ev.Parents format
    const parents = [];
    if (Array.isArray(b.parents)) {
        for (const entry of b.parents) {
            if (!entry || typeof entry !== 'object') continue;
            const k = Object.keys(entry)[0];
            if (!k) continue;
            const pid = entry[k];
            parents.push({ type: k, id: pid, key: `${k}_${pid}` });
        }
    }
    const parentId = parents.length > 0 ? parents[0].id : null;
    const parentKey = parents.length > 0 ? parents[0].key : 'root';

    // Orbital & rotational metrics (EDSM uses AU for semiMajorAxis, days for periods, degrees for axialTilt)
    const smaAU = (b.semiMajorAxis !== undefined && b.semiMajorAxis !== null && !Number.isNaN(Number(b.semiMajorAxis)))
        ? Number(Number(b.semiMajorAxis).toFixed(3))
        : null;
    const smaM = smaAU ? (Number(b.semiMajorAxis) * AU_METERS) : 0;

    const orbDays = (b.orbitalPeriod !== undefined && b.orbitalPeriod !== null && !Number.isNaN(Number(b.orbitalPeriod)))
        ? Number(Number(b.orbitalPeriod).toFixed(2))
        : null;
    const orbSec = orbDays ? (Number(b.orbitalPeriod) * 86400) : null;

    const rotDays = (b.rotationalPeriod !== undefined && b.rotationalPeriod !== null && !Number.isNaN(Number(b.rotationalPeriod)))
        ? Number(Number(b.rotationalPeriod).toFixed(4))
        : null;
    const rotSec = rotDays ? (Number(b.rotationalPeriod) * 86400) : null;

    const axialTiltRad = (b.axialTilt !== undefined && b.axialTilt !== null && !Number.isNaN(Number(b.axialTilt)))
        ? Number((Number(b.axialTilt) * (Math.PI / 180)).toFixed(2))
        : null;

    // Rings & Asteroid Belts (EDSM supplies radii in km -> convert to meters for Command Center)
    const rings = [];
    const belts = [];
    const pushRingOrBelt = (r, forceBelt) => {
        if (!r) return;
        const mapped = {
            name: r.name || 'Ring',
            ringClass: String(r.type || 'Rocky').replace(/^eRingClass_/i, ''),
            innerRad: Math.round(Number(r.innerRadius || 0) * 1000),
            outerRad: Math.round(Number(r.outerRadius || 0) * 1000),
            massMT: Number(r.mass || 0)
        };
        if (forceBelt || /Belt/i.test(mapped.name)) belts.push(mapped);
        else rings.push(mapped);
    };
    if (Array.isArray(b.rings)) b.rings.forEach(r => pushRingOrBelt(r, false));
    if (Array.isArray(b.belts)) b.belts.forEach(bl => pushRingOrBelt(bl, true));
    belts.sort((a, b2) => (a.innerRad || 0) - (b2.innerRad || 0));

    // Atmosphere composition, solid composition & raw materials
    const atmosphereComposition = [];
    if (b.atmosphereComposition && typeof b.atmosphereComposition === 'object' && !Array.isArray(b.atmosphereComposition)) {
        Object.entries(b.atmosphereComposition).forEach(([gName, pct]) => {
            if (pct !== null && pct !== undefined && !Number.isNaN(Number(pct))) {
                atmosphereComposition.push({ name: gName, percent: Number(Number(pct).toFixed(1)) });
            }
        });
    }

    let composition = null;
    if (b.solidComposition && typeof b.solidComposition === 'object') {
        const ice = Number(b.solidComposition.Ice || 0);
        const rock = Number(b.solidComposition.Rock || 0);
        const metal = Number(b.solidComposition.Metal || 0);
        if (ice + rock + metal > 0) {
            const scale = (ice + rock + metal) > 1.5 ? 0.01 : 1;
            composition = { ice: ice * scale, rock: rock * scale, metal: metal * scale };
        }
    }

    const materials = [];
    if (b.materials && typeof b.materials === 'object' && !Array.isArray(b.materials)) {
        Object.entries(b.materials).forEach(([mName, pct]) => {
            if (pct === null || pct === undefined || Number.isNaN(Number(pct))) return;
            const raw = String(mName || '').toLowerCase();
            materials.push({
                name: mName,
                raw,
                percent: Number(Number(pct).toFixed(1)),
                highGrade: HIGH_GRADE_RAW_MATS.has(raw)
            });
        });
        materials.sort((a, b2) => b2.percent - a.percent);
    }

    const rawAtmo = String(b.atmosphereType || '').trim();
    const cleanAtmo = (!rawAtmo || /^(no atmosphere|none)$/i.test(rawAtmo)) ? '' : rawAtmo;
    const rawVolc = String(b.volcanismType || '').trim();
    const cleanVolc = (!rawVolc || /^(no volcanism|none)$/i.test(rawVolc)) ? '' : rawVolc;
    const rawTf = String(b.terraformingState || '').trim();
    const cleanTf = /candidate for terraforming/i.test(rawTf) ? 'Terraformable' : (/^terraformed$/i.test(rawTf) ? 'Terraformed' : '');

    let starType = '';
    let subclass = null;
    let starCategory = '';
    let radiusKm = 0;
    if (isStar) {
        const stInfo = parseEdsmStarType(b.subType, b.spectralClass);
        starType = stInfo.starType;
        subclass = stInfo.subclass;
        starCategory = getStarFuelCategory(starType);
        radiusKm = b.radius
            ? Math.round(Number(b.radius))
            : (b.solarRadius ? Math.round(Number(b.solarRadius) * SOLAR_RADIUS_KM) : SOLAR_RADIUS_KM);
    } else {
        radiusKm = b.radius ? Math.round(Number(b.radius)) : 0;
    }

    return {
        bodyId,
        parentId,
        parentKey,
        parents,
        name: b.name,
        shortName,
        bodyType: isStar ? 'Star' : 'Planet',
        scanStage: 'EDSM',
        isEdsmFallback: true,
        starType,
        subclass,
        starCategory,
        planetClass: isStar ? '' : normalizeEdsmPlanetClass(b.subType),
        distanceLS: Math.round(Number(b.distanceToArrival || 0)),
        landable: !isStar && !!b.isLandable,
        atmosphere: isStar ? '' : cleanAtmo,
        atmosphereType: isStar ? '' : cleanAtmo,
        atmosphereComposition,
        hasAtmoLandable: !isStar && !!b.isLandable && !!cleanAtmo,
        gravityG: (!isStar && b.gravity !== undefined && b.gravity !== null) ? Number(Number(b.gravity).toFixed(2)) : 0,
        tempK: b.surfaceTemperature ? Math.round(Number(b.surfaceTemperature)) : 0,
        pressureAtm: (!isStar && b.surfacePressure !== undefined && b.surfacePressure !== null) ? Number(Number(b.surfacePressure).toFixed(4)) : 0,
        massEM: (!isStar && b.earthMasses !== undefined && b.earthMasses !== null) ? Number(b.earthMasses) : 0,
        stellarMass: (isStar && b.solarMasses !== undefined && b.solarMasses !== null) ? Number(b.solarMasses) : 0,
        radiusKm,
        rotationPeriodDays: rotDays,
        rotationPeriodSec: rotSec,
        orbitalPeriodDays: orbDays,
        orbitalPeriodSec: orbSec,
        semiMajorAxisM: smaM,
        semiMajorAxisAU: smaAU,
        eccentricity: (b.orbitalEccentricity !== undefined && b.orbitalEccentricity !== null) ? Number(Number(b.orbitalEccentricity).toFixed(6)) : null,
        orbitalInclination: (b.orbitalInclination !== undefined && b.orbitalInclination !== null) ? Number(Number(b.orbitalInclination).toFixed(4)) : null,
        periapsisDeg: (b.argOfPeriapsis !== undefined && b.argOfPeriapsis !== null) ? Number(Number(b.argOfPeriapsis).toFixed(4)) : null,
        ascendingNodeDeg: 0,
        meanAnomalyDeg: null,
        scanTimestampMs: null,
        axialTilt: axialTiltRad,
        tidalLock: !!b.rotationalPeriodTidallyLocked,
        ageMY: (isStar && b.age !== undefined && b.age !== null) ? Math.round(Number(b.age)) : null,
        luminosity: (isStar && b.luminosity) ? String(b.luminosity) : '',
        absoluteMagnitude: (isStar && b.absoluteMagnitude !== undefined && b.absoluteMagnitude !== null) ? Number(Number(b.absoluteMagnitude).toFixed(4)) : null,
        terraformState: isStar ? '' : cleanTf,
        volcanism: isStar ? '' : cleanVolc,
        wasDiscovered: true,
        wasMapped: true,
        wasFootfalled: !!inhabitedSys,
        footfalledByCmdr: false,
        firstFootfallTs: '',
        mappedByCmdr: false,
        efficiencyBonus: false,
        isPopulated: !!inhabitedSys,
        isUnregistered: false,
        canFirstFootfall: false,
        firstFootfallEligible: false,
        rings,
        belts,
        reserveLevel: b.reserveLevel ? String(b.reserveLevel) : '',
        ringHotspots: [],
        bioSignals: 0,
        geoSignals: 0,
        miningSignals: 0,
        humanSignals: 0,
        guardianSignals: 0,
        thargoidSignals: 0,
        otherSignals: [],
        genuses: [],
        composition,
        materials,
        notable: [],
        estValue: 0,
        estBioBase: 0,
        estBioValue: 0,
        estBioExact: false,
        bioFirstBonus: false,
        totalWorth: 0,
        cartoBreakdown: null,
        bioProgress: { total: 0, done: 0, active: 0, complete: false, confirmedByDss: false, checklist: [] },
        topBioHint: null,
        scanAdvice: { isHighValueCarto: false, needsMap: false, needsBio: false, highBio: false, done: false, suppressed: false, suppressedReason: '', reasons: [] }
    };
}

function pruneCacheIfNeeded() {
    if (edsmCache.size <= MAX_CACHE_ENTRIES) return;
    const oldestKey = edsmCache.keys().next().value;
    if (oldestKey) edsmCache.delete(oldestKey);
}

async function queryEdsmFresh(cleanName) {
    const enc = encodeURIComponent(cleanName);
    const sysUrl = `https://www.edsm.net/api-v1/system?systemName=${enc}&showCoordinates=1&showInformation=1&showPrimaryStar=1`;
    const bodiesUrl = `https://www.edsm.net/api-system-v1/bodies?systemName=${enc}`;
    const stationsUrl = `https://www.edsm.net/api-system-v1/stations?systemName=${enc}`;

    const [sysRes, bodiesRes, stationsRes] = await Promise.allSettled([
        fetchJsonHttps(sysUrl),
        fetchJsonHttps(bodiesUrl),
        fetchJsonHttps(stationsUrl)
    ]);

    if (sysRes.status === 'rejected' && bodiesRes.status === 'rejected') {
        return {
            ok: false,
            offline: true,
            systemName: cleanName,
            error: sysRes.reason?.message || 'EDSM unreachable',
            fetchedAt: Date.now()
        };
    }

    const sysData = (sysRes.status === 'fulfilled' && sysRes.value && !Array.isArray(sysRes.value)) ? sysRes.value : null;
    const bodiesData = (bodiesRes.status === 'fulfilled' && bodiesRes.value && !Array.isArray(bodiesRes.value)) ? bodiesRes.value : null;
    const stationsData = (stationsRes.status === 'fulfilled' && stationsRes.value && !Array.isArray(stationsRes.value)) ? stationsRes.value : null;

    const found = !!(sysData && sysData.name) || !!(bodiesData && bodiesData.name);
    const resolvedSysName = (sysData && sysData.name) || (bodiesData && bodiesData.name) || cleanName;
    const sysInfo = (sysData && sysData.information) || {};
    const inhabitedSys = Number(sysInfo.population || 0) > 0 || !!(sysInfo.economy && !/^none$/i.test(String(sysInfo.economy).trim()));

    let coords = null;
    let distSol = null;
    if (sysData && sysData.coords && sysData.coords.x !== undefined) {
        const { x, y, z } = sysData.coords;
        coords = { x: Number(x), y: Number(y), z: Number(z) };
        distSol = Number(Math.sqrt(x * x + y * y + z * z).toFixed(2));
    }

    const rawBodies = (bodiesData && Array.isArray(bodiesData.bodies)) ? bodiesData.bodies : [];
    const mappedBodies = rawBodies.map(b => {
        const hv = isEdsmHighValueBody(b);
        const atmoLand = isEdsmAtmoLandable(b);
        const tf = String(b.terraformingState || '');
        return {
            bodyId: b.bodyId ?? null,
            name: b.name || '',
            shortName: shortBodyName(b.name, resolvedSysName),
            type: b.type || 'Planet',
            subType: b.subType || '',
            distanceLS: Math.round(Number(b.distanceToArrival || 0)),
            isLandable: !!b.isLandable,
            gravityG: b.gravity !== undefined && b.gravity !== null ? Number(Number(b.gravity).toFixed(2)) : null,
            tempK: b.surfaceTemperature ? Math.round(Number(b.surfaceTemperature)) : null,
            pressureAtm: b.surfacePressure !== undefined && b.surfacePressure !== null ? Number(Number(b.surfacePressure).toFixed(3)) : null,
            atmosphere: b.atmosphereType || 'No atmosphere',
            terraformable: /candidate for terraforming/i.test(tf),
            volcanism: b.volcanismType || '',
            highValue: hv,
            atmoLandable: atmoLand,
            discoveredBy: (b.discovery && b.discovery.commander) ? b.discovery.commander : '',
            discoveredDate: (b.discovery && b.discovery.date) ? b.discovery.date : ''
        };
    }).sort((a, b) => (a.bodyId ?? 999) - (b.bodyId ?? 999));

    const normalizedBodies = rawBodies
        .map((b, idx) => normalizeEdsmBody(b, resolvedSysName, inhabitedSys, idx))
        .filter(Boolean)
        .sort((a, b) => (a.bodyId ?? 999) - (b.bodyId ?? 999));

    const highValueBodies = mappedBodies.filter(b => b.highValue);
    const atmoLandableBodies = mappedBodies.filter(b => b.atmoLandable);
    const firstDiscoverer = (mappedBodies.find(b => b.discoveredBy) || {}).discoveredBy || '';
    const edsmBodyCount = Number((bodiesData && bodiesData.bodyCount) || mappedBodies.length || 0);

    const edsmBodyIdToName = new Map();
    rawBodies.forEach(rb => {
        if (!rb || !rb.name) return;
        if (rb.id !== undefined && rb.id !== null) edsmBodyIdToName.set(String(rb.id), String(rb.name).trim());
        if (rb.bodyId !== undefined && rb.bodyId !== null) edsmBodyIdToName.set(`bid_${rb.bodyId}`, String(rb.name).trim());
    });

    const rawStations = (stationsData && Array.isArray(stationsData.stations)) ? stationsData.stations : [];
    let carrierCount = 0;
    const stations = [];
    const carriers = [];

    const KNOWN_ENGINEER_BASES = new Set([
        // Horizons Bubble Engineers
        'farseer inc', 'long sight base', 'black hide', 'trophy camp', "blaster's camp",
        "trader's rest", "the jet's hole", 'qwent research base', 'abel laboratory',
        'palin research centre', 'cinder dock', "prospector's rest", 'vatermann llc',
        'turner metallics inc', 'jameson base', 'phoenix base', 'nemo cyber party base',
        'demolition unlimited', "pater's memorial", "dekker's yard", "broo's legacy",
        "fortune's loss", 'the beach',
        // Horizons Colonia Engineers
        'the watchtower', 'sanctuary', "kraken's retreat", 'the brig',
        // Odyssey Bubble Engineers
        'the prospect', 'sightseeing', 'marshall drift', 'the observatory', 'the foundry',
        'the jackrabbit', 'nevermore terrace', 'beck facility', 'the sanctuary',
        'the workshop', 'the last resort', 'laszlo', 'dorn',
        // Odyssey Colonia Engineers
        'the stepping stone', 'the beacon', 'the yard', 'the outpost'
    ]);

    const classifyStationDetails = (st, hasSurfCoords) => {
        const t = String(st.type || '').toLowerCase().trim();
        const nm = String(st.name || '').toLowerCase().trim();
        const svcs = Array.isArray(st.otherServices) ? st.otherServices : [];
        const isOrbitalConstruction = /^orbital construction site\s*:/i.test(nm) || /^system colonisation ship/i.test(nm);
        const isPlanetaryConstruction = /^planetary construction site\s*:/i.test(nm);
        const hasColonisationSvc = svcs.some(s => /colonisationcontribution/i.test(String(s || '')));
        const isConstructionSite = isOrbitalConstruction || isPlanetaryConstruction || hasColonisationSvc;
        const isSurfaceLike = hasSurfCoords || t.includes('planetary') || t.includes('surface') || t.includes('settlement') || t.includes('engineer');
        const hasWorkshopSvc = svcs.some(s => /workshop|engineer/i.test(String(s || '')));
        const isEngineer = t.includes('engineer') || hasWorkshopSvc || (isSurfaceLike && KNOWN_ENGINEER_BASES.has(nm));

        // 1. Trailblazers Construction Sites (EDSM mislabels Orbital Construction Sites as Planetary Outpost!)
        if (isOrbitalConstruction) {
            return { mapGroup: 'installations', cat: 'installation', icon: 'installation', isSurface: false, isConstructionSite: true, isNonDockable: false, cleanType: 'Orbital Construction Site' };
        }
        if (isPlanetaryConstruction) {
            return { mapGroup: 'surface', cat: 'surface', icon: 'surface_port', isSurface: true, isConstructionSite: true, isNonDockable: false, cleanType: 'Planetary Construction Site' };
        }

        // 2. Tourist Beacons (STRICTLY separate from Installations!)
        if (t.includes('tourist beacon') || /\btourist beacon\b/i.test(nm)) {
            return { mapGroup: 'beacons', cat: 'beacon', icon: 'tourist_beacon', isSurface: false, isConstructionSite: false, isNonDockable: true, cleanType: 'Tourist Beacon' };
        }

        // 3. Powerplay 2.0 Stronghold Carriers (CHECKED BEFORE Fleet Carriers & Megaships!)
        if (t.includes('stronghold carrier') || /stronghold\s*carrier/i.test(nm)) {
            return { mapGroup: 'strongholds', cat: 'stronghold', icon: 'stronghold_carrier', isSurface: false, isConstructionSite: false, isNonDockable: false, cleanType: 'Stronghold Carrier' };
        }

        // 4. Engineer Bases (CHECKED BEFORE generic Planetary Ports / Settlements!)
        if (isEngineer) {
            return { mapGroup: 'engineers', cat: 'engineer', icon: 'engineer_base', isSurface: true, isConstructionSite: false, isNonDockable: false, cleanType: 'Engineer Base' };
        }

        // 5. Fleet Carriers & Squadron Carriers
        if (t.includes('squadron carrier')) {
            return { mapGroup: 'carriers', cat: 'carrier', icon: 'squadron_carrier', isSurface: false, isConstructionSite: false, isNonDockable: false };
        }
        if (t.includes('fleet carrier') || t.includes('drake-class')) {
            const isDecom = t.includes('decommission') || nm.includes('decommission');
            return { mapGroup: 'carriers', cat: 'carrier', icon: isDecom ? 'fleet_carrier_decom' : 'fleet_carrier', isSurface: false, isConstructionSite: false, isNonDockable: false };
        }

        // 6. Dredgers & Megaships
        if (t.includes('dredger') || /\bdredger\b/i.test(nm)) {
            return { mapGroup: 'megaships', cat: 'megaship', icon: 'dredger', isSurface: false, isConstructionSite: false, isNonDockable: true, cleanType: 'Dredger' };
        }
        if (t.includes('mega ship') || t.includes('megaship') || t.includes('generation ship')) {
            const dockable = !t.includes('non-dockable') && !t.includes('nondockable') && !t.includes('generation');
            return { mapGroup: 'megaships', cat: 'megaship', icon: dockable ? 'megaship_dockable' : 'megaship_nondockable', isSurface: false, isConstructionSite, isNonDockable: !dockable };
        }

        // 7. Space Installations (NO Tourist Beacons!)
        if (t.includes('installation')) {
            return { mapGroup: 'installations', cat: 'installation', icon: 'installation', isSurface: false, isConstructionSite: false, isNonDockable: true };
        }

        // 8. Surface Ports & Odyssey Settlements
        if (t.includes('odyssey settlement') || t.includes('settlement')) {
            return { mapGroup: 'surface', cat: 'settlement', icon: 'settlement', isSurface: true, isConstructionSite, isNonDockable: false };
        }
        if (t.includes('planetary') || t.includes('surface') || hasSurfCoords) {
            return { mapGroup: 'surface', cat: 'surface', icon: 'surface_port', isSurface: true, isConstructionSite, isNonDockable: false };
        }

        // 9. Dockable Orbital Starports & Outposts
        if (t.includes('asteroid')) {
            return { mapGroup: 'stations', cat: 'starport', icon: 'asteroid_base', isSurface: false, isConstructionSite, isNonDockable: false };
        }
        if (t.includes('orbis')) {
            return { mapGroup: 'stations', cat: 'starport', icon: 'orbis', isSurface: false, isConstructionSite, isNonDockable: false };
        }
        if (t.includes('ocellus')) {
            return { mapGroup: 'stations', cat: 'starport', icon: 'ocellus', isSurface: false, isConstructionSite, isNonDockable: false };
        }
        if (t.includes('dodec')) {
            return { mapGroup: 'stations', cat: 'starport', icon: 'dodec', isSurface: false, isConstructionSite, isNonDockable: false };
        }
        if (t.includes('coriolis')) {
            return { mapGroup: 'stations', cat: 'starport', icon: 'coriolis', isSurface: false, isConstructionSite, isNonDockable: false };
        }
        if (t.includes('outpost')) {
            return { mapGroup: 'stations', cat: 'outpost', icon: 'outpost', isSurface: false, isConstructionSite, isNonDockable: false };
        }
        return { mapGroup: 'stations', cat: 'starport', icon: 'coriolis', isSurface: false, isConstructionSite, isNonDockable: false };
    };

    rawStations.forEach(st => {
        if (!st || !st.name) return;
        const hasSurfCoords = !!(st.body && (st.body.latitude !== undefined && st.body.latitude !== null));
        const cls = classifyStationDetails(st, hasSurfCoords);
        const stationCategory = cls.cat;
        const services = Array.isArray(st.otherServices) ? st.otherServices : [];
        const bodyId = (st.body && st.body.id !== undefined && st.body.id !== null) ? st.body.id : null;
        let bodyName = (st.body && st.body.name) ? String(st.body.name).trim() : '';
        if (!bodyName && bodyId !== null) {
            bodyName = edsmBodyIdToName.get(String(bodyId)) || edsmBodyIdToName.get(`bid_${bodyId}`) || '';
        }

        const rawTypeClean = String(st.type || '').replace(/^ALIAS\\STATION\\TYPE\\/i, '').trim();
        const entry = {
            name: st.name,
            type: cls.cleanType || rawTypeClean || 'Station',
            mapGroup: cls.mapGroup,
            stationCategory,
            stationIcon: cls.icon,
            isSurface: cls.isSurface,
            isConstructionSite: !!cls.isConstructionSite,
            isNonDockable: !!cls.isNonDockable,
            bodyName,
            bodyId,
            pad: cls.isNonDockable ? '' : (st.maxLandingPadSize || (stationCategory === 'carrier' || stationCategory === 'stronghold' ? 'L' : '?')),
            distLS: Math.round(Number(st.distanceToArrival || 0)),
            economy: st.economy || '---',
            faction: (st.controllingFaction && st.controllingFaction.name) ? st.controllingFaction.name : '---',
            hasMarket: !!st.haveMarket,
            hasShipyard: !!st.haveShipyard,
            hasOutfitting: !!st.haveOutfitting,
            hasRefuel: services.some(s => /refuel/i.test(s)),
            hasRepair: services.some(s => /repair/i.test(s)),
            hasRestock: services.some(s => /restock|rearm/i.test(s)),
            hasRearm: services.some(s => /restock|rearm/i.test(s)),
            hasBlackMarket: services.some(s => /black\s*market/i.test(s)),
            hasUC: services.some(s => /universal cartographics/i.test(s)),
            hasVista: services.some(s => /vista genomics/i.test(s))
        };

        if (cls.mapGroup === 'carriers') {
            carrierCount++;
            carriers.push(entry);
        } else {
            stations.push(entry);
        }
    });
    stations.sort((a, b) => a.distLS - b.distLS);
    carriers.sort((a, b) => a.distLS - b.distLS);
    // BUG-034: Return full Fleet Carrier roster so the System Map dossier can scroll/SHOW MORE through all carriers

    let fssAdvice;
    if (!found) {
        fssAdvice = {
            level: 'discovery',
            code: 'NOT_IN_EDSM',
            text: 'Not in EDSM — possible First Discovery · FSS recommended'
        };
    } else if (highValueBodies.length > 0 || atmoLandableBodies.length > 0) {
        const parts = [];
        if (highValueBodies.length > 0) parts.push(`${highValueBodies.length} High-Value`);
        if (atmoLandableBodies.length > 0) parts.push(`${atmoLandableBodies.length} Atmo+Landable`);
        fssAdvice = {
            level: 'worth',
            code: 'FSS_RECOMMENDED',
            text: `${parts.join(' · ')} — FSS recommended`
        };
    } else if (edsmBodyCount === 0 || mappedBodies.length < edsmBodyCount) {
        fssAdvice = {
            level: 'partial',
            code: 'EDSM_INCOMPLETE',
            text: `EDSM data incomplete (${mappedBodies.length}/${edsmBodyCount || '?'} bodies) — FSS recommended`
        };
    } else {
        fssAdvice = {
            level: 'skip',
            code: 'NO_TARGETS',
            text: `Known (${mappedBodies.length} bodies) — no high-value or atmo+landable listed`
        };
    }

    return {
        ok: true,
        offline: false,
        found,
        systemName: resolvedSysName,
        fetchedAt: Date.now(),
        cached: false,
        coords,
        distSol,
        info: sysInfo,
        primaryStar: (sysData && sysData.primaryStar) || null,
        edsmBodyCount,
        loggedBodyCount: mappedBodies.length,
        firstDiscoverer,
        highValueBodies,
        atmoLandableBodies,
        allBodies: mappedBodies,
        normalizedBodies,
        stations,
        carriers,
        carrierCount,
        fssAdvice
    };
}

async function lookupSystemEdsm(systemName, forceRefresh = false) {
    const cleanName = String(systemName || '').trim();
    if (!cleanName || /^unknown(\s+system)?$/i.test(cleanName)) {
        return { ok: false, invalid: true, error: 'Invalid system name' };
    }

    const key = cleanName.toLowerCase();
    if (!forceRefresh && edsmCache.has(key)) {
        const entry = edsmCache.get(key);
        if ((Date.now() - entry.fetchedAt) < CACHE_TTL_MS) {
            return { ...entry, cached: true };
        }
        edsmCache.delete(key);
    }

    if (inFlightRequests.has(key)) {
        return inFlightRequests.get(key);
    }

    const promise = queryEdsmFresh(cleanName)
        .then(result => {
            if (result && result.ok) {
                edsmCache.set(key, result);
                pruneCacheIfNeeded();
            }
            return result;
        })
        .finally(() => {
            inFlightRequests.delete(key);
        });

    inFlightRequests.set(key, promise);
    return promise;
}

module.exports = {
    lookupSystemEdsm
};
