// js/records.js
// Astro-Cartography Career Records Tab (Ronde 3 Audit — v3.1: Neighbor-body COVAS record fix BUG-043, apostrophe-safe encoding BUG-044, request guards & Ledger sync BUG-046, uniform COVAS+COPY headers BUG-047, stable keyed registry & dead ticker cleanup BUG-049, Belt click + Exobio body label BUG-052):
//  - Inline RECORD INFO panel below 3D Record Orrery (no blocking pop-up on click; optional ⛶ expand to Holo-Screen)
//  - Career Top Rankings TOP 10 | 25 switch (backed by records_engine.js Top 25 leaderboards)
//  - Named planets/moons formatted as "BodyID [Name]" (e.g. "3 [Earth]") while procedural bodies stay clean
//  - Strictly record-focused COVAS briefings (no irrelevant body-type essays or unrelated bio signal chatter)
//  - Full-Height Extended 34 Codex Extremes (TODO-023) & 3D Record Orrery / 2D System Map (TODO-008)

window.explorerRecordsCache = window.explorerRecordsCache || null;
window.explorerRecordsVersion = window.explorerRecordsVersion || 0;
window.explorerRecordsLoading = false;
window.recordsExtremesFilter = window.recordsExtremesFilter || 'all'; // 'all' | 'planets' | 'stars' | 'systems'
window.recordsLeaderboardTab = window.recordsLeaderboardTab || 'valuable'; // 'valuable' | 'visited' | 'highg' | 'bodies' | 'exobio'
window.recordsLeaderboardLimit = (function loadRecLbLimit() {
    try {
        const v = Number(localStorage.getItem('ed_records_lb_limit'));
        return v === 25 ? 25 : 10;
    } catch (e) {
        return 10;
    }
})();

// Safe lookup registry for clickable records keyed by stable IDs (preserves highlight across filters/tabs & prevents memory growth — BUG-049)
window._recDetailRegistry = {};
window._recDetailOrder = [];
window._recActiveHoloContext = null;
window._recSelectedRegId = null;
window._recOrreryActiveSys = window._recOrreryActiveSys || '';
window._recOrreryRecordOrigin = null;

if (typeof STRICT_FULLSCREEN_ROOTS !== 'undefined' && Array.isArray(STRICT_FULLSCREEN_ROOTS)) {
    if (!STRICT_FULLSCREEN_ROOTS.includes('explorerRecordsGrid')) {
        STRICT_FULLSCREEN_ROOTS.push('explorerRecordsGrid');
    }
}

function recEsc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function recEncAttr(str) {
    if (typeof window.expEncAttr === 'function') return window.expEncAttr(str);
    return encodeURIComponent(String(str ?? '')).replace(/'/g, '%27');
}

function recCovasStyle() {
    return window.ED_HDR_COVAS_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:rgba(255,113,0,0.12); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
}

function recCopyStyle() {
    return window.ED_HDR_COPY_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-highlight); color:var(--ed-highlight); background:rgba(0,209,255,0.08); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
}

function recIcon(name, title = '', extraStyle = '') {
    if (typeof window.edHudIcon === 'function') {
        return window.edHudIcon(name, title, extraStyle);
    }
    return '';
}

function recLore() {
    return window.EDCodexLore || null;
}

// Named planets/moons format as "BodyID [Name]" (e.g. "3 [Earth]"); procedural bodies stay clean ("3 a")
function recStripSysPrefix(name, sysName) {
    const n = String(name || '').trim();
    const s = String(sysName || '').trim();
    if (!n || !s) return n;
    if (n.toLowerCase().startsWith(s.toLowerCase() + ' ')) {
        return n.slice(s.length + 1).trim();
    }
    return n;
}

function recIsProceduralBodyName(shortTxt) {
    const txt = String(shortTxt || '').trim();
    if (!txt) return true;
    if (/^body\s+\d+$/i.test(txt)) return true;
    return /^(?:[A-Z]{1,5}\s+)?\d+(?:\s+[A-Za-z0-9]{1,2})*$/.test(txt);
}

function recFormatBodyLabel(shortName, bodyName, sysName, bodyId, isStar = false) {
    const raw = shortName
        ? recStripSysPrefix(shortName, sysName)
        : recStripSysPrefix(bodyName || '', sysName);
    if (!raw || isStar) return raw;
    if (recIsProceduralBodyName(raw)) return raw;
    if (bodyId !== null && bodyId !== undefined && bodyId !== '' && Number(bodyId) < 999) {
        return `${bodyId} [${raw}]`;
    }
    return raw;
}

function syncRecordsGridForOrreryVisibility() {
    const grid = document.getElementById('explorerRecordsGrid');
    const orrPanel = document.getElementById('recPanelOrrery');
    const infoPanel = document.getElementById('recPanelInfo');
    if (!grid) return;
    if (grid.classList.contains('custom-layout')) return;

    const orrHidden = !orrPanel || orrPanel.classList.contains('widget-hidden');
    const infoHidden = !infoPanel || infoPanel.classList.contains('widget-hidden');

    if (orrHidden && infoHidden) {
        grid.style.gridTemplateColumns = '1.25fr 1fr';
    } else {
        grid.style.gridTemplateColumns = '1.12fr 1fr 1.08fr';
        if (orrPanel && !orrHidden) {
            orrPanel.style.gridColumn = '3';
            orrPanel.style.gridRow = infoHidden ? '1 / 3' : '1';
        }
        if (infoPanel && !infoHidden) {
            infoPanel.style.gridColumn = '3';
            infoPanel.style.gridRow = orrHidden ? '1 / 3' : '2';
        }
    }
}

async function updateRecordsOrreryPreview(systemName, bodyName = '', shortName = '', label = '', sourceItem = null) {
    const mount = document.getElementById('recOrreryMount');
    const badge = document.getElementById('recOrreryBadge');
    if (!mount || typeof window.updateOrreryMount !== 'function') return;
    if (!systemName || systemName === 'UNKNOWN') return;

    const reqSeq = (window._recOrreryReqSeq = (window._recOrreryReqSeq || 0) + 1);
    window._recOrreryActiveSys = systemName;
    window._recOrreryRecordOrigin = sourceItem ? { ...sourceItem } : null;

    if (badge) badge.innerText = `— ${String(systemName).toUpperCase()}${shortName && !recIsSameAsSystemName(shortName, systemName) ? ` · ${String(shortName).toUpperCase()}` : ''}`;
    const orrCopyBtn = document.getElementById('recOrreryCopyBtn');
    if (orrCopyBtn) {
        orrCopyBtn.style.display = 'inline-flex';
        orrCopyBtn.setAttribute('onclick', `expCopySystemName('${recEncAttr(systemName)}', this)`);
    }

    const sysDetail = await fetchSystemDetailForRecord(systemName);
    if (reqSeq !== window._recOrreryReqSeq) return;
    if (!sysDetail || !document.getElementById('recOrreryMount')) return;

    const bodies = Array.isArray(sysDetail.bodies) ? sysDetail.bodies : [];
    let focusKey = null;
    if (bodyName || shortName) {
        const matched = findRecordBodyInSystem(sysDetail, bodyName, shortName);
        if (matched && typeof expBodyKey === 'function') {
            focusKey = expBodyKey(matched);
            if (badge) {
                const disp = recFormatBodyLabel(matched.shortName, matched.name, sysDetail.systemName, matched.bodyId, matched.bodyType === 'Star');
                badge.innerText = `— ${String(sysDetail.systemName).toUpperCase()}${disp && !recIsSameAsSystemName(disp, sysDetail.systemName) ? ` · ${disp.toUpperCase()}` : ''}`;
            }
        }
    }

    window.updateOrreryMount('recOrreryMount', sysDetail.systemName, bodies, {
        selectedKey: focusKey,
        focusKey: focusKey,
        highlightKeys: focusKey ? [focusKey] : [],
        onSelectBody: (key, bodyObj) => {
            if (!bodyObj) return;
            // BUG-043: Only keep the career-record claim if the clicked body IS the actual record holder!
            const orig = window._recOrreryRecordOrigin;
            const isExactRecordBody = !!(
                orig &&
                orig.kind === 'body' &&
                orig.isRecordHolder !== false &&
                focusKey &&
                key === focusKey
            );
            if (isExactRecordBody) {
                openRecordDetailInline({ ...orig, isRecordHolder: true });
                return;
            }
            const subT = bodyObj.bodyType === 'Star' ? `Class ${bodyObj.starType || '?'} Star` : (bodyObj.planetClass || 'Planet');
            openRecordDetailInline({
                kind: 'body',
                isRecordHolder: false,
                title: 'SYSTEM BODY DOSSIER',
                systemName: sysDetail.systemName,
                bodyId: bodyObj.bodyId,
                bodyName: bodyObj.name || bodyObj.shortName || '',
                shortName: bodyObj.shortName || bodyObj.name || '',
                subType: subT,
                valueText: bodyObj.totalWorth ? recFmtCR(bodyObj.totalWorth) : (bodyObj.estValue ? recFmtCR(bodyObj.estValue) : '---'),
                extra: typeof expShortPlanetClass === 'function' ? expShortPlanetClass(subT) : subT,
                color: 'var(--ed-highlight)'
            });
        },
        onSelectBelt: (belt) => {
            // BUG-052: Support inspecting Asteroid Belts directly from Records System Map
            if (!belt || typeof renderBeltInfoInto !== 'function') return;
            const hdrBadge = document.getElementById('recInlineInfoBadge');
            if (hdrBadge) {
                hdrBadge.className = 'ed-badge info';
                hdrBadge.innerText = 'BELT';
            }
            renderBeltInfoInto('recInlineInfoContent', 'recInlineInfoBadge', belt, sysDetail.systemName, bodies, 'live');
        }
    });
}
window.updateRecordsOrreryPreview = updateRecordsOrreryPreview;

function recFmtInGameDateShort(isoOrMs) {
    const L = recLore();
    if (L && typeof L.formatInGameDateShort === 'function') return L.formatInGameDateShort(isoOrMs);
    if (!isoOrMs) return '---';
    const d = new Date(isoOrMs);
    if (Number.isNaN(d.getTime())) return '---';
    return `${d.getUTCFullYear() + 1286}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function recFmtInGameDateLong(isoOrMs) {
    const L = recLore();
    if (L && typeof L.formatInGameDateLong === 'function') return L.formatInGameDateLong(isoOrMs);
    return recFmtInGameDateShort(isoOrMs);
}

function recFmtInGameDateTime(ms) {
    if (!ms) return '---';
    const d = new Date(Number(ms));
    if (Number.isNaN(d.getTime())) return '---';
    const y = d.getUTCFullYear() + 1286;
    const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
    const da = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${y}-${mo}-${da} ${hh}:${mm} UTC`;
}

function recFmtRelTime(iso) {
    const L = recLore();
    if (L && typeof L.formatRelativeTime === 'function') return L.formatRelativeTime(iso);
    return '';
}

function recBuildRelDateSentence(iso, lead) {
    const L = recLore();
    if (L && typeof L.buildRelativeDatePhrase === 'function') return L.buildRelativeDatePhrase(iso, lead);
    return '';
}

function recFmtCR(num) {
    const n = Number(num || 0);
    if (n >= 1000000000) return `${(n / 1000000000).toFixed(2)}B CR`;
    if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M CR`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K CR`;
    return `${Math.round(n).toLocaleString()} CR`;
}

function recFmtCRSpeech(num) {
    const n = Number(num || 0);
    if (n >= 1000000000) return `${(n / 1000000000).toFixed(2)} billion credits`;
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)} million credits`;
    if (n >= 1000) return `${Math.round(n / 1000)} thousand credits`;
    return `${Math.round(n)} credits`;
}

function recFmtValue(val, unit) {
    if (val === null || val === undefined) return '---';
    if (unit === 'CR') return recFmtCR(val);
    if (unit === 'G') return `${Number(val).toFixed(2)} G`;
    if (unit === 'LY') return `${Number(val).toLocaleString()} LY`;
    if (unit === 'h') return `${Number(val).toFixed(2)} hrs`;
    if (unit === 'd') return `${Number(val).toLocaleString()} days`;
    if (unit === 'atm') {
        const n = Number(val);
        return `${n < 0.01 ? n.toFixed(4) : n.toLocaleString()} atm`;
    }
    if (unit === 'e') return `e = ${Number(val).toFixed(4)}`;
    if (unit === '°') return `${Number(val).toFixed(1)}°`;
    if (unit === 'ELW') return `${Number(val)} ELW`;
    if (unit === 'WW') return `${Number(val)} WW`;
    return `${Number(val).toLocaleString()} ${unit || ''}`.trim();
}

function recFmtValueSpeech(val, unit) {
    if (val === null || val === undefined) return '';
    if (unit === 'CR') return recFmtCRSpeech(val);
    if (unit === 'G') return `${Number(val).toFixed(2)} G`;
    if (unit === 'LY') return `${Number(val).toLocaleString()} light years`;
    if (unit === 'h') return `${Number(val).toFixed(2)} hours`;
    if (unit === 'd') return `${Number(val).toLocaleString()} days`;
    if (unit === 'ls') return `${Number(val).toLocaleString()} light seconds`;
    if (unit === 'km') return `${Number(val).toLocaleString()} kilometers`;
    if (unit === 'K') return `${Number(val).toLocaleString()} Kelvin`;
    if (unit === 'atm') return `${Number(val) < 0.01 ? Number(val).toFixed(4) : Number(val).toLocaleString()} atmospheres`;
    if (unit === 'e') return `eccentricity ${Number(val).toFixed(3)}`;
    if (unit === '°') return `${Number(val).toFixed(1)} degrees`;
    if (unit === 'EM') return `${Number(val).toFixed(2)} Earth masses`;
    if (unit === 'SM') return `${Number(val).toFixed(2)} solar masses`;
    if (unit === 'MY') return `${Number(val).toLocaleString()} million years`;
    if (unit === 'rings') return `${Number(val)} planetary rings`;
    if (unit === 'ELW') return `${Number(val)} Earth-like worlds`;
    if (unit === 'WW') return `${Number(val)} water worlds`;
    if (unit === 'worlds') return `${Number(val)} landable worlds`;
    return `${Number(val).toLocaleString()} ${unit || ''}`.trim();
}

function recFmtDurationCompact(totalSec) {
    const sec = Math.max(0, Math.floor(Number(totalSec || 0)));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (d > 0) return `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s`;
    if (h > 0) return `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
    return `${pad(m)}m ${pad(s)}s`;
}

function recFmtDurationSpeech(totalSec) {
    const sec = Math.max(0, Math.floor(Number(totalSec || 0)));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const parts = [];
    if (d > 0) parts.push(`${d} ${d === 1 ? 'day' : 'days'}`);
    if (h > 0) parts.push(`${h} ${h === 1 ? 'hour' : 'hours'}`);
    if (d === 0 && m > 0) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`);
    if (parts.length === 0) return 'less than a minute';
    return parts.join(' and ');
}

function recFmtCycleShort(cycleSec) {
    const sec = Number(cycleSec || 0);
    if (sec <= 0) return '';
    if (sec < 3600) return `Every ${Math.round(sec / 60)}m`;
    if (sec < 86400 * 2) return `Every ${(sec / 3600).toFixed(1)}h`;
    return `Every ${(sec / 86400).toFixed(1)}d`;
}

function recRollEventTargetMs(targetMs, cycleSec) {
    if (!targetMs) return null;
    let t = Number(targetMs);
    const now = Date.now();
    const cycMs = Number(cycleSec || 0) * 1000;
    if (t < now - 120000 && cycMs >= 60000) {
        const skips = Math.ceil((now - t) / cycMs);
        t += skips * cycMs;
    }
    return t;
}

function recCalcDistSol(starPos) {
    if (!Array.isArray(starPos) || starPos.length !== 3) return null;
    const x = Number(starPos[0]);
    const y = Number(starPos[1]);
    const z = Number(starPos[2]);
    if (Number.isNaN(x) || Number.isNaN(y) || Number.isNaN(z)) return null;
    return Number(Math.sqrt(x * x + y * y + z * z).toFixed(2));
}

function recIsSameAsSystemName(bodyLabel, sysName) {
    const a = String(bodyLabel || '').trim().toLowerCase();
    const b = String(sysName || '').trim().toLowerCase();
    return !!a && !!b && a === b;
}

function registerRecordDetail(stableKey, item) {
    const key = String(stableKey || `rec_${window._recDetailOrder.length}`);
    const recObj = { isRecordHolder: true, ...item, _regKey: key };
    if (!window._recDetailRegistry[key]) {
        window._recDetailOrder.push(key);
    }
    window._recDetailRegistry[key] = recObj;
    return key;
}

function highlightSelectedRecordEl(regId) {
    if (regId !== undefined && regId !== null) {
        window._recSelectedRegId = String(regId);
    }
    const target = window._recSelectedRegId;
    document.querySelectorAll('[data-rec-reg-id]').forEach(el => {
        const isSel = !!target && el.dataset.recRegId === target;
        el.classList.toggle('active-sel', isSel);
        el.classList.toggle('selected', isSel);
        if (el.classList.contains('mini-kpi-box')) {
            el.style.outline = isSel ? '2px solid var(--ed-orange)' : '';
            el.style.boxShadow = isSel ? 'inset 3px 0 0 var(--ed-orange), 0 0 12px rgba(255, 113, 0, 0.28)' : '';
            el.style.background = isSel ? 'rgba(255, 113, 0, 0.16)' : '';
        }
    });
}

async function openRecordSystemInLedger(encodedSysName, encodedBodyName = '') {
    const sysName = decodeURIComponent(encodedSysName || '');
    const bodyName = decodeURIComponent(encodedBodyName || '');
    if (!sysName || sysName === 'UNKNOWN') return;

    if (typeof closeHoloScreen === 'function') closeHoloScreen();

    window.explorerLedgerTab = 'all';
    window.explorerLedgerSearch = '';
    window.explorerLedgerQuickFilter = 'all';
    window.explorerSelectedLedgerSysName = sysName;
    window.explorerMainMode = 'ledger';

    const content = document.getElementById('contentArea');
    if (content && typeof window.renderExplorerView === 'function') {
        window.renderExplorerView(content);
    }

    // BUG-046: Await ledger cache before selecting target system so it never snaps back to list[0]
    if (typeof fetchExplorerLedger === 'function') {
        await fetchExplorerLedger(false);
    }
    window.explorerSelectedLedgerSysName = sysName;
    if (typeof selectLedgerSystem === 'function') {
        await selectLedgerSystem(recEncAttr(sysName));
        if (bodyName && window.explorerSelectedLedgerSysDetail && Array.isArray(window.explorerSelectedLedgerSysDetail.bodies)) {
            const lowTarget = bodyName.trim().toLowerCase();
            const found = window.explorerSelectedLedgerSysDetail.bodies.find(b =>
                String(b.name || '').trim().toLowerCase() === lowTarget ||
                String(b.shortName || '').trim().toLowerCase() === lowTarget
            );
            if (found && typeof expBodyKey === 'function' && typeof selectLedgerBody === 'function') {
                selectLedgerBody(recEncAttr(expBodyKey(found)));
            }
        }
    }
}

function setRecordsExtremesFilter(filter) {
    window.recordsExtremesFilter = filter || 'all';
    document.querySelectorAll('.rec-ext-filter').forEach(btn => {
        btn.classList.toggle('btn-outline', btn.dataset.filter !== window.recordsExtremesFilter);
    });
    renderRecordsExtremesTable();
}

function setRecordsLeaderboardTab(tab) {
    window.recordsLeaderboardTab = tab || 'valuable';
    document.querySelectorAll('.rec-lb-tab').forEach(btn => {
        btn.classList.toggle('btn-outline', btn.dataset.tab !== window.recordsLeaderboardTab);
    });
    renderRecordsLeaderboard();
}

function setRecordsLeaderboardLimit(limit) {
    const next = Number(limit) === 25 ? 25 : 10;
    window.recordsLeaderboardLimit = next;
    try {
        localStorage.setItem('ed_records_lb_limit', String(next));
    } catch (e) {}
    document.querySelectorAll('.rec-lb-limit-btn').forEach(btn => {
        btn.classList.toggle('btn-outline', Number(btn.dataset.limit) !== next);
    });
    renderRecordsLeaderboard();
}
window.setRecordsLeaderboardLimit = setRecordsLeaderboardLimit;

async function fetchExplorerRecords(force = false) {
    if (window.explorerRecordsLoading) return;
    const liveVer = window.latestExplorerData ? Number(window.latestExplorerData.ledgerVersion || 0) : 0;
    if (!force && window.explorerRecordsCache && window.explorerRecordsVersion === liveVer && liveVer > 0) {
        return;
    }

    window.explorerRecordsLoading = true;
    try {
        const res = await fetch('/api/explorer/records');
        if (!res.ok) return;
        const json = await res.json();
        if (json && json.ok) {
            window.explorerRecordsCache = json;
            window.explorerRecordsVersion = Number(json.ledgerVersion || liveVer || 1);
            if (window.explorerMainMode === 'records' && document.getElementById('explorerRecordsGrid')) {
                renderExplorerRecordsData();
            }
        }
    } catch (e) {
        console.error('[RECORDS] Fetch failed:', e);
    } finally {
        window.explorerRecordsLoading = false;
    }
}

async function fetchSystemDetailForRecord(sysName) {
    if (!sysName || sysName === 'UNKNOWN') return null;
    window._explorerSysDetailCache = window._explorerSysDetailCache || {};
    const ver = window.explorerRecordsVersion || window.explorerLedgerLoadedVersion || 1;
    const cacheKey = `${ver}|${sysName}`;
    if (window._explorerSysDetailCache[cacheKey]) {
        return window._explorerSysDetailCache[cacheKey];
    }
    try {
        const res = await fetch(`/api/explorer/system?name=${encodeURIComponent(sysName)}`);
        if (!res.ok) return null;
        const json = await res.json();
        if (json && json.ok && json.system) {
            window._explorerSysDetailCache[cacheKey] = json.system;
            return json.system;
        }
    } catch (e) {
        console.error('[RECORDS] System detail fetch failed:', e);
    }
    return null;
}

async function ensureCompletedOrganicsLoaded() {
    if (window.explorerLedgerCache && Array.isArray(window.explorerLedgerCache.completedOrganics)) {
        return window.explorerLedgerCache.completedOrganics;
    }
    try {
        const res = await fetch('/api/explorer/ledger');
        if (!res.ok) return [];
        const json = await res.json();
        if (json && json.ok) {
            window.explorerLedgerCache = json;
            window.explorerLedgerLoadedVersion = Number(json.ledgerVersion || 1);
            return Array.isArray(json.completedOrganics) ? json.completedOrganics : [];
        }
    } catch (e) {
        console.error('[RECORDS] Ledger fetch for exobiology history failed:', e);
    }
    return [];
}

function findRecordBodyInSystem(sysDetail, bodyName, shortName) {
    if (!sysDetail || !Array.isArray(sysDetail.bodies)) return null;
    const fullLow = String(bodyName || '').trim().toLowerCase();
    const shortLow = String(shortName || '').trim().toLowerCase();
    return sysDetail.bodies.find(b => {
        const bn = String(b.name || '').trim().toLowerCase();
        const sn = String(b.shortName || '').trim().toLowerCase();
        return (fullLow && (bn === fullLow || sn === fullLow)) || (shortLow && (sn === shortLow || bn === shortLow));
    }) || null;
}



// =========================================================================
// INLINE RECORD INFO PANEL + OPTIONAL FULLSCREEN HOLO-SCREEN EXPANSION
// =========================================================================
function isRecordHoloCurrentlyOpen() {
    const screen = document.getElementById('holoScreen');
    return !!(screen && screen.style.display === 'flex');
}

function prepareRecordHoloShell(headerTitle) {
    const screen = document.getElementById('holoScreen');
    const win = document.getElementById('holoWindow');
    const body = document.getElementById('holoBody');
    if (!screen || !win || !body) return null;

    const titleEl = screen.querySelector('.holo-title');
    if (titleEl) titleEl.innerText = headerTitle || 'CAREER RECORD TELEMETRY';

    win.classList.add('card');
    win.style.borderRadius = '6px';
    win.style.border = '2px solid var(--ed-highlight)';
    win.style.maxWidth = '960px';
    win.style.maxHeight = '88vh';

    win.style.animation = 'none';
    void win.offsetWidth;
    win.style.animation = '';

    body.style.overflowY = 'auto';
    body.style.flex = '1';
    body.style.minHeight = '0';
    body.style.paddingRight = '4px';

    screen.style.zIndex = '3600';
    screen.style.pointerEvents = 'auto';
    screen.onclick = (e) => {
        if (e.target === screen && typeof closeHoloScreen === 'function') {
            closeHoloScreen();
        }
    };

    const bubble = document.getElementById('holoBubble');
    if (bubble) bubble.style.display = 'none';

    screen.style.display = 'flex';
    return body;
}

// v12: Escape key handling centralized in modals.js (prevents closing underlying modals out of order)
window._recHoloEscBound = true;

async function openRecordDetailHoloById(regId) {
    const key = decodeURIComponent(String(regId ?? ''));
    const item = window._recDetailRegistry[key];
    if (!item) return;
    highlightSelectedRecordEl(key);

    // Sync the 3D Record Orrery / 2D System Map immediately
    if (item.systemName && item.systemName !== 'UNKNOWN') {
        updateRecordsOrreryPreview(item.systemName, item.bodyName || '', item.shortName || '', item.title || '', item);
    }

    // Default behavior: populate the inline RECORD INFO window (no blocking popup!)
    const inlineHost = document.getElementById('recInlineInfoContent');
    if (inlineHost) {
        await openRecordDetailInline(item);
    } else {
        await openRecordDetailHolo(item);
    }
}

async function loadRecordDetailContext(item, reqSeq) {
    let sysDetail = null;
    if (item.systemName && item.systemName !== 'UNKNOWN') {
        sysDetail = await fetchSystemDetailForRecord(item.systemName);
        if (reqSeq !== undefined && reqSeq !== window._recDetailReqSeq) return false;
    }

    let matchedBody = null;
    if (sysDetail && (item.kind === 'body' || item.bodyName || item.shortName)) {
        matchedBody = findRecordBodyInSystem(sysDetail, item.bodyName, item.shortName);
    }

    let speciesLogs = [];
    if (item.kind === 'exobio' && item.species) {
        const allOrg = await ensureCompletedOrganicsLoaded();
        if (reqSeq !== undefined && reqSeq !== window._recDetailReqSeq) return false;
        const targetSp = String(item.species).trim().toLowerCase();
        speciesLogs = allOrg.filter(o => String(o.species || '').trim().toLowerCase() === targetSp);
    }

    let recordSampleLog = null;
    if (item.kind === 'exobio' && speciesLogs.length > 0) {
        if (item.systemName) {
            recordSampleLog = speciesLogs.find(o =>
                String(o.system || '').toLowerCase() === String(item.systemName || '').toLowerCase() &&
                (!item.bodyName || String(o.bodyName || '').toLowerCase() === String(item.bodyName || '').toLowerCase())
            ) || speciesLogs[0];
        } else {
            recordSampleLog = speciesLogs[0];
        }
    }

    window._recActiveHoloContext = {
        item,
        sysDetail,
        matchedBody,
        inspectedBody: item.kind === 'body' ? matchedBody : null,
        speciesLogs,
        recordSampleLog,
        showSampleWorldDetail: speciesLogs.length <= 1
    };
    return true;
}

async function openRecordDetailInline(item) {
    if (!item) return;
    const inlinePane = document.getElementById('recInlineInfoContent');
    const inlineBadge = document.getElementById('recInlineInfoBadge');
    if (!inlinePane) {
        await openRecordDetailHolo(item);
        return;
    }

    const reqSeq = (window._recDetailReqSeq = (window._recDetailReqSeq || 0) + 1);

    if (inlineBadge) {
        inlineBadge.innerText = 'SYNCING...';
        inlineBadge.className = 'ed-badge info';
    }
    inlinePane.innerHTML = `
        <div style="padding:28px 14px; text-align:center; font-family:monospace; color:var(--ed-highlight); letter-spacing:1.2px; font-size:12px;">
            SYNCHRONIZING RECORD TELEMETRY...
        </div>
    `;

    const ok = await loadRecordDetailContext(item, reqSeq);
    if (!ok || reqSeq !== window._recDetailReqSeq) return;

    renderRecordDetailIntoTarget('recInlineInfoContent', 'recInlineBodyInfoContent', 'recInlineBodyInfoBadge', true);

    if (isRecordHoloCurrentlyOpen()) {
        renderRecordDetailIntoTarget('holoBody', 'recHoloBodyInfoContent', 'recHoloBodyInfoBadge', false);
    }
}

async function openRecordDetailHolo(item) {
    if (!item) return;
    const pane = prepareRecordHoloShell(`RECORD BRIEFING — ${String(item.title || 'TELEMETRY').toUpperCase()}`);
    if (!pane) return;

    const reqSeq = (window._recDetailReqSeq = (window._recDetailReqSeq || 0) + 1);

    pane.innerHTML = `
        <div style="padding:36px 20px; text-align:center; font-family:monospace; color:var(--ed-highlight); letter-spacing:1.5px;">
            SYNCHRONIZING ARCHIVE TELEMETRY...
        </div>
    `;

    const ok = await loadRecordDetailContext(item, reqSeq);
    if (!ok || reqSeq !== window._recDetailReqSeq) return;
    renderActiveRecordHoloBody();
}

function expandActiveRecordToHolo() {
    const ctx = window._recActiveHoloContext;
    if (!ctx || !ctx.item) return;
    const pane = prepareRecordHoloShell(`RECORD BRIEFING — ${String(ctx.item.title || 'TELEMETRY').toUpperCase()}`);
    if (!pane) return;
    renderRecordDetailIntoTarget('holoBody', 'recHoloBodyInfoContent', 'recHoloBodyInfoBadge', false);
}
window.expandActiveRecordToHolo = expandActiveRecordToHolo;

function renderActiveRecordViews() {
    if (document.getElementById('recInlineInfoContent')) {
        renderRecordDetailIntoTarget('recInlineInfoContent', 'recInlineBodyInfoContent', 'recInlineBodyInfoBadge', true);
    }
    if (isRecordHoloCurrentlyOpen()) {
        renderRecordDetailIntoTarget('holoBody', 'recHoloBodyInfoContent', 'recHoloBodyInfoBadge', false);
    }
}

function toggleRecSampleWorld() {
    const ctx = window._recActiveHoloContext;
    if (!ctx) return;
    ctx.showSampleWorldDetail = !ctx.showSampleWorldDetail;
    renderActiveRecordViews();
}

function inspectBodyInsideRecordHolo(encodedBodyKey) {
    const ctx = window._recActiveHoloContext;
    if (!ctx || !ctx.sysDetail || !Array.isArray(ctx.sysDetail.bodies)) return;
    const key = decodeURIComponent(encodedBodyKey || '');
    const found = ctx.sysDetail.bodies.find(b => typeof expBodyKey === 'function' && expBodyKey(b) === key);
    if (!found) return;
    ctx.inspectedBody = found;
    if (typeof window.focusOrreryBody === 'function') {
        window.focusOrreryBody('recOrreryMount', key);
    }
    renderActiveRecordViews();
}

function backToRecordSystemOverview() {
    const ctx = window._recActiveHoloContext;
    if (!ctx) return;
    ctx.inspectedBody = null;
    renderActiveRecordViews();
}

async function inspectLoggedScanFromExobioHolo(encodedSysName, encodedBodyName) {
    const sysName = decodeURIComponent(encodedSysName || '');
    const bodyName = decodeURIComponent(encodedBodyName || '');
    if (!sysName) return;
    const prev = window._recActiveHoloContext?.item || {};
    const nextItem = {
        kind: 'body',
        isRecordHolder: false,
        title: prev.species ? `EXOBIOLOGY LOG — ${prev.species.toUpperCase()}` : 'LOGGED EXOBIOLOGY BODY',
        valueText: prev.valueText || '',
        color: 'var(--ed-green)',
        systemName: sysName,
        bodyName,
        shortName: bodyName,
        subType: '',
        extra: prev.species || ''
    };
    updateRecordsOrreryPreview(sysName, bodyName, bodyName, nextItem.title);
    await openRecordDetailInline(nextItem);
}

function buildHoloCodexCardHtml(loreEntry, compact = false) {
    if (!loreEntry || !loreEntry.summary) return '';
    return `
        <div style="background:rgba(0, 209, 255, 0.05); border:1px solid var(--ed-border); border-left:3px solid var(--ed-highlight); padding:${compact ? '7px 9px' : '9px 12px'}; margin-bottom:${compact ? '8px' : '12px'};">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px; font-family:monospace; flex-wrap:wrap;">
                <span style="font-size:${compact ? '9.5px' : '10.5px'}; color:var(--ed-highlight); font-weight:bold; letter-spacing:1.2px;">${recEsc(loreEntry.category || "PILOTS' FEDERATION CODEX")}</span>
                <span style="font-size:${compact ? '9.5px' : '10.5px'}; color:var(--ed-orange); font-weight:bold;">${recEsc(loreEntry.title || '')}</span>
            </div>
            <div style="font-size:${compact ? '11.5px' : '12.5px'}; color:#d2dce8; line-height:1.42;">
                ${recEsc(loreEntry.summary)}
            </div>
        </div>
    `;
}

function buildHoloNotablesStripHtml(notables, isSystemLevel = false, compact = false) {
    if (!Array.isArray(notables) || notables.length === 0) return '';
    const sevColor = (sev) => {
        if (sev === 'danger') return 'var(--ed-red)';
        if (sev === 'warn') return 'var(--ed-warning)';
        if (sev === 'ok') return 'var(--ed-green)';
        return 'var(--ed-highlight)';
    };

    const pills = notables.map(n => {
        const col = sevColor(n.severity);
        const prefix = isSystemLevel && n.body ? `<b style="color:#fff;">${recEsc(n.body)}</b> · ` : '';
        return `<span class="exp-sig-pill" style="color:${col}; background:rgba(0,0,0,0.52); padding:${compact ? '2px 6px' : '3px 8px'}; font-size:${compact ? '10px' : '11px'};">${prefix}${recEsc(n.label)}</span>`;
    }).join('');

    return `
        <div style="background:rgba(255, 113, 0, 0.06); border:1px solid var(--ed-border); border-left:3px solid var(--ed-orange); padding:${compact ? '6px 9px' : '8px 11px'}; margin-bottom:${compact ? '8px' : '12px'};">
            <div style="font-size:${compact ? '9.5px' : '10.5px'}; color:var(--ed-orange); font-weight:bold; letter-spacing:1.2px; font-family:monospace; margin-bottom:4px;">
                ${recIcon('star', '', 'margin-right:4px;')}${isSystemLevel ? 'NOTABLE SYSTEM PHENOMENA' : 'NOTABLE TELEMETRY'}
            </div>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">${pills}</div>
        </div>
    `;
}

function renderActiveRecordHoloBody() {
    renderActiveRecordViews();
}

function renderRecordDetailIntoTarget(targetPaneId, bodyInfoTargetId, bodyBadgeTargetId, compact = false) {
    const pane = document.getElementById(targetPaneId);
    const ctx = window._recActiveHoloContext;
    if (!pane || !ctx) return;

    const L = recLore();
    const { item, sysDetail, inspectedBody, speciesLogs, recordSampleLog } = ctx;
    const accent = item.color || 'var(--ed-highlight)';
    const sysName = item.systemName || (sysDetail && sysDetail.systemName) || '';
    const encSys = recEncAttr(sysName);
    const activeBody = inspectedBody || (item.kind === 'body' ? ctx.matchedBody : null);
    const encActiveBody = recEncAttr(activeBody ? (activeBody.name || activeBody.shortName || '') : (item.bodyName || item.shortName || ''));
    const isActualRecord = item.isRecordHolder !== false;

    if (compact) {
        const inlineBadge = document.getElementById('recInlineInfoBadge');
        if (inlineBadge) {
            const bText = item.kind === 'exobio' ? 'EXOBIO' : (activeBody ? (activeBody.bodyType === 'Star' ? 'STAR' : 'BODY') : 'SYSTEM');
            inlineBadge.innerText = bText;
            inlineBadge.className = `ed-badge ${item.kind === 'exobio' ? 'ok' : 'info'}`;
        }
        const hdrCopyBtn = document.getElementById('recHeaderCopyBtn');
        if (hdrCopyBtn) {
            if (sysName && sysName !== 'UNKNOWN') {
                hdrCopyBtn.style.display = 'inline-flex';
                hdrCopyBtn.setAttribute('onclick', `expCopySystemName('${encSys}', this)`);
                hdrCopyBtn.title = `Copy system name: ${sysName}`;
            } else {
                hdrCopyBtn.style.display = 'none';
            }
        }
        const hdrLedgerBtn = document.getElementById('recHeaderLedgerBtn');
        if (hdrLedgerBtn) {
            if (sysName && sysName !== 'UNKNOWN') {
                hdrLedgerBtn.style.display = 'inline-flex';
                hdrLedgerBtn.setAttribute('onclick', `openRecordSystemInLedger('${encSys}','${encActiveBody}')`);
            } else {
                hdrLedgerBtn.style.display = 'none';
            }
        }
    }

    const distSol = sysDetail ? recCalcDistSol(sysDetail.starPos) : null;
    const starClass = (sysDetail && sysDetail.starClass) || item.starClass || '';
    const starSq = starClass && typeof expRenderStarSquare === 'function'
        ? expRenderStarSquare(starClass, sysDetail && sysDetail.starCategory)
        : '';

    const visSize = compact ? 58 : 80;
    let visualHtml = '';
    // Omit old simplistic SVG planet icon when activeBody is present (Body Info already renders the interactive HD 3D sphere preview!)
    if (L && typeof L.renderHoloVisualFrame === 'function') {
        if (item.kind === 'exobio' && !inspectedBody) {
            visualHtml = L.renderHoloVisualFrame('exobio', { species: item.species, genus: item.genus }, visSize);
        } else if (!activeBody) {
            visualHtml = L.renderHoloVisualFrame('system', { starClass, bodyCount: sysDetail?.bodies?.length || sysDetail?.bodyCount || 6 }, visSize);
        }
    }

    let codexEntry = null;
    let notablesHtml = '';
    if (item.kind === 'exobio' && !inspectedBody) {
        if (L) codexEntry = L.getExobioLore(item.species, item.genus);
        if (ctx.matchedBody && L) {
            const bNotes = L.getBodyAllNotables(ctx.matchedBody);
            if (bNotes.length > 0) notablesHtml = buildHoloNotablesStripHtml(bNotes, false, compact);
        }
    } else if (activeBody) {
        if (L) {
            codexEntry = L.getBodyLore(activeBody);
            notablesHtml = buildHoloNotablesStripHtml(L.getBodyAllNotables(activeBody), false, compact);
        }
    } else if (sysDetail) {
        if (L) {
            if (starClass) codexEntry = L.getStarLore(starClass);
            notablesHtml = buildHoloNotablesStripHtml(L.collectSystemNotables(sysDetail), true, compact);
        }
    }

    let dateMetaText = '';
    if (item.kind === 'exobio' && !inspectedBody) {
        const ts = recordSampleLog?.timestamp || speciesLogs[0]?.timestamp || '';
        if (ts) {
            dateMetaText = `Logged ${recFmtRelTime(ts)} (${recFmtInGameDateLong(ts)})`;
        }
    } else if (sysDetail && sysDetail.lastVisited) {
        dateMetaText = `Last visited ${recFmtRelTime(sysDetail.lastVisited)} (${recFmtInGameDateLong(sysDetail.lastVisited)})`;
    }

    const actionButtons = compact ? '' : `
        <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn btn-outline btn-small" style="${recCovasStyle()}" onclick="speakActiveRecordHoloBriefing()" title="Speak focused COVAS briefing">${recIcon('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
            ${sysName ? `<button type="button" class="btn btn-outline btn-small" style="${recCopyStyle()}" onclick="expCopySystemName('${encSys}', this)" title="Copy system name">${recIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>` : ''}
            ${sysName ? `<button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px; border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="openRecordSystemInLedger('${encSys}','${encActiveBody}')">LEDGER ↗</button>` : ''}
        </div>
    `;

    let subjectLine = '';
    if (item.kind === 'exobio' && !inspectedBody) {
        subjectLine = `${recIcon('bio', '', 'color:var(--ed-green); margin-right:5px;')}${recEsc(item.species || item.title)}`;
    } else if (activeBody) {
        const bDisp = recFormatBodyLabel(activeBody.shortName, activeBody.name, sysName, activeBody.bodyId, activeBody.bodyType === 'Star');
        if (recIsSameAsSystemName(bDisp, sysName)) {
            subjectLine = `${starSq}${recEsc(sysName)} <span style="color:var(--ed-highlight); font-size:${compact ? '11px' : '13px'};">— ${activeBody.bodyType === 'Star' ? 'PRIMARY STAR' : 'PRIMARY BODY'}</span>`;
        } else {
            subjectLine = `${starSq}${recEsc(sysName)} <span style="color:var(--ed-highlight);">— ${recEsc(bDisp)}</span>`;
        }
    } else if (sysName) {
        subjectLine = `${starSq}${recEsc(sysName)}`;
    } else {
        subjectLine = recEsc(item.title);
    }

    const subMetaParts = [];
    if (sysDetail) {
        if (starClass) subMetaParts.push(`Class ${starClass}`);
        if (distSol !== null) subMetaParts.push(`${distSol.toLocaleString()} LY`);
        if (sysDetail.systemAllegiance && sysDetail.systemAllegiance !== '---') subMetaParts.push(sysDetail.systemAllegiance);
        if (sysDetail.systemSecurity && sysDetail.systemSecurity !== '---') subMetaParts.push(sysDetail.systemSecurity);
        if (Number(sysDetail.visitCount || 0) > 0) subMetaParts.push(`${sysDetail.visitCount} visit${sysDetail.visitCount === 1 ? '' : 's'}`);
    } else if (item.extra) {
        subMetaParts.push(item.extra);
    }

    const headerHtml = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:${compact ? '10px' : '14px'}; flex-wrap:wrap; border-bottom:1px solid var(--ed-border); padding-bottom:${compact ? '8px' : '12px'}; margin-bottom:${compact ? '8px' : '12px'};">
            <div style="display:flex; align-items:center; gap:${compact ? '10px' : '14px'}; min-width:0; flex:1;">
                ${visualHtml}
                <div style="min-width:0; flex:1;">
                    <div style="font-size:${compact ? '10px' : '11px'}; color:var(--ed-orange); font-weight:bold; letter-spacing:1.4px; text-transform:uppercase; margin-bottom:2px;">
                        ${recEsc(item.title || 'CAREER RECORD')}
                    </div>
                    <div style="font-size:${compact ? '14.5px' : '19px'}; font-weight:bold; color:#fff; letter-spacing:0.8px; line-height:1.2; word-break:break-word;">
                        ${subjectLine}
                    </div>
                    ${subMetaParts.length > 0 ? `<div style="font-family:monospace; font-size:${compact ? '10.5px' : '12px'}; color:#9bb0c9; margin-top:3px;">${recEsc(subMetaParts.join(' · '))}</div>` : ''}
                    ${dateMetaText ? `<div style="font-family:monospace; font-size:${compact ? '10px' : '11.5px'}; color:var(--ed-highlight); margin-top:2px;">${recEsc(dateMetaText)}</div>` : ''}
                </div>
            </div>
            <div style="text-align:right; flex-shrink:0;">
                <div style="font-size:9px; color:#8fa3bc; letter-spacing:0.9px; font-family:monospace; text-transform:uppercase;">${isActualRecord ? 'RECORD' : 'EST. WORTH'}</div>
                <div style="font-size:${compact ? '15.5px' : '20px'}; font-weight:bold; color:${accent}; font-family:monospace;">${recEsc(item.valueText || '---')}</div>
                ${item.extra ? `<div style="font-size:10px; color:#9bb0c9; font-family:monospace; margin-top:1px;">${recEsc(item.extra)}</div>` : ''}
            </div>
        </div>
        ${(actionButtons || (item.kind === 'system' && inspectedBody)) ? `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:${compact ? '8px' : '12px'};">
            ${actionButtons}
            ${(item.kind === 'system' && inspectedBody) ? `<button type="button" class="btn btn-outline btn-small" style="${compact ? 'padding:2px 7px; font-size:10px;' : ''}" onclick="backToRecordSystemOverview()">← SYSTEM</button>` : ''}
        </div>
        ` : ''}
        ${buildHoloCodexCardHtml(codexEntry, compact)}
        ${notablesHtml}
    `;

    let detailBodyHtml = '';
    const kpiCols = compact ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)';

    if (activeBody && (item.kind === 'body' || inspectedBody)) {
        detailBodyHtml = `
            <div style="background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); padding:${compact ? '8px' : '12px'};">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                    <span style="font-size:${compact ? '10.5px' : '12px'}; font-weight:bold; letter-spacing:1.3px; color:var(--ed-highlight); font-family:monospace;">CELESTIAL BODY TELEMETRY</span>
                    <span id="${bodyBadgeTargetId}" class="ed-badge info">LOADING</span>
                </div>
                <div id="${bodyInfoTargetId}"></div>
            </div>
        `;
    } else if (item.kind === 'exobio') {
        const computedTotalFromLogs = speciesLogs.reduce((acc, o) => acc + Number(o.effectiveValue || o.firstValue || o.baseValue || 0), 0);
        const computedBestFromLogs = speciesLogs.reduce((mx, o) => Math.max(mx, Number(o.effectiveValue || o.firstValue || o.baseValue || 0)), 0);
        const totalEarned = Number(item.totalEarned ?? (computedTotalFromLogs > 0 ? computedTotalFromLogs : (item.rawValue ?? 0)));
        const loggedCount = Number(item.count || speciesLogs.length || (item.systemName ? 1 : 0));
        const bestSingle = Number(item.bestSingle ?? (computedBestFromLogs > 0 ? computedBestFromLogs : (item.rawValue ?? 0)));
        const firstLoggedCount = speciesLogs.filter(o => o.firstLogged).length;
        const minDist = speciesLogs[0]?.minDistanceM || item.minDistanceM || 500;

        const logsRowsHtml = speciesLogs.length > 0
            ? speciesLogs.slice(0, compact ? 16 : 40).map(o => {
                const eff = Number(o.effectiveValue || o.firstValue || o.baseValue || 0);
                const encS = recEncAttr(o.system || '');
                const encB = recEncAttr(o.bodyName || '');
                return `
                    <tr class="exp-row" onclick="inspectLoggedScanFromExobioHolo('${encS}','${encB}')" title="Inspect ${recEsc(o.system)} (${recEsc(o.bodyName)})">
                        <td style="color:#fff; font-weight:bold;">${recEsc(o.system || 'UNKNOWN')}</td>
                        <td style="color:var(--ed-highlight);">${recEsc(o.bodyName || '---')}</td>
                        <td>${o.firstLogged ? `<span class="exp-sig-pill" style="color:var(--ed-green);">${recIcon('flag')}<span>5×</span></span>` : `<span class="exp-sig-pill" style="color:#9bb0c9;">1×</span>`}</td>
                        <td class="num" style="color:var(--ed-green); font-weight:bold;">${recFmtCR(eff)}</td>
                        <td class="num" style="color:#8fa3bc;">${recFmtInGameDateShort(o.timestamp)}</td>
                    </tr>
                `;
            }).join('')
            : `<tr><td colspan="5" style="text-align:center; padding:14px; color:#7789a0; font-style:italic;">No individual sample timestamps archived for this species.</td></tr>`;

        const sampleWorldQuickMeta = ctx.matchedBody
            ? `${recEsc(sysName)} ${recEsc(recFormatBodyLabel(ctx.matchedBody.shortName, ctx.matchedBody.name, sysName, ctx.matchedBody.bodyId, false))} · ${recEsc(typeof expShortPlanetClass === 'function' ? expShortPlanetClass(ctx.matchedBody.planetClass) : (ctx.matchedBody.planetClass || 'Planet'))} · ${ctx.matchedBody.gravityG ? `${ctx.matchedBody.gravityG.toFixed(2)}G` : '—'}`
            : '';

        detailBodyHtml = `
            <div style="display:grid; grid-template-columns: ${kpiCols}; gap:6px; margin-bottom:${compact ? '8px' : '12px'};">
                <div class="mini-kpi-box" style="${compact ? 'padding:5px 7px;' : ''}">
                    <div class="mini-kpi-label">TOTAL EARNED</div>
                    <div class="mini-kpi-val" style="color:var(--ed-green); ${compact ? 'font-size:12.5px;' : ''}">${recFmtCR(totalEarned)}</div>
                </div>
                <div class="mini-kpi-box" style="${compact ? 'padding:5px 7px;' : ''}">
                    <div class="mini-kpi-label">BEST SAMPLE</div>
                    <div class="mini-kpi-val" style="color:var(--ed-orange); ${compact ? 'font-size:12.5px;' : ''}">${recFmtCR(bestSingle)}</div>
                </div>
                <div class="mini-kpi-box" style="${compact ? 'padding:5px 7px;' : ''}">
                    <div class="mini-kpi-label">LOGGED / 5×</div>
                    <div class="mini-kpi-val" style="color:var(--ed-highlight); ${compact ? 'font-size:12.5px;' : ''}">${loggedCount} <span style="font-size:10px; color:var(--ed-orange);">(${firstLoggedCount})</span></div>
                </div>
                <div class="mini-kpi-box" style="${compact ? 'padding:5px 7px;' : ''}">
                    <div class="mini-kpi-label">DIVERSITY</div>
                    <div class="mini-kpi-val" style="${compact ? 'font-size:12.5px;' : ''}">${minDist} m</div>
                </div>
            </div>

            ${ctx.matchedBody ? `
                <div style="background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); padding:${compact ? '7px 9px' : '9px 11px'}; margin-bottom:${compact ? '8px' : '12px'};">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                        <div style="min-width:0;">
                            <span style="font-size:10px; font-weight:bold; letter-spacing:1.1px; color:var(--ed-green); font-family:monospace;">SAMPLE WORLD</span>
                            <span style="font-size:10.5px; color:#9bb0c9; font-family:monospace; margin-left:6px;">${sampleWorldQuickMeta}</span>
                        </div>
                        <button type="button" class="btn btn-outline btn-small" style="padding:1px 7px; font-size:9.5px;" onclick="toggleRecSampleWorld()">
                            ${ctx.showSampleWorldDetail ? '▲ HIDE' : '▼ TELEMETRY'}
                        </button>
                    </div>
                    ${ctx.showSampleWorldDetail ? `
                        <div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border);">
                            <div style="display:flex; justify-content:flex-end; margin-bottom:4px;">
                                <span id="${bodyBadgeTargetId}" class="ed-badge ok">BODY</span>
                            </div>
                            <div id="${bodyInfoTargetId}"></div>
                        </div>
                    ` : ''}
                </div>
            ` : ''}

            <div style="background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); padding:${compact ? '7px' : '10px'};">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                    <span style="font-size:${compact ? '10.5px' : '11.5px'}; font-weight:bold; letter-spacing:1.2px; color:var(--ed-highlight); font-family:monospace;">VISTA GENOMICS LOGS (${speciesLogs.length})</span>
                    ${compact && speciesLogs.length > 16 ? `<button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="expandActiveRecordToHolo()">ALL ⛶</button>` : ''}
                </div>
                <div class="exp-table-wrap" style="max-height:${compact ? '185px' : '260px'};">
                    <table class="exp-table">
                        <thead>
                            <tr>
                                <th>SYSTEM</th>
                                <th>BODY</th>
                                <th>×</th>
                                <th class="num">PAYOUT</th>
                                <th class="num">DATE</th>
                            </tr>
                        </thead>
                        <tbody>${logsRowsHtml}</tbody>
                    </table>
                </div>
            </div>
        `;
    } else if (sysDetail) {
        const bodies = Array.isArray(sysDetail.bodies) ? sysDetail.bodies : [];
        const organics = Array.isArray(sysDetail.organics) ? sysDetail.organics : [];
        const statusLbl = typeof expGetStatusLabel === 'function' ? expGetStatusLabel(sysDetail) : (sysDetail.cartoStatus || 'unsold');

        const sortedBodies = bodies.slice().sort((a, b) => (b.totalWorth || b.estValue || 0) - (a.totalWorth || a.estValue || 0));
        const bodyRowsHtml = sortedBodies.length > 0
            ? sortedBodies.map(b => {
                const isStar = b.bodyType === 'Star';
                const shortType = isStar ? `Class ${b.starType || '?'} Star` : (typeof expShortPlanetClass === 'function' ? expShortPlanetClass(b.planetClass) : (b.planetClass || 'Planet'));
                const bKey = typeof expBodyKey === 'function' ? recEncAttr(expBodyKey(b)) : '';
                const bioVal = Number(b.estBioValue || 0);
                const hasNote = Array.isArray(b.notable) && b.notable.length > 0;
                const bDisp = recFormatBodyLabel(b.shortName, b.name, sysName, b.bodyId, isStar);
                return `
                    <tr class="exp-row" onclick="inspectBodyInsideRecordHolo('${bKey}')" title="Click to inspect full telemetry for ${recEsc(b.name)}">
                        <td style="color:#fff; font-weight:bold;">
                            ${isStar && typeof expRenderStarSquare === 'function' ? expRenderStarSquare(b.starType, b.starCategory) : ''}${recEsc(bDisp || b.name)}
                            ${b.footfalledByCmdr ? `<span style="color:var(--ed-green); margin-left:4px;" title="Your First Footfall">${recIcon('flag')}</span>` : ''}
                            ${hasNote ? `<span style="color:var(--ed-orange); margin-left:4px;" title="${recEsc(b.notable.map(n => n.label).join(' | '))}">${recIcon('star')}</span>` : ''}
                        </td>
                        <td style="color:#c8d6e5;">${recEsc(shortType)}</td>
                        ${compact ? '' : `<td class="num" style="color:${b.gravityG >= 2.0 ? 'var(--ed-red)' : '#b7c4d4'};">${isStar ? '—' : (b.gravityG ? `${b.gravityG.toFixed(2)}G` : '—')}</td>`}
                        <td class="num" style="color:var(--ed-orange);">${typeof expFmtCR === 'function' ? expFmtCR(b.estValue) : recFmtCR(b.estValue)}</td>
                        ${compact ? '' : `<td class="num" style="color:${bioVal > 0 ? 'var(--ed-green)' : '#66788e'};">${bioVal > 0 ? (typeof expFmtCR === 'function' ? expFmtCR(bioVal) : recFmtCR(bioVal)) : '—'}</td>`}
                        <td class="num" style="color:var(--ed-highlight); font-weight:bold;">${typeof expFmtCR === 'function' ? expFmtCR(b.totalWorth || b.estValue) : recFmtCR(b.totalWorth || b.estValue)}</td>
                    </tr>
                `;
            }).join('')
            : `<tr><td colspan="${compact ? 4 : 6}" style="text-align:center; padding:14px; color:#7789a0; font-style:italic;">No scanned bodies archived for this system.</td></tr>`;

        const orgSectionHtml = organics.length > 0 ? `
            <div style="background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); padding:${compact ? '7px' : '10px'}; margin-top:8px;">
                <div style="font-size:${compact ? '10.5px' : '11.5px'}; font-weight:bold; letter-spacing:1.2px; color:var(--ed-green); font-family:monospace; margin-bottom:5px;">
                    LOGGED EXOBIOLOGY (${organics.length})
                </div>
                <div style="display:grid; grid-template-columns: ${compact ? '1fr' : '1fr 1fr'}; gap:5px; font-family:monospace; font-size:${compact ? '11px' : '12px'};">
                    ${organics.map(o => `
                        <div style="display:flex; justify-content:space-between; gap:8px; padding:4px 7px; background:rgba(0,0,0,0.45); border-left:2px solid var(--ed-green);">
                            <span style="color:#e2f5e8; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${recEsc(o.species)} <span style="color:#8fa3bc;">(${recEsc(o.bodyName || '')})</span></span>
                            <span style="color:var(--ed-green); font-weight:bold; flex-shrink:0;">${recFmtCR(o.effectiveValue || o.baseValue)}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        ` : '';

        detailBodyHtml = `
            <div style="display:grid; grid-template-columns: ${kpiCols}; gap:6px; margin-bottom:${compact ? '8px' : '12px'};">
                <div class="mini-kpi-box" style="${compact ? 'padding:5px 7px;' : ''}">
                    <div class="mini-kpi-label">DIST. FROM SOL</div>
                    <div class="mini-kpi-val" style="color:var(--ed-highlight); ${compact ? 'font-size:12.5px;' : ''}">${distSol !== null ? `${distSol.toLocaleString()} LY` : '---'}</div>
                </div>
                <div class="mini-kpi-box" style="${compact ? 'padding:5px 7px;' : ''}">
                    <div class="mini-kpi-label">BODIES</div>
                    <div class="mini-kpi-val" style="${compact ? 'font-size:12.5px;' : ''}">${bodies.length}${sysDetail.bodyCount > 0 ? ` / ${sysDetail.bodyCount}` : ''}</div>
                </div>
                <div class="mini-kpi-box" style="${compact ? 'padding:5px 7px;' : ''}">
                    <div class="mini-kpi-label">CARTO VALUE</div>
                    <div class="mini-kpi-val" style="color:var(--ed-orange); ${compact ? 'font-size:12.5px;' : ''}">${recFmtCR(sysDetail.totalCartoValue || 0)}</div>
                </div>
                <div class="mini-kpi-box" style="${compact ? 'padding:5px 7px;' : ''}">
                    <div class="mini-kpi-label">EXOBIO LOGGED</div>
                    <div class="mini-kpi-val" style="color:var(--ed-green); ${compact ? 'font-size:12.5px;' : ''}">${recFmtCR(sysDetail.totalExoLoggedEffective || 0)}</div>
                </div>
            </div>

            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; font-family:monospace; font-size:${compact ? '10.5px' : '12px'}; padding:5px 8px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); margin-bottom:8px;">
                <span><span class="status-pill ${statusLbl}">${statusLbl.toUpperCase()}</span></span>
                <span>ECON: <b style="color:#fff;">${recEsc(sysDetail.systemEconomy || 'None')}</b></span>
                <span>STATE: <b style="color:var(--ed-orange);">${recEsc(sysDetail.systemState || 'None')}</b></span>
                <span>VISITED: <b style="color:#fff;">${recFmtInGameDateShort(sysDetail.lastVisited)}</b></span>
            </div>

            <div style="background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); padding:${compact ? '7px' : '10px'};">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                    <span style="font-size:${compact ? '10.5px' : '11.5px'}; font-weight:bold; letter-spacing:1.2px; color:var(--ed-highlight); font-family:monospace;">SCANNED BODIES (${bodies.length})</span>
                    <span style="font-size:9.5px; color:#8fa3bc; font-family:monospace;">Click body → inspect</span>
                </div>
                <div class="exp-table-wrap" style="max-height:${compact ? '185px' : '260px'};">
                    <table class="exp-table">
                        <thead>
                            <tr>
                                <th>BODY</th>
                                <th>TYPE</th>
                                ${compact ? '' : '<th class="num">GRAV</th>'}
                                <th class="num">CARTO</th>
                                ${compact ? '' : '<th class="num">BIO</th>'}
                                <th class="num">TOTAL</th>
                            </tr>
                        </thead>
                        <tbody>${bodyRowsHtml}</tbody>
                    </table>
                </div>
            </div>
            ${orgSectionHtml}
        `;
    } else {
        detailBodyHtml = `
            <div style="padding:16px; background:rgba(0,0,0,0.42); border:1px dashed var(--ed-border); font-family:monospace; font-size:12px; color:#9bb0c9; text-align:center;">
                Full cached archive telemetry is unavailable for this entry. Click <b>SYNC ALL JOURNALS</b> to rebuild local archive records.
            </div>
        `;
    }

    pane.innerHTML = headerHtml + detailBodyHtml;

    if (typeof renderBodyInfoInto === 'function' && document.getElementById(bodyInfoTargetId)) {
        const targetB = activeBody || ctx.matchedBody;
        if (targetB && sysDetail && Array.isArray(sysDetail.bodies)) {
            renderBodyInfoInto(
                bodyInfoTargetId,
                bodyBadgeTargetId,
                sysDetail.bodies,
                expBodyKey(targetB),
                sysDetail.organics || []
            );
        }
    }
}

// =========================================================================
// RECORD-FOCUSED COVAS BRIEFING (NO IRRELEVANT BODY-TYPE LORE OR UNRELATED BIO CHATTER)
// =========================================================================
function getRecTopicFlags(title) {
    const t = String(title || '').toLowerCase();
    return {
        isBio: /\b(bio|exobio|organic|species|genus|biological)\b/.test(t),
        isCartoVal: /valuable|carto|body value|payout|worth/.test(t),
        isGravity: /gravity|high-g/.test(t),
        isTemp: /hottest|coldest|temp/.test(t),
        isPressure: /pressure|atmo/.test(t),
        isSize: /largest|smallest|radius|massive/.test(t),
        isOrbit: /orbit|rotation|day|eccentric|tilt|closest|furthest/.test(t),
        isRing: /\bring/.test(t),
        isAge: /oldest|youngest|age/.test(t),
        isVisited: /visited/.test(t),
        isElwWw: /earth-like|water world/.test(t),
        isLandable: /landable/.test(t),
        isDistSol: /furthest from sol/.test(t),
        isLargestSys: /largest system/.test(t)
    };
}

function speakActiveRecordHoloBriefing() {
    const ctx = window._recActiveHoloContext;
    if (!ctx || typeof window.covasSpeakNow !== 'function') return;

    const L = recLore();
    const { item, sysDetail, inspectedBody, matchedBody, speciesLogs, recordSampleLog } = ctx;
    const activeBody = inspectedBody || (item.kind === 'body' ? matchedBody : null);
    const flags = getRecTopicFlags(item.title);
    const parts = [];

    const valSpoken = item.rawValue !== undefined && item.unit
        ? recFmtValueSpeech(item.rawValue, item.unit)
        : (item.valueText || '');

    // --- 1. EXOBIOLOGY RECORD BRIEFING (bio lore IS relevant here) ---
    if (item.kind === 'exobio' && !inspectedBody) {
        const sp = item.species || 'this specimen';
        const cnt = Number(item.count || speciesLogs.length || 1);
        const computedTot = speciesLogs.reduce((acc, o) => acc + Number(o.effectiveValue || o.firstValue || o.baseValue || 0), 0);
        const tot = Number(item.totalEarned ?? (computedTot > 0 ? computedTot : (item.rawValue ?? 0)));
        const best = Number(item.bestSingle ?? item.rawValue ?? 0);
        const firsts = speciesLogs.filter(o => o.firstLogged).length;
        const ts = recordSampleLog?.timestamp || speciesLogs[0]?.timestamp || '';

        if (item.title && /top single/i.test(item.title)) {
            parts.push(`Commander, ${sp} stands as your highest-paying single exobiology discovery to date, worth ${recFmtCRSpeech(best)}.`);
            if (item.systemName) {
                const distSol = sysDetail ? recCalcDistSol(sysDetail.starPos) : null;
                const distBit = distSol !== null && distSol >= 100 ? `, over ${Math.round(distSol).toLocaleString()} light years from Sol` : '';
                parts.push(`You sampled it in ${item.systemName} on body ${item.bodyName || 'the surface'}${distBit}.`);
            }
            if (ts) {
                const dateLine = recBuildRelDateSentence(ts, 'That sample was logged');
                if (dateLine) parts.push(dateLine);
            }
        } else {
            parts.push(`Commander, you've logged ${sp} ${cnt} ${cnt === 1 ? 'time' : 'times'} across your career, earning ${recFmtCRSpeech(tot)} in total.`);
            if (firsts > 0) {
                parts.push(`${firsts} of those ${firsts === 1 ? 'discovery' : 'discoveries'} earned the five-times First Logged bonus.`);
            }
            if (ts) {
                const dateLine = recBuildRelDateSentence(ts, 'Your most recent sample was logged');
                if (dateLine) parts.push(dateLine);
            }
        }

        if (matchedBody && matchedBody.footfalledByCmdr) {
            parts.push('You were also the first Commander to set foot on that world.');
        }

        if (matchedBody && L) {
            const hazardNotes = L.getBodyAllNotables(matchedBody)
                .filter(n => ['THARGOID', 'GUARDIAN', 'HIGH_G', 'COLLISION'].includes(n.type));
            if (hazardNotes.length > 0) {
                parts.push(`Notable hazard: ${hazardNotes[0].speech}.`);
            }
        }

        const exoLore = L ? L.getExobioLore(item.species, item.genus) : null;
        if (exoLore && exoLore.speech) parts.push(exoLore.speech);

        window.covasSpeakNow(parts.join(' '), 'info');
        return;
    }

    // --- 2. BODY RECORD (or body clicked inside a System Record) ---
    if (activeBody) {
        const label = activeBody.shortName || activeBody.name || 'this body';
        const sysName = (sysDetail && sysDetail.systemName) || item.systemName || '';
        const isStar = activeBody.bodyType === 'Star';
        const distSol = sysDetail ? recCalcDistSol(sysDetail.starPos) : null;
        const isPrimarySameName = recIsSameAsSystemName(label, sysName);
        const subjectPhrase = isPrimarySameName
            ? (isStar ? `the primary star of ${sysName}` : sysName)
            : `body ${label} in ${sysName}`;
        const isDirectBodyRecord = item.kind === 'body' && item.isRecordHolder !== false;

        if (isDirectBodyRecord) {
            parts.push(`Commander, ${subjectPhrase} holds your career record for ${(({'most bio signals (system)':'the most biological signals found in a single system','most bio signals (1 body)':'the most biological signals found on a single body','most earth-like worlds (system)':'the most Earth-like worlds found in a single system','most water worlds (system)':'the most water worlds found in a single system','most landable worlds (system)':'the most landable worlds found in a single system','most rings (single body)':'the most planetary rings found on a single body','highest value body (carto)':'the highest cartography value on a single body','most valuable exobio planet':'the most valuable exobiology world on record'}[String(item.title || '').trim().toLowerCase()]) || String(item.title || 'career record').toLowerCase().replace(/\s*\(system\)/g, ' found in a single system').replace(/\s*\((?:1 body|single body)\)/g, ' found on a single body'))}${valSpoken ? `, measured at ${valSpoken}` : ''}.`);
        } else {
            parts.push(`Here is the telemetry dossier for ${subjectPhrase}.`);
        }

        if (sysDetail && sysDetail.lastVisited) {
            const visitLine = recBuildRelDateSentence(sysDetail.lastVisited, 'You last visited this system');
            if (visitLine) parts.push(visitLine);
        }

        if (isStar) {
            const st = activeBody.starType || 'unknown';
            if (isDirectBodyRecord) {
                parts.push(`Classification: class ${st} star.`);
            } else {
                const massBit = activeBody.stellarMass ? `${Number(activeBody.stellarMass).toFixed(2)} solar masses` : '';
                const tempBit = activeBody.tempK ? `${Number(activeBody.tempK).toLocaleString()} Kelvin` : '';
                const extraStats = [massBit, tempBit].filter(Boolean).join(' at ');
                parts.push(`It is a class ${st} star${extraStats ? `, ${extraStats}` : ''}.`);
            }
        } else {
            const pc = String(activeBody.planetClass || 'planet').replace(/Sudarsky /i, '').toLowerCase();
            const isTfc = activeBody.terraformState && activeBody.terraformState !== '' && activeBody.terraformState !== 'None';

            if (isDirectBodyRecord) {
                const prefixes = [];
                if (flags.isGravity || flags.isLandable) {
                    prefixes.push(activeBody.landable ? 'landable' : 'non-landable');
                }
                if (isTfc && flags.isCartoVal) {
                    prefixes.push('terraformable');
                }
                const prefixTxt = prefixes.length > 0 ? `${prefixes.join(' ')} ` : '';
                parts.push(`Classification: ${prefixTxt}${pc}.`);

                if (flags.isCartoVal) {
                    parts.push(activeBody.mappedByCmdr ? 'It has been surface mapped.' : 'It has not yet been surface mapped.');
                }
                if (flags.isBio && Number(activeBody.bioSignals || 0) > 0) {
                    parts.push(`Sensors recorded ${activeBody.bioSignals} biological signal${activeBody.bioSignals === 1 ? '' : 's'} here.`);
                }
                if (flags.isPressure && activeBody.atmosphere && !/^(none|no atmosphere)$/i.test(String(activeBody.atmosphere).trim())) {
                    parts.push(`Atmosphere type: ${String(activeBody.atmosphere).toLowerCase()}.`);
                }
                if (flags.isRing && Array.isArray(activeBody.rings) && activeBody.rings.length > 0 && !/most rings/i.test(String(item.title || ''))) {
                    parts.push(`It carries ${activeBody.rings.length} planetary ring${activeBody.rings.length === 1 ? '' : 's'}.`);
                }
                if (activeBody.footfalledByCmdr) {
                    parts.push('You claimed First Footfall on its surface.');
                }
            } else {
                const landBit = activeBody.landable ? 'landable' : 'non-landable';
                const gravBit = activeBody.gravityG ? `${Number(activeBody.gravityG).toFixed(2)} G gravity` : '';
                const tempBit = activeBody.tempK ? `${Number(activeBody.tempK).toLocaleString()} Kelvin` : '';
                const statsJoin = [gravBit, tempBit].filter(Boolean).join(' at ');
                parts.push(`It is a ${landBit} ${isTfc ? 'terraformable ' : ''}${pc}${statsJoin ? ` with ${statsJoin}` : ''}.`);
                if (activeBody.footfalledByCmdr) {
                    parts.push('You claimed First Footfall on its surface.');
                }
                if (Number(activeBody.bioSignals || 0) > 0) {
                    parts.push(`Sensors recorded ${activeBody.bioSignals} biological signal${activeBody.bioSignals === 1 ? '' : 's'} here.`);
                }
                const estVal = Number(activeBody.estValue || 0);
                if (estVal > 0) {
                    parts.push(`Cartography value is estimated at ${recFmtCRSpeech(estVal)}.`);
                }
            }
        }

        if (L) {
            const allNotes = L.getBodyAllNotables(activeBody);
            const relevantNotes = isDirectBodyRecord
                ? allNotes.filter(n => ['THARGOID', 'GUARDIAN', 'COLLISION'].includes(n.type))
                : allNotes;
            if (relevantNotes.length > 0) {
                parts.push(`Notably, scans highlight ${relevantNotes.slice(0, 2).map(n => n.speech).join(' and ')}.`);
            }
        }

        if (distSol !== null && distSol >= 100 && !flags.isDistSol) {
            parts.push(`This system lies ${Math.round(distSol).toLocaleString()} light years from Sol.`);
        }

        window.covasSpeakNow(parts.join(' '), 'info');
        return;
    }

    // --- 3. SYSTEM RECORD BRIEFING ---
    const sysName = (sysDetail && sysDetail.systemName) || item.systemName || 'this system';
    const distSol = sysDetail ? recCalcDistSol(sysDetail.starPos) : null;

    parts.push(`Commander, ${sysName} holds your career milestone for ${String(item.title || 'this system record').toLowerCase()}${valSpoken ? `, at ${valSpoken}` : ''}.`);

    if (sysDetail) {
        if (sysDetail.lastVisited) {
            const visitLine = recBuildRelDateSentence(sysDetail.lastVisited, 'You last visited this system');
            if (visitLine) parts.push(visitLine);
        }

        const disc = Array.isArray(sysDetail.bodies) ? sysDetail.bodies.length : 0;
        const tot = Number(sysDetail.bodyCount || 0);
        const visits = Number(sysDetail.visitCount || 1);

        if (flags.isDistSol) {
            parts.push(`${disc}${tot > 0 ? ` of ${tot}` : ''} orbital bodies are catalogued here.`);
        } else if (flags.isVisited) {
            const alg = sysDetail.systemAllegiance && sysDetail.systemAllegiance !== '---' ? sysDetail.systemAllegiance : '';
            const sec = sysDetail.systemSecurity && sysDetail.systemSecurity !== '---' ? String(sysDetail.systemSecurity).toLowerCase() : '';
            const meta = [alg, sec].filter(Boolean).join(', ');
            if (meta) parts.push(`Jurisdiction: ${meta}.`);
        } else if (flags.isLargestSys || flags.isElwWw || flags.isLandable) {
            parts.push(`${disc}${tot > 0 ? ` of ${tot}` : ''} orbital bodies are catalogued across ${visits} ${visits === 1 ? 'visit' : 'visits'}.`);
        } else if (flags.isCartoVal || flags.isBio) {
            const carto = Number(sysDetail.totalCartoValue || 0);
            const exo = Number(sysDetail.totalExoLoggedEffective || 0);
            const valParts = [];
            if (flags.isCartoVal && carto > 0) valParts.push(`${recFmtCRSpeech(carto)} in Universal Cartographics data`);
            if ((flags.isBio || /most valuable/i.test(String(item.title || ''))) && exo > 0) {
                valParts.push(`${recFmtCRSpeech(exo)} in logged exobiology`);
            }
            if (valParts.length > 0) parts.push(`Totals include ${valParts.join(' and ')}.`);
        }

        if (distSol !== null && distSol >= 100 && !flags.isDistSol) {
            parts.push(`This system lies ${Math.round(distSol).toLocaleString()} light years from Sol.`);
        }

        if (L) {
            const sysNotes = L.collectSystemNotables(sysDetail)
                .filter(n => n.severity === 'danger' || /COLLISION|THARGOID|GUARDIAN/i.test(String(n.label || '')));
            if (sysNotes.length > 0) {
                parts.push(`Caution: ${sysNotes[0].label.toLowerCase()} on body ${sysNotes[0].body}.`);
            }
        }
    }

    window.covasSpeakNow(parts.join(' '), 'info');
}

window.openRecordDetailHoloById = openRecordDetailHoloById;
window.openRecordDetailInline = openRecordDetailInline;
window.inspectBodyInsideRecordHolo = inspectBodyInsideRecordHolo;
window.backToRecordSystemOverview = backToRecordSystemOverview;
window.inspectLoggedScanFromExobioHolo = inspectLoggedScanFromExobioHolo;
window.speakActiveRecordHoloBriefing = speakActiveRecordHoloBriefing;
window.toggleRecSampleWorld = toggleRecSampleWorld;

// =========================================================================
// RECORDS VIEW SHELL (CODEX EXTREMES + MILESTONES + TOP 10/25 + ORRERY + INLINE RECORD INFO)
// =========================================================================
function buildExplorerRecordsHtml() {
    const ef = window.recordsExtremesFilter || 'all';
    const lb = window.recordsLeaderboardTab || 'valuable';
    const lim = window.recordsLeaderboardLimit === 25 ? 25 : 10;

    return `
        <div id="explorerViewRoot" style="display:flex; flex-direction:column; gap:10px; flex:1; min-height:0;">
            <!-- CAREER TOTALS KPI STRIP -->
            <div class="card" style="margin:0; padding:8px 14px; flex-shrink:0;">
                <div id="recordsKpiStrip" style="display:grid; grid-template-columns: repeat(7, 1fr); gap:8px; font-family:monospace;">
                    <div class="mini-kpi-box"><div class="mini-kpi-label">SYSTEMS</div><div class="mini-kpi-val" style="color:var(--ed-highlight);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">BODIES SCANNED</div><div class="mini-kpi-val">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">EARTH-LIKES</div><div class="mini-kpi-val" style="color:var(--ed-green);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">WATER WORLDS</div><div class="mini-kpi-val" style="color:var(--ed-highlight);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">AMMONIA / TFC</div><div class="mini-kpi-val" style="color:var(--ed-orange);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">NEUTRON / BH</div><div class="mini-kpi-val" style="color:var(--ed-highlight);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">EXOBIO SPECIES</div><div class="mini-kpi-val" style="color:var(--ed-green);">---</div></div>
                </div>
            </div>

            <!-- FULLSCREEN LOCKED RECORDS GRID (3 COLUMNS: EXTREMES | MILESTONES + TOP 10/25 | 3D ORRERY + INLINE RECORD INFO) -->
            <div id="explorerRecordsGrid" class="editable-layout-root" data-layout-key="ed_layout_explorer_records_v5" style="display:grid; grid-template-columns: 1.12fr 1fr 1.08fr; grid-template-rows: 0.94fr 1.06fr; gap:12px; flex:1; min-height:0;">

                <!-- LEFT PANEL (FULL HEIGHT): EXTENDED CODEX EXTREMES (34 RECORDS) -->
                <div class="hud-panel card layout-panel" id="recPanelExtremes" style="grid-row: 1 / 3; grid-column: 1; padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">CODEX EXTREMES <span id="recExtremesCount" style="color:#8fa3bc; font-size:11px; font-weight:normal;"></span></h3>
                        <div style="display:flex; gap:4px; flex-wrap:wrap;">
                            <button class="btn ${ef === 'all' ? '' : 'btn-outline'} btn-small rec-ext-filter" data-filter="all" onclick="setRecordsExtremesFilter('all')">ALL</button>
                            <button class="btn ${ef === 'planets' ? '' : 'btn-outline'} btn-small rec-ext-filter" data-filter="planets" onclick="setRecordsExtremesFilter('planets')">PLANETS</button>
                            <button class="btn ${ef === 'stars' ? '' : 'btn-outline'} btn-small rec-ext-filter" data-filter="stars" onclick="setRecordsExtremesFilter('stars')">STARS</button>
                            <button class="btn ${ef === 'systems' ? '' : 'btn-outline'} btn-small rec-ext-filter" data-filter="systems" onclick="setRecordsExtremesFilter('systems')">SYSTEMS</button>
                        </div>
                    </div>
                    <div class="exp-table-wrap">
                        <table class="exp-table">
                            <thead>
                                <tr>
                                    <th>RECORD</th>
                                    <th>VALUE</th>
                                    <th>BODY / SYSTEM</th>
                                    <th>TYPE</th>
                                </tr>
                            </thead>
                            <tbody id="recExtremesTbody">
                                <tr><td colspan="4" style="text-align:center; padding:24px; color:var(--ed-highlight);">Computing career extremes...</td></tr>
                            </tbody>
                        </table>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- MIDDLE TOP PANEL: GALACTIC & SYSTEM MILESTONES -->
                <div class="hud-panel card layout-panel" id="recPanelMilestones" style="grid-row: 1; grid-column: 2; padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">GALACTIC MILESTONES</h3>
                        <span style="font-size:10px; color:#7789a0; font-family:monospace;">Click → Info + 3D</span>
                    </div>
                    <div id="recMilestonesBox" style="flex:1; min-height:0; overflow-y:auto; display:grid; grid-template-columns: 1fr 1fr; gap:8px; align-content:start; padding-right:4px;">
                        <div style="color:#666; padding:16px; font-style:italic;">Loading milestones...</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- MIDDLE BOTTOM PANEL: TOP LEADERBOARDS (TOP 10 | 25) -->
                <div class="hud-panel card layout-panel" id="recPanelLeaderboards" style="grid-row: 2; grid-column: 2; padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-shrink:0; flex-wrap:wrap;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">CAREER TOP RANKINGS</h3>
                        <div style="display:inline-flex; gap:3px; align-items:center;">
                            <button type="button" class="btn ${lim === 10 ? '' : 'btn-outline'} btn-small rec-lb-limit-btn" data-limit="10" style="padding:1px 6px; font-size:9.5px;" onclick="setRecordsLeaderboardLimit(10)">TOP 10</button>
                            <button type="button" class="btn ${lim === 25 ? '' : 'btn-outline'} btn-small rec-lb-limit-btn" data-limit="25" style="padding:1px 6px; font-size:9.5px;" onclick="setRecordsLeaderboardLimit(25)">TOP 25</button>
                        </div>
                    </div>
                    <div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:7px; flex-shrink:0;">
                        <button class="btn ${lb === 'valuable' ? '' : 'btn-outline'} btn-small rec-lb-tab" data-tab="valuable" onclick="setRecordsLeaderboardTab('valuable')">TOP SYSTEMS</button>
                        <button class="btn ${lb === 'visited' ? '' : 'btn-outline'} btn-small rec-lb-tab" data-tab="visited" onclick="setRecordsLeaderboardTab('visited')">VISITED</button>
                        <button class="btn ${lb === 'highg' ? '' : 'btn-outline'} btn-small rec-lb-tab" data-tab="highg" onclick="setRecordsLeaderboardTab('highg')">HIGH-G</button>
                        <button class="btn ${lb === 'bodies' ? '' : 'btn-outline'} btn-small rec-lb-tab" data-tab="bodies" onclick="setRecordsLeaderboardTab('bodies')">TOP BODIES</button>
                        <button class="btn ${lb === 'exobio' ? '' : 'btn-outline'} btn-small rec-lb-tab" data-tab="exobio" onclick="setRecordsLeaderboardTab('exobio')">EXOBIO</button>
                    </div>
                    <div id="recLeaderboardWrap" class="exp-table-wrap">
                        <div style="color:#666; padding:16px; font-style:italic; text-align:center;">Loading rankings...</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- RIGHT TOP PANEL: 3D RECORD ORRERY / 2D SYSTEM MAP -->
                <div class="hud-panel card layout-panel" id="recPanelOrrery" style="grid-row: 1; grid-column: 3; padding:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-shrink:0;">
                        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                            <h3 class="hud-title layout-drag-handle" style="margin:0; white-space:nowrap;">SYSTEM MAP</h3>
                            <span id="recOrreryBadge" style="font-family:monospace; font-size:11.5px; color:var(--ed-highlight); font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">SELECT RECORD</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            <button type="button" class="btn btn-outline btn-small" style="${recCovasStyle()}" onclick="speakActiveRecordHoloBriefing()" title="Speak focused COVAS briefing for active selection">${recIcon('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
                            <button id="recOrreryCopyBtn" type="button" class="btn btn-outline btn-small" style="${recCopyStyle()} display:none;" onclick="" title="Copy system name">${recIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>
                        </div>
                    </div>
                    <div id="recOrreryMount" style="flex:1; min-height:0; width:100%; position:relative;"></div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- RIGHT BOTTOM PANEL: INLINE RECORD INFO & TELEMETRY -->
                <div class="hud-panel card layout-panel" id="recPanelInfo" style="grid-row: 2; grid-column: 3; padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
                        <div style="display:flex; align-items:center; gap:7px;">
                            <h3 class="hud-title layout-drag-handle" style="margin:0;">RECORD INFO</h3>
                            <span id="recInlineInfoBadge" class="ed-badge info">READY</span>
                        </div>
                        <div style="display:flex; gap:5px; align-items:center; flex-shrink:0;">
                            <button type="button" class="btn btn-outline btn-small" style="${recCovasStyle()}" onclick="speakActiveRecordHoloBriefing()" title="Speak focused COVAS briefing">${recIcon('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
                            <button id="recHeaderCopyBtn" type="button" class="btn btn-outline btn-small" style="${recCopyStyle()} display:none;" onclick="" title="Copy system name">${recIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>
                            <button id="recHeaderLedgerBtn" type="button" class="btn btn-outline btn-small" style="display:none; padding:2px 7px; font-size:10px; border-color:var(--ed-border); color:#c8d8eb; align-items:center;" onclick="" title="Open system in System Ledger">LEDGER ↗</button>
                        </div>
                    </div>
                    <div id="recInlineInfoContent" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px;">
                        <div style="color:#7789a0; text-align:center; padding:24px 10px; font-style:italic; font-family:monospace; font-size:12px;">
                            Select any record from Codex Extremes, Milestones, or Top Rankings to inspect its telemetry here.
                        </div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

            </div>
        </div>
    `;
}

function renderExplorerRecordsData() {
    const data = window.explorerRecordsCache;
    if (!data || !data.ok) return;

    syncRecordsGridForOrreryVisibility();
    window._recDetailRegistry = {};
    window._recDetailOrder = [];

    const c = data.counts || {};
    const kpiStrip = document.getElementById('recordsKpiStrip');
    if (kpiStrip) {
        kpiStrip.innerHTML = `
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">SYSTEMS VISITED</div>
                <div class="mini-kpi-val" style="color:var(--ed-highlight);">${Number(c.systemsVisited || 0).toLocaleString()}</div>
            </div>
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">BODIES / MAPPED</div>
                <div class="mini-kpi-val">${Number(c.bodiesScanned || 0).toLocaleString()} <span style="font-size:10px; color:var(--ed-green);">(${Number(c.mappedBodies || 0).toLocaleString()} DSS)</span></div>
            </div>
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">EARTH-LIKE WORLDS</div>
                <div class="mini-kpi-val" style="color:var(--ed-green);">${Number(c.earthLikes || 0).toLocaleString()}</div>
            </div>
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">WATER WORLDS</div>
                <div class="mini-kpi-val" style="color:var(--ed-highlight);">${Number(c.waterWorlds || 0).toLocaleString()}</div>
            </div>
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">AMMONIA / TERRAFORM</div>
                <div class="mini-kpi-val" style="color:var(--ed-orange);">${Number(c.ammoniaWorlds || 0).toLocaleString()} <span style="font-size:10px; color:#8fa3bc;">/ ${Number(c.terraformables || 0).toLocaleString()}</span></div>
            </div>
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">NEUTRON / BLACK HOLES</div>
                <div class="mini-kpi-val" style="color:var(--ed-highlight);">${Number(c.neutronStars || 0).toLocaleString()} <span style="font-size:10px; color:#8fa3bc;">/ ${Number(c.blackHoles || 0).toLocaleString()}</span></div>
            </div>
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">EXOBIO SPECIES / GENUS</div>
                <div class="mini-kpi-val" style="color:var(--ed-green);">${Number(c.exobioUniqueSpecies || 0).toLocaleString()} <span style="font-size:10px; color:#8fa3bc;">/ ${Number(c.exobioUniqueGenuses || 0).toLocaleString()}</span></div>
            </div>
        `;
    }

    renderRecordsMilestones();
    renderRecordsExtremesTable();
    renderRecordsLeaderboard();

    // Auto-populate BOTH 3D Record Orrery and Inline RECORD INFO with the top record on first open
    if (!window._recActiveHoloContext && window._recDetailOrder.length > 0) {
        const defaultKey = window._recDetailOrder.find(k => window._recDetailRegistry[k] && window._recDetailRegistry[k].title === 'MOST VALUABLE SYSTEM') || window._recDetailOrder[0];
        openRecordDetailHoloById(defaultKey);
    } else if (window._recActiveHoloContext) {
        highlightSelectedRecordEl(window._recSelectedRegId);
        renderRecordDetailIntoTarget('recInlineInfoContent', 'recInlineBodyInfoContent', 'recInlineBodyInfoBadge', true);
        const curItem = window._recActiveHoloContext.item;
        if (curItem && curItem.systemName && !document.querySelector('#recOrreryMount canvas')) {
            updateRecordsOrreryPreview(curItem.systemName, curItem.bodyName || '', curItem.shortName || '', curItem.title || '', curItem);
        }
    }
}

function renderRecordsMilestones() {
    const box = document.getElementById('recMilestonesBox');
    const data = window.explorerRecordsCache;
    if (!box || !data) return;

    const m = data.milestones || {};
    const cards = [
        { title: 'FURTHEST FROM SOL', rec: m.furthestFromSol, color: 'var(--ed-highlight)' },
        { title: 'MOST VALUABLE SYSTEM', rec: m.mostValuableSystem, color: 'var(--ed-orange)' },
        { title: 'HIGHEST CARTO SYSTEM', rec: m.highestCartoSystem, color: 'var(--ed-orange)' },
        { title: 'HIGHEST EXOBIO SYSTEM', rec: m.highestExobioSystem, color: 'var(--ed-green)' },
        { title: 'MOST VISITED SYSTEM', rec: m.mostVisitedSystem, color: 'var(--ed-highlight)' },
        { title: 'LARGEST SYSTEM', rec: m.largestSystem, color: '#fff' }
    ];

    let html = cards.map(item => {
        const r = item.rec;
        if (!r) {
            return `
                <div class="mini-kpi-box" style="padding:8px 10px;">
                    <div class="mini-kpi-label">${item.title}</div>
                    <div class="mini-kpi-val" style="color:#555;">---</div>
                </div>
            `;
        }
        const valText = recFmtValue(r.value, r.unit);
        const regId = registerRecordDetail(`ms:${item.title}`, {
            kind: 'system',
            title: item.title,
            systemName: r.systemName,
            rawValue: r.value,
            unit: r.unit,
            valueText: valText,
            extra: r.extra || '',
            color: item.color
        });
        return `
            <div class="mini-kpi-box" data-rec-reg-id="${recEsc(regId)}" style="padding:8px 10px; cursor:pointer;" onclick="openRecordDetailHoloById('${recEncAttr(regId)}')" title="Inspect ${recEsc(r.systemName)} in Record Info & 3D Orrery">
                <div class="mini-kpi-label">${item.title}</div>
                <div class="mini-kpi-val" style="color:${item.color}; font-size:14px;">${valText}</div>
                <div style="font-size:10.5px; color:#fff; margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                    ${recEsc(r.systemName)}${r.extra ? ` <span style="color:#7789a0;">· ${recEsc(r.extra)}</span>` : ''}
                </div>
            </div>
        `;
    }).join('');

    const topExoWorld = m.bestExobioPlanet || m.bestSingleExobio;
    if (topExoWorld) {
        const isPlanetRecord = !!m.bestExobioPlanet;
        const valText = recFmtCR(topExoWorld.value);
        const cardTitle = isPlanetRecord ? 'MOST VALUABLE EXOBIO PLANET' : 'TOP SINGLE EXOBIOLOGY SAMPLE';
        const exoBodyDisp = recFormatBodyLabel(topExoWorld.shortName, topExoWorld.bodyName, topExoWorld.systemName, topExoWorld.bodyId, false) || topExoWorld.bodyName || '';
        const regId = registerRecordDetail('ms:topExoWorld', {
            kind: isPlanetRecord ? 'body' : 'exobio',
            title: cardTitle,
            species: topExoWorld.species || '',
            systemName: topExoWorld.systemName,
            bodyId: topExoWorld.bodyId ?? null,
            bodyName: topExoWorld.bodyName,
            shortName: topExoWorld.shortName || topExoWorld.bodyName,
            rawValue: topExoWorld.value,
            bestSingle: topExoWorld.value,
            unit: 'CR',
            valueText: valText,
            extra: topExoWorld.extra || '',
            color: 'var(--ed-green)'
        });
        const subLine = isPlanetRecord
            ? `${recEsc(topExoWorld.systemName)} <span style="color:var(--ed-highlight); font-weight:bold;">(${recEsc(exoBodyDisp)})</span>`
            : `${recEsc(topExoWorld.species)} <span style="color:#8fa3bc; font-weight:normal;">— ${recEsc(topExoWorld.systemName)} (${recEsc(exoBodyDisp)})</span>`;
        html += `
            <div class="mini-kpi-box" data-rec-reg-id="${recEsc(regId)}" style="grid-column: 1 / 3; padding:8px 10px; cursor:pointer; border-color:var(--ed-green);" onclick="openRecordDetailHoloById('${recEncAttr(regId)}')" title="Inspect ${recEsc(cardTitle)} in Record Info & System Map">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div>
                        <div class="mini-kpi-label">${cardTitle}</div>
                        <div style="color:#fff; font-weight:bold; font-size:12px;">${recIcon('bio', '', 'color:var(--ed-green); margin-right:4px;')}${subLine}</div>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                        <div style="color:var(--ed-green); font-weight:bold; font-size:14px;">${valText}</div>
                        <div style="font-size:9px; color:var(--ed-orange);">${recEsc(topExoWorld.extra)}</div>
                    </div>
                </div>
            </div>
        `;
    }

    box.innerHTML = html;
    highlightSelectedRecordEl(window._recSelectedRegId);
}

function renderRecordsExtremesTable() {
    const tbody = document.getElementById('recExtremesTbody');
    const cntEl = document.getElementById('recExtremesCount');
    const data = window.explorerRecordsCache;
    if (!tbody || !data) return;

    const ex = data.extremes || {};
    const filter = window.recordsExtremesFilter || 'all';

    const rows = [
        // Planets (23)
        { cat: 'planets', label: 'Highest Gravity (Landable)', rec: ex.highestGravityLandable, color: 'var(--ed-red)' },
        { cat: 'planets', label: 'Lowest Gravity (Landable)', rec: ex.lowestGravityLandable, color: 'var(--ed-green)' },
        { cat: 'planets', label: 'Highest Gravity (All Worlds)', rec: ex.highestGravityAny, color: 'var(--ed-orange)' },
        { cat: 'planets', label: 'Highest Single Body Value', rec: ex.highestValueBody, color: 'var(--ed-orange)' },
        { cat: 'planets', label: 'Most Bio Signals (1 Body)', rec: ex.mostBioSignalsBody, color: 'var(--ed-green)' },
        { cat: 'planets', label: 'Hottest Planet', rec: ex.hottestPlanet, color: 'var(--ed-red)' },
        { cat: 'planets', label: 'Coldest Planet', rec: ex.coldestPlanet, color: 'var(--ed-highlight)' },
        { cat: 'planets', label: 'Hottest Landable World', rec: ex.hottestLandable, color: 'var(--ed-red)' },
        { cat: 'planets', label: 'Coldest Landable World', rec: ex.coldestLandable, color: 'var(--ed-highlight)' },
        { cat: 'planets', label: 'Highest Atmospheric Pressure', rec: ex.highestPressure, color: 'var(--ed-orange)' },
        { cat: 'planets', label: 'Lowest Atmospheric Pressure', rec: ex.lowestPressure, color: 'var(--ed-highlight)' },
        { cat: 'planets', label: 'Largest Planet Radius', rec: ex.largestPlanet, color: '#fff' },
        { cat: 'planets', label: 'Smallest Planet Radius', rec: ex.smallestPlanet, color: '#fff' },
        { cat: 'planets', label: 'Most Massive Planet', rec: ex.mostMassivePlanet, color: '#fff' },
        { cat: 'planets', label: 'Fastest Orbital Period', rec: ex.fastestOrbit, color: 'var(--ed-highlight)' },
        { cat: 'planets', label: 'Fastest Rotation (Shortest Day)', rec: ex.fastestRotation, color: 'var(--ed-highlight)' },
        { cat: 'planets', label: 'Slowest Rotation (Longest Day)', rec: ex.slowestRotation, color: '#c8d6e5' },
        { cat: 'planets', label: 'Most Eccentric Orbit', rec: ex.mostEccentricOrbit, color: 'var(--ed-warning)' },
        { cat: 'planets', label: 'Highest Axial Tilt', rec: ex.highestAxialTilt, color: 'var(--ed-warning)' },
        { cat: 'planets', label: 'Closest Planet to Arrival', rec: ex.closestBodyLS, color: 'var(--ed-orange)' },
        { cat: 'planets', label: 'Furthest Body from Arrival', rec: ex.furthestBodyLS, color: 'var(--ed-orange)' },
        { cat: 'planets', label: 'Largest Ring System', rec: ex.largestRingSystem, color: 'var(--ed-highlight)' },
        { cat: 'planets', label: 'Most Rings (Single Body)', rec: ex.mostRingsBody, color: 'var(--ed-highlight)' },

        // Stars (7)
        { cat: 'stars', label: 'Largest Star Radius', rec: ex.largestStar, color: 'var(--ed-orange)' },
        { cat: 'stars', label: 'Smallest Star Radius', rec: ex.smallestStar, color: 'var(--ed-highlight)' },
        { cat: 'stars', label: 'Hottest Star Surface', rec: ex.hottestStar, color: 'var(--ed-highlight)' },
        { cat: 'stars', label: 'Coldest Star Surface', rec: ex.coldestStar, color: 'var(--ed-orange)' },
        { cat: 'stars', label: 'Most Massive Star', rec: ex.mostMassiveStar, color: 'var(--ed-orange)' },
        { cat: 'stars', label: 'Oldest Star', rec: ex.oldestStar, color: '#fff' },
        { cat: 'stars', label: 'Youngest Star', rec: ex.youngestStar, color: 'var(--ed-green)' },

        // Systems (4)
        { cat: 'systems', label: 'Most Earth-Like Worlds (System)', rec: ex.mostElwSystem, color: 'var(--ed-green)' },
        { cat: 'systems', label: 'Most Water Worlds (System)', rec: ex.mostWwSystem, color: 'var(--ed-highlight)' },
        { cat: 'systems', label: 'Most Bio Signals (System)', rec: ex.mostBioSystem, color: 'var(--ed-green)' },
        { cat: 'systems', label: 'Most Landable Worlds (System)', rec: ex.mostLandablesSystem, color: 'var(--ed-orange)' }
    ].filter(r => filter === 'all' || r.cat === filter);

    const visible = rows.filter(r => !!r.rec);
    if (cntEl) cntEl.innerText = `(${visible.length})`;

    if (visible.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:24px; color:#666; font-style:italic;">No records logged for this category yet.</td></tr>`;
        return;
    }

    tbody.innerHTML = visible.map(item => {
        const r = item.rec;
        const isSysRec = item.cat === 'systems' || r.bodyType === 'System';
        const isStar = r.bodyType === 'Star';
        const valText = recFmtValue(r.value, r.unit);
        const fmtShort = isSysRec ? '' : recFormatBodyLabel(r.shortName, r.bodyName, r.systemName, r.bodyId, isStar);
        const bodyDisp = (!isSysRec && fmtShort && !recIsSameAsSystemName(fmtShort, r.systemName))
            ? `${recEsc(r.systemName)} <b style="color:var(--ed-highlight);">${recEsc(fmtShort)}</b>`
            : recEsc(r.systemName);
        const shortType = typeof expShortPlanetClass === 'function' ? expShortPlanetClass(r.subType) : r.subType;
        const regId = registerRecordDetail(`ext:${item.label}`, {
            kind: isSysRec ? 'system' : 'body',
            title: item.label,
            systemName: r.systemName,
            bodyId: isSysRec ? null : (r.bodyId ?? null),
            bodyName: isSysRec ? '' : (r.bodyName || r.shortName),
            shortName: isSysRec ? '' : (r.shortName || r.bodyName),
            subType: r.subType,
            rawValue: r.value,
            unit: r.unit,
            valueText: valText,
            extra: r.extra || shortType,
            color: item.color
        });
        return `
            <tr class="exp-row" data-rec-reg-id="${recEsc(regId)}" onclick="openRecordDetailHoloById('${recEncAttr(regId)}')" title="Inspect ${recEsc(r.systemName)} in Record Info & 3D Orrery">
                <td style="color:#c2d0e0; font-weight:bold;">${item.label}</td>
                <td style="color:${item.color}; font-weight:bold; font-family:monospace;">${valText}</td>
                <td style="color:#fff;">${bodyDisp}</td>
                <td style="color:#8fa3bc;">${recEsc(shortType)}${r.extra ? ` <span style="color:#66788e;">(${recEsc(r.extra)})</span>` : ''}</td>
            </tr>
        `;
    }).join('');
    highlightSelectedRecordEl(window._recSelectedRegId);
}

function renderRecordsLeaderboard() {
    const wrap = document.getElementById('recLeaderboardWrap');
    const data = window.explorerRecordsCache;
    if (!wrap || !data) return;

    const lb = data.leaderboards || {};
    const tab = window.recordsLeaderboardTab || 'valuable';
    const lim = window.recordsLeaderboardLimit === 25 ? 25 : 10;

    if (tab === 'valuable') {
        const list = (lb.valuableSystems || []).slice(0, lim);
        if (list.length === 0) {
            wrap.innerHTML = `<div style="padding:20px; text-align:center; color:#666; font-style:italic;">No exploration values indexed yet.</div>`;
            return;
        }
        wrap.innerHTML = `
            <table class="exp-table">
                <thead><tr><th>#</th><th>SYSTEM</th><th class="num">CARTO</th><th class="num">EXO</th><th class="num">TOTAL</th></tr></thead>
                <tbody>
                    ${list.map((s, idx) => {
                        const regId = registerRecordDetail(`lb:valuable:${idx}`, {
                            kind: 'system',
                            title: `TOP VALUABLE SYSTEM #${idx + 1}`,
                            systemName: s.systemName,
                            starClass: s.starClass,
                            rawValue: s.totalValue,
                            unit: 'CR',
                            valueText: recFmtCR(s.totalValue),
                            extra: `${s.bodies || 0} bodies scanned`,
                            color: 'var(--ed-highlight)'
                        });
                        return `
                            <tr class="exp-row" data-rec-reg-id="${recEsc(regId)}" onclick="openRecordDetailHoloById('${recEncAttr(regId)}')" title="Inspect ${recEsc(s.systemName)} in Record Info & 3D Orrery">
                                <td style="color:#7789a0;">${idx + 1}</td>
                                <td style="color:#fff; font-weight:bold;">${s.starClass && typeof expRenderStarSquare === 'function' ? expRenderStarSquare(s.starClass) : ''}${recEsc(s.systemName)}</td>
                                <td class="num" style="color:var(--ed-orange);">${recFmtCR(s.cartoValue)}</td>
                                <td class="num" style="color:${s.exoValue > 0 ? 'var(--ed-green)' : '#555'};">${s.exoValue > 0 ? recFmtCR(s.exoValue) : '—'}</td>
                                <td class="num" style="color:var(--ed-highlight); font-weight:bold;">${recFmtCR(s.totalValue)}</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    } else if (tab === 'visited') {
        const list = (lb.mostVisited || []).slice(0, lim);
        if (list.length === 0) {
            wrap.innerHTML = `<div style="padding:20px; text-align:center; color:#666; font-style:italic;">No visits logged yet.</div>`;
            return;
        }
        wrap.innerHTML = `
            <table class="exp-table">
                <thead><tr><th>#</th><th>SYSTEM</th><th>ALLEGIANCE</th><th class="num">VISITS</th></tr></thead>
                <tbody>
                    ${list.map((s, idx) => {
                        const regId = registerRecordDetail(`lb:visited:${idx}`, {
                            kind: 'system',
                            title: `MOST VISITED SYSTEM #${idx + 1}`,
                            systemName: s.systemName,
                            starClass: s.starClass,
                            rawValue: s.visits,
                            unit: 'visits',
                            valueText: `${Number(s.visits).toLocaleString()} visits`,
                            extra: s.allegiance && s.allegiance !== '---' ? s.allegiance : '',
                            color: 'var(--ed-highlight)'
                        });
                        return `
                            <tr class="exp-row" data-rec-reg-id="${recEsc(regId)}" onclick="openRecordDetailHoloById('${recEncAttr(regId)}')" title="Inspect ${recEsc(s.systemName)} in Record Info & 3D Orrery">
                                <td style="color:#7789a0;">${idx + 1}</td>
                                <td style="color:#fff; font-weight:bold;">${s.starClass && typeof expRenderStarSquare === 'function' ? expRenderStarSquare(s.starClass) : ''}${recEsc(s.systemName)}</td>
                                <td style="color:#8fa3bc;">${recEsc(s.allegiance)}</td>
                                <td class="num" style="color:var(--ed-highlight); font-weight:bold;">${Number(s.visits).toLocaleString()}</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    } else if (tab === 'highg') {
        const list = (lb.highGLandables || []).slice(0, lim);
        if (list.length === 0) {
            wrap.innerHTML = `<div style="padding:20px; text-align:center; color:#666; font-style:italic;">No high-gravity landable worlds (≥ 1.5G) recorded yet.</div>`;
            return;
        }
        wrap.innerHTML = `
            <table class="exp-table">
                <thead><tr><th>#</th><th>BODY</th><th>TYPE</th><th class="num">GRAVITY</th></tr></thead>
                <tbody>
                    ${list.map((b, idx) => {
                        const shortType = typeof expShortPlanetClass === 'function' ? expShortPlanetClass(b.subType) : b.subType;
                        const fmtShort = recFormatBodyLabel(b.shortName, b.bodyName, b.systemName, b.bodyId, false);
                        const regId = registerRecordDetail(`lb:highg:${idx}`, {
                            kind: 'body',
                            title: `HIGH-GRAVITY LANDABLE #${idx + 1}`,
                            systemName: b.systemName,
                            bodyId: b.bodyId ?? null,
                            bodyName: b.bodyName || `${b.systemName} ${b.shortName}`,
                            shortName: b.shortName,
                            subType: b.subType,
                            rawValue: b.value,
                            unit: 'G',
                            valueText: `${Number(b.value).toFixed(2)} G`,
                            extra: shortType,
                            color: 'var(--ed-red)'
                        });
                        return `
                            <tr class="exp-row" data-rec-reg-id="${recEsc(regId)}" onclick="openRecordDetailHoloById('${recEncAttr(regId)}')" title="Inspect ${recEsc(b.systemName)} ${recEsc(fmtShort)} in Record Info & 3D Orrery">
                                <td style="color:#7789a0;">${idx + 1}</td>
                                <td style="color:#fff; font-weight:bold;">${recEsc(b.systemName)} <span style="color:var(--ed-highlight);">${recEsc(fmtShort || b.shortName)}</span></td>
                                <td style="color:#8fa3bc;">${recEsc(shortType)}</td>
                                <td class="num" style="color:var(--ed-red); font-weight:bold;">${Number(b.value).toFixed(2)} G</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    } else if (tab === 'bodies') {
        const list = (lb.topBodies || []).slice(0, lim);
        if (list.length === 0) {
            wrap.innerHTML = `<div style="padding:20px; text-align:center; color:#666; font-style:italic;">No high-value scanned bodies recorded yet.</div>`;
            return;
        }
        wrap.innerHTML = `
            <table class="exp-table">
                <thead><tr><th>#</th><th>BODY</th><th>TYPE</th><th class="num">CARTO VALUE</th></tr></thead>
                <tbody>
                    ${list.map((b, idx) => {
                        const shortType = typeof expShortPlanetClass === 'function' ? expShortPlanetClass(b.subType) : b.subType;
                        const isStar = b.bodyType === 'Star' || /^Class\s+/i.test(String(b.subType || ''));
                        const fmtShort = recFormatBodyLabel(b.shortName, b.bodyName, b.systemName, b.bodyId, isStar);
                        const regId = registerRecordDetail(`lb:bodies:${idx}`, {
                            kind: 'body',
                            title: `TOP VALUABLE BODY #${idx + 1}`,
                            systemName: b.systemName,
                            bodyId: b.bodyId ?? null,
                            bodyName: b.bodyName || `${b.systemName} ${b.shortName}`,
                            shortName: b.shortName,
                            subType: b.subType,
                            rawValue: b.value,
                            unit: 'CR',
                            valueText: recFmtCR(b.value),
                            extra: b.mapped ? `${shortType} · DSS Mapped` : shortType,
                            color: 'var(--ed-orange)'
                        });
                        return `
                            <tr class="exp-row" data-rec-reg-id="${recEsc(regId)}" onclick="openRecordDetailHoloById('${recEncAttr(regId)}')" title="Inspect ${recEsc(b.systemName)} ${recEsc(fmtShort)} in Record Info & 3D Orrery">
                                <td style="color:#7789a0;">${idx + 1}</td>
                                <td style="color:#fff; font-weight:bold;">${recEsc(b.systemName)} <span style="color:var(--ed-highlight);">${recEsc(fmtShort || b.shortName)}</span></td>
                                <td style="color:#8fa3bc;">${recEsc(shortType)}</td>
                                <td class="num" style="color:var(--ed-orange); font-weight:bold;">${recFmtCR(b.value)}</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    } else {
        const list = (lb.topExobioSpecies || []).slice(0, lim);
        if (list.length === 0) {
            wrap.innerHTML = `<div style="padding:20px; text-align:center; color:#666; font-style:italic;">No completed Exobiology analyses logged yet.</div>`;
            return;
        }
        wrap.innerHTML = `
            <table class="exp-table">
                <thead><tr><th>#</th><th>SPECIES</th><th class="num">LOGGED</th><th class="num">TOTAL EARNED</th></tr></thead>
                <tbody>
                    ${list.map((s, idx) => {
                        const regId = registerRecordDetail(`lb:exobio:${idx}`, {
                            kind: 'exobio',
                            title: `TOP EXOBIOLOGY SPECIES #${idx + 1}`,
                            species: s.species,
                            genus: s.genus,
                            count: s.count,
                            totalEarned: s.totalEarned,
                            bestSingle: s.bestSingle,
                            rawValue: s.totalEarned,
                            unit: 'CR',
                            valueText: recFmtCR(s.totalEarned),
                            extra: `${Number(s.count).toLocaleString()} logged · Best ${recFmtCR(s.bestSingle)}`,
                            color: 'var(--ed-green)'
                        });
                        return `
                            <tr class="exp-row" data-rec-reg-id="${recEsc(regId)}" onclick="openRecordDetailHoloById('${recEncAttr(regId)}')" title="Inspect Vista Genomics dossier for ${recEsc(s.species)} in Record Info">
                                <td style="color:#7789a0;">${idx + 1}</td>
                                <td style="color:#fff; font-weight:bold;">${recIcon('bio', '', 'color:var(--ed-green); margin-right:5px;')}${recEsc(s.species)}</td>
                                <td class="num" style="color:#8fa3bc;">${Number(s.count).toLocaleString()}</td>
                                <td class="num" style="color:var(--ed-green); font-weight:bold;">${recFmtCR(s.totalEarned)}</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    }
    highlightSelectedRecordEl(window._recSelectedRegId);
}

function injectRecordsButtonIntoExplorerBar() {
    const ledgerBtn = document.getElementById('expModeLedgerBtn');
    if (!ledgerBtn || document.getElementById('expModeRecordsBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'expModeRecordsBtn';
    btn.className = `btn ${window.explorerMainMode === 'records' ? '' : 'btn-outline'} btn-small`;
    btn.innerText = 'RECORDS';
    btn.setAttribute('onclick', "setExplorerMainMode('records')");
    ledgerBtn.insertAdjacentElement('afterend', btn);
}

// --- CLEAN MODULAR HOOKS INTO EXPLORER ---
(function initExplorerRecordsHooks() {
    if (window._edRecordsHooked) return;
    window._edRecordsHooked = true;

    const origSetMode = window.setExplorerMainMode;
    window.setExplorerMainMode = function(mode) {
        if (mode === 'records') {
            if (window.explorerMainMode === 'records' && document.getElementById('explorerRecordsGrid')) return;
            window.explorerMainMode = 'records';
            const content = document.getElementById('contentArea');
            if (content && typeof window.renderExplorerView === 'function') {
                window.renderExplorerView(content);
            }
            if (typeof applyActivePageWidgetVisibility === 'function') applyActivePageWidgetVisibility();
            return;
        }
        if (typeof origSetMode === 'function') origSetMode(mode);
    };

    const origRender = window.renderExplorerView;
    window.renderExplorerView = function(content) {
        if (window.explorerMainMode === 'records' && content) {
            if (typeof window.renderExplorerSubNavBar === 'function') {
                window.renderExplorerSubNavBar('records');
            }
            content.innerHTML = buildExplorerRecordsHtml();
            if (typeof initPageLayout === 'function') initPageLayout('explorerRecordsGrid');
            if (typeof applyActivePageWidgetVisibility === 'function') applyActivePageWidgetVisibility();
            syncRecordsGridForOrreryVisibility();
            if (window.explorerRecordsCache) renderExplorerRecordsData();
            fetchExplorerRecords(false);
            return;
        }
        if (typeof origRender === 'function') origRender(content);
        injectRecordsButtonIntoExplorerBar();
    };

    const origUpdate = window.updateExplorerLiveUI;
    window.updateExplorerLiveUI = function(explorer) {
        if (window.explorerMainMode === 'records') {
            if (explorer) window.latestExplorerData = explorer;
            const liveData = explorer || window.latestExplorerData;
            if (liveData && document.getElementById('explorerRecordsGrid')) {
                const stats = liveData.historyStats || {};
                const histEl = document.getElementById('expHistoryMeta');
                if (histEl) histEl.innerText = `Indexed: ${Number(stats.totalSystems || 0).toLocaleString()} systems (${Number(stats.totalFiles || 0)} journals)`;
                if (Number(liveData.ledgerVersion || 0) !== window.explorerRecordsVersion) {
                    fetchExplorerRecords(true);
                }
            }
            return;
        }
        if (typeof origUpdate === 'function') origUpdate(explorer);
        injectRecordsButtonIntoExplorerBar();
    };

    if (typeof window.applyActivePageWidgetVisibility === 'function' && !window._edRecordsOrreryVisHooked) {
        const _origRecVis = window.applyActivePageWidgetVisibility;
        window.applyActivePageWidgetVisibility = function(options) {
            _origRecVis(options);
            syncRecordsGridForOrreryVisibility();
        };
        window._edRecordsOrreryVisHooked = true;
    }
})();
