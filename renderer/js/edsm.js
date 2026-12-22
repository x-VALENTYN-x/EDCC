// js/edsm.js
// Silent Background Galactic Chart Pre-Scan Service + Pre-Charted Populated System Bodies Fallback (v27 — Failure Cooldown Guard + Live/EDSM Station & Fleet Carrier Overlay Feed)
// Only fills missing bodies from EDSM when a system is populated or already 100% accounted for in-game (zero Ledger/Credit pollution).

const EDSM_RETRY_COOLDOWN_MS = 3 * 60 * 1000; // Wait 3 min before retrying a failed/timed-out EDSM lookup

window.astrogationState = window.astrogationState || {
  systemName: '',
  loading: false,
  data: null,
  failedAt: 0,
  baselineSys: null,
  announcedSys: ''
};

function isCurrentSystemFssComplete() {
  const exp = window.latestExplorerData;
  if (!exp) return false;
  const disc = Number(exp.discoveredCount || (Array.isArray(exp.bodies) ? exp.bodies.length : 0));
  const tot = Number(exp.bodyCount || 0);
  return !!exp.allBodiesFound || (tot > 0 && disc >= tot);
}

// Merge local Journal bodies with EDSM normalized bodies ONLY for populated / pre-charted systems
// so systems like Psi Octantis, Sol, Shinrarta Dezhra immediately display their stars, planets, rings & belts.
function getEffectiveExplorerBodies(liveData) {
  const localBodies = (liveData && Array.isArray(liveData.bodies)) ? liveData.bodies : [];
  if (!liveData || !liveData.systemName) {
    return { bodies: localBodies, usedEdsmFallback: false, edsmAddedCount: 0 };
  }

  const sysName = String(liveData.systemName || '').trim();
  if (!sysName || /^unknown(\s+system)?$/i.test(sysName)) {
    return { bodies: localBodies, usedEdsmFallback: false, edsmAddedCount: 0 };
  }

  const isPreCharted = !!(
    liveData.isPopulated ||
    liveData.allBodiesFound ||
    Number(liveData.fssProgress || 0) >= 100 ||
    (Number(liveData.bodyCount || 0) > 0 && Number(liveData.unscannedCount || 0) === 0)
  );
  if (!isPreCharted) {
    return { bodies: localBodies, usedEdsmFallback: false, edsmAddedCount: 0 };
  }

  const st = window.astrogationState;
  const d = st && st.data;
  if (!d || !d.ok || !d.found || !Array.isArray(d.normalizedBodies) || d.normalizedBodies.length === 0) {
    return { bodies: localBodies, usedEdsmFallback: false, edsmAddedCount: 0 };
  }
  if (String(st.systemName || '').toLowerCase() !== sysName.toLowerCase()) {
    return { bodies: localBodies, usedEdsmFallback: false, edsmAddedCount: 0 };
  }

  const localIds = new Set();
  const localNames = new Set();
  localBodies.forEach(b => {
    if (b && b.bodyId !== undefined && b.bodyId !== null) localIds.add(Number(b.bodyId));
    if (b && b.name) localNames.add(String(b.name).trim().toLowerCase());
  });

  const merged = localBodies.slice();
  let edsmAddedCount = 0;
  d.normalizedBodies.forEach(eb => {
    if (!eb) return;
    const ebId = (eb.bodyId !== undefined && eb.bodyId !== null) ? Number(eb.bodyId) : null;
    const ebNameLow = String(eb.name || '').trim().toLowerCase();
    if ((ebId !== null && localIds.has(ebId)) || (ebNameLow && localNames.has(ebNameLow))) {
      return;
    }
    merged.push(eb);
    edsmAddedCount++;
  });

  if (edsmAddedCount === 0) {
    return { bodies: localBodies, usedEdsmFallback: false, edsmAddedCount: 0 };
  }

  merged.sort((a, b) => (Number(a.bodyId ?? 999) - Number(b.bodyId ?? 999)));
  return { bodies: merged, usedEdsmFallback: true, edsmAddedCount };
}

function getEffectiveExplorerBodiesList(liveData) {
  return getEffectiveExplorerBodies(liveData).bodies;
}
window.getEffectiveExplorerBodies = getEffectiveExplorerBodies;
window.getEffectiveExplorerBodiesList = getEffectiveExplorerBodiesList;

// Complete Horizons + Colonia + Odyssey Engineer Base roster (mirrors backend/edsm_engine.js)
const ED_ENGINEER_BASES_FE = new Set([
  'farseer inc', 'long sight base', 'black hide', 'trophy camp', "blaster's camp",
  "trader's rest", "the jet's hole", 'qwent research base', 'abel laboratory',
  'palin research centre', 'cinder dock', "prospector's rest", 'vatermann llc',
  'turner metallics inc', 'jameson base', 'phoenix base', 'nemo cyber party base',
  'demolition unlimited', "pater's memorial", "dekker's yard", "broo's legacy",
  "fortune's loss", 'the beach', 'the watchtower', 'sanctuary', "kraken's retreat",
  'the brig', 'the prospect', 'sightseeing', 'marshall drift', 'the observatory',
  'the foundry', 'the jackrabbit', 'nevermore terrace', 'beck facility',
  'the sanctuary', 'the workshop', 'the last resort', 'laszlo',
  'the stepping stone', 'the beacon', 'the yard', 'the outpost'
]);

const VALID_MAP_GROUPS = new Set([
  'stations', 'strongholds', 'carriers', 'megaships', 'installations', 'beacons', 'engineers', 'surface'
]);

/**
 * SINGLE SOURCE OF TRUTH for classifying ANY space or surface facility (EDSM or live Journal).
 * Guarantees identical mapGroup, stationCategory, stationIcon, isSurface, isNonDockable & typeLabel everywhere.
 */
function classifySystemObject(obj) {
  const nm = String(obj?.name || '').trim();
  const nmLow = nm.toLowerCase();
  const rawNm = String(obj?.rawName || '').toLowerCase();
  const bothNm = `${rawNm} ${nmLow}`;
  const t = String(obj?.type || '').toLowerCase().trim();
  const sigT = String(obj?.signalType || '').toLowerCase().trim();
  const cat = String(obj?.stationCategory || obj?.category || '').toLowerCase().trim();
  const isSurfHint = !!(obj?.isSurface || t.includes('planetary') || t.includes('surface') || t.includes('settlement') || t.includes('engineer') || cat === 'surface' || cat === 'settlement' || cat === 'engineer');

  // 1. Trailblazers Construction Sites (override EDSM's buggy Planetary Outpost label)
  if (/^orbital construction site\s*:/i.test(nm) || /^system colonisation ship/i.test(nm)) {
    return { mapGroup: 'installations', stationCategory: 'installation', stationIcon: 'installation', isSurface: false, isNonDockable: false, typeLabel: 'Orbital Construction Site' };
  }
  if (/^planetary construction site\s*:/i.test(nm)) {
    return { mapGroup: 'surface', stationCategory: 'surface', stationIcon: 'surface_port', isSurface: true, isNonDockable: false, typeLabel: 'Planetary Construction Site' };
  }

  // 2. Tourist Beacons (STRICTLY separate from Installations!)
  if (sigT === 'touristbeacon' || cat === 'beacon' || t.includes('tourist beacon') || /\btourist beacon\b/i.test(bothNm) || /^\$?touristbeacon/i.test(rawNm)) {
    return { mapGroup: 'beacons', stationCategory: 'beacon', stationIcon: 'tourist_beacon', isSurface: false, isNonDockable: true, typeLabel: 'Tourist Beacon' };
  }

  // 3. Powerplay 2.0 Stronghold Carriers (ALWAYS checked BEFORE Fleet Carriers & Megaships!)
  if (sigT === 'strongholdcarrier' || cat === 'stronghold' || t.includes('stronghold') || /stronghold\s*carrier/i.test(bothNm) || /\$?(?:powerplay)?strongholdcarrier/i.test(rawNm)) {
    return { mapGroup: 'strongholds', stationCategory: 'stronghold', stationIcon: 'stronghold_carrier', isSurface: false, isNonDockable: false, typeLabel: 'Stronghold Carrier' };
  }

  // 4. Engineer Bases (Horizons + Colonia + Odyssey — ALWAYS shown when ENG toggle is on!)
  if (cat === 'engineer' || t.includes('engineer') || obj?.stationIcon === 'engineer_base' || (isSurfHint && ED_ENGINEER_BASES_FE.has(nmLow))) {
    return { mapGroup: 'engineers', stationCategory: 'engineer', stationIcon: 'engineer_base', isSurface: true, isNonDockable: false, typeLabel: 'Engineer Base' };
  }

  // 5. Dredgers & Megaships (checked BEFORE Fleet Carriers so Bulk Cruisers with XXX-XXX never hijack FC!)
  const isMegaSig = (sigT === 'megaship' || sigT === 'stationmegaship');
  const isMegaType = (t.includes('dredger') || t.includes('mega ship') || t.includes('megaship') || t.includes('generation ship'));
  const isMegaName = /\b(dredger|generation ship|rescue ship|detention centre|bulk cruiser|bulk cargo|flight operations|megaship|mega ship|tanker|science vessel|survey vessel|prison ship|hospital ship|agricultural vessel|research vessel|reformatory)\b/i.test(bothNm);
  if (isMegaSig || isMegaType || cat === 'megaship' || (isMegaName && !t.includes('coriolis') && !t.includes('orbis') && !t.includes('ocellus') && !t.includes('outpost'))) {
    if (t.includes('dredger') || /\bdredger\b/i.test(bothNm)) {
      return { mapGroup: 'megaships', stationCategory: 'megaship', stationIcon: 'dredger', isSurface: false, isNonDockable: true, typeLabel: 'Dredger' };
    }
    const nonDock = t.includes('non-dockable') || t.includes('nondockable') || t.includes('generation') ||
      (sigT === 'megaship' && obj?.isStation === false) ||
      (obj?.isStation === false && /bulk cruiser|bulk cargo|tanker|science vessel|survey vessel|agricultural vessel|prison ship|generation ship/i.test(bothNm));
    return {
      mapGroup: 'megaships',
      stationCategory: 'megaship',
      stationIcon: nonDock ? 'megaship_nondockable' : 'megaship_dockable',
      isSurface: false,
      isNonDockable: nonDock,
      typeLabel: nonDock ? 'Megaship (Non-Dockable)' : 'Megaship'
    };
  }

  // 6. Fleet Carriers & Squadron Carriers (ONLY genuine carriers!)
  if (sigT === 'squadroncarrier' || t.includes('squadron carrier')) {
    return { mapGroup: 'carriers', stationCategory: 'carrier', stationIcon: 'squadron_carrier', isSurface: false, isNonDockable: false, typeLabel: 'Squadron Carrier' };
  }
  if (sigT === 'fleetcarrier' || cat === 'carrier' || t.includes('fleet carrier') || t.includes('drake-class')) {
    const isDecom = t.includes('decommission') || nmLow.includes('decommission');
    return {
      mapGroup: 'carriers',
      stationCategory: 'carrier',
      stationIcon: isDecom ? 'fleet_carrier_decom' : 'fleet_carrier',
      isSurface: false,
      isNonDockable: false,
      typeLabel: isDecom ? 'Fleet Carrier (Decommissioning)' : 'Fleet Carrier'
    };
  }

  // 7. Space Installations (NO Tourist Beacons!)
  if (sigT === 'installation' || cat === 'installation' || t.includes('installation')) {
    return { mapGroup: 'installations', stationCategory: 'installation', stationIcon: 'installation', isSurface: false, isNonDockable: true, typeLabel: 'Space Installation' };
  }

  // 8. Planetary Surface Ports & Odyssey Settlements
  if (t.includes('odyssey settlement') || t.includes('settlement') || cat === 'settlement') {
    return { mapGroup: 'surface', stationCategory: 'settlement', stationIcon: 'settlement', isSurface: true, isNonDockable: false, typeLabel: 'Odyssey Settlement' };
  }
  if (isSurfHint) {
    return { mapGroup: 'surface', stationCategory: 'surface', stationIcon: 'surface_port', isSurface: true, isNonDockable: false, typeLabel: 'Planetary Port' };
  }

  // 9. Dockable Orbital Starports & Outposts (Authoritative SignalType -> Authoritative EDSM type -> Category)
  if (sigT === 'stationasteroid' || t.includes('asteroid')) {
    return { mapGroup: 'stations', stationCategory: 'starport', stationIcon: 'asteroid_base', isSurface: false, isNonDockable: false, typeLabel: 'Asteroid Base' };
  }
  if (sigT === 'stationorbis' || sigT === 'stationoneilorbis' || sigT === 'stationoneilcylinder' || t.includes('orbis')) {
    return { mapGroup: 'stations', stationCategory: 'starport', stationIcon: 'orbis', isSurface: false, isNonDockable: false, typeLabel: 'Orbis Starport' };
  }
  if (sigT === 'stationocellus' || sigT === 'stationbernalsphere' || t.includes('ocellus')) {
    return { mapGroup: 'stations', stationCategory: 'starport', stationIcon: 'ocellus', isSurface: false, isNonDockable: false, typeLabel: 'Ocellus Starport' };
  }
  if (sigT === 'stationdodec' || t.includes('dodec')) {
    return { mapGroup: 'stations', stationCategory: 'starport', stationIcon: 'dodec', isSurface: false, isNonDockable: false, typeLabel: 'Dodec Starport' };
  }
  if (sigT === 'outpost' || t.includes('outpost') || cat === 'outpost') {
    return { mapGroup: 'stations', stationCategory: 'outpost', stationIcon: 'outpost', isSurface: false, isNonDockable: false, typeLabel: 'Outpost' };
  }
  if (sigT === 'stationcoriolis' || t.includes('coriolis')) {
    return { mapGroup: 'stations', stationCategory: 'starport', stationIcon: 'coriolis', isSurface: false, isNonDockable: false, typeLabel: 'Coriolis Starport' };
  }
  if (obj?.isStation === false) {
    return { mapGroup: 'installations', stationCategory: 'installation', stationIcon: 'installation', isSurface: false, isNonDockable: true, typeLabel: 'Space Installation' };
  }
  return { mapGroup: 'stations', stationCategory: 'starport', stationIcon: 'coriolis', isSurface: false, isNonDockable: false, typeLabel: 'Orbital Station' };
}
window.classifySystemObject = classifySystemObject;

function inferStationIconType(st) {
  if (!st) return 'coriolis';
  return classifySystemObject(st).stationIcon;
}
window.inferStationIconType = inferStationIconType;

function extractCarrierCallsign(name) {
  const m = String(name || '').match(/\b([A-Z0-9]{3}-[A-Z0-9]{3})\b/i);
  return m ? m[1].toUpperCase() : '';
}

function isConstructionSiteEntry(s) {
  if (!s) return false;
  if (s.isConstructionSite) return true;
  const nm = String(s.name || '').trim();
  return /^(orbital|planetary) construction site\s*:/i.test(nm) || /^system colonisation ship/i.test(nm);
}

function isPureNonFacilitySignalName(name, signalType = '') {
  const stLow = String(signalType || '').toLowerCase().trim();
  if (['uss', 'combat', 'resourceextraction', 'navbeacon', 'codex', 'generic', 'titan'].includes(stLow)) return true;
  const nm = String(name || '').trim();
  return /^(Nav Beacon|Compromised Nav Beacon|Signal Source|Unidentified signal source|High Grade Emissions|Encoded Emissions|Degraded Emissions|Combat Zone|Conflict Zone|Power Conflict|Resource Extraction|Weapons Fire|Distress Call|Checkpoint|Ceremonial Comms|Convoy Dispersal|Notable Stellar Phenomena|Non-Human Signal|Pirate Activity|Unregistered Comms|Listening Post)/i.test(nm);
}

function getEffectiveSystemStations(sysName, explicitSignals = null) {
  const cleanSys = String(sysName || '').trim();
  if (!cleanSys || /^unknown(\s+system)?$/i.test(cleanSys)) {
    return { stations: [], carriers: [], totalCarriers: 0 };
  }

  const liveExp = window.latestExplorerData;
  const isLiveSys = liveExp && String(liveExp.systemName || '').trim().toLowerCase() === cleanSys.toLowerCase();
  const sigs = Array.isArray(explicitSignals)
    ? explicitSignals
    : (isLiveSys && Array.isArray(liveExp.signals) ? liveExp.signals : []);

  const liveSignalNameSet = new Set();
  sigs.forEach(sig => {
    if (sig && sig.name) liveSignalNameSet.add(String(sig.name).trim().toLowerCase());
  });
  const hasLiveJournalFeed = isLiveSys && liveSignalNameSet.size > 0;

  const stations = [];
  const carriers = [];
  const seenEdsmSlotKeys = new Set();
  const seenStationNames = new Set();
  const seenCarrierKeys = new Set();
  let edsmCarrierCount = 0;

  const st = window.astrogationState;
  const d = st && st.data;
  if (d && d.ok && d.found && String(st.systemName || '').toLowerCase() === cleanSys.toLowerCase()) {
    edsmCarrierCount = Number(d.carrierCount || 0);
    const pushEdsmItem = (s) => {
      if (!s || !s.name) return;
      const kName = String(s.name).trim().toLowerCase();
      if (isConstructionSiteEntry(s)) {
        if (hasLiveJournalFeed && !liveSignalNameSet.has(kName)) return;
        if (!hasLiveJournalFeed && /^orbital construction site\s*:/i.test(s.name)) return;
      }
      const cls = classifySystemObject(s);
      const normalized = {
        ...s,
        type: (s.type && s.type !== 'Station' && !/^orbital construction site\s*:/i.test(s.name)) ? s.type : cls.typeLabel,
        mapGroup: cls.mapGroup,
        stationCategory: cls.stationCategory,
        stationIcon: cls.stationIcon,
        isSurface: cls.isSurface,
        isNonDockable: cls.isNonDockable,
        pad: cls.isNonDockable ? '' : (s.pad || (cls.mapGroup === 'carriers' || cls.mapGroup === 'strongholds' ? 'L' : '?'))
      };
      if (cls.mapGroup === 'carriers') {
        const cs = extractCarrierCallsign(s.name) || kName;
        if (seenCarrierKeys.has(cs)) return;
        seenCarrierKeys.add(cs);
        carriers.push(normalized);
      } else {
        // Allow duplicate-named facilities at distinct bodies/distances (e.g. 2 Stronghold Carriers!)
        const slotKey = `${cls.mapGroup}|${kName}|${String(s.bodyName || '').toLowerCase()}|${Math.round(Number(s.distLS || 0))}`;
        if (seenEdsmSlotKeys.has(slotKey)) return;
        seenEdsmSlotKeys.add(slotKey);
        seenStationNames.add(kName);
        stations.push(normalized);
      }
    };

    if (Array.isArray(d.stations)) d.stations.forEach(pushEdsmItem);
    if (Array.isArray(d.carriers)) d.carriers.forEach(pushEdsmItem);
  }

  // Merge ONLY real persistent objects from live Journal FSSSignalDiscovered (NEVER pure signals!)
  sigs.forEach(sig => {
    if (!sig || !sig.name) return;
    const cat = String(sig.category || '').toUpperCase();
    const sigT = String(sig.signalType || '').toLowerCase().trim();
    if (isPureNonFacilitySignalName(sig.name, sigT)) return;

    const isFacilityCat = ['STATION', 'STRONGHOLD', 'CARRIER', 'MEGASHIP', 'INSTALLATION', 'BEACON'].includes(cat);
    const isFacilitySigType = ['fleetcarrier', 'squadroncarrier', 'strongholdcarrier', 'installation', 'megaship', 'stationmegaship', 'outpost', 'touristbeacon'].includes(sigT) || sigT.startsWith('station');
    if (!isFacilityCat && !isFacilitySigType) return;

    const cls = classifySystemObject({
      name: sig.name,
      rawName: sig.rawName || '',
      category: cat,
      signalType: sig.signalType || '',
      isStation: sig.isStation
    });

    if (cls.mapGroup === 'carriers') {
      const cs = extractCarrierCallsign(sig.name) || String(sig.name).trim().toLowerCase();
      if (seenCarrierKeys.has(cs)) return;
      seenCarrierKeys.add(cs);
      carriers.push({
        name: sig.name,
        type: cls.typeLabel,
        mapGroup: 'carriers',
        stationCategory: 'carrier',
        stationIcon: cls.stationIcon,
        isSurface: false,
        isNonDockable: false,
        bodyName: '',
        bodyId: null,
        pad: 'L',
        distLS: 0,
        economy: 'Private Enterprise',
        faction: 'Fleet Carrier',
        fromLiveJournal: true
      });
    } else {
      const kName = String(sig.name).trim().toLowerCase();
      if (seenStationNames.has(kName)) return;
      seenStationNames.add(kName);
      stations.push({
        name: sig.name,
        type: cls.typeLabel,
        mapGroup: cls.mapGroup,
        stationCategory: cls.stationCategory,
        stationIcon: cls.stationIcon,
        isSurface: cls.isSurface,
        isNonDockable: cls.isNonDockable,
        bodyName: '',
        bodyId: null,
        pad: cls.isNonDockable ? '' : (cls.stationCategory === 'outpost' ? 'M' : 'L'),
        distLS: 0,
        economy: '---',
        faction: '---',
        fromLiveJournal: true,
        hostUnresolved: true
      });
    }
  });

  return {
    stations,
    carriers,
    totalCarriers: Math.max(edsmCarrierCount, carriers.length)
  };
}
window.getEffectiveSystemStations = getEffectiveSystemStations;

function getAstrogationPreFssHint(sysName, fssComplete = false) {
  if (fssComplete) return null;
  const st = window.astrogationState;
  const d = st.data;
  if (!d || !d.ok || !d.found) return null;
  if (sysName && st.systemName.toLowerCase() !== String(sysName).toLowerCase()) return null;

  const hv = Array.isArray(d.highValueBodies) ? d.highValueBodies : [];
  const atmo = Array.isArray(d.atmoLandableBodies) ? d.atmoLandableBodies : [];
  const uniqueNames = new Set();
  hv.forEach(b => uniqueNames.add(b.shortName || b.name));
  atmo.forEach(b => uniqueNames.add(b.shortName || b.name));

  const totalInteresting = uniqueNames.size;
  if (totalInteresting > 0) {
    return {
      type: 'interest',
      count: totalInteresting,
      shortLabel: totalInteresting === 1
        ? 'POSSIBLE BODY OF INTEREST'
        : `${totalInteresting} POSSIBLE BODIES OF INTEREST`
    };
  }

  return null;
}
window.getAstrogationPreFssHint = getAstrogationPreFssHint;

function announceAstrogationPreFss(data) {
  const st = window.astrogationState;
  if (!data || !data.ok || !data.found) return;
  if (typeof covasSpeak !== 'function') return;
  if (typeof covasV2Config !== 'undefined' && covasV2Config?.events?.preFssHint === false) return;
  if (st.baselineSys === data.systemName) return;
  if (st.announcedSys === data.systemName) return;
  if (isCurrentSystemFssComplete()) return;

  const hint = getAstrogationPreFssHint(data.systemName, false);
  if (!hint || hint.type !== 'interest' || hint.count <= 0) return;

  st.announcedSys = data.systemName;
  const n = hint.count;
  const bodyWord = n === 1 ? 'possible body of interest' : `${n} possible bodies of interest`;
  const msg = (typeof pickCovasVariant === 'function')
    ? pickCovasVariant('pre_fss_poi', [
        `Galactic charts indicate ${bodyWord}. Full Spectrum System Scan recommended.`,
        `Pilots' Federation charts list ${bodyWord} in this system. Recommend full spectrum scan.`,
        `Commander, ${bodyWord} noted in galactic charts. Full Spectrum System Scan advised.`
      ])
    : `Galactic charts indicate ${bodyWord}. Full Spectrum System Scan recommended.`;
  covasSpeak(msg, `chart_${data.systemName}`, 30000, false, 'info');
}

function refreshConsumersAfterAstrogation() {
  if (window._edsmRefreshingConsumers) return;
  window._edsmRefreshingConsumers = true;
  try {
    ['edsmLiveBanner', 'edsmMiniBanner'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });

    const exp = window.latestExplorerData;
    if (exp && document.getElementById('explorerViewRoot') && window.explorerMainMode === 'live' && typeof window.updateExplorerLiveUI === 'function') {
      window.updateExplorerLiveUI(exp);
    } else if (exp && typeof renderScanAdviceBanner === 'function' && document.getElementById('expScanAdviceBar')) {
      renderScanAdviceBanner(Array.isArray(exp.bodies) ? exp.bodies : [], exp);
    }
    if (typeof updateDashboardMiniWidgets === 'function' && typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
      updateDashboardMiniWidgets(latestTelemetryPayload);
    }
    if (window.edOrreryInstances) {
      const stSysLow = String(window.astrogationState?.systemName || '').toLowerCase();
      Object.values(window.edOrreryInstances).forEach(inst => {
        if (inst && typeof inst.refreshStations === 'function' && String(inst.systemName || '').toLowerCase() === stSysLow) {
          inst.refreshStations(true);
        }
      });
    }
  } finally {
    window._edsmRefreshingConsumers = false;
  }
}

async function fetchAstrogationForSystem(sysName) {
  const clean = String(sysName || '').trim();
  if (!clean || /^unknown(\s+system)?$/i.test(clean)) return;

  const st = window.astrogationState;
  const sameSys = st.systemName.toLowerCase() === clean.toLowerCase();
  if (sameSys && (st.loading || st.data)) {
    return;
  }
  if (sameSys && st.failedAt && (Date.now() - st.failedAt) < EDSM_RETRY_COOLDOWN_MS) {
    return;
  }

  if (st.baselineSys === null) {
    st.baselineSys = clean;
  }

  st.systemName = clean;
  st.loading = true;
  st.data = null;
  st.failedAt = 0;

  try {
    const res = await fetch(`/api/edsm/system?name=${encodeURIComponent(clean)}`);
    const json = await res.json();
    if (st.systemName.toLowerCase() !== clean.toLowerCase()) return;

    st.loading = false;
    if (json && json.ok) {
      st.data = json;
      st.failedAt = 0;
      announceAstrogationPreFss(st.data);
    } else {
      st.data = null;
      st.failedAt = Date.now();
    }
  } catch (e) {
    if (st.systemName.toLowerCase() !== clean.toLowerCase()) return;
    st.loading = false;
    st.data = null;
    st.failedAt = Date.now();
  }

  refreshConsumersAfterAstrogation();
}

(function initAstrogationHooks() {
  if (window._edAstrogationHooked) return;
  window._edAstrogationHooked = true;

  const handleSys = (expObj) => {
    if (window._edsmRefreshingConsumers) return;
    const sysName = (expObj && expObj.systemName) ||
      (typeof cachedJournalState !== 'undefined' && cachedJournalState.currentSystem) || '';
    if (sysName && !/^unknown(\s+system)?$/i.test(sysName)) {
      fetchAstrogationForSystem(sysName);
    }
  };

  if (typeof window.updateExplorerLiveUI === 'function') {
    const origExp = window.updateExplorerLiveUI;
    window.updateExplorerLiveUI = function(explorer) {
      origExp(explorer);
      handleSys(explorer);
    };
  }

  if (typeof window.updateDashboardMiniWidgets === 'function') {
    const origMini = window.updateDashboardMiniWidgets;
    window.updateDashboardMiniWidgets = function(payload) {
      origMini(payload);
      handleSys(payload && payload.explorer);
    };
  }

  if (typeof window.updateOrreryMount === 'function') {
    const origOrr = window.updateOrreryMount;
    window.updateOrreryMount = function(mountId, systemName, bodies, options) {
      const res = origOrr(mountId, systemName, bodies, options);
      if (!window._edsmRefreshingConsumers && systemName && !/^unknown(\s+system)?$/i.test(String(systemName))) {
        fetchAstrogationForSystem(systemName);
      }
      return res;
    };
  }

  if (window.latestExplorerData && window.latestExplorerData.systemName) {
    handleSys(window.latestExplorerData);
  }
})();
