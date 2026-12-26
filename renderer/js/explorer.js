// js/explorer.js
// Astro-Cartography v6.4 (Ronde 3 Audit: Apostrophe-safe expEncAttr, Body Info diff/belt preservation, uniform COVAS+COPY header buttons, double-click copy fix, system-scoped bio accordions & Records/Cosmic resync)

window.explorerMainMode = window.explorerMainMode || 'live'; // 'live' | 'ledger' | 'records' | 'cosmic'
window.explorerRightTab = window.explorerRightTab || 'exobio'; // 'exobio' | 'geomining' | 'signals'
window.explorerBodyFilter = window.explorerBodyFilter || 'all'; // 'all' | 'toscan' | 'high' | 'exobio' | 'geomining' | 'raw' | 'rings'
window.explorerBodySort = window.explorerBodySort || { col: 'bodyId', dir: 'asc' };
window.explorerSignalFilter = window.explorerSignalFilter || 'farming'; // 'farming' | 'combat' | 'all'
window.explorerSignalDisplayMode = (typeof window.getSignalDisplayMode === 'function')
    ? window.getSignalDisplayMode()
    : (localStorage.getItem('ed_exp_signal_mode') || 'svg');

window.explorerExpandedBioBodies = window.explorerExpandedBioBodies || {};
window.latestExplorerData = window.latestExplorerData || null;
window.explorerSelectedLiveBodyKey = window.explorerSelectedLiveBodyKey || null;

// --- SHARED BAR 3 CONTEXT BUILDER FOR LIVE / SYSTEM LEDGER / RECORDS / COSMIC EVENTS ---
function renderExplorerSubNavBar(mode = 'live') {
    const stats = (window.latestExplorerData && window.latestExplorerData.historyStats) || {};
    const indexedLabel = stats.totalSystems !== undefined
        ? `Indexed: ${Number(stats.totalSystems).toLocaleString()} systems (${Number(stats.totalFiles || 0)} journals)`
        : 'Indexed: ---';

    const html = `
        <div class="subnav-actions-group" style="flex:1; min-width:0;">
            <div class="hud-mode-strip">
                <button type="button" class="exp-subnav-tab ${mode === 'live' ? 'active' : ''}" onclick="setExplorerMainMode('live')">LIVE SYSTEM</button>
                <button type="button" id="expModeLedgerBtn" class="exp-subnav-tab ${mode === 'ledger' ? 'active' : ''}" onclick="setExplorerMainMode('ledger')">SYSTEM LEDGER</button>
                <button type="button" id="expModeRecordsBtn" class="exp-subnav-tab ${mode === 'records' ? 'active' : ''}" onclick="setExplorerMainMode('records')">RECORDS</button>
                <button type="button" id="expModeCosmicBtn" class="exp-subnav-tab ${mode === 'cosmic' ? 'active' : ''}" onclick="setExplorerMainMode('cosmic')">COSMIC EVENTS</button>
            </div>
        </div>
        <div class="subnav-actions-group" style="flex-shrink:0;">
            <span id="expHistoryMeta" class="subnav-meta-text">${indexedLabel}</span>
            <button id="expBtnResyncAll" type="button" class="btn btn-outline btn-small" onclick="triggerFullJournalResync()" title="Re-scan every Elite Dangerous journal file in Saved Games">⟳ SYNC ALL JOURNALS</button>
        </div>
    `;

    if (typeof window.setSubNavPageActions === 'function') {
        window.setSubNavPageActions(html);
    } else {
        const box = document.getElementById('subNavPageActions');
        if (box) box.innerHTML = html;
    }

    if (window.ED_POPOUT_MODE && typeof window.applyPopoutWindowChrome === 'function') {
        window.applyPopoutWindowChrome('explorer', mode);
    }
}
window.renderExplorerSubNavBar = renderExplorerSubNavBar;

// --- SHARED HELPERS (ALSO USED BY explorer_ledger.js, records.js & cosmic_events.js) ---
window.ED_HDR_COVAS_BTN_STYLE = 'padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
window.ED_HDR_COPY_BTN_STYLE = 'padding:2px 8px; font-size:10px; border-color:var(--ed-highlight); color:var(--ed-highlight); background:rgba(0,209,255,0.08); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';

function expEsc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function expEncAttr(str) {
    return encodeURIComponent(String(str ?? '')).replace(/'/g, '%27');
}
window.expEncAttr = expEncAttr;

function expIcon(name, title = '', extraStyle = '') {
    if (typeof window.edHudIcon === 'function') {
        return window.edHudIcon(name, title, extraStyle);
    }
    return '';
}

function expSigIcon(name, title = '', extraStyle = '') {
    if (typeof window.edSignalIcon === 'function') {
        return window.edSignalIcon(name, title, extraStyle);
    }
    return expIcon(name, title, extraStyle);
}

function expFmtCR(num) {
    const n = Number(num || 0);
    if (n >= 1000000000) return `${(n / 1000000000).toFixed(2)}B`;
    if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return `${Math.round(n).toLocaleString()}`;
}

function expFmtCRFull(num) {
    return `${Math.round(Number(num || 0)).toLocaleString()} CR`;
}

// Named planets/moons format as "BodyID [Name]" (e.g. "3 [Earth]") while procedural bodies stay clean ("3 a")
function expStripSysPrefix(name, sysName) {
    const n = String(name || '').trim();
    const s = String(sysName || '').trim();
    if (!n || !s) return n;
    if (n.toLowerCase().startsWith(s.toLowerCase() + ' ')) {
        return n.slice(s.length + 1).trim();
    }
    return n;
}

function expNormalizeProcBodyName(shortTxt) {
    let s = String(shortTxt || '').trim();
    if (!s) return s;
    s = s.replace(/^((?:[A-Z]{1,5}\s+)?\d+)([a-z]{1,2})$/i, '$1 $2');
    return s;
}

function expIsProceduralBodyName(shortTxt) {
    const txt = expNormalizeProcBodyName(shortTxt);
    if (!txt) return true;
    if (/^body\s+\d+$/i.test(txt)) return true;
    return /^(?:[A-Z]{1,5}\s+)?\d+(?:\s+[A-Za-z0-9]{1,2})*$/.test(txt);
}

function expFormatBodyLabel(b, sysName = '', bodiesList = null) {
    if (!b) return '';
    const isStar = b.bodyType === 'Star';
    const resolvedSys = sysName || '';
    const rawShort = b.shortName
        ? expStripSysPrefix(b.shortName, resolvedSys)
        : expStripSysPrefix(b.name || `Body ${b.bodyId ?? '?'}`, resolvedSys);
    if (isStar) return rawShort || String(b.name || resolvedSys || 'Star');
    if (expIsProceduralBodyName(rawShort)) return expNormalizeProcBodyName(rawShort);

    // Resolve true astronomical orbital designation from system hierarchy (never raw Journal BodyID!)
    const bKey = `${b.bodyId ?? 'x'}|${b.name || ''}`;
    if (typeof window.computeSystemOrbitalLabels === 'function') {
        let pool = Array.isArray(bodiesList) && bodiesList.length > 0 ? bodiesList : null;
        if (!pool) {
            const liveExp = window.latestExplorerData;
            if (liveExp && (!resolvedSys || String(liveExp.systemName || '').toLowerCase() === resolvedSys.toLowerCase())) {
                pool = (typeof window.getEffectiveExplorerBodiesList === 'function')
                    ? window.getEffectiveExplorerBodiesList(liveExp)
                    : liveExp.bodies;
            } else if (window.explorerSelectedLedgerSysDetail && String(window.explorerSelectedLedgerSysDetail.systemName || '').toLowerCase() === resolvedSys.toLowerCase()) {
                pool = window.explorerSelectedLedgerSysDetail.bodies;
            }
        }
        if (Array.isArray(pool) && pool.length > 0) {
            const lblMap = window.computeSystemOrbitalLabels(pool, resolvedSys);
            const resolved = lblMap.get(bKey);
            if (resolved) return resolved;
        }
    }
    if (window.edOrreryInstances) {
        for (const inst of Object.values(window.edOrreryInstances)) {
            if (inst && inst.nodeByKey && inst.nodeByKey.has(bKey)) {
                const nd = inst.nodeByKey.get(bKey);
                if (nd && nd.displayLabel) return nd.displayLabel;
            }
        }
    }
    return rawShort;
}
window.expFormatBodyLabel = expFormatBodyLabel;

// Dynamic in-game date format (+1286 years)
function expFmtDateShort(isoStr) {
    if (window.EDCodexLore && typeof window.EDCodexLore.formatInGameDateShort === 'function') {
        return window.EDCodexLore.formatInGameDateShort(isoStr);
    }
    if (!isoStr) return '---';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '---';
    return `${d.getUTCFullYear() + 1286}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function expGetStarCategory(starClass, precomputed) {
    if (precomputed) return precomputed;
    if (!starClass) return 'nonscoop';
    const raw = String(starClass).trim().toUpperCase();
    const primary = raw.split('_')[0];
    if (['O', 'B', 'A', 'F', 'G', 'K', 'M'].includes(primary)) return 'scoop';
    if (primary === 'N' || primary === 'D' || /^D[A-Z0-9]*$/.test(primary)) return 'boost';
    return 'nonscoop';
}

function expRenderStarSquare(starClass, precomputed) {
    const cat = expGetStarCategory(starClass, precomputed);
    if (cat === 'scoop') {
        return `<span title="Scoopable Star (Class ${expEsc(starClass || '?')})" style="display:inline-block; width:9px; height:9px; margin-right:6px; vertical-align:middle; background:#00ff66; box-shadow:0 0 5px rgba(0,255,102,0.75);"></span>`;
    }
    if (cat === 'boost') {
        return `<span title="FSD Supercharge Boost Star (Class ${expEsc(starClass || '?')})" style="display:inline-block; width:9px; height:9px; margin-right:6px; vertical-align:middle; background:#00d1ff; box-shadow:0 0 6px rgba(0,209,255,0.85);"></span>`;
    }
    return `<span title="Non-Scoopable Star (Class ${expEsc(starClass || '?')})" style="display:inline-block; width:9px; height:9px; margin-right:6px; vertical-align:middle; background:#ff3333; box-shadow:0 0 5px rgba(255,51,51,0.7);"></span>`;
}

function expShortPlanetClass(pc) {
    if (!pc) return 'Planet';
    return String(pc)
        .replace(/Sudarsky /i, '')
        .replace(/High metal content body/i, 'High Metal Content')
        .replace(/Metal rich body/i, 'Metal Rich')
        .replace(/Gas giant with ammonia based life/i, 'Ammonia-Life Giant')
        .replace(/Gas giant with water based life/i, 'Water-Life Giant')
        .replace(/Water giant with life/i, 'Water Giant (Life)')
        .replace(/Earthlike body/i, 'Earth-Like World');
}

function expFormatCountdown(expiresAt) {
    if (!expiresAt) return '---';
    const diffSec = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
    if (diffSec <= 0) return 'EXPIRED';
    const m = Math.floor(diffSec / 60);
    const s = diffSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function expIsHighValueBody(b) {
    if (!b || b.bodyType === 'Star') return false;
    if (b.scanAdvice && b.scanAdvice.isHighValueCarto) return true;
    const pc = String(b.planetClass || '').toLowerCase();
    const isTfc = b.terraformState && b.terraformState !== '' && b.terraformState !== 'None';
    return (
        pc.includes('earthlike') ||
        pc.includes('water world') ||
        pc.includes('ammonia') ||
        isTfc ||
        Number(b.estValue || 0) >= 350000
    );
}

function expIsAtmoLandable(b) {
    if (!b || b.bodyType === 'Star') return false;
    if (b.hasAtmoLandable !== undefined) return !!b.hasAtmoLandable;
    return !!b.landable && !!b.atmosphere && !/^(none|no atmosphere)$/i.test(String(b.atmosphere).trim());
}

function expHasGeoOrMining(b) {
    if (!b || b.bodyType === 'Star') return false;
    return (
        Number(b.geoSignals || 0) > 0 ||
        Number(b.miningSignals || 0) > 0 ||
        Number(b.humanSignals || 0) > 0 ||
        Number(b.guardianSignals || 0) > 0 ||
        Number(b.thargoidSignals || 0) > 0 ||
        (Array.isArray(b.otherSignals) && b.otherSignals.length > 0)
    );
}

function expBodyKey(b) {
    return `${b.bodyId ?? 'x'}|${b.name || ''}`;
}

function expGetStatusLabel(sys) {
    if (!sys) return 'unsold';
    if (sys.ignored) return 'ignored';
    return sys.cartoStatus || 'unsold';
}

function expIsScanAdviceSuppressed(sysData) {
    if (!sysData) return false;
    if (sysData.ignored) return true;
    if (sysData.scanAdviceSuppressed !== undefined) return !!sysData.scanAdviceSuppressed;
    return !!sysData.isPreChartedCore;
}

// --- BUG-010 & BUG-018 STRICT ELIGIBILITY + OWN FIRST FOOTFALL HELPERS ---
function expIsBodyPopulated(b, sysPopulated = null) {
    if (sysPopulated !== null && sysPopulated !== undefined) return !!sysPopulated;
    if (b && b.isPopulated !== undefined) return !!b.isPopulated;
    return false;
}

function expIsBodyUnregistered(b, sysPopulated = null) {
    if (!b) return false;
    if (expIsBodyPopulated(b, sysPopulated)) return false;
    if (b.isUnregistered !== undefined) return !!b.isUnregistered;
    return !b.wasDiscovered && !b.wasMapped && (!b.wasFootfalled || !!b.footfalledByCmdr);
}

function expIsDisembarkBlocked(b) {
    if (!b || b.bodyType === 'Star' || !b.landable) return false;
    if (b.disembarkBlocked !== undefined) return !!b.disembarkBlocked;
    return Number(b.gravityG || 0) >= 2.7;
}
window.expIsDisembarkBlocked = expIsDisembarkBlocked;

function expIsNightSideRequired(b) {
    if (!b || b.bodyType === 'Star' || !b.landable) return false;
    if (expIsDisembarkBlocked(b)) return false;
    if (b.nightSideRequired !== undefined) return !!b.nightSideRequired;
    return Number(b.tempK || 0) > 800;
}
window.expIsNightSideRequired = expIsNightSideRequired;

function expCanBodyHaveFirstFootfall(b, sysPopulated = null) {
    if (!b || b.bodyType === 'Star') return false;
    if (expIsBodyPopulated(b, sysPopulated)) return false;
    if (b.canFirstFootfall !== undefined) return !!b.canFirstFootfall;
    if (!b.landable) return false;
    if (expIsDisembarkBlocked(b)) return false;
    return true;
}

function expIsBodyFirstFootfallEligible(b, sysPopulated = null) {
    if (!expCanBodyHaveFirstFootfall(b, sysPopulated)) return false;
    if (b.footfalledByCmdr) return false;
    if (b.firstFootfallEligible !== undefined) return !!b.firstFootfallEligible;
    return !b.wasFootfalled;
}

function expGetBodyRegTag(b, sysPopulated = null) {
    if (!b) return '';
    const populated = expIsBodyPopulated(b, sysPopulated);
    if (populated) {
        return `<span class="exp-reg-tag" style="color:#6c7e94; font-weight:normal;" title="Populated system — registered with Universal Cartographics (no First Discovery or First Footfall)">KNOWN</span>`;
    }

    const cmdrFF = !!b.footfalledByCmdr;
    const unreg = expIsBodyUnregistered(b, populated);
    const ffEligible = expIsBodyFirstFootfallEligible(b, populated);

    if (cmdrFF) {
        if (unreg) {
            return `<span class="exp-reg-tag" style="color:var(--ed-green);" title="Unregistered & First Footfall claimed by you — 2.6x Cartography FD + 5x Exobiology First Logged bonus">UNREG ${expSigIcon('flag')}</span>`;
        }
        return `<span class="exp-reg-tag" style="color:var(--ed-green);" title="First Footfall claimed by you">${expSigIcon('flag')} FIRST</span>`;
    }
    if (unreg && ffEligible) {
        return `<span class="exp-reg-tag" style="color:var(--ed-orange);" title="Unregistered & First Footfall open — 2.6x Cartography FD + 5x Exobiology First Logged bonus">UNREG ${expSigIcon('boot')}</span>`;
    }
    if (unreg) {
        return `<span class="exp-reg-tag" style="color:var(--ed-orange);" title="Unregistered with Universal Cartographics — eligible for 2.6x First Discovery bonus">UNREG</span>`;
    }
    if (ffEligible && Number(b.bioSignals || 0) > 0) {
        return `<span class="exp-reg-tag" style="color:var(--ed-green);" title="Known body, First Footfall open — eligible for 5x Exobiology First Logged bonus">${expSigIcon('boot')} OPEN</span>`;
    }
    return `<span class="exp-reg-tag" style="color:#6c7e94; font-weight:normal;" title="Already registered with Universal Cartographics (Base payout)">KNOWN</span>`;
}

// --- 4-WAY SIGNAL DISPLAY TOGGLE (HUD | HUD+TXT | EMOJI | EMOJI+TXT) ---
function toggleExplorerSignalDisplayMode() {
    if (typeof window.cycleSignalDisplayMode === 'function') {
        window.cycleSignalDisplayMode();
        return;
    }
    const modes = ['svg', 'svg_label', 'emoji', 'emoji_label'];
    const cur = modes.includes(window.explorerSignalDisplayMode) ? window.explorerSignalDisplayMode : 'svg';
    window.explorerSignalDisplayMode = modes[(modes.indexOf(cur) + 1) % modes.length];
    try {
        localStorage.setItem('ed_exp_signal_mode', window.explorerSignalDisplayMode);
    } catch (e) {}
    updateExplorerSignalModeButton();
    const bodies = (window.latestExplorerData && Array.isArray(window.latestExplorerData.bodies)) ? window.latestExplorerData.bodies : [];
    renderLiveBodiesTable(bodies);
}

function updateExplorerSignalModeButton() {
    if (typeof window.syncAllSignalModeButtons === 'function') {
        window.syncAllSignalModeButtons();
        return;
    }
    const btn = document.getElementById('expSignalModeBtn');
    if (!btn) return;
    const mode = window.explorerSignalDisplayMode || 'svg';
    const map = { svg: 'HUD', svg_label: 'HUD+TXT', emoji: 'EMOJI', emoji_label: 'EMOJI+TXT' };
    btn.innerText = map[mode] || 'HUD';
}

function buildBodySignalItemsHtml(b, bp, allBioDone, adv, displayMode, scanSuppressed = false) {
    const isStar = b.bodyType === 'Star';
    const pcLow = String(b.planetClass || '').toLowerCase();
    const isTfc = b.terraformState && b.terraformState !== '' && b.terraformState !== 'None';
    const atmoLand = expIsAtmoLandable(b);
    const mode = displayMode || (typeof window.getSignalDisplayMode === 'function' ? window.getSignalDisplayMode() : 'svg');

    const items = [];
    const pushItem = (iconName, countText, labelText, color, title) => {
        if (typeof window.edRenderSignalBadge === 'function') {
            items.push(window.edRenderSignalBadge(iconName, countText, labelText, color, title, mode));
            return;
        }
        const icoHtml = iconName ? expIcon(iconName) : '';
        const showLabels = (mode === 'svg_label' || mode === 'emoji_label');
        if (!showLabels) {
            const countPart = countText ? `<span class="sig-cnt">${countText}</span>` : '';
            items.push(`<span class="exp-sig-icon" style="color:${color};" title="${expEsc(title)}">${icoHtml}${countPart}</span>`);
        } else {
            items.push(`<span class="exp-sig-pill" style="color:${color};" title="${expEsc(title)}">${icoHtml}<span>${labelText}</span></span>`);
        }
    };

    if (Number(b.thargoidSignals || 0) > 0) {
        pushItem('thargoid', `${b.thargoidSignals}`, `THARG:${b.thargoidSignals}`, 'var(--ed-red)', `Thargoid signals: ${b.thargoidSignals}`);
    }
    if (Number(b.guardianSignals || 0) > 0) {
        pushItem('guardian', `${b.guardianSignals}`, `GUARD:${b.guardianSignals}`, 'var(--ed-green)', `Guardian signals: ${b.guardianSignals}`);
    }
    if (!scanSuppressed && adv.highBio) {
        pushItem('star', '', 'HIGH BIO', 'var(--ed-green)', 'High-Value Exobiology target');
    }
    if (!scanSuppressed && adv.done) {
        pushItem('check', '', 'DONE', 'var(--ed-green)', 'All high-value scans on this body complete');
    }
    if (Array.isArray(b.notable) && b.notable.length > 0) {
        const noteTip = b.notable.map(n => n.label).join(' | ');
        pushItem('star', '', 'NOTABLE', 'var(--ed-orange)', noteTip);
    }
    if (!isStar) {
        if (pcLow.includes('earthlike')) {
            pushItem('elw', '', 'ELW', 'var(--ed-green)', 'Earth-Like World');
        } else if (pcLow.includes('water world')) {
            pushItem('ww', '', 'WW', 'var(--ed-highlight)', 'Water World');
        } else if (pcLow.includes('ammonia')) {
            pushItem('aw', '', 'AW', 'var(--ed-orange)', 'Ammonia World');
        }
        if (isTfc) {
            pushItem('tfc', '', 'TFC', 'var(--ed-green)', 'Terraformable Candidate');
        }
        if (!scanSuppressed && atmoLand && bp.total === 0) {
            pushItem('poi', '', 'ATMO', 'var(--ed-highlight)', `Possible body of interest — Landable (${b.atmosphere})`);
        } else if (b.landable) {
            pushItem('land', '', 'LAND', 'var(--ed-highlight)', atmoLand ? `Landable (${b.atmosphere})` : 'Landable Body');
        }
    }

    const noFootBlock = expIsDisembarkBlocked(b);
    const nightSideOnly = expIsNightSideRequired(b);
    if (noFootBlock) {
        items.push(`<span class="exp-sig-pill" style="color:var(--ed-red); border-color:rgba(255,51,51,0.55); background:rgba(255,51,51,0.12);" title="${expEsc(`Cannot disembark on foot (${Number(b.gravityG || 0).toFixed(2)}G >= 2.70G) — SRV Composition Scanner (Codex) only, no Genetic Sampling or First Footfall`)}">NO FOOT</span>`);
    } else if (nightSideOnly) {
        const showLabels = (mode === 'svg_label' || mode === 'emoji_label');
        items.push(`<span class="exp-sig-pill" style="color:var(--ed-warning); border-color:rgba(255,196,40,0.55); background:rgba(255,196,40,0.10);" title="${expEsc(`Extreme heat (${b.tempK}K > 800K) — Bio/Disembark on night/shadow side only (< 800K local)`)}">${showLabels ? '◐ NIGHT SIDE' : '◐'}</span>`);
    }

    if (bp.total > 0) {
        const pctStr = (!b.topBioHint?.confirmed && b.topBioHint?.chancePct) ? ` ${b.topBioHint.chancePct}%` : '';
        const hint = b.topBioHint && b.topBioHint.species && !allBioDone
            ? ` (${b.topBioHint.confirmed ? 'DSS: ' : 'Probable: '}${b.topBioHint.species}${pctStr})`
            : '';
        const blockNote = noFootBlock ? ' — CANNOT DISEMBARK (>= 2.70G): SRV Codex scan only, no Genetic Sampling' : (nightSideOnly ? ' — > 800K: Land on night/shadow side to disembark' : '');
        const bioTip = `Biological signals: ${bp.done}/${bp.total} complete${hint}${blockNote}`;
        if (noFootBlock) {
            pushItem('bio', `${bp.total}`, `BIO:${bp.total}`, '#8f7078', bioTip);
        } else if (allBioDone) {
            pushItem('check', `${bp.done}/${bp.total}`, `BIO ${bp.done}/${bp.total}`, 'var(--ed-green)', bioTip);
        } else if (bp.done > 0 || bp.active > 0) {
            const progLabel = `${bp.done}/${bp.total}${bp.active ? `(+${bp.active})` : ''}`;
            pushItem('bio', progLabel, `BIO ${progLabel}`, 'var(--ed-highlight)', bioTip);
        } else {
            pushItem('bio', `${bp.total}`, `BIO:${bp.total}`, 'var(--ed-highlight)', bioTip);
        }
    }

    if (Number(b.geoSignals || 0) > 0) {
        pushItem('geo', `${b.geoSignals}`, `GEO:${b.geoSignals}`, 'var(--ed-orange)', `Geological signals: ${b.geoSignals}`);
    }
    if (Number(b.miningSignals || 0) > 0) {
        pushItem('mining', `${b.miningSignals}`, `MIN:${b.miningSignals}`, 'var(--ed-highlight)', `Planetary mining locations: ${b.miningSignals}`);
    }
    if (Array.isArray(b.rings) && b.rings.length > 0) {
        pushItem('ring', '', 'RING', '#c2d0e0', 'Ringed Body');
    }

    if (items.length === 0) {
        return `<span style="color:#66788e;">—</span>`;
    }
    return `<div class="exp-sig-strip">${items.join('')}</div>`;
}

// --- LIVE FSS AUTO-FOLLOW FOR BODY INFO WINDOW ---
window.explorerAutoFollowScan = (function () {
    try {
        const v = localStorage.getItem('ed_exp_auto_follow_scan');
        if (v === '0') return false;
    } catch (e) {}
    return true;
})();
window._expAutoFollowSys = '';
window._expLastAutoScanTs = '';
window._expKnownLiveBodyKeys = new Set();

function toggleExplorerAutoFollowScan() {
    window.explorerAutoFollowScan = !window.explorerAutoFollowScan;
    try {
        localStorage.setItem('ed_exp_auto_follow_scan', window.explorerAutoFollowScan ? '1' : '0');
    } catch (e) {}
    const btn = document.getElementById('expAutoFollowScanBtn');
    if (btn) {
        btn.classList.toggle('btn-outline', !window.explorerAutoFollowScan);
        btn.style.borderColor = window.explorerAutoFollowScan ? 'var(--ed-green)' : '';
        btn.style.color = window.explorerAutoFollowScan ? 'var(--ed-green)' : '#8fa3bc';
        btn.title = window.explorerAutoFollowScan
            ? 'Auto-Follow FSS ON: Body Info automatically shows the latest scanned body (click to disable)'
            : 'Auto-Follow FSS OFF: click to automatically show newly FSS-scanned bodies in Body Info';
    }
}
window.toggleExplorerAutoFollowScan = toggleExplorerAutoFollowScan;

// --- COVAS ON-DEMAND SYSTEM & BODY BRIEFINGS ---
function expSpeakSystem(mode = 'live') {
    if (typeof window.speakSystemSummary !== 'function') return;
    if (mode === 'ledger') {
        window.speakSystemSummary(window.explorerSelectedLedgerSysDetail || null);
    } else {
        window.speakSystemSummary(window.latestExplorerData || null);
    }
}

function expSpeakSelectedBody(mode = 'live') {
    if (typeof window.speakBodySummary !== 'function') return;
    let bodies = [];
    let selKey = null;
    let sysCtx = null;
    if (mode === 'ledger') {
        sysCtx = window.explorerSelectedLedgerSysDetail || null;
        bodies = (sysCtx && Array.isArray(sysCtx.bodies)) ? sysCtx.bodies : [];
        selKey = window.explorerSelectedLedgerBodyKey;
    } else {
        sysCtx = window.latestExplorerData || null;
        bodies = (typeof window.getEffectiveExplorerBodiesList === 'function')
            ? window.getEffectiveExplorerBodiesList(sysCtx)
            : ((sysCtx && Array.isArray(sysCtx.bodies)) ? sysCtx.bodies : []);
        selKey = window.explorerSelectedLiveBodyKey;
    }
    const targetBody = bodies.find(item => expBodyKey(item) === selKey) || bodies[0] || null;
    window.speakBodySummary(targetBody, sysCtx);
}

function popOutExplorerWindow() {
    if (typeof window.openCurrentViewInNewWindow === 'function') {
        window.openCurrentViewInNewWindow('explorer', window.explorerMainMode || 'live');
        return;
    }
    const url = `${window.location.origin}/?view=explorer&mode=${encodeURIComponent(window.explorerMainMode || 'live')}&popout=1`;
    window.open(url, `ED_CC_EXPLORER_${Date.now()}`, 'width=1360,height=860,menubar=no,toolbar=no,location=no,status=no');
}

function expCopySystemName(encodedSysName, btnEl) {
    const sysName = decodeURIComponent(encodedSysName || '');
    if (!sysName || sysName === 'UNKNOWN') return;
    const flash = () => {
        if (!btnEl) return;
        if (!btnEl.dataset.origHtml) {
            btnEl.dataset.origHtml = btnEl.innerHTML;
        }
        if (btnEl._copyResetTimer) {
            clearTimeout(btnEl._copyResetTimer);
            btnEl._copyResetTimer = null;
        }
        btnEl.innerText = '✓ COPIED';
        btnEl._copyResetTimer = setTimeout(() => {
            btnEl._copyResetTimer = null;
            if (btnEl.dataset.origHtml) {
                btnEl.innerHTML = btnEl.dataset.origHtml;
            }
        }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sysName).then(flash).catch(() => {});
    } else {
        const ta = document.createElement('textarea');
        ta.value = sysName;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); flash(); } catch (e) {}
        ta.remove();
    }
}

async function triggerFullJournalResync() {
    const btn = document.getElementById('expBtnResyncAll');
    if (btn) {
        btn.disabled = true;
        btn.innerText = '⟳ SCANNING JOURNALS...';
    }
    try {
        const res = await fetch('/api/explorer/resync', { method: 'POST' });
        const data = await res.json();
        if (data && data.ok) {
            window._explorerSysDetailCache = {};
            window.explorerLedgerLoadedVersion = 0;
            window.explorerRecordsVersion = 0;
            window.explorerRecordsCache = null;
            window._expBodyInfoRenderSig = {};
            if (typeof fetchExplorerLedger === 'function') await fetchExplorerLedger(true);
            if (typeof fetchExplorerRecords === 'function' && (window.explorerMainMode === 'records' || window.explorerMainMode === 'cosmic')) {
                await fetchExplorerRecords(true);
                if (window.explorerMainMode === 'cosmic' && typeof renderCosmicEventsTabData === 'function') {
                    renderCosmicEventsTabData();
                }
            }
            if (typeof pollCockpitData === 'function') await pollCockpitData();
            if (btn) btn.innerText = `✓ SYNCED (${data.totalSystems} SYS · ${data.durationMs}ms)`;
            setTimeout(() => {
                if (btn) {
                    btn.disabled = false;
                    btn.innerText = '⟳ SYNC ALL JOURNALS';
                }
            }, 2200);
        } else {
            throw new Error(data.error || 'Sync failed');
        }
    } catch (err) {
        console.error('[EXPLORER] Full resync error:', err);
        if (btn) {
            btn.disabled = false;
            btn.innerText = '⟳ SYNC ALL JOURNALS';
        }
    }
}

// --- MODE / FILTER / SORT CONTROLS ---
function setExplorerMainMode(mode) {
    const next = mode === 'ledger' ? 'ledger' : 'live';
    if (window.explorerMainMode === next && document.getElementById('explorerViewRoot')) return;
    window.explorerMainMode = next;
    const content = document.getElementById('contentArea');
    if (content) renderExplorerView(content);
    if (typeof applyActivePageWidgetVisibility === 'function') applyActivePageWidgetVisibility();
}

function setExplorerRightTab(tab) {
    const valid = ['exobio', 'geomining', 'signals'];
    window.explorerRightTab = valid.includes(tab) ? tab : 'exobio';
    document.querySelectorAll('.exp-right-tab').forEach(btn => {
        btn.classList.toggle('btn-outline', btn.dataset.tab !== window.explorerRightTab);
    });
    const exoPane = document.getElementById('expExobioPane');
    const geoPane = document.getElementById('expGeoMiningPane');
    const sigPane = document.getElementById('expSignalsPane');
    if (exoPane) exoPane.style.display = window.explorerRightTab === 'exobio' ? 'flex' : 'none';
    if (geoPane) geoPane.style.display = window.explorerRightTab === 'geomining' ? 'flex' : 'none';
    if (sigPane) sigPane.style.display = window.explorerRightTab === 'signals' ? 'flex' : 'none';
    updateExplorerLiveUI(window.latestExplorerData);
}

function expBioAccordionKey(sysName, bodyId) {
    return `${String(sysName || '').trim()}|${String(bodyId)}`;
}

function toggleBioBodyAccordion(bodyId, curOpen) {
    const liveData = window.latestExplorerData || {};
    const accKey = expBioAccordionKey(liveData.systemName || '', bodyId);
    const cur = curOpen !== undefined ? !!curOpen : (window.explorerExpandedBioBodies[accKey] !== false);
    window.explorerExpandedBioBodies[accKey] = !cur;
    const bodies = Array.isArray(liveData.bodies) ? liveData.bodies : [];
    renderSystemExobioChecklist(bodies, false);
}

function setExplorerBodyFilter(filter) {
    window.explorerBodyFilter = filter || 'all';
    document.querySelectorAll('.exp-body-filter').forEach(btn => {
        btn.classList.toggle('btn-outline', btn.dataset.filter !== window.explorerBodyFilter);
    });
    updateExplorerLiveUI(window.latestExplorerData);
}

function setExplorerBodySort(col) {
    const cur = window.explorerBodySort || { col: 'bodyId', dir: 'asc' };
    if (cur.col === col) cur.dir = cur.dir === 'asc' ? 'desc' : 'asc';
    else {
        cur.col = col;
        cur.dir = ['totalWorth', 'estValue', 'estBioValue', 'gravityG', 'tempK', 'flags'].includes(col) ? 'desc' : 'asc';
    }
    window.explorerBodySort = cur;
    updateExplorerLiveUI(window.latestExplorerData);
}

function setExplorerSignalFilter(filter) {
    window.explorerSignalFilter = filter || 'farming';
    document.querySelectorAll('.exp-sig-filter').forEach(btn => {
        btn.classList.toggle('btn-outline', btn.dataset.filter !== window.explorerSignalFilter);
    });
    updateExplorerLiveUI(window.latestExplorerData);
}

function syncExplorerLiveGridSpans() {
    const grid = document.getElementById('explorerLiveGrid');
    const bodiesPanel = document.getElementById('expPanelBodies');
    const orreryPanel = document.getElementById('expPanelOrrery');
    if (!grid || !bodiesPanel || !orreryPanel) return;
    if (grid.classList.contains('custom-layout')) return;
    const orreryHidden = orreryPanel.classList.contains('widget-hidden');
    bodiesPanel.style.gridRow = orreryHidden ? '1 / 3' : '1';
}
window.syncExplorerLiveGridSpans = syncExplorerLiveGridSpans;

function selectExplorerLiveBelt(belt) {
    if (!belt) return;
    const liveData = window.latestExplorerData || {};
    window.explorerSelectedLiveBelt = belt;
    window.explorerSelectedLiveBeltSys = liveData.systemName || '';
    const bodies = (typeof window.getEffectiveExplorerBodiesList === 'function')
        ? window.getEffectiveExplorerBodiesList(liveData)
        : (Array.isArray(liveData.bodies) ? liveData.bodies : []);
    renderBeltInfoInto('expBodyInfoContent', 'expBodyInfoBadge', belt, liveData.systemName || '', bodies, 'live');
}

function selectExplorerLiveBody(encodedKey) {
    const key = decodeURIComponent(encodedKey);
    window.explorerSelectedLiveBodyKey = key;
    window.explorerSelectedLiveBelt = null;
    window.explorerSelectedLiveBeltSys = '';
    const liveData = window.latestExplorerData || {};
    const bodies = (typeof window.getEffectiveExplorerBodiesList === 'function')
        ? window.getEffectiveExplorerBodiesList(liveData)
        : (Array.isArray(liveData.bodies) ? liveData.bodies : []);
    const clickedBody = bodies.find(b => expBodyKey(b) === key);

    if (clickedBody) {
        if (Number(clickedBody.bioSignals || 0) > 0) {
            window.explorerExpandedBioBodies[expBioAccordionKey(liveData.systemName || '', clickedBody.bodyId)] = true;
            if (window.explorerRightTab !== 'exobio') setExplorerRightTab('exobio');
        } else if (expHasGeoOrMining(clickedBody)) {
            if (window.explorerRightTab !== 'geomining') setExplorerRightTab('geomining');
        }
    }

    renderLiveBodiesTable(bodies);
    renderBodyInfoInto('expBodyInfoContent', 'expBodyInfoBadge', bodies, window.explorerSelectedLiveBodyKey, null, liveData.systemName || '', true);
    renderSystemExobioChecklist(bodies, true, clickedBody ? clickedBody.bodyId : null);
    renderSystemGeoMiningPanel(bodies, true, clickedBody ? clickedBody.bodyId : null);

    if (typeof window.selectOrreryBody === 'function') {
        window.selectOrreryBody('expOrreryMount', key);
    }
}

async function toggleSystemIgnored(encodedName, newIgnored) {
    const sysName = decodeURIComponent(encodedName || '');
    if (!sysName) return;
    try {
        await fetch('/api/explorer/system-flag', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ systemName: sysName, ignored: !!newIgnored })
        });
        window._explorerSysDetailCache = {};
        window.explorerLedgerLoadedVersion = 0;
        if (typeof pollCockpitData === 'function') await pollCockpitData();
        if (window.explorerMainMode === 'ledger' && typeof fetchExplorerLedger === 'function') await fetchExplorerLedger(true);
    } catch (e) {
        console.error('[EXPLORER] Toggle ignore failed:', e);
    }
}

async function setSystemCartoStatus(encodedName, newStatus) {
    const sysName = decodeURIComponent(encodedName || '');
    if (!sysName) return;
    try {
        await fetch('/api/explorer/system-flag', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ systemName: sysName, cartoStatus: newStatus, ignored: false })
        });
        window._explorerSysDetailCache = {};
        window.explorerLedgerLoadedVersion = 0;
        if (typeof pollCockpitData === 'function') await pollCockpitData();
        if (window.explorerMainMode === 'ledger' && typeof fetchExplorerLedger === 'function') await fetchExplorerLedger(true);
    } catch (e) {
        console.error('[EXPLORER] Status update failed:', e);
    }
}

// --- MAIN VIEW RENDER (FULLSCREEN LOCKED — MODE CONTROLS IN GLOBAL BAR 2) ---
function renderExplorerView(content) {
    if (!content) return;

    const mode = window.explorerMainMode || 'live';
    const rt = window.explorerRightTab || 'exobio';
    const bf = window.explorerBodyFilter || 'all';
    const sf = window.explorerSignalFilter || 'farming';

    renderExplorerSubNavBar(mode);

    if (mode === 'live') {
        content.innerHTML = `
            <div id="explorerViewRoot" style="display:flex; flex-direction:column; gap:10px; flex:1; min-height:0;">
                <div class="card" style="margin:0; padding:10px 14px; flex-shrink:0;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                        <div style="display:flex; flex-direction:column; gap:5px; min-width:0; flex:1;">
                            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                                <span id="expSystemName" style="font-size:19px; font-weight:bold; color:#fff; letter-spacing:2px;">UNKNOWN SYSTEM</span>
                                <span style="display:inline-flex; align-items:center; gap:6px;">
                                    <span id="expFssBadge" class="ed-badge warn">FSS: 0 / 0</span>
                                    <span id="expSysStatusBadge" class="status-pill unsold">UNSOLD</span>
                                    <span id="expSysRegBadge" class="ed-badge warn" style="display:none;">${expIcon('star')} UNREGISTERED</span>
                                </span>
                            </div>
                            <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                                <span id="expSystemMeta" style="font-size:12px; color:#9bb0c9; font-family:monospace;">Allegiance: --- · State: --- · Security: --- · Economy: ---</span>
                                <span style="display:inline-flex; align-items:center; gap:5px; flex-wrap:wrap;">
                                    <button type="button" class="btn btn-outline btn-small" style="${window.ED_HDR_COVAS_BTN_STYLE}" onclick="expSpeakSystem('live')" title="COVAS System Briefing">${expIcon('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
                                    <button id="expQuickCopyBtn" type="button" class="btn btn-outline btn-small" style="${window.ED_HDR_COPY_BTN_STYLE}" onclick="" title="Copy system name to clipboard">${expIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>
                                    <button id="expBtnIgnoreCurrent" type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px;" onclick="">IGNORE</button>
                                </span>
                            </div>
                        </div>

                        <div style="display:flex; gap:10px; flex-wrap:wrap; flex-shrink:0;">
                            <div style="background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); padding:6px 10px; min-width:138px;">
                                <div style="font-size:10px; color:#9bb0c9; letter-spacing:1px;">SYSTEM WORTH</div>
                                <div id="expSystemWorth" style="font-size:15px; font-weight:bold; color:var(--ed-orange); font-family:monospace;">0 CR</div>
                                <div id="expSystemWorthSub" style="font-size:10.5px; color:#8fa3bc; font-family:monospace;">Carto 0 | Bio 0</div>
                            </div>
                            <div style="background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); padding:6px 10px; min-width:148px;">
                                <div style="font-size:10px; color:#9bb0c9; letter-spacing:1px;">EST. CARTO (UNSOLD)</div>
                                <div id="expUnsoldCarto" style="font-size:15px; font-weight:bold; color:var(--ed-highlight); font-family:monospace;">0 CR</div>
                                <div id="expCartoLedgerMini" style="font-size:10.5px; color:#8fa3bc; font-family:monospace;">0 Unsold · 0 Sold</div>
                            </div>
                            <div style="background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); padding:6px 10px; min-width:158px;">
                                <div style="font-size:10px; color:#9bb0c9; letter-spacing:1px;">EST. EXO VALUE (UNSOLD)</div>
                                <div id="expExoTotals" style="font-size:15px; font-weight:bold; color:var(--ed-green); font-family:monospace;">0 CR</div>
                                <div id="expExoFirstTotals" style="font-size:10.5px; color:#8fa3bc; font-family:monospace;">Base: 0 CR</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div id="explorerLiveGrid" class="editable-layout-root" data-layout-key="ed_layout_explorer" style="display:grid; grid-template-columns: 1.58fr 1fr; grid-template-rows: 1.04fr 0.96fr; gap:12px; flex:1; min-height:0;">

                    <div class="hud-panel card layout-panel" id="expPanelBodies" style="grid-row: 1; grid-column: 1; padding:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px; flex-shrink:0;">
                            <h3 class="hud-title layout-drag-handle" style="margin:0;">SYSTEM BODIES</h3>
                            <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center;">
                                <button class="btn ${bf === 'all' ? '' : 'btn-outline'} btn-small exp-body-filter" data-filter="all" onclick="setExplorerBodyFilter('all')">ALL</button>
                                <button id="expFilterToScanBtn" class="btn ${bf === 'toscan' ? '' : 'btn-outline'} btn-small exp-body-filter" data-filter="toscan" onclick="setExplorerBodyFilter('toscan')">★ TO SCAN</button>
                                <button class="btn ${bf === 'high' ? '' : 'btn-outline'} btn-small exp-body-filter" data-filter="high" onclick="setExplorerBodyFilter('high')">HIGH VALUE</button>
                                <button class="btn ${bf === 'exobio' ? '' : 'btn-outline'} btn-small exp-body-filter" data-filter="exobio" onclick="setExplorerBodyFilter('exobio')">EXOBIOLOGY</button>
                                <button class="btn ${bf === 'geomining' ? '' : 'btn-outline'} btn-small exp-body-filter" data-filter="geomining" onclick="setExplorerBodyFilter('geomining')">GEO / MINING</button>
                                <button class="btn ${bf === 'raw' ? '' : 'btn-outline'} btn-small exp-body-filter" data-filter="raw" onclick="setExplorerBodyFilter('raw')">RAW MATS</button>
                                <button class="btn ${bf === 'rings' ? '' : 'btn-outline'} btn-small exp-body-filter" data-filter="rings" onclick="setExplorerBodyFilter('rings')">RINGS</button>
                                <button id="expSignalModeBtn" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="toggleExplorerSignalDisplayMode()">HUD</button>
                            </div>
                        </div>

                        <div id="expScanAdviceBar" class="scan-advice-bar" style="display:none;"></div>

                        <div id="expBodiesTableWrap" class="exp-table-wrap">
                            <table class="exp-table">
                                <thead id="expBodiesHead"></thead>
                                <tbody id="expBodiesTbody">
                                    <tr><td colspan="10" style="text-align:center; padding:26px; color:#7789a0; font-style:italic;">Run Discovery Scanner or scan bodies via FSS to populate live data.</td></tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="panel-resize-handle"></div>
                    </div>

                    <div class="hud-panel card layout-panel" id="expPanelOrrery" style="grid-row: 2; grid-column: 1; padding:10px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-shrink:0;">
                            <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                                <h3 class="hud-title layout-drag-handle" style="margin:0; white-space:nowrap;">SYSTEM MAP</h3>
                                <span id="expOrrerySysTitle" style="font-family:monospace; font-size:11.5px; color:var(--ed-highlight); font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></span>
                            </div>
                            <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                                <button type="button" class="btn btn-outline btn-small" style="${window.ED_HDR_COVAS_BTN_STYLE}" onclick="expSpeakSystem('live')" title="COVAS briefing for current system">${expIcon('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
                                <button id="expOrreryCopyBtn" type="button" class="btn btn-outline btn-small" style="${window.ED_HDR_COPY_BTN_STYLE}" onclick="" title="Copy system name to clipboard">${expIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>
                            </div>
                        </div>
                        <div id="expOrreryMount" style="flex:1; min-height:0; width:100%;"></div>
                        <div class="panel-resize-handle"></div>
                    </div>

                    <div class="hud-panel card layout-panel" id="expPanelBodyInfo" style="grid-row: 1; grid-column: 2; padding:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
                            <div style="display:flex; align-items:center; gap:7px; min-width:0;">
                                <h3 class="hud-title layout-drag-handle" style="margin:0;">BODY INFO</h3>
                                <span id="expBodyInfoBadge" class="ed-badge info">SELECT A BODY</span>
                            </div>
                            <div style="display:flex; gap:5px; align-items:center; flex-shrink:0;">
                                <button id="expAutoFollowScanBtn" type="button" class="btn ${window.explorerAutoFollowScan ? '' : 'btn-outline'} btn-small" style="padding:2px 7px; font-size:10px; ${window.explorerAutoFollowScan ? 'border-color:var(--ed-green); color:var(--ed-green); background:rgba(0,255,102,0.12);' : 'color:#8fa3bc;'}" onclick="toggleExplorerAutoFollowScan()" title="${window.explorerAutoFollowScan ? 'Auto-Follow FSS ON: Body Info automatically shows the latest scanned body (click to disable)' : 'Auto-Follow FSS OFF: click to automatically show newly FSS-scanned bodies in Body Info'}">FSS AUTO</button>
                                <button type="button" class="btn btn-outline btn-small" style="${window.ED_HDR_COVAS_BTN_STYLE}" onclick="expSpeakSelectedBody('live')" title="COVAS briefing for selected body">${expIcon('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
                                <button id="expBodyInfoCopyBtn" type="button" class="btn btn-outline btn-small" style="${window.ED_HDR_COPY_BTN_STYLE}" onclick="" title="Copy system name to clipboard">${expIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>
                            </div>
                        </div>
                        <div id="expBodyInfoContent" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px;">
                            <div style="color:#7789a0; text-align:center; padding:20px 10px; font-style:italic; font-size:13px;">
                                Click any star or planet in the table or System Map to inspect full telemetry, value breakdown, surface signals and raw materials.
                            </div>
                        </div>
                        <div class="panel-resize-handle"></div>
                    </div>

                    <div class="hud-panel card layout-panel" id="expPanelIntel" style="grid-row: 2; grid-column: 2; padding:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px; flex-shrink:0;">
                            <h3 class="hud-title layout-drag-handle" style="margin:0;">CURRENT SYSTEM</h3>
                            <div style="display:flex; gap:4px; flex-wrap:wrap;">
                                <button id="expExoTabBtn" class="btn ${rt === 'exobio' ? '' : 'btn-outline'} btn-small exp-right-tab" data-tab="exobio" onclick="setExplorerRightTab('exobio')">EXOBIOLOGY (0)</button>
                                <button id="expGeoTabBtn" class="btn ${rt === 'geomining' ? '' : 'btn-outline'} btn-small exp-right-tab" data-tab="geomining" onclick="setExplorerRightTab('geomining')">GEO / MINING (0)</button>
                                <button id="expSigTabBtn" class="btn ${rt === 'signals' ? '' : 'btn-outline'} btn-small exp-right-tab" data-tab="signals" onclick="setExplorerRightTab('signals')">HGE / SPACE (0)</button>
                            </div>
                        </div>

                        <div id="expExobioPane" style="display:${rt === 'exobio' ? 'flex' : 'none'}; flex-direction:column; flex:1; min-height:0; gap:6px;">
                            <div id="expExobioBox" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:6px;">
                                <div style="color:#7789a0; text-align:center; padding:18px; font-style:italic; font-size:13px;">
                                    Run FSS in this system to detect bodies with biological signals.
                                </div>
                            </div>
                        </div>

                        <div id="expGeoMiningPane" style="display:${rt === 'geomining' ? 'flex' : 'none'}; flex-direction:column; flex:1; min-height:0; gap:6px;">
                            <div id="expGeoMiningBox" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:6px;">
                                <div style="color:#7789a0; text-align:center; padding:18px; font-style:italic; font-size:13px;">
                                    No Geological or Planetary Mining Locations detected in this system yet.
                                </div>
                            </div>
                        </div>

                        <div id="expSignalsPane" style="display:${rt === 'signals' ? 'flex' : 'none'}; flex-direction:column; flex:1; min-height:0; gap:6px;">
                            <div style="display:flex; gap:4px; flex-shrink:0;">
                                <button class="btn ${sf === 'farming' ? '' : 'btn-outline'} btn-small exp-sig-filter" data-filter="farming" onclick="setExplorerSignalFilter('farming')">HGE / MATS</button>
                                <button class="btn ${sf === 'combat' ? '' : 'btn-outline'} btn-small exp-sig-filter" data-filter="combat" onclick="setExplorerSignalFilter('combat')">COMBAT / AX</button>
                                <button class="btn ${sf === 'all' ? '' : 'btn-outline'} btn-small exp-sig-filter" data-filter="all" onclick="setExplorerSignalFilter('all')">ALL</button>
                            </div>
                            <div style="background:rgba(0,0,0,0.48); border-left:3px solid var(--ed-orange); padding:6px 8px; font-family:monospace; font-size:var(--ed-fs-table); flex-shrink:0;">
                                <span style="color:var(--ed-orange); font-weight:bold;">EXPECTED HGE DROP:</span>
                                <span id="expHgeDropText" style="color:#fff;">---</span>
                            </div>
                            <div id="expSignalsList" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:6px;"></div>
                        </div>
                        <div class="panel-resize-handle"></div>
                    </div>
                </div>
            </div>
        `;

        updateExplorerSignalModeButton();
        if (typeof initPageLayout === 'function') initPageLayout('explorerLiveGrid');
        if (typeof applyActivePageWidgetVisibility === 'function') applyActivePageWidgetVisibility();
        syncExplorerLiveGridSpans();
        const existing = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.explorer)
            ? latestTelemetryPayload.explorer
            : window.latestExplorerData;
        if (existing) updateExplorerLiveUI(existing);

    } else if (typeof renderExplorerLedgerHtml === 'function') {
        content.innerHTML = renderExplorerLedgerHtml('');
        if (typeof initPageLayout === 'function') initPageLayout('explorerLedgerGrid');
        if (typeof applyActivePageWidgetVisibility === 'function') applyActivePageWidgetVisibility();
        if (window.explorerLedgerCache && typeof renderLedgerViewData === 'function') renderLedgerViewData();
        if (typeof fetchExplorerLedger === 'function') fetchExplorerLedger(false);
    }
}

// --- LIVE SYSTEM UPDATE ---
function updateExplorerLiveUI(explorer) {
    if (explorer) {
        window.latestExplorerData = explorer;
    }
    const liveData = explorer || window.latestExplorerData;
    if (!liveData || !document.getElementById('explorerViewRoot')) return;

    updateExplorerSignalModeButton();
    syncExplorerLiveGridSpans();

    const stats = liveData.historyStats || {};
    const histEl = document.getElementById('expHistoryMeta');
    if (histEl) {
        histEl.innerText = `Indexed: ${Number(stats.totalSystems || 0).toLocaleString()} systems (${Number(stats.totalFiles || 0)} journals)`;
    }

    if (window.explorerMainMode === 'ledger') {
        if (Number(liveData.ledgerVersion || 0) !== window.explorerLedgerLoadedVersion && typeof fetchExplorerLedger === 'function') {
            fetchExplorerLedger(true);
        }
        return;
    }

    const totals = liveData.totals || {};
    const sysName = liveData.systemName || 'UNKNOWN SYSTEM';
    const encSys = expEncAttr(sysName);
    if (window.explorerSelectedLiveBelt && window.explorerSelectedLiveBeltSys && window.explorerSelectedLiveBeltSys !== sysName) {
        window.explorerSelectedLiveBelt = null;
        window.explorerSelectedLiveBeltSys = '';
    }

    const sysEl = document.getElementById('expSystemName');
    if (sysEl) sysEl.innerText = sysName.toUpperCase();

    const quickCopy = document.getElementById('expQuickCopyBtn');
    if (quickCopy) quickCopy.setAttribute('onclick', `expCopySystemName('${encSys}', this)`);

    const regEl = document.getElementById('expSysRegBadge');
    if (regEl) {
        if (Array.isArray(liveData.bodies) && liveData.bodies.length > 0 && !liveData.isPopulated && liveData.systemUnregistered) {
            regEl.style.display = 'inline-flex';
            regEl.innerHTML = `${expSigIcon('star')}<span>UNREGISTERED (FD)</span>`;
            regEl.title = 'System not yet registered with Universal Cartographics — First Discovery bonuses apply';
        } else {
            regEl.style.display = 'none';
        }
    }

    const fssEl = document.getElementById('expFssBadge');
    if (fssEl) {
        const disc = Number(liveData.discoveredCount || (liveData.bodies ? liveData.bodies.length : 0));
        const tot = Number(liveData.bodyCount || 0);
        const complete = !!(liveData.allBodiesFound || (tot > 0 && (Number(liveData.fssProgress || 0) >= 100 || disc >= tot)));
        const accounted = complete && tot > 0 ? tot : Number(liveData.accountedCount ?? disc);
        const unid = tot > 0 && !complete ? Number(liveData.unscannedCount ?? Math.max(0, tot - accounted)) : 0;
        fssEl.className = `ed-badge ${complete ? 'ok' : (tot > 0 ? 'warn' : 'info')}`;
        fssEl.innerText = tot > 0
            ? (complete ? `FSS ${tot}/${tot} ✓` : `FSS ${accounted}/${tot} · ${unid} UNID`)
            : `${disc} BODIES`;
        fssEl.title = tot > 0
            ? (complete ? `All ${tot} bodies accounted for` : `${accounted} accounted for · ${unid} unidentified remaining`)
            : 'Run Discovery Scanner to count total system bodies';
    }

    const st = expGetStatusLabel(liveData);
    const statusBadge = document.getElementById('expSysStatusBadge');
    if (statusBadge) {
        statusBadge.className = `status-pill ${st}`;
        statusBadge.innerText = st.toUpperCase();
    }

    const ignBtn = document.getElementById('expBtnIgnoreCurrent');
    if (ignBtn && sysName !== 'UNKNOWN' && sysName !== 'UNKNOWN SYSTEM') {
        const isIgn = !!liveData.ignored;
        ignBtn.innerText = isIgn ? 'UNIGNORE' : 'IGNORE';
        ignBtn.setAttribute('onclick', `toggleSystemIgnored('${encSys}', ${!isIgn})`);
    }

    const metaEl = document.getElementById('expSystemMeta');
    if (metaEl) {
        const visitTxt = Number(liveData.visitCount || 0) > 0 ? ` · Visits: ${liveData.visitCount}` : '';
        metaEl.innerText = `${liveData.systemAllegiance || '---'} · ${liveData.systemSecurity || '---'} · ${liveData.systemEconomy || '---'} · State: ${liveData.systemState || 'None'}${visitTxt}`;
    }

    const sysCarto = Number(liveData.totalCartoValue || 0);
    const sysBio = Math.max(Number(liveData.totalBioValue || 0), Number(liveData.totalExoLoggedEffective || 0));
    const sysWorthEl = document.getElementById('expSystemWorth');
    if (sysWorthEl) sysWorthEl.innerText = expFmtCRFull(sysCarto + sysBio);
    const sysWorthSubEl = document.getElementById('expSystemWorthSub');
    if (sysWorthSubEl) sysWorthSubEl.innerText = `Carto ${expFmtCR(sysCarto)} | Bio ${expFmtCR(sysBio)}`;

    const unsoldCartoEl = document.getElementById('expUnsoldCarto');
    if (unsoldCartoEl) unsoldCartoEl.innerText = expFmtCRFull(totals.unsoldCarto || 0);
    const ledgerMiniEl = document.getElementById('expCartoLedgerMini');
    if (ledgerMiniEl) {
        ledgerMiniEl.innerText = `${totals.unsoldSystems || 0} Unsold · ${totals.soldSystems || 0} Sold · ${totals.lostSystems || 0} Lost`;
    }

    const org = liveData.organics || { active: [], completed: [], totalBaseValue: 0, totalFirstValue: 0, totalEffectiveValue: 0 };
    const exoTotEl = document.getElementById('expExoTotals');
    if (exoTotEl) exoTotEl.innerText = expFmtCRFull(org.totalEffectiveValue || org.totalFirstValue || 0);
    const exoFirstEl = document.getElementById('expExoFirstTotals');
    if (exoFirstEl) exoFirstEl.innerText = `Base: ${expFmtCRFull(org.totalBaseValue || 0)}`;

    const localBodies = Array.isArray(liveData.bodies) ? liveData.bodies : [];
    const effRes = (typeof window.getEffectiveExplorerBodies === 'function')
        ? window.getEffectiveExplorerBodies(liveData)
        : { bodies: localBodies, usedEdsmFallback: false, edsmAddedCount: 0 };
    const bodies = effRes.bodies;
    const bioBodiesCount = bodies.filter(b => Number(b.bioSignals || 0) > 0 || (b.bioProgress && b.bioProgress.checklist && b.bioProgress.checklist.length > 0)).length;
    const geoMiningCount = bodies.filter(expHasGeoOrMining).length;
    const activeSampCount = (org.active || []).length;

    const exoTabBtn = document.getElementById('expExoTabBtn');
    if (exoTabBtn) {
        exoTabBtn.innerText = activeSampCount > 0
            ? `EXOBIOLOGY (${bioBodiesCount}·${activeSampCount})`
            : `EXOBIOLOGY (${bioBodiesCount})`;
    }

    const geoTabBtn = document.getElementById('expGeoTabBtn');
    if (geoTabBtn) geoTabBtn.innerText = `GEO / MINING (${geoMiningCount})`;

    const sigTabBtn = document.getElementById('expSigTabBtn');
    if (sigTabBtn) {
        const hgeCnt = (liveData.signals || []).filter(s => s.isHGE).length;
        const allSigCnt = (liveData.signals || []).length;
        sigTabBtn.innerText = hgeCnt > 0 ? `HGE / SPACE (${hgeCnt} HGE)` : `HGE / SPACE (${allSigCnt})`;
    }

    // Live FSS Auto-Follow: when a new local body is scanned via FSS in the active system, show it immediately in BODY INFO!
    const lastSc = liveData.lastScannedBody || null;
    if (sysName !== window._expAutoFollowSys) {
        window._expAutoFollowSys = sysName;
        window._expLastAutoScanTs = lastSc && lastSc.timestamp ? String(lastSc.timestamp) : '';
        window._expKnownLiveBodyKeys = new Set(localBodies.map(b => expBodyKey(b)));
    } else {
        let freshBody = null;
        if (lastSc && lastSc.timestamp && String(lastSc.timestamp) > (window._expLastAutoScanTs || '')) {
            window._expLastAutoScanTs = String(lastSc.timestamp);
            freshBody = localBodies.find(b => Number(b.bodyId) === Number(lastSc.bodyId))
                || localBodies.find(b => String(b.name || '').toLowerCase() === String(lastSc.bodyName || '').toLowerCase())
                || null;
        }
        if (!freshBody) {
            for (let i = localBodies.length - 1; i >= 0; i--) {
                const k = expBodyKey(localBodies[i]);
                if (!window._expKnownLiveBodyKeys.has(k)) {
                    freshBody = localBodies[i];
                    break;
                }
            }
        }
        localBodies.forEach(b => window._expKnownLiveBodyKeys.add(expBodyKey(b)));

        if (freshBody && window.explorerAutoFollowScan) {
            window.explorerSelectedLiveBelt = null;
            window.explorerSelectedLiveBeltSys = '';
            window.explorerSelectedLiveBodyKey = expBodyKey(freshBody);
        }
    }

    const dssAuto = (typeof window.syncDssBioAutoExpand === 'function')
        ? window.syncDssBioAutoExpand(sysName, localBodies)
        : { dssBioBody: null, dssGeoBody: null };
    if (dssAuto.dssBioBody && window.explorerRightTab !== 'exobio') {
        window.explorerRightTab = 'exobio';
        document.querySelectorAll('.exp-right-tab').forEach(btn => btn.classList.toggle('btn-outline', btn.dataset.tab !== 'exobio'));
        const ep = document.getElementById('expExobioPane'), gp = document.getElementById('expGeoMiningPane'), sp = document.getElementById('expSignalsPane');
        if (ep) ep.style.display = 'flex'; if (gp) gp.style.display = 'none'; if (sp) sp.style.display = 'none';
    } else if (dssAuto.dssGeoBody && window.explorerRightTab !== 'geomining') {
        window.explorerRightTab = 'geomining';
        document.querySelectorAll('.exp-right-tab').forEach(btn => btn.classList.toggle('btn-outline', btn.dataset.tab !== 'geomining'));
        const ep = document.getElementById('expExobioPane'), gp = document.getElementById('expGeoMiningPane'), sp = document.getElementById('expSignalsPane');
        if (ep) ep.style.display = 'none'; if (gp) gp.style.display = 'flex'; if (sp) sp.style.display = 'none';
    }

    renderScanAdviceBanner(bodies, liveData);
    renderLiveBodiesTable(bodies);
    if (window.explorerSelectedLiveBelt && window.explorerSelectedLiveBeltSys === sysName) {
        renderBeltInfoInto('expBodyInfoContent', 'expBodyInfoBadge', window.explorerSelectedLiveBelt, sysName, bodies, 'live');
    } else {
        renderBodyInfoInto('expBodyInfoContent', 'expBodyInfoBadge', bodies, window.explorerSelectedLiveBodyKey, null, sysName);
    }
    renderSystemExobioChecklist(bodies, !!dssAuto.dssBioBody, dssAuto.dssBioBody ? dssAuto.dssBioBody.bodyId : null);
    renderSystemGeoMiningPanel(bodies, !!dssAuto.dssGeoBody, dssAuto.dssGeoBody ? dssAuto.dssGeoBody.bodyId : null);

    const expOrrTitle = document.getElementById('expOrrerySysTitle');
    if (expOrrTitle) expOrrTitle.innerText = sysName && sysName !== 'UNKNOWN SYSTEM' ? `— ${sysName.toUpperCase()}` : '';
    const expOrrCopy = document.getElementById('expOrreryCopyBtn');
    if (expOrrCopy) expOrrCopy.setAttribute('onclick', `expCopySystemName('${encSys}', this)`);
    const expBodyCopy = document.getElementById('expBodyInfoCopyBtn');
    if (expBodyCopy) expBodyCopy.setAttribute('onclick', `expCopySystemName('${encSys}', this)`);

    // Compute live Commander Ship / SRV / On-Foot body location pin for 2D System Map & 3D Orrery
    let playerLocation = null;
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        const st = latestTelemetryPayload.status || {};
        const jn = latestTelemetryPayload.journal || {};
        const fl1 = Number(st.Flags || 0);
        const fl2 = Number(st.Flags2 || 0);
        const locBodyName = st.BodyName || jn.currentBody?.bodyName || '';
        const locBodyId = jn.currentBody?.bodyId ?? null;
        const isLiveSys = !!(sysName && jn.currentSystem && String(sysName).toLowerCase() === String(jn.currentSystem).toLowerCase());
        if (isLiveSys || locBodyName || (locBodyId !== null && locBodyId !== undefined)) {
            let mode = 'SHIP';
            if ((fl2 & 1) !== 0) mode = 'ON FOOT';
            else if ((fl2 & 4194304) !== 0) mode = 'SLV';
            else if ((fl1 & 67108864) !== 0) mode = 'SRV';
            playerLocation = {
                bodyId: locBodyId,
                bodyName: locBodyName,
                mode,
                inSystem: isLiveSys,
                supercruise: (fl1 & 16) !== 0,
                docked: (fl1 & 1) !== 0,
                landed: (fl1 & 2) !== 0
            };
        }
    }

    // Live System Map / 3D Orrery Sync (2-way linked with System Bodies & Body Info)
    if (typeof window.updateOrreryMount === 'function' && document.getElementById('expOrreryMount')) {
        window.updateOrreryMount('expOrreryMount', sysName, bodies, {
            selectedKey: window.explorerSelectedLiveBodyKey,
            playerLocation,
            onSelectBody: (key) => selectExplorerLiveBody(expEncAttr(key)),
            onSelectBelt: (belt) => selectExplorerLiveBelt(belt)
        });
    }

    const hgeDropEl = document.getElementById('expHgeDropText');
    if (hgeDropEl) hgeDropEl.innerText = liveData.hgePrediction || '---';
    renderExplorerSignalsList(liveData.signals || []);
}

// --- SINGLE CLEAN SCAN ADVICE BAR (RESPECTS INHABITED/IGNORED SUPPRESSION + 4-WAY ICON STYLE) ---
function renderScanAdviceBanner(bodies, liveData) {
    const bar = document.getElementById('expScanAdviceBar');
    const toScanBtn = document.getElementById('expFilterToScanBtn');
    const sysName = liveData?.systemName || '';
    const scanSuppressed = expIsScanAdviceSuppressed(liveData);

    const toMap = scanSuppressed ? [] : bodies.filter(b => b.scanAdvice && b.scanAdvice.needsMap);
    const highBio = scanSuppressed ? [] : bodies.filter(b => b.scanAdvice && b.scanAdvice.highBio);
    const otherBio = scanSuppressed ? [] : bodies.filter(b => b.scanAdvice && b.scanAdvice.needsBio && !b.scanAdvice.highBio);
    const thargBodies = bodies.filter(b => Number(b.thargoidSignals || 0) > 0);
    const guardBodies = bodies.filter(b => Number(b.guardianSignals || 0) > 0);
    const atmoNoBio = scanSuppressed ? [] : bodies.filter(b => expIsAtmoLandable(b) && Number(b.bioSignals || 0) === 0);
    const notable = bodies.filter(b => Array.isArray(b.notable) && b.notable.length > 0);
    const doneHigh = scanSuppressed ? [] : bodies.filter(b => b.scanAdvice && b.scanAdvice.done);
    const totalToScan = scanSuppressed
        ? (thargBodies.length + guardBodies.length)
        : bodies.filter(b => (b.scanAdvice && (b.scanAdvice.needsMap || b.scanAdvice.needsBio)) || Number(b.thargoidSignals || 0) > 0 || Number(b.guardianSignals || 0) > 0).length;

    const totBodies = Number(liveData?.bodyCount || 0);
    const fssComplete = !!(liveData?.allBodiesFound || (totBodies > 0 && (Number(liveData?.fssProgress || 0) >= 100 || bodies.length >= totBodies)));
    const accountedBodies = fssComplete && totBodies > 0 ? totBodies : Number(liveData?.accountedCount ?? bodies.length);
    const unscanned = liveData?.ignored
        ? 0
        : (liveData && liveData.unscannedCount !== undefined
            ? Number(liveData.unscannedCount)
            : (totBodies > 0 && !fssComplete ? Math.max(0, totBodies - accountedBodies) : 0));

    const astroHint = (!scanSuppressed && typeof window.getAstrogationPreFssHint === 'function')
        ? window.getAstrogationPreFssHint(liveData?.systemName, fssComplete)
        : null;

    if (toScanBtn) {
        toScanBtn.innerText = totalToScan > 0 ? `★ TO SCAN (${totalToScan})` : '★ TO SCAN';
    }
    if (!bar) return;

    if (bodies.length === 0 && totBodies === 0 && unscanned === 0 && !astroHint) {
        bar.style.display = 'none';
        return;
    }

    const fmtLbl = (b) => expEsc(expFormatBodyLabel(b, sysName));

    const parts = [];
    if (thargBodies.length > 0) {
        parts.push(`<span style="color:var(--ed-red); font-weight:bold;">${expSigIcon('thargoid')} THARGOID SIGNALS</span> <span style="color:#ffb3b3;">(${thargBodies.map(fmtLbl).slice(0, 3).join(', ')})</span>`);
    }
    if (guardBodies.length > 0) {
        parts.push(`<span style="color:var(--ed-green); font-weight:bold;">${expSigIcon('guardian')} GUARDIAN SIGNALS</span> <span style="color:#a8f0c6;">(${guardBodies.map(fmtLbl).slice(0, 3).join(', ')})</span>`);
    }
    if (astroHint && !fssComplete && astroHint.type === 'interest' && toMap.length === 0 && highBio.length === 0 && otherBio.length === 0 && atmoNoBio.length === 0) {
        parts.push(`<span style="color:var(--ed-highlight); font-weight:bold;">${expSigIcon('poi')} ${expEsc(astroHint.shortLabel)}</span>`);
    }
    if (unscanned > 0) {
        parts.push(`<span style="color:var(--ed-highlight); font-weight:bold;">${expSigIcon('scan')} ${unscanned} UNIDENTIFIED ${unscanned === 1 ? 'BODY' : 'BODIES'} (FSS RECOMMENDED)</span>`);
    }
    if (toMap.length > 0) {
        parts.push(`<span style="color:var(--ed-orange); font-weight:bold;">${expSigIcon('star')} ${toMap.length} TO MAP</span> <span style="color:#b7c4d4;">(${toMap.map(fmtLbl).slice(0, 4).join(', ')})</span>`);
    }
    if (highBio.length > 0) {
        const bioSummary = highBio.slice(0, 3).map(b => {
            const pct = (!b.topBioHint?.confirmed && b.topBioHint?.chancePct) ? ` ${b.topBioHint.chancePct}%` : '';
            const sp = b.topBioHint && b.topBioHint.species ? ` · ${expEsc(b.topBioHint.species)}${pct}` : '';
            return `${fmtLbl(b)}${sp}`;
        }).join(', ');
        parts.push(`<span style="color:var(--ed-green); font-weight:bold;">${expSigIcon('bio')} ${highBio.length} HIGH-VALUE EXOBIO</span> <span style="color:#b7c4d4;">(${bioSummary})</span>`);
    } else if (otherBio.length > 0) {
        parts.push(`<span style="color:var(--ed-highlight); font-weight:bold;">${expSigIcon('bio')} ${otherBio.length} EXOBIO TO SCAN</span>`);
    }
    if (atmoNoBio.length > 0) {
        const poiLbl = atmoNoBio.length === 1 ? 'POSSIBLE BODY OF INTEREST' : `${atmoNoBio.length} POSSIBLE BODIES OF INTEREST`;
        parts.push(`<span style="color:var(--ed-highlight); font-weight:bold;">${expSigIcon('poi')} ${poiLbl}</span> <span style="color:#b7c4d4;">(${atmoNoBio.map(fmtLbl).slice(0, 3).join(', ')})</span>`);
    }
    if (notable.length > 0) {
        parts.push(`<span style="color:var(--ed-orange); font-weight:bold;">${expSigIcon('star')} ${notable.length} NOTABLE</span>`);
    }

    let summaryHtml = '';
    if (parts.length > 0) {
        summaryHtml = parts.join('<span style="color:#3e516b;">|</span>');
    } else if (liveData?.ignored) {
        summaryHtml = `<span style="color:#8fa3bc;">${expSigIcon('check')} System ignored${totBodies > 0 ? ` · ${accountedBodies}/${totBodies} bodies` : ''}</span>`;
    } else if (scanSuppressed && totBodies > 0) {
        summaryHtml = `<span style="color:var(--ed-green); font-weight:bold;">${expSigIcon('check')} All ${totBodies} bodies accounted for</span> <span style="color:#8fa3bc;">· Pre-charted core system</span>`;
    } else if (doneHigh.length > 0) {
        summaryHtml = `<span style="color:var(--ed-green); font-weight:bold;">${expSigIcon('check')} All ${totBodies > 0 ? `${totBodies} bodies accounted for — ` : ''}high-value scans complete</span>`;
    } else if (totBodies === 0) {
        summaryHtml = `<span style="color:#9bb0c9;">Run Discovery Scanner to check total body count</span>`;
    } else {
        summaryHtml = `<span style="color:var(--ed-green);">${expSigIcon('check')} All ${totBodies} bodies accounted for — no high-value mapping or exobiology targets</span>`;
    }

    bar.style.display = 'flex';
    bar.innerHTML = `
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <span style="color:#fff; font-weight:bold; letter-spacing:1px;">SCAN ADVICE:</span>
            ${summaryHtml}
        </div>
        <button type="button" class="btn btn-outline btn-small" style="${window.ED_HDR_COVAS_BTN_STYLE}" onclick="if(typeof speakSystemScanAdvice==='function') speakSystemScanAdvice()" title="Ask COVAS to announce remaining high-value targets">${expIcon('audio', '', 'margin-right:0;')}<span>SCAN ADVICE</span></button>
    `;
}

// --- LIVE BODIES TABLE ---
function renderLiveBodiesTable(bodies) {
    const thead = document.getElementById('expBodiesHead');
    const tbody = document.getElementById('expBodiesTbody');
    const wrap = document.getElementById('expBodiesTableWrap');
    if (!thead || !tbody) return;

    const prevScroll = wrap ? wrap.scrollTop : 0;
    const sort = window.explorerBodySort || { col: 'bodyId', dir: 'asc' };
    const liveData = window.latestExplorerData || {};
    const sysName = liveData.systemName || '';
    const sysPopulated = !!liveData.isPopulated;
    const scanSuppressed = expIsScanAdviceSuppressed(liveData);

    const cols = [
        { key: 'bodyId', label: 'BODY', num: false },
        { key: 'type', label: 'TYPE', num: false },
        { key: 'scanStage', label: 'STAGE', num: false },
        { key: 'tempK', label: 'TEMP', num: true },
        { key: 'gravityG', label: 'GRAV', num: true },
        { key: 'distanceLS', label: 'LS', num: true },
        { key: 'flags', label: 'SIGNALS', num: false },
        { key: 'estValue', label: 'CARTO', num: true },
        { key: 'estBioValue', label: 'BIO', num: true },
        { key: 'totalWorth', label: '+/- VAL', num: true }
    ];

    thead.innerHTML = `<tr>${cols.map(c => {
        const isSorted = sort.col === c.key;
        const arrow = isSorted ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
        return `<th class="${c.num ? 'num' : ''} ${isSorted ? 'sorted' : ''}" onclick="setExplorerBodySort('${c.key}')">${c.label}${arrow}</th>`;
    }).join('')}</tr>`;

    const filter = window.explorerBodyFilter || 'all';
    const filtered = bodies.filter(b => {
        if (filter === 'all') return true;
        if (filter === 'toscan') return (!scanSuppressed && b.scanAdvice && (b.scanAdvice.needsMap || b.scanAdvice.needsBio)) || Number(b.thargoidSignals || 0) > 0 || Number(b.guardianSignals || 0) > 0;
        if (filter === 'high') return expIsHighValueBody(b);
        if (filter === 'exobio') return Number(b.bioSignals || 0) > 0 || (!scanSuppressed && expIsAtmoLandable(b)) || (b.bioProgress && b.bioProgress.checklist && b.bioProgress.checklist.length > 0);
        if (filter === 'geomining') return expHasGeoOrMining(b);
        if (filter === 'raw') return b.landable && Array.isArray(b.materials) && b.materials.length > 0;
        if (filter === 'rings') return (Array.isArray(b.rings) && b.rings.length > 0) || (Array.isArray(b.ringHotspots) && b.ringHotspots.length > 0);
        return true;
    });

    const sorted = sortBodyArray(filtered, sort);
    if (sorted.length === 0) {
        const msg = bodies.length === 0
            ? 'No bodies scanned in this system yet. Run Discovery Scanner or FSS.'
            : `No bodies match filter "${filter.toUpperCase()}".`;
        tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:26px; color:#7789a0; font-style:italic;">${msg}</td></tr>`;
        return;
    }

    if (!window.explorerSelectedLiveBodyKey || !bodies.some(b => expBodyKey(b) === window.explorerSelectedLiveBodyKey)) {
        window.explorerSelectedLiveBodyKey = expBodyKey(sorted[0]);
    }

    const displayMode = typeof window.getSignalDisplayMode === 'function' ? window.getSignalDisplayMode() : 'svg';

    tbody.innerHTML = sorted.map(b => {
        const key = expBodyKey(b);
        const isSel = key === window.explorerSelectedLiveBodyKey;
        const isStar = b.bodyType === 'Star';
        const pc = String(b.planetClass || '');
        const highVal = expIsHighValueBody(b);
        const mapped = !!b.mappedByCmdr;
        const stageText = mapped ? '✓DSS' : (b.scanStage || 'FSS');
        const bp = b.bioProgress || { total: Number(b.bioSignals || 0), done: 0, active: 0, complete: false, checklist: [] };
        const allBioDone = bp.complete || (bp.total > 0 && bp.done >= bp.total);
        const adv = b.scanAdvice || { needsMap: false, needsBio: false, highBio: false, done: false };
        const cb = b.cartoBreakdown || null;

        let rowClass = 'exp-row';
        if (!scanSuppressed) {
            if (adv.needsMap && adv.needsBio) rowClass += ' worth-both';
            else if (adv.needsMap) rowClass += ' worth-map';
            else if (adv.needsBio) rowClass += ' worth-bio';
            else if (adv.done) rowClass += ' scan-done';
        }
        if (isSel) rowClass += ' selected';

        const fullType = isStar ? `Class ${b.starType || '?'} Star` : (pc || 'Planet');
        const shortType = isStar ? `Class ${b.starType || '?'} Star` : expShortPlanetClass(pc);
        const starPrefix = isStar ? expRenderStarSquare(b.starType, b.starCategory) : '';
        const signalsHtml = buildBodySignalItemsHtml(b, bp, allBioDone, adv, displayMode, scanSuppressed);
        const bodyLabel = expFormatBodyLabel(b, sysName);

        const gravHtml = isStar
            ? '<span style="color:#66788e;">—</span>'
            : (b.gravityG >= 2.0
                ? `<span style="color:var(--ed-red); font-weight:bold;">${b.gravityG.toFixed(2)}G</span>`
                : (b.gravityG > 0 ? `<span style="color:${b.landable ? 'var(--ed-green)' : '#d2dce8'};">${b.gravityG.toFixed(2)}G</span>` : '<span style="color:#66788e;">—</span>'));

        const noFootBlock = expIsDisembarkBlocked(b);
        const nightSideOnly = expIsNightSideRequired(b);
        const cartoVal = Number(b.estValue || 0);
        const bioVal = noFootBlock ? 0 : Number(b.estBioValue || 0);
        const unreachBioVal = noFootBlock ? Number(b.estBioUnreachable || 0) : 0;
        const totalVal = Number(b.totalWorth || (cartoVal + bioVal));

        const cartoSub = cb && cb.hasFirstDisc
            ? `<span style="color:var(--ed-orange); font-size:10px; margin-left:3px;" title="Includes 2.6x First Discovery bonus">FD</span>`
            : '';
        const cartoTitle = cb
            ? `Base FSS: ${expFmtCRFull(cb.baseFss)} | Current (${stageText}): ${expFmtCRFull(cb.currentEst)}${!isStar && !mapped ? ` | Est. if DSS Mapped: ${expFmtCRFull(cb.dssProjected)}` : ''}`
            : `Estimated Carto: ${expFmtCRFull(cartoVal)}`;

        const hasBio5x = b.bioFirstBonus !== undefined
            ? !!b.bioFirstBonus
            : (expCanBodyHaveFirstFootfall(b, sysPopulated) && (!b.wasDiscovered || !b.wasFootfalled || !!b.footfalledByCmdr));
        const bioSub = bioVal > 0 && hasBio5x
            ? `<span style="color:var(--ed-orange); font-size:10px; margin-left:3px;" title="Includes 5x First Logged Exobiology bonus (Base: ${expFmtCRFull(b.estBioBase || 0)})">5×</span>`
            : '';
        const bioTitle = bioVal > 0
            ? `Base: ${expFmtCRFull(b.estBioBase || 0)} | ${hasBio5x ? 'With 5x First Logged Bonus' : 'Base 1x'}: ${expFmtCRFull(bioVal)} (${b.estBioExact ? 'DSS confirmed genuses' : 'FSS prediction'})`
            : '';

        return `
            <tr class="${rowClass}" onclick="selectExplorerLiveBody('${expEncAttr(key)}')">
                <td style="color:#fff; font-weight:bold;" title="${expEsc(b.name || bodyLabel)}">${starPrefix}${expEsc(bodyLabel)}</td>
                <td title="${expEsc(fullType)}" style="color:${highVal ? 'var(--ed-orange)' : '#c8d6e5'}; max-width:145px; overflow:hidden; text-overflow:ellipsis;">${expEsc(shortType)}</td>
                <td>
                    ${b.isEdsmFallback
                        ? `<span style="color:var(--ed-highlight); font-weight:bold;" title="Pre-charted system data from EDSM Galactic Chart (0 CR until scanned locally)">EDSM</span><span style="margin-left:4px;"><span class="exp-reg-tag" style="color:#7792b0; font-weight:normal;">CHART</span></span>`
                        : `<span style="color:${mapped ? 'var(--ed-green)' : '#9bb0c9'}; font-weight:${mapped ? 'bold' : 'normal'};">${stageText}</span><span style="margin-left:4px;">${expGetBodyRegTag(b, sysPopulated)}</span>`
                    }
                </td>
                <td class="num" style="color:${nightSideOnly ? 'var(--ed-warning)' : '#b7c4d4'}; font-weight:${nightSideOnly ? 'bold' : 'normal'};">${b.tempK ? `${b.tempK.toLocaleString()}K` : '—'}</td>
                <td class="num">${gravHtml}</td>
                <td class="num" style="color:#b7c4d4;">${Number(b.distanceLS || 0).toLocaleString()}</td>
                <td class="wrap-cell">${signalsHtml}</td>
                <td class="num" title="${expEsc(b.isEdsmFallback ? 'EDSM chart data — scan in-game for local cartography credit' : cartoTitle)}" style="color:${b.isEdsmFallback ? '#66788e' : (highVal ? 'var(--ed-orange)' : '#d2dce8')};">${b.isEdsmFallback ? '—' : `${expFmtCR(cartoVal)}${cartoSub}`}</td>
                <td class="num" title="${expEsc(noFootBlock && bp.total > 0 ? `Cannot disembark on foot (${Number(b.gravityG || 0).toFixed(2)}G >= 2.70G) — SRV Codex scan only, Genetic Sampling unavailable` : bioTitle)}" style="color:${noFootBlock && bp.total > 0 ? '#7789a0' : (bioVal > 0 ? (allBioDone ? '#8fa3bc' : 'var(--ed-green)') : '#66788e')};">${noFootBlock && bp.total > 0 ? `<span style="text-decoration:line-through; color:#8f7078;">${unreachBioVal > 0 ? expFmtCR(unreachBioVal) : 'NO FOOT'}</span>` : (bioVal > 0 ? `${b.estBioExact ? '' : '~'}${expFmtCR(bioVal)}${bioSub}` : '—')}</td>
                <td class="num" style="color:${b.isEdsmFallback ? '#66788e' : (totalVal >= 500000 ? 'var(--ed-highlight)' : '#fff')}; font-weight:${b.isEdsmFallback ? 'normal' : 'bold'};">${b.isEdsmFallback ? '—' : expFmtCR(totalVal)}</td>
            </tr>
        `;
    }).join('');

    if (wrap) wrap.scrollTop = prevScroll;
}

// --- TAB 1: CURRENT SYSTEM EXOBIOLOGY CHECKLIST (PROBABLE % BARS + AUTO-SORT) ---
function renderSystemExobioChecklist(bodies, scrollToBody = false, focusBodyId = null) {
    const box = document.getElementById('expExobioBox');
    if (!box) return;

    const prevScroll = box.scrollTop;
    const liveData = window.latestExplorerData || {};
    const sysName = liveData.systemName || '';
    const sysPopulated = !!liveData.isPopulated;
    const scanSuppressed = expIsScanAdviceSuppressed(liveData);
    const distList = Array.isArray(window.edExobioDistanceState) ? window.edExobioDistanceState : [];
    const bioBodies = (Array.isArray(bodies) ? bodies : []).filter(b => {
        const bp = b.bioProgress;
        return Number(b.bioSignals || 0) > 0 || (bp && Array.isArray(bp.checklist) && bp.checklist.length > 0);
    });

    let liveDistHtml = '';
    if (distList.length > 0) {
        liveDistHtml = distList.map(d => {
            const pct = d.currentDistM !== null ? Math.min(100, Math.round((d.currentDistM / Math.max(1, d.minDistanceM)) * 100)) : 0;
            const statusCol = d.ready ? 'var(--ed-green)' : 'var(--ed-highlight)';
            const distText = d.currentDistM !== null
                ? `${d.currentDistM} m / ${d.minDistanceM} m`
                : `Min ${d.minDistanceM} m (awaiting surface telemetry)`;
            return `
                <div style="padding:8px 10px; background:rgba(0,0,0,0.58); border:1px solid ${statusCol}; font-family:monospace; font-size:var(--ed-fs-table);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
                        <span style="color:#fff; font-weight:bold;">${expSigIcon('bio', '', 'color:var(--ed-green); margin-right:4px;')}${expEsc(d.species)} <span style="color:#9bb0c9;">(${d.samples}/3)</span></span>
                        <span style="color:${statusCol}; font-weight:bold;">${d.ready ? '✓ READY FOR NEXT SAMPLE' : distText}</span>
                    </div>
                    <div class="ed-bar-track" style="height:6px;">
                        <div class="ed-bar-fill" style="width:${pct}%; background:${statusCol};"></div>
                    </div>
                    ${d.ready ? `<div style="font-size:10.5px; color:var(--ed-green); margin-top:3px; text-align:right;">Distance from previous sample: ${d.currentDistM} m (required ${d.minDistanceM} m)</div>` : ''}
                </div>
            `;
        }).join('');
    }

    if (bioBodies.length === 0 && !liveDistHtml) {
        const atmoBodies = scanSuppressed ? [] : (Array.isArray(bodies) ? bodies : []).filter(expIsAtmoLandable);
        if (atmoBodies.length > 0) {
            box.innerHTML = `<div style="color:var(--ed-highlight); text-align:center; padding:16px; font-family:monospace; font-size:var(--ed-fs-table);">${expSigIcon('poi', '', 'margin-right:5px;')}${atmoBodies.length} possible ${atmoBodies.length === 1 ? 'body' : 'bodies'} of interest (${atmoBodies.map(b => expEsc(expFormatBodyLabel(b, sysName))).join(', ')}) — no bio signals logged yet.</div>`;
        } else {
            box.innerHTML = `<div style="color:#7789a0; text-align:center; padding:18px; font-style:italic; font-size:13px;">No biological signals detected in this system yet. Scan bodies in FSS.</div>`;
        }
        return;
    }

    const renderThreePips = (samples, isDone) => {
        const count = isDone ? 3 : Math.max(0, Math.min(3, Number(samples || 0)));
        return [1, 2, 3].map(n => {
            const filled = n <= count;
            const bg = isDone ? 'var(--ed-green)' : (filled ? 'var(--ed-highlight)' : 'rgba(0,0,0,0.55)');
            const border = isDone ? 'var(--ed-green)' : (filled ? 'var(--ed-highlight)' : 'var(--ed-border)');
            return `<span style="display:inline-block; width:15px; height:7px; margin-left:3px; background:${bg}; border:1px solid ${border};"></span>`;
        }).join('');
    };

    const getChanceColor = (pct) => {
        if (pct >= 75) return 'var(--ed-green)';
        if (pct >= 50) return 'var(--ed-highlight)';
        return 'var(--ed-orange)';
    };

    const cardsHtml = bioBodies.map(b => {
        const bp = b.bioProgress || { total: Number(b.bioSignals || 0), done: 0, active: 0, complete: false, confirmedByDss: false, checklist: [] };
        const bodyIdStr = String(b.bodyId);
        const isSelected = expBodyKey(b) === window.explorerSelectedLiveBodyKey;
        const allDone = bp.complete || (bp.total > 0 && bp.done >= bp.total);
        const has5x = b.bioFirstBonus !== undefined
            ? !!b.bioFirstBonus
            : (expCanBodyHaveFirstFootfall(b, sysPopulated) && (!b.wasDiscovered || !b.wasFootfalled || !!b.footfalledByCmdr));
        const bodyLabel = expFormatBodyLabel(b, sysName);

        const noFootBlock = expIsDisembarkBlocked(b);
        const nightSideOnly = expIsNightSideRequired(b);
        const accKey = expBioAccordionKey(sysName, b.bodyId);
        const hasActiveSamp = typeof window.edBodyHasActiveBioSample === 'function' ? window.edBodyHasActiveBioSample(b) : (Number(bp.active || 0) > 0);
        const isExpanded = window.explorerExpandedBioBodies[accKey] !== undefined
            ? !!window.explorerExpandedBioBodies[accKey]
            : (isSelected || hasActiveSamp || (bioBodies.length === 1 && !noFootBlock));

        const stageBadge = bp.confirmedByDss
            ? `<span class="exp-sig-pill" style="color:var(--ed-green);">DSS CONFIRMED</span>`
            : `<span class="exp-sig-pill" style="color:var(--ed-highlight);">PROBABLE (FSS)</span>`;

        const nightPill = nightSideOnly
            ? `<span class="exp-sig-pill" style="color:var(--ed-warning); border-color:rgba(255,196,40,0.55); background:rgba(255,196,40,0.10);" title="Extreme surface heat (${b.tempK}K > 800K) — Bio/Disembark on night/shadow side only">◐ ${b.tempK}K</span>`
            : '';

        const multBadge = noFootBlock
            ? `<span class="exp-sig-pill" style="color:var(--ed-red); border-color:rgba(255,51,51,0.55); background:rgba(255,51,51,0.12);" title="Cannot disembark on foot (>= 2.70G) — SRV Codex scan only, no Genetic Sampling">NO FOOT (${Number(b.gravityG || 0).toFixed(2)}G)</span>`
            : (has5x
                ? (b.footfalledByCmdr
                    ? `<span class="exp-sig-pill" style="color:var(--ed-green);" title="First Footfall claimed by you — 5x First Logged bonus">${expSigIcon('flag')}<span>5× FIRST</span></span>`
                    : `<span class="exp-sig-pill" style="color:var(--ed-orange);" title="First Footfall open — 5x First Logged bonus">${expSigIcon('boot')}<span>5× FIRST</span></span>`)
                : `<span class="exp-sig-pill" style="color:#9bb0c9;" title="Base 1x payout (populated, already footfalled, or ineligible)">1× BASE</span>`);

        const surfaceNoticeHtml = noFootBlock
            ? `<div style="padding:5px 8px; background:rgba(255,51,51,0.10); border:1px solid rgba(255,51,51,0.45); border-left:3px solid var(--ed-red); font-family:monospace; font-size:11px; color:#ffb3b3;">CANNOT DISEMBARK ON FOOT (${Number(b.gravityG || 0).toFixed(2)} G &ge; 2.70 G) — Genetic Sampling &amp; First Footfall unavailable. SRV Composition Scanner (Codex) only.</div>`
            : (nightSideOnly
                ? `<div style="padding:5px 8px; background:rgba(255,196,40,0.09); border:1px solid rgba(255,196,40,0.45); border-left:3px solid var(--ed-warning); font-family:monospace; font-size:11px; color:#ffe08a;">EXTREME SURFACE HEAT (${b.tempK} K &gt; 800 K) — Disembarking on foot requires local temp &lt; 800 K. Land on the night / shadow side.</div>`
                : '');

        const progBadge = allDone
            ? `<span class="exp-sig-pill" style="color:var(--ed-green);">✓ ${bp.done}/${bp.total || bp.checklist.length} DONE</span>`
            : `<span class="exp-sig-pill" style="color:var(--ed-highlight);">${bp.done}/${bp.total || bp.checklist.length} DONE</span>`;

        const list = Array.isArray(bp.checklist) ? bp.checklist.slice() : [];
        if (!bp.confirmedByDss) {
            list.sort((a, b2) =>
                ((b2.chancePct || 0) - (a.chancePct || 0)) ||
                ((b2.effectiveValue || 0) - (a.effectiveValue || 0))
            );
        }

        const itemsHtml = list.map(item => {
            const itemDone = item.state === 'done' || item.samples >= 3;
            const itemSampling = !itemDone && (item.state === 'sampling' || item.samples > 0);
            const icon = itemDone ? '✓' : (itemSampling ? '●' : '○');
            const iconColor = itemDone ? 'var(--ed-green)' : (itemSampling ? 'var(--ed-highlight)' : '#8fa3bc');
            const titleColor = itemDone ? 'var(--ed-green)' : '#fff';

            const isProbable = !bp.confirmedByDss && !itemDone && !itemSampling && item.chancePct !== undefined && item.chancePct !== null;
            const chancePct = Math.max(0, Math.min(100, Number(item.chancePct || 0)));
            const chanceCol = getChanceColor(chancePct);

            const liveDist = itemSampling
                ? distList.find(d => d.bodyId === b.bodyId && String(d.species || '').toLowerCase() === String(item.species || '').toLowerCase())
                : null;
            const liveBadge = liveDist && liveDist.currentDistM !== null
                ? ` · <b style="color:${liveDist.ready ? 'var(--ed-green)' : 'var(--ed-highlight)'};">${liveDist.ready ? `✓ ${liveDist.currentDistM}m READY` : `${liveDist.currentDistM}/${liveDist.minDistanceM}m`}</b>`
                : '';

            const probChanceInline = isProbable
                ? (chancePct >= 100
                    ? ` · <b style="color:var(--ed-green); font-family:monospace;" title="Guaranteed by elimination — only valid genus matching this body's conditions">100% certain</b>`
                    : ` · <b style="color:${chanceCol}; font-family:monospace;" title="Estimated match probability based on planet class, atmosphere, temperature, gravity and volcanism">${chancePct}% chance</b>`)
                : '';

            const spEnc = expEncAttr(item.species || '');
            const gnEnc = expEncAttr(item.genus || '');
            const loreBtn = itemDone
                ? `<button type="button" data-covas-btn="1" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px; line-height:1.2; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:3px; font-weight:bold; flex-shrink:0;" onclick="event.stopPropagation(); if(typeof speakExobioLore==='function') speakExobioLore(decodeURIComponent('${spEnc}'), decodeURIComponent('${gnEnc}'));" title="COVAS Bio-Lore: ${expEsc(item.species)}">${expIcon('audio', '', 'margin-right:0;')}<span>LORE</span></button>`
                : '';
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:6px 8px; background:rgba(0,0,0,0.45); border-left:3px solid ${itemDone ? 'var(--ed-green)' : (itemSampling ? 'var(--ed-highlight)' : (isProbable ? chanceCol : 'var(--ed-border)'))};">
                    <div style="min-width:0; flex:1;">
                        <div style="color:${titleColor}; font-weight:bold; font-size:var(--ed-fs-table); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                            <span style="color:${iconColor}; margin-right:6px;">${icon}</span>${expEsc(item.species)}
                        </div>
                        <div style="font-size:11px; color:#9bb0c9; margin-top:2px;">
                            ${item.genus ? `${expEsc(item.genus)} · ` : ''}Min dist: <b style="color:var(--ed-highlight);">${item.minDistanceM}m</b>${liveBadge}
                            · Base: ${expFmtCR(item.baseValue)}${probChanceInline}
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                        ${loreBtn}
                        <div style="text-align:right;">
                            <div>${renderThreePips(item.samples, itemDone)}</div>
                            <div style="font-size:11.5px; font-weight:bold; color:${noFootBlock ? '#7789a0' : (itemDone ? 'var(--ed-green)' : 'var(--ed-orange)')}; ${noFootBlock ? 'text-decoration:line-through;' : ''} margin-top:4px;">${expFmtCR(noFootBlock ? item.baseValue : item.effectiveValue)} CR</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div id="bioCard_${expEsc(bodyIdStr)}" style="background:rgba(0,0,0,0.42); border:1px solid ${isSelected ? 'var(--ed-highlight)' : (noFootBlock ? 'rgba(255,51,51,0.45)' : (allDone ? '#264234' : 'var(--ed-border)'))};">
                <div onclick="toggleBioBodyAccordion('${expEsc(bodyIdStr)}', ${isExpanded ? 'true' : 'false'})" style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:8px 10px; cursor:pointer; background:rgba(255,255,255,0.025);">
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap; min-width:0;">
                        <span style="color:var(--ed-highlight); font-size:11px;">${isExpanded ? '▼' : '▶'}</span>
                        <span style="color:#fff; font-weight:bold; font-size:13.5px;">${expEsc(bodyLabel)}</span>
                        ${stageBadge}
                        ${nightPill}
                        ${multBadge}
                    </div>
                    <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                        ${progBadge}
                    </div>
                </div>
                ${isExpanded ? `
                    <div style="padding:7px 9px 9px 9px; border-top:1px dashed rgba(255,255,255,0.08); display:flex; flex-direction:column; gap:6px;">
                        ${surfaceNoticeHtml}
                        ${itemsHtml || `<div style="color:#8fa3bc; font-size:12px; font-style:italic;">No species list available yet.</div>`}
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');

    const nextExoHtml = liveDistHtml + cardsHtml;
    if (box.dataset.lastRenderHtml !== nextExoHtml) {
        box.innerHTML = nextExoHtml;
        box.dataset.lastRenderHtml = nextExoHtml;
    }

    if (scrollToBody && focusBodyId !== null && focusBodyId !== undefined) {
        const cardEl = document.getElementById(`bioCard_${focusBodyId}`);
        if (cardEl) cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
        box.scrollTop = prevScroll;
    }
}

// --- TAB 2: CURRENT SYSTEM GEOLOGICAL & PLANETARY MINING LOCATIONS ---
function renderSystemGeoMiningPanel(bodies, scrollToBody = false, focusBodyId = null) {
    const box = document.getElementById('expGeoMiningBox');
    if (!box) return;

    const prevScroll = box.scrollTop;
    const sysName = (window.latestExplorerData && window.latestExplorerData.systemName) || '';
    const matched = (Array.isArray(bodies) ? bodies : []).filter(expHasGeoOrMining);

    if (matched.length === 0) {
        box.innerHTML = `<div style="color:#7789a0; text-align:center; padding:18px; font-style:italic; font-size:13px;">No Geological Signals or Planetary Mining Locations detected in this system yet.</div>`;
        return;
    }

    box.innerHTML = matched.map(b => {
        const key = expBodyKey(b);
        const isSelected = key === window.explorerSelectedLiveBodyKey;
        const bodyLabel = expFormatBodyLabel(b, sysName);
        const badges = [];
        if (Number(b.miningSignals || 0) > 0) badges.push(`<span class="exp-sig-pill" style="color:var(--ed-highlight);">${expSigIcon('mining')}<span>MINING: ${b.miningSignals}</span></span>`);
        if (Number(b.geoSignals || 0) > 0) badges.push(`<span class="exp-sig-pill" style="color:var(--ed-orange);">${expSigIcon('geo')}<span>GEOLOGICAL: ${b.geoSignals}</span></span>`);
        if (Number(b.humanSignals || 0) > 0) badges.push(`<span class="exp-sig-pill" style="color:#ddd;">HUMAN: ${b.humanSignals}</span>`);
        if (Number(b.guardianSignals || 0) > 0) badges.push(`<span class="exp-sig-pill" style="color:var(--ed-green);">${expSigIcon('guardian')}<span>GUARDIAN: ${b.guardianSignals}</span></span>`);
        if (Number(b.thargoidSignals || 0) > 0) badges.push(`<span class="exp-sig-pill" style="color:var(--ed-red);">${expSigIcon('thargoid')}<span>THARGOID: ${b.thargoidSignals}</span></span>`);
        if (Array.isArray(b.otherSignals)) {
            b.otherSignals.forEach(os => {
                badges.push(`<span class="exp-sig-pill" style="color:#ddd;">${expEsc(os.name)}: ${os.count}</span>`);
            });
        }

        const hgMats = (Array.isArray(b.materials) ? b.materials : []).filter(m => m.highGrade);

        return `
            <div id="geoCard_${expEsc(String(b.bodyId))}" onclick="selectExplorerLiveBody('${expEncAttr(key)}')" style="cursor:pointer; background:rgba(0,0,0,0.45); border:1px solid ${isSelected ? 'var(--ed-highlight)' : 'var(--ed-border)'}; padding:8px 10px; font-family:monospace; font-size:var(--ed-fs-table);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px;">
                    <span style="color:#fff; font-weight:bold; font-size:13.5px;">${expEsc(bodyLabel)}</span>
                    <span style="color:#9bb0c9; font-size:11.5px;">${b.gravityG ? `${b.gravityG.toFixed(2)}G` : '—'} · ${Number(b.distanceLS || 0).toLocaleString()} ls</span>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:5px;">
                    ${badges.join('')}
                </div>
                ${b.volcanism ? `<div style="font-size:11.5px; color:#9bb0c9;">Volcanism: <span style="color:#fff;">${expEsc(b.volcanism)}</span></div>` : ''}
                ${hgMats.length > 0 ? `
                    <div style="font-size:11.5px; color:var(--ed-orange); margin-top:4px;">
                        High-Grade Raw: ${hgMats.map(m => `${expEsc(m.name)} (${m.percent}%)`).join(' · ')}
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');

    if (scrollToBody && focusBodyId !== null && focusBodyId !== undefined) {
        const cardEl = document.getElementById(`geoCard_${focusBodyId}`);
        if (cardEl) cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
        box.scrollTop = prevScroll;
    }
}

function sortBodyArray(bodies, sort) {
    return bodies.slice().sort((a, b) => {
        const dir = sort.dir === 'asc' ? 1 : -1;
        switch (sort.col) {
            case 'bodyId': return ((a.bodyId ?? 999) - (b.bodyId ?? 999)) * dir;
            case 'name': return String(a.shortName || a.name || '').localeCompare(String(b.shortName || b.name || '')) * dir;
            case 'type': {
                const ta = a.bodyType === 'Star' ? `Star ${a.starType}` : (a.planetClass || '');
                const tb = b.bodyType === 'Star' ? `Star ${b.starType}` : (b.planetClass || '');
                return ta.localeCompare(tb) * dir;
            }
            case 'scanStage': {
                const sa = a.mappedByCmdr ? 'DSS' : 'FSS';
                const sb = b.mappedByCmdr ? 'DSS' : 'FSS';
                return sa.localeCompare(sb) * dir;
            }
            case 'tempK': return ((a.tempK || 0) - (b.tempK || 0)) * dir;
            case 'gravityG': return ((a.gravityG || 0) - (b.gravityG || 0)) * dir;
            case 'distanceLS': return ((a.distanceLS || 0) - (b.distanceLS || 0)) * dir;
            case 'flags': {
                const score = x => {
                    const adv = x.scanAdvice || {};
                    return (Number(x.thargoidSignals || 0) * 1000) + (Number(x.guardianSignals || 0) * 800) +
                        (adv.needsMap ? 500 : 0) + (adv.highBio ? 400 : 0) + (adv.needsBio ? 200 : 0) +
                        (expIsAtmoLandable(x) ? 50 : 0) +
                        (Array.isArray(x.notable) ? x.notable.length * 100 : 0) +
                        (x.bioSignals || 0) * 10 + (x.miningSignals || 0) * 3 + (x.geoSignals || 0) * 2;
                };
                return (score(a) - score(b)) * dir;
            }
            case 'estValue': return ((a.estValue || 0) - (b.estValue || 0)) * dir;
            case 'estBioValue': return ((a.estBioValue || 0) - (b.estBioValue || 0)) * dir;
            case 'totalWorth': return ((a.totalWorth || a.estValue || 0) - (b.totalWorth || b.estValue || 0)) * dir;
            default: return 0;
        }
    });
}

function expFormatAxialTiltDeg(rawTilt) {
    if (rawTilt === null || rawTilt === undefined || rawTilt === '') return '---';
    const v = Number(rawTilt);
    if (Number.isNaN(v)) return '---';
    const deg = Math.abs(v) > 3.2 ? v : (v * (180 / Math.PI));
    return `${deg.toFixed(1)}°`;
}

function expFormatRingMassMT(massMT) {
    const m = Number(massMT || 0);
    if (!m || m <= 0) return '—';
    if (m >= 1e12) return `${(m / 1e12).toFixed(2)}T MT`;
    if (m >= 1e9) return `${(m / 1e9).toFixed(2)}B MT`;
    if (m >= 1e6) return `${(m / 1e6).toFixed(1)}M MT`;
    return `${Math.round(m).toLocaleString()} MT`;
}

function expFormatBeltDistM(meters) {
    const m = Number(meters || 0);
    if (!m || m <= 0) return '—';
    const ls = m / 299792458;
    if (ls >= 100) return `${Math.round(ls).toLocaleString()} ls`;
    if (ls >= 1) return `${ls.toFixed(2)} ls`;
    if (ls >= 0.05) return `${ls.toFixed(2)} ls`;
    const mm = m / 1e6;
    if (mm >= 1) return `${mm.toFixed(0)} Mm`;
    return `${Math.round(m / 1000).toLocaleString()} km`;
}

function expGetRingClassColor(ringClass) {
    const rc = String(ringClass || '').toLowerCase();
    if (rc.includes('icy')) return '#8ad8ff';
    if (rc.includes('metallic')) return '#ffd166';
    if (rc.includes('metalrich') || rc.includes('metal rich')) return '#f0b16a';
    return '#d4b48c';
}

function expResolveHostStarTypes(b, bodies) {
    const list = Array.isArray(bodies) ? bodies : [];
    const stars = list.filter(x => x && x.bodyType === 'Star');
    if (stars.length === 0) return { primary: 'G', secondary: '' };
    const byId = new Map();
    list.forEach(x => byId.set(x.bodyId, x));

    let cur = b;
    let host = null;
    for (let guard = 0; guard < 8 && cur; guard++) {
        if (cur.parentId === null || cur.parentId === undefined) break;
        const p = byId.get(cur.parentId);
        if (!p) break;
        if (p.bodyType === 'Star') { host = p; break; }
        cur = p;
    }
    if (!host) host = stars[0];
    const secondary = stars.find(s => s !== host && s.parentKey && s.parentKey === host.parentKey) || (stars.length >= 2 && host === stars[0] ? null : null);
    return { primary: host?.starType || 'G', secondary: secondary?.starType || '' };
}

window._expBodyInfoRenderSig = window._expBodyInfoRenderSig || {};

function renderBeltInfoInto(contentId, badgeId, belt, sysName = '', bodies = [], mode = 'live') {
    const box = document.getElementById(contentId);
    const badge = document.getElementById(badgeId);
    if (!box || !belt) return;

    const beltSig = `BELT|${sysName}|${belt.key || belt.name}|${belt.innerRad}|${belt.outerRad}|${belt.massMT}|${mode}`;
    if (window._expBodyInfoRenderSig[contentId] === beltSig && document.getElementById(`${contentId}_belt3dPreview`)) {
        return;
    }
    window._expBodyInfoRenderSig[contentId] = beltSig;

    const beltCol = expGetRingClassColor(belt.ringClass);
    const labelStr = belt.shortLabel || belt.name || 'ASTEROID BELT';
    if (badge) {
        badge.className = 'ed-badge info';
        badge.innerText = labelStr.toUpperCase();
    }

    const hostBody = belt.starNode?.body || (Array.isArray(bodies) ? bodies.find(x => x.bodyType === 'Star') : null);
    const hostKey = hostBody ? expBodyKey(hostBody) : '';
    const innerM = Number(belt.innerRad || 0);
    const outerM = Number(belt.outerRad || 0);
    const widthM = Math.max(0, outerM - innerM);
    const reserveTxt = belt.reserveLabel || (hostBody?.reserveLevel ? `${hostBody.reserveLevel.replace(/Resources$/i, '')} Reserves` : '---');
    const previewId = `${contentId}_belt3dPreview`;

    const row = (label, val, valColor = '#fff') => `
        <div class="body-info-row">
            <span class="body-info-label">${label}</span>
            <span class="body-info-val" style="color:${valColor};">${val}</span>
        </div>
    `;

    const backBtn = hostKey
        ? `<button type="button" class="btn btn-outline btn-small" style="margin-top:8px;" onclick="${mode === 'ledger' ? `selectLedgerBody('${expEncAttr(hostKey)}')` : `selectExplorerLiveBody('${expEncAttr(hostKey)}')`}">← INSPECT HOST STAR (${expEsc(hostBody.shortName || hostBody.name)})</button>`
        : '';

    box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; font-family:monospace; font-size:13.5px; border-bottom:1px solid var(--ed-border); padding-bottom:5px;">
            <span style="color:${beltCol}; font-weight:bold;">${expEsc(belt.name || labelStr)}</span>
            <span style="color:var(--ed-highlight); font-size:11.5px; font-weight:bold;">${expEsc(String(belt.ringClassLabel || belt.ringClass || 'ROCKY').toUpperCase())} BELT</span>
        </div>
        <div style="display:flex; gap:10px; align-items:center; margin-bottom:9px; padding:7px; background:rgba(4,8,16,0.72); border:1px solid rgba(0,209,255,0.22);">
            <canvas id="${previewId}" width="124" height="104" style="width:124px; height:104px; flex-shrink:0; border:1px solid rgba(140,172,208,0.22); background:#04070e;"></canvas>
            <div style="flex:1; min-width:0; font-family:monospace; font-size:11px; line-height:1.55; color:#b8c9dc;">
                <div style="color:${beltCol}; font-weight:bold; font-size:12px;">${expEsc(belt.ringClassLabel || belt.ringClass || 'Rocky')} Asteroid Belt</div>
                <div>Reserves: <span style="color:#fff;">${expEsc(reserveTxt)}</span></div>
                <div>Span: <span style="color:#fff;">${expFormatBeltDistM(innerM)} → ${expFormatBeltDistM(outerM)}</span></div>
                <div>Host Star: <span style="color:var(--ed-orange);">${expEsc(hostBody ? (hostBody.name || hostBody.shortName) : (sysName || '---'))}</span></div>
            </div>
        </div>
        <div class="body-info-grid">
            ${row('Belt Class', expEsc(belt.ringClassLabel || belt.ringClass || 'Rocky'), beltCol)}
            ${row('Reserve Level', expEsc(reserveTxt), beltCol)}
            ${row('Inner Radius', `${expFormatBeltDistM(innerM)} (${Math.round(innerM / 1000).toLocaleString()} km)`)}
            ${row('Outer Radius', `${expFormatBeltDistM(outerM)} (${Math.round(outerM / 1000).toLocaleString()} km)`)}
            ${row('Band Width', `${expFormatBeltDistM(widthM)} (${Math.round(widthM / 1000).toLocaleString()} km)`)}
            ${row('Total Mass', expFormatRingMassMT(belt.massMT))}
        </div>
        ${backBtn}
    `;

    if (window.EDPlanetRenderer && typeof window.EDPlanetRenderer.mountBeltPreview === 'function') {
        window.EDPlanetRenderer.mountBeltPreview(previewId, belt, hostBody);
    }
}

// --- SHARED BODY INFO RENDERER (USED BY LIVE SYSTEM, SYSTEM LEDGER, RECORDS & COSMIC EVENTS) ---
function renderBodyInfoInto(contentId, badgeId, bodies, selectedKey, systemOrganics, sysNameOverride = '', forceRender = false) {
    const box = document.getElementById(contentId);
    const badge = document.getElementById(badgeId);
    if (!box) return;

    const b = bodies.find(item => expBodyKey(item) === selectedKey) || bodies[0] || null;
    if (!b) {
        window._expBodyInfoRenderSig[contentId] = 'EMPTY';
        if (badge) badge.innerText = 'NO SELECTION';
        box.innerHTML = `<div style="color:#7789a0; text-align:center; padding:24px 10px; font-style:italic; font-size:13px;">Select any star or planet to inspect full physical telemetry.</div>`;
        return;
    }

    const isHoloTarget = contentId === 'recHoloBodyInfoContent' || contentId === 'recInlineBodyInfoContent' || contentId === 'cosBodyInfoContent';
    const isStar = b.bodyType === 'Star';
    const resolvedSys = sysNameOverride
        || (contentId === 'ledgerBodyInfoContent' ? (window.explorerSelectedLedgerSysDetail?.systemName || '') : (window.latestExplorerData?.systemName || ''));
    const sysCtxObj = contentId === 'ledgerBodyInfoContent'
        ? window.explorerSelectedLedgerSysDetail
        : (contentId === 'expBodyInfoContent' ? window.latestExplorerData : null);
    const populated = expIsBodyPopulated(b, sysCtxObj ? sysCtxObj.isPopulated : null);
    const scanSuppressed = !!(sysCtxObj && expIsScanAdviceSuppressed(sysCtxObj));

    // BUG-045: Skip redundant 1s re-renders when body telemetry is unchanged (preserves scroll & 3D sphere drag-to-relight!)
    const sigMode = typeof window.getSignalDisplayMode === 'function' ? window.getSignalDisplayMode() : 'svg';
    const orgCount = Array.isArray(systemOrganics) ? systemOrganics.length : 0;
    const noFootBlock = expIsDisembarkBlocked(b);
    const nightSideOnly = expIsNightSideRequired(b);
    const renderSig = `BODY|${resolvedSys}|${expBodyKey(b)}|${b.isEdsmFallback ? 'E' : 'L'}|${populated ? 1 : 0}|${scanSuppressed ? 1 : 0}|${noFootBlock ? 1 : 0}|${nightSideOnly ? 1 : 0}|${sigMode}|${orgCount}|${b.mappedByCmdr ? 1 : 0}|${b.footfalledByCmdr ? 1 : 0}|${b.estValue || 0}|${b.estBioValue || 0}|${b.estBioUnreachable || 0}|${b.bioSignals || 0}|${b.bioProgress?.done || 0}|${b.bioProgress?.active || 0}|${b.scanAdvice?.needsMap ? 1 : 0}|${b.scanAdvice?.needsBio ? 1 : 0}|${b.geoSignals || 0}|${b.miningSignals || 0}|${(b.genuses || []).length}|${(b.ringHotspots || []).length}|${(b.materials || []).length}|${(b.notable || []).length}`;
    if (!forceRender && window._expBodyInfoRenderSig[contentId] === renderSig && document.getElementById(`${contentId}_body3dPreview`)) {
        return;
    }
    const prevBodyKey = box.dataset.lastBodyKey || '';
    const sameBodyUpdate = prevBodyKey === `${resolvedSys}|${expBodyKey(b)}`;
    const prevScrollTop = sameBodyUpdate ? box.scrollTop : 0;
    window._expBodyInfoRenderSig[contentId] = renderSig;
    box.dataset.lastBodyKey = `${resolvedSys}|${expBodyKey(b)}`;
    const unreg = expIsBodyUnregistered(b, populated);
    const canFF = expCanBodyHaveFirstFootfall(b, populated);
    const ffEligible = expIsBodyFirstFootfallEligible(b, populated);
    const formattedLabel = expFormatBodyLabel(b, resolvedSys);

    if (badge) {
        badge.className = `ed-badge ${isStar ? 'warn' : (b.landable ? 'ok' : 'info')}`;
        badge.innerText = (formattedLabel || b.shortName || b.name).toUpperCase();
    }

    const row = (label, val, valColor = '#fff') => `
        <div class="body-info-row">
            <span class="body-info-label">${label}</span>
            <span class="body-info-val" style="color:${valColor};">${val}</span>
        </div>
    `;

    const statsRows = [];
    if (isStar) {
        const cat = expGetStarCategory(b.starType, b.starCategory);
        const fuelTxt = cat === 'scoop' ? 'Scoopable (KGBFOAM)' : (cat === 'boost' ? 'FSD Supercharge Boost' : 'Non-Scoopable');
        const fuelCol = cat === 'scoop' ? 'var(--ed-green)' : (cat === 'boost' ? 'var(--ed-highlight)' : 'var(--ed-red)');
        statsRows.push(row('Star Class', `${expEsc(b.starType || '---')}${b.subclass !== null && b.subclass !== undefined ? b.subclass : ''}`));
        statsRows.push(row('Fuel / Jump', fuelTxt, fuelCol));
        statsRows.push(row('Solar Masses', b.stellarMass ? `${Number(b.stellarMass).toFixed(3)} SM` : '---'));
        statsRows.push(row('Radius', b.radiusKm ? `${Number(b.radiusKm).toLocaleString()} km` : '---'));
        statsRows.push(row('Surface Temp', b.tempK ? `${Number(b.tempK).toLocaleString()} K` : '---'));
        statsRows.push(row('Luminosity', b.luminosity ? expEsc(b.luminosity) : '---'));
        statsRows.push(row('Abs. Magnitude', b.absoluteMagnitude !== null && b.absoluteMagnitude !== undefined ? b.absoluteMagnitude : '---'));
        statsRows.push(row('Age', b.ageMY !== null && b.ageMY !== undefined ? `${Number(b.ageMY).toLocaleString()} MY` : '---'));
        statsRows.push(row('Arrival Distance', `${Number(b.distanceLS || 0).toLocaleString()} ls`));
        statsRows.push(row('Orbital Period', b.orbitalPeriodDays !== null && b.orbitalPeriodDays !== undefined ? `${b.orbitalPeriodDays} d` : '---'));
    } else {
        statsRows.push(row('Earth Masses', b.massEM ? `${Number(b.massEM).toFixed(4)} EM` : '---'));
        statsRows.push(row('Atmosphere Type', expEsc(b.atmosphere || 'None')));
        statsRows.push(row('Radius', b.radiusKm ? `${Number(b.radiusKm).toLocaleString()} km` : '---'));
        statsRows.push(row('Surface Pressure', b.pressureAtm ? `${b.pressureAtm} atm` : '0 atm'));
        statsRows.push(row('Surface Gravity', b.gravityG ? `${b.gravityG.toFixed(2)} G` : '---', b.gravityG >= 2.7 ? 'var(--ed-red)' : (b.gravityG >= 2 ? 'var(--ed-warning)' : '#fff')));
        statsRows.push(row('Surface Temp', b.tempK ? `${Number(b.tempK).toLocaleString()} K` : '---', b.tempK > 800 ? 'var(--ed-red)' : '#fff'));
        statsRows.push(row('Rotational Period', b.rotationPeriodDays !== null && b.rotationPeriodDays !== undefined ? `${b.rotationPeriodDays} d` : '---'));
        statsRows.push(row('Orbital Period', b.orbitalPeriodDays !== null && b.orbitalPeriodDays !== undefined ? `${b.orbitalPeriodDays} d` : '---'));
        statsRows.push(row('Tidally Locked', b.tidalLock ? 'Yes' : 'No'));
        statsRows.push(row('Axial Tilt', expFormatAxialTiltDeg(b.axialTilt)));
        statsRows.push(row('Terraformable', (b.terraformState && b.terraformState !== 'None') ? expEsc(b.terraformState) : 'No', (b.terraformState && b.terraformState !== 'None') ? 'var(--ed-green)' : '#8fa3bc'));
        statsRows.push(row('Landable', b.landable ? 'Yes' : 'No', b.landable ? 'var(--ed-green)' : '#8fa3bc'));
        statsRows.push(row('Volcanism', expEsc(b.volcanism || 'None')));
        statsRows.push(row('Semi-Major Axis', b.semiMajorAxisAU !== null && b.semiMajorAxisAU !== undefined ? `${b.semiMajorAxisAU} AU` : '---'));
        if (b.composition && typeof b.composition === 'object') {
            const cParts = [];
            if (b.composition.metal > 0) cParts.push(`Metal ${Math.round(b.composition.metal * 100)}%`);
            if (b.composition.rock > 0) cParts.push(`Rock ${Math.round(b.composition.rock * 100)}%`);
            if (b.composition.ice > 0) cParts.push(`Ice ${Math.round(b.composition.ice * 100)}%`);
            if (cParts.length > 0) statsRows.push(row('Composition', cParts.join(' · '), '#c8d8eb'));
        }
    }

    let regStatus = 'Registered';
    let regColor = '#9bb0c9';
    if (populated) {
        regStatus = 'Registered (Populated)';
        regColor = '#9bb0c9';
    } else if (unreg) {
        regStatus = 'UNREGISTERED (1st Discovery)';
        regColor = 'var(--ed-orange)';
    }
    statsRows.push(row('UC Registry', regStatus, regColor));

    if (!isStar) {
        let ffLabel = 'Claimed by Another';
        let ffColor = '#9bb0c9';
        if (populated) {
            ffLabel = 'Unavailable (Populated)';
            ffColor = '#7789a0';
        } else if (!b.landable) {
            ffLabel = 'Unavailable (Non-Landable)';
            ffColor = '#7789a0';
        } else if (noFootBlock) {
            ffLabel = 'Unavailable (≥ 2.70G — No Foot)';
            ffColor = 'var(--ed-red)';
        } else if (b.footfalledByCmdr) {
            ffLabel = `${expSigIcon('flag')} Claimed by You`;
            ffColor = 'var(--ed-green)';
        } else if (ffEligible && nightSideOnly) {
            ffLabel = `${expSigIcon('boot')} ◐ Night Side Only (> 800K)`;
            ffColor = 'var(--ed-warning)';
        } else if (ffEligible) {
            ffLabel = `${expSigIcon('boot')} Open (Eligible)`;
            ffColor = unreg ? 'var(--ed-orange)' : 'var(--ed-green)';
        }
        statsRows.push(row('First Footfall', ffLabel, ffColor));
        if (noFootBlock) {
            statsRows.push(row('On-Foot / Exobio', 'BLOCKED (≥ 2.70G — SRV Codex Only)', 'var(--ed-red)'));
        } else if (nightSideOnly) {
            statsRows.push(row('On-Foot / Exobio', '◐ Night Side Only (< 800K Local)', 'var(--ed-warning)'));
        }
    }

    const mapLabel = b.isEdsmFallback
        ? 'Galactic Chart (EDSM)'
        : (b.mappedByCmdr
            ? `✓ DSS Mapped${b.efficiencyBonus ? ' (Eff +25%)' : ''}`
            : (populated || b.wasMapped ? 'FSS Only (Already Mapped)' : 'FSS Only (1st Map Open)'));
    statsRows.push(row('Mapping Status', mapLabel, b.isEdsmFallback ? 'var(--ed-highlight)' : (b.mappedByCmdr ? 'var(--ed-green)' : '#d2dce8')));

    let extraHtml = '';
    if (b.isEdsmFallback) {
        extraHtml += `
            <div style="margin-top:8px; padding:6px 9px; background:rgba(0,209,255,0.08); border:1px solid rgba(0,209,255,0.35); font-family:monospace; font-size:11px; color:#b8d4ee;">
                <b style="color:var(--ed-highlight);">EDSM GALACTIC CHART FALLBACK</b> — Pre-charted system body (not counted in Unsold Carto). Scan the Nav Beacon or body in-game for live local journal telemetry.
            </div>
        `;
    }

    const cb = b.cartoBreakdown || null;
    const hasBio5x = b.bioFirstBonus !== undefined
        ? !!b.bioFirstBonus
        : (canFF && (!b.wasDiscovered || !b.wasFootfalled || !!b.footfalledByCmdr));
    if (cb || Number(b.estBioValue || 0) > 0) {
        const cartoLines = cb ? `
            <div style="display:flex; justify-content:space-between;">
                <span style="color:#9bb0c9;">Carto Base (FSS):</span>
                <span style="color:#d2dce8;">${expFmtCRFull(cb.baseFss)}</span>
            </div>
            <div style="display:flex; justify-content:space-between;">
                <span style="color:#9bb0c9;">Current Carto (${b.mappedByCmdr ? 'DSS' : 'FSS'}${cb.hasFirstDisc ? ' + 2.6× FD' : ''}):</span>
                <span style="color:var(--ed-orange); font-weight:bold;">${expFmtCRFull(cb.currentEst)}</span>
            </div>
            ${!isStar && !b.mappedByCmdr ? `
            <div style="display:flex; justify-content:space-between;">
                <span style="color:#9bb0c9;">Estimated if DSS Mapped${cb.hasFirstMap ? ' (1st Map)' : ''}:</span>
                <span style="color:var(--ed-highlight); font-weight:bold;">${expFmtCRFull(cb.dssProjected)}</span>
            </div>
            ` : ''}
        ` : '';

        const bioBonusNote = hasBio5x
            ? (b.footfalledByCmdr ? '5× Your First Footfall' : '5× First Logged')
            : (canFF ? '1× Already Footfalled' : '1× Base (No FF Eligible)');

        const bioLines = noFootBlock && Number(b.bioSignals || 0) > 0 ? `
            <div style="display:flex; justify-content:space-between; margin-top:4px; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.07);">
                <span style="color:var(--ed-red); font-weight:bold;">Exobiology (Blocked ≥ 2.70G):</span>
                <span style="color:#ffb3b3;">SRV Codex Only (No Genetic Sampling)</span>
            </div>
        ` : (Number(b.estBioValue || 0) > 0 ? `
            <div style="display:flex; justify-content:space-between; margin-top:4px; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.07);">
                <span style="color:#9bb0c9;">Exobiology Base (${b.estBioExact ? 'DSS' : 'Est.'}):</span>
                <span style="color:#d2dce8;">${expFmtCRFull(b.estBioBase || 0)}</span>
            </div>
            <div style="display:flex; justify-content:space-between;">
                <span style="color:#9bb0c9;">Exobiology Payout (${bioBonusNote}):</span>
                <span style="color:var(--ed-green); font-weight:bold;">${expFmtCRFull(b.estBioValue || 0)}</span>
            </div>
        ` : '');

        extraHtml += `
            <div style="margin-top:8px; padding:7px 9px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); font-family:monospace; font-size:11.5px; line-height:1.45;">
                <div style="color:var(--ed-highlight); font-weight:bold; margin-bottom:4px; letter-spacing:1px;">PAYOUT BREAKDOWN (BASE VS. BONUS)</div>
                ${cartoLines}
                ${bioLines}
            </div>
        `;
    }

    const surfSigBadges = [];
    if (Number(b.bioSignals || 0) > 0) surfSigBadges.push(`<span class="exp-sig-pill" style="color:var(--ed-green);">${expSigIcon('bio')}<span>BIOLOGICAL: ${b.bioSignals}</span></span>`);
    if (Number(b.geoSignals || 0) > 0) surfSigBadges.push(`<span class="exp-sig-pill" style="color:var(--ed-orange);">${expSigIcon('geo')}<span>GEOLOGICAL: ${b.geoSignals}</span></span>`);
    if (Number(b.miningSignals || 0) > 0) surfSigBadges.push(`<span class="exp-sig-pill" style="color:var(--ed-highlight);">${expSigIcon('mining')}<span>MINING: ${b.miningSignals}</span></span>`);
    if (Number(b.humanSignals || 0) > 0) surfSigBadges.push(`<span class="exp-sig-pill" style="color:#ddd;">HUMAN: ${b.humanSignals}</span>`);
    if (Number(b.guardianSignals || 0) > 0) surfSigBadges.push(`<span class="exp-sig-pill" style="color:var(--ed-green);">${expSigIcon('guardian')}<span>GUARDIAN: ${b.guardianSignals}</span></span>`);
    if (Number(b.thargoidSignals || 0) > 0) surfSigBadges.push(`<span class="exp-sig-pill" style="color:var(--ed-red);">${expSigIcon('thargoid')}<span>THARGOID: ${b.thargoidSignals}</span></span>`);
    if (Array.isArray(b.otherSignals)) {
        b.otherSignals.forEach(os => {
            surfSigBadges.push(`<span class="exp-sig-pill" style="color:#ddd;">${expEsc(os.name)}: ${os.count}</span>`);
        });
    }
    if (surfSigBadges.length > 0) {
        extraHtml += `
            <div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border); font-family:monospace; font-size:11.5px;">
                <div style="color:var(--ed-highlight); font-weight:bold; margin-bottom:5px;">SURFACE SIGNALS</div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">${surfSigBadges.join('')}</div>
            </div>
        `;
    }

    if (!scanSuppressed && b.scanAdvice && (b.scanAdvice.needsMap || b.scanAdvice.needsBio)) {
        extraHtml += `
            <div style="margin-top:8px; padding:7px 9px; background:color-mix(in srgb, var(--ed-orange) 9%, transparent); border:1px solid var(--ed-orange); font-family:monospace; font-size:11.5px;">
                <span style="color:var(--ed-orange); font-weight:bold;">${expSigIcon('star')} RECOMMENDED SCAN:</span>
                <span style="color:#fff;">${expEsc((b.scanAdvice.reasons || []).join(' · '))}</span>
            </div>
        `;
    }

    if (!isHoloTarget) {
        const allNotables = (window.EDCodexLore && typeof window.EDCodexLore.getBodyAllNotables === 'function')
            ? window.EDCodexLore.getBodyAllNotables(b)
            : (Array.isArray(b.notable) ? b.notable : []);

        if (allNotables.length > 0) {
            extraHtml += `
                <div style="margin-top:8px; padding:7px 9px; background:rgba(255,204,0,0.08); border:1px solid var(--ed-warning); font-family:monospace; font-size:11.5px;">
                    <div style="color:var(--ed-warning); font-weight:bold; margin-bottom:4px;">${expSigIcon('star')} NOTABLE ORBITAL / PLANETARY PHENOMENA</div>
                    ${allNotables.map(n => `<div style="color:#fff;">• ${expEsc(n.label)}</div>`).join('')}
                </div>
            `;
        }

        if (window.EDCodexLore && typeof window.EDCodexLore.getBodyLore === 'function') {
            const lore = window.EDCodexLore.getBodyLore(b);
            if (lore && lore.summary) {
                extraHtml += `
                    <div style="margin-top:8px; padding:7px 9px; background:rgba(0,209,255,0.05); border:1px solid var(--ed-border); border-left:3px solid var(--ed-highlight);">
                        <div style="display:flex; justify-content:space-between; gap:6px; font-family:monospace; font-size:10.5px; margin-bottom:3px;">
                            <span style="color:var(--ed-highlight); font-weight:bold; letter-spacing:1px;">${expEsc(lore.category || 'CODEX ARCHIVE')}</span>
                            <span style="color:var(--ed-orange); font-weight:bold;">${expEsc(lore.title || '')}</span>
                        </div>
                        <div style="font-size:12px; color:#d2dce8; line-height:1.42;">${expEsc(lore.summary)}</div>
                    </div>
                `;
            }
        }
    }

    if (Array.isArray(systemOrganics) && systemOrganics.length > 0) {
        const bodyOrgs = systemOrganics.filter(o => o.bodyId === b.bodyId);
        const listToShow = bodyOrgs.length > 0 ? bodyOrgs : systemOrganics;
        const label = bodyOrgs.length > 0 ? `LOGGED EXOBIOLOGY ON THIS BODY (${bodyOrgs.length})` : `SYSTEM LOGGED EXOBIOLOGY (${systemOrganics.length})`;
        extraHtml += `
            <div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border); font-family:monospace; font-size:11.5px;">
                <div style="color:var(--ed-green); font-weight:bold; margin-bottom:4px;">${label}</div>
                ${listToShow.map(o => `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.04);">
                        <span style="color:#e2f5e8; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${expEsc(o.species)} <span style="color:#8fa3bc;">(${expEsc(o.bodyName || '')})</span></span>
                        <span style="display:inline-flex; align-items:center; gap:6px; flex-shrink:0;">
                            <button type="button" data-covas-btn="1" class="btn btn-outline btn-small" style="padding:1px 5px; font-size:9px; line-height:1.15; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:2px;" onclick="event.stopPropagation(); if(typeof speakExobioLore==='function') speakExobioLore(decodeURIComponent('${expEncAttr(o.species || '')}'), decodeURIComponent('${expEncAttr(o.genus || '')}'));" title="COVAS Bio-Lore: ${expEsc(o.species)}">${expIcon('audio', '', 'margin-right:0;')}<span>LORE</span></button>
                            <span style="color:var(--ed-green); font-weight:bold;">${expFmtCR(o.effectiveValue || o.baseValue)} CR</span>
                        </span>
                    </div>
                `).join('')}
            </div>
        `;
    }

    if (Array.isArray(b.atmosphereComposition) && b.atmosphereComposition.length > 0) {
        extraHtml += `
            <div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border); font-family:monospace; font-size:11.5px;">
                <span style="color:var(--ed-highlight); font-weight:bold;">ATMO COMPOSITION:</span>
                <span style="color:#d2dce8;">${b.atmosphereComposition.map(a => `${expEsc(a.name)} ${a.percent}%`).join(' · ')}</span>
            </div>
        `;
    }

    if (Array.isArray(b.genuses) && b.genuses.length > 0) {
        extraHtml += `
            <div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border); font-family:monospace; font-size:12px;">
                <div style="color:var(--ed-green); font-weight:bold; font-size:11px; margin-bottom:3px;">CONFIRMED GENUSES (${b.genuses.length})</div>
                <div style="color:#e2f5e8;">${b.genuses.map(expEsc).join(', ')}</div>
            </div>
        `;
    }

    if ((Array.isArray(b.rings) && b.rings.length > 0) || (Array.isArray(b.ringHotspots) && b.ringHotspots.length > 0)) {
        const ringCards = (b.rings || []).map(r => {
            const rLabel = (r.name || 'Ring').replace(b.name || '', '').trim() || 'Ring';
            const rCol = expGetRingClassColor(r.ringClass);
            const rInKm = r.innerRad ? Math.round(Number(r.innerRad) / 1000).toLocaleString() : '—';
            const rOutKm = r.outerRad ? Math.round(Number(r.outerRad) / 1000).toLocaleString() : '—';
            const rMass = expFormatRingMassMT(r.massMT);
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:3px 6px; background:rgba(0,0,0,0.36); border-left:2px solid ${rCol}; margin-bottom:3px; flex-wrap:wrap;">
                    <span style="color:#fff; font-weight:bold;">${expEsc(rLabel)} <span style="color:${rCol}; font-weight:normal;">[${expEsc(r.ringClass || 'Rocky')}]</span></span>
                    <span style="color:#9eb5cf; font-size:10.5px;">${rInKm} → ${rOutKm} km${rMass !== '—' ? ` · ${rMass}` : ''}</span>
                </div>
            `;
        }).join('');
        const hsList = (b.ringHotspots || []).map(h => `<span class="exp-sig-pill" style="color:var(--ed-warning);">${expEsc(h.ring ? `${h.ring}: ` : '')}${expEsc(h.name)} ×${h.count}</span>`).join(' ');
        extraHtml += `
            <div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border); font-family:monospace; font-size:11.5px;">
                <div style="color:var(--ed-highlight); font-weight:bold; margin-bottom:4px;">PLANETARY RINGS (${(b.rings || []).length}) ${b.reserveLevel ? `<span style="color:var(--ed-warning);">[${expEsc(b.reserveLevel.replace(/Resources$/i, ''))} Reserves]</span>` : ''}</div>
                ${ringCards || '<div style="color:#d2dce8;">Ringed body</div>'}
                ${hsList ? `<div style="margin-top:5px; display:flex; gap:5px; flex-wrap:wrap;">${hsList}</div>` : ''}
            </div>
        `;
    }

    if (Array.isArray(b.belts) && b.belts.length > 0) {
        const beltRows = b.belts.map((bl, bi) => {
            const bCol = expGetRingClassColor(bl.ringClass);
            const bShort = (bl.name || `Belt ${bi + 1}`).replace(resolvedSys ? new RegExp('^' + resolvedSys.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*', 'i') : '', '').trim() || `Belt ${bi + 1}`;
            const bMass = expFormatRingMassMT(bl.massMT);
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:3px 6px; background:rgba(0,0,0,0.36); border-left:2px solid ${bCol}; margin-bottom:3px; flex-wrap:wrap;">
                    <span style="color:#fff; font-weight:bold;">${expEsc(bShort)} <span style="color:${bCol}; font-weight:normal;">[${expEsc(bl.ringClass || 'Rocky')}]</span></span>
                    <span style="color:#9eb5cf; font-size:10.5px;">${expFormatBeltDistM(bl.innerRad)} → ${expFormatBeltDistM(bl.outerRad)}${bMass !== '—' ? ` · ${bMass}` : ''}</span>
                </div>
            `;
        }).join('');
        extraHtml += `
            <div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border); font-family:monospace; font-size:11.5px;">
                <div style="color:var(--ed-highlight); font-weight:bold; margin-bottom:4px;">ASTEROID BELTS (${b.belts.length}) ${b.reserveLevel ? `<span style="color:var(--ed-warning);">[${expEsc(b.reserveLevel.replace(/Resources$/i, ''))} Reserves]</span>` : ''}</div>
                ${beltRows}
            </div>
        `;
    }

    if (Array.isArray(b.materials) && b.materials.length > 0) {
        extraHtml += `
            <div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--ed-border); font-family:monospace; font-size:11.5px;">
                <div style="color:var(--ed-orange); font-weight:bold; margin-bottom:5px;">SURFACE RAW MATERIALS</div>
                <div style="display:flex; flex-wrap:wrap; gap:5px;">
                    ${b.materials.map(m => `
                        <span style="padding:2px 6px; border:1px solid ${m.highGrade ? 'var(--ed-orange)' : '#2d3c52'}; color:${m.highGrade ? 'var(--ed-orange)' : '#b7c4d4'}; background:rgba(0,0,0,0.45);">
                            ${expEsc(m.name)} ${m.percent}%
                        </span>
                    `).join('')}
                </div>
            </div>
        `;
    }

    const headerTitleDisp = (!isStar && !expIsProceduralBodyName(expStripSysPrefix(b.shortName || b.name, resolvedSys)))
        ? (formattedLabel || b.name)
        : (expIsProceduralBodyName(expStripSysPrefix(b.shortName || b.name, resolvedSys)) && resolvedSys
            ? `${resolvedSys} ${expNormalizeProcBodyName(expStripSysPrefix(b.shortName || b.name, resolvedSys))}`
            : b.name);

    const previewCanvasId = `${contentId}_body3dPreview`;
    const hostStarInfo = expResolveHostStarTypes(b, bodies);
    const previewPills = [];
    if (isStar) {
        previewPills.push(`<span class="exp-sig-pill" style="color:var(--ed-orange);">CLASS ${expEsc(b.starType || '?')}${b.subclass !== null && b.subclass !== undefined ? b.subclass : ''}</span>`);
        if (b.luminosity) previewPills.push(`<span class="exp-sig-pill" style="color:#b8c9dc;">LUM ${expEsc(b.luminosity)}</span>`);
        if (Array.isArray(b.belts) && b.belts.length > 0) previewPills.push(`<span class="exp-sig-pill" style="color:var(--ed-highlight);">${b.belts.length} BELT${b.belts.length > 1 ? 'S' : ''}</span>`);
    } else {
        if (window.EDPlanetRenderer) {
            const atmoVis = typeof window.EDPlanetRenderer.getAtmosphereVisual === 'function'
                ? window.EDPlanetRenderer.getAtmosphereVisual(b)
                : null;
            if (atmoVis && atmoVis.rareVariant) {
                previewPills.push(`<span class="exp-sig-pill" title="${expEsc(atmoVis.rareVariant.detail || '')}" style="color:${atmoVis.rareVariant.color}; border-color:${atmoVis.rareVariant.color};">★ ${expEsc(atmoVis.rareVariant.label)}</span>`);
            }

        }
        if (b.landable) previewPills.push('<span class="exp-sig-pill" style="color:var(--ed-green);">LANDABLE</span>');
        if (noFootBlock) previewPills.push('<span class="exp-sig-pill" style="color:var(--ed-red); border-color:var(--ed-red);">NO FOOT (≥2.7G)</span>');
        else if (nightSideOnly) previewPills.push('<span class="exp-sig-pill" style="color:var(--ed-warning); border-color:var(--ed-warning);" title="Extreme heat (> 800K) — Disembark on night/shadow side only">◐ NIGHT SIDE (>800K)</span>');
        if (b.tidalLock) {
            previewPills.push('<span class="exp-sig-pill" style="color:var(--ed-warning);">TIDALLY LOCKED</span>');
        } else if (b.rotationPeriodDays !== null && b.rotationPeriodDays !== undefined) {
            const rVal = Number(b.rotationPeriodDays);
            const rAbs = Math.abs(rVal);
            const rDisp = rAbs < 1 ? `${(rAbs * 24).toFixed(1)}h` : `${rAbs.toFixed(2)}d`;
            previewPills.push(`<span class="exp-sig-pill" style="color:${rVal < 0 ? '#ff8b6b' : 'var(--ed-highlight)'};">SPIN ${rDisp}${rVal < 0 ? ' RETRO' : ''}</span>`);
        }
        if (b.axialTilt !== null && b.axialTilt !== undefined) {
            previewPills.push(`<span class="exp-sig-pill" style="color:#9eb5cf;">TILT ${expFormatAxialTiltDeg(b.axialTilt)}</span>`);
        }
        if (Array.isArray(b.rings) && b.rings.length > 0) {
            previewPills.push(`<span class="exp-sig-pill" style="color:#ffd166;">${b.rings.length} RING${b.rings.length > 1 ? 'S' : ''}</span>`);
        }
    }

    const previewSectionHtml = `
        <div style="display:flex; gap:10px; align-items:center; margin-bottom:9px; padding:6px 8px; background:rgba(4,8,16,0.72); border:1px solid rgba(140,172,208,0.18);">
            <canvas id="${previewCanvasId}" width="124" height="106" title="${isStar ? '3D Stellar Preview' : 'Drag horizontally/vertically to orbit starlight phase'}" style="width:124px; height:106px; flex-shrink:0; border:1px solid rgba(0,209,255,0.22); background:#04070e;"></canvas>
            <div style="flex:1; min-width:0; font-family:monospace;">
                <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:5px;">${previewPills.join('')}</div>
                <div style="font-size:10.5px; color:#9eb5cf; line-height:1.45;">
                    ${isStar
                        ? `Temp: <span style="color:#fff;">${b.tempK ? Number(b.tempK).toLocaleString() + ' K' : '---'}</span> · Radius: <span style="color:#fff;">${b.radiusKm ? Number(b.radiusKm).toLocaleString() + ' km' : '---'}</span>`
                        : `Atmo: <span style="color:#fff;">${expEsc(b.atmosphere || 'None')}</span>${b.tempK ? ` · <span style="color:#fff;">${Number(b.tempK).toLocaleString()} K</span>` : ''}`
                    }
                </div>
                ${!isStar ? `<div style="font-size:9.5px; color:#64778f; margin-top:4px;">Starlight: Class ${expEsc(hostStarInfo.primary)} · Drag sphere to relight</div>` : ''}
            </div>
        </div>
    `;

    box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; font-family:monospace; font-size:13.5px; border-bottom:1px solid var(--ed-border); padding-bottom:5px;">
            <span style="color:#fff; font-weight:bold;">${isStar ? expRenderStarSquare(b.starType, b.starCategory) : ''}${expEsc(headerTitleDisp)}</span>
            <span style="color:var(--ed-orange); font-size:12px; font-weight:bold;">${isStar ? `CLASS ${expEsc(b.starType || '?')} STAR` : expEsc(String(b.planetClass || 'PLANET').toUpperCase())}</span>
        </div>
        ${previewSectionHtml}
        <div class="body-info-grid">${statsRows.join('')}</div>
        ${extraHtml}
    `;

    box.scrollTop = prevScrollTop;

    if (window.EDPlanetRenderer && typeof window.EDPlanetRenderer.mountBodyPreview === 'function') {
        window.EDPlanetRenderer.mountBodyPreview(previewCanvasId, b, {
            hostStarType: hostStarInfo.primary,
            secondaryStarType: hostStarInfo.secondary,
            systemName: resolvedSys
        });
    }
}

// --- TAB 3: CURRENT SYSTEM SPACE SIGNALS & HGE ---
function renderExplorerSignalsList(signals) {
    const box = document.getElementById('expSignalsList');
    if (!box) return;

    const prevScroll = box.scrollTop;
    const filter = window.explorerSignalFilter || 'farming';
    const filtered = signals.filter(s => {
        if (filter === 'all') return true;
        if (filter === 'farming') return ['HGE', 'ENCODED', 'DEGRADED'].includes(s.category);
        if (filter === 'combat') return ['COMBAT', 'THARGOID'].includes(s.category) || !!s.isPowerplay;
        return true;
    });

    let nextHtml;
    if (filtered.length === 0) {
        const msg = signals.length === 0
            ? 'No active space signals detected. Scan the Nav Beacon or use FSS.'
            : `No space signals match filter "${filter.toUpperCase()}".`;
        nextHtml = `<div style="color:#7789a0; text-align:center; padding:18px; font-style:italic; font-size:13px;">${msg}</div>`;
    } else {
        nextHtml = filtered.map(s => {
        let pillColor = 'var(--ed-highlight)';
        if (s.category === 'HGE') pillColor = 'var(--ed-green)';
        else if (s.category === 'THARGOID' || s.category === 'COMBAT') pillColor = 'var(--ed-red)';
        else if (s.category === 'ENCODED') pillColor = 'var(--ed-warning)';
        else if (s.category === 'STRONGHOLD') pillColor = '#ff6e4a';
        else if (s.category === 'STATION') pillColor = 'var(--ed-orange)';
        else if (s.category === 'CARRIER') pillColor = '#c89eff';
        else if (s.category === 'MEGASHIP') pillColor = '#ffca57';
        else if (s.category === 'GUARDIAN') pillColor = '#00ffaa';
        else if (s.category === 'MISSION') pillColor = '#4da6ff';
        else if (s.category === 'LORE') pillColor = '#f4a261';
        else if (s.category === 'NSP') pillColor = '#ffd166';
        else if (s.category === 'INSTALLATION') pillColor = '#7de8ff';
        else if (s.category === 'BEACON') pillColor = '#5cb8ff';

        const timer = s.expiresAt ? expFormatCountdown(s.expiresAt) : '';
        const threat = (s.threatLevel !== null && s.threatLevel !== undefined) ? `THREAT ${s.threatLevel}` : '';
        const detailTxt = s.predictedDrop || s.signalIntel || '';
        const borderCol = s.isHGE ? 'var(--ed-green)' : (s.category === 'GUARDIAN' ? '#00ffaa' : (s.category === 'THARGOID' ? 'var(--ed-red)' : (s.category === 'MISSION' ? '#4da6ff' : 'var(--ed-border)')));

        return `
            <div style="background:rgba(0,0,0,0.45); border:1px solid ${borderCol}; padding:8px 10px; font-family:monospace; font-size:var(--ed-fs-table);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <span style="color:${s.isHGE ? 'var(--ed-green)' : '#eee'}; font-weight:bold;">
                        <span class="exp-sig-pill" style="color:${pillColor}; margin-right:6px;">${expEsc(s.category)}</span>
                        ${expEsc(s.name)}
                    </span>
                    <span style="color:var(--ed-warning); font-weight:bold; flex-shrink:0;">
                        ${timer ? `${expIcon('clock', '', 'margin-right:3px;')}${timer}` : ''}
                    </span>
                </div>
                ${(detailTxt || threat) ? `
                    <div style="margin-top:5px; display:flex; justify-content:space-between; gap:8px; font-size:11.5px; color:#b7c4d4;">
                        <span>${s.predictedDrop ? `Expected: <b style="color:#fff;">${expEsc(s.predictedDrop)}</b>` : (s.signalIntel ? expEsc(s.signalIntel) : '')}</span>
                        <span style="flex-shrink:0;">${threat ? `<b style="color:var(--ed-red);">${threat}</b>` : ''}</span>
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');
    }
    if (box.dataset.lastRenderHtml !== nextHtml) {
        box.innerHTML = nextHtml;
        box.dataset.lastRenderHtml = nextHtml;
        box.scrollTop = prevScroll;
    }
}
