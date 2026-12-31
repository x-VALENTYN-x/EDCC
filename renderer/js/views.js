// js/views.js
// Modular Views v28 (Ronde 2 Audit):
//  - BUG-033: Pre-layout widget-hidden sync (syncRootWidgetHiddenClasses) eliminates Auto-Arrange empty gaps
//  - BUG-034: Off-page Flight Mode layout sync, popout-safe storage keys & partial Copy Layout fallback placement
//  - BUG-035: Safe dataset-based COPY button on Dashboard System Map (apostrophe-safe for Barnard's Star etc.)
//  - BUG-036: Added #fuelLabel ID for SRV Fuel toggle in Telemetry panel
//  - BUG-038: True Superpower Reputation (-100..+100) with accurate 90% Allied & Hostile/Unfriendly thresholds
//  - BUG-040: Non-Dashboard custom-layout fallback placement when revealing hidden panels
//  - BUG-041: Diff-based HTML updates with scroll preservation for Mini Explorer, HGE, SRV Ops & CMDR Profile

window.activeInventoryTab = window.activeInventoryTab || 'cargo';
if (window.activeInventoryTab === 'cabins') window.activeInventoryTab = 'cargo';
window.activeCommsTab = window.activeCommsTab || 'all'; // 'logs' | 'covas' | 'all'
window.miniExplorerTab = window.miniExplorerTab || 'all'; // 'toscan' | 'carto' | 'exobio'
window.invSearchQuery = window.invSearchQuery || '';
window.invSortMode = window.invSortMode || 'qty_desc';
window.currentActiveView = window.currentActiveView || 'dashboard';
window.currentActiveNavBtnId = window.currentActiveNavBtnId || 'navDash';

window.cmdrStatsTab = window.cmdrStatsTab || 'exploration'; // 'exploration' | 'combat' | 'trade' | 'bank'
window.cmdrEngFilter = window.cmdrEngFilter || 'unlocked'; // 'all' | 'unlocked' | 'invited' | 'known'
window.autoFleetData = window.autoFleetData || null;
window.fleetSearchQuery = window.fleetSearchQuery || '';
window.fleetSortMode = window.fleetSortMode || 'active';
window.fleetFilterPad = window.fleetFilterPad || 'all';       // 'all' | 'S' | 'M' | 'L'
window.fleetFilterEng = window.fleetFilterEng || 'all';       // 'all' | 'G5' | 'Partial' | 'None'
window.fleetFilterRole = window.fleetFilterRole || 'all';     // 'all' | 'unlinked' | <modeId>
window.fleetGroupBy = window.fleetGroupBy || 'none';          // 'none' | 'location' | 'role'

function dashSetHtmlPreserveScroll(el, html) {
    if (!el) return;
    if (el.dataset.lastRenderHtml === html) return;
    const prevTop = el.scrollTop;
    const prevLeft = el.scrollLeft;
    el.innerHTML = html;
    el.dataset.lastRenderHtml = html;
    el.scrollTop = prevTop;
    el.scrollLeft = prevLeft;
}

function hideDeprecatedNavItems() {
    const ddBtn = document.getElementById('navDrydock');
    if (ddBtn) ddBtn.style.display = 'none';
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hideDeprecatedNavItems);
} else {
    hideDeprecatedNavItems();
}

// --- OFFICIAL ELITE DANGEROUS RANK TABLES ---
const ED_RANK_TITLES = {
    Combat: ['Harmless', 'Mostly Harmless', 'Novice', 'Competent', 'Expert', 'Master', 'Dangerous', 'Deadly', 'Elite', 'Elite I', 'Elite II', 'Elite III', 'Elite IV', 'Elite V'],
    Trade: ['Penniless', 'Mostly Penniless', 'Peddler', 'Dealer', 'Merchant', 'Broker', 'Entrepreneur', 'Tycoon', 'Elite', 'Elite I', 'Elite II', 'Elite III', 'Elite IV', 'Elite V'],
    Explore: ['Aimless', 'Mostly Aimless', 'Scout', 'Surveyor', 'Trailblazer', 'Pathfinder', 'Ranger', 'Pioneer', 'Elite', 'Elite I', 'Elite II', 'Elite III', 'Elite IV', 'Elite V'],
    Exobiologist: ['Directionless', 'Mostly Directionless', 'Compiler', 'Collector', 'Cataloguer', 'Taxonomist', 'Ecologist', 'Geneticist', 'Elite', 'Elite I', 'Elite II', 'Elite III', 'Elite IV', 'Elite V'],
    Soldier: ['Defenceless', 'Mostly Defenceless', 'Rookie', 'Soldier', 'Gunslinger', 'Warrior', 'Gladiator', 'Deadeye', 'Elite', 'Elite I', 'Elite II', 'Elite III', 'Elite IV', 'Elite V'],
    CQC: ['Helpless', 'Mostly Helpless', 'Amateur', 'Semi Professional', 'Professional', 'Champion', 'Hero', 'Legend', 'Elite', 'Elite I', 'Elite II', 'Elite III', 'Elite IV', 'Elite V'],
    Empire: ['None', 'Outsider', 'Serf', 'Master', 'Squire', 'Knight', 'Lord', 'Baron', 'Viscount', 'Count', 'Earl', 'Marquis', 'Duke', 'Prince', 'King'],
    Federation: ['None', 'Recruit', 'Cadet', 'Midshipman', 'Petty Officer', 'Chief Petty Officer', 'Warrant Officer', 'Ensign', 'Lieutenant', 'Lt. Commander', 'Post Commander', 'Post Captain', 'Rear Admiral', 'Vice Admiral', 'Admiral']
};

function getRankTitle(track, level) {
    const arr = ED_RANK_TITLES[track] || [];
    const idx = Math.max(0, Math.min(arr.length - 1, Number(level || 0)));
    return arr[idx] || `Rank ${level}`;
}

function fmtPlayTime(seconds) {
    const s = Number(seconds || 0);
    if (s <= 0) return '---';
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${d}d ${h}h ${m}m`;
}

function applyPopoutWindowChrome(viewOverride = '', modeOverride = '') {
    if (!window.ED_POPOUT_MODE) return;
    if (document.body) document.body.classList.add('popout-mode');
    const v = viewOverride || window.currentActiveView || window.ED_INITIAL_VIEW || 'dashboard';
    const m = modeOverride || (v === 'explorer' ? (window.explorerMainMode || window.ED_INITIAL_MODE || 'live') : '');

    const titleMap = {
        dashboard: 'DASHBOARD',
        explorer: m === 'ledger' ? 'SYSTEM LEDGER' : (m === 'records' ? 'RECORDS' : (m === 'cosmic' ? 'COSMIC EVENTS' : 'EXPLORER')),
        fleet: 'FLEET',
        route: 'GALAXY PLOTTER',
        cmdr: 'CMDR PROFILE',
        utility: 'UTILITY'
    };
    const label = titleMap[v] || 'COMMAND CENTER';
    document.title = `ED - ${label} (Window)`;

    const titleEl = document.querySelector('.header-title');
    if (titleEl) {
        titleEl.innerText = label;
    }
}
window.applyPopoutWindowChrome = applyPopoutWindowChrome;

if (window.ED_POPOUT_MODE) {
    applyPopoutWindowChrome(window.ED_INITIAL_VIEW, window.ED_INITIAL_MODE);
    document.addEventListener('DOMContentLoaded', () => {
        const initView = window.ED_INITIAL_VIEW || 'dashboard';
        const initMode = window.ED_INITIAL_MODE || '';
        applyPopoutWindowChrome(initView, initMode);
        if (initView === 'explorer' && initMode) {
            window.explorerMainMode = initMode;
        }
        const navMap = {
            dashboard: 'navDash',
            explorer: 'navExplorer',
            fleet: 'navFleet',
            route: 'navRoute',
            cmdr: 'navCmdr',
            utility: 'navUtility'
        };
        setTimeout(() => {
            if (initView === 'explorer' && ['ledger', 'records', 'cosmic'].includes(initMode) && typeof setExplorerMainMode === 'function') {
                showView('explorer', document.getElementById('navExplorer'));
                setExplorerMainMode(initMode);
            } else if (initView === 'dashboard') {
                if (typeof connectToCockpit === 'function' && (!cockpitDirHandle || document.getElementById('cockpitConnectCard'))) {
                    connectToCockpit(true);
                } else {
                    showView('dashboard', document.getElementById('navDash'));
                }
            } else {
                showView(initView, document.getElementById(navMap[initView] || 'navDash'));
            }
            applyPopoutWindowChrome(initView, initMode);
        }, 40);
    });
}

// =========================================================================
// MODULAR WINDOWS MANAGER (DASHBOARD + CONTEXTUAL FOR EVERY OTHER PAGE)
// =========================================================================
const DASHBOARD_WIDGET_GROUPS = [
    { key: 'flight', title: 'FLIGHT & SHIP SYSTEMS' },
    { key: 'navigation', title: 'NAVIGATION & EXPLORATION' },
    { key: 'combat', title: 'COMBAT, SIGNALS & LAW' },
    { key: 'industry', title: 'CARGO, MINING, TRADE & PASSENGERS' },
    { key: 'comms', title: 'COMMS & LOGS' }
];

const DASHBOARD_WIDGETS = [
    // Flight & Ship Systems
    { id: 'panelStatus', title: 'Ship & Telemetry', group: 'flight', archetype: 'compact', defaultOn: true, desc: 'Unified active vessel, main/SRV fuel with scoop ETA, SYS/ENG/WEP pips & flight switches.' },
    { id: 'panelVariometer', title: 'Surface Ops & Vario', group: 'flight', archetype: 'compact', defaultOn: false, desc: 'Vertical cockpit VSI variometer on approach, auto-switching to Bio-Radar compass, SRV/Suit telemetry & Lat/Lon bearing guide on surface.' },

    // Navigation & Exploration
    { id: 'panelNav', title: 'Navigation', group: 'navigation', archetype: 'tall', defaultOn: true, desc: 'System intel, Powerplay 2.0, active route & vertical Fuel Strip with smart scoop advice.' },
    { id: 'panelOrrery', title: 'System Map', group: 'navigation', archetype: 'wide', defaultOn: false, desc: 'Interactive 2D System Map & 1:1 3D Keplerian Orrery (2-way linked with Cartography).' },
    { id: 'panelMiniExplorer', title: 'Cartography', group: 'navigation', archetype: 'wide', defaultOn: false, desc: 'Compact clickable full-system body table with 4-way HUD icons, filters & System Map link.' },
    { id: 'panelExobio', title: 'Exobiology', group: 'navigation', archetype: 'wide', defaultOn: false, desc: 'Clean system Exobiology checklist with smart auto-expanding 3-pip accordions & live sample distance (Bio-Radar is hosted in Surface Ops).' },

    // Combat, Signals & Law
    { id: 'panelTarget', title: 'Target & SLF', group: 'combat', archetype: 'tall', defaultOn: true, desc: 'Locked target shields, hull, subsystem & SLF Fighter status.' },
    { id: 'panelMissions', title: 'Missions & Massacre', group: 'combat', archetype: 'wide', defaultOn: false, desc: 'Active Mission Log with destination copy, live countdown timers, CR payouts & parallel Massacre Stack tracker per faction.' },
    { id: 'panelLaw', title: 'Jurisdiction Status', group: 'combat', archetype: 'compact', defaultOn: false, desc: 'Elite 4.5.0.0 Crime Tiers (Local Authority, Power, Pilots\' Fed), Ship Notoriety pips, illegal cargo/pax, Mercenary Coins & session bounties.' },
    { id: 'panelMiniHge', title: 'Space Signals & FSS', group: 'combat', archetype: 'wide', defaultOn: false, desc: 'Pure live FSS space signals monitor: HGE, Encoded, Degraded, Mission Targets, AX/Thargoid NHSS, Combat Zones, Guardian Beacons & NSPs (no starports/stations).' },

    // Cargo, Mining, Trade & Passengers
    { id: 'panelCargo', title: 'Inventory', group: 'industry', archetype: 'tall', defaultOn: true, desc: 'Cargo, Engineering Materials (max caps), Encoded Data & Odyssey locker.' },
    { id: 'panelMining', title: 'Mining Ops', group: 'industry', archetype: 'wide', defaultOn: false, desc: 'Live Prospector scanner (mineral %, Core motherlodes), Refinery bins, Limpet counter with low warning, T/hr, Cargo Est. & system Ring Hotspots.' },
    { id: 'panelHauling', title: 'Trade Ledger', group: 'industry', archetype: 'wide', defaultOn: false, desc: 'Revenue, CR spent, net profit, ROI %, cargo hold fill gauge, onboard cargo margins, recent market & build transactions & active Delivery contracts.' },
    { id: 'panelTradeRoute', title: 'Trade Route', group: 'industry', archetype: 'wide', defaultOn: false, desc: 'FROM/TO & Loop (A <-> B) trade planner with 1-click Copy, Most-Profitable commodity selector, Return-Cargo top-3 matcher, Construction Depot market highlights & better-margin alerts.' },
    { id: 'panelPassengers', title: 'Passenger Manifest', group: 'industry', archetype: 'wide', defaultOn: false, desc: 'Fitted cabin seats, onboard passenger groups, VIP / Wanted / Secretive scan alerts, destinations & payouts.' },

    // Comms & Logs
    { id: 'panelComms', title: 'Comms & COVAS Log', group: 'comms', archetype: 'wide', defaultOn: true, desc: 'Live journal event feed & spoken COVAS transcripts (ALL / LOGS / COVAS).' }
];
window.DASHBOARD_WIDGETS = DASHBOARD_WIDGETS;

const DASHBOARD_WIDGET_PRESETS = {
    default: ['panelStatus', 'panelComms', 'panelNav', 'panelTarget', 'panelCargo'],
    explorer: ['panelStatus', 'panelNav', 'panelMiniExplorer', 'panelExobio', 'panelOrrery', 'panelVariometer'],
    combat: ['panelStatus', 'panelTarget', 'panelLaw', 'panelMiniHge', 'panelComms', 'panelNav'],
    hauling: ['panelStatus', 'panelNav', 'panelHauling', 'panelTradeRoute', 'panelCargo', 'panelComms'],
    passengers: ['panelStatus', 'panelNav', 'panelPassengers', 'panelLaw', 'panelComms'],
    mining: ['panelStatus', 'panelNav', 'panelMining', 'panelCargo', 'panelComms'],
    missions: ['panelStatus', 'panelNav', 'panelMissions', 'panelTarget', 'panelLaw', 'panelComms'],
    farming: ['panelStatus', 'panelNav', 'panelCargo', 'panelMiniHge', 'panelComms'],
    all: DASHBOARD_WIDGETS.map(w => w.id)
};

// =========================================================================
// DASHBOARD HUD FLIGHT MODES (CUSTOMIZABLE & SAVEABLE PER ROLE / SHIP)
// =========================================================================
const DEFAULT_HUD_FLIGHT_MODES = [
    {
        id: 'default',
        label: 'GENERAL',
        builtIn: true,
        widgets: ['panelStatus', 'panelComms', 'panelNav', 'panelTarget', 'panelCargo'],
        subTabs: { invTab: 'cargo', commsTab: 'all', miniExpTab: 'all' }
    },
    {
        id: 'exploration',
        label: 'EXPLORATION',
        builtIn: true,
        widgets: ['panelStatus', 'panelNav', 'panelMiniExplorer', 'panelExobio', 'panelOrrery', 'panelVariometer'],
        subTabs: { invTab: 'mats', commsTab: 'all', miniExpTab: 'all' }
    },
    {
        id: 'combat',
        label: 'COMBAT',
        builtIn: true,
        widgets: ['panelStatus', 'panelTarget', 'panelLaw', 'panelComms', 'panelNav'],
        subTabs: { invTab: 'cargo', commsTab: 'all', miniExpTab: 'all' }
    },
    {
        id: 'hauling',
        label: 'HAULING',
        builtIn: true,
        widgets: ['panelStatus', 'panelNav', 'panelHauling', 'panelTradeRoute', 'panelCargo', 'panelComms'],
        subTabs: { invTab: 'cargo', commsTab: 'logs', miniExpTab: 'all' }
    },
    {
        id: 'passengers',
        label: 'PASSENGERS',
        builtIn: true,
        widgets: ['panelStatus', 'panelNav', 'panelPassengers', 'panelLaw', 'panelComms'],
        subTabs: { invTab: 'cargo', commsTab: 'logs', miniExpTab: 'all' }
    },
    {
        id: 'mining',
        label: 'MINING',
        builtIn: true,
        widgets: ['panelStatus', 'panelNav', 'panelMining', 'panelCargo', 'panelComms'],
        subTabs: { invTab: 'cargo', commsTab: 'logs', miniExpTab: 'all' }
    },
    {
        id: 'missions',
        label: 'MISSIONS',
        builtIn: true,
        widgets: ['panelStatus', 'panelNav', 'panelMissions', 'panelTarget', 'panelLaw', 'panelComms'],
        subTabs: { invTab: 'cargo', commsTab: 'all', miniExpTab: 'all' }
    }
];

const HUD_FLIGHT_MODES_STORAGE_KEY = 'ed_dash_flight_modes_v1';
const HUD_ACTIVE_FLIGHT_MODE_KEY = 'ed_dash_active_flight_mode';

function injectFlightModesStylesOnce() {
    // Styling is unified globally in css/header_bars.css (Bar 3) and css/style.css
}

function loadHudFlightModesStore() {
    let saved = {};
    try {
        const raw = JSON.parse(localStorage.getItem(HUD_FLIGHT_MODES_STORAGE_KEY));
        if (raw && typeof raw === 'object') saved = raw;
    } catch (e) {}
    return {
        overrides: (saved.overrides && typeof saved.overrides === 'object') ? saved.overrides : {},
        custom: Array.isArray(saved.custom) ? saved.custom : [],
        order: Array.isArray(saved.order) ? saved.order : [],
        hiddenBuiltIns: Array.isArray(saved.hiddenBuiltIns) ? saved.hiddenBuiltIns : []
    };
}

function saveHudFlightModesStore(store) {
    try {
        const clean = {
            overrides: (store && store.overrides && typeof store.overrides === 'object') ? store.overrides : {},
            custom: (store && Array.isArray(store.custom)) ? store.custom : [],
            order: (store && Array.isArray(store.order)) ? store.order : [],
            hiddenBuiltIns: (store && Array.isArray(store.hiddenBuiltIns)) ? store.hiddenBuiltIns : []
        };
        localStorage.setItem(HUD_FLIGHT_MODES_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
}

function getAllHudFlightModes() {
    const store = loadHudFlightModesStore();
    const hiddenSet = new Set(Array.isArray(store.hiddenBuiltIns) ? store.hiddenBuiltIns : []);
    const migrateWidgetIds = (arr, modeIdHint = '') => {
        if (!Array.isArray(arr)) return null;
        const validIds = new Set(DASHBOARD_WIDGETS.map(w => w.id));
        const out = [];
        arr.forEach(id => {
            if (id === 'panelMiningTrade') {
                const target = modeIdHint === 'hauling' ? 'panelHauling' : 'panelMining';
                if (!out.includes(target)) out.push(target);
                return;
            }
            let mapped = id;
            if (id === 'panelTelemetry') mapped = 'panelStatus';
            else if (id === 'panelSurfaceSrv') mapped = 'panelExobio';
            if (validIds.has(mapped) && !out.includes(mapped)) out.push(mapped);
        });
        return out;
    };
    const list = [];
    DEFAULT_HUD_FLIGHT_MODES.forEach(def => {
        if (hiddenSet.has(def.id)) return;
        const ov = store.overrides[def.id];
        if (!ov) {
            list.push({ ...def, customized: false, positions: null });
        } else {
            list.push({
                ...def,
                label: ov.label || def.label,
                widgets: migrateWidgetIds(ov.widgets, def.id) || def.widgets,
                positions: ov.positions || null,
                subTabs: ov.subTabs || def.subTabs,
                customized: true,
                savedAt: ov.savedAt || ''
            });
        }
    });
    store.custom.forEach(cm => {
        if (!cm || !cm.id || !cm.label) return;
        list.push({
            id: cm.id,
            label: cm.label,
            builtIn: false,
            widgets: migrateWidgetIds(cm.widgets) || DASHBOARD_WIDGET_PRESETS.default,
            positions: cm.positions || null,
            subTabs: cm.subTabs || { invTab: 'cargo', commsTab: 'all', miniExpTab: 'all' },
            customized: true,
            savedAt: cm.savedAt || ''
        });
    });

    // Never allow 0 tabs (fallback to General if everything was somehow hidden)
    if (list.length === 0) {
        const def0 = DEFAULT_HUD_FLIGHT_MODES[0];
        list.push({ ...def0, customized: false, positions: null });
    }

    // Apply saved custom row ordering
    if (Array.isArray(store.order) && store.order.length > 0) {
        const idxMap = new Map(store.order.map((id, i) => [id, i]));
        list.sort((a, b) => {
            const ia = idxMap.has(a.id) ? idxMap.get(a.id) : 9999;
            const ib = idxMap.has(b.id) ? idxMap.get(b.id) : 9999;
            return ia - ib;
        });
    }
    return list;
}

function getActiveHudFlightModeId() {
    try {
        const saved = localStorage.getItem(HUD_ACTIVE_FLIGHT_MODE_KEY);
        if (saved) {
            const exists = getAllHudFlightModes().some(m => m.id === saved);
            if (exists) return saved;
        }
    } catch (e) {}
    const all = getAllHudFlightModes();
    return all.length > 0 ? all[0].id : 'default';
}

function setActiveHudFlightModeId(modeId) {
    try {
        localStorage.setItem(HUD_ACTIVE_FLIGHT_MODE_KEY, String(modeId || 'default'));
    } catch (e) {}
}

function captureDashboardPositionsSnapshot() {
    const root = document.getElementById('liveDashboardGrid');
    if (!root || root.style.display === 'none') return null;
    if ((root.clientWidth || 0) < 300 || window.innerHeight < 260) return null;
    const rootRect = root.getBoundingClientRect();
    const dims = (typeof window.getRootViewportDims === 'function')
        ? window.getRootViewportDims(root)
        : { width: Math.round(root.clientWidth || window.innerWidth), height: Math.round(root.clientHeight || window.innerHeight) };
    const isCustom = root.classList.contains('custom-layout');
    const positions = { _meta: { baseW: dims.width, baseH: dims.height } };

    DASHBOARD_WIDGETS.forEach(w => {
        const panel = document.getElementById(w.id);
        if (!panel || panel.classList.contains('widget-hidden')) return;
        if (isCustom && panel.style.width) {
            positions[w.id] = {
                left: parseInt(panel.style.left, 10) || 0,
                top: parseInt(panel.style.top, 10) || 0,
                width: parseInt(panel.style.width, 10) || panel.offsetWidth,
                height: parseInt(panel.style.height, 10) || panel.offsetHeight
            };
        } else {
            const r = panel.getBoundingClientRect();
            if (r.width > 20 && r.height > 20) {
                positions[w.id] = {
                    left: Math.round(r.left - rootRect.left),
                    top: Math.round(r.top - rootRect.top),
                    width: Math.round(r.width),
                    height: Math.round(r.height)
                };
            }
        }
    });
    return Object.keys(positions).some(k => k !== '_meta') ? positions : null;
}

function applyDashboardFlightMode(modeId, options = {}) {
    const modes = getAllHudFlightModes();
    const mode = modes.find(m => m.id === modeId) || modes[0];
    if (!mode) return;

    setActiveHudFlightModeId(mode.id);

    // 1. Apply visible windows for this flight mode
    const allow = new Set(Array.isArray(mode.widgets) ? mode.widgets : DASHBOARD_WIDGET_PRESETS.default);
    DASHBOARD_WIDGETS.forEach(w => {
        dashWidgetsState[w.id] = allow.has(w.id);
    });
    saveDashboardWidgetsState();

    // 2. Apply preferred sub-tabs (Inventory, Comms, Explorer Mini)
    const sub = mode.subTabs || {};
    if (sub.invTab && typeof switchInventoryTab === 'function') {
        switchInventoryTab(sub.invTab);
    }
    if (sub.commsTab && typeof switchCommsTab === 'function') {
        switchCommsTab(sub.commsTab);
    }
    if (sub.miniExpTab && typeof switchMiniExplorerTab === 'function') {
        switchMiniExplorerTab(sub.miniExpTab);
    }

    // 3. BUG-034: Always persist layout coordinates/meta to the right popout-aware storage key — even when off-page!
    const dashLayoutKey = window.ED_POPOUT_MODE ? 'ed_dash_layout_popout' : 'ed_dash_layout';
    const dashMetaKey = `${dashLayoutKey}__smart_meta`;
    const hasCustomPos = !!(mode.positions && Object.keys(mode.positions).length > 0);
    try {
        if (hasCustomPos) {
            localStorage.setItem(dashLayoutKey, JSON.stringify(mode.positions));
            localStorage.setItem(dashMetaKey, JSON.stringify({ modeIdx: 0, autoManaged: false, activeProfileSlot: null }));
        } else {
            localStorage.removeItem(dashLayoutKey);
            localStorage.setItem(dashMetaKey, JSON.stringify({ modeIdx: 0, autoManaged: true, activeProfileSlot: null }));
        }
    } catch (e) {}

    const root = document.getElementById('liveDashboardGrid');
    if (root && root.style.display !== 'none') {
        if (hasCustomPos) {
            DASHBOARD_WIDGETS.forEach(w => {
                const el = document.getElementById(w.id);
                if (el) el.classList.toggle('widget-hidden', !dashWidgetsState[w.id]);
            });

            if (typeof window.applyScaledPositionsToRoot === 'function') {
                window.applyScaledPositionsToRoot(root, mode.positions);
            } else {
                root.classList.add('custom-layout');
                DASHBOARD_WIDGETS.forEach(w => {
                    const panel = document.getElementById(w.id);
                    if (!panel || panel.classList.contains('widget-hidden')) return;
                    const pos = mode.positions[w.id];
                    if (pos) {
                        panel.style.left = `${pos.left}px`;
                        panel.style.top = `${pos.top}px`;
                        panel.style.width = `${pos.width}px`;
                        panel.style.height = `${pos.height}px`;
                        if (typeof clampPanelIntoViewport === 'function') clampPanelIntoViewport(root, panel);
                    }
                });
                if (typeof placeUnpositionedCustomPanels === 'function') placeUnpositionedCustomPanels(root);
                if (typeof updateEditableRootBounds === 'function') updateEditableRootBounds(root);
            }
            updateContextualWindowsButton();
            updateDashboardSmartLayoutBadge();
        } else {
            applyDashboardWidgetVisibility({ autoArrange: true, forceAutoArrange: true, skipFlightModeSync: true });
        }

        if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
            window.updateDashboardMiniWidgets(latestTelemetryPayload);
            if (typeof renderLawPanel === 'function') {
                renderLawPanel(latestTelemetryPayload.shipLaw, latestTelemetryPayload.status);
            }
        }
        if (dashWidgetsState.panelOrrery && window.edOrreryInstances && window.edOrreryInstances.dashOrreryMount) {
            requestAnimationFrame(() => window.edOrreryInstances.dashOrreryMount.resize());
        }
    }

    renderDashboardSubNavBar();
    if (!options.silentModal && document.getElementById('dashWindowsOverlay')?.style.display === 'flex') {
        renderActivePageWindowsModal();
    }
}
window.applyDashboardFlightMode = applyDashboardFlightMode;

function saveCurrentLayoutToActiveFlightMode(btnEl = null, silent = false) {
    const activeId = getActiveHudFlightModeId();
    const store = loadHudFlightModesStore();
    const activeWidgets = DASHBOARD_WIDGETS.filter(w => dashWidgetsState[w.id]).map(w => w.id);
    const positions = captureDashboardPositionsSnapshot();
    if (!positions && silent) return;
    const subTabs = {
        invTab: window.activeInventoryTab || 'cargo',
        commsTab: window.activeCommsTab || 'all',
        miniExpTab: window.miniExplorerTab || 'toscan'
    };

    const isBuiltIn = DEFAULT_HUD_FLIGHT_MODES.some(m => m.id === activeId);
    if (isBuiltIn) {
        const def = DEFAULT_HUD_FLIGHT_MODES.find(m => m.id === activeId);
        const existingLbl = store.overrides[activeId]?.label;
        store.overrides[activeId] = {
            label: existingLbl || (def ? def.label : activeId.toUpperCase()),
            widgets: activeWidgets,
            positions,
            subTabs,
            savedAt: new Date().toISOString()
        };
    } else {
        const idx = store.custom.findIndex(m => m.id === activeId);
        if (idx >= 0) {
            store.custom[idx] = {
                ...store.custom[idx],
                widgets: activeWidgets,
                positions,
                subTabs,
                savedAt: new Date().toISOString()
            };
        }
    }

    saveHudFlightModesStore(store);
    renderDashboardSubNavBar();
    if (silent) return;

    const targetBtn = btnEl || null;
    if (targetBtn && targetBtn.isConnected) {
        const origText = targetBtn.innerText;
        targetBtn.classList.add('is-saved');
        targetBtn.innerText = '✓ SAVED';
        setTimeout(() => {
            if (targetBtn.isConnected) {
                targetBtn.classList.remove('is-saved');
                targetBtn.innerText = origText || 'SAVE MODE';
            }
        }, 1200);
    }
}
window.saveCurrentLayoutToActiveFlightMode = saveCurrentLayoutToActiveFlightMode;

function resetOrDeleteActiveFlightMode() {
    const activeId = getActiveHudFlightModeId();
    const store = loadHudFlightModesStore();
    const isBuiltIn = DEFAULT_HUD_FLIGHT_MODES.some(m => m.id === activeId);

    if (isBuiltIn) {
        if (!store.overrides[activeId]) return;
        delete store.overrides[activeId];
        saveHudFlightModesStore(store);
        applyDashboardFlightMode(activeId);
        return;
    }

    const doDelete = () => {
        store.custom = store.custom.filter(m => m.id !== activeId);
        saveHudFlightModesStore(store);
        cleanupDeletedFlightModeShipLinks(activeId);
        applyDashboardFlightMode('default');
        syncDashboardShipModeSelector();
    };

    if (typeof edConfirm === 'function') {
        edConfirm('Delete this custom HUD Flight Mode tab?', doDelete);
    } else {
        doDelete();
    }
}
window.resetOrDeleteActiveFlightMode = resetOrDeleteActiveFlightMode;

function openNewFlightModeModal() {
    let overlay = document.getElementById('hudFlightModeModalOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'hudFlightModeModalOverlay';
        overlay.className = 'holo-overlay';
        overlay.style.zIndex = '3500';
        overlay.style.pointerEvents = 'auto';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeNewFlightModeModal();
        });
        document.body.appendChild(overlay);
    }
    overlay.innerHTML = `
        <div class="card ed-modal-card" style="width:90%; max-width:420px; margin:0; padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-border); padding-bottom:8px; margin-bottom:12px;">
                <h3 style="margin:0; color:var(--ed-highlight); font-size:14px; letter-spacing:1.5px;">+ NEW HUD FLIGHT MODE</h3>
                <button type="button" class="btn btn-danger btn-small" onclick="closeNewFlightModeModal()">X</button>
            </div>
            <div style="font-size:12px; color:#9bb0c9; margin-bottom:10px; line-height:1.4;">
                Saves your currently active Dashboard windows, their positions/sizes, and your active Inventory &amp; Comms tabs as a new 1-click tab in the Flight Modes bar.
            </div>
            <div class="form-group" style="margin-bottom:12px;">
                <label for="newFlightModeNameInput">FLIGHT MODE / SHIP NAME</label>
                <input type="text" id="newFlightModeNameInput" maxlength="20" placeholder="e.g. AX COMBAT, EXOBIO, CORVETTE..." onkeydown="if(event.key==='Enter') confirmCreateNewFlightMode();">
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" class="btn btn-outline btn-small" onclick="closeNewFlightModeModal()">CANCEL</button>
                <button type="button" class="btn btn-small" onclick="confirmCreateNewFlightMode()">CREATE &amp; SAVE</button>
            </div>
        </div>
    `;
    overlay.style.display = 'flex';
    setTimeout(() => {
        const inp = document.getElementById('newFlightModeNameInput');
        if (inp) inp.focus();
    }, 30);
}
window.openNewFlightModeModal = openNewFlightModeModal;

function closeNewFlightModeModal() {
    const overlay = document.getElementById('hudFlightModeModalOverlay');
    if (overlay) overlay.style.display = 'none';
}
window.closeNewFlightModeModal = closeNewFlightModeModal;

function confirmCreateNewFlightMode() {
    const inp = document.getElementById('newFlightModeNameInput');
    const raw = inp ? String(inp.value || '').trim() : '';
    if (!raw) return;

    const cleanLabel = raw.toUpperCase().slice(0, 20);
    const id = `custom_${Date.now()}`;
    const store = loadHudFlightModesStore();
    const activeWidgets = DASHBOARD_WIDGETS.filter(w => dashWidgetsState[w.id]).map(w => w.id);
    const positions = captureDashboardPositionsSnapshot();
    const subTabs = {
        invTab: window.activeInventoryTab || 'cargo',
        commsTab: window.activeCommsTab || 'all',
        miniExpTab: window.miniExplorerTab || 'toscan'
    };

    store.custom.push({
        id,
        label: cleanLabel,
        widgets: activeWidgets.length > 0 ? activeWidgets : DASHBOARD_WIDGET_PRESETS.default,
        positions,
        subTabs,
        savedAt: new Date().toISOString()
    });
    saveHudFlightModesStore(store);
    setActiveHudFlightModeId(id);
    closeNewFlightModeModal();
    renderDashboardSubNavBar();
    syncDashboardShipModeSelector();
}
window.confirmCreateNewFlightMode = confirmCreateNewFlightMode;

// =========================================================================
// TODO-038: EDIT DASHBOARD FLIGHT MODE TABS (RENAME / REORDER / DELETE)
// =========================================================================
function openEditFlightModesModal() {
    let overlay = document.getElementById('hudEditFlightModesOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'hudEditFlightModesOverlay';
        overlay.className = 'holo-overlay';
        overlay.style.zIndex = '3520';
        overlay.style.pointerEvents = 'auto';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeEditFlightModesModal();
        });
        document.body.appendChild(overlay);
    }
    overlay.style.display = 'flex';
    renderEditFlightModesModal();
}
window.openEditFlightModesModal = openEditFlightModesModal;

function closeEditFlightModesModal() {
    const overlay = document.getElementById('hudEditFlightModesOverlay');
    if (overlay) overlay.style.display = 'none';
}
window.closeEditFlightModesModal = closeEditFlightModesModal;

function moveFlightModeTab(modeId, delta) {
    const modes = getAllHudFlightModes();
    const order = modes.map(m => m.id);
    const idx = order.indexOf(modeId);
    const nextIdx = idx + Number(delta || 0);
    if (idx < 0 || nextIdx < 0 || nextIdx >= order.length) return;

    const [moved] = order.splice(idx, 1);
    order.splice(nextIdx, 0, moved);

    const store = loadHudFlightModesStore();
    store.order = order;
    saveHudFlightModesStore(store);
    renderDashboardSubNavBar();
    syncDashboardShipModeSelector();
    renderEditFlightModesModal();
}
window.moveFlightModeTab = moveFlightModeTab;

function renameFlightModeTab(modeId, newRawName) {
    const clean = String(newRawName || '').trim().toUpperCase().slice(0, 20);
    if (!clean) {
        renderEditFlightModesModal();
        return;
    }
    const store = loadHudFlightModesStore();
    const def = DEFAULT_HUD_FLIGHT_MODES.find(m => m.id === modeId);
    if (def) {
        const prev = store.overrides[modeId] || {};
        store.overrides[modeId] = {
            ...prev,
            label: clean,
            widgets: prev.widgets || def.widgets.slice(),
            subTabs: prev.subTabs || { ...def.subTabs },
            savedAt: prev.savedAt || new Date().toISOString()
        };
    } else {
        const idx = store.custom.findIndex(cm => cm.id === modeId);
        if (idx >= 0) {
            store.custom[idx].label = clean;
        }
    }
    saveHudFlightModesStore(store);
    renderDashboardSubNavBar();
    syncDashboardShipModeSelector();
    renderEditFlightModesModal();
}
window.renameFlightModeTab = renameFlightModeTab;

function deleteFlightModeTabById(modeId) {
    const modes = getAllHudFlightModes();
    if (modes.length <= 1) return;
    const target = modes.find(m => m.id === modeId);
    if (!target) return;

    const doRemove = () => {
        const store = loadHudFlightModesStore();
        if (target.builtIn) {
            if (!store.hiddenBuiltIns.includes(modeId)) store.hiddenBuiltIns.push(modeId);
        } else {
            store.custom = store.custom.filter(cm => cm.id !== modeId);
        }
        store.order = (store.order || []).filter(id => id !== modeId);
        saveHudFlightModesStore(store);
        cleanupDeletedFlightModeShipLinks(modeId);

        if (getActiveHudFlightModeId() === modeId) {
            const remaining = getAllHudFlightModes();
            if (remaining.length > 0) applyDashboardFlightMode(remaining[0].id, { silentModal: true });
        } else {
            renderDashboardSubNavBar();
        }
        syncDashboardShipModeSelector();
        renderEditFlightModesModal();
    };

    const promptTxt = target.builtIn
        ? `Remove default tab "${target.label}" from the Dashboard bar? (You can restore default tabs anytime.)`
        : `Delete custom tab "${target.label}" permanently?`;

    if (typeof edConfirm === 'function') {
        edConfirm(promptTxt, doRemove);
    } else {
        doRemove();
    }
}
window.deleteFlightModeTabById = deleteFlightModeTabById;

function restoreAllHiddenBuiltInFlightModes() {
    const store = loadHudFlightModesStore();
    store.hiddenBuiltIns = [];
    saveHudFlightModesStore(store);
    renderDashboardSubNavBar();
    syncDashboardShipModeSelector();
    renderEditFlightModesModal();
}
window.restoreAllHiddenBuiltInFlightModes = restoreAllHiddenBuiltInFlightModes;

function renderEditFlightModesModal() {
    const overlay = document.getElementById('hudEditFlightModesOverlay');
    if (!overlay) return;

    const modes = getAllHudFlightModes();
    const activeId = getActiveHudFlightModeId();
    const store = loadHudFlightModesStore();
    const hiddenCount = (store.hiddenBuiltIns || []).length;
    const canDelete = modes.length > 1;

    const rowsHtml = modes.map((m, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === modes.length - 1;
        const isAct = m.id === activeId;
        return `
            <div style="display:flex; align-items:center; gap:7px; padding:7px 9px; background:${isAct ? 'rgba(0,209,255,0.10)' : 'rgba(0,0,0,0.46)'}; border:1px solid ${isAct ? 'var(--ed-highlight)' : 'var(--ed-border)'};">
                <div style="display:flex; flex-direction:column; gap:2px; flex-shrink:0;">
                    <button type="button" class="btn btn-outline btn-small" style="padding:0 5px; font-size:9px; line-height:1.25; ${isFirst ? 'opacity:0.35; cursor:not-allowed;' : ''}" ${isFirst ? 'disabled' : ''} onclick="moveFlightModeTab('${m.id}', -1)" title="Move left on tab bar">▲</button>
                    <button type="button" class="btn btn-outline btn-small" style="padding:0 5px; font-size:9px; line-height:1.25; ${isLast ? 'opacity:0.35; cursor:not-allowed;' : ''}" ${isLast ? 'disabled' : ''} onclick="moveFlightModeTab('${m.id}', 1)" title="Move right on tab bar">▼</button>
                </div>
                <input type="text" maxlength="20" value="${dashEsc(m.label)}" onchange="renameFlightModeTab('${m.id}', this.value)" onkeydown="if(event.key==='Enter'){ this.blur(); }" style="flex:1; min-width:110px; padding:5px 8px; font-family:monospace; font-size:12px; font-weight:bold; text-transform:uppercase; color:#fff; background:rgba(5,10,18,0.85); border:1px solid rgba(140,172,208,0.32);">
                <span style="font-family:monospace; font-size:10px; color:#8fa3bc; white-space:nowrap; min-width:68px; text-align:right;">${m.widgets.length} win · ${m.builtIn ? 'STD' : 'CST'}</span>
                <button type="button" class="btn btn-danger btn-small" style="padding:3px 8px; font-size:10px; flex-shrink:0; ${!canDelete ? 'opacity:0.35; cursor:not-allowed;' : ''}" ${!canDelete ? 'disabled' : ''} onclick="deleteFlightModeTabById('${m.id}')" title="${m.builtIn ? 'Remove tab from bar' : 'Delete custom tab'}">✕</button>
            </div>
        `;
    }).join('');

    overlay.innerHTML = `
        <div class="card ed-modal-card" style="width:min(540px, 94vw); max-height:86vh; margin:0; padding:16px; display:flex; flex-direction:column;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-highlight); padding-bottom:9px; margin-bottom:10px; flex-shrink:0;">
                <div>
                    <h3 style="margin:0; color:var(--ed-highlight); font-size:14.5px; letter-spacing:1.6px;">✎ EDIT DASHBOARD TABS</h3>
                    <div style="font-family:monospace; font-size:11px; color:#9bb0c9; margin-top:3px;">
                        Rename any tab, reorder left/right on the bar, or remove unused tabs.
                    </div>
                </div>
                <button type="button" class="btn btn-danger btn-small" onclick="closeEditFlightModesModal()">X</button>
            </div>

            <div style="flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:6px; padding-right:4px; margin-bottom:12px;">
                ${rowsHtml}
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; border-top:1px solid var(--ed-border); padding-top:10px; flex-shrink:0; flex-wrap:wrap;">
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline btn-small" onclick="closeEditFlightModesModal(); openNewFlightModeModal();">+ NEW TAB</button>
                    ${hiddenCount > 0 ? `<button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-green); color:var(--ed-green);" onclick="restoreAllHiddenBuiltInFlightModes()">↺ RESTORE DEFAULTS (${hiddenCount})</button>` : ''}
                </div>
                <button type="button" class="btn btn-small" onclick="closeEditFlightModesModal()">DONE</button>
            </div>
        </div>
    `;
}


// =========================================================================
// COPY LAYOUT TO OTHER FLIGHT MODES (POP-UP WITH MULTI-SELECT & SELECT ALL)
// =========================================================================
window._copyLayoutSelection = window._copyLayoutSelection || {};
window._copyLayoutOpts = window._copyLayoutOpts || { windows: true, positions: true, subTabs: false };

function openCopyFlightModeModal() {
    const modes = getAllHudFlightModes();
    window._copyLayoutSelection = {};
    modes.forEach(m => { window._copyLayoutSelection[m.id] = false; });

    let overlay = document.getElementById('hudCopyLayoutModalOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'hudCopyLayoutModalOverlay';
        overlay.className = 'holo-overlay';
        overlay.style.zIndex = '3510';
        overlay.style.pointerEvents = 'auto';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeCopyFlightModeModal();
        });
        document.body.appendChild(overlay);
    }
    overlay.style.display = 'flex';
    renderCopyFlightModeModal();
}
window.openCopyFlightModeModal = openCopyFlightModeModal;

function closeCopyFlightModeModal() {
    const overlay = document.getElementById('hudCopyLayoutModalOverlay');
    if (overlay) overlay.style.display = 'none';
}
window.closeCopyFlightModeModal = closeCopyFlightModeModal;

function toggleCopyLayoutTarget(modeId, checked) {
    window._copyLayoutSelection[modeId] = !!checked;
    renderCopyFlightModeModal();
}
window.toggleCopyLayoutTarget = toggleCopyLayoutTarget;

function setCopyLayoutSelectAll(selectAll) {
    const modes = getAllHudFlightModes();
    const activeId = getActiveHudFlightModeId();
    modes.forEach(m => {
        window._copyLayoutSelection[m.id] = !!selectAll;
    });
    if (selectAll && activeId) window._copyLayoutSelection[activeId] = true;
    renderCopyFlightModeModal();
}
window.setCopyLayoutSelectAll = setCopyLayoutSelectAll;

function toggleCopyLayoutOpt(key, checked) {
    window._copyLayoutOpts[key] = !!checked;
    if (!window._copyLayoutOpts.windows && !window._copyLayoutOpts.positions && !window._copyLayoutOpts.subTabs) {
        window._copyLayoutOpts.positions = true;
    }
    renderCopyFlightModeModal();
}
window.toggleCopyLayoutOpt = toggleCopyLayoutOpt;

function renderCopyFlightModeModal() {
    const overlay = document.getElementById('hudCopyLayoutModalOverlay');
    if (!overlay) return;

    const modes = getAllHudFlightModes();
    const activeId = getActiveHudFlightModeId();
    const activeMode = modes.find(m => m.id === activeId) || modes[0];
    const openCount = getEnabledWidgetCount();
    const opts = window._copyLayoutOpts || { windows: true, positions: true, subTabs: false };
    const sel = window._copyLayoutSelection || {};

    const selectedIds = modes.filter(m => !!sel[m.id]).map(m => m.id);
    const selectedCount = selectedIds.length;

    const rowsHtml = modes.map(m => {
        const isCurrent = m.id === activeId;
        const isChecked = !!sel[m.id];
        const statusTag = m.customized
            ? `<span style="color:var(--ed-green); font-size:10px;">● SAVED</span>`
            : `<span style="color:#6c7e94; font-size:10px;">DEFAULT</span>`;
        const curBadge = isCurrent
            ? `<span class="ed-badge info" style="font-size:9px; padding:1px 5px; margin-left:5px;">CURRENT</span>`
            : '';

        return `
            <label style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:8px 10px; background:${isChecked ? 'rgba(0,209,255,0.12)' : 'rgba(0,0,0,0.45)'}; border:1px solid ${isChecked ? 'var(--ed-highlight)' : 'var(--ed-border)'}; cursor:pointer; user-select:none; transition:0.12s;">
                <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                    <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleCopyLayoutTarget('${m.id}', this.checked)" style="width:15px; height:15px; accent-color:var(--ed-highlight); cursor:pointer; flex-shrink:0;">
                    <div style="min-width:0;">
                        <div style="color:#fff; font-family:monospace; font-size:12.5px; font-weight:bold; letter-spacing:0.8px;">
                            ${dashEsc(m.label)}${curBadge}
                        </div>
                        <div style="font-family:monospace; font-size:10.5px; color:#8fa3bc; margin-top:1px;">
                            ${m.widgets.length} windows · ${m.builtIn ? 'Built-in' : 'Custom'}
                        </div>
                    </div>
                </div>
                <div style="flex-shrink:0;">${statusTag}</div>
            </label>
        `;
    }).join('');

    overlay.innerHTML = `
        <div class="card ed-modal-card" style="width:min(540px, 94vw); max-height:88vh; margin:0; padding:16px; display:flex; flex-direction:column;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-highlight); padding-bottom:9px; margin-bottom:10px; flex-shrink:0;">
                <div>
                    <h3 style="margin:0; color:var(--ed-highlight); font-size:14.5px; letter-spacing:1.6px;">⧉ COPY LAYOUT TO FLIGHT MODES</h3>
                    <div style="font-family:monospace; font-size:11px; color:#9bb0c9; margin-top:3px;">
                        SOURCE: <b style="color:var(--ed-orange);">${dashEsc(activeMode ? activeMode.label : 'CURRENT')}</b> · ${openCount} open window${openCount === 1 ? '' : 's'}
                    </div>
                </div>
                <button type="button" class="btn btn-danger btn-small" onclick="closeCopyFlightModeModal()">X</button>
            </div>

            <div style="display:flex; flex-direction:column; gap:6px; padding:8px 10px; background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); margin-bottom:10px; flex-shrink:0; font-family:monospace; font-size:11.5px;">
                <div style="color:var(--ed-orange); font-size:10.5px; font-weight:bold; letter-spacing:1px;">WHAT TO COPY</div>
                <div style="display:flex; flex-wrap:wrap; gap:12px;">
                    <label style="display:inline-flex; align-items:center; gap:6px; color:#d8e3f0; cursor:pointer;">
                        <input type="checkbox" ${opts.windows ? 'checked' : ''} onchange="toggleCopyLayoutOpt('windows', this.checked)" style="accent-color:var(--ed-highlight);">
                        <span>Visible windows</span>
                    </label>
                    <label style="display:inline-flex; align-items:center; gap:6px; color:#d8e3f0; cursor:pointer;">
                        <input type="checkbox" ${opts.positions ? 'checked' : ''} onchange="toggleCopyLayoutOpt('positions', this.checked)" style="accent-color:var(--ed-highlight);">
                        <span>Positions &amp; sizes</span>
                    </label>
                    <label style="display:inline-flex; align-items:center; gap:6px; color:#d8e3f0; cursor:pointer;">
                        <input type="checkbox" ${opts.subTabs ? 'checked' : ''} onchange="toggleCopyLayoutOpt('subTabs', this.checked)" style="accent-color:var(--ed-highlight);">
                        <span>Sub-tabs (Cargo/Comms/Mini)</span>
                    </label>
                </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:7px; flex-shrink:0;">
                <span style="font-family:monospace; font-size:11px; color:#9bb0c9;">SELECT TARGET PROFILES (${selectedCount}/${modes.length})</span>
                <div style="display:flex; gap:5px;">
                    <button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px;" onclick="setCopyLayoutSelectAll(true)">SELECT ALL</button>
                    <button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px;" onclick="setCopyLayoutSelectAll(false)">CLEAR</button>
                </div>
            </div>

            <div style="flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:6px; padding-right:4px; margin-bottom:12px;">
                ${rowsHtml}
            </div>

            <div style="display:flex; justify-content:flex-end; gap:8px; border-top:1px solid var(--ed-border); padding-top:10px; flex-shrink:0;">
                <button type="button" class="btn btn-outline btn-small" onclick="closeCopyFlightModeModal()">CANCEL</button>
                <button type="button" class="btn btn-small" ${selectedCount === 0 ? 'disabled style="opacity:0.45; cursor:not-allowed;"' : ''} onclick="confirmCopyLayoutToSelectedModes()">COPY LAYOUT (${selectedCount})</button>
            </div>
        </div>
    `;
}

function confirmCopyLayoutToSelectedModes() {
    const modes = getAllHudFlightModes();
    const sel = window._copyLayoutSelection || {};
    const opts = window._copyLayoutOpts || { windows: true, positions: true, subTabs: false };
    const targets = modes.filter(m => !!sel[m.id]);
    if (targets.length === 0) return;

    const activeWidgets = DASHBOARD_WIDGETS.filter(w => dashWidgetsState[w.id]).map(w => w.id);
    const positions = captureDashboardPositionsSnapshot();
    const subTabs = {
        invTab: window.activeInventoryTab || 'cargo',
        commsTab: window.activeCommsTab || 'all',
        miniExpTab: window.miniExplorerTab || 'toscan'
    };
    const nowIso = new Date().toISOString();
    const store = loadHudFlightModesStore();

    targets.forEach(t => {
        const nextWidgets = opts.windows ? activeWidgets.slice() : (Array.isArray(t.widgets) ? t.widgets.slice() : DASHBOARD_WIDGET_PRESETS.default);
        const nextPositions = opts.positions ? (positions ? JSON.parse(JSON.stringify(positions)) : t.positions || null) : (t.positions || null);
        const nextSubTabs = opts.subTabs ? { ...subTabs } : (t.subTabs || { invTab: 'cargo', commsTab: 'all', miniExpTab: 'toscan' });

        if (t.builtIn) {
            store.overrides[t.id] = {
                label: t.label,
                widgets: nextWidgets,
                positions: nextPositions,
                subTabs: nextSubTabs,
                savedAt: nowIso
            };
        } else {
            const idx = store.custom.findIndex(cm => cm.id === t.id);
            if (idx >= 0) {
                store.custom[idx] = {
                    ...store.custom[idx],
                    widgets: nextWidgets,
                    positions: nextPositions,
                    subTabs: nextSubTabs,
                    savedAt: nowIso
                };
            }
        }
    });

    saveHudFlightModesStore(store);
    closeCopyFlightModeModal();
    renderDashboardSubNavBar();

    const copyBtn = document.getElementById('btnCopyFlightMode');
    if (copyBtn) {
        copyBtn.classList.add('is-saved');
        copyBtn.innerText = `✓ COPIED (${targets.length})`;
        setTimeout(() => {
            const liveBtn = document.getElementById('btnCopyFlightMode');
            if (liveBtn) {
                liveBtn.classList.remove('is-saved');
                liveBtn.innerText = 'COPY LAYOUT';
            }
        }, 1600);
    }
}
window.confirmCopyLayoutToSelectedModes = confirmCopyLayoutToSelectedModes;

// =========================================================================
// TODO-027: SHIP-ROLE LINKING & AUTOMATIC HUD FLIGHT MODE ON SHIP SWAP
// =========================================================================
const SHIP_FLIGHT_MODES_STORAGE_KEY = 'ed_ship_flight_modes_v1';
const SHIP_AUTO_SWITCH_ENABLED_KEY = 'ed_ship_auto_switch_enabled';
const SHIP_LAST_AUTOSWITCH_STORAGE_KEY = 'ed_last_autoswitched_ship_id';

function loadShipFlightModesMap() {
    try {
        const raw = JSON.parse(localStorage.getItem(SHIP_FLIGHT_MODES_STORAGE_KEY));
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    } catch (e) {}
    return {};
}

function saveShipFlightModesMap(mapObj) {
    try {
        localStorage.setItem(SHIP_FLIGHT_MODES_STORAGE_KEY, JSON.stringify(mapObj || {}));
    } catch (e) {}
}

function isShipAutoSwitchEnabled() {
    try {
        const v = localStorage.getItem(SHIP_AUTO_SWITCH_ENABLED_KEY);
        if (v === '0' || v === 'false') return false;
    } catch (e) {}
    return true;
}
window.isShipAutoSwitchEnabled = isShipAutoSwitchEnabled;

function setShipAutoSwitchEnabled(enabled) {
    try {
        localStorage.setItem(SHIP_AUTO_SWITCH_ENABLED_KEY, enabled ? '1' : '0');
    } catch (e) {}
    const btn = document.getElementById('btnFleetAutoSwitch');
    if (btn) {
        btn.innerText = enabled ? 'AUTO-SWITCH HUD: ON' : 'AUTO-SWITCH HUD: OFF';
        btn.style.borderColor = enabled ? 'var(--ed-green)' : '';
        btn.style.color = enabled ? 'var(--ed-green)' : '';
    }
    syncDashboardShipModeSelector();
}
window.setShipAutoSwitchEnabled = setShipAutoSwitchEnabled;

function toggleShipAutoSwitch() {
    setShipAutoSwitchEnabled(!isShipAutoSwitchEnabled());
}
window.toggleShipAutoSwitch = toggleShipAutoSwitch;

function getShipAssignedFlightMode(shipId) {
    if (shipId === null || shipId === undefined || shipId === '') return '';
    const map = loadShipFlightModesMap();
    const modeId = map[String(shipId)] || '';
    if (!modeId) return '';
    const exists = getAllHudFlightModes().some(m => m.id === modeId);
    return exists ? modeId : '';
}
window.getShipAssignedFlightMode = getShipAssignedFlightMode;

function getFlightModeLabelById(modeId) {
    if (!modeId) return '';
    const found = getAllHudFlightModes().find(m => m.id === modeId);
    return found ? found.label : '';
}

function assignShipFlightMode(shipId, modeId, options = {}) {
    if (shipId === null || shipId === undefined || shipId === '') return;
    const key = String(shipId);
    const map = loadShipFlightModesMap();
    if (!modeId) {
        delete map[key];
    } else {
        map[key] = String(modeId);
    }
    saveShipFlightModesMap(map);

    // If this ship is currently the active vessel and auto-switch is enabled, apply immediately
    const liveShipId = getLiveActiveShipId();
    if (modeId && liveShipId !== null && String(liveShipId) === key && isShipAutoSwitchEnabled() && !options.noApply) {
        try { localStorage.setItem(SHIP_LAST_AUTOSWITCH_STORAGE_KEY, key); } catch (e) {}
        applyDashboardFlightMode(modeId, { silentModal: true });
    }

    if (document.getElementById('fleetCardsContainer')) {
        renderFleetCardsIntoDom();
    }
    syncDashboardShipModeSelector();
}
window.assignShipFlightMode = assignShipFlightMode;

function cleanupDeletedFlightModeShipLinks(deletedModeId) {
    if (!deletedModeId) return;
    const map = loadShipFlightModesMap();
    let changed = false;
    Object.keys(map).forEach(k => {
        if (map[k] === deletedModeId) {
            delete map[k];
            changed = true;
        }
    });
    if (changed) saveShipFlightModesMap(map);
}

function buildShipFlightModeSelectOptionsHtml(selectedModeId) {
    const modes = getAllHudFlightModes();
    const opts = [`<option value="">— Manual (No Auto-Switch) —</option>`];
    modes.forEach(m => {
        const sel = m.id === selectedModeId ? 'selected' : '';
        opts.push(`<option value="${dashEsc(m.id)}" ${sel}>${dashEsc(m.label)}${m.builtIn ? '' : ' ★'}</option>`);
    });
    return opts.join('');
}

function getLiveActiveShipId(journalOverride = null) {
    const j = journalOverride || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : null) || {};
    if (j.shipId !== null && j.shipId !== undefined && j.shipId !== '') return Number(j.shipId);
    if (j.latestLoadout && j.latestLoadout.ShipID !== undefined && j.latestLoadout.ShipID !== null) return Number(j.latestLoadout.ShipID);
    const autoList = (window.autoFleetData && Array.isArray(window.autoFleetData.ships)) ? window.autoFleetData.ships : [];
    const act = autoList.find(s => s && s.isActive && s.shipId !== undefined && s.shipId !== null);
    return act ? Number(act.shipId) : null;
}

function syncDashboardShipModeSelector(journalOverride = null) {
    const sel = document.getElementById('statusShipModeSelect');
    if (!sel) return;
    const shipId = getLiveActiveShipId(journalOverride);
    if (shipId === null || Number.isNaN(shipId)) {
        sel.disabled = true;
        sel.innerHTML = `<option value="">Awaiting Ship ID...</option>`;
        return;
    }
    const assigned = getShipAssignedFlightMode(shipId);
    const modesSig = getAllHudFlightModes().map(m => `${m.id}:${m.label}`).join('|');
    const fullSig = `${shipId}::${assigned}::${modesSig}`;
    if (sel.dataset.renderSig !== fullSig) {
        sel.disabled = false;
        sel.dataset.shipId = String(shipId);
        sel.dataset.renderSig = fullSig;
        sel.innerHTML = buildShipFlightModeSelectOptionsHtml(assigned);
        sel.value = assigned;
    }
    sel.style.borderColor = assigned ? 'var(--ed-highlight)' : 'var(--ed-border)';
    sel.style.color = assigned ? 'var(--ed-highlight)' : '#9bb0c9';
}
window.syncDashboardShipModeSelector = syncDashboardShipModeSelector;

function onDashboardShipModeSelectChange(selEl) {
    if (!selEl) return;
    const shipId = selEl.dataset.shipId;
    if (!shipId) return;
    assignShipFlightMode(Number(shipId), selEl.value || '');
}
window.onDashboardShipModeSelectChange = onDashboardShipModeSelectChange;

function handleLiveShipAutoFlightMode(journalState) {
    const shipId = getLiveActiveShipId(journalState);
    syncDashboardShipModeSelector(journalState);
    if (shipId === null || Number.isNaN(shipId)) return;
    if (!isShipAutoSwitchEnabled()) return;

    const key = String(shipId);
    let lastHandled = '';
    try {
        lastHandled = localStorage.getItem(SHIP_LAST_AUTOSWITCH_STORAGE_KEY) || '';
    } catch (e) {}

    if (lastHandled === key) return;

    try {
        localStorage.setItem(SHIP_LAST_AUTOSWITCH_STORAGE_KEY, key);
    } catch (e) {}

    const assignedModeId = getShipAssignedFlightMode(shipId);
    if (!assignedModeId) return;

    if (getActiveHudFlightModeId() !== assignedModeId) {
        applyDashboardFlightMode(assignedModeId, { silentModal: true });
        if (typeof window.appendCovasCommsEntry === 'function') {
            const shipName = (journalState && journalState.shipName) ? journalState.shipName.toUpperCase() : `SHIP #${shipId}`;
            const modeLbl = getFlightModeLabelById(assignedModeId) || assignedModeId.toUpperCase();
            window.appendCovasCommsEntry(`HUD switched to ${modeLbl} for ${shipName}.`);
        }
    }
}
window.handleLiveShipAutoFlightMode = handleLiveShipAutoFlightMode;

// BUG-033: Pre-layout widget visibility synchronizer invoked by layout_engine.js BEFORE Smart Bento / saved positions run
const ROOT_ID_TO_PAGE_KEY = {
    explorerLiveGrid: 'explorer_live',
    explorerLedgerGrid: 'explorer_ledger',
    explorerRecordsGrid: 'explorer_records',
    explorerCosmicGrid: 'explorer_cosmic',
    fleetLayoutGrid: 'fleet',
    routePlotterLayoutGrid: 'route_plotter',
    cmdrLayoutGrid: 'cmdr',
    utilityLayoutGrid: 'utility'
};

window.syncRootWidgetHiddenClasses = function(rootId) {
    if (!rootId) return;
    if (rootId === 'liveDashboardGrid') {
        DASHBOARD_WIDGETS.forEach(w => {
            const el = document.getElementById(w.id);
            if (el) el.classList.toggle('widget-hidden', !dashWidgetsState[w.id]);
        });
        return;
    }
    const pageKey = ROOT_ID_TO_PAGE_KEY[rootId];
    if (!pageKey) return;
    const grid = document.getElementById(rootId);
    if (!grid) return;
    const saved = loadPageWidgetsState(pageKey);
    grid.querySelectorAll(':scope > .layout-panel[id]').forEach(el => {
        const enabled = saved[el.id] !== false;
        el.classList.toggle('widget-hidden', !enabled);
    });
};

// Expose widget snapshot helpers for layout_engine.js custom profiles
window.getActivePageWidgetsSnapshot = function(rootId) {
    if (rootId === 'liveDashboardGrid') {
        return { ...dashWidgetsState };
    }
    const ctx = getActivePageWindowContext();
    if (ctx && !ctx.isDashboard && ctx.gridId === rootId) {
        return { ...loadPageWidgetsState(ctx.pageKey) };
    }
    return null;
};

window.applyActivePageWidgetsSnapshot = function(rootId, snap) {
    if (!snap || typeof snap !== 'object') return;
    if (rootId === 'liveDashboardGrid') {
        DASHBOARD_WIDGETS.forEach(w => {
            if (typeof snap[w.id] === 'boolean') dashWidgetsState[w.id] = snap[w.id];
        });
        saveDashboardWidgetsState();
        DASHBOARD_WIDGETS.forEach(w => {
            const el = document.getElementById(w.id);
            if (el) el.classList.toggle('widget-hidden', !dashWidgetsState[w.id]);
        });
        updateContextualWindowsButton();
        return;
    }
    const ctx = getActivePageWindowContext();
    if (ctx && !ctx.isDashboard && ctx.gridId === rootId) {
        savePageWidgetsState(ctx.pageKey, snap);
        applyActivePageWidgetVisibility({ autoArrange: false });
    }
};

// Friendly metadata for non-dashboard pages (auto-discovers any .layout-panel[id] as well)
const PAGE_PANEL_META = {
    expPanelBodies: { title: 'System Bodies', desc: 'Interactive table of all scanned stars & planets with filters, sorting and scan advice.' },
    expPanelOrrery: { title: 'System Map', desc: 'Interactive 2D System Map & 3D Orrery synced with System Bodies & Body Info.' },
    expPanelBodyInfo: { title: 'Body Info & Codex', desc: 'Full physical telemetry, payout breakdown, notable phenomena and Codex Archive.' },
    expPanelIntel: { title: 'Current System Intel', desc: 'Exobiology checklist with diversity range, Geo/Mining signals and HGE/Space monitor.' },
    ledgerPanelOrrery: { title: 'System Map', desc: 'Interactive 2D System Map & 3D Orrery for the selected historical system.' },
    recPanelExtremes: { title: 'Codex Extremes', desc: 'All 34 planetary, stellar and system career records with Holo-Screen briefings.' },
    recPanelOrrery: { title: 'System Map', desc: 'Interactive 2D System Map & 3D Orrery focused on the selected career record body.' },
    recPanelInfo: { title: 'Record Info', desc: 'Inline telemetry dossier, Codex archive and focused COVAS briefing for the selected record.' },
    recPanelMilestones: { title: 'Galactic Milestones', desc: 'Career distance, top payout systems, visits and highest single exobiology sample.' },
    recPanelLeaderboards: { title: 'Career Top Rankings', desc: 'Top 10 / 25 leaderboards for systems, visited, high-G worlds, bodies and exobiology species.' },
    cosPanelList: { title: 'Cosmic Events Feed', desc: 'Live 3-phase Keplerian countdown table with filter tabs & ignore controls.' },
    cosPanelOrrery: { title: '3D Event Orrery', desc: 'Interactive 3D orbital simulator with Jump-to-Peak for collisions & ring-grazers.' },
    cosPanelTelemetry: { title: 'Expedition Approach Guide', desc: 'Best landing world selector, hazard checks, 4-step checklist & tactical COVAS briefing.' },
    cmdrPanelIdentity: { title: 'Identity & Standing', desc: 'Commander credits, assets, Powerplay 2.0 rank/merits and Superpower reputation.' },
    cmdrPanelRanks: { title: 'Ranks & Progression', desc: 'All Combat, Trade, Exploration, Exobiologist, Mercenary, CQC and Navy ranks.' },
    cmdrPanelEngineers: { title: 'Engineers Directory', desc: 'Unlocked, invited and known Engineers with current unlock grades.' },
    cmdrPanelStats: { title: 'Career Statistics', desc: 'Tabbed lifetime telemetry for Exploration, Combat, Trade & Mining and Bank/Crafting.' },
    fleetPanelHangar: { title: 'Fleet Hangar', desc: 'Auto-synced fleet overview with jump range, value, location and full in-page vessel outfitting.' },
    rpPanelConfig: { title: 'Plotter & Ship Config', desc: 'Spansh Neutron & Galaxy route calculator with live ship FSD sync and Auto-Copy settings.' },
    rpPanelRoute: { title: 'Calculated Route', desc: 'Interactive Spansh jump list with HUD dispatch, copy buttons & progress tracker.' },
    utilPanelLinks: { title: 'System Bookmarks', desc: 'Save current or manual star systems with tags, pinning, notes and 1-click Galaxy Map copy.' },
    utilPanelNotes: { title: 'Commander Notes', desc: 'Personal mission logs, coordinates and reminders organized across custom tabs.' }
};

function loadDashboardWidgetsState() {
    const state = {};
    DASHBOARD_WIDGETS.forEach(w => { state[w.id] = w.defaultOn; });
    try {
        const saved = JSON.parse(localStorage.getItem('ed_dash_widgets'));
        if (saved && typeof saved === 'object') {
            DASHBOARD_WIDGETS.forEach(w => {
                if (typeof saved[w.id] === 'boolean') state[w.id] = saved[w.id];
            });
            if (saved.panelMiniExplorer === undefined && (saved.panelMiniCarto === true || saved.panelMiniExobio === true)) {
                state.panelMiniExplorer = true;
            }
            if (saved.panelStatus === undefined && saved.panelTelemetry === true) {
                state.panelStatus = true;
            }
            if (saved.panelExobio === undefined && saved.panelSurfaceSrv === true) {
                state.panelExobio = true;
            }
            if (saved.panelMining === undefined && saved.panelHauling === undefined && saved.panelMiningTrade === true) {
                state.panelMining = true;
                state.panelHauling = true;
            }
        }
    } catch (e) {}
    return state;
}

let dashWidgetsState = loadDashboardWidgetsState();

function saveDashboardWidgetsState() {
    try {
        localStorage.setItem('ed_dash_widgets', JSON.stringify(dashWidgetsState));
    } catch (e) {}
}

function getEnabledWidgetCount() {
    return DASHBOARD_WIDGETS.filter(w => dashWidgetsState[w.id]).length;
}

function getActivePageWindowContext() {
    const v = window.currentActiveView || 'dashboard';
    if (v === 'dashboard') {
        return { pageKey: 'dashboard', title: 'DASHBOARD WINDOWS', gridId: 'liveDashboardGrid', isDashboard: true };
    }
    if (v === 'explorer') {
        const m = window.explorerMainMode || 'live';
        if (m === 'ledger') return { pageKey: 'explorer_ledger', title: 'SYSTEM LEDGER WINDOWS', gridId: 'explorerLedgerGrid', isDashboard: false };
        if (m === 'records') return { pageKey: 'explorer_records', title: 'RECORDS WINDOWS', gridId: 'explorerRecordsGrid', isDashboard: false };
        if (m === 'cosmic') return { pageKey: 'explorer_cosmic', title: 'COSMIC EVENTS WINDOWS', gridId: 'explorerCosmicGrid', isDashboard: false };
        return { pageKey: 'explorer_live', title: 'EXPLORER WINDOWS', gridId: 'explorerLiveGrid', isDashboard: false };
    }
    if (v === 'fleet') return { pageKey: 'fleet', title: 'FLEET WINDOWS', gridId: 'fleetLayoutGrid', isDashboard: false };
    if (v === 'route') return { pageKey: 'route_plotter', title: 'GALAXY PLOTTER WINDOWS', gridId: 'routePlotterLayoutGrid', isDashboard: false };
    if (v === 'cmdr') return { pageKey: 'cmdr', title: 'CMDR PROFILE WINDOWS', gridId: 'cmdrLayoutGrid', isDashboard: false };
    if (v === 'utility') return { pageKey: 'utility', title: 'UTILITY WINDOWS', gridId: 'utilityLayoutGrid', isDashboard: false };
    return { pageKey: v, title: 'PAGE WINDOWS', gridId: '', isDashboard: false };
}

function loadPageWidgetsState(pageKey) {
    try {
        const raw = JSON.parse(localStorage.getItem(`ed_page_widgets_${pageKey}`));
        if (raw && typeof raw === 'object') return raw;
    } catch (e) {}
    return {};
}

function savePageWidgetsState(pageKey, stateObj) {
    try {
        localStorage.setItem(`ed_page_widgets_${pageKey}`, JSON.stringify(stateObj || {}));
    } catch (e) {}
}

function discoverPagePanels(gridId) {
    const grid = gridId ? document.getElementById(gridId) : document.querySelector('#contentArea .editable-layout-root');
    if (!grid) return [];
    const panels = Array.from(grid.querySelectorAll(':scope > .layout-panel[id]'));
    return panels.map(el => {
        const meta = PAGE_PANEL_META[el.id] || {};
        const hTitleEl = el.querySelector('.hud-title');
        const domTitle = hTitleEl ? String(hTitleEl.textContent || '').replace(/\(\d+.*?\)/g, '').trim() : el.id;
        return {
            id: el.id,
            title: meta.title || domTitle || el.id,
            desc: meta.desc || 'Toggle visibility of this cockpit panel.'
        };
    });
}

function updateDashboardSmartLayoutBadge() {
    const modalLbl = document.getElementById('winModalLayoutLabel');
    if (modalLbl && typeof window.getActiveSmartModeLabel === 'function') {
        const ctx = getActivePageWindowContext();
        modalLbl.innerText = window.getActiveSmartModeLabel(ctx.gridId);
    }
}
window.updateDashboardSmartLayoutBadge = updateDashboardSmartLayoutBadge;

function renderDashboardSubNavBar() {
    if ((window.currentActiveView || 'dashboard') !== 'dashboard') return;
    injectFlightModesStylesOnce();

    const modes = getAllHudFlightModes();
    const activeId = getActiveHudFlightModeId();
    const activeMode = modes.find(m => m.id === activeId) || modes[0];

    const tabsHtml = modes.map(m => {
        const isAct = m.id === activeMode.id;
        const dotHtml = isAct ? `<span class="mode-saved-dot" title="Active HUD Flight Mode"></span>` : '';
        return `<button type="button" class="hud-mode-tab ${isAct ? 'active' : ''}" onclick="applyDashboardFlightMode('${m.id}')" title="Switch HUD to ${dashEsc(m.label)} (${m.widgets.length} windows)">${dotHtml}${dashEsc(m.label)}</button>`;
    }).join('');

    const resetOrDelBtn = !activeMode.builtIn
        ? `<button type="button" class="hud-mode-action-btn is-danger" onclick="resetOrDeleteActiveFlightMode()" title="Delete custom HUD Flight Mode">×</button>`
        : (activeMode.customized
            ? `<button type="button" class="hud-mode-action-btn" onclick="resetOrDeleteActiveFlightMode()" title="Reset ${dashEsc(activeMode.label)} back to default windows">↺</button>`
            : '');

    setSubNavPageActions(`
        <div class="subnav-actions-group" style="flex:1; min-width:0;">
            <div class="hud-mode-strip">
                ${tabsHtml}
                <button type="button" class="hud-mode-action-btn" onclick="openNewFlightModeModal()" title="Save current windows & layout as a new custom HUD Flight Mode tab">+</button>
            </div>
        </div>
        <div class="subnav-actions-group" style="flex-shrink:0;">
            <button id="btnEditFlightModes" type="button" class="hud-mode-action-btn" onclick="openEditFlightModesModal()" title="Rename, reorder or delete Dashboard Flight Mode tabs">✎ EDIT TABS</button>
            <button id="btnCopyFlightMode" type="button" class="hud-mode-action-btn" onclick="openCopyFlightModeModal()" title="Copy current open windows & layout to one, multiple, or ALL Flight Mode tabs">⧉ COPY LAYOUT</button>
            ${resetOrDelBtn}
        </div>
    `);
}
window.renderDashboardSubNavBar = renderDashboardSubNavBar;

function updateContextualWindowsButton() {
    const btn = document.getElementById('btnPageWindows');
    if (!btn) return;
    const ctx = getActivePageWindowContext();
    if (ctx.isDashboard) {
        btn.innerText = `⊞ WINDOWS (${getEnabledWidgetCount()}/${DASHBOARD_WIDGETS.length})`;
        btn.title = 'Toggle Dashboard cockpit panels, presets & smart layout';
        return;
    }
    const panels = discoverPagePanels(ctx.gridId);
    if (panels.length === 0) {
        btn.innerText = '⊞ WINDOWS';
        btn.title = 'Configure active page panels';
        return;
    }
    const saved = loadPageWidgetsState(ctx.pageKey);
    const activeCnt = panels.filter(p => saved[p.id] !== false).length;
    btn.innerText = `⊞ WINDOWS (${activeCnt}/${panels.length})`;
    btn.title = `Toggle visible panels on ${ctx.title}`;
}
window.updateContextualWindowsButton = updateContextualWindowsButton;

function applyActivePageWidgetVisibility(options = {}) {
    const ctx = getActivePageWindowContext();
    if (ctx.isDashboard) {
        applyDashboardWidgetVisibility(options);
        return;
    }
    const grid = ctx.gridId ? document.getElementById(ctx.gridId) : null;
    if (!grid) {
        updateContextualWindowsButton();
        return;
    }
    const panels = discoverPagePanels(ctx.gridId);
    const saved = loadPageWidgetsState(ctx.pageKey);
    panels.forEach(p => {
        const el = document.getElementById(p.id);
        if (!el) return;
        const enabled = saved[p.id] !== false;
        el.classList.toggle('widget-hidden', !enabled);
    });
    if (typeof window.syncExplorerLiveGridSpans === 'function') {
        window.syncExplorerLiveGridSpans();
    }
    if (options.autoArrange && typeof window.autoArrangeActiveLayout === 'function' && typeof window.isSmartAutoArrangeOnToggleEnabled === 'function' && window.isSmartAutoArrangeOnToggleEnabled()) {
        window.autoArrangeActiveLayout({ rootId: ctx.gridId, keepMode: true });
    } else if (grid.classList.contains('custom-layout')) {
        // BUG-040: Give newly revealed non-Dashboard panels clean fallback bounds instead of (0,0) and persist
        let placedNew = false;
        if (typeof placeUnpositionedCustomPanels === 'function') placedNew = !!placeUnpositionedCustomPanels(grid);
        if (typeof updateEditableRootBounds === 'function') updateEditableRootBounds(grid);
        if ((placedNew || options.persistLayout) && typeof saveCurrentPageLayout === 'function') {
            saveCurrentPageLayout(grid, { preserveAutoManaged: false });
        }
    }
    // Trigger resize on any newly revealed 3D Orrery canvas
    if (window.edOrreryInstances) {
        requestAnimationFrame(() => {
            Object.values(window.edOrreryInstances).forEach(inst => {
                if (inst && typeof inst.resize === 'function') inst.resize();
            });
        });
    }
    updateContextualWindowsButton();
}
window.applyActivePageWidgetVisibility = applyActivePageWidgetVisibility;

function setSubNavPageActions(html = '') {
    const content = String(html || '').trim();
    const box = document.getElementById('subNavPageActions');
    const bar = document.getElementById('globalContextBar');
    if (box) box.innerHTML = content;
    if (bar) bar.classList.toggle('is-empty', content.length === 0);
}
window.setSubNavPageActions = setSubNavPageActions;

function dashEsc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function dashIcon(name, title = '', extraStyle = '') {
    if (typeof window.edHudIcon === 'function') {
        return window.edHudIcon(name, title, extraStyle);
    }
    return '';
}

function dashSigIcon(name, title = '', extraStyle = '') {
    if (typeof window.edSignalIcon === 'function') {
        return window.edSignalIcon(name, title, extraStyle);
    }
    return dashIcon(name, title, extraStyle);
}

function dashSigBadge(iconName, countText, labelText, color, title = '') {
    if (typeof window.edRenderSignalBadge === 'function') {
        return window.edRenderSignalBadge(iconName, countText, labelText, color, title);
    }
    const ico = iconName ? dashIcon(iconName) : '';
    return `<span class="exp-sig-pill" style="color:${color};" title="${dashEsc(title)}">${ico}<span>${dashEsc(labelText)}</span></span>`;
}

function dashFmtCR(num) {
    const n = Number(num || 0);
    if (n >= 1000000000) return `${(n / 1000000000).toFixed(2)}B`;
    if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return `${Math.round(n).toLocaleString()}`;
}

function dashFmtCountdown(expiresAt) {
    if (!expiresAt) return '';
    const diffSec = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
    if (diffSec <= 0) return 'EXPIRED';
    const m = Math.floor(diffSec / 60);
    const s = diffSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function dashRenderStarSquare(starClass, precomputed) {
    let cat = precomputed;
    if (!cat) {
        const raw = String(starClass || '').trim().toUpperCase();
        const primary = raw.split('_')[0];
        if (['O', 'B', 'A', 'F', 'G', 'K', 'M'].includes(primary)) cat = 'scoop';
        else if (primary === 'N' || primary === 'D' || /^D[A-Z0-9]*$/.test(primary)) cat = 'boost';
        else cat = 'nonscoop';
    }
    if (cat === 'scoop') {
        return `<span title="Scoopable Star" style="display:inline-block; width:9px; height:9px; margin-right:5px; vertical-align:middle; background:#00ff66; box-shadow:0 0 4px rgba(0,255,102,0.7);"></span>`;
    }
    if (cat === 'boost') {
        return `<span title="FSD Supercharge Boost Star" style="display:inline-block; width:9px; height:9px; margin-right:5px; vertical-align:middle; background:#00d1ff; box-shadow:0 0 5px rgba(0,209,255,0.8);"></span>`;
    }
    return `<span title="Non-Scoopable Star" style="display:inline-block; width:9px; height:9px; margin-right:5px; vertical-align:middle; background:#ff3333; box-shadow:0 0 4px rgba(255,51,51,0.7);"></span>`;
}

function dashIsAtmoLandable(b) {
    if (!b || b.bodyType === 'Star') return false;
    if (b.hasAtmoLandable !== undefined) return !!b.hasAtmoLandable;
    return !!b.landable && !!b.atmosphere && !/^(none|no atmosphere)$/i.test(String(b.atmosphere).trim());
}

function dashIsDisembarkBlocked(b) {
    if (!b || b.bodyType === 'Star' || !b.landable) return false;
    if (b.disembarkBlocked !== undefined) return !!b.disembarkBlocked;
    return Number(b.gravityG || 0) >= 2.7;
}

function dashIsNightSideRequired(b) {
    if (!b || b.bodyType === 'Star' || !b.landable) return false;
    if (dashIsDisembarkBlocked(b)) return false;
    if (b.nightSideRequired !== undefined) return !!b.nightSideRequired;
    return Number(b.tempK || 0) > 800;
}

function dashCanBodyHaveFirstFootfall(b, isPopulated = false) {
    if (!b || b.bodyType === 'Star') return false;
    if (isPopulated || b.isPopulated) return false;
    if (b.canFirstFootfall !== undefined) return !!b.canFirstFootfall;
    if (!b.landable) return false;
    if (dashIsDisembarkBlocked(b)) return false;
    return true;
}

function toggleMiniExoAccordion(accKey, curOpen) {
    window._dashMiniExoOpen = window._dashMiniExoOpen || {};
    window._dashMiniExoOpen[accKey] = curOpen !== undefined ? !curOpen : !window._dashMiniExoOpen[accKey];
    if (typeof updateDashboardMiniWidgets === 'function' && typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        window.updateDashboardMiniWidgets(latestTelemetryPayload);
    }
}
window.toggleMiniExoAccordion = toggleMiniExoAccordion;

function switchMiniExplorerTab(tabName) {
    const valid = ['all', 'toscan', 'high', 'bio'];
    const mapped = tabName === 'carto' ? 'all' : (tabName === 'exobio' ? 'bio' : tabName);
    window.miniExplorerTab = valid.includes(mapped) ? mapped : 'all';
    document.querySelectorAll('.mini-exp-tab').forEach(tab => {
        tab.classList.toggle('active-tab', tab.dataset.tab === window.miniExplorerTab);
    });
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        window.updateDashboardMiniWidgets(latestTelemetryPayload);
    }
}

function selectDashCartoBody(encodedKey, focusMap = false) {
    const key = decodeURIComponent(encodedKey || '');
    if (!key) return;
    window.explorerSelectedLiveBodyKey = key;
    if (focusMap && typeof window.focusOrreryBody === 'function') {
        window.focusOrreryBody('dashOrreryMount', key);
    } else if (typeof window.selectOrreryBody === 'function') {
        window.selectOrreryBody('dashOrreryMount', key);
    }
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        window.updateDashboardMiniWidgets(latestTelemetryPayload);
    }
}
window.selectDashCartoBody = selectDashCartoBody;

// --- TARGET LAT / LON WAYPOINT HELPERS FOR VARIOMETER WINDOW ---
function loadVariometerTargetCoords() {
    try {
        const raw = JSON.parse(localStorage.getItem('ed_vario_target_coords'));
        if (raw && raw.lat !== '' && raw.lon !== '' && !Number.isNaN(Number(raw.lat)) && !Number.isNaN(Number(raw.lon))) {
            return { lat: Number(raw.lat), lon: Number(raw.lon) };
        }
    } catch (e) {}
    return null;
}
window.varioTargetCoords = loadVariometerTargetCoords();

function setVariometerTargetCoords() {
    const latEl = document.getElementById('varioTargetLatInput');
    const lonEl = document.getElementById('varioTargetLonInput');
    if (!latEl || !lonEl) return;
    const lat = parseFloat(String(latEl.value || '').replace(',', '.'));
    const lon = parseFloat(String(lonEl.value || '').replace(',', '.'));
    if (Number.isNaN(lat) || Number.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return;
    window.varioTargetCoords = { lat, lon };
    try { localStorage.setItem('ed_vario_target_coords', JSON.stringify(window.varioTargetCoords)); } catch (e) {}
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        updateVariometerPanel(latestTelemetryPayload, window._edLiveSurfaceMotion || null);
    }
}
window.setVariometerTargetCoords = setVariometerTargetCoords;

function clearVariometerTargetCoords() {
    window.varioTargetCoords = null;
    try { localStorage.removeItem('ed_vario_target_coords'); } catch (e) {}
    const latEl = document.getElementById('varioTargetLatInput');
    const lonEl = document.getElementById('varioTargetLonInput');
    if (latEl) latEl.value = '';
    if (lonEl) lonEl.value = '';
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        updateVariometerPanel(latestTelemetryPayload, window._edLiveSurfaceMotion || null);
    }
}
window.clearVariometerTargetCoords = clearVariometerTargetCoords;

function applyDashboardWidgetVisibility(options = {}) {
    const grid = document.getElementById('liveDashboardGrid');
    if (!grid) {
        updateContextualWindowsButton();
        return;
    }

    const wantSmartAuto = !!options.autoArrange
        && grid.style.display !== 'none'
        && typeof window.autoArrangeActiveLayout === 'function'
        && (options.forceAutoArrange || (typeof window.isSmartAutoArrangeOnToggleEnabled === 'function' && window.isSmartAutoArrangeOnToggleEnabled()));

    DASHBOARD_WIDGETS.forEach(w => {
        const el = document.getElementById(w.id);
        if (!el) return;
        const enabled = !!dashWidgetsState[w.id];
        el.classList.toggle('widget-hidden', !enabled);
    });

    if (wantSmartAuto) {
        window.autoArrangeActiveLayout({
            rootId: 'liveDashboardGrid',
            keepMode: true,
            skipFlightModeSync: !!options.skipFlightModeSync
        });
        updateContextualWindowsButton();
        return;
    }

    const isCustom = grid.classList.contains('custom-layout');
    if (isCustom) {
        let placedNew = false;
        if (typeof placeUnpositionedCustomPanels === 'function') {
            placedNew = !!placeUnpositionedCustomPanels(grid);
        }
        if (typeof updateEditableRootBounds === 'function') updateEditableRootBounds(grid);
        if ((options.persistLayout === true || (placedNew && options.persistLayout !== false)) && typeof saveCurrentPageLayout === 'function') {
            saveCurrentPageLayout(grid, { preserveAutoManaged: false, skipFlightModeSync: !!options.skipFlightModeSync });
        }
    }

    if (dashWidgetsState.panelOrrery && window.edOrreryInstances && window.edOrreryInstances.dashOrreryMount) {
        requestAnimationFrame(() => window.edOrreryInstances.dashOrreryMount.resize());
    }

    updateContextualWindowsButton();
    updateDashboardSmartLayoutBadge();
}

function openActivePageWindowsModal() {
    let overlay = document.getElementById('dashWindowsOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'dashWindowsOverlay';
        overlay.className = 'holo-overlay';
        overlay.style.zIndex = '3400';
        overlay.style.pointerEvents = 'auto';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeDashboardWindowsModal();
        });
        document.body.appendChild(overlay);
    }
    overlay.style.display = 'flex';
    renderActivePageWindowsModal();
}
window.openActivePageWindowsModal = openActivePageWindowsModal;

function openDashboardWindowsModal() {
    openActivePageWindowsModal();
}

function closeDashboardWindowsModal() {
    const overlay = document.getElementById('dashWindowsOverlay');
    if (overlay) overlay.style.display = 'none';
}
window.closeDashboardWindowsModal = closeDashboardWindowsModal;

function toggleDashboardWidget(widgetId, checked) {
    dashWidgetsState[widgetId] = !!checked;
    saveDashboardWidgetsState();
    applyDashboardWidgetVisibility({ autoArrange: false, persistLayout: true });
    if (!window.ED_POPOUT_MODE) {
        saveCurrentLayoutToActiveFlightMode(null, true);
    }
    renderActivePageWindowsModal();
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        window.updateDashboardMiniWidgets(latestTelemetryPayload);
    }
}

function applyDashboardWidgetPreset(presetKey) {
    const activeIds = new Set(DASHBOARD_WIDGET_PRESETS[presetKey] || DASHBOARD_WIDGET_PRESETS.default);
    DASHBOARD_WIDGETS.forEach(w => {
        dashWidgetsState[w.id] = activeIds.has(w.id);
    });
    saveDashboardWidgetsState();
    applyDashboardWidgetVisibility({ autoArrange: false, persistLayout: true });
    if (!window.ED_POPOUT_MODE) {
        saveCurrentLayoutToActiveFlightMode(null, true);
    }
    renderActivePageWindowsModal();
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        window.updateDashboardMiniWidgets(latestTelemetryPayload);
    }
}

function toggleGenericPageWidget(pageKey, panelId, checked) {
    const saved = loadPageWidgetsState(pageKey);
    saved[panelId] = !!checked;
    savePageWidgetsState(pageKey, saved);
    applyActivePageWidgetVisibility({ autoArrange: false, persistLayout: true });
    renderActivePageWindowsModal();
}
window.toggleGenericPageWidget = toggleGenericPageWidget;

function showAllGenericPageWidgets(pageKey, gridId) {
    const panels = discoverPagePanels(gridId);
    const next = {};
    panels.forEach(p => { next[p.id] = true; });
    savePageWidgetsState(pageKey, next);
    applyActivePageWidgetVisibility({ autoArrange: false, persistLayout: true });
    renderActivePageWindowsModal();
}
window.showAllGenericPageWidgets = showAllGenericPageWidgets;

function onToggleSmartAutoArrangeSetting(checked) {
    if (typeof window.setSmartAutoArrangeOnToggle === 'function') {
        window.setSmartAutoArrangeOnToggle(!!checked);
    }
}
window.onToggleSmartAutoArrangeSetting = onToggleSmartAutoArrangeSetting;

function renderActivePageWindowsModal() {
    const overlay = document.getElementById('dashWindowsOverlay');
    if (!overlay) return;

    const ctx = getActivePageWindowContext();
    const smartToolbarHtml = '';

    if (ctx.isDashboard) {
        const renderGroup = (groupName) => DASHBOARD_WIDGETS
            .filter(w => w.group === groupName)
            .map(w => {
                const on = !!dashWidgetsState[w.id];
                const typeTag = String(w.archetype || 'wide').toUpperCase();
                return `
                    <label class="widget-toggle-item ${on ? 'active' : ''}">
                        <input type="checkbox" ${on ? 'checked' : ''} onchange="toggleDashboardWidget('${w.id}', this.checked)">
                        <div>
                            <div class="widget-toggle-title">${w.title} <span style="font-size:9.5px; color:#7789a0; font-weight:normal; margin-left:4px;">[${typeTag}]</span></div>
                            <div class="widget-toggle-desc">${w.desc}</div>
                        </div>
                    </label>
                `;
            }).join('');

        overlay.innerHTML = `
            <div class="card windows-modal-card" style="margin:0; max-height:86vh; display:flex; flex-direction:column;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-highlight); padding-bottom:10px; margin-bottom:12px; flex-shrink:0;">
                    <div>
                        <h2 style="margin:0; color:var(--ed-highlight); font-size:16px; letter-spacing:2px;">⊞ DASHBOARD WINDOWS</h2>
                        <div style="font-size:12px; color:#9bb0c9; margin-top:2px;">Toggle active cockpit panels and optional windows. Use <b>EDIT LAYOUT</b> in the top bar to drag, resize, and save your exact arrangement.</div>
                    </div>
                    <button class="btn btn-danger btn-small" onclick="closeDashboardWindowsModal()">X</button>
                </div>

                <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center; margin-bottom:10px; flex-shrink:0;">
                    <span style="font-size:11px; color:#9bb0c9; letter-spacing:1px; margin-right:2px;">FLIGHT MODES:</span>
                    ${getAllHudFlightModes().map(m => {
                        const isAct = m.id === getActiveHudFlightModeId();
                        return `<button class="btn ${isAct ? '' : 'btn-outline'} btn-small" style="padding:2px 8px; font-size:10.5px;" onclick="applyDashboardFlightMode('${m.id}')">${dashEsc(m.label)}</button>`;
                    }).join('')}
                    <button class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10.5px;" onclick="applyDashboardWidgetPreset('all')">SHOW ALL (${DASHBOARD_WIDGETS.length})</button>
                </div>

                ${smartToolbarHtml}

                <div style="overflow-y:auto; flex:1; padding-right:4px;">
                    ${DASHBOARD_WIDGET_GROUPS.map((grp, gi) => {
                        const grpItems = DASHBOARD_WIDGETS.filter(w => w.group === grp.key);
                        const onCnt = grpItems.filter(w => !!dashWidgetsState[w.id]).length;
                        return `
                            <div class="settings-section-label" style="display:flex; justify-content:space-between; align-items:center;">
                                <span>${grp.title}</span>
                                <span style="color:${onCnt > 0 ? 'var(--ed-highlight)' : '#6b7c93'}; font-size:10px;">${onCnt}/${grpItems.length}</span>
                            </div>
                            <div class="widget-toggle-grid" style="margin-bottom:${gi === DASHBOARD_WIDGET_GROUPS.length - 1 ? '4px' : '14px'};">${renderGroup(grp.key)}</div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
        return;
    }

    const panels = discoverPagePanels(ctx.gridId);
    const saved = loadPageWidgetsState(ctx.pageKey);
    const listHtml = panels.length > 0
        ? panels.map(p => {
            const on = saved[p.id] !== false;
            return `
                <label class="widget-toggle-item ${on ? 'active' : ''}">
                    <input type="checkbox" ${on ? 'checked' : ''} onchange="toggleGenericPageWidget('${ctx.pageKey}', '${p.id}', this.checked)">
                    <div>
                        <div class="widget-toggle-title">${dashEsc(p.title)}</div>
                        <div class="widget-toggle-desc">${dashEsc(p.desc)}</div>
                    </div>
                </label>
            `;
        }).join('')
        : `<div style="color:#8fa3bc; padding:14px; font-style:italic;">No configurable panels found on this view yet.</div>`;

    overlay.innerHTML = `
        <div class="card windows-modal-card" style="margin:0; max-height:86vh; display:flex; flex-direction:column;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-highlight); padding-bottom:10px; margin-bottom:12px; flex-shrink:0;">
                <div>
                    <h2 style="margin:0; color:var(--ed-highlight); font-size:16px; letter-spacing:2px;">⊞ ${dashEsc(ctx.title)}</h2>
                    <div style="font-size:12px; color:#9bb0c9; margin-top:2px;">Show or hide panels on this view. Use <b>EDIT LAYOUT</b> in the top bar to drag, resize, and save your exact arrangement.</div>
                </div>
                <button class="btn btn-danger btn-small" onclick="closeDashboardWindowsModal()">X</button>
            </div>

            ${panels.length > 0 ? `
                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px; flex-shrink:0;">
                    <button class="btn btn-outline btn-small" onclick="showAllGenericPageWidgets('${ctx.pageKey}', '${ctx.gridId}')">SHOW ALL (${panels.length})</button>
                </div>
                ${smartToolbarHtml}
            ` : ''}

            <div style="overflow-y:auto; flex:1; padding-right:4px;">
                <div class="widget-toggle-grid">${listHtml}</div>
            </div>
        </div>
    `;
}

// --- DEDICATED DASHBOARD VARIOMETER / SURFACE FLIGHT PANEL ---
function dashBearingDeg(lat1, lon1, lat2, lon2) {
    const toRad = d => (d * Math.PI) / 180;
    const p1 = toRad(lat1), p2 = toRad(lat2), dLon = toRad(lon2 - lon1);
    const y = Math.sin(dLon) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon);
    return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
}

function dashHaversineM(lat1, lon1, lat2, lon2, radiusMeters) {
    const toRad = d => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * radiusMeters * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function dashRenderBioThreePips(samples, isDone) {
    const cnt = isDone ? 3 : Math.max(0, Math.min(3, Number(samples || 0)));
    return [1, 2, 3].map(n => {
        const filled = n <= cnt;
        const bg = isDone ? 'var(--ed-green)' : (filled ? 'var(--ed-highlight)' : 'rgba(0,0,0,0.55)');
        const border = isDone ? 'var(--ed-green)' : (filled ? 'var(--ed-highlight)' : 'var(--ed-border)');
        return `<span style="display:inline-block; width:13px; height:6px; margin-left:2px; background:${bg}; border:1px solid ${border};"></span>`;
    }).join('');
}

function dashBuildBioRadarSvg(item, liveHdg, size = 140) {
    const cx = size * 0.5, cy = size * 0.5;
    const outerR = Math.round(size * 0.43);
    const divR = Math.round(size * 0.29);
    const minReq = Math.max(1, Number(item.minDistanceM || 500));
    const hasHdg = liveHdg !== null && liveHdg !== undefined && !Number.isNaN(Number(liveHdg));
    const hdg = hasHdg ? (((Number(liveHdg) % 360) + 360) % 360) : 0;
    const pts = Array.isArray(item.points) ? item.points : [];

    const cardHtml = [
        { lbl: 'N', deg: 0, col: '#ff7100' },
        { lbl: 'E', deg: 90, col: '#8fa3bc' },
        { lbl: 'S', deg: 180, col: '#8fa3bc' },
        { lbl: 'W', deg: 270, col: '#8fa3bc' }
    ].map(c => {
        const relRad = ((c.deg - hdg) - 90) * (Math.PI / 180);
        return `<text x="${(cx + Math.cos(relRad) * (outerR - 7)).toFixed(1)}" y="${(cy + Math.sin(relRad) * (outerR - 7)).toFixed(1)}" fill="${c.col}" font-family="monospace" font-size="9" font-weight="bold" text-anchor="middle" dominant-baseline="central">${c.lbl}</text>`;
    }).join('');

    const markersHtml = pts.map(pt => {
        const relRad = ((Number(pt.bearingDeg || 0) - hdg) - 90) * (Math.PI / 180);
        const rPx = Math.min(outerR - 11, Math.min(1.42, Number(pt.distM || 0) / minReq) * divR);
        const px = cx + Math.cos(relRad) * rPx, py = cy + Math.sin(relRad) * rPx;
        const mCol = Number(pt.distM || 0) >= minReq ? '#00ff66' : '#ff5a36';
        return `
            <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${mCol}" stroke-opacity="0.52" stroke-width="1.15" stroke-dasharray="2.5,2"/>
            <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5.5" fill="rgba(5,10,18,0.92)" stroke="${mCol}" stroke-width="1.5"/>
            <text x="${px.toFixed(1)}" y="${py.toFixed(1)}" fill="${mCol}" font-family="monospace" font-size="7.5" font-weight="bold" text-anchor="middle" dominant-baseline="central">S${pt.idx}</text>
        `;
    }).join('');

    const ringCol = item.ready ? '#00ff66' : '#00d1ff';
    return `
        <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="flex-shrink:0; background:radial-gradient(circle, rgba(0,209,255,0.09) 0%, rgba(4,8,15,0.94) 76%); border:1px solid rgba(0,209,255,0.32); border-radius:2px;">
            <circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="rgba(140,172,208,0.36)" stroke-width="1"/>
            <circle cx="${cx}" cy="${cy}" r="${divR}" fill="${item.ready ? 'rgba(0,255,102,0.07)' : 'rgba(255,90,54,0.06)'}" stroke="${ringCol}" stroke-width="1.35" stroke-dasharray="3.5,2.5"/>
            <line x1="${cx}" y1="${cy - outerR}" x2="${cx}" y2="${cy - outerR + 5}" stroke="#ffffff" stroke-width="1.5"/>
            ${cardHtml}
            ${markersHtml}
            <polygon points="${cx},${cy - 6} ${cx - 4.2},${cy + 4.4} ${cx},${cy + 1.8} ${cx + 4.2},${cy + 4.4}" fill="${ringCol}" stroke="#04101a" stroke-width="0.6"/>
        </svg>
    `;
}

function dashBuildBioRadarCardsHtml(distList, hdgDeg, svgSize = 140) {
    if (!Array.isArray(distList) || distList.length === 0) return '';
    return distList.map(d => {
        const minReq = Math.max(1, Number(d.minDistanceM || 500));
        const curD = d.currentDistM;
        const pct = curD !== null ? Math.min(100, Math.round((curD / minReq) * 100)) : 0;
        const remainM = curD !== null ? Math.max(0, minReq - curD) : minReq;
        const col = d.ready ? 'var(--ed-green)' : 'var(--ed-highlight)';
        const rawHdg = hdgDeg !== null ? hdgDeg : (d.headingDeg ?? null);
        const normHdg = (rawHdg !== null && !Number.isNaN(Number(rawHdg))) ? (((Math.round(Number(rawHdg)) % 360) + 360) % 360) : null;
        const pts = Array.isArray(d.points) ? d.points : [];
        const ptLines = pts.length > 0
            ? pts.map(pt => {
                const pCol = pt.distM >= minReq ? 'var(--ed-green)' : 'var(--ed-orange)';
                const brgNorm = ((Math.round(Number(pt.bearingDeg || 0)) % 360) + 360) % 360;
                return `<div style="display:flex; justify-content:space-between; font-size:10.5px; color:#9bb0c9;">
                    <span>Sample #${pt.idx}</span>
                    <span style="color:${pCol}; font-weight:bold;">${pt.distM}m · ${String(brgNorm).padStart(3, '0')}°</span>
                </div>`;
            }).join('')
            : `<div style="font-size:10px; color:#7789a0;">Move on surface to lock GPS coordinates.</div>`;

        return `
            <div style="display:flex; gap:11px; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.54); border:1px solid ${d.ready ? 'rgba(0,255,102,0.52)' : 'rgba(0,209,255,0.34)'}; border-left:3px solid ${col}; margin-bottom:6px;">
                ${dashBuildBioRadarSvg(d, normHdg, svgSize)}
                <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:5px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <span style="color:#fff; font-weight:bold; font-size:12.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc(d.species)}</span>
                        <div style="flex-shrink:0;">${dashRenderBioThreePips(d.samples, d.samples >= 3)}</div>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px;">
                        <span style="color:${col}; font-weight:bold;">${d.ready ? `✓ READY (${curD}m)` : (curD !== null ? `${curD}m / ${minReq}m (${remainM}m left)` : `Min ${minReq}m`)}</span>
                        <span style="color:#8fa3bc; font-size:10px;">${normHdg !== null ? `HDG ${String(normHdg).padStart(3, '0')}°` : 'N-UP'}</span>
                    </div>
                    <div class="ed-bar-track" style="height:6px;"><div class="ed-bar-fill" style="width:${pct}%; background:${col};"></div></div>
                    <div style="display:flex; flex-direction:column; gap:3px; margin-top:2px; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.08);">${ptLines}</div>
                </div>
            </div>
        `;
    }).join('');
}

function toggleSurfaceOpsRadarOverride() {
    window._surfaceOpsShowVsiOverride = !window._surfaceOpsShowVsiOverride;
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        updateVariometerPanel(latestTelemetryPayload, window._edLiveSurfaceMotion || null);
    }
}
window.toggleSurfaceOpsRadarOverride = toggleSurfaceOpsRadarOverride;

function updateVariometerPanel(payload, motion = null) {
    if (!dashWidgetsState.panelVariometer) return;
    const badgeEl = document.getElementById('varioStatusBadge');
    const toggleBtn = document.getElementById('varioViewToggleBtn');
    const bodyEl = document.getElementById('varioDynamicBody');
    if (!bodyEl) return;

    const st = (payload && payload.status) || {};
    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const exp = (payload && payload.explorer) || (typeof window.latestExplorerData !== 'undefined' ? window.latestExplorerData : {});
    const flags = Number(st.Flags || 0);
    const flags2 = Number(st.Flags2 || 0);

    const onFoot = (flags2 & 1) !== 0;
    const inMainShip = (flags & 16777216) !== 0;
    const inSlv = !onFoot && !inMainShip && ((flags2 & 4194304) !== 0);
    const inSrv = !onFoot && !inMainShip && !inSlv && ((flags & 67108864) !== 0);
    const hasLatLon = ((flags & 2097152) !== 0) && st.Latitude !== undefined && st.Longitude !== undefined;
    const landed = (flags & 2) !== 0;
    const distList = Array.isArray(window.edExobioDistanceState) ? window.edExobioDistanceState : [];
    const hasBioRadar = distList.length > 0;

    if (!hasBioRadar) {
        window._surfaceOpsShowVsiOverride = false;
    }

    const showFullRadar = hasBioRadar && !window._surfaceOpsShowVsiOverride;

    if (toggleBtn) {
        if (hasBioRadar && hasLatLon) {
            toggleBtn.style.display = 'inline-block';
            toggleBtn.innerText = showFullRadar ? (inSrv ? 'SRV' : (onFoot ? 'SUIT' : 'VSI')) : 'RADAR';
            toggleBtn.title = showFullRadar ? 'Switch to flight VSI / surface telemetry' : 'Switch back to Bio-Radar';
        } else {
            toggleBtn.style.display = 'none';
        }
    }

    if (badgeEl) {
        if (onFoot && hasBioRadar) {
            badgeEl.className = 'ed-badge ok';
            badgeEl.innerText = 'ON FOOT · RADAR';
        } else if (onFoot) {
            badgeEl.className = 'ed-badge info';
            badgeEl.innerText = 'ON FOOT';
        } else if (inSlv && hasBioRadar) {
            badgeEl.className = 'ed-badge ok';
            badgeEl.innerText = 'SLV · BIO-RADAR';
        } else if (inSlv && landed) {
            badgeEl.className = 'ed-badge ok';
            badgeEl.innerText = 'SLV LANDED';
        } else if (inSlv) {
            badgeEl.className = 'ed-badge info';
            badgeEl.innerText = 'IN SLV';
        } else if (inSrv && hasBioRadar) {
            badgeEl.className = 'ed-badge ok';
            badgeEl.innerText = 'SRV · BIO-RADAR';
        } else if (inSrv) {
            badgeEl.className = 'ed-badge ok';
            badgeEl.innerText = 'IN SRV';
        } else if (landed && hasBioRadar) {
            badgeEl.className = 'ed-badge ok';
            badgeEl.innerText = 'LANDED · RADAR';
        } else if (landed) {
            badgeEl.className = 'ed-badge ok';
            badgeEl.innerText = 'LANDED';
        } else if (hasLatLon && hasBioRadar) {
            badgeEl.className = 'ed-badge warn';
            badgeEl.innerText = 'FLIGHT · RADAR';
        } else if (hasLatLon) {
            badgeEl.className = 'ed-badge warn';
            badgeEl.innerText = 'SURFACE FLIGHT';
        } else if (hasBioRadar) {
            badgeEl.className = 'ed-badge ok';
            badgeEl.innerText = 'BIO-RADAR';
        } else {
            badgeEl.className = 'ed-badge info';
            badgeEl.innerText = 'ORBIT / STANDBY';
        }
    }

    if (!hasLatLon && !hasBioRadar) {
        delete bodyEl.dataset.varioViewMode;
        dashSetHtmlPreserveScroll(bodyEl, `
            <div style="text-align:center; padding:16px 8px; color:#7789a0; font-family:monospace; font-size:11.5px;">
                <div style="color:#9bb0c9; font-weight:bold; letter-spacing:1.2px; margin-bottom:4px;">STANDBY — ORBIT / DEEP SPACE</div>
                <div>Vertical VSI variometer, surface telemetry &amp; Exobiology Bio-Radar activate automatically on planetary approach.</div>
            </div>
        `);
        return;
    }

    const bodies = Array.isArray(exp && exp.bodies) ? exp.bodies : [];
    const curBodyName = String(st.BodyName || j.currentBody?.bodyName || '').trim();
    const matchedBody = bodies.find(b =>
        String(b.name || '').toLowerCase() === curBodyName.toLowerCase() ||
        String(b.shortName || '').toLowerCase() === curBodyName.toLowerCase()
    ) || null;

    const gravG = (st.Gravity !== undefined && Number(st.Gravity) > 0)
        ? Number(st.Gravity)
        : (matchedBody && matchedBody.gravityG ? Number(matchedBody.gravityG) : 0);
    const tempK = (st.Temperature !== undefined && Number(st.Temperature) > 0)
        ? Math.round(Number(st.Temperature))
        : (matchedBody && matchedBody.tempK ? Math.round(matchedBody.tempK) : 0);
    const hdgDeg = (st.Heading !== undefined && !Number.isNaN(Number(st.Heading)))
        ? (((Math.round(Number(st.Heading)) % 360) + 360) % 360)
        : null;

    if (!hasLatLon && hasBioRadar) {
        delete bodyEl.dataset.varioViewMode;
        dashSetHtmlPreserveScroll(bodyEl, dashBuildBioRadarCardsHtml(distList, hdgDeg, 140));
        return;
    }

    const curLat = Number(st.Latitude);
    const curLon = Number(st.Longitude);
    const curAlt = Number(st.Altitude || 0);
    const curHdg = hdgDeg !== null ? hdgDeg : 0;
    const radius = Number(st.PlanetRadius || 1000000);
    const mot = motion || window._edLiveSurfaceMotion || { gndSpeed: 0, vertSpeed: 0 };
    const gndSpeed = Number(mot.gndSpeed || 0);
    const vertSpeed = Number(mot.vertSpeed || 0);
    const gravCol = gravG >= 2.7 ? 'var(--ed-red)' : (gravG >= 1.5 ? 'var(--ed-warning)' : 'var(--ed-green)');
    const noDisembark = (gravG >= 2.7) || (tempK > 800);

    const srvFuelNum = st.Fuel
        ? (Number(st.Fuel.FuelMain || 0) > 0 ? Number(st.Fuel.FuelMain) : Number(st.Fuel.FuelReservoir || 0))
        : null;
    const cargoVal = st.Cargo !== undefined ? Number(st.Cargo) : null;
    const o2Pct = st.Oxygen !== undefined ? Math.round(Number(st.Oxygen) * 100) : null;

    const fmtSpd = (v) => v >= 1000 ? `${(v / 1000).toFixed(1)}km/s` : `${Math.round(v)}m/s`;
    const fmtAlt = (a) => a >= 100000 ? `${(a / 1000).toFixed(1)}km` : `${Math.round(a).toLocaleString()}m`;
    const setT = (id, txt) => { const el = document.getElementById(id); if (el && el.textContent !== txt) el.textContent = txt; };

    const modeExtraTxt = onFoot
        ? (o2Pct !== null ? `O2 ${o2Pct}%` : '')
        : (inSlv
            ? `SLV ${srvFuelNum !== null ? srvFuelNum.toFixed(2) : '—'}T`
            : (inSrv ? `SRV ${srvFuelNum !== null ? srvFuelNum.toFixed(2) : '—'}T${cargoVal !== null ? ` · Cargo ${cargoVal}T` : ''}` : ''));

    const noFootTag = gravG >= 2.7
        ? ` <span style="padding:0 4px; border:1px solid var(--ed-red); color:var(--ed-red); background:rgba(255,46,46,0.16); font-size:9px; font-weight:bold; margin-left:4px;" title="Cannot disembark on foot (>= 2.70 G) — SRV Codex scan only">NO FOOT</span>`
        : (tempK > 800
            ? ` <span style="padding:0 4px; border:1px solid var(--ed-warning); color:var(--ed-warning); background:rgba(255,196,40,0.16); font-size:9px; font-weight:bold; margin-left:4px;" title="Extreme heat (> 800 K) — Disembark on night/shadow side only">◐ NIGHT SIDE</span>`
            : '');

    const headerStripHtml = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; background:rgba(0,209,255,0.06); border:1px solid ${noDisembark ? 'rgba(255,51,51,0.45)' : 'rgba(0,209,255,0.18)'}; margin-bottom:6px; font-size:10.5px; flex-wrap:wrap;">
            <span style="color:#fff; font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc(curBodyName || 'SURFACE')}${noFootTag}</span>
            <span style="flex-shrink:0;">
                <b style="color:${gravCol};">${gravG > 0 ? `${gravG.toFixed(2)} G` : '— G'}</b>
                ${tempK > 0 ? ` · <span style="color:${tempK > 800 ? 'var(--ed-red)' : '#d6e6f5'};">${tempK}K</span>` : ''}
                ${modeExtraTxt ? ` · <span style="color:var(--ed-orange);">${modeExtraTxt}</span>` : ''}
            </span>
        </div>
    `;

    let targetNavHtml = '';
    const tgt = window.varioTargetCoords;
    if (tgt && !Number.isNaN(tgt.lat) && !Number.isNaN(tgt.lon)) {
        const distM = dashHaversineM(curLat, curLon, tgt.lat, tgt.lon, radius);
        const brg = ((Math.round(dashBearingDeg(curLat, curLon, tgt.lat, tgt.lon)) % 360) + 360) % 360;
        const distStr = distM >= 1000 ? `${(distM / 1000).toFixed(2)} km` : `${Math.round(distM)} m`;
        const relDeg = ((brg - curHdg) + 540) % 360 - 180;
        const aligned = Math.abs(relDeg) <= 8;
        const navCol = distM < 250 ? 'var(--ed-green)' : (aligned ? 'var(--ed-highlight)' : 'var(--ed-orange)');
        targetNavHtml = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:5px 8px; background:rgba(0,209,255,0.08); border:1px solid ${navCol}; margin-top:5px; font-size:11px;">
                <span style="color:#d6e6f5;">TARGET <b style="color:${navCol};">FLY ${String(brg).padStart(3, '0')}°</b></span>
                <span style="color:${navCol}; font-weight:bold;">${distStr}${aligned ? ' · ON HDG' : ''}</span>
            </div>
        `;
    }

    if (showFullRadar) {
        const radarSig = distList.map(d => `${d.bodyId ?? ''}|${d.species || ''}|${d.samples || 0}|${(d.points || []).length}`).join(';;');
        const stripKind = onFoot ? 'foot' : 'flight';
        const needMount = bodyEl.dataset.varioViewMode !== 'bio_radar'
            || bodyEl.dataset.bioRadarSig !== radarSig
            || bodyEl.dataset.bioRadarStrip !== stripKind
            || !document.getElementById('bioRadarCardsSlot');

        const size = 140;
        const cx = 70, cy = 70, outerR = 60, divR = 41;
        const cardDefs = [
            { lbl: 'N', x: 70, y: 17, col: '#ff7100' },
            { lbl: 'E', x: 123, y: 70, col: '#8fa3bc' },
            { lbl: 'S', x: 70, y: 123, col: '#8fa3bc' },
            { lbl: 'W', x: 17, y: 70, col: '#8fa3bc' }
        ];

        if (needMount) {
            const cardsSkeleton = distList.map((d, idx) => {
                const pts = Array.isArray(d.points) ? d.points : [];
                const cardSvgTexts = cardDefs.map(c =>
                    `<text id="bioCardLbl_${idx}_${c.lbl}" x="${c.x}" y="${c.y}" fill="${c.col}" font-family="monospace" font-size="9" font-weight="bold" text-anchor="middle" dominant-baseline="central" style="transform-box:view-box; transform-origin:${c.x}px ${c.y}px; transition:transform 0.28s cubic-bezier(0.22,1,0.36,1);">${c.lbl}</text>`
                ).join('');
                const ptMarkersSvg = pts.map((pt, pIdx) => `
                    <line id="bioPtLine_${idx}_${pIdx}" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy}" stroke="#ff5a36" stroke-opacity="0.52" stroke-width="1.15" stroke-dasharray="2.5,2"/>
                    <circle id="bioPtCirc_${idx}_${pIdx}" cx="${cx}" cy="${cy}" r="5.5" fill="rgba(5,10,18,0.92)" stroke="#ff5a36" stroke-width="1.5"/>
                    <text id="bioPtTxt_${idx}_${pIdx}" x="${cx}" y="${cy}" fill="#ff5a36" font-family="monospace" font-size="7.5" font-weight="bold" text-anchor="middle" dominant-baseline="central">S${pt.idx}</text>
                `).join('');
                const ptListRows = pts.length > 0
                    ? pts.map((pt, pIdx) => `
                        <div style="display:flex; justify-content:space-between; font-size:10.5px; color:#9bb0c9;">
                            <span>Sample #${pt.idx}</span>
                            <span id="bioPtDist_${idx}_${pIdx}" style="color:var(--ed-orange); font-weight:bold;">---</span>
                        </div>
                    `).join('')
                    : `<div style="font-size:10px; color:#7789a0;">Move on surface to lock GPS coordinates.</div>`;

                return `
                    <div id="bioCard_${idx}" style="display:flex; gap:11px; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.54); border:1px solid rgba(0,209,255,0.34); border-left:3px solid var(--ed-highlight); margin-bottom:6px; transition:border-color 0.22s linear;">
                        <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="flex-shrink:0; background:radial-gradient(circle, rgba(0,209,255,0.09) 0%, rgba(4,8,15,0.94) 76%); border:1px solid rgba(0,209,255,0.32); border-radius:2px;">
                            <circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="rgba(140,172,208,0.36)" stroke-width="1"/>
                            <circle id="bioRing_${idx}" cx="${cx}" cy="${cy}" r="${divR}" fill="rgba(255,90,54,0.06)" stroke="#00d1ff" stroke-width="1.35" stroke-dasharray="3.5,2.5" style="transition:stroke 0.22s linear, fill 0.22s linear;"/>
                            <line x1="${cx}" y1="${cy - outerR}" x2="${cx}" y2="${cy - outerR + 5}" stroke="#ffffff" stroke-width="1.5"/>
                            <g id="bioRot_${idx}" style="transform-box:view-box; transform-origin:${cx}px ${cy}px; transition:transform 0.28s cubic-bezier(0.22,1,0.36,1);">
                                ${cardSvgTexts}
                                ${ptMarkersSvg}
                            </g>
                            <polygon id="bioArrow_${idx}" points="${cx},${cy - 6} ${cx - 4.2},${cy + 4.4} ${cx},${cy + 1.8} ${cx + 4.2},${cy + 4.4}" fill="#00d1ff" stroke="#04101a" stroke-width="0.6"/>
                        </svg>
                        <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:5px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                                <span style="color:#fff; font-weight:bold; font-size:12.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc(d.species)}</span>
                                <div style="flex-shrink:0;">${dashRenderBioThreePips(d.samples, d.samples >= 3)}</div>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px;">
                                <span id="bioDistTxt_${idx}" style="color:var(--ed-highlight); font-weight:bold;">---</span>
                                <span id="bioHdgTxt_${idx}" style="color:#8fa3bc; font-size:10px;">N-UP</span>
                            </div>
                            <div class="ed-bar-track" style="height:6px;"><div id="bioBar_${idx}" class="ed-bar-fill" style="width:0%; background:var(--ed-highlight); transition:width 0.28s cubic-bezier(0.22,1,0.36,1), background-color 0.22s linear;"></div></div>
                            <div style="display:flex; flex-direction:column; gap:3px; margin-top:2px; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.08);">${ptListRows}</div>
                        </div>
                    </div>
                `;
            }).join('');

            const stripSkeleton = onFoot
                ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); font-size:10px; color:#9bb0c9;">
                    <span>HDG <b id="bioStripHdg" style="color:#fff;">000°</b></span>
                    <span>O2 <b id="bioStripO2" style="color:var(--ed-green);">---</b></span>
                    <span id="bioStripCoords">0.000°, 0.000°</span>
                   </div>`
                : `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); font-size:10px; color:#9bb0c9;">
                    <span>ALT <b id="bioStripAlt" style="color:#fff;">0m</b></span>
                    <span>VSI <b id="bioStripVsi" style="color:var(--ed-green);">0m/s</b></span>
                    <span>GND <b id="bioStripGnd" style="color:var(--ed-highlight);">0m/s</b></span>
                    <span>HDG <b id="bioStripHdg" style="color:#fff;">000°</b></span>
                   </div>`;

            bodyEl.innerHTML = `
                <div id="bioRadarHeaderSlot"></div>
                <div id="bioRadarCardsSlot">${cardsSkeleton}</div>
                ${stripSkeleton}
                <div id="bioRadarTargetSlot"></div>
            `;
            bodyEl.dataset.varioViewMode = 'bio_radar';
            bodyEl.dataset.bioRadarSig = radarSig;
            bodyEl.dataset.bioRadarStrip = stripKind;
            bodyEl.dataset.lastRenderHtml = '';
        }

        dashSetHtmlPreserveScroll(document.getElementById('bioRadarHeaderSlot'), headerStripHtml);
        dashSetHtmlPreserveScroll(document.getElementById('bioRadarTargetSlot'), targetNavHtml);

        distList.forEach((d, idx) => {
            const minReq = Math.max(1, Number(d.minDistanceM || 500));
            const curD = d.currentDistM;
            const pct = curD !== null ? Math.min(100, Math.round((curD / minReq) * 100)) : 0;
            const remainM = curD !== null ? Math.max(0, minReq - curD) : minReq;
            const col = d.ready ? 'var(--ed-green)' : 'var(--ed-highlight)';
            const hexCol = d.ready ? '#00ff66' : '#00d1ff';
            const rawHdg = hdgDeg !== null ? hdgDeg : (d.headingDeg ?? null);
            const normHdg = (rawHdg !== null && !Number.isNaN(Number(rawHdg))) ? (((Math.round(Number(rawHdg)) % 360) + 360) % 360) : null;
            const hdgAngle = normHdg !== null ? normHdg : 0;

            const cardEl = document.getElementById(`bioCard_${idx}`);
            if (cardEl) {
                cardEl.style.borderColor = d.ready ? 'rgba(0,255,102,0.52)' : 'rgba(0,209,255,0.34)';
                cardEl.style.borderLeftColor = col;
            }
            const ringEl = document.getElementById(`bioRing_${idx}`);
            if (ringEl) {
                ringEl.setAttribute('stroke', hexCol);
                ringEl.setAttribute('fill', d.ready ? 'rgba(0,255,102,0.07)' : 'rgba(255,90,54,0.06)');
            }
            const arrowEl = document.getElementById(`bioArrow_${idx}`);
            if (arrowEl) arrowEl.setAttribute('fill', hexCol);

            // Shortest-angle continuous rotation so crossing 359° -> 0° never spins backwards
            let nextRot = -hdgAngle;
            const rotEl = document.getElementById(`bioRot_${idx}`);
            if (rotEl) {
                const prevRot = Number(rotEl.dataset.rotDeg);
                if (!Number.isNaN(prevRot)) {
                    let diff = ((-hdgAngle) - prevRot) % 360;
                    if (diff > 180) diff -= 360;
                    if (diff < -180) diff += 360;
                    nextRot = prevRot + diff;
                }
                rotEl.dataset.rotDeg = String(nextRot);
                rotEl.style.transform = `rotate(${nextRot.toFixed(1)}deg)`;
            }

            const counterRot = -nextRot;
            cardDefs.forEach(c => {
                const lblEl = document.getElementById(`bioCardLbl_${idx}_${c.lbl}`);
                if (lblEl) lblEl.style.transform = `rotate(${counterRot.toFixed(1)}deg)`;
            });

            const pts = Array.isArray(d.points) ? d.points : [];
            pts.forEach((pt, pIdx) => {
                const aRad = (Number(pt.bearingDeg || 0) - 90) * (Math.PI / 180);
                const rPx = Math.min(outerR - 11, Math.min(1.42, Number(pt.distM || 0) / minReq) * divR);
                const px = cx + Math.cos(aRad) * rPx;
                const py = cy + Math.sin(aRad) * rPx;
                const mCol = Number(pt.distM || 0) >= minReq ? '#00ff66' : '#ff5a36';
                const lnEl = document.getElementById(`bioPtLine_${idx}_${pIdx}`);
                const crEl = document.getElementById(`bioPtCirc_${idx}_${pIdx}`);
                const txEl = document.getElementById(`bioPtTxt_${idx}_${pIdx}`);
                if (lnEl) {
                    lnEl.setAttribute('x2', px.toFixed(1));
                    lnEl.setAttribute('y2', py.toFixed(1));
                    lnEl.setAttribute('stroke', mCol);
                }
                if (crEl) {
                    crEl.setAttribute('cx', px.toFixed(1));
                    crEl.setAttribute('cy', py.toFixed(1));
                    crEl.setAttribute('stroke', mCol);
                }
                if (txEl) {
                    txEl.setAttribute('x', px.toFixed(1));
                    txEl.setAttribute('y', py.toFixed(1));
                    txEl.setAttribute('fill', mCol);
                    txEl.setAttribute('transform', `rotate(${counterRot.toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)})`);
                }
                const ptRowEl = document.getElementById(`bioPtDist_${idx}_${pIdx}`);
                if (ptRowEl) {
                    const brgNorm = ((Math.round(Number(pt.bearingDeg || 0)) % 360) + 360) % 360;
                    const txt = `${pt.distM}m · ${String(brgNorm).padStart(3, '0')}°`;
                    if (ptRowEl.textContent !== txt) ptRowEl.textContent = txt;
                    ptRowEl.style.color = pt.distM >= minReq ? 'var(--ed-green)' : 'var(--ed-orange)';
                }
            });

            const dTxtEl = document.getElementById(`bioDistTxt_${idx}`);
            if (dTxtEl) {
                const distLabel = d.ready
                    ? `✓ READY (${curD}m)`
                    : (curD !== null ? `${curD}m / ${minReq}m (${remainM}m left)` : `Min ${minReq}m`);
                if (dTxtEl.textContent !== distLabel) dTxtEl.textContent = distLabel;
                dTxtEl.style.color = col;
            }
            const hTxtEl = document.getElementById(`bioHdgTxt_${idx}`);
            if (hTxtEl) {
                const hdgLabel = normHdg !== null ? `HDG ${String(normHdg).padStart(3, '0')}°` : 'N-UP';
                if (hTxtEl.textContent !== hdgLabel) hTxtEl.textContent = hdgLabel;
            }
            const barEl = document.getElementById(`bioBar_${idx}`);
            if (barEl) {
                barEl.style.width = `${pct}%`;
                barEl.style.background = col;
            }
        });

        setT('bioStripHdg', `${String(curHdg).padStart(3, '0')}°`);
        if (onFoot) {
            const o2El = document.getElementById('bioStripO2');
            if (o2El) {
                const o2Str = o2Pct !== null ? `${o2Pct}%` : '---';
                if (o2El.textContent !== o2Str) o2El.textContent = o2Str;
                o2El.style.color = (o2Pct !== null && o2Pct < 25) ? 'var(--ed-red)' : 'var(--ed-green)';
            }
            setT('bioStripCoords', `${curLat.toFixed(3)}°, ${curLon.toFixed(3)}°`);
        } else {
            const vSign = vertSpeed > 0.2 ? '+' : '';
            setT('bioStripAlt', fmtAlt(curAlt));
            const vsiEl = document.getElementById('bioStripVsi');
            if (vsiEl) {
                const vStr = `${vSign}${vertSpeed.toFixed(0)}m/s`;
                if (vsiEl.textContent !== vStr) vsiEl.textContent = vStr;
                vsiEl.style.color = vertSpeed < -15 ? 'var(--ed-warning)' : 'var(--ed-green)';
            }
            setT('bioStripGnd', fmtSpd(gndSpeed));
        }
        return;
    }

    if (onFoot) {
        if (bodyEl.dataset.varioViewMode !== 'on_foot' || !document.getElementById('varioFootHdg')) {
            bodyEl.innerHTML = `
                <div id="varioFootHeaderSlot"></div>
                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:5px; font-size:11px; margin-bottom:5px;">
                    <div class="mini-kpi-box" style="padding:5px 6px;">
                        <div class="mini-kpi-label">HEADING</div>
                        <div id="varioFootHdg" style="color:#fff; font-weight:bold;">000°</div>
                    </div>
                    <div class="mini-kpi-box" style="padding:5px 6px;">
                        <div class="mini-kpi-label">ALTITUDE</div>
                        <div id="varioFootAlt" style="color:#fff; font-weight:bold;">0m</div>
                    </div>
                    <div class="mini-kpi-box" style="padding:5px 6px;">
                        <div class="mini-kpi-label">SUIT O2</div>
                        <div id="varioFootO2" style="color:var(--ed-green); font-weight:bold;">---</div>
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:10.5px; color:#9bb0c9; padding:4px 7px; background:rgba(0,0,0,0.38);">
                    <span>LAT: <b id="varioFootLat" style="color:#eef6ff;">0.0000°</b></span>
                    <span>LON: <b id="varioFootLon" style="color:#eef6ff;">0.0000°</b></span>
                </div>
                <div id="varioFootTargetSlot"></div>
            `;
            bodyEl.dataset.varioViewMode = 'on_foot';
            bodyEl.dataset.lastRenderHtml = '';
        }
        dashSetHtmlPreserveScroll(document.getElementById('varioFootHeaderSlot'), headerStripHtml);
        setT('varioFootHdg', `${String(curHdg).padStart(3, '0')}°`);
        setT('varioFootAlt', fmtAlt(curAlt));
        const footO2 = document.getElementById('varioFootO2');
        if (footO2) {
            const o2Txt = o2Pct !== null ? `${o2Pct}%` : '---';
            if (footO2.textContent !== o2Txt) footO2.textContent = o2Txt;
            footO2.style.color = (o2Pct !== null && o2Pct < 25) ? 'var(--ed-red)' : 'var(--ed-green)';
        }
        setT('varioFootLat', `${curLat.toFixed(4)}°`);
        setT('varioFootLon', `${curLon.toFixed(4)}°`);
        dashSetHtmlPreserveScroll(document.getElementById('varioFootTargetSlot'), targetNavHtml);
        return;
    }

    if (inSrv) {
        if (bodyEl.dataset.varioViewMode !== 'srv_gnd' || !document.getElementById('varioGndNeedle')) {
            bodyEl.innerHTML = `
                <div id="varioSurfHeaderSlot"></div>
                <div id="varioGndRow" style="display:flex; gap:8px; align-items:stretch;">
                    <div id="varioGndFrame" style="display:flex; gap:5px; padding:6px 7px; background:rgba(0,0,0,0.52); border:1px solid var(--ed-border); flex-shrink:0; transition:border-color 0.2s;">
                        <div style="display:flex; flex-direction:column; justify-content:space-between; align-items:flex-end; font-size:8.5px; color:#7789a0; height:118px; line-height:1; user-select:none; min-width:22px;">
                            <span id="varioGndTickTop" style="color:var(--ed-orange);">45</span>
                            <span id="varioGndTickHi">30</span>
                            <span id="varioGndTickLo">15</span>
                            <span style="color:#fff; font-weight:bold;">0</span>
                        </div>
                        <div style="position:relative; width:18px; height:118px; background:#070d16; border:1px solid rgba(140,172,208,0.28); overflow:hidden;">
                            <div id="varioGndZoneDanger" style="position:absolute; left:0; right:0; top:0; height:22%; background:rgba(255,51,51,0.18); border-bottom:1px dashed rgba(255,51,51,0.70);"></div>
                            <div id="varioGndZoneWarn" style="position:absolute; left:0; right:0; top:22%; height:20%; background:rgba(255,196,40,0.15); border-bottom:1px dashed rgba(255,196,40,0.60);"></div>
                            <div id="varioGndFill" style="position:absolute; left:2px; right:2px; bottom:0; height:0%; background:var(--ed-highlight); opacity:0.88; transition:height 0.30s cubic-bezier(0.22,1,0.36,1), background-color 0.2s linear;"></div>
                            <div id="varioGndNeedle" style="position:absolute; left:0; right:0; bottom:0; height:2px; background:#ffffff; transition:bottom 0.30s cubic-bezier(0.22,1,0.36,1);"></div>
                        </div>
                    </div>

                    <div style="flex:1; min-width:0; display:flex; flex-direction:column; justify-content:space-between; gap:5px;">
                        <div id="varioGndCard" style="padding:5px 8px; background:rgba(0,0,0,0.48); border:1px solid var(--ed-border); border-left:3px solid var(--ed-highlight); transition:border-color 0.2s;">
                            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:6px;">
                                <span style="font-size:9px; color:#8fa3bc; letter-spacing:0.6px;">SRV SPEED</span>
                                <span id="varioGndStateTxt" style="font-size:9.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:0.6px;">STOPPED</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:6px; margin-top:2px;">
                                <b id="varioGndSpeedBig" style="color:var(--ed-highlight); font-size:15px;">0.0 <span style="font-size:10px; font-weight:normal;">m/s</span></b>
                                <span id="varioGndSubInfo" style="font-size:9.5px; color:#8fa3bc;">CARGO 0T</span>
                            </div>
                        </div>

                        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:4px; font-size:10.5px;">
                            <div class="mini-kpi-box" style="padding:4px 5px;">
                                <div class="mini-kpi-label">HDG</div>
                                <div id="varioSurfHdgVal" style="color:#fff; font-weight:bold;">000°</div>
                            </div>
                            <div class="mini-kpi-box" style="padding:4px 5px;">
                                <div class="mini-kpi-label">ALT</div>
                                <div id="varioSurfAltVal" style="color:#fff; font-weight:bold;">0m</div>
                            </div>
                            <div class="mini-kpi-box" style="padding:4px 5px;">
                                <div class="mini-kpi-label">SRV FUEL</div>
                                <div id="varioSurfThirdVal" style="color:var(--ed-green); font-weight:bold;">---</div>
                            </div>
                        </div>

                        <div style="display:flex; justify-content:space-between; font-size:10px; color:#9bb0c9; padding:3px 6px; background:rgba(0,0,0,0.35);">
                            <span>LAT: <b id="varioSurfLatVal" style="color:#eef6ff;">0.0000°</b></span>
                            <span>LON: <b id="varioSurfLonVal" style="color:#eef6ff;">0.0000°</b></span>
                        </div>
                    </div>
                </div>
                <div id="varioSurfTargetSlot"></div>
            `;
            bodyEl.dataset.varioViewMode = 'srv_gnd';
            bodyEl.dataset.lastRenderHtml = '';
        }

        const gndMax = gndSpeed > 45 ? 60 : 45;
        const gndPct = Math.max(0, Math.min(100, (gndSpeed / gndMax) * 100));
        const warnSpd = 28;
        const dangerSpd = 36;
        const gCol = gndSpeed >= dangerSpd ? 'var(--ed-red)' : (gndSpeed >= warnSpd ? 'var(--ed-warning)' : (gndSpeed > 0.4 ? 'var(--ed-green)' : 'var(--ed-highlight)'));
        const gState = gndSpeed >= dangerSpd ? 'HIGH SPEED' : (gndSpeed >= warnSpd ? 'FAST' : (gndSpeed > 0.4 ? 'DRIVING' : 'STOPPED'));

        dashSetHtmlPreserveScroll(document.getElementById('varioSurfHeaderSlot'), headerStripHtml);
        setT('varioGndTickTop', String(gndMax));
        setT('varioGndTickHi', String(Math.round((gndMax * 2) / 3)));
        setT('varioGndTickLo', String(Math.round(gndMax / 3)));

        const gFill = document.getElementById('varioGndFill');
        if (gFill) { gFill.style.height = `${gndPct.toFixed(1)}%`; gFill.style.backgroundColor = gCol; }
        const gNeedle = document.getElementById('varioGndNeedle');
        if (gNeedle) { gNeedle.style.bottom = `calc(${gndPct.toFixed(1)}% - 1px)`; gNeedle.style.boxShadow = `0 0 5px ${gCol}`; }
        const gFrame = document.getElementById('varioGndFrame');
        if (gFrame) gFrame.style.borderColor = gndSpeed >= dangerSpd ? 'var(--ed-red)' : 'var(--ed-border)';
        const gCard = document.getElementById('varioGndCard');
        if (gCard) { gCard.style.borderColor = gndSpeed >= dangerSpd ? 'var(--ed-red)' : 'var(--ed-border)'; gCard.style.borderLeftColor = gCol; }

        const gStEl = document.getElementById('varioGndStateTxt');
        if (gStEl) { gStEl.textContent = gState; gStEl.style.color = gCol; }
        const gBig = document.getElementById('varioGndSpeedBig');
        if (gBig) {
            gBig.style.color = gCol;
            const gHtml = `${gndSpeed.toFixed(1)} <span style="font-size:10px; font-weight:normal;">m/s</span>`;
            if (gBig.dataset.lastH !== gHtml) { gBig.innerHTML = gHtml; gBig.dataset.lastH = gHtml; }
        }
        setT('varioGndSubInfo', `CARGO ${cargoVal ?? 0}T`);
        setT('varioSurfHdgVal', `${String(curHdg).padStart(3, '0')}°`);
        setT('varioSurfAltVal', fmtAlt(curAlt));
        const fPct = srvFuelNum !== null ? Math.min(100, Math.round((srvFuelNum / Math.max(0.5, srvFuelNum)) * 100)) : null;
        const thirdVal = document.getElementById('varioSurfThirdVal');
        if (thirdVal) {
            thirdVal.textContent = fPct !== null ? `${fPct}%` : '---';
            thirdVal.style.color = (fPct !== null && fPct < 25) ? 'var(--ed-red)' : 'var(--ed-green)';
        }
        setT('varioSurfLatVal', `${curLat.toFixed(4)}°`);
        setT('varioSurfLonVal', `${curLon.toFixed(4)}°`);
        dashSetHtmlPreserveScroll(document.getElementById('varioSurfTargetSlot'), targetNavHtml);
        return;
    }

    if (bodyEl.dataset.varioViewMode !== 'ship_vsi' || !document.getElementById('varioVsiNeedle')) {
        bodyEl.innerHTML = `
            <div id="varioHeaderSlot"></div>
            <div id="varioVsiRow" style="display:flex; gap:8px; align-items:stretch;">
                <div id="varioVsiFrame" style="display:flex; gap:5px; padding:6px 7px; background:rgba(0,0,0,0.52); border:1px solid var(--ed-border); flex-shrink:0; transition:border-color 0.2s;">
                    <div style="display:flex; flex-direction:column; justify-content:space-between; align-items:flex-end; font-size:8.5px; color:#7789a0; height:118px; line-height:1; user-select:none; min-width:30px;">
                        <span id="varioTickTop" style="color:var(--ed-highlight);">+60</span>
                        <span id="varioTickMidPos">+30</span>
                        <span style="color:#fff; font-weight:bold;">0</span>
                        <span id="varioTickMidNeg">-30</span>
                        <span id="varioTickBot" style="color:var(--ed-red);">-60</span>
                    </div>
                    <div style="position:relative; width:18px; height:118px; background:#070d16; border:1px solid rgba(140,172,208,0.28); overflow:hidden;">
                        <div id="varioZoneSafe" style="position:absolute; left:0; right:0; top:50%; height:16%; background:rgba(0,255,102,0.10);"></div>
                        <div id="varioZoneWarn" style="position:absolute; left:0; right:0; top:66%; height:16%; background:rgba(255,196,40,0.16); border-top:1px dashed rgba(255,196,40,0.65);"></div>
                        <div id="varioZoneDanger" style="position:absolute; left:0; right:0; top:82%; bottom:0; background:rgba(255,51,51,0.20); border-top:1px dashed rgba(255,51,51,0.75);"></div>
                        <div id="varioVsiFill" style="position:absolute; left:2px; right:2px; top:50%; height:0%; background:var(--ed-green); opacity:0.88; transition:top 0.30s cubic-bezier(0.22,1,0.36,1), height 0.30s cubic-bezier(0.22,1,0.36,1), background-color 0.2s linear;"></div>
                        <div style="position:absolute; left:0; right:0; top:50%; height:1px; background:rgba(255,255,255,0.75);"></div>
                        <div id="varioVsiNeedle" style="position:absolute; left:0; right:0; top:calc(50% - 1px); height:2px; background:#ffffff; transition:top 0.30s cubic-bezier(0.22,1,0.36,1);"></div>
                    </div>
                </div>

                <div style="flex:1; min-width:0; display:flex; flex-direction:column; justify-content:space-between; gap:5px;">
                    <div id="varioReadoutCard" style="padding:5px 8px; background:rgba(0,0,0,0.48); border:1px solid var(--ed-border); border-left:3px solid var(--ed-green); transition:border-color 0.2s;">
                        <div style="display:flex; justify-content:space-between; align-items:baseline; gap:6px;">
                            <span style="font-size:9px; color:#8fa3bc; letter-spacing:0.6px;">VSI</span>
                            <span id="varioStateTxt" style="font-size:9.5px; color:var(--ed-green); font-weight:bold; letter-spacing:0.6px;">LEVEL</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:baseline; gap:6px; margin-top:2px;">
                            <b id="varioSpeedVal" style="color:var(--ed-green); font-size:15px;">0.0 <span style="font-size:10px; font-weight:normal;">m/s</span></b>
                            <span id="varioSafeSink" style="font-size:9.5px; color:#8fa3bc;" title="Gravity-calibrated safe sink threshold">SAFE -20 m/s</span>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:4px; font-size:10.5px;">
                        <div class="mini-kpi-box" style="padding:4px 5px;">
                            <div class="mini-kpi-label">ALT</div>
                            <div id="varioAltVal" style="color:#fff; font-weight:bold;">0m</div>
                        </div>
                        <div class="mini-kpi-box" style="padding:4px 5px;">
                            <div class="mini-kpi-label">GND</div>
                            <div id="varioGndVal" style="color:var(--ed-highlight); font-weight:bold;">0m/s</div>
                        </div>
                        <div class="mini-kpi-box" style="padding:4px 5px;">
                            <div class="mini-kpi-label">HDG</div>
                            <div id="varioHdgVal" style="color:#fff; font-weight:bold;">000°</div>
                        </div>
                    </div>

                    <div style="display:flex; justify-content:space-between; font-size:10px; color:#9bb0c9; padding:3px 6px; background:rgba(0,0,0,0.35);">
                        <span>LAT: <b id="varioLatVal" style="color:#eef6ff;">0.0000°</b></span>
                        <span>LON: <b id="varioLonVal" style="color:#eef6ff;">0.0000°</b></span>
                    </div>
                </div>
            </div>
            <div id="varioTargetSlot"></div>
        `;
        bodyEl.dataset.varioViewMode = 'ship_vsi';
        bodyEl.dataset.lastRenderHtml = '';
    }

    const gFactor = Math.max(1.0, gravG || 1.0);
    const warnSink = -(20 / Math.sqrt(gFactor));
    const dangerSink = -(38 / Math.sqrt(gFactor));

    const VSI_STEPS = [60, 250, 1000, 2500, 10000];
    const absV = Math.abs(vertSpeed);
    let maxScale = Number(bodyEl.dataset.varioScale || 60);
    if (!VSI_STEPS.includes(maxScale)) maxScale = 60;
    if (absV > maxScale) {
        maxScale = VSI_STEPS.find(s => s >= absV) || 10000;
    } else {
        const smaller = VSI_STEPS.find(s => absV <= s * 0.75);
        if (smaller && smaller < maxScale) maxScale = smaller;
    }
    bodyEl.dataset.varioScale = String(maxScale);

    const fmtTick = (val, pfx) => {
        const a = Math.abs(val);
        if (a >= 1000) {
            const k = a / 1000;
            return `${pfx}${Number.isInteger(k) ? k : k.toFixed(1)}k`;
        }
        return `${pfx}${Math.round(a)}`;
    };

    const midScale = maxScale / 2;
    const clampedV = Math.max(-maxScale, Math.min(maxScale, vertSpeed));
    const needleTopPct = 50 - (clampedV / maxScale) * 50;
    const fillTopPct = clampedV >= 0 ? needleTopPct : 50;
    const fillHeightPct = Math.abs(needleTopPct - 50);

    const warnTopPct = Math.min(100, 50 + (Math.abs(warnSink) / maxScale) * 50);
    const dangerTopPct = Math.min(100, 50 + (Math.abs(dangerSink) / maxScale) * 50);

    const vCol = vertSpeed <= dangerSink
        ? 'var(--ed-red)'
        : (vertSpeed <= warnSink
            ? 'var(--ed-warning)'
            : (vertSpeed > 0.4 ? 'var(--ed-highlight)' : 'var(--ed-green)'));
    const vSign = vertSpeed > 0.2 ? '+' : '';
    const vStateTxt = landed
        ? 'TOUCHDOWN'
        : (vertSpeed <= dangerSink
            ? 'HIGH SINK!'
            : (vertSpeed <= warnSink
                ? 'FAST DESCENT'
                : (vertSpeed < -0.4 ? 'SAFE DESCENT' : (vertSpeed > 0.4 ? 'CLIMBING' : 'LEVEL'))));

    dashSetHtmlPreserveScroll(document.getElementById('varioHeaderSlot'), headerStripHtml);
    const frame = document.getElementById('varioVsiFrame');
    if (frame) frame.style.borderColor = vertSpeed <= dangerSink ? 'var(--ed-red)' : 'var(--ed-border)';

    setT('varioTickTop', fmtTick(maxScale, '+'));
    setT('varioTickMidPos', fmtTick(midScale, '+'));
    setT('varioTickMidNeg', fmtTick(midScale, '-'));
    setT('varioTickBot', fmtTick(maxScale, '-'));

    const zSafe = document.getElementById('varioZoneSafe');
    const zWarn = document.getElementById('varioZoneWarn');
    const zDanger = document.getElementById('varioZoneDanger');
    if (zSafe) zSafe.style.height = `${Math.max(0, warnTopPct - 50).toFixed(1)}%`;
    if (zWarn) {
        zWarn.style.top = `${warnTopPct.toFixed(1)}%`;
        zWarn.style.height = `${Math.max(0, dangerTopPct - warnTopPct).toFixed(1)}%`;
    }
    if (zDanger) zDanger.style.top = `${dangerTopPct.toFixed(1)}%`;

    const fill = document.getElementById('varioVsiFill');
    if (fill) {
        fill.style.top = `${fillTopPct.toFixed(1)}%`;
        fill.style.height = `${fillHeightPct.toFixed(1)}%`;
        fill.style.backgroundColor = vCol;
    }
    const needle = document.getElementById('varioVsiNeedle');
    if (needle) {
        needle.style.top = `calc(${needleTopPct.toFixed(1)}% - 1px)`;
        needle.style.boxShadow = `0 0 5px ${vCol}`;
    }

    const rCard = document.getElementById('varioReadoutCard');
    if (rCard) {
        rCard.style.borderColor = vertSpeed <= dangerSink ? 'var(--ed-red)' : 'var(--ed-border)';
        rCard.style.borderLeftColor = vCol;
    }
    const stEl = document.getElementById('varioStateTxt');
    if (stEl) { stEl.textContent = vStateTxt; stEl.style.color = vCol; }
    const spdEl = document.getElementById('varioSpeedVal');
    if (spdEl) {
        spdEl.style.color = vCol;
        const dispNum = absV >= 100 ? Math.round(vertSpeed).toLocaleString() : vertSpeed.toFixed(1);
        const spdHtml = `${vSign}${dispNum} <span style="font-size:10px; font-weight:normal;">m/s</span>`;
        if (spdEl.dataset.lastH !== spdHtml) { spdEl.innerHTML = spdHtml; spdEl.dataset.lastH = spdHtml; }
    }
    setT('varioSafeSink', `SAFE ${Math.round(warnSink)} m/s`);
    setT('varioAltVal', fmtAlt(curAlt));
    setT('varioGndVal', fmtSpd(gndSpeed));
    setT('varioHdgVal', `${String(curHdg).padStart(3, '0')}°`);
    setT('varioLatVal', `${curLat.toFixed(4)}°`);
    setT('varioLonVal', `${curLon.toFixed(4)}°`);
    dashSetHtmlPreserveScroll(document.getElementById('varioTargetSlot'), targetNavHtml);
}
window.updateVariometerPanel = updateVariometerPanel;

// --- CC-39: SHARED DSS AUTO-EXPAND HELPER (EXOBIOLOGY & GEO/MINING) ---
function edBodyHasActiveBioSample(b) {
    const bp = b && b.bioProgress;
    if (!bp) return false;
    if (Number(bp.active || 0) > 0) return true;
    return Array.isArray(bp.checklist) && bp.checklist.some(it => it && (it.state === 'sampling' || (Number(it.samples || 0) > 0 && Number(it.samples || 0) < 3)));
}
window.edBodyHasActiveBioSample = edBodyHasActiveBioSample;

function syncDssBioAutoExpand(sysName, bodies) {
    const cleanSys = String(sysName || '').trim();
    if (!cleanSys || /^unknown/i.test(cleanSys) || !Array.isArray(bodies) || bodies.length === 0) {
        return { dssBioBody: null, dssGeoBody: null };
    }
    const sysLow = cleanSys.toLowerCase();
    const tracker = window._edDssAutoExpandTracker || { sysLow: '', mappedIds: new Set() };
    window._edDssAutoExpandTracker = tracker;

    const mappedNow = bodies.filter(b => b && b.bodyId !== undefined && b.bodyId !== null && (!!b.mappedByCmdr || !!(b.bioProgress && b.bioProgress.confirmedByDss)));
    if (tracker.sysLow !== sysLow) {
        tracker.sysLow = sysLow;
        tracker.mappedIds = new Set(mappedNow.map(b => String(b.bodyId)));
        return { dssBioBody: null, dssGeoBody: null };
    }

    const newlyMapped = mappedNow.filter(b => !tracker.mappedIds.has(String(b.bodyId)));
    if (newlyMapped.length === 0) return { dssBioBody: null, dssGeoBody: null };

    newlyMapped.forEach(b => tracker.mappedIds.add(String(b.bodyId)));
    const bioBodiesAll = bodies.filter(b => b && (Number(b.bioSignals || 0) > 0 || (b.bioProgress && Array.isArray(b.bioProgress.checklist) && b.bioProgress.checklist.length > 0)));
    const dssBioBody = newlyMapped.slice().reverse().find(b => Number(b.bioSignals || 0) > 0 || (b.bioProgress && Array.isArray(b.bioProgress.checklist) && b.bioProgress.checklist.length > 0)) || null;
    const dssGeoBody = !dssBioBody
        ? (newlyMapped.slice().reverse().find(b => Number(b.geoSignals || 0) > 0 || Number(b.miningSignals || 0) > 0 || (Array.isArray(b.ringHotspots) && b.ringHotspots.length > 0)) || null)
        : null;

    if (dssBioBody) {
        window._dashMiniExoOpen = window._dashMiniExoOpen || {};
        window.explorerExpandedBioBodies = window.explorerExpandedBioBodies || {};
        bioBodiesAll.forEach(b => {
            const isTarget = Number(b.bodyId) === Number(dssBioBody.bodyId);
            const keepOpen = isTarget || edBodyHasActiveBioSample(b);
            window._dashMiniExoOpen[`${sysLow}|${b.bodyId}`] = keepOpen;
            window.explorerExpandedBioBodies[`${cleanSys}|${b.bodyId}`] = keepOpen;
        });
    }
    return { dssBioBody, dssGeoBody };
}
window.syncDssBioAutoExpand = syncDssBioAutoExpand;

// --- DEDICATED DASHBOARD EXOBIOLOGY PANEL (CLEAN ACCORDIONS; BIO-RADAR HOSTED IN SURFACE OPS) ---
function updateExobioPanel(payload) {
    if (!dashWidgetsState.panelExobio) return;
    const statusBox = document.getElementById('exoPanelStatusBadge');
    const bodyEl = document.getElementById('exoPanelBody');
    if (!bodyEl) return;

    const st = (payload && payload.status) || {};
    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const exp = (payload && payload.explorer) || (typeof window.latestExplorerData !== 'undefined' ? window.latestExplorerData : {});
    const flags = Number(st.Flags || 0);
    const flags2 = Number(st.Flags2 || 0);

    const onFoot = (flags2 & 1) !== 0;
    const inMainShip = (flags & 16777216) !== 0;
    const inSlv = !onFoot && !inMainShip && ((flags2 & 4194304) !== 0);
    const inSrv = !onFoot && !inMainShip && !inSlv && ((flags & 67108864) !== 0);
    const onSurface = ((flags & 2097152) !== 0) || inSrv || inSlv || onFoot;

    if (statusBox) {
        if (inSlv) { statusBox.className = 'ed-badge info'; statusBox.innerText = 'IN SLV'; }
        else if (inSrv) { statusBox.className = 'ed-badge ok'; statusBox.innerText = 'IN SRV'; }
        else if (onFoot) { statusBox.className = 'ed-badge info'; statusBox.innerText = 'ON FOOT'; }
        else if (onSurface) { statusBox.className = 'ed-badge warn'; statusBox.innerText = 'SURFACE'; }
        else { statusBox.className = 'ed-badge info'; statusBox.innerText = 'SYSTEM BIO'; }
    }

    const bodies = Array.isArray(exp && exp.bodies) ? exp.bodies : [];
    const org = (exp && exp.organics) || { active: [], completed: [] };
    const bioBodies = bodies.filter(b => Number(b.bioSignals || 0) > 0);
    const activeSamples = Array.isArray(org.active) ? org.active : [];
    const scanSuppressed = !!(exp && (exp.ignored || exp.scanAdviceSuppressed));
    const atmoNoBio = scanSuppressed ? [] : bodies.filter(b => dashIsAtmoLandable(b) && Number(b.bioSignals || 0) === 0);

    const curBodyId = j.currentBody?.bodyId ?? null;
    const curBodyName = String(st.BodyName || j.currentBody?.bodyName || '').trim();
    const curBodyNameLow = curBodyName.toLowerCase();
    const distList = Array.isArray(window.edExobioDistanceState) ? window.edExobioDistanceState : [];

    // Compact 1-line fallback distance strip ONLY when Surface Ops panel is closed
    let compactFallbackHtml = '';
    if (!dashWidgetsState.panelVariometer && distList.length > 0) {
        compactFallbackHtml = distList.map(d => {
            const minReq = Math.max(1, Number(d.minDistanceM || 500));
            const curD = d.currentDistM;
            const col = d.ready ? 'var(--ed-green)' : 'var(--ed-highlight)';
            return `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; margin-bottom:5px; background:rgba(0,0,0,0.48); border:1px solid ${col}; font-size:10.5px;">
                <span style="color:#fff; font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc(d.species)} (${d.samples}/3)</span>
                <span style="color:${col}; font-weight:bold; flex-shrink:0;">${d.ready ? `✓ READY (${curD}m)` : (curD !== null ? `${curD}/${minReq}m` : `Min ${minReq}m`)}</span>
            </div>`;
        }).join('');
    }

    // Smart Exobio Body Accordions (auto-expanded ON body, auto-collapsed OFF body, 1-click manual toggle)
    window._dashMiniExoOpen = window._dashMiniExoOpen || {};
    const sysKeyPrefix = String((exp && exp.systemName) || '').trim().toLowerCase();
    const curBodyTrackKey = `${sysKeyPrefix}|${curBodyId ?? ''}|${curBodyNameLow}`;
    if (window._dashMiniExoLastBodyTrack !== curBodyTrackKey) {
        window._dashMiniExoLastBodyTrack = curBodyTrackKey;
        window._dashMiniExoOpen = {};
    }
    syncDssBioAutoExpand(exp && exp.systemName, bodies);

    let accHtml = '';
    if (bioBodies.length > 0) {
        accHtml = bioBodies.map(b => {
            const bp = b.bioProgress || { total: Number(b.bioSignals || 0), done: 0, active: 0, complete: false, confirmedByDss: false, checklist: [] };
            const noFootBlock = dashIsDisembarkBlocked(b);
            const nightSideOnly = dashIsNightSideRequired(b);
            const allDone = bp.complete || (bp.total > 0 && bp.done >= bp.total);
            const has5x = !noFootBlock && (b.bioFirstBonus !== undefined
                ? !!b.bioFirstBonus
                : (dashCanBodyHaveFirstFootfall(b, !!(exp && exp.isPopulated)) && (!b.wasDiscovered || !b.wasFootfalled || !!b.footfalledByCmdr)));
            const ff5xHtml = has5x
                ? (b.footfalledByCmdr
                    ? `<span style="color:var(--ed-green); font-size:9.5px; margin-left:3px;" title="First Footfall claimed — 5x bonus">${dashSigIcon('flag')} 5×</span>`
                    : `<span style="color:var(--ed-orange); font-size:9.5px; margin-left:3px;" title="First Footfall open — 5x bonus">${dashSigIcon('boot')} 5×</span>`)
                : '';

            const isOnThisBody = (curBodyId !== null && curBodyId !== undefined && Number(curBodyId) === Number(b.bodyId))
                || (!!curBodyNameLow && (curBodyNameLow === String(b.name || '').trim().toLowerCase() || curBodyNameLow === String(b.shortName || '').trim().toLowerCase()));

            const accKey = `${sysKeyPrefix}|${b.bodyId}`;
            const hasActiveSamp = edBodyHasActiveBioSample(b);
            const isOpen = window._dashMiniExoOpen[accKey] !== undefined
                ? !!window._dashMiniExoOpen[accKey]
                : ((isOnThisBody && !noFootBlock) || hasActiveSamp);

            const list = Array.isArray(bp.checklist) ? bp.checklist.slice() : [];
            if (!bp.confirmedByDss) {
                list.sort((a, b2) => ((b2.chancePct || 0) - (a.chancePct || 0)) || ((b2.effectiveValue || 0) - (a.effectiveValue || 0)));
            }

            const itemsHtml = isOpen && list.length > 0 ? list.map(item => {
                const itemDone = item.state === 'done' || Number(item.samples || 0) >= 3;
                const itemSampling = !itemDone && (item.state === 'sampling' || Number(item.samples || 0) > 0);
                const ico = itemDone ? '✓' : (itemSampling ? '●' : '○');
                const icoCol = itemDone ? 'var(--ed-green)' : (itemSampling ? 'var(--ed-highlight)' : '#7f93ab');
                const liveDist = itemSampling
                    ? distList.find(d => d.bodyId === b.bodyId && String(d.species || '').toLowerCase() === String(item.species || '').toLowerCase())
                    : null;
                const distTxt = liveDist && liveDist.currentDistM !== null
                    ? ` · <b style="color:${liveDist.ready ? 'var(--ed-green)' : 'var(--ed-highlight)'};">${liveDist.ready ? `✓ ${liveDist.currentDistM}m` : `${liveDist.currentDistM}/${liveDist.minDistanceM}m`}</b>`
                    : (item.minDistanceM ? ` · ${item.minDistanceM}m` : '');
                const chVal = Number(item.chancePct || 0);
                const chTxt = (!bp.confirmedByDss && !itemDone && !itemSampling && chVal > 0)
                    ? (chVal >= 100
                        ? ` · <b style="color:var(--ed-green);" title="Guaranteed by elimination">100%</b>`
                        : ` · <span style="color:${chVal >= 75 ? 'var(--ed-green)' : (chVal >= 50 ? 'var(--ed-highlight)' : 'var(--ed-orange)')};">${chVal}%</span>`)
                    : '';
                const spEnc = encodeURIComponent(String(item.species || '')).replace(/'/g, '%27');
                const gnEnc = encodeURIComponent(String(item.genus || '')).replace(/'/g, '%27');
                const loreBtn = itemDone
                    ? `<button type="button" data-covas-btn="1" class="btn btn-outline btn-small" style="padding:1px 5px; font-size:9px; line-height:1.15; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:2px; flex-shrink:0;" onclick="event.stopPropagation(); if(typeof speakExobioLore==='function') speakExobioLore(decodeURIComponent('${spEnc}'), decodeURIComponent('${gnEnc}'));" title="COVAS Bio-Lore: ${dashEsc(item.species)}">${dashIcon('audio', '', 'margin-right:0;')}</button>`
                    : '';
                return `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; background:rgba(0,0,0,0.42); border-left:2px solid ${itemDone ? 'var(--ed-green)' : (itemSampling ? 'var(--ed-highlight)' : 'var(--ed-border)')};">
                        <div style="min-width:0; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                            <span style="color:${icoCol}; margin-right:4px;">${ico}</span>
                            <span style="color:${itemDone ? 'var(--ed-green)' : '#eef4fb'}; font-weight:bold; font-size:11px;">${dashEsc(item.species)}</span>
                            <span style="color:#8fa3bc; font-size:10px;">${distTxt}${chTxt}</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            ${loreBtn}
                            <div>${dashRenderBioThreePips(item.samples, itemDone)}</div>
                            <span style="color:${noFootBlock ? '#7789a0' : (itemDone ? 'var(--ed-green)' : 'var(--ed-orange)')}; ${noFootBlock ? 'text-decoration:line-through;' : ''} font-weight:bold; font-size:10.5px; min-width:44px; text-align:right;">${dashFmtCR(noFootBlock ? item.baseValue : (item.effectiveValue || item.baseValue))}</span>
                        </div>
                    </div>
                `;
            }).join('') : '';

            const hereTag = isOnThisBody
                ? `<span style="font-family:monospace; font-size:9px; color:var(--ed-highlight); border:1px solid rgba(0,209,255,0.45); background:rgba(0,209,255,0.12); padding:0 4px;">HERE</span>`
                : '';
            const footWarnPill = noFootBlock
                ? `<span style="font-family:monospace; font-size:9px; font-weight:bold; color:var(--ed-red); border:1px solid rgba(255,51,51,0.55); background:rgba(255,51,51,0.14); padding:0 4px;" title="Cannot disembark on foot (${Number(b.gravityG || 0).toFixed(2)}G >= 2.70G) — SRV Codex scan only, no Genetic Sampling">NO FOOT</span>`
                : (nightSideOnly
                    ? `<span style="font-family:monospace; font-size:10px; font-weight:bold; color:var(--ed-warning); border:1px solid rgba(255,196,40,0.55); background:rgba(255,196,40,0.12); padding:0 4px;" title="Extreme surface heat (${b.tempK}K > 800K) — Bio/Disembark on night/shadow side only">◐</span>`
                    : '');
            const noticeHtml = isOpen && noFootBlock
                ? `<div style="padding:4px 6px; background:rgba(255,51,51,0.10); border-left:2px solid var(--ed-red); color:#ffb3b3; font-size:10px;">CANNOT DISEMBARK (${Number(b.gravityG || 0).toFixed(2)}G &ge; 2.70G) — SRV Codex only, no Genetic Sampling.</div>`
                : (isOpen && nightSideOnly
                    ? `<div style="padding:4px 6px; background:rgba(255,196,40,0.09); border-left:2px solid var(--ed-warning); color:#ffe08a; font-size:10px;">EXTREME HEAT (${b.tempK}K &gt; 800K) — Land on night / shadow side (&lt; 800K local) to disembark.</div>`
                    : '');
            const rightValHtml = noFootBlock
                ? `<span style="color:#8f7078; text-decoration:line-through; font-size:10.5px; flex-shrink:0;" title="Unavailable on foot (>= 2.70G) — SRV Codex scan only">${Number(b.estBioUnreachable || 0) > 0 ? dashFmtCR(b.estBioUnreachable) : 'SRV ONLY'}</span>`
                : `<span style="color:var(--ed-green); font-weight:bold; flex-shrink:0;">${dashFmtCR(b.estBioValue)}${ff5xHtml}</span>`;
            const bioBadgeCol = noFootBlock ? '#8f7078' : (allDone ? 'var(--ed-green)' : 'var(--ed-highlight)');
            const bioBadgeTip = noFootBlock ? `Biological signals: ${bp.total || list.length} (Cannot disembark >= 2.70G — SRV Codex only)` : `Biological signals: ${bp.done}/${bp.total || list.length}`;

            return `
                <div style="background:rgba(0,0,0,0.38); border:1px solid ${noFootBlock ? 'rgba(255,51,51,0.45)' : (isOnThisBody ? 'rgba(0,209,255,0.45)' : (allDone ? '#264234' : 'rgba(255,255,255,0.08)'))}; margin-bottom:5px;">
                    <div onclick="toggleMiniExoAccordion('${dashEsc(accKey)}', ${isOpen ? 'true' : 'false'})" style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 8px; cursor:pointer; background:rgba(255,255,255,0.025); user-select:none;">
                        <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; display:flex; align-items:center; gap:5px; min-width:0;">
                            <span style="color:var(--ed-highlight); font-size:9.5px;">${isOpen ? '▼' : '▶'}</span>
                            <span style="color:#fff; font-weight:bold;">${dashEsc(b.shortName || b.name)}</span>
                            ${hereTag}
                            ${footWarnPill}
                            ${dashSigBadge(noFootBlock ? 'bio' : (allDone ? 'check' : 'bio'), `${bp.done}/${bp.total || list.length}`, `BIO ${bp.done}/${bp.total || list.length}`, bioBadgeCol, bioBadgeTip)}
                        </div>
                        ${rightValHtml}
                    </div>
                    ${(noticeHtml || itemsHtml) ? `<div style="display:flex; flex-direction:column; gap:3px; padding:4px 6px 6px 6px; border-top:1px dashed rgba(255,255,255,0.07);">${noticeHtml}${itemsHtml}</div>` : ''}
                </div>
            `;
        }).join('');
    } else if (activeSamples.length === 0 && atmoNoBio.length > 0) {
        accHtml = `<div style="color:var(--ed-highlight); text-align:center; padding:12px 6px; font-size:11.5px;">${dashSigIcon('poi', '', 'margin-right:4px;')}${atmoNoBio.length} possible ${atmoNoBio.length === 1 ? 'body' : 'bodies'} of interest (${atmoNoBio.map(b => dashEsc(b.shortName || b.name)).slice(0, 3).join(', ')}) — no bio signals logged yet.</div>`;
    } else if (!compactFallbackHtml) {
        accHtml = `<div style="color:#7789a0; text-align:center; padding:16px 6px; font-style:italic; font-size:12px;">No biological signals detected in this system yet.</div>`;
    }

    dashSetHtmlPreserveScroll(bodyEl, compactFallbackHtml + accHtml);
}
window.updateExobioPanel = updateExobioPanel;
window.updateSurfaceSrvPanel = updateExobioPanel;

// =========================================================================
// TODO-018: DASHBOARD LIVE SPACE SIGNALS & FSS-SCAN MONITOR (PURE SPACE SIGNALS — NO STARPORTS/STATIONS/CARRIERS)
const DASH_EXCLUDED_ORBITAL_CATS = new Set(['STATION', 'STRONGHOLD', 'MEGASHIP', 'INSTALLATION', 'BEACON', 'CARRIER']);

window.dashSignalsTab = window.dashSignalsTab || (localStorage.getItem('ed_dash_signals_tab') || 'all');
if (!['all', 'mats', 'combat', 'special'].includes(window.dashSignalsTab)) window.dashSignalsTab = 'all';
window.dashSignalsSort = window.dashSignalsSort || (localStorage.getItem('ed_dash_signals_sort') || 'prio');
if (!['prio', 'time_asc', 'time_desc', 'threat'].includes(window.dashSignalsSort)) window.dashSignalsSort = 'prio';

function switchDashSignalsTab(tabName) {
    const valid = ['all', 'mats', 'combat', 'special'];
    window.dashSignalsTab = valid.includes(tabName) ? tabName : 'all';
    try { localStorage.setItem('ed_dash_signals_tab', window.dashSignalsTab); } catch (e) {}
    document.querySelectorAll('.dash-sig-tab').forEach(el => {
        el.classList.toggle('active-tab', el.dataset.tab === window.dashSignalsTab);
    });
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        window.updateDashboardMiniWidgets(latestTelemetryPayload);
    }
}
window.switchDashSignalsTab = switchDashSignalsTab;

function setDashSignalsSort(mode) {
    const valid = ['prio', 'time_asc', 'time_desc', 'threat'];
    window.dashSignalsSort = valid.includes(mode) ? mode : 'prio';
    try { localStorage.setItem('ed_dash_signals_sort', window.dashSignalsSort); } catch (e) {}
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        window.updateDashboardMiniWidgets(latestTelemetryPayload);
    }
}
window.setDashSignalsSort = setDashSignalsSort;

function isDashPureSpaceSignal(sig) {
    if (!sig) return false;
    const cat = String(sig.category || 'OTHER').toUpperCase();
    if (DASH_EXCLUDED_ORBITAL_CATS.has(cat)) return false;
    if (sig.isPersistentFacility && !['GUARDIAN', 'LORE', 'NSP', 'MISSION', 'THARGOID', 'COMBAT'].includes(cat)) return false;
    const rawType = String(sig.signalType || sig.rawType || '').toLowerCase();
    const nm = String(sig.name || '').toLowerCase();
    if (rawType.includes('fleetcarrier') || rawType.includes('station') || rawType.includes('outpost') || rawType.includes('megaship') || rawType.includes('installation') || rawType.includes('touristbeacon')) {
        return false;
    }
    if (/\b(starport|coriolis|orbis|ocellus|outpost|fleet carrier|squadron carrier|stronghold carrier|tourist beacon)\b/i.test(nm)) {
        return false;
    }
    return true;
}

function getDashSignalVisualMeta(sig) {
    const cat = String(sig?.category || 'OTHER').toUpperCase();
    switch (cat) {
        case 'HGE':
            return { color: 'var(--ed-green)', border: 'rgba(0,255,102,0.58)', pillBg: 'rgba(0,255,102,0.14)', label: 'HGE', icon: dashIcon('star', 'High Grade Emissions', 'margin-right:0;') };
        case 'ENCODED':
            return { color: 'var(--ed-highlight)', border: 'rgba(0,209,255,0.44)', pillBg: 'rgba(0,209,255,0.12)', label: 'ENC', icon: dashIcon('scan', 'Encoded Emissions', 'margin-right:0;') };
        case 'DEGRADED':
            return { color: '#e6b873', border: 'rgba(230,184,115,0.42)', pillBg: 'rgba(230,184,115,0.12)', label: 'DEG', icon: dashIcon('mining', 'Degraded Emissions', 'margin-right:0;') };
        case 'THARGOID':
            return { color: 'var(--ed-red)', border: 'rgba(255,58,58,0.65)', pillBg: 'rgba(255,58,58,0.16)', label: 'AX / NHSS', icon: dashIcon('thargoid', 'Thargoid / Non-Human Signal', 'margin-right:0;') };
        case 'COMBAT':
            return { color: '#ff6e4a', border: 'rgba(255,110,74,0.50)', pillBg: 'rgba(255,110,74,0.14)', label: sig.isPowerplay ? 'PP CZ' : 'COMBAT', icon: dashIcon('alert', 'Combat Signal', 'margin-right:0;') };
        case 'GUARDIAN':
            return { color: '#00ffaa', border: 'rgba(0,255,170,0.62)', pillBg: 'rgba(0,255,170,0.15)', label: 'GUARDIAN', icon: dashIcon('guardian', 'Guardian Beacon', 'margin-right:0;') };
        case 'MISSION':
            return { color: '#4da6ff', border: 'rgba(77,166,255,0.62)', pillBg: 'rgba(77,166,255,0.16)', label: 'MISSION', icon: dashIcon('star', 'Mission Target Signal', 'margin-right:0;') };
        case 'LORE': {
            const nm = String(sig?.name || '');
            const lbl = /unregistered comms/i.test(nm) ? 'COMMS' : (/voyager|new horizons|probe/i.test(nm) ? 'PROBE' : 'POST');
            return { color: '#f4a261', border: 'rgba(244,162,97,0.55)', pillBg: 'rgba(244,162,97,0.14)', label: lbl, icon: dashIcon('scan', 'Deep-Space Lore / Comms Signal', 'margin-right:0;') };
        }
        case 'NSP':
            return { color: '#ffd166', border: 'rgba(255,209,102,0.55)', pillBg: 'rgba(255,209,102,0.14)', label: 'NSP', icon: dashIcon('bio', 'Notable Stellar Phenomena', 'margin-right:0;') };
        default:
            return { color: '#9bb0c9', border: 'rgba(140,172,208,0.32)', pillBg: 'rgba(140,172,208,0.10)', label: 'USS', icon: dashIcon('poi', 'Space Signal', 'margin-right:0;') };
    }
}

function getDashSignalGroupKey(sig) {
    const cat = String(sig?.category || 'OTHER').toUpperCase();
    if (['HGE', 'ENCODED', 'DEGRADED'].includes(cat)) return 'mats';
    if (['COMBAT', 'THARGOID'].includes(cat) || !!sig?.isPowerplay) return 'combat';
    return 'special';
}

function renderDashSpaceSignalsMonitor(exp) {
    if (!dashWidgetsState.panelMiniHge || !exp) return;

    const now = Date.now();
    const allSigs = (Array.isArray(exp.signals) ? exp.signals : [])
        .filter(s => isDashPureSpaceSignal(s) && (!s.expiresAt || s.expiresAt > now));
    const totalCount = allSigs.length;

    const counts = {
        all: totalCount,
        mats: 0,
        combat: 0,
        special: 0,
        hge: 0,
        ax: 0,
        grd: 0
    };
    allSigs.forEach(s => {
        const grp = getDashSignalGroupKey(s);
        counts[grp] = (counts[grp] || 0) + 1;
        if (s.isHGE) counts.hge++;
        if (s.category === 'THARGOID') counts.ax++;
        if (s.category === 'GUARDIAN') counts.grd++;
    });

    const fssBadge = document.getElementById('miniSigFssBadge');
    if (fssBadge) {
        fssBadge.className = `ed-badge ${totalCount > 0 ? 'info' : ''}`;
        fssBadge.innerText = `${totalCount} SIG`;
        fssBadge.title = `${totalCount} active space signals detected in current system (excluding starports, stations & carriers)`;
    }
    const badgeEl = document.getElementById('miniHgeBadge');
    if (badgeEl) {
        badgeEl.style.display = counts.hge > 0 ? 'inline-block' : 'none';
        badgeEl.className = 'ed-badge ok';
        badgeEl.innerText = `${counts.hge} HGE`;
    }
    const axBadge = document.getElementById('miniSigAxBadge');
    if (axBadge) {
        axBadge.style.display = counts.ax > 0 ? 'inline-block' : 'none';
        axBadge.innerText = `${counts.ax} AX`;
    }
    const grdBadge = document.getElementById('miniSigGrdBadge');
    if (grdBadge) {
        grdBadge.style.display = counts.grd > 0 ? 'inline-block' : 'none';
        grdBadge.innerText = `${counts.grd} GRD`;
    }
    const sortSel = document.getElementById('miniSigSortSelect');
    if (sortSel && sortSel.value !== window.dashSignalsSort) {
        sortSel.value = window.dashSignalsSort;
    }

    const dropEl = document.getElementById('miniHgeDrop');
    if (dropEl) {
        const alg = exp.systemAllegiance && exp.systemAllegiance !== '---' ? exp.systemAllegiance : '';
        const st = exp.systemState && exp.systemState !== 'None' && exp.systemState !== '---' ? exp.systemState : '';
        const ctxTag = [alg, st].filter(Boolean).join(' · ');
        const predTxt = exp.hgePrediction || '---';
        dropEl.innerHTML = `${dashEsc(predTxt)}${ctxTag ? ` <span style="color:#8fa3bc; font-size:10px;">(${dashEsc(ctxTag)})</span>` : ''}`;
    }

    const tabLabels = [
        ['miniSigTabAll', 'all', `ALL (${counts.all})`],
        ['miniSigTabMats', 'mats', `HGE/MATS (${counts.mats})`],
        ['miniSigTabCombat', 'combat', `COMBAT/AX (${counts.combat})`],
        ['miniSigTabSpecial', 'special', `MISSION/SPEC (${counts.special})`]
    ];
    tabLabels.forEach(([id, key, txt]) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerText = txt;
        el.classList.toggle('active-tab', window.dashSignalsTab === key);
    });

    const activeTab = window.dashSignalsTab || 'all';
    const filtered = (activeTab === 'all' ? allSigs.slice() : allSigs.filter(s => getDashSignalGroupKey(s) === activeTab));

    const sortMode = window.dashSignalsSort || 'prio';
    if (sortMode === 'time_asc') {
        filtered.sort((a, b) => {
            const ta = a.expiresAt ? a.expiresAt : Number.MAX_SAFE_INTEGER;
            const tb = b.expiresAt ? b.expiresAt : Number.MAX_SAFE_INTEGER;
            if (ta !== tb) return ta - tb;
            return String(a.name || '').localeCompare(String(b.name || ''));
        });
    } else if (sortMode === 'time_desc') {
        filtered.sort((a, b) => {
            const ta = a.expiresAt ? a.expiresAt : -1;
            const tb = b.expiresAt ? b.expiresAt : -1;
            if (tb !== ta) return tb - ta;
            return String(a.name || '').localeCompare(String(b.name || ''));
        });
    } else if (sortMode === 'threat') {
        filtered.sort((a, b) => {
            const tha = a.threatLevel !== null && a.threatLevel !== undefined ? Number(a.threatLevel) : -1;
            const thb = b.threatLevel !== null && b.threatLevel !== undefined ? Number(b.threatLevel) : -1;
            if (thb !== tha) return thb - tha;
            const ta = a.expiresAt ? a.expiresAt : Number.MAX_SAFE_INTEGER;
            const tb = b.expiresAt ? b.expiresAt : Number.MAX_SAFE_INTEGER;
            return ta - tb;
        });
    }

    const listEl = document.getElementById('miniHgeList');
    if (!listEl) return;

    let html = '';
    if (allSigs.length === 0) {
        html = `<div style="color:#7789a0; text-align:center; padding:18px 8px; font-style:italic; font-size:11px; line-height:1.45;">No active space signals detected yet. Tune Full Spectrum System Scanner or scan the Nav Beacon for HGE, Encoded, Mission Targets, NHSS &amp; Combat Zones.</div>`;
    } else if (filtered.length === 0) {
        html = `<div style="color:#7789a0; text-align:center; padding:16px 8px; font-style:italic; font-size:11px;">No signals in this filter category (${totalCount} active in system).</div>`;
    } else {
        html = filtered.slice(0, 250).map(s => {
            const meta = getDashSignalVisualMeta(s);
            const hasThr = s.threatLevel !== null && s.threatLevel !== undefined;
            const thrNum = hasThr ? Number(s.threatLevel) : -1;
            const thrCol = thrNum >= 5 ? 'var(--ed-red)' : (thrNum >= 3 ? 'var(--ed-warning)' : '#8fa3bc');
            const thrPill = hasThr
                ? `<span style="font-size:9.5px; font-weight:bold; padding:1px 5px; border:1px solid ${thrCol}; color:${thrCol}; background:rgba(0,0,0,0.45); border-radius:2px; flex-shrink:0;">THR ${thrNum}</span>`
                : '';

            let timerHtml = '';
            let barHtml = '';
            if (s.expiresAt) {
                const remSec = Math.max(0, Math.floor((s.expiresAt - now) / 1000));
                const tCol = remSec <= 180 ? 'var(--ed-red)' : (remSec <= 600 ? 'var(--ed-warning)' : 'var(--ed-green)');
                const initDur = Math.max(remSec, Number(s.initialDurationSec || 1800));
                const pct = Math.max(0, Math.min(100, Math.round((remSec / Math.max(1, initDur)) * 100)));
                timerHtml = `<span data-sig-expires="${s.expiresAt}" data-sig-init="${initDur}" style="color:${tCol}; font-weight:bold; font-size:11px; flex-shrink:0; display:inline-flex; align-items:center; gap:3px;">${dashIcon('clock', 'Time Remaining', 'margin-right:0;')}<span class="sig-cd-txt">${dashFmtCountdown(s.expiresAt)}</span></span>`;
                barHtml = `<div style="height:2px; background:rgba(255,255,255,0.08); margin-top:4px; overflow:hidden;"><div class="sig-cd-bar" data-sig-bar-expires="${s.expiresAt}" data-sig-bar-init="${initDur}" style="height:100%; width:${pct}%; background:${tCol}; transition:width 0.9s linear;"></div></div>`;
            } else if (s.category === 'GUARDIAN' || s.category === 'LORE' || s.category === 'NSP') {
                timerHtml = `<span style="color:${meta.color}; font-size:9.5px; letter-spacing:0.5px; flex-shrink:0;">CONCENTRATED</span>`;
            }

            const detailBits = [];
            if (s.predictedDrop) {
                detailBits.push(`<span style="color:${s.isHGE ? 'var(--ed-green)' : '#c8d6e5'};">${dashEsc(s.predictedDrop)}</span>`);
            } else if (s.signalIntel) {
                detailBits.push(`<span style="color:#b8cbe0;">${dashEsc(s.signalIntel)}</span>`);
            }
            const facBits = [s.spawningFaction, s.spawningState].filter(Boolean).join(' · ');
            if (facBits) {
                detailBits.push(`<span style="color:#8fa3bc;">${dashEsc(facBits)}</span>`);
            } else if (s.spawningPower && !s.opposingPower) {
                const spm = typeof window.edPowerplayMeta === 'function' ? window.edPowerplayMeta(s.spawningPower) : null; const spi = typeof window.edPowerplayIcon === 'function' ? window.edPowerplayIcon(s.spawningPower, 13) : ''; detailBits.push(`<span style="display:inline-flex; align-items:center; gap:3px; color:${spm ? spm.color : '#ff9e57'}; font-weight:bold;">${spi}<span>${dashEsc(s.spawningPower)}</span></span>`);
            }

            return `
                <div style="padding:6px 8px; background:rgba(0,0,0,0.48); border:1px solid ${meta.border}; border-left:3px solid ${meta.color}; border-radius:2px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <div style="display:flex; align-items:center; gap:5px; min-width:0; flex:1;">
                            <span style="display:inline-flex; align-items:center; gap:3px; padding:1px 5px; font-size:9.5px; font-weight:bold; color:${meta.color}; background:${meta.pillBg}; border:1px solid ${meta.border}; border-radius:2px; flex-shrink:0;">${meta.icon}<span>${meta.label}</span></span>
                            <span style="color:${(s.isHGE || s.category === 'GUARDIAN' || s.category === 'MISSION') ? '#ffffff' : '#dce6f2'}; font-weight:${(s.isHGE || ['THARGOID', 'GUARDIAN', 'NSP', 'MISSION', 'LORE'].includes(s.category)) ? 'bold' : 'normal'}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(s.name)}">${dashEsc(s.name)}</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            ${thrPill}
                            ${timerHtml}
                        </div>
                    </div>
                    ${detailBits.length > 0 ? `<div style="margin-top:3px; font-size:10px; line-height:1.35; display:flex; justify-content:space-between; flex-wrap:wrap; gap:4px 10px;">${detailBits.join('')}</div>` : ''}
                    ${barHtml}
                </div>
            `;
        }).join('');
    }

    dashSetHtmlPreserveScroll(listEl, html);
}

// Smooth 1-second live countdown ticker for Space Signals & FSS Monitor
if (!window._edDashSigTimerStarted) {
    window._edDashSigTimerStarted = true;
    setInterval(() => {
        const panel = document.getElementById('panelMiniHge');
        if (!panel || panel.classList.contains('widget-hidden') || panel.offsetParent === null) return;
        const now = Date.now();
        panel.querySelectorAll('[data-sig-expires]').forEach(el => {
            const expAt = Number(el.dataset.sigExpires || 0);
            if (!expAt) return;
            const remSec = Math.max(0, Math.floor((expAt - now) / 1000));
            const txtEl = el.querySelector('.sig-cd-txt');
            if (txtEl) txtEl.innerText = dashFmtCountdown(expAt);
            const col = remSec === 0 ? '#7789a0' : (remSec <= 180 ? 'var(--ed-red)' : (remSec <= 600 ? 'var(--ed-warning)' : 'var(--ed-green)'));
            el.style.color = col;
        });
        panel.querySelectorAll('[data-sig-bar-expires]').forEach(bar => {
            const expAt = Number(bar.dataset.sigBarExpires || 0);
            const initDur = Math.max(1, Number(bar.dataset.sigBarInit || 1800));
            const remSec = Math.max(0, Math.floor((expAt - now) / 1000));
            const pct = Math.max(0, Math.min(100, Math.round((remSec / initDur) * 100)));
            bar.style.width = `${pct}%`;
            bar.style.background = remSec <= 180 ? 'var(--ed-red)' : (remSec <= 600 ? 'var(--ed-warning)' : 'var(--ed-green)');
        });
    }, 1000);
}

// =========================================================================
// CC-23: DEDICATED MINING OPS & HAULING / TRADE TRACKER WINDOWS
function getDashMtBaseline() {
    try {
        const raw = JSON.parse(localStorage.getItem('ed_dash_mt_baseline'));
        if (raw && typeof raw === 'object') return raw;
    } catch (e) {}
    return null;
}

function resetDashMiningRun() {
    const j = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.journal) || {};
    const m = j.mining || {};
    const prev = getDashMtBaseline() || {};
    const snap = {
        ...prev,
        miningResetAtMs: Date.now(),
        resetAtMs: Date.now(),
        prospectedCount: Number(m.prospectedCount || 0),
        highValueProspectCount: Number(m.highValueProspectCount || 0),
        coreCount: Number(m.coreCount || 0),
        crackedCount: Number(m.crackedCount || 0),
        refinedTotal: Number(m.refinedTotal || 0),
        refinedCounts: Object.fromEntries((m.refinedList || []).map(x => [x.key, Number(x.count || 0)]))
    };
    try { localStorage.setItem('ed_dash_mt_baseline', JSON.stringify(snap)); } catch (e) {}
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashMiningPanel(latestTelemetryPayload);
    }
}
window.resetDashMiningRun = resetDashMiningRun;

function resetDashHaulingRun() {
    const j = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.journal) || {};
    const t = j.trade || {};
    const prev = getDashMtBaseline() || {};
    const snap = {
        ...prev,
        tradeJournalFile: String(t.journalFile || ''),
        tradeResetAtMs: Date.now(),
        sessionProfit: Number(t.sessionProfit || 0),
        sessionRevenue: Number(t.sessionRevenue || 0),
        sessionSpent: Number(t.sessionSpent || 0),
        sessionCostBasisSold: Number(t.sessionCostBasisSold || 0),
        sessionTonnesSold: Number(t.sessionTonnesSold || 0),
        sessionTonnesBought: Number(t.sessionTonnesBought || 0)
    };
    try { localStorage.setItem('ed_dash_mt_baseline', JSON.stringify(snap)); } catch (e) {}
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashHaulingPanel(latestTelemetryPayload);
    }
}
window.resetDashHaulingRun = resetDashHaulingRun;
window.resetDashMiningTradeRun = function() { resetDashMiningRun(); resetDashHaulingRun(); };

function renderDashMiningPanel(payload) {
    if (!dashWidgetsState.panelMining) return;
    const bodyEl = document.getElementById('dashMiningBody');
    if (!bodyEl) return;

    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const exp = (payload && payload.explorer) || (typeof window.latestExplorerData !== 'undefined' ? window.latestExplorerData : null);
    const m = j.mining || {};

    let base = getDashMtBaseline();
    if (base && Number(m.refinedTotal || 0) < Number(base.refinedTotal || 0)) {
        base = { ...base, refinedTotal: 0, prospectedCount: 0, coreCount: 0, crackedCount: 0, refinedCounts: {}, miningResetAtMs: 0 };
    }

    const refinedRun = Math.max(0, Number(m.refinedTotal || 0) - Number(base?.refinedTotal || 0));
    const prospRun = Math.max(0, Number(m.prospectedCount || 0) - Number(base?.prospectedCount || 0));
    const coreRun = Math.max(0, Number(m.coreCount || 0) - Number(base?.coreCount || 0));
    const crackedRun = Math.max(0, Number(m.crackedCount || 0) - Number(base?.crackedCount || 0));

    const limpets = Number(m.limpetCount ?? 0);
    const hasLimCtrl = !!m.hasLimpetController;
    const cargoUsed = Number(m.cargoUsed || 0);
    const cargoCap = Number(m.cargoCapacity || 0);
    const refInfo = m.refinery || { fitted: false, bins: 0, label: '' };

    // Header Status & Prominent Limpet Counter Badge
    const limBadge = document.getElementById('miningLimpetBadge');
    if (limBadge) {
        const cls = (hasLimCtrl && limpets <= 5) ? 'danger' : ((hasLimCtrl && limpets <= 15) ? 'warn' : (limpets > 0 ? 'info' : ''));
        limBadge.className = `ed-badge ${cls}`;
        limBadge.innerText = `LIMPETS: ${limpets}`;
        limBadge.title = hasLimCtrl && limpets <= 5
            ? 'Low Limpets — synthesize or restock Limpets soon!'
            : `Onboard Limpets in Cargo Hold (${limpets})`;
    }
    const statusBadge = document.getElementById('miningStatusBadge');
    if (statusBadge) {
        const lp = m.lastProspected;
        if (lp && lp.motherlode && !lp.depleted) {
            statusBadge.className = 'ed-badge ok';
            statusBadge.innerText = '★ CORE';
        } else if (lp && lp.isHighYield && !lp.depleted) {
            statusBadge.className = 'ed-badge ok';
            statusBadge.innerText = 'HIGH YIELD';
        } else if (refinedRun > 0 || prospRun > 0) {
            statusBadge.className = 'ed-badge info';
            statusBadge.innerText = `${refinedRun} T`;
        } else {
            statusBadge.className = 'ed-badge info';
            statusBadge.innerText = 'STANDBY';
        }
    }

    const startMs = Number(base?.miningResetAtMs || base?.resetAtMs || m.sessionStartMs || 0);
    const elapsedHrs = startMs > 0 ? Math.max(1 / 60, (Date.now() - startMs) / 3600000) : 0;
    const ratePerHr = (refinedRun > 0 && elapsedHrs > 0) ? Math.round(refinedRun / elapsedHrs) : 0;
    const estCargoVal = Number(m.estCargoValue || 0);
    const cargoMinedT = Number(m.cargoMinedTonnes || 0);

    // 1. Low-Limpet Alert Banner
    let limAlertHtml = '';
    if (hasLimCtrl && limpets === 0) {
        limAlertHtml = `<div style="padding:5px 8px; margin-bottom:6px; background:rgba(255,46,46,0.16); border:1px solid var(--ed-red); border-left:3px solid var(--ed-red); color:#ffd2d2; font-size:10px;"><b>⚠ ZERO LIMPETS ONBOARD</b> — Synthesize Limpets (10 Iron + 10 Nickel) or restock at a station.</div>`;
    } else if (hasLimCtrl && limpets <= 8) {
        limAlertHtml = `<div style="padding:4px 8px; margin-bottom:6px; background:rgba(255,196,40,0.12); border:1px solid rgba(255,196,40,0.55); border-left:3px solid #ffd166; color:#ffe9b0; font-size:10px;"><b>⚠ LOW LIMPETS (${limpets} LEFT)</b> — Monitor collector &amp; prospector usage.</div>`;
    }

    // 2. Mining KPI Row
    const kpiHtml = `
        <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:5px; margin-bottom:6px;">
            <div class="mini-kpi-box" style="padding:4px 6px;">
                <div class="mini-kpi-label">REFINED</div>
                <div style="color:var(--ed-green); font-weight:bold; font-size:12px;">${refinedRun} T</div>
            </div>
            <div class="mini-kpi-box" style="padding:4px 6px;">
                <div class="mini-kpi-label">RATE</div>
                <div style="color:var(--ed-highlight); font-weight:bold; font-size:12px;">${ratePerHr > 0 ? `${ratePerHr} T/h` : '—'}</div>
            </div>
            <div class="mini-kpi-box" style="padding:4px 6px;" title="Estimated galactic average value of mined minerals currently in Cargo Hold (${cargoMinedT} T)">
                <div class="mini-kpi-label">ORE VALUE</div>
                <div style="color:var(--ed-orange); font-weight:bold; font-size:12px;">${estCargoVal > 0 ? dashFmtCR(estCargoVal) : '0 CR'}</div>
            </div>
            <div class="mini-kpi-box" style="padding:4px 6px;" title="Prospected asteroids (${coreRun} Core motherlodes, ${crackedRun} cracked)">
                <div class="mini-kpi-label">ROCKS</div>
                <div style="color:#fff; font-weight:bold; font-size:12px;">${prospRun}${coreRun > 0 ? ` <span style="color:#ffd166; font-size:10px;">(${coreRun}★)</span>` : ''}</div>
            </div>
        </div>
    `;

    // 3. Cargo Hold + Refinery Spec Strip
    let holdBarHtml = '';
    if (cargoCap > 0 || refInfo.fitted) {
        const fillPct = cargoCap > 0 ? Math.min(100, Math.round((cargoUsed / cargoCap) * 100)) : 0;
        const barCol = fillPct >= 95 ? 'var(--ed-red)' : (fillPct >= 80 ? 'var(--ed-warning)' : 'var(--ed-green)');
        holdBarHtml = `
            <div style="padding:5px 7px; margin-bottom:6px; background:rgba(0,0,0,0.44); border:1px solid var(--ed-border);">
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; gap:6px; margin-bottom:${cargoCap > 0 ? '3px' : '0'};">
                    <span style="color:#9bb0c9;">HOLD: <b style="color:#fff;">${cargoUsed}${cargoCap > 0 ? `/${cargoCap}` : ''} T</b> <span style="color:#7789a0;">(${cargoMinedT}T ore · ${limpets} lim)</span></span>
                    ${refInfo.fitted ? `<span style="color:var(--ed-highlight); font-weight:bold; flex-shrink:0;">${dashEsc(refInfo.label)}</span>` : ''}
                </div>
                ${cargoCap > 0 ? `<div class="ed-bar-track" style="height:4px;"><div class="ed-bar-fill" style="width:${fillPct}%; background:${barCol};"></div></div>` : ''}
            </div>
        `;
    }

    // 4. Active Prospector Card
    const lp = m.lastProspected;
    let activeRockHtml = '';
    if (!lp) {
        activeRockHtml = `
            <div style="padding:11px 8px; text-align:center; background:rgba(0,0,0,0.42); border:1px dashed var(--ed-border); color:#7789a0; font-size:11px; font-style:italic; margin-bottom:6px;">
                Fire a Prospector Limpet at an asteroid to inspect live mineral %, Core motherlodes &amp; yield alerts.
            </div>
        `;
    } else {
        const contCol = lp.content === 'High' ? 'var(--ed-green)' : (lp.content === 'Medium' ? 'var(--ed-warning)' : '#8fa3bc');
        const remCol = lp.remaining <= 0 ? 'var(--ed-red)' : (lp.remaining <= 25 ? 'var(--ed-warning)' : 'var(--ed-highlight)');
        const coreBanner = lp.motherlode
            ? `<div style="padding:4px 7px; margin-bottom:5px; background:rgba(255,209,102,0.16); border:1px solid #ffd166; color:#ffd166; font-weight:bold; font-size:11px; display:flex; justify-content:space-between; align-items:center;">
                   <span>★ CORE MOTHERLODE: ${dashEsc(lp.motherlode.toUpperCase())}</span>
                   ${lp.motherlodePrice > 0 ? `<span style="color:#fff; font-size:10px;">~${dashFmtCR(lp.motherlodePrice)}/t</span>` : ''}
               </div>`
            : '';

        const matsHtml = (Array.isArray(lp.materials) && lp.materials.length > 0)
            ? lp.materials.map(mat => {
                const pct = Math.max(0, Math.min(100, Number(mat.proportion || 0)));
                const barCol = mat.isHighValue ? (pct >= 25 ? 'var(--ed-green)' : '#ffd166') : 'var(--ed-highlight)';
                const txtCol = mat.isHighValue ? (pct >= 25 ? 'var(--ed-green)' : '#ffd166') : '#dce6f2';
                return `
                    <div style="margin-bottom:4px;">
                        <div style="display:flex; justify-content:space-between; font-size:10.5px; margin-bottom:2px;">
                            <span style="color:${txtCol}; font-weight:${mat.isHighValue ? 'bold' : 'normal'};">${mat.isHighValue ? '★ ' : ''}${dashEsc(mat.name)}</span>
                            <span style="color:${txtCol}; font-weight:bold;">${pct.toFixed(1)}%${mat.refPrice > 0 ? ` <span style="color:#8fa3bc; font-weight:normal; font-size:9.5px;">(~${dashFmtCR(mat.refPrice)}/t)</span>` : ''}</span>
                        </div>
                        <div class="ed-bar-track" style="height:4px;"><div class="ed-bar-fill" style="width:${Math.min(100, pct * 1.45).toFixed(1)}%; background:${barCol};"></div></div>
                    </div>
                `;
            }).join('')
            : `<div style="color:#7789a0; font-size:10.5px; font-style:italic;">No surface minerals reported.</div>`;

        activeRockHtml = `
            <div style="padding:7px 8px; background:rgba(0,0,0,0.52); border:1px solid ${lp.isHighYield ? 'rgba(0,255,102,0.55)' : 'var(--ed-border)'}; border-left:3px solid ${lp.motherlode ? '#ffd166' : (lp.isHighYield ? 'var(--ed-green)' : 'var(--ed-highlight)')}; margin-bottom:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px; font-size:10.5px;">
                    <span style="color:#fff; font-weight:bold; letter-spacing:0.6px;">ACTIVE PROSPECTOR</span>
                    <div style="display:flex; gap:5px; align-items:center;">
                        <span style="padding:1px 5px; border:1px solid ${contCol}; color:${contCol}; font-size:9.5px; font-weight:bold;">CONTENT: ${dashEsc(lp.content.toUpperCase())}</span>
                        <span style="padding:1px 5px; border:1px solid ${remCol}; color:${remCol}; font-size:9.5px; font-weight:bold;">${lp.remaining <= 0 ? 'DEPLETED' : `REM ${lp.remaining}%`}</span>
                    </div>
                </div>
                ${coreBanner}
                ${matsHtml}
            </div>
        `;
    }

    // 5. Refined This Run Pills
    const baseRef = base?.refinedCounts || {};
    const refItems = (Array.isArray(m.refinedList) ? m.refinedList : [])
        .map(r => ({ ...r, runCount: Math.max(0, Number(r.count || 0) - Number(baseRef[r.key] || 0)) }))
        .filter(r => r.runCount > 0);
    const refHtml = refItems.length > 0
        ? `<div style="margin-bottom:6px;">
               <div style="font-size:9.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:0.8px; margin-bottom:4px;">REFINED THIS RUN</div>
               <div style="display:flex; flex-wrap:wrap; gap:4px;">
                   ${refItems.map(r => `<span style="padding:2px 6px; background:rgba(0,0,0,0.45); border:1px solid ${r.isHighValue ? 'rgba(0,255,102,0.45)' : 'var(--ed-border)'}; color:${r.isHighValue ? 'var(--ed-green)' : '#dce6f2'}; font-size:10px; font-weight:bold;">${dashEsc(r.name)} ×${r.runCount}</span>`).join('')}
               </div>
           </div>`
        : '';

    // 6. Current System Ring Reserves & Scanned Hotspots (live from explorer bodies)
    let ringsHotspotsHtml = '';
    const expBodies = Array.isArray(exp?.bodies) ? exp.bodies : [];
    const ringedBodies = expBodies.filter(b => b && (Array.isArray(b.ringHotspots) && b.ringHotspots.length > 0 || (Array.isArray(b.rings) && b.rings.length > 0)));
    const hotspotBodies = ringedBodies.filter(b => Array.isArray(b.ringHotspots) && b.ringHotspots.length > 0);
    const metallicRings = ringedBodies.filter(b => (b.rings || []).some(r => /metallic|icy|metalrich/i.test(String(r.ringClass || ''))));
    if (hotspotBodies.length > 0 || metallicRings.length > 0) {
        const resLvl = expBodies.find(b => b.reserveLevel)?.reserveLevel || '';
        const cleanRes = String(resLvl).replace(/Resources$/i, '').replace(/^ReserveLevel_/i, '').trim();
        const rows = (hotspotBodies.length > 0 ? hotspotBodies : metallicRings.slice(0, 4)).map(b => {
            const hs = Array.isArray(b.ringHotspots) ? b.ringHotspots : [];
            const rTypes = Array.from(new Set((b.rings || []).map(r => String(r.ringClass || '').replace(/^eRingClass_/i, ''))));
            const rightTxt = hs.length > 0
                ? hs.slice(0, 4).map(h => `<span style="color:#ffd166; font-weight:bold;">${dashEsc(h.name)} ×${h.count || 1}</span>`).join(' · ')
                : `<span style="color:#9bb0c9;">${dashEsc(rTypes.join(', '))}</span>`;
            return `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:2.5px 5px; background:rgba(0,0,0,0.36); border:1px solid rgba(255,209,102,0.16); font-size:9.8px;">
                <span style="color:#fff; font-weight:bold; flex-shrink:0;">${dashEsc(b.shortName || b.name)}</span>
                <span style="text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${rightTxt}</span>
            </div>`;
        }).join('');
        ringsHotspotsHtml = `
            <div style="margin-bottom:6px;">
                <div style="display:flex; justify-content:space-between; font-size:9.5px; color:#ffd166; font-weight:bold; letter-spacing:0.8px; margin-bottom:3px;">
                    <span>${hotspotBodies.length > 0 ? 'SCANNED RING HOTSPOTS' : 'SYSTEM RINGS'}</span>
                    ${cleanRes ? `<span style="color:var(--ed-green);">${dashEsc(cleanRes.toUpperCase())} RESERVES</span>` : ''}
                </div>
                <div style="display:flex; flex-direction:column; gap:3px;">${rows}</div>
            </div>
        `;
    }

    // 7. Recent Prospects
    const recents = (Array.isArray(m.recentProspects) ? m.recentProspects : [])
        .filter(r => !base?.miningResetAtMs || (r.tsMs && r.tsMs >= base.miningResetAtMs))
        .slice(1, 7);
    const histHtml = recents.length > 0
        ? `<div>
               <div style="font-size:9.5px; color:#8fa3bc; font-weight:bold; letter-spacing:0.8px; margin-bottom:3px;">RECENT PROSPECTS</div>
               <div style="display:flex; flex-direction:column; gap:3px;">
                   ${recents.map(r => {
                       const lbl = r.motherlode
                           ? `<span style="color:#ffd166; font-weight:bold;">★ CORE: ${dashEsc(r.motherlode)}</span>`
                           : `<span style="color:${r.isHighYield ? 'var(--ed-green)' : '#c8d6e5'};">${dashEsc(r.topHighName || 'Rock')} ${r.topHighPct ? `${r.topHighPct.toFixed(1)}%` : ''}</span>`;
                       return `<div style="display:flex; justify-content:space-between; align-items:center; padding:3px 6px; background:rgba(0,0,0,0.36); border:1px solid rgba(255,255,255,0.06); font-size:10px;">
                           ${lbl}
                           <span style="color:#8fa3bc;">${dashEsc(r.content)} · ${r.remaining <= 0 ? '0%' : `${r.remaining}%`}</span>
                       </div>`;
                   }).join('')}
               </div>
           </div>`
        : '';

    dashSetHtmlPreserveScroll(bodyEl, limAlertHtml + kpiHtml + holdBarHtml + activeRockHtml + refHtml + ringsHotspotsHtml + histHtml);
}
window.renderDashMiningPanel = renderDashMiningPanel;

function trFmtShortStation(raw) {
    const s = String(raw || '').trim();
    if (!s) return '—';
    return s
        .replace(/^Planetary Construction Site:\s*/i, 'CS: ')
        .replace(/^Orbital Construction Site:\s*/i, 'CS: ')
        .replace(/^System Colonisation Ship\s*/i, 'ColShip ');
}

function renderDashHaulingPanel(payload) {
    if (!dashWidgetsState.panelHauling) return;
    const bodyEl = document.getElementById('dashHaulingBody');
    const fixedTopEl = document.getElementById('dashHaulingFixedTop');
    if (!bodyEl) return;

    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const t = j.trade || {};
    const dm = t.dockedMarket || { isDocked: false, source: 'none', needsMarketOpen: false };
    const cargoRows = (Array.isArray(t.cargoRows) ? t.cargoRows : []).filter(r => !r.isLimpet);

    let base = getDashMtBaseline();
    const curJFile = String(t.journalFile || '');
    const staleBase = !base || !base.tradeJournalFile ||
        (curJFile && base.tradeJournalFile !== curJFile) ||
        Number(t.sessionTonnesSold || 0) < Number(base.sessionTonnesSold || 0) ||
        Number(t.sessionTonnesBought || 0) < Number(base.sessionTonnesBought || 0) ||
        Number(t.sessionRevenue || 0) < Number(base.sessionRevenue || 0) ||
        Number(t.sessionSpent || 0) < Number(base.sessionSpent || 0);
    if (staleBase) {
        base = {
            ...(base || {}),
            tradeJournalFile: curJFile,
            sessionProfit: 0,
            sessionRevenue: 0,
            sessionSpent: 0,
            sessionCostBasisSold: 0,
            sessionTonnesSold: 0,
            sessionTonnesBought: 0,
            tradeResetAtMs: 0
        };
    }

    const tradeRevRun = Math.max(0, Number(t.sessionRevenue || 0) - Number(base.sessionRevenue || 0));
    const tradeSpentRun = Math.max(0, Number(t.sessionSpent || 0) - Number(base.sessionSpent || 0));
    const tradeProfitRun = Number(t.sessionProfit || 0) - Number(base.sessionProfit || 0);
    const tradeCostSoldRun = Math.max(0, Number(t.sessionCostBasisSold || 0) - Number(base.sessionCostBasisSold || 0));
    const tradeSoldRun = Math.max(0, Number(t.sessionTonnesSold || 0) - Number(base.sessionTonnesSold || 0));
    const tradeBoughtRun = Math.max(0, Number(t.sessionTonnesBought || 0) - Number(base.sessionTonnesBought || 0));

    const cargoUsed = Number(t.cargoUsed || 0);
    const cargoCap = Number(t.cargoCapacity || 0);
    const missionCargoT = Number(t.missionCargoTonnes || 0);

    const profitCol = tradeProfitRun > 0 ? 'var(--ed-green)' : (tradeProfitRun < 0 ? 'var(--ed-red)' : '#dce6f2');
    const profitSign = tradeProfitRun > 0 ? '+' : (tradeProfitRun < 0 ? '-' : '');

    let totalPctVal = null;
    if (tradeCostSoldRun > 0) {
        totalPctVal = (tradeProfitRun / tradeCostSoldRun) * 100;
    } else if (tradeSpentRun > 0 && tradeRevRun > 0) {
        totalPctVal = (tradeProfitRun / tradeSpentRun) * 100;
    }
    const pctCol = totalPctVal === null
        ? '#9bb0c9'
        : (totalPctVal > 0 ? 'var(--ed-green)' : (totalPctVal < 0 ? 'var(--ed-red)' : '#dce6f2'));
    const pctDisplay = totalPctVal === null
        ? '0.00%'
        : `${totalPctVal > 0 ? '+' : ''}${totalPctVal.toFixed(2)}%`;

    const kpiTitleStyle = 'display:inline-block; color:#ffffff; font-weight:bold; font-size:11px; letter-spacing:0.9px; border-bottom:1px solid rgba(255,255,255,0.52); padding-bottom:2px; margin-bottom:4px;';

    // 1. Fixed 4-KPI Bar (REVENUE | CR SPENT | NET PROFIT | TOTAL %)
    const tradeKpiHtml = `
        <div style="display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap:6px; margin-bottom:7px;">
            <div class="mini-kpi-box" style="padding:6px 8px;" title="Total revenue (omzet) from Market sales & Station Build deliveries">
                <div style="${kpiTitleStyle}">REVENUE</div>
                <div style="color:var(--ed-highlight); font-weight:bold; font-size:14.5px; line-height:1.2;">${tradeRevRun > 0 ? `+${dashFmtCR(tradeRevRun)}` : '0 CR'}</div>
                <div style="font-size:11px; color:#9bb0c9; margin-top:2px;">${tradeSoldRun.toLocaleString()} T deliv</div>
            </div>
            <div class="mini-kpi-box" style="padding:6px 8px;" title="Total credits spent purchasing cargo">
                <div style="${kpiTitleStyle}">CR SPENT</div>
                <div style="color:var(--ed-orange); font-weight:bold; font-size:14.5px; line-height:1.2;">${tradeSpentRun > 0 ? `-${dashFmtCR(tradeSpentRun)}` : '0 CR'}</div>
                <div style="font-size:11px; color:#9bb0c9; margin-top:2px;">${tradeBoughtRun.toLocaleString()} T bought</div>
            </div>
            <div class="mini-kpi-box" style="padding:6px 8px;" title="Net profit or loss across Market sales & Station Build deliveries">
                <div style="${kpiTitleStyle}">NET PROFIT</div>
                <div style="color:${profitCol}; font-weight:bold; font-size:14.5px; line-height:1.2;">${profitSign}${dashFmtCR(Math.abs(tradeProfitRun))}</div>
                <div style="font-size:11px; color:#9bb0c9; margin-top:2px;">${tradeSoldRun > 0 ? `${Math.round(tradeProfitRun / tradeSoldRun) >= 0 ? '+' : ''}${dashFmtCR(Math.round(tradeProfitRun / tradeSoldRun))}/t` : '—'}</div>
            </div>
            <div class="mini-kpi-box" style="padding:6px 8px;" title="Total return percentage (profit / cost of delivered cargo)">
                <div style="${kpiTitleStyle}">TOTAL %</div>
                <div style="color:${pctCol}; font-weight:bold; font-size:14.5px; line-height:1.2;">${pctDisplay}</div>
                <div style="font-size:11px; color:#9bb0c9; margin-top:2px;">${totalPctVal === null ? 'no sales' : (totalPctVal >= 0 ? 'profit' : 'loss')}</div>
            </div>
        </div>
    `;

    // 2. Fixed Cargo Hold Capacity Gauge
    let cargoGaugeHtml = '';
    if (cargoCap > 0 || cargoUsed > 0) {
        const pct = cargoCap > 0 ? Math.min(100, Math.round((cargoUsed / cargoCap) * 100)) : 0;
        const freeT = Math.max(0, cargoCap - cargoUsed);
        const barCol = pct >= 98 ? 'var(--ed-orange)' : (pct >= 75 ? 'var(--ed-highlight)' : 'var(--ed-green)');
        cargoGaugeHtml = `
            <div style="padding:6px 8px; margin-bottom:7px; background:rgba(0,0,0,0.46); border:1px solid var(--ed-border); font-size:var(--ed-fs-table);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <span style="color:#b7c4d4;">CARGO HOLD: <b style="color:#fff;">${cargoUsed}${cargoCap > 0 ? ` / ${cargoCap}` : ''} T</b>${missionCargoT > 0 ? ` <span style="color:var(--ed-orange);">(${missionCargoT}T mission)</span>` : ''}</span>
                    ${cargoCap > 0 ? `<span style="color:${barCol}; font-weight:bold;">${freeT} T FREE (${pct}%)</span>` : ''}
                </div>
                ${cargoCap > 0 ? `<div class="ed-bar-track" style="height:6px;"><div class="ed-bar-fill" style="width:${pct}%; background:${barCol};"></div></div>` : ''}
            </div>
        `;
    }

    // 3. Scrollable: Clean Onboard Cargo Table (zero duplicate text)
    let liveCargoHtml = '';
    if (cargoRows.length > 0) {
        const dockedEstSummary = (dm.isDocked && dm.source !== 'none' && dm.totalCostBasis > 0 && dm.totalProfitPct !== null)
            ? ` · <b style="color:${dm.totalNetProfit >= 0 ? 'var(--ed-green)' : 'var(--ed-red)'};">${dm.totalNetProfit >= 0 ? '+' : '-'}${dashFmtCR(Math.abs(dm.totalNetProfit))} (${dm.totalProfitPct >= 0 ? '+' : ''}${Number(dm.totalProfitPct).toFixed(2)}%)</b>`
            : '';
        const hdrRight = dm.source === 'depot'
            ? `<span style="color:var(--ed-highlight); font-weight:bold;">BUILD DEPOT${dockedEstSummary}</span>`
            : (dm.source === 'market'
                ? `<span style="color:var(--ed-green); font-weight:bold;">LIVE MARKET${dockedEstSummary}</span>`
                : (dm.needsMarketOpen
                    ? `<span style="color:var(--ed-warning); font-weight:bold;">OPEN MARKET TO SYNC</span>`
                    : `<span style="color:#9bb0c9;">IN FLIGHT</span>`));

        const rowsHtml = cargoRows.map(r => {
            const buyCell = r.hasCostBasis ? `${r.avgBuyPrice.toLocaleString()}/t` : (r.isMined ? 'MINED' : (r.isMission ? 'MISSION' : '—'));
            let marginCell = '';
            if (r.profitPct !== null) {
                const pctNum = Number(r.profitPct);
                const pCol = pctNum > 0 ? 'var(--ed-green)' : (pctNum < 0 ? 'var(--ed-red)' : '#dce6f2');
                const sgn = pctNum > 0 ? '+' : '';
                const netStr = r.netProfit !== null ? ` (${r.netProfit >= 0 ? '+' : '-'}${dashFmtCR(Math.abs(r.netProfit))})` : '';
                marginCell = `<span style="color:${pCol}; font-weight:bold;">${sgn}${pctNum.toFixed(2)}%${netStr}</span>`;
            } else if (r.sellPrice > 0) {
                marginCell = `<span style="color:var(--ed-highlight); font-weight:bold;">+${dashFmtCR(r.revenueTotal)}</span>`;
            } else if (r.boughtHere) {
                marginCell = `<span style="color:#9bb0c9;">BOUGHT HERE</span>`;
            } else if (r.hasCostBasis) {
                marginCell = `<span style="color:var(--ed-orange); font-weight:bold;">${dashFmtCR(r.costTotal)} CR</span>`;
            } else {
                marginCell = `<span style="color:#7789a0;">—</span>`;
            }

            return `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
                    <td style="padding:4px 6px; color:#fff; font-weight:bold; max-width:170px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(r.name)}">${dashEsc(r.name)}</td>
                    <td style="padding:4px 6px; color:#dce6f2; text-align:right; white-space:nowrap;">${r.count.toLocaleString()} T</td>
                    <td style="padding:4px 6px; color:#9bb0c9; text-align:right; white-space:nowrap;">${buyCell}</td>
                    <td style="padding:4px 6px; text-align:right; white-space:nowrap;">${marginCell}</td>
                </tr>
            `;
        }).join('');

        liveCargoHtml = `
            <div style="margin-bottom:8px; padding:6px 8px; background:rgba(0,209,255,0.05); border:1px solid ${dm.source !== 'none' ? 'rgba(0,209,255,0.42)' : 'rgba(0,209,255,0.24)'};">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:11px; margin-bottom:5px;">
                    <span style="color:#fff; font-weight:bold; letter-spacing:0.8px;">ONBOARD CARGO</span>
                    ${hdrRight}
                </div>
                <table style="width:100%; border-collapse:collapse; font-family:monospace; font-size:var(--ed-fs-table);">
                    <thead>
                        <tr style="border-bottom:1px solid var(--ed-border); color:#9bb0c9; font-size:10.5px; text-align:left;">
                            <th style="padding:3px 6px;">COMMODITY</th>
                            <th style="padding:3px 6px; text-align:right;">QTY</th>
                            <th style="padding:3px 6px; text-align:right;">AVG BUY</th>
                            <th style="padding:3px 6px; text-align:right;">VALUE / MARGIN</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
    }

    // 4. Scrollable: Active Hauling Contracts
    const deliveryMissions = (Array.isArray(j.activeMissions) ? j.activeMissions : [])
        .filter(m => m && (m.category === 'DELIVERY' || (m.commodity && m.commodityCount > 0)));
    let delivHtml = '';
    if (deliveryMissions.length > 0) {
        delivHtml = `
            <div style="margin-bottom:8px;">
                <div style="font-size:11px; color:var(--ed-orange); font-weight:bold; letter-spacing:0.8px; margin-bottom:4px;">ACTIVE HAULING CONTRACTS (${deliveryMissions.length})</div>
                <div style="display:flex; flex-direction:column; gap:4px;">
                    ${deliveryMissions.map(m => {
                        const deliv = Number(m.itemsDelivered || 0);
                        const tot = Number(m.commodityCount || 0);
                        const pct = tot > 0 ? Math.min(100, Math.round((deliv / tot) * 100)) : 0;
                        const destStr = [m.destinationSystem, m.destinationStation || m.destinationSettlement].filter(Boolean).join(' · ');
                        const copyBtn = m.destinationSystem
                            ? `<button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:10px;" onclick="dashCopyText('${encodeURIComponent(m.destinationSystem)}', this)" title="Copy destination system">COPY</button>`
                            : '';
                        return `
                            <div style="padding:5px 8px; background:rgba(255,113,0,0.08); border:1px solid rgba(255,113,0,0.38); border-left:3px solid var(--ed-orange); font-size:var(--ed-fs-table);">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                                    <span style="color:#fff; font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc(m.commodity || m.name)}${tot > 0 ? ` <span style="color:var(--ed-highlight);">(${deliv > 0 ? `${deliv}/` : ''}${tot}T)</span>` : ''}</span>
                                    <span style="color:var(--ed-green); font-weight:bold; flex-shrink:0;">${m.reward > 0 ? `${dashFmtCR(m.reward)} CR` : '—'}</span>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:2px; font-size:11px; color:#b8cde4;">
                                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${destStr ? `⌖ ${dashEsc(destStr)}` : dashEsc(m.name)}</span>
                                    ${copyBtn}
                                </div>
                                ${deliv > 0 && tot > 0 ? `<div class="ed-bar-track" style="height:4px; margin-top:3px;"><div class="ed-bar-fill" style="width:${pct}%; background:var(--ed-highlight);"></div></div>` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    // 5. Scrollable: Clean 1-Row Recent Transactions & Build Deliveries Table (with STATION column)
    const runs = (Array.isArray(t.recentRuns) ? t.recentRuns : [])
        .filter(r => !base.tradeResetAtMs || (r.tsMs && r.tsMs >= base.tradeResetAtMs))
        .slice(0, 30);

    let runsHtml = '';
    if (runs.length === 0 && deliveryMissions.length === 0 && cargoRows.length === 0) {
        runsHtml = `<div style="padding:16px 8px; text-align:center; background:rgba(0,0,0,0.42); border:1px dashed var(--ed-border); color:#8fa3bc; font-size:var(--ed-fs-table); font-style:italic;">Buy, sell, or deliver commodities to a Station Build to track revenue, profit margins &amp; cargo hold.</div>`;
    } else if (runs.length > 0) {
        const txRowsHtml = runs.map(r => {
            const isSellOrBuild = r.type === 'SELL' || r.type === 'BUILD';
            const tagCol = r.type === 'BUILD' ? 'var(--ed-highlight)' : (r.type === 'SELL' ? 'var(--ed-green)' : 'var(--ed-orange)');
            const signChar = isSellOrBuild ? '+' : '-';
            const signBg = isSellOrBuild ? 'rgba(0,255,102,0.14)' : 'rgba(255,113,0,0.14)';
            const signBorder = isSellOrBuild ? 'rgba(0,255,102,0.45)' : 'rgba(255,113,0,0.45)';
            const signCol = isSellOrBuild ? 'var(--ed-green)' : 'var(--ed-orange)';

            const pSign = r.profit > 0 ? '+' : (r.profit < 0 ? '-' : '');
            const pCol = r.profit > 0 ? 'var(--ed-green)' : (r.profit < 0 ? 'var(--ed-red)' : '#9bb0c9');
            const pctBit = (r.marginPct !== null && r.marginPct !== undefined)
                ? ` (${Number(r.marginPct) > 0 ? '+' : ''}${Number(r.marginPct).toFixed(2)}%)`
                : '';

            const totalCell = isSellOrBuild
                ? `<span style="color:#fff; font-weight:bold;">+${dashFmtCR(r.total)}</span>`
                : `<span style="color:var(--ed-orange); font-weight:bold;">-${dashFmtCR(r.total)}</span>`;

            const netRateCell = isSellOrBuild
                ? (r.hasCostBasis
                    ? `<span style="color:${pCol}; font-weight:bold;">${pSign}${dashFmtCR(Math.abs(r.profit))}${pctBit}</span>`
                    : `<span style="color:#9bb0c9;">${Number(r.unitPrice || 0).toLocaleString()}/t</span>`)
                : `<span style="color:#9bb0c9;">${Number(r.unitPrice || 0).toLocaleString()}/t</span>`;

            const shortStn = trFmtShortStation(r.station);
            const fullLoc = [r.station, r.system].filter(Boolean).join(' · ');

            return `
                <tr title="${dashEsc(`${r.type} ${r.name} ×${r.count}T @ ${fullLoc || 'Unknown'}`)}" style="background:rgba(0,0,0,0.36); border-bottom:1px solid rgba(255,255,255,0.06);">
                    <td style="padding:5px 5px; border-left:3px solid ${tagCol}; white-space:nowrap;">
                        <span style="display:inline-block; width:14px; text-align:center; font-weight:bold; color:${signCol}; background:${signBg}; border:1px solid ${signBorder}; border-radius:2px; margin-right:4px; font-size:10.5px;">${signChar}</span><span style="color:${tagCol}; font-weight:bold;">${r.type}</span>
                    </td>
                    <td style="padding:5px 5px; max-width:165px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(r.name)}">
                        <b style="color:#fff;">${dashEsc(r.name)}</b> <span style="color:#9bb0c9;">×${r.count}T</span>
                    </td>
                    <td style="padding:5px 5px; color:#9bb0c9; max-width:125px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(fullLoc)}">${dashEsc(shortStn)}</td>
                    <td style="padding:5px 5px; text-align:right; white-space:nowrap;">${totalCell}</td>
                    <td style="padding:5px 6px; text-align:right; white-space:nowrap;">${netRateCell}</td>
                </tr>
            `;
        }).join('');

        runsHtml = `
            <div style="font-size:11px; color:#ffffff; font-weight:bold; letter-spacing:0.8px; margin-bottom:5px;">RECENT TRANSACTIONS</div>
            <table style="width:100%; border-collapse:collapse; font-family:monospace; font-size:var(--ed-fs-table);">
                <thead>
                    <tr style="border-bottom:1px solid var(--ed-border); color:#9bb0c9; font-size:10.5px; text-align:left;">
                        <th style="padding:3px 5px;">TYPE</th>
                        <th style="padding:3px 5px;">COMMODITY</th>
                        <th style="padding:3px 5px;">STATION</th>
                        <th style="padding:3px 5px; text-align:right;">TOTAL</th>
                        <th style="padding:3px 6px; text-align:right;">NET / RATE</th>
                    </tr>
                </thead>
                <tbody>${txRowsHtml}</tbody>
            </table>
        `;
    }

    if (fixedTopEl) {
        dashSetHtmlPreserveScroll(fixedTopEl, tradeKpiHtml + cargoGaugeHtml);
        dashSetHtmlPreserveScroll(bodyEl, liveCargoHtml + delivHtml + runsHtml);
    } else {
        dashSetHtmlPreserveScroll(bodyEl, tradeKpiHtml + cargoGaugeHtml + liveCargoHtml + delivHtml + runsHtml);
    }
}
window.renderDashHaulingPanel = renderDashHaulingPanel;

// =========================================================================
// CC-45B: DEDICATED TRADE ROUTE PLANNER (FROM / TO / LOOP / MOST PROFITABLE / RETURN MATCHER / BUILD SUPPLY)
// =========================================================================
const ED_TRADE_ROUTE_STORAGE_KEY = 'ed_trade_route_v1';

function loadTradeRouteState() {
    try {
        const raw = JSON.parse(localStorage.getItem(ED_TRADE_ROUTE_STORAGE_KEY));
        if (raw && typeof raw === 'object' && Array.isArray(raw.stops) && raw.stops.length >= 2) {
            return {
                stops: raw.stops.map(s => ({
                    system: String(s?.system || ''),
                    station: String(s?.station || ''),
                    marketId: String(s?.marketId || '')
                })),
                loop: raw.loop !== false,
                legIndex: Math.max(0, Number(raw.legIndex || 0)),
                selectedCommodity: String(raw.selectedCommodity || 'AUTO'),
                lastAutoBestKey: String(raw.lastAutoBestKey || ''),
                lastAutoBestName: String(raw.lastAutoBestName || '')
            };
        }
    } catch (e) {}
    return {
        stops: [
            { system: '', station: '', marketId: '' },
            { system: '', station: '', marketId: '' }
        ],
        loop: true,
        legIndex: 0,
        selectedCommodity: 'AUTO',
        lastAutoBestKey: '',
        lastAutoBestName: ''
    };
}

function saveTradeRouteState(st) {
    window._edTradeRouteState = st;
    try {
        localStorage.setItem(ED_TRADE_ROUTE_STORAGE_KEY, JSON.stringify(st));
    } catch (e) {}
}

function getTradeRouteState() {
    if (!window._edTradeRouteState) {
        window._edTradeRouteState = loadTradeRouteState();
    }
    return window._edTradeRouteState;
}

function trFmtAge(updatedMs) {
    const ms = Number(updatedMs || 0);
    if (!ms) return '';
    const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (diffMin < 1) return 'live';
    if (diffMin < 60) return diffMin + 'm ago';
    const hrs = Math.floor(diffMin / 60);
    if (hrs < 48) return hrs + 'h ago';
    return Math.floor(hrs / 24) + 'd ago';
}

function trExtractSystemOnly(rawInput) {
    const s = String(rawInput || '').trim();
    if (!s) return '';
    const parts = s.split(/\s*[·|]\s*/);
    if (parts.length >= 2) return parts[parts.length - 1].trim();
    return s;
}

function trResolveStopRecord(stop, routeCache) {
    if (!stop || !routeCache) return null;
    const markets = Array.isArray(routeCache.markets) ? routeCache.markets : [];
    const depots = Array.isArray(routeCache.depots) ? routeCache.depots : [];
    const all = [
        ...markets.map(m => ({ ...m, kind: 'market' })),
        ...depots.map(d => ({ ...d, kind: 'depot' }))
    ];
    if (stop.marketId) {
        const byId = all.find(x => String(x.marketId) === String(stop.marketId));
        if (byId) return byId;
    }
    const sysLow = String(stop.system || '').trim().toLowerCase();
    const stnLow = String(stop.station || '').trim().toLowerCase();
    if (!sysLow && !stnLow) return null;

    if (stnLow && sysLow) {
        const exact = all.find(x =>
            String(x.stationName || '').toLowerCase() === stnLow &&
            String(x.starSystem || '').toLowerCase() === sysLow
        );
        if (exact) return exact;
    }
    if (stnLow) {
        const byStn = all.find(x => String(x.stationName || '').toLowerCase() === stnLow);
        if (byStn) return byStn;
    }
    if (sysLow) {
        const asStn = all.find(x => String(x.stationName || '').toLowerCase() === sysLow);
        if (asStn) return asStn;
        const inSys = all
            .filter(x => String(x.starSystem || '').toLowerCase() === sysLow)
            .sort((a, b) => Number(b.updatedMs || 0) - Number(a.updatedMs || 0));
        if (inSys.length > 0) return inSys[0];
    }
    return null;
}

function trComputeLegCommodities(originRec, destRec, cargoCap) {
    if (!originRec || !destRec) return [];
    if (originRec.kind !== 'market') return [];
    const effCap = Number(cargoCap || 0) > 0 ? Number(cargoCap) : 100;
    const origItems = Array.isArray(originRec.items) ? originRec.items : [];
    const results = [];

    if (destRec.kind === 'depot') {
        const resMap = new Map();
        (Array.isArray(destRec.resources) ? destRec.resources : []).forEach(r => {
            if (r && r[0]) resMap.set(r[0], { name: r[1], required: Number(r[2] || 0), provided: Number(r[3] || 0), remaining: Number(r[4] || 0), payment: Number(r[5] || 0) });
        });
        origItems.forEach(it => {
            const [key, name, buyP, , stock] = it;
            if (Number(buyP || 0) <= 0 || Number(stock || 0) <= 0) return;
            const dr = resMap.get(key);
            if (!dr || dr.remaining <= 0 || dr.payment <= 0) return;
            const profitPerT = dr.payment - Number(buyP);
            const profitPct = Number(((profitPerT / Number(buyP)) * 100).toFixed(2));
            const loadable = Math.min(effCap, Number(stock), dr.remaining);
            results.push({
                key,
                name: dr.name || name,
                buyPrice: Number(buyP),
                sellPrice: dr.payment,
                stock: Number(stock),
                demand: dr.remaining,
                isDepot: true,
                profitPerT,
                profitPct,
                loadable,
                fullHoldProfit: Math.round(profitPerT * loadable)
            });
        });
    } else {
        const destMap = new Map();
        (Array.isArray(destRec.items) ? destRec.items : []).forEach(it => {
            if (it && it[0]) destMap.set(it[0], { name: it[1], buyPrice: Number(it[2] || 0), sellPrice: Number(it[3] || 0), stock: Number(it[4] || 0), demand: Number(it[5] || 0) });
        });
        origItems.forEach(it => {
            const [key, name, buyP, , stock] = it;
            if (Number(buyP || 0) <= 0 || Number(stock || 0) <= 0) return;
            const di = destMap.get(key);
            if (!di || di.sellPrice <= 0) return;
            const profitPerT = di.sellPrice - Number(buyP);
            const profitPct = Number(((profitPerT / Number(buyP)) * 100).toFixed(2));
            const loadable = Math.min(effCap, Number(stock));
            results.push({
                key,
                name: name || di.name,
                buyPrice: Number(buyP),
                sellPrice: di.sellPrice,
                stock: Number(stock),
                demand: di.demand,
                isDepot: false,
                profitPerT,
                profitPct,
                loadable,
                fullHoldProfit: Math.round(profitPerT * loadable)
            });
        });
    }

    results.sort((a, b) => b.profitPerT - a.profitPerT || b.fullHoldProfit - a.fullHoldProfit || a.name.localeCompare(b.name));
    return results;
}

function trGetActiveLegIndices(st, routeCache) {
    const n = st.stops.length;
    if (n < 2) return { fromIdx: 0, toIdx: 1 };
    const cur = routeCache && routeCache.current;
    if (cur && cur.isDocked && (cur.marketId || cur.stationName || cur.starSystem)) {
        const matchIdx = st.stops.findIndex(s => {
            if (cur.marketId && s.marketId && String(cur.marketId) === String(s.marketId)) return true;
            if (cur.stationName && s.station && cur.stationName.toLowerCase() === s.station.toLowerCase()) return true;
            if (cur.starSystem && !s.station && s.system && cur.starSystem.toLowerCase() === s.system.toLowerCase()) return true;
            return false;
        });
        if (matchIdx >= 0) {
            if (matchIdx < n - 1) return { fromIdx: matchIdx, toIdx: matchIdx + 1 };
            if (st.loop) return { fromIdx: matchIdx, toIdx: 0 };
        }
    }
    const safeFrom = Math.max(0, Math.min(n - 1, Number(st.legIndex || 0)));
    const safeTo = (safeFrom + 1) < n ? (safeFrom + 1) : (st.loop ? 0 : Math.max(0, n - 1));
    return { fromIdx: safeFrom, toIdx: safeTo };
}

function evaluateTradeRouteBetterMargin(payload) {
    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const t = j.trade || {};
    const rc = t.routeCache;
    if (!rc || !rc.current || !rc.current.isDocked || rc.current.source !== 'market') return null;

    const st = getTradeRouteState();
    const { fromIdx, toIdx } = trGetActiveLegIndices(st, rc);
    const originRec = trResolveStopRecord(st.stops[fromIdx], rc);
    const destRec = trResolveStopRecord(st.stops[toIdx], rc);
    if (!originRec || !destRec) return null;
    if (String(originRec.marketId) !== String(rc.current.marketId)) return null;

    const cargoCap = Number(t.cargoCapacity || 0) || 100;
    const ranked = trComputeLegCommodities(originRec, destRec, cargoCap);
    if (ranked.length < 2) return null;

    const minStock = Math.min(cargoCap, 50);
    const viableBest = ranked.find(x => x.profitPerT > 0 && x.stock >= minStock);
    if (!viableBest) return null;

    const compareKey = st.selectedCommodity !== 'AUTO' ? st.selectedCommodity : st.lastAutoBestKey;
    if (!compareKey || compareKey === viableBest.key) return null;

    const curItem = ranked.find(x => x.key === compareKey);
    const curProfitPerT = curItem ? curItem.profitPerT : 0;
    const curName = curItem ? curItem.name : (st.lastAutoBestName || compareKey);
    const deltaPerT = Math.round(viableBest.profitPerT - curProfitPerT);
    if (deltaPerT < 100) return null;

    return {
        alertKey: `${originRec.marketId}|${destRec.marketId}|${viableBest.key}|${compareKey}`,
        bestKey: viableBest.key,
        bestName: viableBest.name,
        bestProfitPerT: viableBest.profitPerT,
        bestProfitPct: viableBest.profitPct,
        bestFullProfit: viableBest.fullHoldProfit,
        currentKey: compareKey,
        currentName: curName,
        deltaPerT
    };
}
window.evaluateTradeRouteBetterMargin = evaluateTradeRouteBetterMargin;

function trOnStopInputChange(idx, rawVal) {
    const st = getTradeRouteState();
    if (!st.stops[idx]) return;
    const clean = String(rawVal || '').trim();
    const parts = clean.split(/\s*[·|]\s*/);
    if (parts.length >= 2) {
        st.stops[idx] = { station: parts[0].trim(), system: parts[parts.length - 1].trim(), marketId: '' };
    } else {
        st.stops[idx] = { station: '', system: clean, marketId: '' };
    }
    const rc = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.journal?.trade?.routeCache) || null;
    const matched = trResolveStopRecord(st.stops[idx], rc);
    if (matched) {
        st.stops[idx].marketId = String(matched.marketId || '');
        if (!st.stops[idx].station && matched.stationName) st.stops[idx].station = matched.stationName;
        if (matched.starSystem) st.stops[idx].system = matched.starSystem;
    }
    saveTradeRouteState(st);
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: false });
    }
}
window.trOnStopInputChange = trOnStopInputChange;

function trSetStopHere(idx) {
    const j = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const sys = String(j.currentSystem || '').trim();
    if (!sys || sys === 'UNKNOWN') return;
    const st = getTradeRouteState();
    if (!st.stops[idx]) return;
    st.stops[idx] = {
        system: sys,
        station: j.isDocked ? String(j.currentStation || '') : '',
        marketId: (j.isDocked && j.currentMarketId) ? String(j.currentMarketId) : ''
    };
    saveTradeRouteState(st);
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: true });
    }
}
window.trSetStopHere = trSetStopHere;

function trToggleLoop(checked) {
    const st = getTradeRouteState();
    st.loop = !!checked;
    saveTradeRouteState(st);
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: true });
    }
}
window.trToggleLoop = trToggleLoop;

function trSwapStops() {
    const st = getTradeRouteState();
    if (st.stops.length === 2) {
        const tmp = st.stops[0];
        st.stops[0] = st.stops[1];
        st.stops[1] = tmp;
        st.legIndex = 0;
    } else if (st.stops.length > 2) {
        st.legIndex = (Number(st.legIndex || 0) + 1) % st.stops.length;
    }
    saveTradeRouteState(st);
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: true });
    }
}
window.trSwapStops = trSwapStops;

function trAddStop() {
    const st = getTradeRouteState();
    if (st.stops.length >= 6) return;
    st.stops.push({ system: '', station: '', marketId: '' });
    saveTradeRouteState(st);
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: true });
    }
}
window.trAddStop = trAddStop;

function trRemoveStop(idx) {
    const st = getTradeRouteState();
    if (st.stops.length <= 2) return;
    st.stops.splice(idx, 1);
    if (st.legIndex >= st.stops.length) st.legIndex = 0;
    saveTradeRouteState(st);
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: true });
    }
}
window.trRemoveStop = trRemoveStop;

function trToggleCommodityDropdown(ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    window._trDropdownOpen = !window._trDropdownOpen;
    const menu = document.getElementById('trCommodityDropdownMenu');
    if (menu) {
        menu.style.display = window._trDropdownOpen ? 'block' : 'none';
    } else if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: false });
    }
}
window.trToggleCommodityDropdown = trToggleCommodityDropdown;

if (!window._edTrDropdownDocBound) {
    window._edTrDropdownDocBound = true;
    document.addEventListener('click', (e) => {
        if (!window._trDropdownOpen) return;
        const wrap = document.getElementById('trCommodityDropdownWrap');
        if (wrap && wrap.contains(e.target)) return;
        window._trDropdownOpen = false;
        const menu = document.getElementById('trCommodityDropdownMenu');
        if (menu) menu.style.display = 'none';
    });
}

function trSelectCommodity(val) {
    window._trDropdownOpen = false;
    const st = getTradeRouteState();
    st.selectedCommodity = String(val || 'AUTO');
    if (st.selectedCommodity !== 'AUTO') {
        st.lastAutoBestKey = st.selectedCommodity;
    }
    saveTradeRouteState(st);
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: false });
    }
}
window.trSelectCommodity = trSelectCommodity;

function trSetDepotRoute(encMarketId, encStation, encSystem, encKey) {
    const j = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.journal) || {};
    const st = getTradeRouteState();
    const mId = decodeURIComponent(encMarketId || '');
    const stn = decodeURIComponent(encStation || '');
    const sys = decodeURIComponent(encSystem || '');
    const cKey = decodeURIComponent(encKey || '');
    st.stops = [
        {
            system: String(j.currentSystem || ''),
            station: j.isDocked ? String(j.currentStation || '') : '',
            marketId: (j.isDocked && j.currentMarketId) ? String(j.currentMarketId) : ''
        },
        {
            system: String(sys),
            station: String(stn),
            marketId: String(mId)
        }
    ];
    st.loop = true;
    st.legIndex = 0;
    st.selectedCommodity = cKey ? String(cKey) : 'AUTO';
    saveTradeRouteState(st);
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashTradeRoutePanel(latestTelemetryPayload, { rebuildStops: true });
    }
}
window.trSetDepotRoute = trSetDepotRoute;

function renderDashTradeRoutePanel(payload, opts = {}) {
    if (!dashWidgetsState.panelTradeRoute) return;
    const controlsEl = document.getElementById('tradeRouteControlsSlot');
    const liveEl = document.getElementById('tradeRouteLiveBody');
    if (!controlsEl || !liveEl) return;

    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const t = j.trade || {};
    const rc = t.routeCache || { current: {}, markets: [], depots: [], buildSupplyMatches: [] };
    const st = getTradeRouteState();
    const { fromIdx, toIdx } = trGetActiveLegIndices(st, rc);
    const cargoCap = Number(t.cargoCapacity || j.latestLoadout?.CargoCapacity || 0);

    let dlEl = document.getElementById('tradeRouteStationsDatalist');
    if (dlEl) {
        const dlOpts = [];
        const seen = new Set();
        (rc.markets || []).forEach(m => {
            const lbl = m.stationName && m.starSystem ? `${m.stationName} · ${m.starSystem}` : (m.starSystem || m.stationName);
            if (lbl && !seen.has(lbl)) { seen.add(lbl); dlOpts.push(`<option value="${dashEsc(lbl)}"></option>`); }
        });
        (rc.depots || []).forEach(d => {
            const lbl = d.stationName && d.starSystem ? `${d.stationName} · ${d.starSystem}` : (d.starSystem || d.stationName);
            if (lbl && !seen.has(lbl)) { seen.add(lbl); dlOpts.push(`<option value="${dashEsc(lbl)}"></option>`); }
        });
        const dlHtml = dlOpts.join('');
        if (dlEl.dataset.lastHtml !== dlHtml) {
            dlEl.innerHTML = dlHtml;
            dlEl.dataset.lastHtml = dlHtml;
        }
    }

    const activeEl = document.activeElement;
    const userTypingInStops = !!(activeEl && controlsEl.contains(activeEl) && activeEl.tagName === 'INPUT');
    const controlsSig = `${st.stops.length}|${st.loop ? 1 : 0}|${fromIdx}|${toIdx}|${st.stops.map(s => `${s.system}~${s.station}`).join(';')}`;

    if (opts.rebuildStops || (!userTypingInStops && controlsEl.dataset.sig !== controlsSig)) {
        const stopRowsHtml = st.stops.map((s, idx) => {
            const isNextDest = idx === toIdx;
            const isFrom = idx === fromIdx;
            const lbl = st.stops.length === 2 ? (idx === 0 ? 'FROM' : 'TO') : `STOP ${idx + 1}`;
            const dispVal = s.station && s.system ? `${s.station} · ${s.system}` : (s.system || s.station || '');
            const copySys = s.system || trExtractSystemOnly(dispVal);
            const encCopy = encodeURIComponent(copySys).replace(/'/g, '%27');
            const lblCol = isNextDest ? 'var(--ed-green)' : (isFrom ? 'var(--ed-highlight)' : '#9bb0c9');

            return `
                <div style="display:flex; align-items:center; gap:5px;">
                    <span style="min-width:50px; font-size:11px; font-weight:bold; color:${lblCol}; letter-spacing:0.6px; flex-shrink:0;" title="${isNextDest ? 'Next destination to jump to' : ''}">${lbl}${isNextDest ? ' ▶' : ''}</span>
                    <input type="text" list="tradeRouteStationsDatalist" value="${dashEsc(dispVal)}" placeholder="System or Station..." onchange="trOnStopInputChange(${idx}, this.value)" style="flex:1; min-width:0; padding:4px 7px; font-size:var(--ed-fs-table); font-family:monospace; background:rgba(5,10,18,0.88); border:1px solid ${isNextDest ? 'rgba(0,255,102,0.55)' : 'var(--ed-border)'}; color:#fff;">
                    <button type="button" class="btn btn-outline btn-small" style="padding:3px 7px; font-size:10.5px; flex-shrink:0;" onclick="trSetStopHere(${idx})" title="Fill with current system &amp; docked station">HERE</button>
                    <button type="button" class="btn ${isNextDest && copySys ? '' : 'btn-outline'} btn-small" style="padding:3px 8px; font-size:10.5px; flex-shrink:0;" ${!copySys ? 'disabled' : ''} onclick="dashCopyText('${encCopy}', this)" title="Copy star system: ${dashEsc(copySys)}">COPY</button>
                    ${st.stops.length > 2 ? `<button type="button" class="btn btn-danger btn-small" style="padding:3px 6px; font-size:10.5px; flex-shrink:0;" onclick="trRemoveStop(${idx})" title="Remove stop">✕</button>` : ''}
                </div>
            `;
        }).join('');

        controlsEl.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:5px; margin-bottom:7px;">
                ${stopRowsHtml}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; padding-bottom:7px; margin-bottom:7px; border-bottom:1px dashed var(--ed-border); font-size:var(--ed-fs-table);">
                <label style="display:inline-flex; align-items:center; gap:6px; color:#dce6f2; cursor:pointer; user-select:none;" title="Auto-flip FROM/TO on dock and compute Return-Cargo (A <-> B)">
                    <input type="checkbox" ${st.loop ? 'checked' : ''} onchange="trToggleLoop(this.checked)" style="accent-color:var(--ed-highlight); cursor:pointer;">
                    <span style="font-weight:bold; color:${st.loop ? 'var(--ed-highlight)' : '#9bb0c9'};">LOOP (A ⇄ B)</span>
                </label>
                <div style="display:flex; gap:5px;">
                    <button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10.5px;" onclick="trSwapStops()" title="Swap FROM / TO or advance active leg">⇄ SWAP</button>
                    ${st.stops.length < 6 ? `<button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10.5px;" onclick="trAddStop()" title="Add another waypoint system">+ STOP</button>` : ''}
                </div>
            </div>
        `;
        controlsEl.dataset.sig = controlsSig;
    }

    const originStop = st.stops[fromIdx] || { system: '', station: '' };
    const destStop = st.stops[toIdx] || { system: '', station: '' };
    const originRec = trResolveStopRecord(originStop, rc);
    const destRec = trResolveStopRecord(destStop, rc);
    const ranked = trComputeLegCommodities(originRec, destRec, cargoCap);

    if (st.selectedCommodity === 'AUTO' && ranked.length > 0 && ranked[0].profitPerT > 0) {
        if (!st.lastAutoBestKey) {
            st.lastAutoBestKey = ranked[0].key;
            st.lastAutoBestName = ranked[0].name;
            saveTradeRouteState(st);
        }
    }

    const bm = evaluateTradeRouteBetterMargin(payload);
    let betterBannerHtml = '';
    if (bm) {
        const encKey = dashEsc(bm.bestKey);
        betterBannerHtml = `
            <div style="padding:7px 9px; margin-bottom:8px; background:rgba(0,255,102,0.12); border:1px solid var(--ed-green); border-left:3px solid var(--ed-green); font-size:var(--ed-fs-table);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <span style="color:var(--ed-green); font-weight:bold;">★ BETTER MARGIN: ${dashEsc(bm.bestName)}</span>
                    <button type="button" class="btn btn-small" style="padding:2px 8px; font-size:10.5px;" onclick="trSelectCommodity('${encKey}')">SWITCH</button>
                </div>
                <div style="color:#dce6f2; font-size:11px; margin-top:3px;">
                    <b>+${bm.deltaPerT.toLocaleString()} CR/t</b> more than ${dashEsc(bm.currentName)} (${bm.bestProfitPerT >= 0 ? '+' : ''}${bm.bestProfitPerT.toLocaleString()}/t · +${bm.bestProfitPct.toFixed(2)}%${bm.bestFullProfit > 0 ? ` · Load +${dashFmtCR(bm.bestFullProfit)}` : ''})
                </div>
            </div>
        `;
    }

    // 2. Active Leg Advisor with Aligned Table Dropdown
    let legHtml = '';
    const hasBothInputs = !!(originStop.system || originStop.station) && !!(destStop.system || destStop.station);
    if (hasBothInputs) {
        const origStatus = originRec
            ? `<span style="color:var(--ed-green); font-weight:bold;">✓ ${dashEsc(originRec.stationName)}</span> <span style="color:#8fa3bc;">(${trFmtAge(originRec.updatedMs)})</span>`
            : `<span style="color:var(--ed-warning);">○ Open Market at ${dashEsc(originStop.station || originStop.system)}</span>`;
        const destStatus = destRec
            ? `<span style="color:${destRec.kind === 'depot' ? 'var(--ed-highlight)' : 'var(--ed-green)'}; font-weight:bold;">✓ ${dashEsc(destRec.stationName)}${destRec.kind === 'depot' ? ' [BUILD]' : ''}</span> <span style="color:#8fa3bc;">(${trFmtAge(destRec.updatedMs)})</span>`
            : `<span style="color:var(--ed-warning);">○ Open Market/Depot at ${dashEsc(destStop.station || destStop.system)}</span>`;

        let advisorBody = '';
        if (originRec && destRec && ranked.length > 0) {
            const topBest = ranked[0];
            const effSel = st.selectedCommodity === 'AUTO'
                ? topBest
                : (ranked.find(r => r.key === st.selectedCommodity) || topBest);
            const isAuto = st.selectedCommodity === 'AUTO';
            const pCol = effSel.profitPerT > 0 ? 'var(--ed-green)' : (effSel.profitPerT < 0 ? 'var(--ed-red)' : '#dce6f2');
            const pSign = effSel.profitPerT > 0 ? '+' : '';
            const pctSign = effSel.profitPct > 0 ? '+' : '';

            const dropRowsHtml = [
                `<tr onclick="trSelectCommodity('AUTO')" style="cursor:pointer; background:${isAuto ? 'rgba(0,209,255,0.18)' : 'rgba(0,209,255,0.06)'}; border-bottom:1px solid var(--ed-border);">
                    <td style="padding:5px 7px; color:var(--ed-highlight); font-weight:bold; white-space:nowrap;">★ AUTO (${dashEsc(topBest.name)})</td>
                    <td style="padding:5px 7px; text-align:right; color:${topBest.profitPerT >= 0 ? 'var(--ed-green)' : 'var(--ed-red)'}; font-weight:bold; white-space:nowrap;">${topBest.profitPerT >= 0 ? '+' : ''}${topBest.profitPerT.toLocaleString()}</td>
                    <td style="padding:5px 7px; text-align:right; color:${topBest.profitPct >= 0 ? 'var(--ed-green)' : 'var(--ed-red)'}; white-space:nowrap;">${topBest.profitPct >= 0 ? '+' : ''}${topBest.profitPct.toFixed(2)}%</td>
                    <td style="padding:5px 7px; text-align:right; color:#fff; font-weight:bold; white-space:nowrap;">${topBest.fullHoldProfit >= 0 ? '+' : '-'}${dashFmtCR(Math.abs(topBest.fullHoldProfit))}</td>
                </tr>`,
                ...ranked.map((r, rIdx) => {
                    const isSel = !isAuto && st.selectedCommodity === r.key;
                    const cCol = r.profitPerT > 0 ? 'var(--ed-green)' : (r.profitPerT < 0 ? 'var(--ed-red)' : '#b7c4d4');
                    const sgn = r.profitPerT >= 0 ? '+' : '';
                    const ps = r.profitPct >= 0 ? '+' : '';
                    const rowBg = isSel ? 'rgba(0,209,255,0.18)' : (rIdx % 2 === 0 ? 'rgba(0,0,0,0.42)' : 'rgba(255,255,255,0.025)');
                    return `
                        <tr onclick="trSelectCommodity('${dashEsc(r.key)}')" style="cursor:pointer; background:${rowBg}; border-bottom:1px solid rgba(255,255,255,0.05);">
                            <td style="padding:5px 7px; color:#fff; font-weight:${isSel ? 'bold' : 'normal'}; max-width:190px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(r.name)}">${dashEsc(r.name)}</td>
                            <td style="padding:5px 7px; text-align:right; color:${cCol}; font-weight:bold; white-space:nowrap;">${sgn}${r.profitPerT.toLocaleString()}</td>
                            <td style="padding:5px 7px; text-align:right; color:${cCol}; white-space:nowrap;">${ps}${r.profitPct.toFixed(2)}%</td>
                            <td style="padding:5px 7px; text-align:right; color:#dce6f2; font-weight:bold; white-space:nowrap;">${r.fullHoldProfit >= 0 ? '+' : '-'}${dashFmtCR(Math.abs(r.fullHoldProfit))}</td>
                        </tr>
                    `;
                })
            ].join('');

            advisorBody = `
                <div id="trCommodityDropdownWrap" style="position:relative; margin-top:7px;">
                    <button type="button" onclick="trToggleCommodityDropdown(event)" style="width:100%; display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 9px; font-family:monospace; font-size:var(--ed-fs-table); background:rgba(5,10,18,0.92); border:1px solid var(--ed-highlight); color:#fff; cursor:pointer; text-align:left;">
                        <span style="font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${isAuto ? '★ AUTO · ' : ''}${dashEsc(effSel.name)}</span>
                        <span style="display:inline-flex; align-items:center; gap:8px; flex-shrink:0;">
                            <span style="color:${pCol}; font-weight:bold;">${pSign}${effSel.profitPerT.toLocaleString()}/t (${pctSign}${effSel.profitPct.toFixed(2)}%)</span>
                            <span style="color:var(--ed-highlight);">▾</span>
                        </span>
                    </button>
                    <div id="trCommodityDropdownMenu" style="display:${window._trDropdownOpen ? 'block' : 'none'}; margin-top:3px; max-height:230px; overflow-y:auto; background:#070d16; border:1px solid var(--ed-highlight); box-shadow:0 8px 22px rgba(0,0,0,0.75);">
                        <table style="width:100%; border-collapse:collapse; font-family:monospace; font-size:var(--ed-fs-table);">
                            <thead style="position:sticky; top:0; background:#0c1624; z-index:2;">
                                <tr style="border-bottom:1px solid var(--ed-highlight); color:#ffffff; font-size:10.5px; text-align:left;">
                                    <th style="padding:5px 7px;">COMMODITY</th>
                                    <th style="padding:5px 7px; text-align:right;">PROFIT/T</th>
                                    <th style="padding:5px 7px; text-align:right;">%</th>
                                    <th style="padding:5px 7px; text-align:right;">LOAD</th>
                                </tr>
                            </thead>
                            <tbody>${dropRowsHtml}</tbody>
                        </table>
                    </div>
                </div>

                <div style="margin-top:6px; padding:6px 8px; background:rgba(0,0,0,0.46); border:1px solid rgba(140,172,208,0.22); border-left:3px solid ${pCol}; font-size:var(--ed-fs-table);">
                    <div style="display:grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap:6px; margin-bottom:4px;">
                        <div>
                            <div style="font-size:10px; color:#9bb0c9;">BUY → ${effSel.isDepot ? 'PAY' : 'SELL'}</div>
                            <div style="color:#fff; font-weight:bold;">${effSel.buyPrice.toLocaleString()} → ${effSel.sellPrice.toLocaleString()}</div>
                        </div>
                        <div style="text-align:center;">
                            <div style="font-size:10px; color:#9bb0c9;">MARGIN</div>
                            <div style="color:${pCol}; font-weight:bold;">${pSign}${effSel.profitPerT.toLocaleString()}/t (${pctSign}${effSel.profitPct.toFixed(2)}%)</div>
                        </div>
                        <div style="text-align:right;">
                            <div style="font-size:10px; color:#9bb0c9;">LOAD (${effSel.loadable}T)</div>
                            <div style="color:${pCol}; font-weight:bold;">${effSel.fullHoldProfit >= 0 ? '+' : '-'}${dashFmtCR(Math.abs(effSel.fullHoldProfit))}</div>
                        </div>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:11px; color:#9bb0c9; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.08);">
                        <span>Stock: <b style="color:#dce6f2;">${effSel.stock.toLocaleString()} T</b></span>
                        <span>${effSel.isDepot ? 'Build Needs' : 'Demand'}: <b style="color:var(--ed-highlight);">${effSel.demand.toLocaleString()} T</b></span>
                    </div>
                </div>
            `;
        } else if (originRec && originRec.kind === 'depot') {
            advisorBody = `<div style="margin-top:6px; font-size:var(--ed-fs-table); color:#9bb0c9; font-style:italic;">Construction depots accept deliveries only — fly to ${dashEsc(destStop.station || destStop.system)} to load cargo.</div>`;
        } else if (originRec && destRec && ranked.length === 0) {
            advisorBody = `<div style="margin-top:6px; font-size:var(--ed-fs-table); color:#9bb0c9; font-style:italic;">No matching stocked commodities found between these two locations.</div>`;
        } else {
            advisorBody = `<div style="margin-top:6px; font-size:11px; color:#9bb0c9;">Visit both stations &amp; open the Commodities Market once to unlock live Most-Profitable rankings.</div>`;
        }

        legHtml = `
            <div style="margin-bottom:8px; padding:7px 9px; background:rgba(0,209,255,0.05); border:1px solid rgba(0,209,255,0.28);">
                <div style="font-size:11px; color:#ffffff; font-weight:bold; letter-spacing:0.8px; margin-bottom:4px;">ACTIVE LEG ADVISOR</div>
                <div style="font-size:11.5px; line-height:1.45;">
                    <div><span style="color:#9bb0c9;">SRC:</span> ${origStatus}</div>
                    <div><span style="color:#9bb0c9;">DST:</span> ${destStatus}</div>
                </div>
                ${advisorBody}
            </div>
        `;
    }

    // 3. Automatic Return-Cargo Matcher (A <-> B) as Aligned Table
    let returnHtml = '';
    if (st.loop && originRec && destRec && destRec.kind === 'market' && originRec.kind === 'market') {
        const retRanked = trComputeLegCommodities(destRec, originRec, cargoCap)
            .filter(r => r.profitPerT > 0)
            .slice(0, 3);
        if (retRanked.length > 0) {
            returnHtml = `
                <div style="margin-bottom:8px; padding:7px 9px; background:rgba(0,255,102,0.05); border:1px solid rgba(0,255,102,0.32);">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; margin-bottom:5px;">
                        <span style="color:var(--ed-green); font-weight:bold; letter-spacing:0.8px;">RETURN-CARGO (TOP ${retRanked.length})</span>
                        <span style="color:#9bb0c9; font-size:10.5px;">${dashEsc(trFmtShortStation(destRec.stationName))} → ${dashEsc(trFmtShortStation(originRec.stationName))}</span>
                    </div>
                    <table style="width:100%; border-collapse:collapse; font-family:monospace; font-size:var(--ed-fs-table);">
                        <thead>
                            <tr style="border-bottom:1px solid rgba(0,255,102,0.28); color:#9bb0c9; font-size:10px; text-align:left;">
                                <th style="padding:3px 5px;">COMMODITY</th>
                                <th style="padding:3px 5px; text-align:right;">PROFIT/T</th>
                                <th style="padding:3px 5px; text-align:right;">%</th>
                                <th style="padding:3px 5px; text-align:right;">LOAD</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${retRanked.map((r, i) => `
                                <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                                    <td style="padding:4px 5px; color:#fff; font-weight:bold; max-width:170px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${i + 1}. ${dashEsc(r.name)}</td>
                                    <td style="padding:4px 5px; text-align:right; color:var(--ed-green); font-weight:bold; white-space:nowrap;">+${r.profitPerT.toLocaleString()}</td>
                                    <td style="padding:4px 5px; text-align:right; color:var(--ed-green); white-space:nowrap;">+${r.profitPct.toFixed(2)}%</td>
                                    <td style="padding:4px 5px; text-align:right; color:#fff; font-weight:bold; white-space:nowrap;">+${dashFmtCR(r.fullHoldProfit)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }
    }

    // 4. Live Market-Highlight for Active Construction Depots as Aligned Table
    let buildSupplyHtml = '';
    const supplyGroups = Array.isArray(rc.buildSupplyMatches) ? rc.buildSupplyMatches : [];
    if (supplyGroups.length > 0) {
        buildSupplyHtml = supplyGroups.slice(0, 2).map(grp => {
            const pctDone = Math.round(Number(grp.depotProgress || 0) * 100);
            const encMId = encodeURIComponent(grp.depotMarketId || '').replace(/'/g, '%27');
            const encStn = encodeURIComponent(grp.depotStation || '').replace(/'/g, '%27');
            const encSys = encodeURIComponent(grp.depotSystem || '').replace(/'/g, '%27');
            return `
                <div style="margin-bottom:8px; padding:7px 9px; background:rgba(0,209,255,0.08); border:1px solid rgba(0,209,255,0.45); border-left:3px solid var(--ed-highlight);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px;">
                        <div style="min-width:0;">
                            <div style="font-size:10.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:0.7px;">CONSTRUCTION SUPPLY HERE (${grp.totalMatchedTypes})</div>
                            <div style="font-size:var(--ed-fs-table); color:#fff; font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc(trFmtShortStation(grp.depotStation))} · ${dashEsc(grp.depotSystem)} (${pctDone}%)</div>
                        </div>
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px; flex-shrink:0;" onclick="trSetDepotRoute('${encMId}','${encStn}','${encSys}','')" title="Set FROM = here, TO = this construction site">SET ROUTE</button>
                    </div>
                    <table style="width:100%; border-collapse:collapse; font-family:monospace; font-size:var(--ed-fs-table);">
                        <thead>
                            <tr style="border-bottom:1px solid rgba(0,209,255,0.32); color:#9bb0c9; font-size:10px; text-align:left;">
                                <th style="padding:3px 5px;">COMMODITY</th>
                                <th style="padding:3px 5px; text-align:right;">NEED</th>
                                <th style="padding:3px 5px; text-align:right;">PROFIT/T</th>
                                <th style="padding:3px 5px; text-align:right;">LOAD</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${grp.matches.slice(0, 6).map(m => {
                                const pCol = m.profitPerTonne > 0 ? 'var(--ed-green)' : (m.profitPerTonne < 0 ? 'var(--ed-red)' : '#b7c4d4');
                                const pSgn = m.profitPerTonne > 0 ? '+' : '';
                                return `
                                    <tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
                                        <td style="padding:4px 5px; color:#fff; font-weight:bold; max-width:155px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(m.name)} (Stock: ${m.stock.toLocaleString()} T)">${dashEsc(m.name)}</td>
                                        <td style="padding:4px 5px; text-align:right; color:var(--ed-highlight); white-space:nowrap;">${m.remaining.toLocaleString()}T</td>
                                        <td style="padding:4px 5px; text-align:right; color:${pCol}; font-weight:bold; white-space:nowrap;">${pSgn}${m.profitPerTonne.toLocaleString()}</td>
                                        <td style="padding:4px 5px; text-align:right; color:${pCol}; font-weight:bold; white-space:nowrap;">${m.fullHoldProfit >= 0 ? '+' : '-'}${dashFmtCR(Math.abs(m.fullHoldProfit))}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }).join('');
    }

    let emptyHint = '';
    if (!hasBothInputs && !buildSupplyHtml) {
        const cachedCnt = (rc.markets || []).length + (rc.depots || []).length;
        emptyHint = `
            <div style="padding:14px 10px; text-align:center; background:rgba(0,0,0,0.42); border:1px dashed var(--ed-border); color:#9bb0c9; font-size:var(--ed-fs-table); line-height:1.5;">
                Enter <b style="color:#fff;">FROM</b> &amp; <b style="color:#fff;">TO</b> (or click <b style="color:var(--ed-highlight);">HERE</b>) for 1-click Copy, Most-Profitable table &amp; Return-Cargo matching.<br>
                <span style="color:#8fa3bc; font-size:11px;">Cached locally: ${(rc.markets || []).length} station market${(rc.markets || []).length === 1 ? '' : 's'} · ${(rc.depots || []).length} construction depot${(rc.depots || []).length === 1 ? '' : 's'}${cachedCnt === 0 ? ' (open any Market in-game to start caching)' : ''}.</span>
            </div>
        `;
    }

    const nextLiveHtml = betterBannerHtml + buildSupplyHtml + legHtml + returnHtml + emptyHint;
    if (!window._trDropdownOpen) {
        dashSetHtmlPreserveScroll(liveEl, nextLiveHtml);
    }
}
window.renderDashTradeRoutePanel = renderDashTradeRoutePanel;



// =========================================================================
// CC-11 & CC-22: DASHBOARD MISSION WINDOW (MASSACRE STACK) & PASSENGER MANIFEST
// =========================================================================
window.dashMissionsTab = window.dashMissionsTab || (localStorage.getItem('ed_dash_missions_tab') || 'all');
if (!['all', 'massacre', 'delivery', 'pax', 'other'].includes(window.dashMissionsTab)) window.dashMissionsTab = 'all';

function switchDashMissionsTab(tabName) {
    const valid = ['all', 'massacre', 'delivery', 'pax', 'other'];
    window.dashMissionsTab = valid.includes(tabName) ? tabName : 'all';
    try { localStorage.setItem('ed_dash_missions_tab', window.dashMissionsTab); } catch (e) {}
    document.querySelectorAll('.dash-mis-tab').forEach(el => {
        el.classList.toggle('active-tab', el.dataset.tab === window.dashMissionsTab);
    });
    if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
        renderDashMissionsPanel(latestTelemetryPayload);
    }
}
window.switchDashMissionsTab = switchDashMissionsTab;

function dashCopyText(encodedTxt, btnEl) {
    const txt = decodeURIComponent(encodedTxt || '');
    if (!txt) return;
    const flash = () => {
        if (!btnEl) return;
        const orig = btnEl.innerText;
        btnEl.innerText = '✓';
        btnEl.style.borderColor = 'var(--ed-green)';
        btnEl.style.color = 'var(--ed-green)';
        setTimeout(() => {
            if (btnEl.isConnected) {
                btnEl.innerText = orig;
                btnEl.style.borderColor = '';
                btnEl.style.color = '';
            }
        }, 1100);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(flash).catch(() => {
            if (typeof expCopySystemName === 'function') expCopySystemName(encodedTxt, btnEl);
        });
    } else if (typeof expCopySystemName === 'function') {
        expCopySystemName(encodedTxt, btnEl);
    }
}
window.dashCopyText = dashCopyText;

function dashFmtMissionTimer(expiryMs) {
    if (!expiryMs || Number(expiryMs) <= 0) return '';
    const diffSec = Math.floor((Number(expiryMs) - Date.now()) / 1000);
    if (diffSec <= 0) return 'EXPIRED';
    const d = Math.floor(diffSec / 86400);
    const h = Math.floor((diffSec % 86400) / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getMissionTimerColor(expiryMs) {
    if (!expiryMs || Number(expiryMs) <= 0) return '#8fa3bc';
    const remSec = Math.floor((Number(expiryMs) - Date.now()) / 1000);
    if (remSec <= 0) return 'var(--ed-red)';
    if (remSec <= 1800) return 'var(--ed-red)';
    if (remSec <= 7200) return 'var(--ed-warning)';
    return 'var(--ed-green)';
}

function getMissionCatMeta(cat) {
    switch (String(cat || 'OTHER').toUpperCase()) {
        case 'MASSACRE': return { label: 'MASSACRE', col: '#ff5252', bg: 'rgba(255,82,82,0.16)', border: 'rgba(255,82,82,0.55)' };
        case 'ASSASSINATION': return { label: 'ASSASSIN', col: '#ff7043', bg: 'rgba(255,112,67,0.16)', border: 'rgba(255,112,67,0.55)' };
        case 'DELIVERY': return { label: 'DELIVERY', col: 'var(--ed-orange)', bg: 'rgba(255,113,0,0.14)', border: 'rgba(255,113,0,0.50)' };
        case 'MINING': return { label: 'MINING', col: '#ffd166', bg: 'rgba(255,209,102,0.14)', border: 'rgba(255,209,102,0.50)' };
        case 'PASSENGER': return { label: 'PAX', col: '#c89eff', bg: 'rgba(200,158,255,0.15)', border: 'rgba(200,158,255,0.50)' };
        case 'COURIER': return { label: 'COURIER', col: 'var(--ed-highlight)', bg: 'rgba(0,209,255,0.12)', border: 'rgba(0,209,255,0.45)' };
        case 'SALVAGE': return { label: 'SALVAGE', col: '#4fd1c5', bg: 'rgba(79,209,197,0.14)', border: 'rgba(79,209,197,0.45)' };
        case 'ONFOOT': return { label: 'ON-FOOT', col: '#a3e635', bg: 'rgba(163,230,53,0.14)', border: 'rgba(163,230,53,0.45)' };
        default: return { label: 'MISSION', col: '#9bb0c9', bg: 'rgba(140,172,208,0.12)', border: 'rgba(140,172,208,0.35)' };
    }
}

function getMissionFilterGroup(m) {
    const c = String(m?.category || 'OTHER').toUpperCase();
    if (c === 'MASSACRE' || Number(m?.killCount || 0) > 0) return 'massacre';
    if (c === 'DELIVERY' || c === 'MINING' || c === 'COURIER') return 'delivery';
    if (c === 'PASSENGER' || !!m?.passenger) return 'pax';
    return 'other';
}

function renderDashMissionsPanel(payload) {
    if (!dashWidgetsState.panelMissions) return;
    const bodyEl = document.getElementById('dashMissionsBody');
    if (!bodyEl) return;

    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const missions = Array.isArray(j.activeMissions) ? j.activeMissions : [];
    const stacks = Array.isArray(j.massacreStacks) ? j.massacreStacks : [];
    const totalReward = missions.reduce((s, m) => s + Number(m.reward || 0), 0);
    const readyCount = missions.filter(m => m.redirected || (m.killCount > 0 && m.killsLogged >= m.killCount)).length;

    const cntBadge = document.getElementById('missionsCountBadge');
    if (cntBadge) {
        cntBadge.className = `ed-badge ${readyCount > 0 ? 'ok' : (missions.length > 0 ? 'info' : '')}`;
        cntBadge.innerText = readyCount > 0 ? `${missions.length} ACT · ${readyCount} READY` : `${missions.length} ACTIVE`;
    }
    const rewBadge = document.getElementById('missionsRewardBadge');
    if (rewBadge) {
        rewBadge.style.display = totalReward > 0 ? 'inline-block' : 'none';
        rewBadge.innerText = `${dashFmtCR(totalReward)} CR`;
    }

    const counts = { all: missions.length, massacre: 0, delivery: 0, pax: 0, other: 0 };
    missions.forEach(m => {
        const g = getMissionFilterGroup(m);
        counts[g] = (counts[g] || 0) + 1;
    });

    [
        ['misTabAll', 'all', `ALL (${counts.all})`],
        ['misTabMassacre', 'massacre', `MASSACRE (${counts.massacre})`],
        ['misTabDelivery', 'delivery', `HAUL/DATA (${counts.delivery})`],
        ['misTabPax', 'pax', `PAX (${counts.pax})`],
        ['misTabOther', 'other', `OTHER (${counts.other})`]
    ].forEach(([id, key, txt]) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerText = txt;
        el.classList.toggle('active-tab', window.dashMissionsTab === key);
    });

    const activeTab = window.dashMissionsTab || 'all';
    const filtered = activeTab === 'all' ? missions : missions.filter(m => getMissionFilterGroup(m) === activeTab);

    // 1. Massacre Stack Summary Cards (visible in ALL & MASSACRE tabs whenever massacre missions exist)
    let stacksHtml = '';
    if ((activeTab === 'all' || activeTab === 'massacre') && stacks.length > 0) {
        stacksHtml = stacks.map(st => {
            const pct = st.maxKillsRequired > 0 ? Math.min(100, Math.round((st.effectiveKillsDone / st.maxKillsRequired) * 100)) : 0;
            const barCol = st.allComplete ? 'var(--ed-green)' : (pct >= 60 ? 'var(--ed-highlight)' : '#ff5252');
            const copySysBtn = st.destinationSystem
                ? `<button type="button" class="btn btn-outline btn-small" style="padding:0 5px; font-size:9px; line-height:1.35;" onclick="dashCopyText('${encodeURIComponent(st.destinationSystem)}', this)" title="Copy target system: ${dashEsc(st.destinationSystem)}">COPY</button>`
                : '';

            const facRows = (st.perFaction || []).map(f => {
                const fPct = f.killCount > 0 ? Math.min(100, Math.round((f.killsLogged / f.killCount) * 100)) : 0;
                const fDone = f.killCount > 0 && f.killsLogged >= f.killCount;
                const fCol = fDone ? 'var(--ed-green)' : 'var(--ed-orange)';
                return `
                    <div style="margin-top:4px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; gap:6px;">
                            <span style="color:${fDone ? 'var(--ed-green)' : '#dce6f2'}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc(f.faction)} <span style="color:#7789a0;">(${f.missionCount}m)</span></span>
                            <span style="color:${fCol}; font-weight:bold; flex-shrink:0;">${f.killsLogged}/${f.killCount}${fDone ? ' ✓' : ''} · ${dashFmtCR(f.reward)}</span>
                        </div>
                        <div class="ed-bar-track" style="height:3px; margin-top:2px;"><div class="ed-bar-fill" style="width:${fPct}%; background:${fCol};"></div></div>
                    </div>
                `;
            }).join('');

            return `
                <div style="padding:7px 8px; margin-bottom:7px; background:rgba(255,46,46,0.08); border:1px solid ${st.allComplete ? 'var(--ed-green)' : 'rgba(255,82,82,0.52)'}; border-left:3px solid ${st.allComplete ? 'var(--ed-green)' : '#ff5252'};">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
                        <div style="min-width:0;">
                            <div style="font-size:10px; color:${st.allComplete ? 'var(--ed-green)' : '#ff6b6b'}; font-weight:bold; letter-spacing:0.8px;">
                                MASSACRE STACK · ${st.issuingFactionCount} FACTION${st.issuingFactionCount === 1 ? '' : 'S'} · ${st.missionCount} MISSION${st.missionCount === 1 ? '' : 'S'}${st.stackMultiplier > 1 ? ` (${st.stackMultiplier}×)` : ''}
                            </div>
                            <div style="color:#fff; font-weight:bold; font-size:11.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                                Target: ${dashEsc(st.targetFaction)}${st.destinationSystem ? ` <span style="color:var(--ed-highlight); font-weight:normal;">@ ${dashEsc(st.destinationSystem)}</span>` : ''}
                            </div>
                        </div>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            ${copySysBtn}
                            <span style="color:var(--ed-green); font-weight:bold; font-size:11.5px;">${dashFmtCR(st.totalReward)} CR</span>
                        </div>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:10px; color:#b8cde4; margin-bottom:2px;">
                        <span>${st.allComplete ? '✓ STACK COMPLETE — READY FOR TURN-IN' : `EFFECTIVE PROGRESS: ${st.effectiveKillsDone} / ${st.maxKillsRequired} KILLS (${st.killsRemaining} LEFT)`}</span>
                        ${st.rewardPerKill > 0 ? `<span style="color:var(--ed-orange);">~${dashFmtCR(st.rewardPerKill)}/kill</span>` : ''}
                    </div>
                    <div class="ed-bar-track" style="height:5px; margin-bottom:4px;"><div class="ed-bar-fill" style="width:${pct}%; background:${barCol};"></div></div>
                    ${facRows}
                </div>
            `;
        }).join('');
    }

    // 2. Mission List Cards
    let listHtml = '';
    if (missions.length === 0) {
        listHtml = `<div style="color:#7789a0; text-align:center; padding:22px 10px; font-style:italic; font-size:11px; line-height:1.45;">No active missions logged. Accept contracts at any Mission Board to track destinations, timers, payouts &amp; Massacre Stacks live.</div>`;
    } else if (filtered.length === 0) {
        listHtml = `<div style="color:#7789a0; text-align:center; padding:18px 8px; font-style:italic; font-size:11px;">No active missions in this category (${missions.length} total active).</div>`;
    } else {
        listHtml = filtered.map(m => {
            const meta = getMissionCatMeta(m.category);
            const isReady = !!(m.redirected || (m.killCount > 0 && m.killsLogged >= m.killCount));
            const borderCol = isReady ? 'var(--ed-green)' : meta.col;
            const destBits = [m.destinationSystem, m.destinationStation || m.destinationSettlement].filter(Boolean);
            const destText = destBits.join(' · ');
            const copyBtn = m.destinationSystem
                ? `<button type="button" class="btn btn-outline btn-small" style="padding:0 5px; font-size:9px; line-height:1.35;" onclick="dashCopyText('${encodeURIComponent(m.destinationSystem)}', this)" title="Copy destination system to clipboard">COPY</button>`
                : '';

            const tCol = getMissionTimerColor(m.expiryMs);
            const timerHtml = m.expiryMs > 0
                ? `<span data-mission-expires="${m.expiryMs}" style="color:${tCol}; font-weight:bold; font-size:10px; flex-shrink:0;">⏱ <span class="mis-cd-txt">${dashFmtMissionTimer(m.expiryMs)}</span></span>`
                : '';

            let progHtml = '';
            if (m.killCount > 0) {
                const kPct = Math.min(100, Math.round((Number(m.killsLogged || 0) / m.killCount) * 100));
                const kCol = isReady ? 'var(--ed-green)' : '#ff5252';
                progHtml = `
                    <div style="margin-top:4px;">
                        <div style="display:flex; justify-content:space-between; font-size:9.5px; color:#b8cde4; margin-bottom:2px;">
                            <span>Target: <b style="color:#fff;">${dashEsc(m.targetFaction || m.targetType || 'Hostiles')}</b></span>
                            <span style="color:${kCol}; font-weight:bold;">${m.killsLogged || 0}/${m.killCount} KILLS</span>
                        </div>
                        <div class="ed-bar-track" style="height:3px;"><div class="ed-bar-fill" style="width:${kPct}%; background:${kCol};"></div></div>
                    </div>
                `;
            } else if (m.commodity && m.commodityCount > 0) {
                const deliv = Number(m.itemsDelivered || 0);
                const dPct = Math.min(100, Math.round((deliv / m.commodityCount) * 100));
                progHtml = `
                    <div style="margin-top:4px;">
                        <div style="display:flex; justify-content:space-between; font-size:9.5px; color:#b8cde4; margin-bottom:2px;">
                            <span>Cargo: <b style="color:var(--ed-orange);">${dashEsc(m.commodity)}</b></span>
                            <span style="color:var(--ed-highlight); font-weight:bold;">${deliv > 0 ? `${deliv}/` : ''}${m.commodityCount} T</span>
                        </div>
                        ${deliv > 0 ? `<div class="ed-bar-track" style="height:3px;"><div class="ed-bar-fill" style="width:${dPct}%; background:var(--ed-highlight);"></div></div>` : ''}
                    </div>
                `;
            }

            const flagsBadges = [
                m.wing ? `<span style="font-size:9px; padding:0 4px; border:1px solid var(--ed-highlight); color:var(--ed-highlight); border-radius:2px;">WING</span>` : '',
                isReady ? `<span style="font-size:9px; padding:0 4px; border:1px solid var(--ed-green); color:var(--ed-green); background:rgba(0,255,102,0.12); border-radius:2px; font-weight:bold;">READY</span>` : '',
                m.passengerWanted ? `<span style="font-size:9px; padding:0 4px; border:1px solid var(--ed-red); color:var(--ed-red); border-radius:2px; font-weight:bold;">WANTED PAX</span>` : ''
            ].filter(Boolean).join('');

            return `
                <div style="padding:6px 8px; margin-bottom:5px; background:rgba(0,0,0,0.48); border:1px solid rgba(140,172,208,0.22); border-left:3px solid ${borderCol}; border-radius:2px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <div style="display:flex; align-items:center; gap:5px; min-width:0; flex:1;">
                            <span style="padding:1px 5px; font-size:9px; font-weight:bold; color:${meta.col}; background:${meta.bg}; border:1px solid ${meta.border}; border-radius:2px; flex-shrink:0;">${meta.label}</span>
                            <span style="color:#fff; font-weight:bold; font-size:11px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(m.name)}">${dashEsc(m.name)}</span>
                            ${flagsBadges}
                        </div>
                        <span style="color:var(--ed-green); font-weight:bold; font-size:11px; flex-shrink:0;">${m.reward > 0 ? `${dashFmtCR(m.reward)} CR` : '—'}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:3px; font-size:10px; color:#9bb0c9;">
                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${destText ? `⌖ <b style="color:#dce6f2;">${dashEsc(destText)}</b>` : (m.faction ? `Issuer: ${dashEsc(m.faction)}` : 'In Progress')}</span>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            ${copyBtn}
                            ${timerHtml}
                        </div>
                    </div>
                    ${destText && m.faction ? `<div style="font-size:9.5px; color:#7789a0; margin-top:2px;">Issuer: ${dashEsc(m.faction)}</div>` : ''}
                    ${progHtml}
                </div>
            `;
        }).join('');
    }

    dashSetHtmlPreserveScroll(bodyEl, stacksHtml + listHtml);
}
window.renderDashMissionsPanel = renderDashMissionsPanel;

function renderDashPassengersPanel(payload) {
    if (!dashWidgetsState.panelPassengers) return;
    const bodyEl = document.getElementById('dashPassengersBody');
    if (!bodyEl) return;

    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const manifest = Array.isArray(j.passengerManifest) ? j.passengerManifest : [];
    const cabins = j.passengerCabins || { totalSeats: 0, cabinCount: 0, cabins: [] };

    const occupiedSeats = manifest.reduce((s, p) => s + Number(p.count || 0), 0);
    const totalSeats = Number(cabins.totalSeats || 0);
    const hasWanted = manifest.some(p => !!p.wanted);
    const hasVip = manifest.some(p => !!p.vip);
    const hasSecretive = manifest.some(p => !!p.secretive);
    const totalPayout = manifest.reduce((s, p) => s + Number(p.reward || 0), 0);

    const seatsBadge = document.getElementById('paxSeatsBadge');
    if (seatsBadge) {
        seatsBadge.className = `ed-badge ${occupiedSeats > 0 ? 'info' : ''}`;
        seatsBadge.innerText = totalSeats > 0 ? `${occupiedSeats}/${totalSeats} SEATS` : `${occupiedSeats} PAX`;
    }
    const statusBadge = document.getElementById('paxAlertBadge');
    if (statusBadge) {
        if (hasWanted) {
            statusBadge.className = 'ed-badge danger';
            statusBadge.innerText = '⚠ WANTED PAX';
        } else if (hasVip || hasSecretive) {
            statusBadge.className = 'ed-badge warn';
            statusBadge.innerText = hasVip ? '★ VIP ONBOARD' : 'SECRETIVE';
        } else if (manifest.length > 0) {
            statusBadge.className = 'ed-badge ok';
            statusBadge.innerText = 'CLEAN';
        } else {
            statusBadge.className = 'ed-badge info';
            statusBadge.innerText = 'STANDBY';
        }
    }

    // 1. Scan & Safety Alert Banner (directly mirrors the Jurisdiction Status Suitcase alert!)
    let alertHtml = '';
    if (hasWanted) {
        alertHtml = `
            <div style="padding:6px 8px; margin-bottom:7px; background:rgba(255,46,46,0.16); border:1px solid var(--ed-red); border-left:3px solid var(--ed-red); color:#ffd2d2; font-size:10.5px; line-height:1.38;">
                <b style="color:var(--ed-red);">⚠ ILLEGAL / WANTED PASSENGER ONBOARD</b> — Avoid station &amp; authority scans (use Silent Running / Heat Sinks on approach).
            </div>
        `;
    } else if (hasSecretive || hasVip) {
        alertHtml = `
            <div style="padding:5px 8px; margin-bottom:7px; background:rgba(255,196,40,0.12); border:1px solid rgba(255,196,40,0.55); border-left:3px solid #ffd166; color:#ffe9b0; font-size:10px; line-height:1.35;">
                <b style="color:#ffd166;">★ ${hasVip ? 'VIP CABIN ACTIVE' : 'SECRETIVE PASSENGER'}</b> — ${hasSecretive ? 'Do not get scanned; ' : ''}keep hull undamaged and watch comms for passenger requests.
            </div>
        `;
    }

    // 2. Fitted Ship Cabins Strip + Occupancy Bar
    let cabinsHtml = '';
    if (totalSeats > 0 || manifest.length > 0) {
        const occPct = totalSeats > 0 ? Math.min(100, Math.round((occupiedSeats / totalSeats) * 100)) : 0;
        const cabPills = (Array.isArray(cabins.cabins) ? cabins.cabins : [])
            .map(c => `<span style="padding:1px 5px; font-size:9.5px; background:rgba(0,0,0,0.45); border:1px solid rgba(140,172,208,0.28); color:#c8d6e5;">${dashEsc(c.label)} (${c.seats})</span>`)
            .join('');
        cabinsHtml = `
            <div style="padding:6px 8px; margin-bottom:7px; background:rgba(0,0,0,0.44); border:1px solid var(--ed-border);">
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; margin-bottom:4px;">
                    <span style="color:#8fa3bc;">CABIN OCCUPANCY: <b style="color:#fff;">${occupiedSeats}${totalSeats > 0 ? ` / ${totalSeats}` : ''} PAX</b> (${manifest.length} group${manifest.length === 1 ? '' : 's'})</span>
                    ${totalPayout > 0 ? `<span style="color:var(--ed-green); font-weight:bold;">${dashFmtCR(totalPayout)} CR</span>` : ''}
                </div>
                ${totalSeats > 0 ? `<div class="ed-bar-track" style="height:4px; margin-bottom:${cabPills ? '5px' : '0'};"><div class="ed-bar-fill" style="width:${occPct}%; background:${hasWanted ? 'var(--ed-red)' : 'var(--ed-highlight)'};"></div></div>` : ''}
                ${cabPills ? `<div style="display:flex; flex-wrap:wrap; gap:4px;">${cabPills}</div>` : ''}
            </div>
        `;
    }

    // 3. Passenger Groups List
    let listHtml = '';
    if (manifest.length === 0) {
        const noCabNote = totalSeats === 0
            ? 'No passenger cabins fitted on active ship.'
            : `${cabins.cabinCount} cabin${cabins.cabinCount === 1 ? '' : 's'} fitted (${totalSeats} seats ready). Accept contracts at the Passenger Lounge to populate manifest.`;
        listHtml = `<div style="color:#7789a0; text-align:center; padding:18px 10px; font-style:italic; font-size:11px; line-height:1.45;">${noCabNote}</div>`;
    } else {
        listHtml = manifest.map(p => {
            const borderCol = p.wanted ? 'var(--ed-red)' : (p.vip ? '#ffd166' : (p.redirected ? 'var(--ed-green)' : '#c89eff'));
            const badges = [];
            if (p.wanted) badges.push(`<span style="padding:1px 5px; font-size:9px; font-weight:bold; color:#fff; background:rgba(255,46,46,0.35); border:1px solid var(--ed-red); border-radius:2px;">WANTED</span>`);
            if (p.vip) badges.push(`<span style="padding:1px 5px; font-size:9px; font-weight:bold; color:#ffd166; background:rgba(255,209,102,0.16); border:1px solid #ffd166; border-radius:2px;">VIP</span>`);
            if (p.secretive && !p.wanted) badges.push(`<span style="padding:1px 5px; font-size:9px; font-weight:bold; color:var(--ed-warning); background:rgba(255,166,0,0.14); border:1px solid var(--ed-warning); border-radius:2px;">SECRETIVE</span>`);
            if (p.redirected) badges.push(`<span style="padding:1px 5px; font-size:9px; font-weight:bold; color:var(--ed-green); background:rgba(0,255,102,0.14); border:1px solid var(--ed-green); border-radius:2px;">RETURN</span>`);

            const destStr = [p.destinationSystem, p.destinationStation].filter(Boolean).join(' · ');
            const copyBtn = p.destinationSystem
                ? `<button type="button" class="btn btn-outline btn-small" style="padding:0 5px; font-size:9px; line-height:1.35;" onclick="dashCopyText('${encodeURIComponent(p.destinationSystem)}', this)" title="Copy destination system">COPY</button>`
                : '';
            const timerHtml = p.expiryMs > 0
                ? `<span data-mission-expires="${p.expiryMs}" style="color:${getMissionTimerColor(p.expiryMs)}; font-weight:bold; font-size:10px;">⏱ <span class="mis-cd-txt">${dashFmtMissionTimer(p.expiryMs)}</span></span>`
                : '';

            return `
                <div style="padding:6px 8px; margin-bottom:5px; background:rgba(0,0,0,0.48); border:1px solid rgba(140,172,208,0.22); border-left:3px solid ${borderCol}; border-radius:2px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <div style="display:flex; align-items:center; gap:5px; min-width:0; flex:1;">
                            <span style="padding:1px 5px; font-size:9.5px; font-weight:bold; color:#c89eff; background:rgba(200,158,255,0.14); border:1px solid rgba(200,158,255,0.45); border-radius:2px; flex-shrink:0;">×${p.count}</span>
                            <span style="color:#fff; font-weight:bold; font-size:11px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(p.missionName)}">${dashEsc(p.type)}</span>
                            ${badges.join('')}
                        </div>
                        <span style="color:var(--ed-green); font-weight:bold; font-size:11px; flex-shrink:0;">${p.reward > 0 ? `${dashFmtCR(p.reward)} CR` : '—'}</span>
                    </div>
                    <div style="font-size:10px; color:#b8cde4; margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(p.missionName)}">${dashEsc(p.missionName)}</div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:3px; font-size:10px; color:#9bb0c9;">
                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${destStr ? `⌖ <b style="color:#dce6f2;">${dashEsc(destStr)}</b>` : (p.faction ? `Sponsor: ${dashEsc(p.faction)}` : 'Active Charter')}</span>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            ${copyBtn}
                            ${timerHtml}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    dashSetHtmlPreserveScroll(bodyEl, alertHtml + cabinsHtml + listHtml);
}
window.renderDashPassengersPanel = renderDashPassengersPanel;

// Live 1-second timer ticker for Missions & Passenger Manifest panels
if (!window._edDashMissionTimerStarted) {
    window._edDashMissionTimerStarted = true;
    setInterval(() => {
        ['panelMissions', 'panelPassengers'].forEach(pid => {
            const panel = document.getElementById(pid);
            if (!panel || panel.classList.contains('widget-hidden') || panel.offsetParent === null) return;
            panel.querySelectorAll('[data-mission-expires]').forEach(el => {
                const expMs = Number(el.dataset.missionExpires || 0);
                if (!expMs) return;
                const txt = el.querySelector('.mis-cd-txt');
                if (txt) txt.innerText = dashFmtMissionTimer(expMs);
                el.style.color = getMissionTimerColor(expMs);
            });
        });
    }, 1000);
}

// --- LIVE DATA UPDATER FOR DASHBOARD MINI-WINDOWS ---
function updateHudLegalStatus(payload) {
    const el = document.getElementById('hudLegal');
    if (!el) return;

    const st = (payload && payload.status) || {};
    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const exp = (payload && payload.explorer) || (typeof window.latestExplorerData !== 'undefined' ? window.latestExplorerData : null);

    const legalRaw = String((j && j.legalStatus) || (st && st.LegalState) || el.dataset.baseLegal || el.textContent || 'CLEAN').trim().toUpperCase();
    const isWantedOrHostile = /WANTED|HOSTILE|WARRANT|FINE|OFFENCE|ILLEGAL/.test(legalRaw);
    if (isWantedOrHostile) {
        el.dataset.baseLegal = legalRaw;
        el.textContent = legalRaw;
        el.style.color = 'var(--ed-red)';
        return;
    }

    const eco = String((exp && exp.systemEconomy) || '').trim().toLowerCase();
    const isPopulated = !!(exp && (exp.isPopulated || (eco && !/^(none|---|unknown(\s+economy)?|\$economy_(none|undefined);?)$/i.test(eco))));
    const bodies = Array.isArray(exp && exp.bodies) ? exp.bodies : [];
    const scanned = bodies.filter(b => b && (b.wasDiscovered === true || b.wasDiscovered === false));
    const allScannedUndisc = !isPopulated && scanned.length > 0 && scanned.every(b =>
        b.wasDiscovered === false &&
        (b.bodyType === 'Star' || b.wasMapped !== true) &&
        (!b.wasFootfalled || !!b.footfalledByCmdr)
    );

    const isUndiscovered = !isPopulated && !!(
        (exp && (exp.systemUnregistered || exp.isUnregistered || exp.undiscovered)) ||
        allScannedUndisc
    );

    if (isUndiscovered) {
        el.textContent = 'UNDISCOVERED';
        el.style.color = 'var(--ed-orange)';
        el.title = 'System is undiscovered / first discovery bonus eligible';
    } else {
        el.textContent = legalRaw || 'CLEAN';
        el.style.color = 'var(--ed-highlight)';
        el.title = 'Jurisdiction legal status';
    }
}
window.updateHudLegalStatus = updateHudLegalStatus;

function updateDashboardMiniWidgets(payload) {
    if (!payload || !document.getElementById('liveDashboardGrid')) return;
    const exp = payload.explorer || (typeof window.latestExplorerData !== 'undefined' ? window.latestExplorerData : null);
    const j = payload.journal || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const totals = (exp && exp.totals) || {};

    if (typeof window.syncAllSignalModeButtons === 'function') window.syncAllSignalModeButtons();
    updateHudLegalStatus(payload);

    // 1. CARTOGRAPHY (COMPACT CLICKABLE FULL-SYSTEM BODY TABLE + 2-WAY SYSTEM MAP SYNC)
    if (dashWidgetsState.panelMiniExplorer && exp) {
        const effBodies = (typeof window.getEffectiveExplorerBodiesList === 'function')
            ? window.getEffectiveExplorerBodiesList(exp)
            : (Array.isArray(exp.bodies) ? exp.bodies : []);
        const bodies = effBodies.filter(b => b && !/(ring|belt|cluster)/i.test(String(b.name || '')));
        const org = exp.organics || { active: [], completed: [], totalBaseValue: 0, totalEffectiveValue: 0 };
        const disc = Number(exp.discoveredCount || bodies.length);
        const tot = Number(exp.bodyCount || 0);
        const complete = !!(exp.allBodiesFound || (tot > 0 && (Number(exp.fssProgress || 0) >= 100 || disc >= tot)));
        const accounted = complete && tot > 0 ? tot : Number(exp.accountedCount ?? disc);
        const unscanned = exp.ignored
            ? 0
            : (exp.unscannedCount !== undefined
                ? Number(exp.unscannedCount)
                : (tot > 0 && !complete ? Math.max(0, tot - accounted) : 0));
        const scanSuppressed = !!(exp.ignored || (exp.scanAdviceSuppressed !== undefined ? exp.scanAdviceSuppressed : exp.isPreChartedCore));

        const fssEl = document.getElementById('miniExpFssBadge');
        if (fssEl) {
            fssEl.className = `ed-badge ${complete ? 'ok' : (tot > 0 ? 'warn' : 'info')}`;
            fssEl.innerText = tot > 0
                ? (complete ? `FSS ${tot}/${tot} ✓` : `FSS ${accounted}/${tot} · ${unscanned} UNID`)
                : `${disc} BODIES`;
        }

        const sysCarto = Number(exp.totalCartoValue || 0);
        const sysBio = Math.max(Number(exp.totalBioValue || 0), Number(exp.totalExoLoggedEffective || 0));
        const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
        setTxt('miniExpSysWorth', `${dashFmtCR(sysCarto + sysBio)} CR`);
        setTxt('miniExpUnsoldCarto', `${dashFmtCR(totals.unsoldCarto || 0)} CR`);
        setTxt('miniExpUnsoldExo', `${dashFmtCR(org.totalEffectiveValue || org.totalFirstValue || 0)} CR`);

        const isToScan = (b) =>
            (!scanSuppressed && b.scanAdvice && (b.scanAdvice.needsMap || b.scanAdvice.needsBio)) ||
            Number(b.thargoidSignals || 0) > 0 ||
            Number(b.guardianSignals || 0) > 0;
        const isHighVal = (b) => {
            if (!b || b.bodyType === 'Star') return false;
            const pcL = String(b.planetClass || '').toLowerCase();
            const isTfc = b.terraformState && b.terraformState !== '' && b.terraformState !== 'None';
            return pcL.includes('earthlike') || pcL.includes('water world') || pcL.includes('ammonia') || isTfc || Number(b.estValue || 0) >= 350000 || Number(b.estBioValue || 0) >= 10000000;
        };

        const toScanCount = bodies.filter(isToScan).length;
        const highValCount = bodies.filter(isHighVal).length;
        const bioCount = bodies.filter(b => Number(b.bioSignals || 0) > 0).length;

        setTxt('miniExpTabAll', `ALL (${bodies.length})`);
        setTxt('miniExpTabToScan', `★ TO SCAN (${toScanCount})`);
        setTxt('miniExpTabHigh', `HIGH VAL (${highValCount})`);
        setTxt('miniExpTabBio', `BIO (${bioCount})`);

        const listEl = document.getElementById('miniExpList');
        if (listEl) {
            const tab = window.miniExplorerTab || 'all';
            let filtered = bodies;
            if (tab === 'toscan') filtered = bodies.filter(isToScan);
            else if (tab === 'high') filtered = bodies.filter(isHighVal);
            else if (tab === 'bio') filtered = bodies.filter(b => Number(b.bioSignals || 0) > 0);

            let bannerHtml = '';
            if (unscanned > 0) {
                bannerHtml = `
                    <div style="padding:4px 7px; margin-bottom:5px; background:rgba(0,209,255,0.08); border-left:3px solid var(--ed-highlight); font-family:monospace; font-size:10.5px; color:var(--ed-highlight);">
                        ${dashSigIcon('scan')} <b>${unscanned} UNIDENTIFIED</b> — FSS recommended (${accounted}/${tot})
                    </div>
                `;
            }

            if (filtered.length === 0) {
                const emptyMsg = bodies.length === 0
                    ? 'Run Discovery Scanner or FSS to populate system bodies.'
                    : (tab === 'toscan' ? '✓ No high-value scan targets remaining.' : `No bodies match "${tab.toUpperCase()}".`);
                dashSetHtmlPreserveScroll(listEl, `${bannerHtml}<div style="color:#7789a0; text-align:center; padding:16px 6px; font-style:italic; font-size:11.5px;">${emptyMsg}</div>`);
            } else {
                const sysName = exp.systemName || '';
                const selKey = window.explorerSelectedLiveBodyKey || '';
                const rowsHtml = filtered.map(b => {
                    const bKey = `${b.bodyId ?? 'x'}|${b.name || ''}`;
                    const encKey = encodeURIComponent(bKey).replace(/'/g, '%27');
                    const isSel = bKey === selKey;
                    const isStar = b.bodyType === 'Star';
                    const pc = String(b.planetClass || '');
                    const pcLow = pc.toLowerCase();
                    const isTfc = b.terraformState && b.terraformState !== '' && b.terraformState !== 'None';
                    const adv = b.scanAdvice || {};
                    const bp = b.bioProgress || { total: Number(b.bioSignals || 0), done: 0, complete: false };

                    const shortType = isStar
                        ? `Class ${b.starType || '?'}`
                        : pc.replace(/Sudarsky /i, '')
                            .replace(/High metal content body/i, 'HMC')
                            .replace(/Metal rich body/i, 'Metal Rich')
                            .replace(/Earthlike body/i, 'Earth-Like')
                            .replace(/Rocky ice body/i, 'Rocky Ice')
                            .replace(/Rocky body/i, 'Rocky')
                            .replace(/Icy body/i, 'Icy')
                            .replace(/Gas giant with ammonia based life/i, 'NH3-Life GG')
                            .replace(/Gas giant with water based life/i, 'H2O-Life GG');

                    const badges = [];
                    if (Number(b.thargoidSignals || 0) > 0) badges.push(dashSigBadge('thargoid', `${b.thargoidSignals}`, `TH:${b.thargoidSignals}`, 'var(--ed-red)', 'Thargoid signals'));
                    if (Number(b.guardianSignals || 0) > 0) badges.push(dashSigBadge('guardian', `${b.guardianSignals}`, `GR:${b.guardianSignals}`, 'var(--ed-green)', 'Guardian signals'));
                    const noFootBlock = dashIsDisembarkBlocked(b);
                    const nightSideOnly = dashIsNightSideRequired(b);
                    if (!isStar) {
                        if (pcLow.includes('earthlike')) badges.push(dashSigBadge('elw', '', 'ELW', 'var(--ed-green)', 'Earth-Like World'));
                        else if (pcLow.includes('water world')) badges.push(dashSigBadge('ww', '', 'WW', 'var(--ed-highlight)', 'Water World'));
                        else if (pcLow.includes('ammonia')) badges.push(dashSigBadge('aw', '', 'AW', 'var(--ed-orange)', 'Ammonia World'));
                        if (isTfc) badges.push(dashSigBadge('tfc', '', 'TFC', 'var(--ed-green)', 'Terraformable'));
                        if (b.mappedByCmdr) badges.push(dashSigBadge('check', '', 'DSS', 'var(--ed-highlight)', 'Surface Mapped'));
                        if (b.landable) badges.push(dashSigBadge(dashIsAtmoLandable(b) ? 'poi' : 'land', '', dashIsAtmoLandable(b) ? 'ATMO' : 'LAND', 'var(--ed-highlight)', dashIsAtmoLandable(b) ? `Landable (${b.atmosphere})` : 'Landable'));
                        if (noFootBlock) badges.push(`<span class="exp-sig-pill" style="color:var(--ed-red); border-color:rgba(255,51,51,0.55); background:rgba(255,51,51,0.12); font-size:9px; padding:0 4px;" title="${dashEsc(`Cannot disembark on foot (${Number(b.gravityG || 0).toFixed(2)}G >= 2.70G) — SRV Codex only`)}">NO FOOT</span>`);
                        else if (nightSideOnly) badges.push(`<span class="exp-sig-pill" style="color:var(--ed-warning); border-color:rgba(255,196,40,0.55); background:rgba(255,196,40,0.10); font-size:10px; padding:0 4px;" title="${dashEsc(`Extreme heat (${b.tempK}K > 800K) — Bio/Disembark on night/shadow side only`)}">◐</span>`);
                    }
                    if (bp.total > 0) {
                        const bioCol = noFootBlock ? '#8f7078' : (bp.complete ? 'var(--ed-green)' : (adv.highBio ? '#ffd166' : 'var(--ed-green)'));
                        const bioTip = noFootBlock ? `Biological signals: ${bp.total} (Cannot disembark >= 2.70G — SRV Codex only)` : `Biological signals: ${bp.done}/${bp.total}`;
                        badges.push(dashSigBadge(noFootBlock ? 'bio' : (bp.complete ? 'check' : 'bio'), `${bp.done}/${bp.total}`, `B:${bp.done}/${bp.total}`, bioCol, bioTip));
                    }
                    if (Number(b.geoSignals || 0) > 0) badges.push(dashSigBadge('geo', `${b.geoSignals}`, `G:${b.geoSignals}`, 'var(--ed-orange)', `Geological: ${b.geoSignals}`));
                    if (Array.isArray(b.rings) && b.rings.length > 0) badges.push(dashSigBadge('ring', '', 'RING', '#c2d0e0', 'Ringed'));

                    const worth = Number(b.totalWorth || ((b.estValue || 0) + (noFootBlock ? 0 : (b.estBioValue || 0))));
                    const starSq = isStar ? dashRenderStarSquare(b.starType, b.starCategory) : '';
                    const dispLbl = (typeof window.expFormatBodyLabel === 'function') ? window.expFormatBodyLabel(b, sysName) : (b.shortName || b.name);
                    const rowBorder = isSel
                        ? 'var(--ed-highlight)'
                        : (!scanSuppressed && adv.highBio ? '#ffd166' : (!scanSuppressed && adv.needsMap ? 'var(--ed-orange)' : 'transparent'));

                    return `
                        <tr onclick="selectDashCartoBody('${encKey}', false)" ondblclick="selectDashCartoBody('${encKey}', true)" title="Click: Select on Map · Double-Click: Focus Camera" style="cursor:pointer; background:${isSel ? 'rgba(0,209,255,0.16)' : 'rgba(0,0,0,0.34)'}; border-bottom:1px solid rgba(255,255,255,0.05);">
                            <td style="padding:4px 6px; border-left:2px solid ${rowBorder}; color:#fff; font-weight:bold; white-space:nowrap; max-width:92px; overflow:hidden; text-overflow:ellipsis;">${starSq}${dashEsc(dispLbl)}</td>
                            <td style="padding:4px 5px; color:${isHighVal(b) ? 'var(--ed-orange)' : '#9bb0c9'}; white-space:nowrap; max-width:96px; overflow:hidden; text-overflow:ellipsis;" title="${dashEsc(isStar ? `Class ${b.starType}` : pc)}">${dashEsc(shortType)}</td>
                            <td style="padding:4px 5px;"><div class="exp-sig-strip" style="gap:3px;">${badges.length ? badges.join('') : '<span style="color:#526378;">—</span>'}</div></td>
                            <td style="padding:4px 6px; text-align:right; font-weight:bold; white-space:nowrap; color:${b.isEdsmFallback ? '#64778f' : (worth >= 500000 ? 'var(--ed-highlight)' : '#d2dce8')};">${b.isEdsmFallback ? 'EDSM' : (worth > 0 ? dashFmtCR(worth) : '—')}</td>
                        </tr>
                    `;
                }).join('');

                const tableHtml = `
                    ${bannerHtml}
                    <table style="width:100%; border-collapse:collapse; font-family:monospace; font-size:11px;">
                        <thead>
                            <tr style="border-bottom:1px solid var(--ed-border); color:#8fa3bc; font-size:9.5px; text-align:left;">
                                <th style="padding:3px 6px;">BODY</th>
                                <th style="padding:3px 5px;">TYPE</th>
                                <th style="padding:3px 5px;">SIGNALS</th>
                                <th style="padding:3px 6px; text-align:right;">VAL</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                `;
                dashSetHtmlPreserveScroll(listEl, tableHtml);
            }
        }
    }

    // 2. DASHBOARD 3D SYSTEM ORRERY
    if (dashWidgetsState.panelOrrery && exp) {
        const dashSysName = String(exp.systemName || '').trim();
        const dashOrrTitle = document.getElementById('dashOrrerySysTitle');
        if (dashOrrTitle) dashOrrTitle.innerText = dashSysName && dashSysName !== 'UNKNOWN' ? `— ${dashSysName.toUpperCase()}` : '';
        const dashOrrCopy = document.getElementById('dashOrreryCopyBtn');
        // BUG-035: Store system name on dataset instead of raw inline string interpolation (apostrophe-safe!)
        if (dashOrrCopy) {
            dashOrrCopy.dataset.sysName = (dashSysName && dashSysName !== 'UNKNOWN') ? dashSysName : '';
        }
    }
    if (dashWidgetsState.panelOrrery && exp && typeof window.updateOrreryMount === 'function' && document.getElementById('dashOrreryMount')) {
        const bodies = (typeof window.getEffectiveExplorerBodiesList === 'function')
            ? window.getEffectiveExplorerBodiesList(exp)
            : (Array.isArray(exp.bodies) ? exp.bodies : []);
        let playerLocation = null;
        if (payload) {
            const st = payload.status || {};
            const jn = payload.journal || {};
            const fl1 = Number(st.Flags || 0);
            const fl2 = Number(st.Flags2 || 0);
            const locBodyName = st.BodyName || jn.currentBody?.bodyName || '';
            const locBodyId = jn.currentBody?.bodyId ?? null;
            const isLiveSys = !!(exp.systemName && jn.currentSystem && String(exp.systemName).toLowerCase() === String(jn.currentSystem).toLowerCase());
            if (isLiveSys || locBodyName || (locBodyId !== null && locBodyId !== undefined)) {
                let mode = 'SHIP';
                if ((fl2 & 1) !== 0) mode = 'ON FOOT';
                else if ((fl1 & 16777216) === 0 && (fl2 & 4194304) !== 0) mode = 'SLV';
                else if ((fl1 & 16777216) === 0 && (fl1 & 67108864) !== 0) mode = 'SRV';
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
        window.updateOrreryMount('dashOrreryMount', exp.systemName || 'UNKNOWN', bodies, {
            compact: true,
            selectedKey: window.explorerSelectedLiveBodyKey,
            playerLocation,
            onSelectBody: (key) => {
                window.explorerSelectedLiveBodyKey = key;
                if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
                    window.updateDashboardMiniWidgets(latestTelemetryPayload);
                }
            }
        });
    }

    // 3. SPACE SIGNALS & FSS-SCAN MONITOR (TODO-018)
    renderDashSpaceSignalsMonitor(exp);

    updateExobioPanel(payload);
    if (typeof window.updateVariometerPanel === 'function') {
        window.updateVariometerPanel(payload, window._edLiveSurfaceMotion || null);
    }
    renderDashMiningPanel(payload);
    renderDashHaulingPanel(payload);
    renderDashTradeRoutePanel(payload);
    renderDashMissionsPanel(payload);
    renderDashPassengersPanel(payload);


}

if (typeof window.updateExplorerLiveUI === 'function' && !window._edMiniWidgetsHooked) {
    const _origUpdateExplorerLiveUI = window.updateExplorerLiveUI;
    window.updateExplorerLiveUI = function(explorer) {
        _origUpdateExplorerLiveUI(explorer);
        const payload = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload)
            ? latestTelemetryPayload
            : { explorer };
        if (typeof window.updateDashboardMiniWidgets === 'function') {
            window.updateDashboardMiniWidgets(payload);
        } else {
            updateDashboardMiniWidgets(payload);
        }
    };
    window._edMiniWidgetsHooked = true;
}

function showView(view, btn) {
    const content = document.getElementById('contentArea');
    if (!content) return;

    hideDeprecatedNavItems();

    if (window.ED_POPOUT_MODE) {
        applyPopoutWindowChrome(view, view === 'explorer' ? (window.explorerMainMode || window.ED_INITIAL_MODE || 'live') : '');
    }

    if (view === 'drydock') {
        view = 'fleet';
        btn = document.getElementById('navFleet');
    }

    if (view !== 'guide') {
        window._lastNonGuideView = { view, btnId: (btn && btn.id) || window.currentActiveNavBtnId || 'navDash' };
    }
    window.currentActiveView = view;
    if (btn && btn.id) window.currentActiveNavBtnId = btn.id;

    document.querySelectorAll('.top-nav .nav-item').forEach(el => {
        el.classList.remove('active');
        el.style.color = '';
    });

    if (view !== 'guide') {
        const activeBtn = btn || document.getElementById(window.currentActiveNavBtnId);
        if (activeBtn) {
            activeBtn.classList.add('active');
        }
    }

    const guideBtn = document.getElementById('btnCommandGuide');
    if (guideBtn) {
        guideBtn.classList.toggle('btn-outline', view !== 'guide');
        guideBtn.style.borderColor = view === 'guide' ? 'var(--ed-highlight)' : '';
    }

    if (typeof resetActiveLayoutState === 'function') resetActiveLayoutState();
    setSubNavPageActions('');

    if (view === 'dashboard') {
        const isConnected = (typeof cockpitDirHandle !== 'undefined' && cockpitDirHandle !== null);
        const cTab = window.activeCommsTab || 'all';
        const mExpTab = window.miniExplorerTab || 'toscan';

        content.innerHTML = `
            ${!isConnected ? `
            <div id="cockpitConnectCard" class="card" style="text-align:center; padding: 40px; margin-bottom: 20px; border: 2px dashed var(--ed-orange);">
                <h3 style="color:var(--ed-orange); letter-spacing: 2px;">COCKPIT TELEMETRY PAUSED</h3>
                <p style="color:#9bb0c9; font-size:14px; margin-bottom: 20px;">
                    Click below or press the <b>OFFLINE</b> status toggle in the top bar to reactivate live Elite Dangerous telemetry.
                </p>
                <button class="btn" style="padding: 15px 30px; font-size: 16px;" onclick="connectToCockpit()">
                    CONNECT TO COCKPIT
                </button>
            </div>
            ` : ''}

            <div id="liveDashboardGrid" class="editable-layout-root" data-layout-key="ed_dash_layout" style="display:${isConnected ? 'grid' : 'none'}; opacity: ${isConnected ? '1' : '0'}; transition: opacity 0.3s; flex:1; min-height:0; overflow:hidden;">
                <!-- PANEL 1: UNIFIED SHIP & TELEMETRY -->
                <div class="hud-panel card layout-panel" id="panelStatus" style="padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 8px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">SHIP &amp; TELEMETRY</h3>
                        <button class="btn btn-outline btn-small" style="padding: 2px 8px; font-size:10px;" onclick="if(typeof syncLiveShip === 'function') syncLiveShip()">⟳ SYNC FLEET</button>
                    </div>

                    <div id="statusDetails" style="margin-bottom:8px; font-size:12.5px; border-bottom: 1px dashed var(--ed-border); padding-bottom:7px; line-height: 1.3; flex-shrink:0;">
                        <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
                            <span id="statusVesselName" style="color:#fff; font-weight:bold; font-size:13.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">[UNNAMED] - [ID]</span>
                            <span id="statusVesselType" style="font-size:10.5px; color:var(--ed-orange); letter-spacing:0.8px; text-transform:uppercase; flex-shrink:0;">TYPE UNKNOWN</span>
                        </div>

                    </div>

                    <!-- FUEL BAR + PULSING REFUELING INDICATOR + LIVE SCOOP ETA -->
                    <div style="margin-bottom: 8px; padding-bottom: 7px; border-bottom: 1px dashed var(--ed-border); flex-shrink:0;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:3px;">
                            <span id="fuelLabel" style="font-size:10.5px; color:#b7c4d4; letter-spacing:1px;">MAIN FUEL</span>
                            <span id="fuelText" style="color:var(--ed-text); font-family:monospace; font-weight:bold; font-size:13px;">0.0 / 0.0 T</span>
                        </div>
                        <div style="width:100%; height:10px; border:1px solid #444; background:#111; margin-bottom:2px; position:relative;">
                            <div id="fuelBar" style="width:0%; height:100%; background:var(--ed-orange); transition:0.3s;"></div>
                        </div>
                        <div id="fuelRefuelTrack" style="display:none; width:100%; height:11px; position:relative; overflow:hidden; margin-bottom:2px;">
                            <div id="fuelRefuelClip" style="width:0%; height:100%; overflow:hidden; transition:width 0.3s linear;">
                                <div class="ed-fuel-scoop-chevrons" style="font-family:monospace; font-size:11px; font-weight:bold; line-height:11px; letter-spacing:2px; white-space:nowrap; user-select:none;">&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;</div>
                            </div>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span id="fuelScoopTag" style="display:none; font-family:monospace; font-size:9.5px; font-weight:bold; letter-spacing:0.8px; color:var(--ed-highlight);">FUEL SCOOPING</span>
                            <div id="fuelPct" style="font-size:10.5px; color:#9bb0c9; text-align:right; margin-left:auto;">0%</div>
                        </div>
                    </div>

                    <!-- PIPS + ALL FLIGHT STATUS SWITCHES SIDE-BY-SIDE -->
                    <div style="display:flex; flex-direction:row; gap:10px; align-items:flex-start; flex:1; min-height:0; overflow-y:auto;">
                        <div id="pipContainer" style="display:flex; gap:8px; justify-content:center; align-items:center; flex-shrink:0; padding-top:2px;"></div>
                        <div style="width:1px; align-self:stretch; min-height:48px; background-color:var(--ed-border); flex-shrink:0;"></div>
                        <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:5px;">
                            <div id="telemetryLights" style="display:flex; gap:8px; flex-wrap:wrap; border-bottom:1px dashed #222; padding-bottom:5px;"></div>
                            <div id="hudLights" style="display:flex; flex-direction:column; gap:5px;"></div>
                        </div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- PANEL 3: COMMS 2.0 (ALL | LOGS | COVAS) -->
                <div class="hud-panel card layout-panel" id="panelComms" style="padding:14px; position:relative;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">COMMS</h3>
                        <div class="ed-tab-strip">
                            <div class="comms-tab ${cTab === 'all' ? 'active-tab' : ''}" data-tab="all" onclick="switchCommsTab('all')">ALL</div>
                            <div class="comms-tab ${cTab === 'logs' ? 'active-tab' : ''}" data-tab="logs" onclick="switchCommsTab('logs')">LOGS</div>
                            <div class="comms-tab ${cTab === 'covas' ? 'active-tab' : ''}" data-tab="covas" onclick="switchCommsTab('covas')">COVAS</div>
                        </div>
                    </div>
                    <div style="flex:1; position:relative; min-height:80px;">
                        <div id="liveComms" style="position:absolute; top:0; left:0; width:100%; height:100%; overflow-y:auto; font-family:monospace; font-size:var(--ed-fs-table); color:#b7c4d4; background: rgba(0,0,0,0.5); border: 1px solid var(--ed-border); padding:8px; box-sizing:border-box;">
                            Awaiting Journal Sync...
                        </div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- PANEL 4: NAVIGATION + FULL ROUTE -->
                <div class="hud-panel card layout-panel" id="panelNav" style="padding:14px;">
                    <h3 class="hud-title layout-drag-handle" style="margin-top:0; margin-bottom:8px; flex-shrink:0;">NAVIGATION</h3>
                    <div style="flex:1; min-height:0; overflow:hidden; display:flex; flex-direction:column; gap:8px;">
                        <div style="display:flex; flex-direction:row; align-items:stretch; flex-shrink:0;">
                            <div style="writing-mode: vertical-rl; transform: rotate(180deg); color:var(--ed-highlight); font-weight:bold; letter-spacing:2px; font-size:14px; margin-right:10px; border-left:1px solid var(--ed-border); padding-left:6px; text-align:center;" id="hudLegal">CLEAN</div>
                            <div style="flex:1; min-width:0;">
                                <div style="background: rgba(0,0,0,0.55); border: 1px solid var(--ed-border); padding:5px 8px; text-align:center; margin-bottom:6px;">
                                    <span id="navSystem" style="color:#fff; font-weight:bold; letter-spacing:1.5px; font-size:14.5px;">UNKNOWN</span>
                                </div>

                                <div id="navDetailsTable" style="display:grid; grid-template-columns: 112px 1fr; row-gap:3px; column-gap:8px; font-size:var(--ed-fs-table); font-family:monospace; line-height:1.38; border-bottom: 1px dashed var(--ed-border); padding-bottom:6px; margin-bottom:6px;">
                                    <span style="color:var(--ed-highlight); font-weight:bold;">Star Class:</span>
                                    <span id="navStarClass" style="color:#fff;">---</span>

                                    <span style="color:var(--ed-highlight); font-weight:bold;">Security:</span>
                                    <span id="navSecurity" style="color:#fff;">---</span>

                                    <span style="color:var(--ed-highlight); font-weight:bold;">Economy:</span>
                                    <span id="navEconomy" style="color:#fff;">---</span>

                                    <span style="color:var(--ed-highlight); font-weight:bold;">Faction:</span>
                                    <span id="navFaction" style="color:#fff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">---</span>

                                    <span style="color:var(--ed-highlight); font-weight:bold;">Allegiance:</span>
                                    <span id="navAllegiance" style="color:#fff;">---</span>

                                    <span style="color:var(--ed-highlight); font-weight:bold;">System State:</span>
                                    <span id="navState" style="color:var(--ed-orange);">---</span>
                                </div>

                                <div id="navPowerplayBox" style="font-size:var(--ed-fs-table); font-family:monospace;"></div>
                            </div>
                        </div>

                        <div id="navRouteContainer" style="flex:1; min-height:0; display:flex; flex-direction:column; overflow:hidden; border-top:1px dashed var(--ed-border); padding-top:6px;">
                            <style id="navRouteTitleTabsCss">
                                .nav-route-title-bar {
                                    display: grid;
                                    grid-template-columns: 1fr 1fr;
                                    gap: 6px;
                                    margin-bottom: 6px;
                                    flex-shrink: 0;
                                }
                                .nav-route-title-btn {
                                    font-family: monospace;
                                    font-size: 11px;
                                    font-weight: bold;
                                    letter-spacing: 1.2px;
                                    text-transform: uppercase;
                                    white-space: nowrap;
                                    overflow: hidden;
                                    text-overflow: ellipsis;
                                    padding: 5px 8px;
                                    text-align: center;
                                    cursor: pointer;
                                    background: rgba(0, 0, 0, 0.36);
                                    color: #7f94ae;
                                    border: 1px solid rgba(140, 172, 208, 0.20);
                                    border-bottom: 2px solid transparent;
                                    transition: color 0.14s, background 0.14s, border-color 0.14s;
                                    user-select: none;
                                }
                                .nav-route-title-btn:hover {
                                    color: #dce8f5;
                                    background: rgba(255, 255, 255, 0.05);
                                    border-color: rgba(140, 172, 208, 0.38);
                                }
                                .nav-route-title-btn.active-tab {
                                    color: var(--ed-orange);
                                    background: color-mix(in srgb, var(--ed-orange) 12%, transparent);
                                    border-color: color-mix(in srgb, var(--ed-orange) 42%, transparent);
                                    border-bottom: 2px solid var(--ed-orange);
                                    text-shadow: 0 0 8px color-mix(in srgb, var(--ed-orange) 35%, transparent);
                                }
                            </style>
                            <div class="nav-route-title-bar">
                                <button id="navSrcTabIngame" type="button" class="nav-route-title-btn ${(window.navRouteSource !== 'spansh' || (typeof window.hasActiveSpanshPlotterRoute === 'function' && !window.hasActiveSpanshPlotterRoute())) ? 'active-tab' : ''}" onclick="if(typeof switchNavRouteSource==='function') switchNavRouteSource('ingame')" title="Active in-game Galaxy Map route">ACTIVE ROUTE</button>
                                <button id="navSrcTabSpansh" type="button" class="nav-route-title-btn ${(window.navRouteSource === 'spansh' && (typeof window.hasActiveSpanshPlotterRoute !== 'function' || window.hasActiveSpanshPlotterRoute())) ? 'active-tab' : ''}" onclick="if(typeof switchNavRouteSource==='function') switchNavRouteSource('spansh')" title="Active Galaxy Plotter course">GALAXY PLOTTER</button>
                            </div>
                            <div id="navRouteInfo" style="flex:1; min-height:0; display:flex; flex-direction:column; overflow:hidden; font-size:var(--ed-fs-table); color:#b7c4d4; line-height:1.4;">No active route.</div>
                        </div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- PANEL 5: TARGET & SLF -->
                <div class="hud-panel card layout-panel" id="panelTarget" style="padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">TARGET &amp; SLF</h3>
                    </div>
                    <div style="flex:1; min-height:0; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:10px;">
                        <div id="liveTargetBox" style="background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); padding:10px; font-family:monospace; font-size:var(--ed-fs-table);">
                            <div style="color:#7789a0; text-align:center; padding:12px 0; font-style:italic;">NO TARGET LOCKED</div>
                        </div>

                        <div id="liveFighterBox" style="background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); padding:8px 10px; font-family:monospace; font-size:var(--ed-fs-table);">
                            <div style="display:flex; justify-content:space-between; align-items:center;">
                                <span style="color:var(--ed-highlight); font-weight:bold;">SLF FIGHTER</span>
                                <span id="fighterStatusText" style="color:#9bb0c9;">DOCKED</span>
                            </div>
                            <div id="fighterHullRow" style="display:none; margin-top:6px;">
                                <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:3px;">
                                    <span id="fighterTypeText" style="color:#ddd;">---</span>
                                    <span id="fighterHullPct" style="color:var(--ed-green);">100%</span>
                                </div>
                                <div class="ed-bar-track"><div id="fighterHullBar" class="ed-bar-fill" style="width:100%; background:var(--ed-green);"></div></div>
                            </div>
                        </div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- PANEL 6: INVENTORY -->
                <div class="hud-panel card layout-panel" id="panelCargo" style="padding:14px;">
                    <h3 class="hud-title layout-drag-handle" style="margin-top:0; margin-bottom:8px; flex-shrink:0;">INVENTORY</h3>
                    <div class="ed-tab-strip" style="margin-bottom:8px; flex-shrink:0;">
                        <div class="inv-tab ${window.activeInventoryTab === 'cargo' ? 'active-tab' : ''}" data-tab="cargo" onclick="switchInventoryTab('cargo')">CARGO</div>
                        <div class="inv-tab ${window.activeInventoryTab === 'mats' ? 'active-tab' : ''}" data-tab="mats" onclick="switchInventoryTab('mats')">MATS</div>
                        <div class="inv-tab ${window.activeInventoryTab === 'data' ? 'active-tab' : ''}" data-tab="data" onclick="switchInventoryTab('data')">DATA</div>
                        <div class="inv-tab ${window.activeInventoryTab === 'odyssey' ? 'active-tab' : ''}" data-tab="odyssey" onclick="switchInventoryTab('odyssey')">ODYSSEY</div>
                    </div>

                    <div class="inv-controls">
                        <input type="text" id="invSearchInput" value="${(window.invSearchQuery || '').replace(/"/g, '&quot;')}" placeholder="Search item / mat / data..." oninput="setInventoryFilter(this.value)">
                        <select id="invSortSelect" onchange="setInventorySort(this.value)">
                            <option value="qty_desc" ${window.invSortMode === 'qty_desc' ? 'selected' : ''}>Sort: Qty ↓</option>
                            <option value="qty_asc" ${window.invSortMode === 'qty_asc' ? 'selected' : ''}>Sort: Qty ↑</option>
                            <option value="name_asc" ${window.invSortMode === 'name_asc' ? 'selected' : ''}>Sort: A → Z</option>
                            <option value="name_desc" ${window.invSortMode === 'name_desc' ? 'selected' : ''}>Sort: Z → A</option>
                            <option value="cat_asc" ${window.invSortMode === 'cat_asc' ? 'selected' : ''}>Sort: Category</option>
                        </select>
                    </div>

                    <div style="flex:1; position:relative; min-height:80px;">
                        <div id="liveCargo" style="position:absolute; top:0; left:0; width:100%; height:100%; overflow-y:auto; background: rgba(0,0,0,0.5); border: 1px solid var(--ed-border); padding:8px; box-sizing:border-box;">
                            <div style="color:#7789a0; text-align:center; margin-top:20px; font-style:italic;">Awaiting inventory uplink...</div>
                        </div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA MINI-WINDOW 7: CARTOGRAPHY (FULL COMPACT BODY TABLE) -->
                <div class="hud-panel card layout-panel" id="panelMiniExplorer" style="padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:7px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">CARTOGRAPHY</h3>
                        <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
                            <span id="miniExpFssBadge" class="ed-badge warn">FSS 0/0</span>
                            <button id="miniExpScanAdviceBtn" type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:4px; font-weight:bold;" onclick="if(typeof speakSystemScanAdvice==='function') speakSystemScanAdvice()" title="Speak open Scan Advice via COVAS">${dashIcon('audio', '', 'margin-right:0;')}<span>SCAN ADVICE</span></button>
                            <button id="miniExpSignalModeBtn" type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:10px; border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="if(typeof cycleSignalDisplayMode==='function') cycleSignalDisplayMode()" title="Cycle 4-way signal display mode (HUD / HUD+TXT / EMOJI / EMOJI+TXT)">HUD</button>
                            <button class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px;" onclick="showView('explorer', document.getElementById('navExplorer'))">OPEN ↗</button>
                        </div>
                    </div>
                    <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; margin-bottom:7px; flex-shrink:0;">
                        <div class="mini-kpi-box" style="padding:5px 7px;">
                            <div class="mini-kpi-label">SYSTEM WORTH</div>
                            <div id="miniExpSysWorth" class="mini-kpi-val" style="color:var(--ed-orange); font-size:12.5px;">0 CR</div>
                        </div>
                        <div class="mini-kpi-box" style="padding:5px 7px;">
                            <div class="mini-kpi-label">UNSOLD CARTO</div>
                            <div id="miniExpUnsoldCarto" class="mini-kpi-val" style="color:var(--ed-highlight); font-size:12.5px;">0 CR</div>
                        </div>
                        <div class="mini-kpi-box" style="padding:5px 7px;">
                            <div class="mini-kpi-label">UNSOLD EXO</div>
                            <div id="miniExpUnsoldExo" class="mini-kpi-val" style="color:var(--ed-green); font-size:12.5px;">0 CR</div>
                        </div>
                    </div>
                    <div class="ed-tab-strip" style="margin-bottom:6px; flex-shrink:0;">
                        <div id="miniExpTabAll" class="mini-exp-tab ${(mExpTab === 'all' || mExpTab === 'carto') ? 'active-tab' : ''}" data-tab="all" onclick="switchMiniExplorerTab('all')">ALL (0)</div>
                        <div id="miniExpTabToScan" class="mini-exp-tab ${mExpTab === 'toscan' ? 'active-tab' : ''}" data-tab="toscan" onclick="switchMiniExplorerTab('toscan')">★ TO SCAN (0)</div>
                        <div id="miniExpTabHigh" class="mini-exp-tab ${mExpTab === 'high' ? 'active-tab' : ''}" data-tab="high" onclick="switchMiniExplorerTab('high')">HIGH VAL (0)</div>
                        <div id="miniExpTabBio" class="mini-exp-tab ${(mExpTab === 'bio' || mExpTab === 'exobio') ? 'active-tab' : ''}" data-tab="bio" onclick="switchMiniExplorerTab('bio')">BIO (0)</div>
                    </div>
                    <div id="miniExpList" class="mini-list">
                        <div style="color:#7789a0; text-align:center; padding:16px 0; font-style:italic;">Awaiting system telemetry...</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA MINI-WINDOW 8: 3D SYSTEM ORRERY -->
                <div class="hud-panel card layout-panel" id="panelOrrery" style="padding:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-shrink:0;">
                        <div style="display:flex; align-items:center; gap:7px; min-width:0;">
                            <h3 class="hud-title layout-drag-handle" style="margin:0; white-space:nowrap;">SYSTEM MAP</h3>
                            <span id="dashOrrerySysTitle" style="font-family:monospace; font-size:11px; color:var(--ed-highlight); font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></span>
                        </div>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            <button id="dashOrreryCopyBtn" type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px;" onclick="if(this.dataset.sysName && typeof expCopySystemName==='function') expCopySystemName(encodeURIComponent(this.dataset.sysName), this)" title="Copy current system name">${dashIcon('copy')}COPY</button>
                            <button class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10.5px;" onclick="window.explorerMainMode='live'; showView('explorer', document.getElementById('navExplorer'))">EXPLORER ↗</button>
                        </div>
                    </div>
                    <div id="dashOrreryMount" style="flex:1; min-height:0; width:100%;"></div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA WINDOW 9: LIVE SPACE SIGNALS & FSS-SCAN MONITOR (TODO-018) -->
                <div class="hud-panel card layout-panel" id="panelMiniHge" style="padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">SPACE SIGNALS &amp; FSS</h3>
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px; flex-shrink:0;" onclick="window.explorerMainMode='live'; window.explorerRightTab='signals'; showView('explorer', document.getElementById('navExplorer'))" title="Open full Signals view in Explorer">OPEN ↗</button>
                    </div>
                    <div style="background:rgba(0,0,0,0.48); border-left:3px solid var(--ed-orange); padding:5px 8px; font-family:monospace; font-size:11px; margin-bottom:6px; flex-shrink:0; display:flex; align-items:baseline; gap:6px; flex-wrap:wrap;">
                        <span style="color:var(--ed-orange); font-weight:bold; flex-shrink:0;">EXPECTED HGE:</span>
                        <span id="miniHgeDrop" style="color:#fff;">---</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-shrink:0; flex-wrap:wrap;">
                        <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
                            <span id="miniSigFssBadge" class="ed-badge info">0 SIG</span>
                            <span id="miniHgeBadge" class="ed-badge ok" style="display:none;">0 HGE</span>
                            <span id="miniSigAxBadge" class="ed-badge danger" style="display:none;">0 AX</span>
                            <span id="miniSigGrdBadge" class="ed-badge ok" style="display:none; border-color:#00ffaa; color:#00ffaa;">0 GRD</span>
                        </div>
                        <select id="miniSigSortSelect" onchange="setDashSignalsSort(this.value)" title="Sort space signals" style="width:auto; min-width:0; flex-shrink:0; padding:2px 6px; font-size:10px; font-family:monospace; background:rgba(5,10,18,0.88); border:1px solid var(--ed-border); color:var(--ed-highlight); cursor:pointer;">
                            <option value="prio" ${(window.dashSignalsSort || 'prio') === 'prio' ? 'selected' : ''}>⇅ PRIO</option>
                            <option value="time_asc" ${window.dashSignalsSort === 'time_asc' ? 'selected' : ''}>⏱ TIME ↑</option>
                            <option value="time_desc" ${window.dashSignalsSort === 'time_desc' ? 'selected' : ''}>⏱ TIME ↓</option>
                            <option value="threat" ${window.dashSignalsSort === 'threat' ? 'selected' : ''}>⚠ THREAT</option>
                        </select>
                    </div>
                    <div style="display:flex; gap:4px; margin-bottom:6px; flex-wrap:wrap; flex-shrink:0;">
                        <div id="miniSigTabAll" class="mini-exp-tab dash-sig-tab ${(window.dashSignalsTab || 'all') === 'all' ? 'active-tab' : ''}" data-tab="all" style="white-space:nowrap;" onclick="switchDashSignalsTab('all')">ALL (0)</div>
                        <div id="miniSigTabMats" class="mini-exp-tab dash-sig-tab ${window.dashSignalsTab === 'mats' ? 'active-tab' : ''}" data-tab="mats" style="white-space:nowrap;" onclick="switchDashSignalsTab('mats')">HGE/MATS (0)</div>
                        <div id="miniSigTabCombat" class="mini-exp-tab dash-sig-tab ${window.dashSignalsTab === 'combat' ? 'active-tab' : ''}" data-tab="combat" style="white-space:nowrap;" onclick="switchDashSignalsTab('combat')">COMBAT/AX (0)</div>
                        <div id="miniSigTabSpecial" class="mini-exp-tab dash-sig-tab ${window.dashSignalsTab === 'special' ? 'active-tab' : ''}" data-tab="special" style="white-space:nowrap;" onclick="switchDashSignalsTab('special')">MISSION/SPEC (0)</div>
                    </div>
                    <div id="miniHgeList" class="mini-list" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:5px;">
                        <div style="color:#7789a0; text-align:center; padding:18px 8px; font-style:italic; font-size:11px;">Scan Nav Beacon or use Full Spectrum System Scanner to populate live space signals.</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA WINDOW 9B: DEDICATED MINING OPS (CC-23) -->
                <div class="hud-panel card layout-panel" id="panelMining" style="padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; flex-shrink:0; flex-wrap:wrap;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">MINING OPS</h3>
                        <div style="display:flex; gap:5px; align-items:center;">
                            <span id="miningLimpetBadge" class="ed-badge info">LIMPETS: 0</span>
                            <span id="miningStatusBadge" class="ed-badge info">STANDBY</span>
                            <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:9.5px;" onclick="resetDashMiningRun()" title="Reset Mining run stats to zero">↺ NEW RUN</button>
                        </div>
                    </div>
                    <div id="dashMiningBody" style="flex:1; min-height:0; overflow-y:auto; font-family:monospace; padding-right:4px;">
                        <div style="color:#7789a0; text-align:center; padding:18px 8px; font-style:italic; font-size:11px;">Fire a Prospector Limpet to track yields, Core motherlodes, Limpets &amp; ring hotspots.</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA WINDOW 9C: DEDICATED TRADE LEDGER (CC-23 / CC-45) -->
                <div class="hud-panel card layout-panel" id="panelHauling" style="padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">TRADE LEDGER</h3>
                        <div style="display:flex; gap:5px; align-items:center;">
                            <button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:10.5px;" onclick="resetDashHaulingRun()" title="Clear transaction history and reset Trade Ledger counters">✕ CLEAR HISTORY</button>
                        </div>
                    </div>
                    <div id="dashHaulingFixedTop" style="flex-shrink:0; font-family:monospace;"></div>
                    <div id="dashHaulingBody" style="flex:1; min-height:0; overflow-y:auto; font-family:monospace; padding-right:4px;">
                        <div style="color:#7789a0; text-align:center; padding:18px 8px; font-style:italic; font-size:var(--ed-fs-table);">Trade at a Commodities Market or deliver to a Station Build to track revenue &amp; profit.</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA WINDOW 9D: TRADE ROUTE PLANNER (CC-45B) -->
                <div class="hud-panel card layout-panel" id="panelTradeRoute" style="padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">TRADE ROUTE</h3>
                    </div>
                    <datalist id="tradeRouteStationsDatalist"></datalist>
                    <div id="tradeRouteControlsSlot" style="flex-shrink:0; font-family:monospace;"></div>
                    <div id="tradeRouteLiveBody" style="flex:1; min-height:0; overflow-y:auto; font-family:monospace; padding-right:4px;">
                        <div style="color:#7789a0; text-align:center; padding:16px 8px; font-style:italic; font-size:11px;">Enter FROM &amp; TO systems to activate Trade Route advisor.</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA MINI-WINDOW 10: LAW & DISORDER -->
                <div class="hud-panel card layout-panel" id="panelLaw" style="padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">JURISDICTION STATUS</h3>
                        <div style="display:flex; gap:5px; align-items:center;">
                            <span id="lawPanelLegalBadge" class="ed-badge ok" title="Current jurisdiction legal state">CLEAN</span>
                            <span id="mercCoinsBadge" class="ed-badge info" title="Law & Disorder Mercenary Coins">MC: 0</span>
                        </div>
                    </div>
                    <div style="flex:1; min-height:0; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:8px;">
                        <div id="lawShipIndicators" style="background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); padding:6px;">
                            <div style="color:#7789a0; font-family:monospace; font-size:11px; font-style:italic;">Awaiting jurisdiction telemetry...</div>
                        </div>
                        <div id="lawActiveBountiesBox" style="display:none;"></div>
                        <div id="liveLawBox" style="background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); padding:8px 10px; font-family:monospace; font-size:var(--ed-fs-table);">
                            <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                                <span style="color:#b7c4d4;">SESSION BONDS:</span>
                                <span id="lawSessionBonds" style="color:var(--ed-orange); font-weight:bold;">0 CR</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                                <span style="color:#b7c4d4;">SESSION BOUNTIES:</span>
                                <span id="lawSessionBounties" style="color:var(--ed-green); font-weight:bold;">0 CR</span>
                            </div>
                            <div id="lawLastCrime" style="border-top:1px dashed #2a3c5a; padding-top:5px; margin-top:4px; color:#8fa3bc; font-size:11px;">
                                Clean jurisdiction record this session.
                            </div>
                        </div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>


                <!-- EXTRA MINI-WINDOW 12: DEDICATED EXOBIOLOGY (BIO-RADAR + SMART ACCORDIONS) -->
                <div class="hud-panel card layout-panel" id="panelExobio" style="padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">EXOBIOLOGY</h3>
                        <div style="display:flex; gap:5px; align-items:center;">
                            <span id="exoPanelStatusBadge" class="ed-badge info">SYSTEM BIO</span>
                            <button class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px;" onclick="window.explorerMainMode='live'; window.explorerRightTab='exobio'; showView('explorer', document.getElementById('navExplorer'))">OPEN ↗</button>
                        </div>
                    </div>
                    <div id="exoPanelBody" style="flex:1; min-height:0; overflow-y:auto; font-family:monospace; padding-right:4px;">
                        <div style="color:#7789a0; text-align:center; padding:16px 0; font-style:italic; font-size:12px;">Awaiting exobiology telemetry...</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA MINI-WINDOW 13: SURFACE OPS (VERTICAL VSI + BIO-RADAR + SRV/SUIT) -->
                <div class="hud-panel card layout-panel" id="panelVariometer" style="padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; flex-shrink:0;">
                        <h3 id="varioPanelTitle" class="hud-title layout-drag-handle" style="margin:0;">SURFACE OPS</h3>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            <button id="varioViewToggleBtn" type="button" class="btn btn-outline btn-small" style="display:none; padding:1px 6px; font-size:9.5px; border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="toggleSurfaceOpsRadarOverride()" title="Switch between Bio-Radar and Flight VSI / Telemetry">VSI</button>
                            <span id="varioStatusBadge" class="ed-badge info">ORBIT / STANDBY</span>
                        </div>
                    </div>
                    <div id="varioDynamicBody" style="flex:1; min-height:0; overflow-y:auto; font-family:monospace; padding-right:2px;">
                        <div style="color:#7789a0; text-align:center; padding:14px 6px; font-style:italic; font-size:11.5px;">Standby — activates automatically on planetary approach or surface ops.</div>
                    </div>
                    <div style="margin-top:6px; padding-top:6px; border-top:1px dashed rgba(255,255,255,0.09); display:flex; align-items:center; gap:4px; flex-shrink:0; font-family:monospace;">
                        <span style="font-size:9.5px; color:#8fa3bc; white-space:nowrap;">TGT:</span>
                        <input id="varioTargetLatInput" type="text" value="${window.varioTargetCoords ? window.varioTargetCoords.lat : ''}" placeholder="Lat" style="width:62px; padding:2px 5px; font-size:10.5px; font-family:monospace;" onkeydown="if(event.key==='Enter') setVariometerTargetCoords();">
                        <input id="varioTargetLonInput" type="text" value="${window.varioTargetCoords ? window.varioTargetCoords.lon : ''}" placeholder="Lon" style="width:62px; padding:2px 5px; font-size:10.5px; font-family:monospace;" onkeydown="if(event.key==='Enter') setVariometerTargetCoords();">
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:9.5px;" onclick="setVariometerTargetCoords()" title="Set target surface coordinates">SET</button>
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 5px; font-size:9.5px;" onclick="clearVariometerTargetCoords()" title="Clear target coordinates">✕</button>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA WINDOW 14: MISSIONS & MASSACRE STACK TRACKER (CC-11) -->
                <div class="hud-panel card layout-panel" id="panelMissions" style="padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">MISSIONS</h3>
                        <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
                            <span id="missionsCountBadge" class="ed-badge info">0 ACTIVE</span>
                            <span id="missionsRewardBadge" class="ed-badge ok" style="display:none;">0 CR</span>
                        </div>
                    </div>
                    <div style="display:flex; gap:4px; margin-bottom:7px; flex-wrap:wrap; flex-shrink:0;">
                        <div id="misTabAll" class="mini-exp-tab dash-mis-tab ${(window.dashMissionsTab || 'all') === 'all' ? 'active-tab' : ''}" data-tab="all" onclick="switchDashMissionsTab('all')">ALL (0)</div>
                        <div id="misTabMassacre" class="mini-exp-tab dash-mis-tab ${window.dashMissionsTab === 'massacre' ? 'active-tab' : ''}" data-tab="massacre" onclick="switchDashMissionsTab('massacre')">MASSACRE (0)</div>
                        <div id="misTabDelivery" class="mini-exp-tab dash-mis-tab ${window.dashMissionsTab === 'delivery' ? 'active-tab' : ''}" data-tab="delivery" onclick="switchDashMissionsTab('delivery')">HAUL/DATA (0)</div>
                        <div id="misTabPax" class="mini-exp-tab dash-mis-tab ${window.dashMissionsTab === 'pax' ? 'active-tab' : ''}" data-tab="pax" onclick="switchDashMissionsTab('pax')">PAX (0)</div>
                        <div id="misTabOther" class="mini-exp-tab dash-mis-tab ${window.dashMissionsTab === 'other' ? 'active-tab' : ''}" data-tab="other" onclick="switchDashMissionsTab('other')">OTHER (0)</div>
                    </div>
                    <div id="dashMissionsBody" style="flex:1; min-height:0; overflow-y:auto; font-family:monospace; padding-right:4px;">
                        <div style="color:#7789a0; text-align:center; padding:18px 8px; font-style:italic; font-size:11px;">Awaiting mission telemetry...</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- EXTRA WINDOW 15: PASSENGER MANIFEST (CC-22) -->
                <div class="hud-panel card layout-panel" id="panelPassengers" style="padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; flex-shrink:0;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">PASSENGER MANIFEST</h3>
                        <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
                            <span id="paxSeatsBadge" class="ed-badge info">0 PAX</span>
                            <span id="paxAlertBadge" class="ed-badge info">STANDBY</span>
                        </div>
                    </div>
                    <div id="dashPassengersBody" style="flex:1; min-height:0; overflow-y:auto; font-family:monospace; padding-right:4px;">
                        <div style="color:#7789a0; text-align:center; padding:18px 8px; font-style:italic; font-size:11px;">Awaiting passenger manifest...</div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

            </div>
        `;

        if (typeof updateHeader === 'function') updateHeader();
        if (isConnected) {
            // Render Bar 3 (Flight Modes) BEFORE initPageLayout so viewport height is exact on startup!
            renderDashboardSubNavBar();
            // BUG-033: Hide disabled widgets BEFORE initPageLayout runs Smart Bento!
            window.syncRootWidgetHiddenClasses('liveDashboardGrid');
            if (typeof initPageLayout === 'function') initPageLayout('liveDashboardGrid');
            applyDashboardWidgetVisibility({ persistLayout: false, skipFlightModeSync: true });
            syncDashboardShipModeSelector();
            if (typeof window.syncAllSignalModeButtons === 'function') window.syncAllSignalModeButtons();
            if (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) {
                window.updateDashboardMiniWidgets(latestTelemetryPayload);
            }
            if (typeof updateHudLegalStatus === 'function') updateHudLegalStatus(latestTelemetryPayload);
            if (typeof renderLiveComms === 'function') renderLiveComms();
            if (typeof pollCockpitData === 'function') setTimeout(pollCockpitData, 80);
        } else {
            updateContextualWindowsButton();
        }

    } else if (view === 'explorer') {
        if (typeof renderExplorerView === 'function') renderExplorerView(content);
        applyActivePageWidgetVisibility();
    } else if (view === 'fleet') {
        window.fleetSelectedShipId = null;
        renderFleetList(content, false);
        applyActivePageWidgetVisibility();
    } else if (view === 'route') {
        if (typeof renderRoutePlotterView === 'function') renderRoutePlotterView(content);
        applyActivePageWidgetVisibility();
    } else if (view === 'cmdr') {
        renderCmdrProfile(content);
        applyActivePageWidgetVisibility();
    } else if (view === 'utility') {
        renderUtilityLinks(content);
        applyActivePageWidgetVisibility();
    } else if (view === 'guide') {
        if (typeof renderCommandGuideView === 'function') renderCommandGuideView(content);
        updateContextualWindowsButton();
    }

    if (typeof updateHeader === 'function') updateHeader();
}

// --- INVENTORY & COMMS 2.0 TABS ---
function setInventoryFilter(val) {
    window.invSearchQuery = val || '';
    if (typeof renderLiveInventory === 'function') renderLiveInventory();
}

function setInventorySort(val) {
    window.invSortMode = val || 'qty_desc';
    if (typeof renderLiveInventory === 'function') renderLiveInventory();
}

function switchInventoryTab(tabName) {
    window.activeInventoryTab = tabName;
    document.querySelectorAll('.inv-tab').forEach(tab => {
        tab.classList.toggle('active-tab', tab.dataset.tab === tabName);
    });
    if (typeof renderLiveInventory === 'function') {
        renderLiveInventory();
    } else if (typeof pollCockpitData === 'function') {
        pollCockpitData();
    }
}

function switchCommsTab(tabName) {
    const valid = ['all', 'logs', 'covas'];
    window.activeCommsTab = valid.includes(tabName) ? tabName : 'all';

    document.querySelectorAll('.comms-tab').forEach(tab => {
        tab.classList.toggle('active-tab', tab.dataset.tab === window.activeCommsTab);
    });

    if (typeof renderLiveComms === 'function') {
        renderLiveComms();
    }
}

function updateHeader() {
    let infoEl = document.getElementById('dashboardCmdrInfo');
    if (infoEl && typeof profile !== 'undefined' && profile) {
        let cmdrName = profile.cmdrName ? profile.cmdrName.toUpperCase() : "UNKNOWN";
        let credStr = String(profile.credits || "0").replace(/,/g, '');
        let balance = parseInt(credStr || 0, 10).toLocaleString();
        let merits = Number(profile.ppMerits || 0).toLocaleString();

        infoEl.innerHTML = `CMDR ${dashEsc(cmdrName)} <span class="cmdr-sep">|</span> <span style="color:#fff;">${balance} CR</span> <span class="cmdr-sep">|</span> MERITS: <span style="color:#fff;">${merits}</span>`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (typeof updateHeader === 'function') updateHeader();
    updateContextualWindowsButton();
});

// =========================================================================
// CMDR PROFILE VIEW (FULLSCREEN LOCKED — CONTROLS IN GLOBAL BAR 2)
// =========================================================================
function setCmdrStatsTab(tab) {
    window.cmdrStatsTab = tab || 'exploration';
    document.querySelectorAll('.cmdr-stat-tab').forEach(btn => {
        btn.classList.toggle('btn-outline', btn.dataset.tab !== window.cmdrStatsTab);
    });
    updateCmdrProfileLiveUI(typeof latestTelemetryPayload !== 'undefined' ? latestTelemetryPayload : null);
}

function setCmdrEngFilter(filter) {
    window.cmdrEngFilter = filter || 'unlocked';
    document.querySelectorAll('.cmdr-eng-filter').forEach(btn => {
        btn.classList.toggle('btn-outline', btn.dataset.filter !== window.cmdrEngFilter);
    });
    updateCmdrProfileLiveUI(typeof latestTelemetryPayload !== 'undefined' ? latestTelemetryPayload : null);
}

function renderCmdrProfile(content) {
    const stTab = window.cmdrStatsTab || 'exploration';
    const engF = window.cmdrEngFilter || 'unlocked';

    setSubNavPageActions(`
        <div class="subnav-actions-group">
            <span class="subnav-meta-text">PILOTS' FEDERATION DOSSIER &amp; CAREER TELEMETRY</span>
        </div>
        <div class="subnav-actions-group">
            <input type="file" id="importFile" style="display:none" accept=".json" onchange="importDatabaseJSON(event)">
            <button class="btn btn-outline btn-small" onclick="document.getElementById('importFile').click()">IMPORT JSON</button>
            <button class="btn btn-outline btn-small" onclick="exportDatabaseJSON()">EXPORT JSON</button>
        </div>
    `);

    content.innerHTML = `
        <div id="cmdrLayoutGrid" class="editable-layout-root" data-layout-key="ed_layout_cmdr_v2" style="flex:1; min-height:0; display:grid; grid-template-columns: 1.15fr 1.15fr 1fr; grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); gap:14px; align-items:stretch;">

            <div id="cmdrPanelIdentity" class="hud-panel card layout-panel" style="margin:0; padding:14px;">
                <h3 class="hud-title layout-drag-handle" style="margin-top:0; border-bottom:1px solid var(--ed-border); padding-bottom:6px;">IDENTITY &amp; STANDING</h3>
                <div id="cmdrIdentityBody" style="flex:1; min-height:0; overflow-y:auto; font-family:monospace; font-size:var(--ed-fs-table); padding-right:4px;">
                    Loading Commander telemetry...
                </div>
                <div class="panel-resize-handle"></div>
            </div>

            <div id="cmdrPanelRanks" class="hud-panel card layout-panel" style="margin:0; padding:14px;">
                <h3 class="hud-title layout-drag-handle" style="margin-top:0; border-bottom:1px solid var(--ed-border); padding-bottom:6px;">RANKS &amp; PROGRESSION</h3>
                <div id="cmdrRanksBody" style="flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding-right:4px;">
                    Loading Ranks...
                </div>
                <div class="panel-resize-handle"></div>
            </div>

            <div id="cmdrPanelEngineers" class="hud-panel card layout-panel" style="margin:0; padding:14px; grid-row: 1 / 3; grid-column: 3;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px solid var(--ed-border); padding-bottom:6px; gap:6px; flex-wrap:wrap; flex-shrink:0;">
                    <h3 class="hud-title layout-drag-handle" style="margin:0;">ENGINEERS <span id="cmdrEngCount" style="color:#fff; font-weight:normal; font-size:12px;"></span></h3>
                </div>
                <div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:8px; flex-shrink:0;">
                    <button class="btn ${engF === 'unlocked' ? '' : 'btn-outline'} btn-small cmdr-eng-filter" data-filter="unlocked" onclick="setCmdrEngFilter('unlocked')">UNLOCKED</button>
                    <button class="btn ${engF === 'invited' ? '' : 'btn-outline'} btn-small cmdr-eng-filter" data-filter="invited" onclick="setCmdrEngFilter('invited')">INVITED</button>
                    <button class="btn ${engF === 'known' ? '' : 'btn-outline'} btn-small cmdr-eng-filter" data-filter="known" onclick="setCmdrEngFilter('known')">KNOWN</button>
                    <button class="btn ${engF === 'all' ? '' : 'btn-outline'} btn-small cmdr-eng-filter" data-filter="all" onclick="setCmdrEngFilter('all')">ALL</button>
                </div>
                <div id="cmdrEngineersBody" style="flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:5px; padding-right:4px;">
                    Loading Engineer progress...
                </div>
                <div class="panel-resize-handle"></div>
            </div>

            <div id="cmdrPanelStats" class="hud-panel card layout-panel" style="margin:0; padding:14px; grid-column: 1 / 3;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px; border-bottom:1px solid var(--ed-border); padding-bottom:6px; flex-shrink:0;">
                    <h3 class="hud-title layout-drag-handle" style="margin:0;">CAREER STATISTICS</h3>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button class="btn ${stTab === 'exploration' ? '' : 'btn-outline'} btn-small cmdr-stat-tab" data-tab="exploration" onclick="setCmdrStatsTab('exploration')">EXPLORATION &amp; EXOBIO</button>
                        <button class="btn ${stTab === 'combat' ? '' : 'btn-outline'} btn-small cmdr-stat-tab" data-tab="combat" onclick="setCmdrStatsTab('combat')">COMBAT &amp; CRIME</button>
                        <button class="btn ${stTab === 'trade' ? '' : 'btn-outline'} btn-small cmdr-stat-tab" data-tab="trade" onclick="setCmdrStatsTab('trade')">TRADE &amp; MINING</button>
                        <button class="btn ${stTab === 'bank' ? '' : 'btn-outline'} btn-small cmdr-stat-tab" data-tab="bank" onclick="setCmdrStatsTab('bank')">BANK &amp; CRAFTING</button>
                    </div>
                </div>
                <div id="cmdrStatsBody" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px;">
                    Loading Statistics...
                </div>
                <div class="panel-resize-handle"></div>
            </div>

        </div>
    `;

    if (typeof initPageLayout === 'function') initPageLayout('cmdrLayoutGrid');
    updateCmdrProfileLiveUI(typeof latestTelemetryPayload !== 'undefined' ? latestTelemetryPayload : null);
}

function updateCmdrProfileLiveUI(payload) {
    if (!document.getElementById('cmdrLayoutGrid')) return;

    const j = (payload && payload.journal) || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {});
    const status = (payload && payload.status) || {};
    let p = {};
    if (typeof profile !== 'undefined' && profile) p = profile;
    else { try { p = JSON.parse(localStorage.getItem('ed_profile')) || {}; } catch (e) {} }

    const stats = j.statistics || {};
    const bank = stats.Bank_Account || {};
    const expl = stats.Exploration || {};
    const exo = stats.Exobiology || {};
    const cbt = stats.Combat || {};
    const crime = stats.Crime || {};
    const trd = stats.Trading || {};
    const mine = stats.Mining || {};
    const craft = stats.Crafting || {};
    const matTr = stats.Material_Trader_Stats || {};

    const cmdrName = (j.cmdrName || p.cmdrName || 'UNKNOWN').toUpperCase();
    const balance = status.Balance !== undefined ? Number(status.Balance) : Number(j.credits ?? p.credits ?? 0);
    const wealth = Number(bank.Current_Wealth || 0);
    const mercCoins = Number(bank.MercCoins_Current ?? (j.law && j.law.mercCoins) ?? 0);
    const mercTotal = Number(bank.MercCoins_Total_Earned ?? (j.law && j.law.mercCoinsTotal) ?? 0);

    const idBox = document.getElementById('cmdrIdentityBody');
    if (idBox) {
        const rep = j.reputation || {};
        // BUG-038: Support full -100..+100 range & official 90/35/4/-35/-90 Elite standing thresholds
        const repRow = (name, val, color) => {
            const raw = Math.max(-100, Math.min(100, Number(val || 0)));
            const barPct = Math.max(0, Math.min(100, raw));
            const standing = raw >= 90 ? 'Allied'
                : (raw >= 35 ? 'Friendly'
                : (raw >= 4 ? 'Cordial'
                : (raw <= -90 ? 'Hostile'
                : (raw <= -35 ? 'Unfriendly' : 'Neutral'))));
            const valCol = raw <= -35 ? 'var(--ed-red)' : color;
            const barCol = raw < 0 ? 'var(--ed-red)' : color;
            const barWidth = raw < 0 ? Math.min(100, Math.abs(raw)) : barPct;
            const spIco = (typeof window.edSuperpowerIcon === 'function') ? window.edSuperpowerIcon(name, 15, color) : '';
            return `
                <div style="margin-bottom:6px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:var(--ed-fs-table); margin-bottom:2px;">
                        <span style="display:inline-flex; align-items:center; gap:6px; color:#eee; font-weight:bold;">${spIco}<span>${name}</span></span>
                        <span style="color:${valCol}; font-weight:bold;">${raw.toFixed(1)}% (${standing})</span>
                    </div>
                    <div class="ed-bar-track"><div class="ed-bar-fill" style="width:${barWidth}%; background:${barCol};"></div></div>
                </div>
            `;
        };

        const idHtml = `
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                <div class="mini-kpi-box">
                    <div class="mini-kpi-label">COMMANDER</div>
                    <div class="mini-kpi-val" style="color:var(--ed-orange); font-size:15px;">${dashEsc(cmdrName)}</div>
                    <div style="font-size:11px; color:#9bb0c9; margin-top:2px;">Mode: ${dashEsc(j.gameMode || '---')} · Ships: ${bank.Owned_Ship_Count || '—'}</div>
                </div>
                <div class="mini-kpi-box">
                    <div class="mini-kpi-label">CREDITS / TOTAL WEALTH</div>
                    <div class="mini-kpi-val" style="color:var(--ed-highlight);">${balance.toLocaleString()} CR</div>
                    <div style="font-size:11px; color:#9bb0c9; margin-top:2px;">Assets: ${wealth > 0 ? wealth.toLocaleString() + ' CR' : '---'}</div>
                </div>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px;">
                ${(() => {
                    const pledgedPower = j.ppPower || p.ppPower || 'Unpledged';
                    const ppMeta = (typeof window.edPowerplayMeta === 'function') ? window.edPowerplayMeta(pledgedPower) : null;
                    const ppSvg = (typeof window.edPowerplayIcon === 'function') ? window.edPowerplayIcon(pledgedPower, 22) : '';
                    const ppCol = ppMeta ? ppMeta.color : '#fff';
                    return `<div class="mini-kpi-box" style="${ppMeta ? `border-left:2px solid ${ppCol};` : ''}">
                        <div class="mini-kpi-label">POWERPLAY 2.0</div>
                        <div style="display:flex; align-items:center; gap:7px; margin-top:2px;">
                            ${ppSvg}
                            <div style="min-width:0;">
                                <div class="mini-kpi-val" style="font-size:13px; color:${ppCol}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc(pledgedPower)}</div>
                                <div style="font-size:11px; color:var(--ed-orange); margin-top:1px;">Rank ${j.ppRank ?? p.ppRank ?? 0} · ${Number(j.ppMerits ?? p.ppMerits ?? 0).toLocaleString()} Merits</div>
                            </div>
                        </div>
                    </div>`;
                })()}
                <div class="mini-kpi-box">
                    <div class="mini-kpi-label">MERCENARY COINS / TIME</div>
                    <div class="mini-kpi-val" style="color:var(--ed-green);">${mercCoins.toLocaleString()} MC <span style="font-size:11px; color:#8fa3bc;">(${mercTotal.toLocaleString()} total)</span></div>
                    <div style="font-size:11px; color:#9bb0c9; margin-top:2px;">Played: ${fmtPlayTime(expl.Time_Played)}</div>
                </div>
            </div>

            <div style="font-size:11px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1.2px; margin-bottom:6px;">SUPERPOWER REPUTATION</div>
            ${repRow('Empire', rep.Empire, '#38bdf8')}
            ${repRow('Federation', rep.Federation, '#ef4444')}
            ${repRow('Alliance', rep.Alliance, '#22c55e')}
        `;
        dashSetHtmlPreserveScroll(idBox, idHtml);
    }

    const ranksBox = document.getElementById('cmdrRanksBody');
    if (ranksBox) {
        const r = j.ranks || {};
        const pr = j.progress || {};
        const pfRanks = [
            ['Combat', 'COMBAT', 'var(--ed-red)'],
            ['Trade', 'TRADE', 'var(--ed-orange)'],
            ['Explore', 'EXPLORATION', 'var(--ed-highlight)'],
            ['Exobiologist', 'EXOBIOLOGIST', 'var(--ed-green)'],
            ['Soldier', 'MERCENARY', '#f59e0b'],
            ['CQC', 'CQC', '#a78bfa']
        ];
        const navyRanks = [
            ['Empire', 'IMPERIAL NAVY', '#38bdf8'],
            ['Federation', 'FEDERAL NAVY', '#ef4444']
        ];

        const renderRankRows = (defs) => defs.map(([key, label, col]) => {
            const arr = ED_RANK_TITLES[key] || [];
            const maxLvl = Math.max(0, arr.length - 1);
            const lvl = Number(r[key] ?? 0);
            const isMax = maxLvl > 0 && lvl >= maxLvl;
            const pct = isMax ? 100 : Math.max(0, Math.min(100, Number(pr[key] ?? 0)));
            const title = getRankTitle(key, lvl);
            const pctTag = isMax ? 'MAX' : `${pct}%`;
            return `
                <div>
                    <div style="display:flex; justify-content:space-between; font-family:monospace; font-size:var(--ed-fs-table); margin-bottom:3px;">
                        <span style="display:inline-flex; align-items:center; gap:5px; color:#9bb0c9;">${(key === 'Empire' || key === 'Federation') && typeof window.edSuperpowerIcon === 'function' ? window.edSuperpowerIcon(key, 13, col) : ''}<span>${label}</span></span>
                        <span><b style="color:#fff;">${title}</b> <span style="color:${col};">(${pctTag})</span></span>
                    </div>
                    <div class="ed-bar-track"><div class="ed-bar-fill" style="width:${pct}%; background:${col};"></div></div>
                </div>
            `;
        }).join('');

        const ranksHtml = `
            <div style="font-size:10.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1.2px; margin-bottom:2px;">PILOTS' FEDERATION</div>
            ${renderRankRows(pfRanks)}
            <div style="font-size:10.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1.2px; margin-top:8px; padding-top:8px; border-top:1px dashed var(--ed-border); margin-bottom:2px;">SUPERPOWER NAVY</div>
            ${renderRankRows(navyRanks)}
        `;
        dashSetHtmlPreserveScroll(ranksBox, ranksHtml);
    }

    const engBox = document.getElementById('cmdrEngineersBody');
    const engCntEl = document.getElementById('cmdrEngCount');
    if (engBox) {
        const list = Array.isArray(j.engineers) ? j.engineers : [];
        const unlockedCount = list.filter(e => e.progress === 'Unlocked').length;
        if (engCntEl) engCntEl.innerText = `(${unlockedCount}/${list.length} Unlocked)`;

        const filter = window.cmdrEngFilter || 'unlocked';
        const filtered = list.filter(e => {
            if (filter === 'all') return true;
            return String(e.progress || '').toLowerCase() === filter;
        }).sort((a, b) => (b.rank || 0) - (a.rank || 0) || a.name.localeCompare(b.name));

        let engHtml;
        if (filtered.length === 0) {
            engHtml = `<div style="color:#7789a0; text-align:center; padding:18px; font-style:italic; font-size:13px;">No engineers match filter "${dashEsc(filter.toUpperCase())}".</div>`;
        } else {
            engHtml = filtered.map(e => {
                const isUnl = e.progress === 'Unlocked';
                const isInv = e.progress === 'Invited';
                const badgeCls = isUnl ? 'ok' : (isInv ? 'warn' : 'info');
                const gradeLabel = isUnl ? `G${e.rank || 1}${e.rank < 5 && e.rankProgress ? ` (${e.rankProgress}%)` : ''}` : e.progress;
                return `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 8px; background:rgba(0,0,0,0.45); border:1px solid ${isUnl ? 'var(--ed-border)' : '#1d2738'}; font-family:monospace; font-size:var(--ed-fs-table);">
                        <span style="color:${isUnl ? '#fff' : '#9bb0c9'}; font-weight:${isUnl ? 'bold' : 'normal'};">${dashEsc(e.name)}</span>
                        <span class="ed-badge ${badgeCls}" style="font-size:10px; padding:1px 6px;">${dashEsc(gradeLabel)}</span>
                    </div>
                `;
            }).join('');
        }
        dashSetHtmlPreserveScroll(engBox, engHtml);
    }

    const statsBox = document.getElementById('cmdrStatsBody');
    if (statsBox) {
        const tab = window.cmdrStatsTab || 'exploration';
        const kv = (label, val, col = '#fff') => `
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">${label}</div>
                <div class="mini-kpi-val" style="color:${col}; font-size:14px;">${val}</div>
            </div>
        `;

        let cards = [];
        if (tab === 'exploration') {
            cards = [
                kv('SYSTEMS VISITED', Number(expl.Systems_Visited || 0).toLocaleString(), 'var(--ed-highlight)'),
                kv('HYPERSPACE JUMPS', Number(expl.Total_Hyperspace_Jumps || 0).toLocaleString()),
                kv('DISTANCE TRAVELLED', `${Number(expl.Total_Hyperspace_Distance || 0).toLocaleString()} LY`, 'var(--ed-orange)'),
                kv('FURTHEST FROM START', `${Math.round(Number(expl.Greatest_Distance_From_Start || 0)).toLocaleString()} LY`),
                kv('EXPLORATION PROFITS', `${Number(expl.Exploration_Profits || 0).toLocaleString()} CR`, 'var(--ed-orange)'),
                kv('EFFICIENT DSS SCANS', Number(expl.Efficient_Scans || 0).toLocaleString(), 'var(--ed-green)'),
                kv('EXOBIOLOGY PROFITS', `${Number(exo.Organic_Data_Profits || 0).toLocaleString()} CR`, 'var(--ed-green)'),
                kv('FIRST LOGGED BONUS', `${Number(exo.First_Logged_Profits || 0).toLocaleString()} CR`, 'var(--ed-green)'),
                kv('EXOBIO SAMPLES / FIRSTS', `${Number(exo.Organic_Data || 0)} (${Number(exo.First_Logged || 0)} Firsts)`),
                kv('GENUS / SPECIES / VARIANTS', `${exo.Organic_Genus_Encountered || 0} / ${exo.Organic_Species_Encountered || 0} / ${exo.Organic_Variant_Encountered || 0}`),
                kv('FIRST FOOTFALLS', `${Number(expl.First_Footfalls || 0)} / ${Number(expl.Planet_Footfalls || 0)} Planets`, 'var(--ed-warning)'),
                kv('HIGHEST CARTO PAYOUT', `${Number(expl.Highest_Payout || 0).toLocaleString()} CR`)
            ];
        } else if (tab === 'combat') {
            cards = [
                kv('BOUNTIES CLAIMED', Number(cbt.Bounties_Claimed || 0).toLocaleString(), 'var(--ed-green)'),
                kv('BOUNTY PROFITS', `${Number(cbt.Bounty_Hunting_Profit || 0).toLocaleString()} CR`, 'var(--ed-green)'),
                kv('COMBAT BONDS', Number(cbt.Combat_Bonds || 0).toLocaleString(), 'var(--ed-orange)'),
                kv('COMBAT BOND PROFITS', `${Number(cbt.Combat_Bond_Profits || 0).toLocaleString()} CR`, 'var(--ed-orange)'),
                kv('HIGHEST SINGLE REWARD', `${Number(cbt.Highest_Single_Reward || 0).toLocaleString()} CR`),
                kv('CONFLICT ZONES WON', `${cbt.ConflictZone_Total_Wins || 0} / ${cbt.ConflictZone_Total || 0}`),
                kv('LOCAL BOUNTIES RECEIVED', `${Number(crime.Bounties_Received || 0)} (${dashFmtCR(crime.Total_Bounties)} CR)`, 'var(--ed-red)'),
                kv('PP2 BOUNTIES RECEIVED', `${Number(crime.PP2_Bounties_Received || 0)} (${dashFmtCR(crime.PP2_Total_Bounties)} CR)`, 'var(--ed-warning)'),
                kv("PILOTS' FED BOUNTIES", `${Number(crime.pfb_received || 0)} (${dashFmtCR(crime.pfb_total)} CR)`, 'var(--ed-red)'),
                kv('FINES RECEIVED', `${Number(crime.Fines || 0)} (${Number(crime.Total_Fines || 0).toLocaleString()} CR)`),
                kv('INSURANCE CLAIMS', `${Number(bank.Insurance_Claims || 0)} (${dashFmtCR(bank.Spent_On_Insurance)} CR)`),
                kv('ASSASSINATIONS', `${Number(cbt.Assassinations || 0)} (${dashFmtCR(cbt.Assassination_Profits)} CR)`)
            ];
        } else if (tab === 'trade') {
            cards = [
                kv('MARKET PROFITS', `${Number(trd.Market_Profits || 0).toLocaleString()} CR`, 'var(--ed-green)'),
                kv('RESOURCES TRADED', `${Number(trd.Resources_Traded || 0).toLocaleString()} T`, 'var(--ed-highlight)'),
                kv('MARKETS TRADED WITH', Number(trd.Markets_Traded_With || 0).toLocaleString()),
                kv('HIGHEST TRANSACTION', `${Number(trd.Highest_Single_Transaction || 0).toLocaleString()} CR`, 'var(--ed-orange)'),
                kv('MINING PROFITS', `${Number(mine.Mining_Profits || 0).toLocaleString()} CR`, 'var(--ed-orange)'),
                kv('QUANTITY MINED', `${Number(mine.Quantity_Mined || 0).toLocaleString()} T`),
                kv('MATERIALS COLLECTED', Number(mine.Materials_Collected || 0).toLocaleString(), 'var(--ed-highlight)'),
                kv('MAT TRADER TRADES', `${Number(matTr.Trades_Completed || 0)} (${Number(matTr.Materials_Traded || 0).toLocaleString()} Mats)`)
            ];
        } else {
            cards = [
                kv('CURRENT WEALTH', `${Number(bank.Current_Wealth || 0).toLocaleString()} CR`, 'var(--ed-highlight)'),
                kv('SPENT ON SHIPS', `${Number(bank.Spent_On_Ships || 0).toLocaleString()} CR`, 'var(--ed-orange)'),
                kv('SPENT ON OUTFITTING', `${Number(bank.Spent_On_Outfitting || 0).toLocaleString()} CR`, 'var(--ed-orange)'),
                kv('SPENT ON REPAIRS / FUEL', `${dashFmtCR(bank.Spent_On_Repairs)} / ${dashFmtCR(bank.Spent_On_Fuel)} CR`),
                kv('ENGINEERS USED', Number(craft.Count_Of_Used_Engineers || 0).toLocaleString(), 'var(--ed-green)'),
                kv('RECIPES GENERATED', `${Number(craft.Recipes_Generated || 0).toLocaleString()} (${craft.Recipes_Generated_Rank_5 || 0} G5)`, 'var(--ed-green)'),
                kv('SUITS / WEAPONS OWNED', `${bank.Suits_Owned || 0} Suits · ${bank.Weapons_Owned || 0} Weapons`),
                kv('COVAS 5.1 AUDIO', '● Active & Synchronized', 'var(--ed-green)')
            ];
        }

        const statsHtml = `<div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(215px, 1fr)); gap:8px;">${cards.join('')}</div>`;
        dashSetHtmlPreserveScroll(statsBox, statsHtml);
    }
}

function exportDatabaseJSON() {
    let fleetData = [];
    let p = typeof profile !== 'undefined' ? profile : {};
    try {
        fleetData = JSON.parse(localStorage.getItem('ed_fleet'));
        if (!Array.isArray(fleetData)) fleetData = [];
    } catch (e) {}
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ cmdr: p, fleet: fleetData, autoFleet: window.autoFleetData }, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute("href", dataStr);
    dl.setAttribute("download", "ED_Export.json");
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
}

function importDatabaseJSON(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (data.cmdr) {
                profile = data.cmdr;
                localStorage.setItem('ed_profile', JSON.stringify(profile));
                if (typeof updateHeader === 'function') updateHeader();
            }
            if (data.fleet && Array.isArray(data.fleet)) {
                localStorage.setItem('ed_fleet', JSON.stringify(data.fleet));
            }
            if (typeof edAlert === "function") edAlert("Database link established.", "IMPORT SUCCESSFUL");
            showView('fleet', document.getElementById('navFleet'));
        } catch (error) {
            if (typeof edAlert === "function") edAlert("Data corruption detected.", "CRITICAL IMPORT ERROR");
        }
    };
    reader.readAsText(file);
    event.target.value = "";
}

// =========================================================================
// AUTOMATIC FLEET VIEW — CC-24: FLEET OVERHAUL & IN-PAGE SHIP OUTFITTING VIEW
// =========================================================================
window.fleetSelectedShipId = window.fleetSelectedShipId ?? null;
window.fleetDetailShowModifiers = !!window.fleetDetailShowModifiers;
window.fleetDetailPrioFilter = window.fleetDetailPrioFilter ?? 0; // 0 = all, 1..5 = priority group, -1 = OFF
window.fleetDetailExpandedSlots = window.fleetDetailExpandedSlots || {};

async function fetchAutoFleet(forceResync = false) {
    const btn = document.getElementById('btnFleetResync');
    if (forceResync && btn) {
        btn.disabled = true;
        btn.innerText = '⟳ SCANNING...';
    }
    try {
        const res = await fetch(forceResync ? '/api/fleet/resync' : '/api/fleet', {
            method: forceResync ? 'POST' : 'GET'
        });
        if (!res.ok) return;
        const json = await res.json();
        if (json && json.ok) {
            window.autoFleetData = json;
            if (window.currentActiveView === 'fleet' && window.fleetSelectedShipId !== null && document.getElementById('fleetDetailRoot')) {
                renderFleetShipDetail(window.fleetSelectedShipId);
            } else if (document.getElementById('fleetCardsContainer')) {
                renderFleetCardsIntoDom();
            }
        }
    } catch (e) {
        console.error('[FLEET] Fetch error:', e);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = '⟳ SYNC FLEET';
        }
    }
}

function setFleetSearch(val) {
    window.fleetSearchQuery = val || '';
    renderFleetCardsIntoDom();
}

function setFleetSort(val) {
    window.fleetSortMode = val || 'active';
    renderFleetCardsIntoDom();
}

function setFleetFilterPad(pad) {
    window.fleetFilterPad = pad || 'all';
    document.querySelectorAll('.fleet-pad-btn').forEach(b => {
        b.classList.toggle('btn-outline', b.dataset.pad !== window.fleetFilterPad);
    });
    renderFleetCardsIntoDom();
}
window.setFleetFilterPad = setFleetFilterPad;

function setFleetFilterEng(eng) {
    window.fleetFilterEng = eng || 'all';
    renderFleetCardsIntoDom();
}
window.setFleetFilterEng = setFleetFilterEng;

function setFleetFilterRole(role) {
    window.fleetFilterRole = role || 'all';
    renderFleetCardsIntoDom();
}
window.setFleetFilterRole = setFleetFilterRole;

function setFleetGroupBy(mode) {
    window.fleetGroupBy = mode || 'none';
    renderFleetCardsIntoDom();
}
window.setFleetGroupBy = setFleetGroupBy;

function getFleetShipNotorietyPips(s) {
    if (!s) return 0;
    const live = Number(s.notoriety || 0);
    if (live > 0) return live <= 4 ? Math.round(live) : (live >= 9 ? 4 : (live >= 6 ? 3 : (live >= 3 ? 2 : 1)));
    const rawCr = Math.max(0, Number(s.notorietyCrimeValue || 0));
    if (rawCr <= 0) return 0;
    const offset = typeof window.getShipNotorietyResetOffset === 'function'
        ? window.getShipNotorietyResetOffset(s.shipId, rawCr)
        : 0;
    const effCr = Math.max(0, rawCr - offset);
    if (typeof window.calcEstimatedNotorietyPipsFromCr === 'function') {
        return window.calcEstimatedNotorietyPipsFromCr(effCr);
    }
    return effCr >= 900000 ? 4 : (effCr >= 600000 ? 3 : (effCr >= 400000 ? 2 : (effCr > 0 ? 1 : 0)));
}

function fleetBuildNotorietyFlameSvg(pips) {
    const n = Math.max(0, Math.min(4, Math.round(Number(pips || 0))));
    if (n <= 0) return '';
    return `<span style="display:inline-flex; align-items:center; gap:3px; padding:1px 6px; font-size:10px; font-weight:bold; font-family:monospace; color:#f0d8ff; background:rgba(155,77,255,0.22); border:1px solid rgba(192,132,252,0.75); border-radius:2px;" title="Ship Notoriety (${n}/4 pips) — Tied to this individual vessel">
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" style="flex-shrink:0;"><path d="M8.6 1.5C9.1 4.2 12.2 6.0 12.2 9.4C12.2 12.3 10.1 14.3 7.7 14.3C5.1 14.3 3.3 12.3 3.3 9.6C3.3 7.6 4.4 6.1 5.4 5.0C5.3 6.4 6.0 7.2 6.8 7.4C6.2 5.2 7.3 3.0 8.6 1.5Z" fill="#ffffff" stroke="#d4a6ff" stroke-width="1.2"/></svg>
        NOTOR ${n}/4
    </span>`;
}

function cleanupLegacyHoloBubble() {
    const bubble = document.getElementById('holoBubble');
    if (bubble) bubble.remove();
}

function renderFleetList(content, isDraftView) {
    if (!content) content = document.getElementById('contentArea');
    if (!content) return;
    cleanupLegacyHoloBubble();

    const autoOn = isShipAutoSwitchEnabled();
    const modes = getAllHudFlightModes();
    const roleFilterOpts = [
        `<option value="all" ${window.fleetFilterRole === 'all' ? 'selected' : ''}>Role: All</option>`,
        `<option value="unlinked" ${window.fleetFilterRole === 'unlinked' ? 'selected' : ''}>Role: Unlinked</option>`,
        ...modes.map(m => `<option value="${dashEsc(m.id)}" ${window.fleetFilterRole === m.id ? 'selected' : ''}>Role: ${dashEsc(m.label)}</option>`)
    ].join('');

    setSubNavPageActions(`
        <div class="subnav-actions-group">
            <span id="fleetSummaryLine" class="subnav-meta-text">Auto-synced from your Flight Logs (Shipyard Registry &amp; Loadout).</span>
        </div>
        <div class="subnav-actions-group">
            <button id="btnFleetAutoSwitch" type="button" class="btn btn-outline btn-small" style="${autoOn ? 'border-color:var(--ed-green); color:var(--ed-green);' : ''}" onclick="toggleShipAutoSwitch()" title="Automatically switch Dashboard HUD Flight Mode when changing ships in-game">${autoOn ? 'AUTO-SWITCH HUD: ON' : 'AUTO-SWITCH HUD: OFF'}</button>
            <button id="btnFleetResync" class="btn btn-outline btn-small" onclick="fetchAutoFleet(true)">⟳ SYNC FLEET</button>
        </div>
    `);

    const padBtn = (val, lbl) => `<button type="button" class="btn ${window.fleetFilterPad === val ? '' : 'btn-outline'} btn-small fleet-pad-btn" data-pad="${val}" style="padding:3px 7px; font-size:10.5px;" onclick="setFleetFilterPad('${val}')">${lbl}</button>`;

    content.innerHTML = `
        <div id="fleetLayoutGrid" class="editable-layout-root" data-layout-key="ed_layout_fleet" style="flex:1; min-height:0; display:flex; flex-direction:column;">
            <div id="fleetPanelHangar" class="hud-panel card layout-panel" style="margin:0; flex:1; min-height:0;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 10px; border-bottom: 1px solid var(--ed-border); padding-bottom: 8px; flex-wrap:wrap; gap:8px; flex-shrink:0;">
                    <h3 class="hud-title layout-drag-handle" style="margin:0;">MY FLEET <span id="fleetCountTitle" style="color:#fff;"></span></h3>
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                        <input type="text" value="${dashEsc(window.fleetSearchQuery)}" placeholder="Search ship / ident / system..." oninput="setFleetSearch(this.value)" style="width:180px; padding:4px 8px; font-size:var(--ed-fs-table);">
                        <div style="display:inline-flex; gap:2px; align-items:center;" title="Filter by Landing Pad Size">
                            ${padBtn('all', 'ALL')}
                            ${padBtn('S', 'S')}
                            ${padBtn('M', 'M')}
                            ${padBtn('L', 'L')}
                        </div>
                        <select onchange="setFleetFilterRole(this.value)" style="width:auto; padding:4px 7px; font-size:11px; font-family:monospace;">
                            ${roleFilterOpts}
                        </select>
                        <select onchange="setFleetFilterEng(this.value)" style="width:auto; padding:4px 7px; font-size:11px; font-family:monospace;">
                            <option value="all" ${window.fleetFilterEng === 'all' ? 'selected' : ''}>Eng: All</option>
                            <option value="G5" ${window.fleetFilterEng === 'G5' ? 'selected' : ''}>Eng: G5</option>
                            <option value="Partial" ${window.fleetFilterEng === 'Partial' ? 'selected' : ''}>Eng: Partial</option>
                            <option value="None" ${window.fleetFilterEng === 'None' ? 'selected' : ''}>Eng: Stock</option>
                        </select>
                        <select onchange="setFleetGroupBy(this.value)" style="width:auto; padding:4px 7px; font-size:11px; font-family:monospace;">
                            <option value="none" ${window.fleetGroupBy === 'none' ? 'selected' : ''}>View: Flat Grid</option>
                            <option value="location" ${window.fleetGroupBy === 'location' ? 'selected' : ''}>Group: Location</option>
                            <option value="role" ${window.fleetGroupBy === 'role' ? 'selected' : ''}>Group: HUD Role</option>
                        </select>
                        <select onchange="setFleetSort(this.value)" style="width:auto; padding:4px 7px; font-size:11px; font-family:monospace;">
                            <option value="active" ${window.fleetSortMode === 'active' ? 'selected' : ''}>Sort: Active First</option>
                            <option value="name" ${window.fleetSortMode === 'name' ? 'selected' : ''}>Sort: Name</option>
                            <option value="model" ${window.fleetSortMode === 'model' ? 'selected' : ''}>Sort: Model</option>
                            <option value="value" ${window.fleetSortMode === 'value' ? 'selected' : ''}>Sort: Value ↓</option>
                            <option value="jump" ${window.fleetSortMode === 'jump' ? 'selected' : ''}>Sort: Jump ↓</option>
                            <option value="cargo" ${window.fleetSortMode === 'cargo' ? 'selected' : ''}>Sort: Cargo ↓</option>
                            <option value="system" ${window.fleetSortMode === 'system' ? 'selected' : ''}>Sort: System</option>
                        </select>
                    </div>
                </div>

                <div id="fleetCardsContainer" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px;">
                    <div style="color:var(--ed-highlight); padding:20px; font-family:monospace;">Loading fleet from flight log cache...</div>
                </div>
                <div class="panel-resize-handle"></div>
            </div>
        </div>
    `;

    if (typeof initPageLayout === 'function') initPageLayout('fleetLayoutGrid');
    if (window.autoFleetData) renderFleetCardsIntoDom();
    fetchAutoFleet(false);
}

function buildFleetShipCardHtml(s) {
    let engLabel = '';
    if (s.engStatus === 'G5') engLabel = `<div class="ship-eng-badge g5">[ G5${s.g5Count ? ` · ${s.g5Count}` : ''} ]</div>`;
    else if (s.engStatus === 'Partial') engLabel = `<div class="ship-eng-badge partial">[ ENG${s.engCount ? ` · ${s.engCount}` : ''} ]</div>`;

    const locText = s.inTransit
        ? 'In Transit'
        : (s.starSystem ? `${s.starSystem}${s.stationName ? ` · ${s.stationName}` : ''}` : 'Location pending (open Shipyard)');

    const assignedModeId = getShipAssignedFlightMode(s.shipId);
    const assignedModeLbl = getFlightModeLabelById(assignedModeId);
    const padSize = s.padSize && s.padSize !== '?' ? s.padSize : '';
    const padCol = padSize === 'L' ? 'var(--ed-orange)' : (padSize === 'M' ? 'var(--ed-highlight)' : 'var(--ed-green)');

    const badges = [];
    if (padSize) badges.push(`<span style="font-size:10px; font-weight:bold; font-family:monospace; padding:1px 5px; border:1px solid ${padCol}; color:${padCol}; background:rgba(0,0,0,0.55); border-radius:2px;" title="Landing Pad Size: ${padSize === 'L' ? 'Large' : (padSize === 'M' ? 'Medium' : 'Small')}">PAD ${padSize}</span>`);
    if (s.isActive) badges.push(`<span class="ed-badge ok" style="font-size:10px; padding:1px 6px;">● ACTIVE</span>`);
    if (assignedModeLbl) badges.push(`<span class="ed-badge info" style="font-size:10px; padding:1px 6px;" title="Linked Dashboard HUD Flight Mode">HUD: ${dashEsc(assignedModeLbl)}</span>`);
    if (s.hot) badges.push(`<span class="ed-badge danger" style="font-size:10px; padding:1px 6px;">HOT</span>`);
    const sActiveBnt = Number(s.totalActiveBounty || 0);
    const sUncBnt = Number(s.totalUnconfirmedBounty || 0);
    if (sActiveBnt > 0 || sUncBnt > 0) {
        const bTip = (Array.isArray(s.activeBounties) ? s.activeBounties : [])
            .map(b => `${b.name}: ${b.confirmedBounty > 0 ? `${b.confirmedBounty.toLocaleString()} CR` : ''}${b.unconfirmedBounty > 0 ? `${b.confirmedBounty > 0 ? ' + ' : ''}${b.unconfirmedBounty.toLocaleString()} UCB` : ''}`)
            .join(' | ');
        const bTxt = sActiveBnt > 0 ? `BOUNTY ${dashFmtCR(sActiveBnt)}` : `UCB ${dashFmtCR(sUncBnt)}`;
        badges.push(`<span style="font-size:10px; font-weight:bold; font-family:monospace; padding:1px 6px; border:1px solid ${sActiveBnt > 0 ? 'var(--ed-red)' : 'var(--ed-warning)'}; color:${sActiveBnt > 0 ? '#ff6b6b' : '#ffd166'}; background:rgba(255,46,46,0.14);" title="${dashEsc(bTip || 'Active ship bounties')}">${dashEsc(bTxt)}</span>`);
    }
    const sNotPips = getFleetShipNotorietyPips(s);
    if (sNotPips > 0) badges.push(fleetBuildNotorietyFlameSvg(sNotPips));

    const capStr = s.passengerSeats > 0
        ? `${s.cargoCapacity || 0}T · ${s.passengerSeats} PAX`
        : (s.cargoCapacity ? `${s.cargoCapacity} T` : '—');
    const shieldStr = s.shieldSummary || '—';
    const armourStr = s.armourSummary || '—';

    const g5Pills = (Array.isArray(s.keyG5Modules) && s.keyG5Modules.length > 0)
        ? `<div style="display:flex; flex-wrap:wrap; gap:3px; margin-top:6px;">
               ${s.keyG5Modules.map(m => `<span style="font-size:9px; font-family:monospace; padding:1px 5px; background:rgba(0,255,102,0.08); border:1px solid rgba(0,255,102,0.28); color:#b8f7cf;">G5 ${dashEsc(m)}</span>`).join('')}
           </div>`
        : '';

    const hudFooterRow = `
        <div onclick="event.stopPropagation()" style="display:flex; align-items:center; gap:6px; margin-top:8px; padding-top:6px; border-top:1px dashed rgba(255,255,255,0.08); min-width:0;">
            <span style="font-size:9.5px; color:#8fa3bc; font-family:monospace; letter-spacing:0.6px; white-space:nowrap; flex-shrink:0;">HUD:</span>
            <select onchange="assignShipFlightMode(${Number(s.shipId)}, this.value)" style="flex:1; min-width:0; width:100%; padding:2.5px 6px; font-size:10.5px; font-family:monospace; background:rgba(6,11,20,0.88); border:1px solid ${assignedModeId ? 'var(--ed-highlight)' : 'var(--ed-border)'}; border-left:2px solid ${assignedModeId ? 'var(--ed-highlight)' : 'var(--ed-border)'}; color:${assignedModeId ? 'var(--ed-highlight)' : '#9bb0c9'};">
                ${buildShipFlightModeSelectOptionsHtml(assignedModeId)}
            </select>
            <button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:9.5px; flex-shrink:0; border-color:var(--ed-orange); color:var(--ed-orange);" onclick="openFleetShipDetail(${Number(s.shipId)})" title="Open full vessel outfitting &amp; specifications">OUTFITTING →</button>
        </div>
    `;

    return `
        <div class="ship-card-mini" style="margin-bottom:0; overflow:hidden; box-sizing:border-box; border-left-color:${s.isActive ? 'var(--ed-green)' : (s.hot || sNotPips > 0 ? 'var(--ed-red)' : 'var(--ed-border)')};" onclick="openFleetShipDetail(${Number(s.shipId)})">
            ${engLabel}
            <div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:5px; padding-right:64px;">
                ${badges.join('')}
            </div>
            <h3 style="margin:0 0 3px 0; color:var(--ed-orange); font-size:15.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc((s.model || 'UNKNOWN').toUpperCase())}</h3>
            <div style="font-size:13px; font-weight:bold; color:#fff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashEsc((s.name || 'UNNAMED').toUpperCase())} ${s.ident ? `<span style="color:var(--ed-highlight); font-size:11.5px;">[${dashEsc(s.ident.toUpperCase())}]</span>` : ''}</div>
            <div style="font-size:11.5px; color:#9bb0c9; font-family:monospace; margin-top:5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${dashEsc(locText)}">
                ${dashIcon('pin', '', 'color:var(--ed-highlight); margin-right:4px;')}${dashEsc(locText)}
            </div>
            <div style="display:grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap:4px 8px; font-size:10.8px; font-family:monospace; color:#b7c4d4; margin-top:7px; padding-top:6px; border-top:1px dashed rgba(255,255,255,0.08);">
                <span title="Max Jump Range" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashIcon('ship', '', 'color:var(--ed-highlight); margin-right:3px;')}<b style="color:#fff;">${s.maxJumpRange ? `${s.maxJumpRange} LY` : '—'}</b></span>
                <span title="Cargo / Passenger Capacity" style="text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dashIcon('cargo', '', 'color:#9bb0c9; margin-right:3px;')}${dashEsc(capStr)}</span>
                <span title="Shield Generator" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#9bb0c9;">SHD: <b style="color:${shieldStr === 'Shieldless' ? '#8fa3bc' : 'var(--ed-highlight)'};">${dashEsc(shieldStr)}</b></span>
                <span title="Hull Armour" style="text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#9bb0c9;">ARM: <b style="color:#dce6f2;">${dashEsc(armourStr)}</b></span>
                <span title="Insurance Rebuy" style="color:#9bb0c9; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">REBUY: <b style="color:#dce6f2;">${s.rebuy ? dashFmtCR(s.rebuy) : '—'}</b></span>
                <span title="Total Ship Value" style="text-align:right; color:var(--ed-orange); font-weight:bold; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${s.value ? `${dashFmtCR(s.value)} CR` : '—'}</span>
            </div>
            ${g5Pills}
            ${hudFooterRow}
        </div>
    `;
}

function renderFleetCardsIntoDom() {
    const box = document.getElementById('fleetCardsContainer');
    const cntEl = document.getElementById('fleetCountTitle');
    const sumEl = document.getElementById('fleetSummaryLine');
    if (!box) return;

    const ships = (window.autoFleetData && Array.isArray(window.autoFleetData.ships)) ? window.autoFleetData.ships : [];
    const totalVal = ships.reduce((acc, s) => acc + Number(s.value || 0), 0);
    const hotCount = ships.filter(s => s.hot || getFleetShipNotorietyPips(s) > 0).length;

    const q = (window.fleetSearchQuery || '').trim().toLowerCase();
    const padF = window.fleetFilterPad || 'all';
    const engF = window.fleetFilterEng || 'all';
    const roleF = window.fleetFilterRole || 'all';

    const filtered = ships.filter(s => {
        if (padF !== 'all' && String(s.padSize || '') !== padF) return false;
        if (engF !== 'all' && String(s.engStatus || 'None') !== engF) return false;
        if (roleF !== 'all') {
            const assigned = getShipAssignedFlightMode(s.shipId);
            if (roleF === 'unlinked' && assigned) return false;
            if (roleF !== 'unlinked' && assigned !== roleF) return false;
        }
        if (!q) return true;
        return (
            String(s.model || '').toLowerCase().includes(q) ||
            String(s.name || '').toLowerCase().includes(q) ||
            String(s.ident || '').toLowerCase().includes(q) ||
            String(s.starSystem || '').toLowerCase().includes(q) ||
            String(s.stationName || '').toLowerCase().includes(q) ||
            String(s.shieldSummary || '').toLowerCase().includes(q)
        );
    });

    if (cntEl) cntEl.innerText = filtered.length === ships.length ? `(${ships.length})` : `(${filtered.length}/${ships.length})`;
    if (sumEl) {
        const hotBit = hotCount > 0 ? ` · ${hotCount} Hot/Notorious` : '';
        sumEl.innerText = `Total Fleet Value: ${totalVal.toLocaleString()} CR${hotBit} · Visit any Shipyard to refresh remote locations.`;
    }

    const sort = window.fleetSortMode || 'active';
    filtered.sort((a, b) => {
        if (sort === 'name') return (a.name || a.model || '').localeCompare(b.name || b.model || '');
        if (sort === 'model') return (a.model || '').localeCompare(b.model || '');
        if (sort === 'value') return Number(b.value || 0) - Number(a.value || 0);
        if (sort === 'jump') return Number(b.maxJumpRange || 0) - Number(a.maxJumpRange || 0);
        if (sort === 'cargo') return Number(b.cargoCapacity || 0) - Number(a.cargoCapacity || 0);
        if (sort === 'system') return (a.starSystem || 'ZZZ').localeCompare(b.starSystem || 'ZZZ');
        return (b.isActive ? 1 : 0) - (a.isActive ? 1 : 0) || Number(b.value || 0) - Number(a.value || 0);
    });

    if (filtered.length === 0) {
        box.innerHTML = `<div style="color:#7789a0; padding:20px; font-style:italic;">No vessels match the current filters. Adjust filters or click SYNC FLEET.</div>`;
        return;
    }

    const groupBy = window.fleetGroupBy || 'none';
    if (groupBy === 'none') {
        box.innerHTML = `<div class="grid-3" style="align-content:start;">${filtered.map(buildFleetShipCardHtml).join('')}</div>`;
        return;
    }

    const groups = new Map();
    filtered.forEach(s => {
        let gKey = '';
        if (groupBy === 'location') {
            gKey = s.inTransit
                ? 'IN TRANSIT'
                : (s.starSystem ? `${s.starSystem.toUpperCase()}${s.stationName ? ` · ${s.stationName.toUpperCase()}` : ''}` : 'LOCATION PENDING');
        } else {
            const mId = getShipAssignedFlightMode(s.shipId);
            const mLbl = getFlightModeLabelById(mId);
            gKey = mLbl ? `HUD ROLE: ${mLbl}` : 'UNLINKED (MANUAL)';
        }
        if (!groups.has(gKey)) groups.set(gKey, []);
        groups.get(gKey).push(s);
    });

    const sortedGroups = Array.from(groups.entries()).sort((a, b) => {
        const aHasAct = a[1].some(x => x.isActive) ? 1 : 0;
        const bHasAct = b[1].some(x => x.isActive) ? 1 : 0;
        if (bHasAct !== aHasAct) return bHasAct - aHasAct;
        return b[1].length - a[1].length || a[0].localeCompare(b[0]);
    });

    box.innerHTML = sortedGroups.map(([gTitle, gShips]) => {
        const gVal = gShips.reduce((acc, s) => acc + Number(s.value || 0), 0);
        return `
            <div style="margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 9px; margin-bottom:8px; background:rgba(0,209,255,0.08); border-left:3px solid var(--ed-highlight); border-bottom:1px solid var(--ed-border); font-family:monospace; font-size:11.5px;">
                    <span style="color:#fff; font-weight:bold; letter-spacing:1px;">${dashEsc(gTitle)} <span style="color:var(--ed-highlight);">(${gShips.length})</span></span>
                    <span style="color:var(--ed-orange); font-weight:bold;">${dashFmtCR(gVal)} CR</span>
                </div>
                <div class="grid-3" style="align-content:start;">${gShips.map(buildFleetShipCardHtml).join('')}</div>
            </div>
        `;
    }).join('');
}

// =========================================================================
// IN-PAGE SHIP DETAIL & OUTFITTING ENVIRONMENT (CC-24)
// =========================================================================
function fleetGetSlotBadgeMeta(slotRaw) {
    const s = String(slotRaw || '');
    const sl = s.toLowerCase();
    if (sl.includes('armour')) return { code: 'ARM', col: '#d6e4f5', order: 1 };
    if (sl.includes('powerplant')) return { code: 'PP', col: 'var(--ed-orange)', order: 2 };
    if (sl.includes('mainengines')) return { code: 'THR', col: 'var(--ed-highlight)', order: 3 };
    if (sl.includes('frameshiftdrive')) return { code: 'FSD', col: 'var(--ed-green)', order: 4 };
    if (sl.includes('lifesupport')) return { code: 'LS', col: '#9bb0c9', order: 5 };
    if (sl.includes('powerdistributor')) return { code: 'PD', col: '#ffd166', order: 6 };
    if (sl.includes('radar')) return { code: 'SNS', col: '#9bb0c9', order: 7 };
    if (sl.includes('fueltank')) return { code: 'FUEL', col: 'var(--ed-orange)', order: 8 };
    if (sl.includes('hugehardpoint')) return { code: 'H', col: '#ff5a5f', order: 1 };
    if (sl.includes('largehardpoint')) return { code: 'L', col: 'var(--ed-orange)', order: 2 };
    if (sl.includes('mediumhardpoint')) return { code: 'M', col: '#ffd166', order: 3 };
    if (sl.includes('smallhardpoint')) return { code: 'S', col: 'var(--ed-highlight)', order: 4 };
    if (sl.includes('tinyhardpoint')) return { code: 'U', col: '#a78bfa', order: 5 };
    if (sl.includes('military')) {
        const mm = sl.match(/size(\d+)/);
        return { code: mm ? `M${mm[1]}` : 'MIL', col: '#ff7043', order: 90 };
    }
    const sm = sl.match(/slot\d+_size(\d+)/);
    if (sm) {
        const sz = Number(sm[1]);
        return { code: `S${sz}`, col: sz >= 6 ? 'var(--ed-orange)' : (sz >= 4 ? 'var(--ed-highlight)' : '#9bb0c9'), order: 20 - sz };
    }
    if (sl.includes('planetaryapproachsuite')) return { code: 'PAS', col: '#7f93ab', order: 99 };
    return { code: 'MOD', col: '#9bb0c9', order: 50 };
}

function fleetFormatBlueprintTitle(raw) {
    if (!raw) return '';
    return String(raw)
        .replace(/^(Weapon|ShieldBooster|ShieldGenerator|Armour|FSD|Engine|PowerPlant|PowerDistributor|Sensor|Misc|HullReinforcement|ModuleReinforcement|FuelScoop|Refinery|Collector|Prospector|HatchBreaker|LifeSupport|Chaff|ECM|HeatSink|PointDefence|KillWarrant|Manifest|WakeScanner|DSS|SurfaceScanner)_/i, '')
        .replace(/_/g, ' ')
        .replace(/\b([a-z])/g, m => m.toUpperCase())
        .trim();
}

function fleetFormatModifierLabel(rawLabel) {
    return String(rawLabel || '')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .trim();
}

function fleetFormatModifierRow(mod) {
    if (!mod || !mod.Label) return '';
    const lbl = fleetFormatModifierLabel(mod.Label);
    const val = Number(mod.Value);
    const orig = Number(mod.OriginalValue);
    let valTxt = '';
    let col = '#c8d6e5';

    if (!Number.isNaN(val) && !Number.isNaN(orig) && orig !== 0) {
        const pct = ((val - orig) / Math.abs(orig)) * 100;
        const sign = pct > 0 ? '+' : '';
        const lessIsGood = Number(mod.LessIsGood || 0) === 1;
        const improved = lessIsGood ? (val < orig) : (val > orig);
        const worsened = lessIsGood ? (val > orig) : (val < orig);
        col = improved ? 'var(--ed-green)' : (worsened ? '#ff6b6b' : '#c8d6e5');
        valTxt = `${val.toFixed(Math.abs(val) < 10 ? 2 : 1)} (${sign}${pct.toFixed(1)}%)`;
    } else if (mod.ValueStr_Localised || mod.ValueStr) {
        valTxt = String(mod.ValueStr_Localised || mod.ValueStr).replace(/^\$|;$/g, '');
        col = 'var(--ed-highlight)';
    } else if (!Number.isNaN(val)) {
        valTxt = val.toFixed(Math.abs(val) < 10 ? 2 : 1);
    }

    return `<div style="display:flex; justify-content:space-between; gap:8px; font-size:9.8px; padding:1.5px 0;">
        <span style="color:#8fa3bc;">${dashEsc(lbl)}</span>
        <span style="color:${col}; font-weight:bold; text-align:right;">${dashEsc(valTxt)}</span>
    </div>`;
}

function toggleFleetDetailModifiers() {
    window.fleetDetailShowModifiers = !window.fleetDetailShowModifiers;
    if (window.fleetSelectedShipId !== null) renderFleetShipDetail(window.fleetSelectedShipId);
}
window.toggleFleetDetailModifiers = toggleFleetDetailModifiers;

function setFleetDetailPrioFilter(prioVal) {
    const next = Number(prioVal || 0);
    window.fleetDetailPrioFilter = (window.fleetDetailPrioFilter === next) ? 0 : next;
    if (window.fleetSelectedShipId !== null) renderFleetShipDetail(window.fleetSelectedShipId);
}
window.setFleetDetailPrioFilter = setFleetDetailPrioFilter;

function toggleFleetDetailSlotExpand(slotKey) {
    window.fleetDetailExpandedSlots = window.fleetDetailExpandedSlots || {};
    window.fleetDetailExpandedSlots[slotKey] = !window.fleetDetailExpandedSlots[slotKey];
    if (window.fleetSelectedShipId !== null) renderFleetShipDetail(window.fleetSelectedShipId);
}
window.toggleFleetDetailSlotExpand = toggleFleetDetailSlotExpand;

function closeFleetShipDetail() {
    window.fleetSelectedShipId = null;
    window.fleetDetailPrioFilter = 0;
    window.fleetDetailExpandedSlots = {};
    const content = document.getElementById('contentArea');
    if (window.currentActiveView === 'fleet' && content) {
        renderFleetList(content, false);
        applyActivePageWidgetVisibility();
    }
}
window.closeFleetShipDetail = closeFleetShipDetail;

function openFleetShipDetail(shipId) {
    cleanupLegacyHoloBubble();
    const hs = document.getElementById('holoScreen');
    if (hs) hs.style.display = 'none';

    window.fleetSelectedShipId = Number(shipId);
    window.fleetDetailPrioFilter = 0;
    window.fleetDetailExpandedSlots = {};

    if (window.currentActiveView !== 'fleet') {
        window.currentActiveView = 'fleet';
        window.currentActiveNavBtnId = 'navFleet';
        document.querySelectorAll('.top-nav .nav-item').forEach(el => {
            el.classList.toggle('active', el.id === 'navFleet');
            el.style.color = '';
        });
    }
    renderFleetShipDetail(Number(shipId));
}
window.openFleetShipDetail = openFleetShipDetail;

function renderFleetShipDetail(shipId) {
    const content = document.getElementById('contentArea');
    if (!content) return;

    const autoList = (window.autoFleetData && Array.isArray(window.autoFleetData.ships)) ? window.autoFleetData.ships : [];
    const s = autoList.find(ship => Number(ship.shipId) === Number(shipId));
    if (!s) {
        closeFleetShipDetail();
        return;
    }

    // Build lookup map of rawLoadout modules by Slot for health, value, ammo & exact engineering modifiers
    const rawModBySlot = new Map();
    if (s.rawLoadout && Array.isArray(s.rawLoadout.Modules)) {
        s.rawLoadout.Modules.forEach(rm => {
            if (rm && rm.Slot) rawModBySlot.set(String(rm.Slot), rm);
        });
    }

    const sortedFleetForPicker = autoList.slice().sort((a, b) =>
        (b.isActive ? 1 : 0) - (a.isActive ? 1 : 0) || String(a.model || '').localeCompare(String(b.model || ''))
    );
    const pickerOpts = sortedFleetForPicker.map(ship => {
        const lbl = `${(ship.model || 'SHIP').toUpperCase()} — ${(ship.name || 'UNNAMED').toUpperCase()}${ship.isActive ? ' ●' : ''}`;
        return `<option value="${Number(ship.shipId)}" ${Number(ship.shipId) === Number(s.shipId) ? 'selected' : ''}>${dashEsc(lbl)}</option>`;
    }).join('');

    const showMods = !!window.fleetDetailShowModifiers;
    const copySysBtn = s.starSystem
        ? `<button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="dashCopyText('${encodeURIComponent(s.starSystem).replace(/'/g, '%27')}', this)" title="Copy current star system name">COPY SYSTEM</button>`
        : '';

    setSubNavPageActions(`
        <div class="subnav-actions-group" style="gap:8px;">
            <button type="button" class="btn btn-small" style="background:rgba(255,113,0,0.18); border:1px solid var(--ed-orange); color:#fff; font-weight:bold;" onclick="closeFleetShipDetail()">← BACK TO FLEET</button>
            <select onchange="openFleetShipDetail(Number(this.value))" title="Switch vessel in hangar" style="max-width:290px; padding:3.5px 8px; font-size:11px; font-family:monospace; background:rgba(6,11,20,0.92); border:1px solid var(--ed-border); color:var(--ed-highlight);">
                ${pickerOpts}
            </select>
        </div>
        <div class="subnav-actions-group">
            <button type="button" class="btn ${showMods ? '' : 'btn-outline'} btn-small" onclick="toggleFleetDetailModifiers()" title="Expand/collapse exact Engineering Modifiers on all engineered modules">${showMods ? 'MODIFIERS: ON' : 'MODIFIERS: OFF'}</button>
            ${copySysBtn}
            <button id="btnFleetResync" class="btn btn-outline btn-small" onclick="fetchAutoFleet(true)">⟳ SYNC FLEET</button>
        </div>
    `);

    const padSize = s.padSize && s.padSize !== '?' ? s.padSize : '';
    const padCol = padSize === 'L' ? 'var(--ed-orange)' : (padSize === 'M' ? 'var(--ed-highlight)' : 'var(--ed-green)');
    const loc = s.inTransit
        ? 'In Transit'
        : (s.starSystem ? `${s.starSystem}${s.stationName ? ` · ${s.stationName}` : ''}` : 'Location pending (open Shipyard)');
    const callsign = s.ident || `ID-${s.shipId}`;
    const notPips = getFleetShipNotorietyPips(s);
    const assignedModeId = getShipAssignedFlightMode(s.shipId);

    const rl = s.rawLoadout || {};
    const unladenMass = Number(s.unladenMass ?? rl.UnladenMass ?? 0);
    const hullHealthPct = rl.HullHealth !== undefined ? Math.round(Number(rl.HullHealth) * 100) : null;
    const fuelMain = Number(s.fuelMain ?? rl.FuelCapacity?.Main ?? 0);
    const fuelRes = Number(rl.FuelCapacity?.Reserve ?? 0);
    const hullVal = Number(rl.HullValue || 0);
    const modVal = Number(rl.ModulesValue || 0);

    const capTags = [
        s.hasScoop ? `<span style="font-size:9.5px; padding:1px 6px; border:1px solid rgba(0,255,102,0.45); color:var(--ed-green); background:rgba(0,255,102,0.08);">FUEL SCOOP</span>` : '',
        s.hasBooster ? `<span style="font-size:9.5px; padding:1px 6px; border:1px solid rgba(0,209,255,0.45); color:var(--ed-highlight); background:rgba(0,209,255,0.08);">FSD BOOSTER</span>` : '',
        s.hasSrv ? `<span style="font-size:9.5px; padding:1px 6px; border:1px solid rgba(255,209,102,0.45); color:#ffd166; background:rgba(255,209,102,0.08);">SRV BAY</span>` : '',
        s.hasSlf ? `<span style="font-size:9.5px; padding:1px 6px; border:1px solid rgba(255,113,0,0.45); color:var(--ed-orange); background:rgba(255,113,0,0.08);">SLF HANGAR</span>` : ''
    ].filter(Boolean).join('');

    // Gather all modules & compute power priority counts
    const coreAll = [...(s.armour || []), ...(s.core || [])].filter(m => m && m.name && m.name !== '[ Empty Slot ]');
    const optAll = [...(s.internal || []), ...(s.military || [])].filter(m => m && m.name && m.name !== '[ Empty Slot ]');
    const hpAll = [...(s.hardpoints || [])].filter(m => m && m.name && m.name !== '[ Empty Slot ]');
    const utilAll = [...(s.utility || [])].filter(m => m && m.name && m.name !== '[ Empty Slot ]');
    const everyMod = [...coreAll, ...optAll, ...hpAll, ...utilAll];
    const hasModules = everyMod.length > 0;

    // Sort groups cleanly (EDSY-style: Core canonical order, Optional largest-to-smallest, Hardpoints H->L->M->S)
    coreAll.sort((a, b) => fleetGetSlotBadgeMeta(a.slot).order - fleetGetSlotBadgeMeta(b.slot).order);
    optAll.sort((a, b) => fleetGetSlotBadgeMeta(a.slot).order - fleetGetSlotBadgeMeta(b.slot).order || String(a.slot || '').localeCompare(String(b.slot || '')));
    hpAll.sort((a, b) => fleetGetSlotBadgeMeta(a.slot).order - fleetGetSlotBadgeMeta(b.slot).order || String(a.slot || '').localeCompare(String(b.slot || '')));

    const prioCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, off: 0 };
    everyMod.forEach(m => {
        const sl = String(m.slot || '').toLowerCase();
        if (sl.includes('armour') || sl.includes('fueltank') || sl.includes('planetaryapproachsuite')) return;
        if (m.on === false) {
            prioCounts.off++;
        } else {
            const p = Math.max(1, Math.min(5, Number(m.priority ?? 0) + 1));
            prioCounts[p] = (prioCounts[p] || 0) + 1;
        }
    });

    const prioFilter = Number(window.fleetDetailPrioFilter || 0);
    const prioColors = { 1: 'var(--ed-green)', 2: 'var(--ed-highlight)', 3: '#ffd166', 4: 'var(--ed-orange)', 5: '#ff5a5f' };

    const renderModuleRow = (m) => {
        const meta = fleetGetSlotBadgeMeta(m.slot);
        const rawMod = rawModBySlot.get(String(m.slot || '')) || null;
        const sl = String(m.slot || '').toLowerCase();
        const isPassive = sl.includes('armour') || sl.includes('fueltank') || sl.includes('planetaryapproachsuite');
        const isOff = m.on === false;
        const prioNum = Math.max(1, Math.min(5, Number(m.priority ?? 0) + 1));
        const prioCol = prioColors[prioNum] || '#9bb0c9';

        // Highlight / dim based on active Power Priority filter
        let dimmed = false;
        if (prioFilter === -1) dimmed = !isOff;
        else if (prioFilter >= 1 && prioFilter <= 5) dimmed = isPassive || isOff || prioNum !== prioFilter;

        const healthPct = (rawMod && rawMod.Health !== undefined) ? Math.round(Number(rawMod.Health) * 100) : 100;
        const healthBadge = healthPct < 100
            ? `<span style="font-size:9px; padding:0 4px; border:1px solid ${healthPct < 60 ? 'var(--ed-red)' : 'var(--ed-warning)'}; color:${healthPct < 60 ? 'var(--ed-red)' : 'var(--ed-warning)'}; border-radius:2px;">${healthPct}%</span>`
            : '';

        const prioPill = isPassive
            ? `<span style="font-size:9px; color:#5e7087; min-width:22px; text-align:center;">—</span>`
            : (isOff
                ? `<span style="font-size:9px; font-weight:bold; padding:0 4px; border:1px solid #6b7d94; color:#8fa3bc; background:rgba(0,0,0,0.5); border-radius:2px; min-width:24px; text-align:center;">OFF</span>`
                : `<span style="font-size:9px; font-weight:bold; padding:0 4px; border:1px solid ${prioCol}; color:${prioCol}; background:rgba(0,0,0,0.5); border-radius:2px; min-width:20px; text-align:center;" title="Power Priority Group ${prioNum}">P${prioNum}</span>`);

        const eng = m.eng;
        const rawModsList = (rawMod && rawMod.Engineering && Array.isArray(rawMod.Engineering.Modifiers))
            ? rawMod.Engineering.Modifiers
            : [];
        const hasModDetails = rawModsList.length > 0;
        const slotKey = String(m.slot || m.name);
        const isExp = hasModDetails && (showMods || !!window.fleetDetailExpandedSlots[slotKey]);

        let engLine = '';
        if (eng) {
            const bpTitle = fleetFormatBlueprintTitle(eng.blueprint);
            const gCol = eng.grade === 'G5' ? 'var(--ed-green)' : 'var(--ed-orange)';
            const expBit = eng.experimental
                ? ` <span style="color:var(--ed-highlight);">· ${dashEsc(eng.experimental)}</span>`
                : '';
            const caretBit = hasModDetails
                ? `<span style="color:#7f93ab; font-size:9px; margin-left:4px;">${isExp ? '▾' : '▸'}</span>`
                : '';
            engLine = `
                <div style="margin-top:2px; padding-left:38px; font-size:10.5px; line-height:1.3;">
                    <span style="color:${gCol}; font-weight:bold;">${dashEsc(eng.grade || 'ENG')}</span>
                    <span style="color:var(--ed-orange);">${dashEsc(bpTitle)}</span>${expBit}${caretBit}
                </div>
            `;
        }

        const modDetailsHtml = isExp
            ? `<div style="margin-top:4px; margin-left:38px; padding:4px 7px; background:rgba(4,9,17,0.75); border-left:2px solid var(--ed-border);">
                   ${rawModsList.map(fleetFormatModifierRow).join('')}
               </div>`
            : '';

        const rowClick = hasModDetails
            ? `onclick="toggleFleetDetailSlotExpand('${dashEsc(slotKey)}')" style="cursor:pointer;`
            : `style="`;

        return `
            <div ${rowClick} padding:5px 7px; background:rgba(0,0,0,0.44); border:1px solid ${eng ? 'rgba(255,113,0,0.22)' : 'rgba(140,172,208,0.14)'}; border-left:2px solid ${isOff ? '#526378' : (eng ? (eng.grade === 'G5' ? 'var(--ed-green)' : 'var(--ed-orange)') : 'rgba(140,172,208,0.28)')}; opacity:${dimmed ? '0.26' : '1'}; transition:opacity 0.14s;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <div style="display:flex; align-items:center; gap:6px; min-width:0; flex:1;">
                        <span style="display:inline-block; min-width:30px; text-align:center; font-size:9.5px; font-weight:bold; padding:1px 4px; border:1px solid ${meta.col}; color:${meta.col}; background:rgba(0,0,0,0.55); border-radius:2px; flex-shrink:0;">${dashEsc(meta.code)}</span>
                        <span style="color:${isOff ? '#7f93ab' : '#fff'}; font-weight:bold; font-size:11.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(m.name)}">${dashEsc(m.name)}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                        ${healthBadge}
                        ${prioPill}
                    </div>
                </div>
                ${engLine}
                ${modDetailsHtml}
            </div>
        `;
    };

    const powerPrioStripHtml = hasModules ? `
        <div style="margin-top:10px; padding-top:8px; border-top:1px dashed var(--ed-border);">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1px; margin-bottom:5px;">
                <span>POWER PRIORITIES (CLICK TO FILTER)</span>
                ${prioFilter !== 0 ? `<button type="button" class="btn btn-outline btn-small" style="padding:0 5px; font-size:9px;" onclick="setFleetDetailPrioFilter(0)">CLEAR</button>` : ''}
            </div>
            <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:4px;">
                ${[1, 2, 3, 4, 5].map(p => {
                    const cnt = prioCounts[p] || 0;
                    const isAct = prioFilter === p;
                    const c = prioColors[p];
                    return `<button type="button" onclick="setFleetDetailPrioFilter(${p})" style="padding:4px 2px; font-family:monospace; font-size:10px; font-weight:bold; cursor:pointer; background:${isAct ? 'rgba(0,209,255,0.18)' : 'rgba(0,0,0,0.48)'}; border:1px solid ${isAct ? '#fff' : (cnt > 0 ? c : 'rgba(140,172,208,0.18)')}; color:${cnt > 0 ? c : '#54667c'};">P${p}: ${cnt}</button>`;
                }).join('')}
                <button type="button" onclick="setFleetDetailPrioFilter(-1)" style="padding:4px 2px; font-family:monospace; font-size:10px; font-weight:bold; cursor:pointer; background:${prioFilter === -1 ? 'rgba(0,209,255,0.18)' : 'rgba(0,0,0,0.48)'}; border:1px solid ${prioFilter === -1 ? '#fff' : (prioCounts.off > 0 ? '#9bb0c9' : 'rgba(140,172,208,0.18)')}; color:${prioCounts.off > 0 ? '#d2dce8' : '#54667c'};">OFF: ${prioCounts.off}</button>
            </div>
        </div>
    ` : '';

    const bountiesBannerHtml = (Array.isArray(s.activeBounties) && s.activeBounties.length > 0) ? `
        <div style="padding:7px 10px; background:rgba(255,46,46,0.10); border:1px solid rgba(255,46,46,0.55); border-left:3px solid var(--ed-red); font-family:monospace; flex-shrink:0;">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; font-weight:bold; color:#ff6b6b; margin-bottom:4px; gap:8px; flex-wrap:wrap;">
                <span>ACTIVE BOUNTIES &amp; FINES ON THIS VESSEL (${s.activeBounties.length})</span>
                <span>${Number(s.totalActiveBounty || 0) > 0 ? `${Number(s.totalActiveBounty).toLocaleString()} CR` : ''}${Number(s.totalUnconfirmedBounty || 0) > 0 ? ` (+${Number(s.totalUnconfirmedBounty).toLocaleString()} UCB)` : ''}</span>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px 14px; font-size:10.5px;">
                ${s.activeBounties.map(b => {
                    const tLbl = b.type === 'power' ? 'PWR' : (b.type === 'pfb' ? 'PFB' : 'FAC');
                    const tCol = b.type === 'pfb' ? '#ff5252' : (b.type === 'power' ? '#ffaa3b' : 'var(--ed-highlight)');
                    const fineSum = Number(b.confirmedFine || 0) + Number(b.unconfirmedFine || 0);
                    return `<span><span style="font-size:9px; font-weight:bold; padding:0 4px; border:1px solid ${tCol}; color:${tCol}; margin-right:4px;">${tLbl}</span><span style="color:#fff;">${dashEsc(b.name)}:</span> <b style="color:${b.confirmedBounty > 0 ? '#ff5252' : '#ffaa3b'};">${b.confirmedBounty > 0 ? `${b.confirmedBounty.toLocaleString()} CR` : ''}${b.unconfirmedBounty > 0 ? `${b.confirmedBounty > 0 ? ' · ' : ''}+${b.unconfirmedBounty.toLocaleString()} UCB` : ''}${fineSum > 0 ? ` · FINE ${fineSum.toLocaleString()} CR` : ''}</b></span>`;
                }).join('')}
            </div>
        </div>
    ` : '';

    const outfittingColumnsHtml = hasModules ? `
        <div style="flex:1; min-height:0; display:grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr) minmax(0, 1fr); gap:10px; overflow:hidden;">
            <!-- COL 1: CORE INTERNAL & POWER -->
            <div class="hud-panel card" style="margin:0; padding:12px; display:flex; flex-direction:column; min-height:0;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-border); padding-bottom:6px; margin-bottom:8px; flex-shrink:0;">
                    <h3 class="hud-title" style="margin:0;">CORE INTERNAL</h3>
                    <span style="font-family:monospace; font-size:10.5px; color:#8fa3bc;">${coreAll.length} SLOTS</span>
                </div>
                <div style="flex:1; min-height:0; overflow-y:auto; padding-right:3px; display:flex; flex-direction:column; gap:5px; font-family:monospace;">
                    ${coreAll.map(renderModuleRow).join('')}
                    ${powerPrioStripHtml}
                </div>
            </div>

            <!-- COL 2: OPTIONAL INTERNAL & MILITARY -->
            <div class="hud-panel card" style="margin:0; padding:12px; display:flex; flex-direction:column; min-height:0;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-border); padding-bottom:6px; margin-bottom:8px; flex-shrink:0;">
                    <h3 class="hud-title" style="margin:0;">OPTIONAL INTERNAL</h3>
                    <span style="font-family:monospace; font-size:10.5px; color:#8fa3bc;">${optAll.length} SLOTS</span>
                </div>
                <div style="flex:1; min-height:0; overflow-y:auto; padding-right:3px; display:flex; flex-direction:column; gap:5px; font-family:monospace;">
                    ${optAll.length > 0 ? optAll.map(renderModuleRow).join('') : '<div style="color:#7789a0; font-style:italic; padding:14px; text-align:center;">No optional internal modules recorded.</div>'}
                </div>
            </div>

            <!-- COL 3: HARDPOINTS & UTILITY MOUNTS -->
            <div class="hud-panel card" style="margin:0; padding:12px; display:flex; flex-direction:column; min-height:0;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-border); padding-bottom:6px; margin-bottom:8px; flex-shrink:0;">
                    <h3 class="hud-title" style="margin:0;">HARDPOINTS &amp; UTILITY</h3>
                    <span style="font-family:monospace; font-size:10.5px; color:#8fa3bc;">${hpAll.length} HP · ${utilAll.length} UTIL</span>
                </div>
                <div style="flex:1; min-height:0; overflow-y:auto; padding-right:3px; display:flex; flex-direction:column; gap:5px; font-family:monospace;">
                    ${hpAll.length > 0 ? `<div style="font-size:9.5px; color:var(--ed-orange); font-weight:bold; letter-spacing:1px; margin-bottom:1px;">HARDPOINTS (${hpAll.length})</div>${hpAll.map(renderModuleRow).join('')}` : ''}
                    ${utilAll.length > 0 ? `<div style="font-size:9.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1px; margin-top:${hpAll.length > 0 ? '8px' : '0'}; margin-bottom:1px;">UTILITY MOUNTS (${utilAll.length})</div>${utilAll.map(renderModuleRow).join('')}` : ''}
                    ${hpAll.length === 0 && utilAll.length === 0 ? '<div style="color:#7789a0; font-style:italic; padding:14px; text-align:center;">No hardpoints or utility mounts fitted.</div>' : ''}
                </div>
            </div>
        </div>
    ` : `
        <div class="hud-panel card" style="flex:1; margin:0; display:flex; align-items:center; justify-content:center; text-align:center; padding:30px; font-family:monospace;">
            <div style="max-width:480px;">
                <div style="color:var(--ed-orange); font-weight:bold; font-size:14px; letter-spacing:1.5px; margin-bottom:8px;">FULL OUTFITTING TELEMETRY PENDING</div>
                <div style="color:#9bb0c9; font-size:12.5px; line-height:1.55;">
                    Basic vessel record loaded from the Shipyard Registry.<br>
                    Board this vessel once in-game so your Flight Log records its complete module, power priority and engineering configuration.
                </div>
            </div>
        </div>
    `;

    content.innerHTML = `
        <div id="fleetDetailRoot" style="flex:1; min-height:0; display:flex; flex-direction:column; gap:10px; overflow:hidden;">
            <!-- VESSEL HEADER & TACTICAL KPI BAR -->
            <div class="hud-panel card" style="margin:0; padding:12px 14px; flex-shrink:0; border-left:3px solid ${s.isActive ? 'var(--ed-green)' : (s.hot || notPips > 0 ? 'var(--ed-red)' : 'var(--ed-orange)')};">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:10px;">
                    <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <h2 style="margin:0; color:var(--ed-orange); font-size:18px; letter-spacing:1.8px;">${dashEsc((s.model || 'UNKNOWN').toUpperCase())}</h2>
                            <span style="color:#fff; font-size:15px; font-weight:bold; font-family:monospace;">${dashEsc((s.name || 'UNNAMED').toUpperCase())}</span>
                            <span style="color:var(--ed-highlight); font-family:monospace; font-size:13px; font-weight:bold;">[${dashEsc(String(callsign).toUpperCase())}]</span>
                            ${padSize ? `<span style="font-size:10px; font-weight:bold; font-family:monospace; padding:1px 6px; border:1px solid ${padCol}; color:${padCol}; background:rgba(0,0,0,0.55); border-radius:2px;">PAD ${padSize}</span>` : ''}
                            ${s.isActive ? `<span class="ed-badge ok" style="font-size:10px; padding:1px 6px;">● ACTIVE</span>` : ''}
                            ${s.hot ? `<span class="ed-badge danger" style="font-size:10px; padding:1px 6px;">HOT SHIP</span>` : ''}
                            ${notPips > 0 ? fleetBuildNotorietyFlameSvg(notPips) : ''}
                        </div>
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top:5px; font-family:monospace; font-size:11.5px; color:#9bb0c9;">
                            <span>${dashIcon('pin', '', 'color:var(--ed-highlight); margin-right:4px;')}${dashEsc(loc)}</span>
                            ${capTags ? `<span style="display:inline-flex; gap:4px; flex-wrap:wrap;">${capTags}</span>` : ''}
                        </div>
                    </div>

                    <div style="display:flex; align-items:center; gap:8px; padding:6px 10px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); flex-shrink:0;">
                        <span style="font-family:monospace; font-size:10px; color:var(--ed-highlight); font-weight:bold; letter-spacing:0.8px; white-space:nowrap;">LINKED HUD MODE</span>
                        <select onchange="assignShipFlightMode(${Number(s.shipId)}, this.value); renderFleetShipDetail(${Number(s.shipId)});" style="width:190px; padding:3px 6px; font-size:11px; font-family:monospace; background:rgba(6,11,20,0.92); border:1px solid ${assignedModeId ? 'var(--ed-highlight)' : 'var(--ed-border)'}; color:${assignedModeId ? 'var(--ed-highlight)' : '#9bb0c9'};">
                            ${buildShipFlightModeSelectOptionsHtml(assignedModeId)}
                        </select>
                    </div>
                </div>

                <!-- 6-KPI SUMMARY STRIP -->
                <div style="display:grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap:7px; font-family:monospace;">
                    <div class="mini-kpi-box" style="padding:5px 8px;">
                        <div class="mini-kpi-label">MAX JUMP RANGE</div>
                        <div style="color:var(--ed-highlight); font-weight:bold; font-size:13.5px;">${s.maxJumpRange ? `${s.maxJumpRange} LY` : '—'}</div>
                        <div style="font-size:9.5px; color:#8fa3bc; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(s.fsdSummary || '')}">${dashEsc(s.fsdSummary || 'FSD pending')}</div>
                    </div>
                    <div class="mini-kpi-box" style="padding:5px 8px;">
                        <div class="mini-kpi-label">MASS / FUEL</div>
                        <div style="color:#fff; font-weight:bold; font-size:13px;">${unladenMass > 0 ? `${unladenMass.toFixed(1)} T` : '—'}</div>
                        <div style="font-size:9.5px; color:#8fa3bc;">Fuel: ${fuelMain > 0 ? `${fuelMain}T` : '—'}${fuelRes > 0 ? ` (+${fuelRes.toFixed(2)}T)` : ''}</div>
                    </div>
                    <div class="mini-kpi-box" style="padding:5px 8px;">
                        <div class="mini-kpi-label">CARGO / CABINS</div>
                        <div style="color:#fff; font-weight:bold; font-size:13px;">${s.cargoCapacity || 0} T</div>
                        <div style="font-size:9.5px; color:#8fa3bc;">${s.passengerSeats > 0 ? `${s.passengerSeats} Passenger Seats` : 'No Cabins'}</div>
                    </div>
                    <div class="mini-kpi-box" style="padding:5px 8px;">
                        <div class="mini-kpi-label">SHIELD / ARMOUR</div>
                        <div style="color:${s.shieldSummary === 'Shieldless' ? '#8fa3bc' : 'var(--ed-highlight)'}; font-weight:bold; font-size:12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${dashEsc(s.shieldSummary || '')}">${dashEsc(s.shieldSummary || '—')}</div>
                        <div style="font-size:9.5px; color:#dce6f2;">${dashEsc(s.armourSummary || '—')}${hullHealthPct !== null ? ` · Hull ${hullHealthPct}%` : ''}</div>
                    </div>
                    <div class="mini-kpi-box" style="padding:5px 8px;">
                        <div class="mini-kpi-label">VALUE / REBUY</div>
                        <div style="color:var(--ed-orange); font-weight:bold; font-size:13px;">${s.value ? `${dashFmtCR(s.value)} CR` : '—'}</div>
                        <div style="font-size:9.5px; color:#8fa3bc;">Rebuy: ${s.rebuy ? `${dashFmtCR(s.rebuy)} CR` : '—'}${hullVal > 0 && modVal > 0 ? ` · Mod ${dashFmtCR(modVal)}` : ''}</div>
                    </div>
                    <div class="mini-kpi-box" style="padding:5px 8px;">
                        <div class="mini-kpi-label">ENGINEERING</div>
                        <div style="color:${s.g5Count > 0 ? 'var(--ed-green)' : (s.engCount > 0 ? 'var(--ed-orange)' : '#8fa3bc')}; font-weight:bold; font-size:13px;">${s.g5Count > 0 ? `${s.g5Count} G5` : (s.engCount > 0 ? `${s.engCount} MOD` : 'STOCK')}</div>
                        <div style="font-size:9.5px; color:#8fa3bc;">${s.engCount || 0} Modified · Max G${s.maxGrade || 0}</div>
                    </div>
                </div>
            </div>

            ${bountiesBannerHtml}
            ${outfittingColumnsHtml}
        </div>
    `;

    updateContextualWindowsButton();
}
window.renderFleetShipDetail = renderFleetShipDetail;

// Route legacy openHoloScreen(id) calls to the new in-page Ship Detail view (no popup / no minimize bubble!)
function openHoloScreen(id) {
    openFleetShipDetail(id);
}

function minimizeHoloScreen() {
    closeHoloScreen();
}

function restoreHoloScreen() {
    cleanupLegacyHoloBubble();
}

function closeHoloScreen() {
    const hs = document.getElementById('holoScreen');
    if (hs) hs.style.display = 'none';
    cleanupLegacyHoloBubble();
}

if (!window._edFleetDetailEscBound) {
    window._edFleetDetailEscBound = true;
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (window.currentActiveView !== 'fleet' || window.fleetSelectedShipId === null) return;
        const openOverlays = ['dashWindowsOverlay', 'edUtilModalOverlay', 'edModalOverlay', 'settingsModalOverlay', 'hudFlightModeModalOverlay', 'hudEditFlightModesOverlay', 'hudCopyLayoutModalOverlay', 'holoScreen'];
        const anyModalOpen = openOverlays.some(id => {
            const el = document.getElementById(id);
            return el && el.style.display && el.style.display !== 'none';
        });
        if (!anyModalOpen) closeFleetShipDetail();
    });
}

// =========================================================================
// UTILITY VIEW — CC-29: SYSTEM BOOKMARKS & CUSTOM-TAB COMMANDER NOTES
// =========================================================================
const UTIL_BOOKMARKS_STORAGE_KEY = 'ed_utility_bookmarks';
const UTIL_NOTE_TABS_STORAGE_KEY = 'ed_utility_note_tabs';
const UTIL_NOTES_STORAGE_KEY = 'ed_utility_notes';

const UTIL_BOOKMARK_TAGS = [
    { id: 'Exploration', label: 'EXPLORATION', color: 'var(--ed-highlight)' },
    { id: 'Sightseeing', label: 'SIGHTSEEING', color: '#ffd166' },
    { id: 'Mining', label: 'MINING', color: '#f4a261' },
    { id: 'Combat / BGS', label: 'COMBAT / BGS', color: '#ff5a5f' },
    { id: 'Powerplay', label: 'POWERPLAY', color: '#c89eff' },
    { id: 'Trade / Eng', label: 'TRADE / ENG', color: 'var(--ed-green)' },
    { id: 'Other', label: 'OTHER', color: '#9bb0c9' }
];

const DEFAULT_UTIL_NOTE_TABS = [
    { id: 'general', label: 'GENERAL' },
    { id: 'expeditions', label: 'EXPEDITIONS' },
    { id: 'engineering', label: 'ENGINEERING' }
];

window.utilBookmarkSearch = window.utilBookmarkSearch || '';
window.utilBookmarkTagFilter = window.utilBookmarkTagFilter || 'all';
window.utilBookmarkSort = window.utilBookmarkSort || 'pinned_newest';
window.utilActiveNoteTab = window.utilActiveNoteTab || 'all';
window.utilNoteSearch = window.utilNoteSearch || '';

function getUtilTagMeta(tagId) {
    const clean = String(tagId || 'Other').trim();
    const found = UTIL_BOOKMARK_TAGS.find(t => t.id.toLowerCase() === clean.toLowerCase() || t.label.toLowerCase() === clean.toLowerCase());
    return found || { id: clean || 'Other', label: (clean || 'OTHER').toUpperCase(), color: '#9bb0c9' };
}

function loadUtilBookmarks() {
    try {
        const raw = JSON.parse(localStorage.getItem(UTIL_BOOKMARKS_STORAGE_KEY));
        if (Array.isArray(raw)) {
            return raw.filter(b => b && b.systemName).map((b, i) => ({
                id: b.id || `bm_${i}_${b.createdAt || Date.now()}`,
                systemName: String(b.systemName || '').trim(),
                location: String(b.location || '').trim(),
                tag: String(b.tag || 'Exploration').trim(),
                note: String(b.note || ''),
                pinned: !!b.pinned,
                createdAt: Number(b.createdAt || Date.now()),
                updatedAt: Number(b.updatedAt || b.createdAt || Date.now())
            }));
        }
    } catch (e) {}
    return [];
}

function saveUtilBookmarks(list) {
    try {
        localStorage.setItem(UTIL_BOOKMARKS_STORAGE_KEY, JSON.stringify(Array.isArray(list) ? list : []));
    } catch (e) {}
}

function loadUtilNoteTabs() {
    try {
        const raw = JSON.parse(localStorage.getItem(UTIL_NOTE_TABS_STORAGE_KEY));
        if (Array.isArray(raw) && raw.length > 0) {
            const clean = raw
                .filter(t => t && t.id && t.label)
                .map(t => ({ id: String(t.id), label: String(t.label).trim().toUpperCase().slice(0, 22) }));
            if (clean.length > 0) return clean;
        }
    } catch (e) {}
    return DEFAULT_UTIL_NOTE_TABS.map(t => ({ ...t }));
}

function saveUtilNoteTabs(tabs) {
    const clean = (Array.isArray(tabs) && tabs.length > 0)
        ? tabs.map(t => ({ id: String(t.id), label: String(t.label || 'TAB').trim().toUpperCase().slice(0, 22) }))
        : DEFAULT_UTIL_NOTE_TABS.map(t => ({ ...t }));
    try {
        localStorage.setItem(UTIL_NOTE_TABS_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
}

function loadUtilNotes() {
    const tabs = loadUtilNoteTabs();
    const fallbackTabId = tabs[0]?.id || 'general';
    const validIds = new Set(tabs.map(t => t.id));
    try {
        const raw = JSON.parse(localStorage.getItem(UTIL_NOTES_STORAGE_KEY));
        if (Array.isArray(raw)) {
            return raw.filter(n => n && typeof n === 'object').map((n, i) => ({
                id: n.id || `note_${i}_${n.timestamp || Date.now()}`,
                tabId: (n.tabId && validIds.has(String(n.tabId))) ? String(n.tabId) : fallbackTabId,
                title: String(n.title || 'Untitled'),
                content: String(n.content || ''),
                pinned: !!n.pinned,
                timestamp: Number(n.timestamp || Date.now()),
                updatedAt: Number(n.updatedAt || n.timestamp || Date.now())
            }));
        }
    } catch (e) {}
    return [];
}

function saveUtilNotes(list) {
    try {
        localStorage.setItem(UTIL_NOTES_STORAGE_KEY, JSON.stringify(Array.isArray(list) ? list : []));
    } catch (e) {}
}

function getLiveCurrentSystemContextForBookmark() {
    const j = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.journal)
        || (typeof cachedJournalState !== 'undefined' ? cachedJournalState : {}) || {};
    const exp = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.explorer)
        || (typeof window.latestExplorerData !== 'undefined' ? window.latestExplorerData : {}) || {};
    const st = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload?.status) || {};

    let sys = String(j.currentSystem || exp.systemName || '').trim();
    if (!sys || /^unknown$/i.test(sys)) sys = '';

    const locParts = [];
    if (j.currentStation) locParts.push(String(j.currentStation).trim());
    else if (st.BodyName && (!sys || String(st.BodyName).toLowerCase() !== sys.toLowerCase())) locParts.push(String(st.BodyName).trim());
    else if (j.currentBody?.bodyName && (!sys || String(j.currentBody.bodyName).toLowerCase() !== sys.toLowerCase())) locParts.push(String(j.currentBody.bodyName).trim());

    return { systemName: sys, location: locParts.join(' · ') };
}

function rerenderUtilityPanelsOnly() {
    if (document.getElementById('utilBookmarksList')) {
        renderUtilBookmarksIntoDom();
    }
    if (document.getElementById('utilNotesList')) {
        renderUtilNotesIntoDom();
    }
}

function renderUtilityLinks(content) {
    if (!content) content = document.getElementById('contentArea');
    if (!content) return;

    const liveCtx = getLiveCurrentSystemContextForBookmark();
    const curSysBtnTxt = liveCtx.systemName
        ? `⌖ BOOKMARK: ${dashEsc(liveCtx.systemName.toUpperCase())}`
        : '⌖ BOOKMARK CURRENT';

    setSubNavPageActions(`
        <div class="subnav-actions-group">
            <span class="subnav-meta-text">SYSTEM BOOKMARKS &amp; COMMANDER LOGS</span>
        </div>
        <div class="subnav-actions-group">
            <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="openUtilBookmarkModal(null, true)" title="Save your current live Star System with a custom note">${curSysBtnTxt}</button>
            <button type="button" class="btn btn-outline btn-small" onclick="openUtilBookmarkModal(null, false)" title="Manually add any Star System (e.g. shared online or expedition target)">+ ADD SYSTEM</button>
            <button type="button" class="btn btn-outline btn-small" onclick="openUtilNoteModal(null)" title="Create a new Commander Note">+ ADD NOTE</button>
            <button type="button" class="btn btn-outline btn-small" onclick="openUtilNewNoteTabModal()" title="Create a custom Notes category tab">+ NOTE TAB</button>
        </div>
    `);

    const tagFilterOpts = [
        `<option value="all" ${window.utilBookmarkTagFilter === 'all' ? 'selected' : ''}>Tag: All</option>`,
        ...UTIL_BOOKMARK_TAGS.map(t => `<option value="${dashEsc(t.id)}" ${window.utilBookmarkTagFilter === t.id ? 'selected' : ''}>${dashEsc(t.label)}</option>`)
    ].join('');

    content.innerHTML = `
        <div id="utilityLayoutGrid" class="editable-layout-root grid-2" data-layout-key="ed_layout_utility" style="flex:1; min-height:0; align-items:stretch;">
            <!-- LEFT PANEL: SYSTEM BOOKMARKS (KEEPS #utilPanelLinks FOR SAVED LAYOUT COMPATIBILITY) -->
            <div id="utilPanelLinks" class="hud-panel card layout-panel" style="margin:0; padding:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; border-bottom:1px solid var(--ed-border); padding-bottom:8px; flex-wrap:wrap; flex-shrink:0;">
                    <h3 class="hud-title layout-drag-handle" style="color:var(--ed-highlight); margin:0;">SYSTEM BOOKMARKS <span id="utilBookmarksCount" style="color:#fff; font-weight:normal; font-size:12px;"></span></h3>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="openUtilBookmarkModal(null, true)" title="Bookmark your current live Star System">⌖ CURRENT</button>
                        <button type="button" class="btn btn-small" onclick="openUtilBookmarkModal(null, false)" title="Manually bookmark any Star System">+ ADD SYSTEM</button>
                    </div>
                </div>

                <div style="display:flex; gap:6px; align-items:center; margin-bottom:10px; flex-wrap:wrap; flex-shrink:0;">
                    <input type="text" id="utilBookmarkSearchInput" value="${dashEsc(window.utilBookmarkSearch)}" placeholder="Search system, location, or note..." oninput="setUtilBookmarkSearch(this.value)" style="flex:1; min-width:150px; padding:4px 8px; font-size:11.5px; font-family:monospace;">
                    <select onchange="setUtilBookmarkTagFilter(this.value)" style="width:auto; padding:4px 7px; font-size:11px; font-family:monospace;">
                        ${tagFilterOpts}
                    </select>
                    <select onchange="setUtilBookmarkSort(this.value)" style="width:auto; padding:4px 7px; font-size:11px; font-family:monospace;">
                        <option value="pinned_newest" ${window.utilBookmarkSort === 'pinned_newest' ? 'selected' : ''}>Sort: Pinned &amp; Newest</option>
                        <option value="alpha" ${window.utilBookmarkSort === 'alpha' ? 'selected' : ''}>Sort: System A → Z</option>
                        <option value="tag" ${window.utilBookmarkSort === 'tag' ? 'selected' : ''}>Sort: Tag</option>
                    </select>
                </div>

                <div id="utilBookmarksList" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:8px;"></div>
                <div class="panel-resize-handle"></div>
            </div>

            <!-- RIGHT PANEL: COMMANDER NOTES WITH CUSTOM TABS -->
            <div id="utilPanelNotes" class="hud-panel card layout-panel" style="margin:0; padding:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; border-bottom:1px solid var(--ed-border); padding-bottom:8px; flex-wrap:wrap; flex-shrink:0;">
                    <h3 class="hud-title layout-drag-handle" style="color:var(--ed-orange); margin:0;">COMMANDER NOTES <span id="utilNotesCount" style="color:#fff; font-weight:normal; font-size:12px;"></span></h3>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-outline btn-small" onclick="openUtilManageNoteTabsModal()" title="Rename, reorder or delete custom Note tabs">✎ TABS</button>
                        <button type="button" class="btn btn-small" onclick="openUtilNoteModal(null)" title="Add a note in the active tab">+ ADD NOTE</button>
                    </div>
                </div>

                <div id="utilNoteTabsStrip" style="display:flex; align-items:center; gap:4px; flex-wrap:wrap; margin-bottom:8px; flex-shrink:0;"></div>

                <div style="display:flex; gap:6px; align-items:center; margin-bottom:10px; flex-shrink:0;">
                    <input type="text" id="utilNoteSearchInput" value="${dashEsc(window.utilNoteSearch)}" placeholder="Search notes in active tab..." oninput="setUtilNoteSearch(this.value)" style="flex:1; padding:4px 8px; font-size:11.5px; font-family:monospace;">
                </div>

                <div id="utilNotesList" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:8px;"></div>
                <div class="panel-resize-handle"></div>
            </div>
        </div>
    `;

    if (typeof initPageLayout === 'function') initPageLayout('utilityLayoutGrid');
    renderUtilBookmarksIntoDom();
    renderUtilNotesIntoDom();
}

function setUtilBookmarkSearch(val) {
    window.utilBookmarkSearch = val || '';
    renderUtilBookmarksIntoDom();
}
window.setUtilBookmarkSearch = setUtilBookmarkSearch;

function setUtilBookmarkTagFilter(val) {
    window.utilBookmarkTagFilter = val || 'all';
    renderUtilBookmarksIntoDom();
}
window.setUtilBookmarkTagFilter = setUtilBookmarkTagFilter;

function setUtilBookmarkSort(val) {
    window.utilBookmarkSort = val || 'pinned_newest';
    renderUtilBookmarksIntoDom();
}
window.setUtilBookmarkSort = setUtilBookmarkSort;

function renderUtilBookmarksIntoDom() {
    const listEl = document.getElementById('utilBookmarksList');
    const cntEl = document.getElementById('utilBookmarksCount');
    if (!listEl) return;

    const all = loadUtilBookmarks();
    const q = String(window.utilBookmarkSearch || '').trim().toLowerCase();
    const tagF = window.utilBookmarkTagFilter || 'all';
    const sortM = window.utilBookmarkSort || 'pinned_newest';
    const liveSysLow = getLiveCurrentSystemContextForBookmark().systemName.toLowerCase();

    const filtered = all.filter(b => {
        if (tagF !== 'all' && String(b.tag || '').toLowerCase() !== String(tagF).toLowerCase()) return false;
        if (!q) return true;
        return (
            b.systemName.toLowerCase().includes(q) ||
            b.location.toLowerCase().includes(q) ||
            b.tag.toLowerCase().includes(q) ||
            b.note.toLowerCase().includes(q)
        );
    });

    filtered.sort((a, b) => {
        if (sortM === 'alpha') return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || a.systemName.localeCompare(b.systemName);
        if (sortM === 'tag') return a.tag.localeCompare(b.tag) || (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || a.systemName.localeCompare(b.systemName);
        return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt - a.updatedAt);
    });

    if (cntEl) {
        cntEl.innerText = filtered.length === all.length ? `(${all.length})` : `(${filtered.length}/${all.length})`;
    }

    if (all.length === 0) {
        dashSetHtmlPreserveScroll(listEl, `
            <div style="padding:26px 14px; text-align:center; background:rgba(0,0,0,0.40); border:1px dashed var(--ed-border); font-family:monospace;">
                <div style="color:var(--ed-highlight); font-weight:bold; font-size:12.5px; letter-spacing:1px; margin-bottom:6px;">NO BOOKMARKED SYSTEMS YET</div>
                <div style="color:#8fa3bc; font-size:11.5px; line-height:1.45; margin-bottom:12px;">
                    Click <b>⌖ CURRENT</b> to bookmark your current live Star System, or <b>+ ADD SYSTEM</b> to log any system shared online with your own notes.
                </div>
                <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="openUtilBookmarkModal(null, true)">⌖ BOOKMARK CURRENT</button>
                    <button type="button" class="btn btn-small" onclick="openUtilBookmarkModal(null, false)">+ ADD SYSTEM</button>
                </div>
            </div>
        `);
        return;
    }

    if (filtered.length === 0) {
        dashSetHtmlPreserveScroll(listEl, `<div style="color:#7789a0; text-align:center; padding:20px; font-family:monospace; font-style:italic; font-size:12px;">No bookmarked systems match your current search/filter.</div>`);
        return;
    }

    const html = filtered.map(b => {
        const tagMeta = getUtilTagMeta(b.tag);
        const isHere = !!(liveSysLow && b.systemName.toLowerCase() === liveSysLow);
        const dateStr = b.updatedAt ? new Date(b.updatedAt).toLocaleDateString() : '';
        const encSys = encodeURIComponent(b.systemName).replace(/'/g, '%27');
        const safeId = dashEsc(b.id);

        return `
            <div style="padding:9px 10px; background:rgba(0,0,0,0.48); border:1px solid ${isHere ? 'var(--ed-highlight)' : (b.pinned ? 'rgba(255,209,102,0.55)' : 'var(--ed-border)')}; border-left:3px solid ${tagMeta.color}; font-family:monospace;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <span style="color:#fff; font-weight:bold; font-size:13.5px; letter-spacing:0.5px;">${dashEsc(b.systemName)}</span>
                            <span style="font-size:9px; font-weight:bold; padding:1px 5px; border:1px solid ${tagMeta.color}; color:${tagMeta.color}; background:rgba(0,0,0,0.5); border-radius:2px;">${dashEsc(tagMeta.label)}</span>
                            ${isHere ? `<span class="ed-badge info" style="font-size:9px; padding:0 5px;">HERE</span>` : ''}
                            ${b.pinned ? `<span style="color:#ffd166; font-size:11px;" title="Pinned Bookmark">★</span>` : ''}
                        </div>
                        ${b.location ? `<div style="color:var(--ed-highlight); font-size:11px; margin-top:2px;">${dashIcon('pin', '', 'margin-right:3px;')}${dashEsc(b.location)}</div>` : ''}
                    </div>
                    <div style="display:flex; gap:4px; flex-shrink:0; align-items:center;">
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px; border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="dashCopyText('${encSys}', this)" title="Copy Star System name for Galaxy Map">COPY</button>
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:10.5px; ${b.pinned ? 'border-color:#ffd166; color:#ffd166;' : ''}" onclick="toggleUtilBookmarkPin('${safeId}')" title="${b.pinned ? 'Unpin bookmark' : 'Pin to top'}">${b.pinned ? '★' : '☆'}</button>
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:10px;" onclick="openUtilBookmarkModal('${safeId}', false)">EDIT</button>
                        <button type="button" class="btn btn-danger btn-small" style="padding:2px 6px; font-size:10px;" onclick="deleteUtilBookmark('${safeId}')">DEL</button>
                    </div>
                </div>
                ${b.note ? `<div style="margin-top:6px; padding-top:6px; border-top:1px dashed rgba(255,255,255,0.08); color:#d8e3f0; font-size:12px; line-height:1.45; white-space:pre-wrap; word-break:break-word;">${dashEsc(b.note)}</div>` : ''}
                ${dateStr ? `<div style="margin-top:5px; font-size:9.5px; color:#6b7d94; text-align:right;">Saved ${dashEsc(dateStr)}</div>` : ''}
            </div>
        `;
    }).join('');

    dashSetHtmlPreserveScroll(listEl, html);
}

function toggleUtilBookmarkPin(bookmarkId) {
    const list = loadUtilBookmarks();
    const item = list.find(b => b.id === bookmarkId);
    if (!item) return;
    item.pinned = !item.pinned;
    saveUtilBookmarks(list);
    renderUtilBookmarksIntoDom();
}
window.toggleUtilBookmarkPin = toggleUtilBookmarkPin;

function deleteUtilBookmark(bookmarkId) {
    const list = loadUtilBookmarks();
    const target = list.find(b => b.id === bookmarkId);
    if (!target) return;
    const doDel = () => {
        saveUtilBookmarks(list.filter(b => b.id !== bookmarkId));
        renderUtilBookmarksIntoDom();
    };
    if (typeof edConfirm === 'function') {
        edConfirm(`Delete bookmark "${target.systemName}"?`, doDel);
    } else {
        doDel();
    }
}
window.deleteUtilBookmark = deleteUtilBookmark;

function closeUtilDynamicModal() {
    const overlay = document.getElementById('edUtilModalOverlay');
    if (overlay) overlay.style.display = 'none';
}
window.closeUtilDynamicModal = closeUtilDynamicModal;

function ensureUtilModalOverlay() {
    let overlay = document.getElementById('edUtilModalOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'edUtilModalOverlay';
        overlay.className = 'holo-overlay';
        overlay.style.zIndex = '3550';
        overlay.style.pointerEvents = 'auto';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeUtilDynamicModal();
        });
        document.body.appendChild(overlay);
    }
    return overlay;
}

function openUtilBookmarkModal(editId = null, prefillCurrent = false) {
    const list = loadUtilBookmarks();
    let existing = editId ? list.find(b => b.id === editId) : null;
    const liveCtx = getLiveCurrentSystemContextForBookmark();

    // If bookmarking current live system and it is already bookmarked, open existing entry for quick update
    if (!existing && prefillCurrent && liveCtx.systemName) {
        const match = list.find(b => b.systemName.toLowerCase() === liveCtx.systemName.toLowerCase());
        if (match) existing = match;
    }

    const initSys = existing ? existing.systemName : (prefillCurrent ? liveCtx.systemName : '');
    const initLoc = existing ? existing.location : (prefillCurrent ? liveCtx.location : '');
    const initTag = existing ? existing.tag : 'Exploration';
    const initNote = existing ? existing.note : '';
    const initPinned = existing ? !!existing.pinned : false;
    const editingId = existing ? existing.id : '';

    const tagOpts = UTIL_BOOKMARK_TAGS.map(t =>
        `<option value="${dashEsc(t.id)}" ${t.id === initTag ? 'selected' : ''}>${dashEsc(t.label)}</option>`
    ).join('');

    const fillLiveBtn = (!existing && liveCtx.systemName && !prefillCurrent)
        ? `<button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px; border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="fillUtilBookmarkWithLiveSystem()">⌖ USE CURRENT (${dashEsc(liveCtx.systemName)})</button>`
        : '';

    const overlay = ensureUtilModalOverlay();
    overlay.innerHTML = `
        <div class="card ed-modal-card" style="width:min(500px, 94vw); margin:0; padding:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-highlight); padding-bottom:8px; margin-bottom:12px;">
                <h3 style="margin:0; color:var(--ed-highlight); font-size:14.5px; letter-spacing:1.5px;">${existing ? '✎ EDIT SYSTEM BOOKMARK' : (prefillCurrent ? '⌖ BOOKMARK CURRENT SYSTEM' : '+ ADD SYSTEM BOOKMARK')}</h3>
                <button type="button" class="btn btn-danger btn-small" onclick="closeUtilDynamicModal()">X</button>
            </div>

            <input type="hidden" id="utilBmEditId" value="${dashEsc(editingId)}">

            <div class="form-group" style="margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; gap:6px; flex-wrap:wrap;">
                    <label for="utilBmSystemInput" style="margin:0;">STAR SYSTEM NAME *</label>
                    ${fillLiveBtn}
                </div>
                <input type="text" id="utilBmSystemInput" value="${dashEsc(initSys)}" placeholder="e.g. Colonia, HD 63154, Jackson's Lighthouse..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); saveUtilBookmarkFromModal(); }">
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
                <div class="form-group" style="margin:0;">
                    <label for="utilBmLocationInput">BODY / STATION (OPTIONAL)</label>
                    <input type="text" id="utilBmLocationInput" value="${dashEsc(initLoc)}" placeholder="e.g. Body B 3 a / Jameson Memorial" onkeydown="if(event.key==='Enter'){ event.preventDefault(); saveUtilBookmarkFromModal(); }">
                </div>
                <div class="form-group" style="margin:0;">
                    <label for="utilBmTagSelect">CATEGORY TAG</label>
                    <select id="utilBmTagSelect">${tagOpts}</select>
                </div>
            </div>

            <div class="form-group" style="margin-bottom:10px;">
                <label for="utilBmNoteInput">NOTE / REASON TO VISIT</label>
                <textarea id="utilBmNoteInput" rows="4" placeholder="Why save this system? High-value exobiology, scenic rings, material site, recommended by another Commander..." onkeydown="if((event.ctrlKey||event.metaKey) && event.key==='Enter'){ event.preventDefault(); saveUtilBookmarkFromModal(); }">${dashEsc(initNote)}</textarea>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:4px;">
                <label style="display:inline-flex; align-items:center; gap:6px; font-family:monospace; font-size:11.5px; color:#ffd166; cursor:pointer; user-select:none;">
                    <input type="checkbox" id="utilBmPinnedCheck" ${initPinned ? 'checked' : ''} style="accent-color:#ffd166;">
                    <span>★ PIN TO TOP</span>
                </label>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="btn btn-outline btn-small" onclick="closeUtilDynamicModal()">CANCEL</button>
                    <button type="button" class="btn btn-small" onclick="saveUtilBookmarkFromModal()">SAVE BOOKMARK</button>
                </div>
            </div>
        </div>
    `;
    overlay.style.display = 'flex';
    setTimeout(() => {
        const focusEl = (initSys && prefillCurrent)
            ? document.getElementById('utilBmNoteInput')
            : document.getElementById('utilBmSystemInput');
        if (focusEl) focusEl.focus();
    }, 30);
}
window.openUtilBookmarkModal = openUtilBookmarkModal;

function fillUtilBookmarkWithLiveSystem() {
    const liveCtx = getLiveCurrentSystemContextForBookmark();
    const sysEl = document.getElementById('utilBmSystemInput');
    const locEl = document.getElementById('utilBmLocationInput');
    if (sysEl && liveCtx.systemName) sysEl.value = liveCtx.systemName;
    if (locEl && liveCtx.location && !locEl.value.trim()) locEl.value = liveCtx.location;
    const noteEl = document.getElementById('utilBmNoteInput');
    if (noteEl) noteEl.focus();
}
window.fillUtilBookmarkWithLiveSystem = fillUtilBookmarkWithLiveSystem;

function saveUtilBookmarkFromModal() {
    const editId = String(document.getElementById('utilBmEditId')?.value || '').trim();
    const sysName = String(document.getElementById('utilBmSystemInput')?.value || '').trim();
    const location = String(document.getElementById('utilBmLocationInput')?.value || '').trim();
    const tag = String(document.getElementById('utilBmTagSelect')?.value || 'Exploration').trim();
    const note = String(document.getElementById('utilBmNoteInput')?.value || '').trim();
    const pinned = !!document.getElementById('utilBmPinnedCheck')?.checked;

    if (!sysName) {
        const inp = document.getElementById('utilBmSystemInput');
        if (inp) {
            inp.style.borderColor = 'var(--ed-red)';
            inp.focus();
        }
        return;
    }

    const list = loadUtilBookmarks();
    const now = Date.now();
    if (editId) {
        const idx = list.findIndex(b => b.id === editId);
        if (idx >= 0) {
            list[idx] = { ...list[idx], systemName: sysName, location, tag, note, pinned, updatedAt: now };
        }
    } else {
        list.unshift({
            id: `bm_${now}_${Math.floor(Math.random() * 10000)}`,
            systemName: sysName,
            location,
            tag,
            note,
            pinned,
            createdAt: now,
            updatedAt: now
        });
    }

    saveUtilBookmarks(list);
    closeUtilDynamicModal();
    rerenderUtilityPanelsOnly();
}
window.saveUtilBookmarkFromModal = saveUtilBookmarkFromModal;

// --- COMMANDER NOTES WITH CUSTOM TABS ---
function selectUtilNoteTab(tabId) {
    window.utilActiveNoteTab = tabId || 'all';
    renderUtilNotesIntoDom();
}
window.selectUtilNoteTab = selectUtilNoteTab;

function setUtilNoteSearch(val) {
    window.utilNoteSearch = val || '';
    renderUtilNotesIntoDom();
}
window.setUtilNoteSearch = setUtilNoteSearch;

function renderUtilNotesIntoDom() {
    const stripEl = document.getElementById('utilNoteTabsStrip');
    const listEl = document.getElementById('utilNotesList');
    const cntEl = document.getElementById('utilNotesCount');
    if (!listEl) return;

    const tabs = loadUtilNoteTabs();
    const notes = loadUtilNotes();
    const validTabIds = new Set(tabs.map(t => t.id));
    if (window.utilActiveNoteTab !== 'all' && !validTabIds.has(window.utilActiveNoteTab)) {
        window.utilActiveNoteTab = 'all';
    }
    const activeTab = window.utilActiveNoteTab || 'all';

    // Render custom tab bar
    if (stripEl) {
        const countByTab = {};
        notes.forEach(n => { countByTab[n.tabId] = (countByTab[n.tabId] || 0) + 1; });
        const mkTabBtn = (id, label, count) => {
            const isAct = activeTab === id;
            return `<button type="button" class="mini-exp-tab ${isAct ? 'active-tab' : ''}" style="cursor:pointer; border:1px solid ${isAct ? 'var(--ed-orange)' : 'var(--ed-border)'}; padding:3px 8px; font-family:monospace; font-size:10.5px; font-weight:bold; background:${isAct ? 'color-mix(in srgb, var(--ed-orange) 16%, transparent)' : 'rgba(0,0,0,0.42)'}; color:${isAct ? '#fff' : '#9bb0c9'};" onclick="selectUtilNoteTab('${dashEsc(id)}')">${dashEsc(label)} <span style="opacity:0.75;">(${count})</span></button>`;
        };
        const tabsHtml = [
            mkTabBtn('all', 'ALL', notes.length),
            ...tabs.map(t => mkTabBtn(t.id, t.label, countByTab[t.id] || 0)),
            `<button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10.5px; border-color:var(--ed-orange); color:var(--ed-orange);" onclick="openUtilNewNoteTabModal()" title="Create a new custom Notes tab">+ TAB</button>`
        ].join('');
        dashSetHtmlPreserveScroll(stripEl, tabsHtml);
    }

    const q = String(window.utilNoteSearch || '').trim().toLowerCase();
    const tabLabelMap = new Map(tabs.map(t => [t.id, t.label]));
    const filtered = notes.filter(n => {
        if (activeTab !== 'all' && n.tabId !== activeTab) return false;
        if (!q) return true;
        const tabLbl = String(tabLabelMap.get(n.tabId) || '').toLowerCase();
        return (
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            tabLbl.includes(q)
        );
    }).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt - a.updatedAt));

    if (cntEl) {
        cntEl.innerText = filtered.length === notes.length ? `(${notes.length})` : `(${filtered.length}/${notes.length})`;
    }

    if (filtered.length === 0) {
        const activeLbl = activeTab === 'all' ? 'ALL' : (tabLabelMap.get(activeTab) || 'THIS TAB');
        dashSetHtmlPreserveScroll(listEl, `
            <div style="padding:24px 14px; text-align:center; background:rgba(0,0,0,0.40); border:1px dashed var(--ed-border); font-family:monospace;">
                <div style="color:var(--ed-orange); font-weight:bold; font-size:12px; letter-spacing:1px; margin-bottom:6px;">${q ? 'NO MATCHING NOTES' : `NO NOTES IN ${dashEsc(activeLbl)}`}</div>
                <div style="color:#8fa3bc; font-size:11.5px; margin-bottom:10px;">
                    ${q ? 'Try a different search keyword or switch to ALL.' : 'Add a Commander Note or create your own custom tabs to organize logs, builds and targets.'}
                </div>
                ${!q ? `<button type="button" class="btn btn-small" onclick="openUtilNoteModal(null)">+ ADD NOTE</button>` : ''}
            </div>
        `);
        return;
    }

    const html = filtered.map(n => {
        const dateStr = n.updatedAt ? new Date(n.updatedAt).toLocaleDateString() : '';
        const tabLbl = tabLabelMap.get(n.tabId) || 'GENERAL';
        const safeId = dashEsc(n.id);
        const encBody = encodeURIComponent(n.content || n.title || '').replace(/'/g, '%27');

        return `
            <div style="padding:9px 10px; background:rgba(0,0,0,0.48); border:1px solid ${n.pinned ? 'rgba(255,209,102,0.55)' : 'var(--ed-border)'}; border-left:3px solid var(--ed-orange); font-family:monospace;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:5px;">
                    <div style="min-width:0; flex:1; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="color:var(--ed-orange); font-weight:bold; font-size:13.5px;">${dashEsc(n.title || 'Untitled')}</span>
                        ${activeTab === 'all' ? `<span style="font-size:9px; font-weight:bold; padding:1px 5px; border:1px solid rgba(140,172,208,0.38); color:#b8cbe0; background:rgba(255,255,255,0.04); border-radius:2px;">${dashEsc(tabLbl)}</span>` : ''}
                        ${n.pinned ? `<span style="color:#ffd166; font-size:11px;" title="Pinned Note">★</span>` : ''}
                        ${dateStr ? `<span style="font-size:10px; color:#6b7d94;">${dashEsc(dateStr)}</span>` : ''}
                    </div>
                    <div style="display:flex; gap:4px; flex-shrink:0;">
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:10px;" onclick="dashCopyText('${encBody}', this)" title="Copy note text">COPY</button>
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:10.5px; ${n.pinned ? 'border-color:#ffd166; color:#ffd166;' : ''}" onclick="toggleUtilNotePin('${safeId}')" title="${n.pinned ? 'Unpin note' : 'Pin to top'}">${n.pinned ? '★' : '☆'}</button>
                        <button type="button" class="btn btn-outline btn-small" style="padding:2px 6px; font-size:10px;" onclick="openUtilNoteModal('${safeId}')">EDIT</button>
                        <button type="button" class="btn btn-danger btn-small" style="padding:2px 6px; font-size:10px;" onclick="deleteUtilNote('${safeId}')">DEL</button>
                    </div>
                </div>
                <div style="font-size:12.5px; color:var(--ed-text); line-height:1.45; white-space:pre-wrap; word-break:break-word;">${dashEsc(n.content || '')}</div>
            </div>
        `;
    }).join('');

    dashSetHtmlPreserveScroll(listEl, html);
}

function toggleUtilNotePin(noteId) {
    const notes = loadUtilNotes();
    const item = notes.find(n => n.id === noteId);
    if (!item) return;
    item.pinned = !item.pinned;
    saveUtilNotes(notes);
    renderUtilNotesIntoDom();
}
window.toggleUtilNotePin = toggleUtilNotePin;

function deleteUtilNote(noteId) {
    const notes = loadUtilNotes();
    const target = notes.find(n => n.id === noteId);
    if (!target) return;
    const doDel = () => {
        saveUtilNotes(notes.filter(n => n.id !== noteId));
        renderUtilNotesIntoDom();
    };
    if (typeof edConfirm === 'function') {
        edConfirm(`Delete note "${target.title}"?`, doDel);
    } else {
        doDel();
    }
}
window.deleteUtilNote = deleteUtilNote;

function openUtilNoteModal(editId = null) {
    const tabs = loadUtilNoteTabs();
    const notes = loadUtilNotes();
    const existing = editId ? notes.find(n => n.id === editId) : null;
    const defaultTabId = existing
        ? existing.tabId
        : (window.utilActiveNoteTab && window.utilActiveNoteTab !== 'all' ? window.utilActiveNoteTab : (tabs[0]?.id || 'general'));

    const tabOpts = tabs.map(t =>
        `<option value="${dashEsc(t.id)}" ${t.id === defaultTabId ? 'selected' : ''}>${dashEsc(t.label)}</option>`
    ).join('');

    const overlay = ensureUtilModalOverlay();
    overlay.innerHTML = `
        <div class="card ed-modal-card" style="width:min(520px, 94vw); margin:0; padding:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-orange); padding-bottom:8px; margin-bottom:12px;">
                <h3 style="margin:0; color:var(--ed-orange); font-size:14.5px; letter-spacing:1.5px;">${existing ? '✎ EDIT COMMANDER NOTE' : '+ NEW COMMANDER NOTE'}</h3>
                <button type="button" class="btn btn-danger btn-small" onclick="closeUtilDynamicModal()">X</button>
            </div>

            <input type="hidden" id="utilNoteEditId" value="${dashEsc(existing ? existing.id : '')}">

            <div style="display:grid; grid-template-columns: 1.5fr 1fr; gap:10px; margin-bottom:10px;">
                <div class="form-group" style="margin:0;">
                    <label for="utilNoteTitleInput">TITLE *</label>
                    <input type="text" id="utilNoteTitleInput" value="${dashEsc(existing ? existing.title : '')}" placeholder="e.g. Colonia Engineering Shopping List..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); document.getElementById('utilNoteContentInput')?.focus(); }">
                </div>
                <div class="form-group" style="margin:0;">
                    <label for="utilNoteTabSelect">NOTE TAB</label>
                    <select id="utilNoteTabSelect">${tabOpts}</select>
                </div>
            </div>

            <div class="form-group" style="margin-bottom:10px;">
                <label for="utilNoteContentInput">LOG ENTRY</label>
                <textarea id="utilNoteContentInput" rows="6" placeholder="Write coordinates, reminders, sightseeing tips, loadouts or squadron notes..." onkeydown="if((event.ctrlKey||event.metaKey) && event.key==='Enter'){ event.preventDefault(); saveUtilNoteFromModal(); }">${dashEsc(existing ? existing.content : '')}</textarea>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <label style="display:inline-flex; align-items:center; gap:6px; font-family:monospace; font-size:11.5px; color:#ffd166; cursor:pointer; user-select:none;">
                    <input type="checkbox" id="utilNotePinnedCheck" ${existing && existing.pinned ? 'checked' : ''} style="accent-color:#ffd166;">
                    <span>★ PIN TO TOP</span>
                </label>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="btn btn-outline btn-small" onclick="closeUtilDynamicModal()">CANCEL</button>
                    <button type="button" class="btn btn-small" onclick="saveUtilNoteFromModal()">SAVE NOTE</button>
                </div>
            </div>
        </div>
    `;
    overlay.style.display = 'flex';
    setTimeout(() => {
        const inp = document.getElementById('utilNoteTitleInput');
        if (inp) inp.focus();
    }, 30);
}
window.openUtilNoteModal = openUtilNoteModal;

function saveUtilNoteFromModal() {
    const editId = String(document.getElementById('utilNoteEditId')?.value || '').trim();
    const title = String(document.getElementById('utilNoteTitleInput')?.value || '').trim();
    const tabId = String(document.getElementById('utilNoteTabSelect')?.value || 'general').trim();
    const content = String(document.getElementById('utilNoteContentInput')?.value || '').trim();
    const pinned = !!document.getElementById('utilNotePinnedCheck')?.checked;

    if (!title && !content) {
        const inp = document.getElementById('utilNoteTitleInput');
        if (inp) {
            inp.style.borderColor = 'var(--ed-red)';
            inp.focus();
        }
        return;
    }

    const finalTitle = title || 'Commander Log';
    const notes = loadUtilNotes();
    const now = Date.now();
    if (editId) {
        const idx = notes.findIndex(n => n.id === editId);
        if (idx >= 0) {
            notes[idx] = { ...notes[idx], tabId, title: finalTitle, content, pinned, updatedAt: now };
        }
    } else {
        notes.unshift({
            id: `note_${now}_${Math.floor(Math.random() * 10000)}`,
            tabId,
            title: finalTitle,
            content,
            pinned,
            timestamp: now,
            updatedAt: now
        });
    }

    saveUtilNotes(notes);
    closeUtilDynamicModal();
    rerenderUtilityPanelsOnly();
}
window.saveUtilNoteFromModal = saveUtilNoteFromModal;

function openUtilNewNoteTabModal() {
    const overlay = ensureUtilModalOverlay();
    overlay.innerHTML = `
        <div class="card ed-modal-card" style="width:min(420px, 92vw); margin:0; padding:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-orange); padding-bottom:8px; margin-bottom:12px;">
                <h3 style="margin:0; color:var(--ed-orange); font-size:14px; letter-spacing:1.5px;">+ NEW NOTE TAB</h3>
                <button type="button" class="btn btn-danger btn-small" onclick="closeUtilDynamicModal()">X</button>
            </div>
            <div style="font-size:12px; color:#9bb0c9; margin-bottom:10px; line-height:1.4;">
                Create a custom category tab to organize your Commander Notes (e.g. Sightseeing, Powerplay, Ship Plans, Squadron).
            </div>
            <div class="form-group" style="margin-bottom:12px;">
                <label for="utilNewTabNameInput">TAB NAME</label>
                <input type="text" id="utilNewTabNameInput" maxlength="22" placeholder="e.g. SIGHTSEEING, POWERPLAY..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); confirmCreateUtilNoteTab(); }">
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" class="btn btn-outline btn-small" onclick="closeUtilDynamicModal()">CANCEL</button>
                <button type="button" class="btn btn-small" onclick="confirmCreateUtilNoteTab()">CREATE TAB</button>
            </div>
        </div>
    `;
    overlay.style.display = 'flex';
    setTimeout(() => {
        const inp = document.getElementById('utilNewTabNameInput');
        if (inp) inp.focus();
    }, 30);
}
window.openUtilNewNoteTabModal = openUtilNewNoteTabModal;

function confirmCreateUtilNoteTab() {
    const inp = document.getElementById('utilNewTabNameInput');
    const clean = String(inp?.value || '').trim().toUpperCase().slice(0, 22);
    if (!clean) return;
    const tabs = loadUtilNoteTabs();
    const id = `tab_${Date.now()}`;
    tabs.push({ id, label: clean });
    saveUtilNoteTabs(tabs);
    window.utilActiveNoteTab = id;
    closeUtilDynamicModal();
    rerenderUtilityPanelsOnly();
}
window.confirmCreateUtilNoteTab = confirmCreateUtilNoteTab;

function openUtilManageNoteTabsModal() {
    const overlay = ensureUtilModalOverlay();
    overlay.style.display = 'flex';
    renderUtilManageNoteTabsModal();
}
window.openUtilManageNoteTabsModal = openUtilManageNoteTabsModal;

function moveUtilNoteTab(tabId, delta) {
    const tabs = loadUtilNoteTabs();
    const idx = tabs.findIndex(t => t.id === tabId);
    const nextIdx = idx + Number(delta || 0);
    if (idx < 0 || nextIdx < 0 || nextIdx >= tabs.length) return;
    const [moved] = tabs.splice(idx, 1);
    tabs.splice(nextIdx, 0, moved);
    saveUtilNoteTabs(tabs);
    rerenderUtilityPanelsOnly();
    renderUtilManageNoteTabsModal();
}
window.moveUtilNoteTab = moveUtilNoteTab;

function renameUtilNoteTab(tabId, rawLabel) {
    const clean = String(rawLabel || '').trim().toUpperCase().slice(0, 22);
    if (!clean) {
        renderUtilManageNoteTabsModal();
        return;
    }
    const tabs = loadUtilNoteTabs();
    const target = tabs.find(t => t.id === tabId);
    if (target) {
        target.label = clean;
        saveUtilNoteTabs(tabs);
        rerenderUtilityPanelsOnly();
    }
    renderUtilManageNoteTabsModal();
}
window.renameUtilNoteTab = renameUtilNoteTab;

function deleteUtilNoteTab(tabId) {
    const tabs = loadUtilNoteTabs();
    if (tabs.length <= 1) return;
    const target = tabs.find(t => t.id === tabId);
    if (!target) return;

    const doDel = () => {
        const remaining = tabs.filter(t => t.id !== tabId);
        const fallbackId = remaining[0].id;
        const notes = loadUtilNotes();
        let movedNotes = false;
        notes.forEach(n => {
            if (n.tabId === tabId) {
                n.tabId = fallbackId;
                movedNotes = true;
            }
        });
        if (movedNotes) saveUtilNotes(notes);
        saveUtilNoteTabs(remaining);
        if (window.utilActiveNoteTab === tabId) window.utilActiveNoteTab = 'all';
        rerenderUtilityPanelsOnly();
        renderUtilManageNoteTabsModal();
    };

    if (typeof edConfirm === 'function') {
        edConfirm(`Delete tab "${target.label}"? Existing notes in this tab will be moved safely to "${tabs.find(t => t.id !== tabId).label}".`, doDel);
    } else {
        doDel();
    }
}
window.deleteUtilNoteTab = deleteUtilNoteTab;

function renderUtilManageNoteTabsModal() {
    const overlay = document.getElementById('edUtilModalOverlay');
    if (!overlay) return;
    const tabs = loadUtilNoteTabs();
    const notes = loadUtilNotes();
    const countByTab = {};
    notes.forEach(n => { countByTab[n.tabId] = (countByTab[n.tabId] || 0) + 1; });
    const canDelete = tabs.length > 1;

    const rowsHtml = tabs.map((t, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === tabs.length - 1;
        const cnt = countByTab[t.id] || 0;
        return `
            <div style="display:flex; align-items:center; gap:7px; padding:7px 9px; background:rgba(0,0,0,0.46); border:1px solid var(--ed-border);">
                <div style="display:flex; flex-direction:column; gap:2px; flex-shrink:0;">
                    <button type="button" class="btn btn-outline btn-small" style="padding:0 5px; font-size:9px; line-height:1.25; ${isFirst ? 'opacity:0.35; cursor:not-allowed;' : ''}" ${isFirst ? 'disabled' : ''} onclick="moveUtilNoteTab('${dashEsc(t.id)}', -1)">▲</button>
                    <button type="button" class="btn btn-outline btn-small" style="padding:0 5px; font-size:9px; line-height:1.25; ${isLast ? 'opacity:0.35; cursor:not-allowed;' : ''}" ${isLast ? 'disabled' : ''} onclick="moveUtilNoteTab('${dashEsc(t.id)}', 1)">▼</button>
                </div>
                <input type="text" maxlength="22" value="${dashEsc(t.label)}" onchange="renameUtilNoteTab('${dashEsc(t.id)}', this.value)" onkeydown="if(event.key==='Enter'){ this.blur(); }" style="flex:1; min-width:120px; padding:5px 8px; font-family:monospace; font-size:12px; font-weight:bold; text-transform:uppercase; color:#fff; background:rgba(5,10,18,0.85); border:1px solid rgba(140,172,208,0.32);">
                <span style="font-family:monospace; font-size:10.5px; color:#8fa3bc; white-space:nowrap; min-width:60px; text-align:right;">${cnt} note${cnt === 1 ? '' : 's'}</span>
                <button type="button" class="btn btn-danger btn-small" style="padding:3px 8px; font-size:10px; flex-shrink:0; ${!canDelete ? 'opacity:0.35; cursor:not-allowed;' : ''}" ${!canDelete ? 'disabled' : ''} onclick="deleteUtilNoteTab('${dashEsc(t.id)}')" title="Delete tab (notes move to first remaining tab)">✕</button>
            </div>
        `;
    }).join('');

    overlay.innerHTML = `
        <div class="card ed-modal-card" style="width:min(500px, 94vw); max-height:86vh; margin:0; padding:16px; display:flex; flex-direction:column;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-orange); padding-bottom:9px; margin-bottom:10px; flex-shrink:0;">
                <div>
                    <h3 style="margin:0; color:var(--ed-orange); font-size:14.5px; letter-spacing:1.6px;">✎ MANAGE NOTE TABS</h3>
                    <div style="font-family:monospace; font-size:11px; color:#9bb0c9; margin-top:3px;">Rename, reorder, or remove custom Commander Notes tabs.</div>
                </div>
                <button type="button" class="btn btn-danger btn-small" onclick="closeUtilDynamicModal()">X</button>
            </div>

            <div style="flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:6px; padding-right:4px; margin-bottom:12px;">
                ${rowsHtml}
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; border-top:1px solid var(--ed-border); padding-top:10px; flex-shrink:0;">
                <button type="button" class="btn btn-outline btn-small" onclick="openUtilNewNoteTabModal()">+ NEW TAB</button>
                <button type="button" class="btn btn-small" onclick="closeUtilDynamicModal()">DONE</button>
            </div>
        </div>
    `;
}

if (!window._edUtilEscBound) {
    window._edUtilEscBound = true;
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const ov = document.getElementById('edUtilModalOverlay');
            if (ov && ov.style.display === 'flex') closeUtilDynamicModal();
        }
    });
}
