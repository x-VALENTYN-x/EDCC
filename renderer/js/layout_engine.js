// js/layout_engine.js
// Universal Drag, Resize, Proportional Resolution Scaling, SMART Bento Auto-Arrange Pop-Up & Custom Window Profiles (Max 5 per Page)
// v2.4:
// - Added panelMiningTrade to SMART_PANEL_PROFILES
// - Startup/minimize guards in saveCurrentPageLayout & reclampActiveLayoutOnResize so minimized/collapsed dimensions never overwrite saved window positions
// - Proportional resolution-aware scaling (_meta: { baseW, baseH }) for manual layouts, Flight Modes & Custom Profiles

const _edLayoutUrlParams = new URLSearchParams(window.location.search);
const ED_POPOUT_MODE = _edLayoutUrlParams.get('popout') === '1';
const ED_INITIAL_VIEW = _edLayoutUrlParams.get('view') || '';
const ED_INITIAL_MODE = _edLayoutUrlParams.get('mode') || '';
window.ED_POPOUT_MODE = ED_POPOUT_MODE;
window.ED_INITIAL_VIEW = ED_INITIAL_VIEW;
window.ED_INITIAL_MODE = ED_INITIAL_MODE;

let activeLayoutRootId = null;
let isLayoutEditMode = false;
let _layoutResizeTimer = null;
let _activeDragAction = null;
let _dragZCounter = 20;
let _editedInCurrentSession = false;
let _startupSettleTimer = null;

const MAX_CUSTOM_WINDOW_PROFILES = 5;

const STRICT_FULLSCREEN_ROOTS = [
    'liveDashboardGrid',
    'cmdrLayoutGrid',
    'fleetLayoutGrid',
    'routePlotterLayoutGrid',
    'utilityLayoutGrid',
    'explorerLiveGrid',
    'explorerLedgerGrid',
    'explorerRecordsGrid',
    'explorerCosmicGrid'
];

// Friendly display names per layout root ("X" in Custom "X" Profile 1..5)
const LAYOUT_ROOT_LABELS = {
    liveDashboardGrid: 'Dashboard',
    explorerLiveGrid: 'Explorer',
    explorerLedgerGrid: 'System Ledger',
    explorerRecordsGrid: 'Records',
    explorerCosmicGrid: 'Cosmic Events',
    fleetLayoutGrid: 'Fleet',
    routePlotterLayoutGrid: 'Galaxy Plotter',
    cmdrLayoutGrid: 'CMDR Profile',
    utilityLayoutGrid: 'Utility'
};

// Panel visual archetypes for Smart Bento-grid placement
const SMART_PANEL_PROFILES = {
    // Dashboard panels
    panelStatus: { type: 'compact', weightH: 1.06, weightW: 0.96, priority: 1 },
    panelVariometer: { type: 'compact', weightH: 0.90, weightW: 0.94, priority: 2 },
    panelLaw: { type: 'compact', weightH: 0.84, weightW: 0.94, priority: 3 },
    panelNav: { type: 'tall', weightH: 1.38, weightW: 1.05, priority: 5, heroRank: 2 },
    panelMiniExplorer: { type: 'wide', weightH: 1.28, weightW: 1.34, priority: 6, heroRank: 1 },
    panelOrrery: { type: 'wide', weightH: 1.26, weightW: 1.34, priority: 7, heroRank: 1 },
    panelExobio: { type: 'wide', weightH: 1.22, weightW: 1.20, priority: 8, heroRank: 2 },
    panelCargo: { type: 'tall', weightH: 1.28, weightW: 1.05, priority: 9, heroRank: 3 },
    panelTarget: { type: 'tall', weightH: 1.12, weightW: 1.00, priority: 10, heroRank: 4 },
    panelComms: { type: 'wide', weightH: 1.05, weightW: 1.18, priority: 11, heroRank: 5 },
    panelMiniHge: { type: 'wide', weightH: 0.92, weightW: 1.08, priority: 12, heroRank: 6 },
    panelMining: { type: 'wide', weightH: 1.12, weightW: 1.18, priority: 13, heroRank: 4 },
    panelHauling: { type: 'wide', weightH: 1.08, weightW: 1.16, priority: 13.5, heroRank: 4 },
    panelTradeRoute: { type: 'wide', weightH: 1.08, weightW: 1.14, priority: 13.8, heroRank: 4 },
    panelMissions: { type: 'wide', weightH: 1.16, weightW: 1.24, priority: 14, heroRank: 3 },
    panelPassengers: { type: 'wide', weightH: 1.08, weightW: 1.16, priority: 15, heroRank: 4 },

    // Explorer / Ledger / Records / Cosmic / CMDR / Utility panels
    expPanelBodies: { type: 'wide', weightH: 1.18, weightW: 1.50, priority: 1, heroRank: 1 },
    expPanelOrrery: { type: 'wide', weightH: 1.12, weightW: 1.42, priority: 2, heroRank: 2 },
    expPanelBodyInfo: { type: 'tall', weightH: 1.00, weightW: 1.00, priority: 3 },
    expPanelIntel: { type: 'tall', weightH: 1.08, weightW: 1.00, priority: 4 },
    ledgerPanelOrrery: { type: 'wide', weightH: 1.12, weightW: 1.32, priority: 3, heroRank: 2 },
    recPanelExtremes: { type: 'tall', weightH: 1.45, weightW: 1.25, priority: 1, heroRank: 1 },
    recPanelOrrery: { type: 'wide', weightH: 1.04, weightW: 1.20, priority: 2, heroRank: 2 },
    recPanelInfo: { type: 'tall', weightH: 1.16, weightW: 1.18, priority: 3, heroRank: 3 },
    recPanelMilestones: { type: 'wide', weightH: 0.92, weightW: 1.00, priority: 4 },
    recPanelLeaderboards: { type: 'wide', weightH: 1.08, weightW: 1.00, priority: 5 },
    cosPanelList: { type: 'wide', weightH: 1.20, weightW: 1.30, priority: 1, heroRank: 1 },
    cosPanelOrrery: { type: 'wide', weightH: 1.15, weightW: 1.28, priority: 2, heroRank: 2 },
    cosPanelTelemetry: { type: 'tall', weightH: 1.22, weightW: 1.02, priority: 3 },
    cmdrPanelIdentity: { type: 'compact', weightH: 0.95, weightW: 1.05, priority: 1 },
    cmdrPanelRanks: { type: 'compact', weightH: 0.95, weightW: 1.05, priority: 2 },
    cmdrPanelEngineers: { type: 'tall', weightH: 1.40, weightW: 0.95, priority: 3, heroRank: 2 },
    cmdrPanelStats: { type: 'wide', weightH: 1.08, weightW: 1.35, priority: 4, heroRank: 1 },
    rpPanelConfig: { type: 'tall', weightH: 1.00, weightW: 0.72, priority: 1 },
    rpPanelRoute: { type: 'wide', weightH: 1.00, weightW: 1.38, priority: 2, heroRank: 1 },
    utilPanelLinks: { type: 'tall', weightH: 1.00, weightW: 1.00, priority: 1 },
    utilPanelNotes: { type: 'tall', weightH: 1.00, weightW: 1.00, priority: 2 }
};

const SMART_LAYOUT_MODES = [
    { id: 'bento', label: 'SMART BENTO', desc: 'Type-aware Bento grid balancing compact, tall & wide panels' },
    { id: 'focus', label: 'COMMAND FOCUS', desc: 'Primary focus window on the left with balanced support panels on the right' },
    { id: 'horizon', label: 'WIDE HORIZON', desc: 'Compact telemetry strip on top with operational panels below' },
    { id: 'columns', label: 'TACTICAL COLS', desc: 'Operational panels on the left, compact status on the right' }
];

window.SMART_LAYOUT_MODES = SMART_LAYOUT_MODES;

function layEsc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function getSmartPanelProfile(panel) {
    const id = panel && panel.id ? panel.id : '';
    if (SMART_PANEL_PROFILES[id]) return SMART_PANEL_PROFILES[id];
    return { type: 'wide', weightH: 1.0, weightW: 1.0, priority: 50, heroRank: 50 };
}

function getLayoutPageDisplayName(root) {
    if (!root) return 'Page';
    return LAYOUT_ROOT_LABELS[root.id] || 'Page';
}

function getSmartMetaKey(root) {
    const base = getLayoutStorageKey(root);
    return base ? `${base}__smart_meta` : null;
}

function getManualBackupKey(root) {
    const base = getLayoutStorageKey(root);
    return base ? `${base}__manual_backup` : null;
}

function getCustomProfilesKey(root) {
    const base = getLayoutStorageKey(root);
    return base ? `${base}__custom_profiles_v1` : null;
}

function getRootViewportDims(root) {
    const contentArea = document.getElementById('contentArea');
    const rect = root ? root.getBoundingClientRect() : { top: 112 };
    const availW = contentArea ? (contentArea.clientWidth - 24) : (window.innerWidth - 36);
    let w = (root && root.clientWidth > 0) ? root.clientWidth : availW;
    if (availW >= 320 && w > availW + 4) w = availW;
    w = Math.max(320, Math.round(w || 1280));

    // Always bound height by the actual visible viewport below root.top so CSS grid content or minHeight never inflates scaleY
    const topOffset = (rect && rect.top > 0 && rect.top < window.innerHeight - 160) ? rect.top : 112;
    const visibleViewportH = Math.max(320, Math.floor(window.innerHeight - topOffset - 12));
    let h = visibleViewportH;
    if (root && root.classList.contains('custom-layout') && root.clientHeight >= 260 && root.clientHeight <= visibleViewportH + 2) {
        h = root.clientHeight;
    }
    return { width: w, height: Math.round(h) };
}
window.getRootViewportDims = getRootViewportDims;

// Proportionally scale saved panel positions from their original base resolution to the current viewport
function applyScaledPositionsToRoot(root, savedPositions) {
    if (!root || !savedPositions || typeof savedPositions !== 'object') return false;

    // Switch to custom-layout & clear any stale minHeight BEFORE measuring viewport so CSS grid rows cannot inflate cur.height!
    root.classList.add('custom-layout');
    root.style.minHeight = '';
    root.style.height = '';

    const cur = getRootViewportDims(root);
    const meta = savedPositions._meta && typeof savedPositions._meta === 'object' ? savedPositions._meta : null;

    let baseW = meta && Number(meta.baseW) >= 260 ? Number(meta.baseW) : 0;
    let baseH = meta && Number(meta.baseH) >= 200 ? Number(meta.baseH) : 0;

    // Measure actual bounding box of visible saved panels so corrupted/too-small baseW/baseH never blows up panels on reload
    let maxR = 0, maxB = 0;
    const visibleIds = new Set(
        getEditablePanels(root)
            .filter(p => p.id && !p.classList.contains('widget-hidden'))
            .map(p => p.id)
    );
    Object.entries(savedPositions).forEach(([k, pos]) => {
        if (k === '_meta' || !pos || typeof pos !== 'object') return;
        if (visibleIds.size > 0 && !visibleIds.has(k)) return;
        const r = (Number(pos.left) || 0) + (Number(pos.width) || 0);
        const b = (Number(pos.top) || 0) + (Number(pos.height) || 0);
        if (r > maxR) maxR = r;
        if (b > maxB) maxB = b;
    });

    if (!baseW && maxR > cur.width + 8) baseW = maxR;
    if (!baseH && isStrictFullscreenRoot(root) && maxB > cur.height + 8) baseH = maxB;
    if (baseW > 0 && maxR > baseW + 12) baseW = maxR;
    if (baseH > 0 && maxB > baseH + 12) baseH = maxB;

    // Keep exact 1:1 pixel fidelity on same monitor (<= 16px chrome variance); only shrink when panels actually overflow or scale up on genuine resolution changes (> 40px)
    let scaleX = 1;
    if (baseW >= 260) {
        if (maxR > cur.width + 8 || cur.width < baseW - 16) {
            scaleX = cur.width / Math.max(baseW, maxR || baseW);
        } else if (cur.width - baseW > 40) {
            scaleX = cur.width / baseW;
        }
    }
    let scaleY = 1;
    if (baseH >= 200) {
        if ((isStrictFullscreenRoot(root) && maxB > cur.height + 8) || cur.height < baseH - 16) {
            scaleY = cur.height / Math.max(baseH, maxB || baseH);
        } else if (cur.height - baseH > 40) {
            scaleY = cur.height / baseH;
        }
    }

    // Legacy ID fallback mapping when loading older layouts
    const resolveSavedPos = (panelId) => {
        if (savedPositions[panelId]) return savedPositions[panelId];
        if (panelId === 'panelExobio' && savedPositions.panelSurfaceSrv) return savedPositions.panelSurfaceSrv;
        if ((panelId === 'panelMining' || panelId === 'panelHauling') && savedPositions.panelMiningTrade) return savedPositions.panelMiningTrade;
        return null;
    };
    getEditablePanels(root).forEach(panel => {
        if (!panel.id || panel.classList.contains('widget-hidden')) return;
        const pos = resolveSavedPos(panel.id);
        if (pos && Number(pos.width) > 40 && Number(pos.height) > 40) {
            const left = Math.max(0, Math.round((Number(pos.left) || 0) * scaleX));
            const top = Math.max(0, Math.round((Number(pos.top) || 0) * scaleY));
            const width = Math.max(200, Math.round((Number(pos.width) || 300) * scaleX));
            const height = Math.max(115, Math.round((Number(pos.height) || 220) * scaleY));
            panel.style.left = `${left}px`;
            panel.style.top = `${top}px`;
            panel.style.width = `${width}px`;
            panel.style.height = `${height}px`;
            clampPanelIntoViewport(root, panel);
        } else {
            panel.style.width = '';
            panel.style.height = '';
        }
    });

    placeUnpositionedCustomPanels(root);
    updateEditableRootBounds(root);
    return true;
}
window.applyScaledPositionsToRoot = applyScaledPositionsToRoot;

function loadSmartLayoutMeta(root) {
    const k = getSmartMetaKey(root);
    if (!k) return { modeIdx: 0, autoManaged: false, activeProfileSlot: null };
    try {
        const raw = JSON.parse(localStorage.getItem(k));
        if (raw && typeof raw === 'object') {
            return {
                modeIdx: Math.max(0, Math.min(SMART_LAYOUT_MODES.length - 1, Number(raw.modeIdx || 0))),
                autoManaged: !!raw.autoManaged,
                activeProfileSlot: raw.activeProfileSlot || null
            };
        }
    } catch (e) {}
    return { modeIdx: 0, autoManaged: false, activeProfileSlot: null };
}

function saveSmartLayoutMeta(root, meta) {
    const k = getSmartMetaKey(root);
    if (!k) return;
    try {
        localStorage.setItem(k, JSON.stringify({
            modeIdx: Math.max(0, Math.min(SMART_LAYOUT_MODES.length - 1, Number(meta?.modeIdx || 0))),
            autoManaged: !!meta?.autoManaged,
            activeProfileSlot: meta?.activeProfileSlot || null
        }));
    } catch (e) {}
}

function loadCustomWindowProfiles(root) {
    const k = getCustomProfilesKey(root);
    if (!k) return {};
    try {
        const raw = JSON.parse(localStorage.getItem(k));
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    } catch (e) {}
    return {};
}

function saveCustomWindowProfiles(root, profilesMap) {
    const k = getCustomProfilesKey(root);
    if (!k) return;
    try {
        localStorage.setItem(k, JSON.stringify(profilesMap || {}));
    } catch (e) {}
}

function backupManualLayoutIfCustom(root) {
    if (!root || !root.classList.contains('custom-layout')) return;
    const meta = loadSmartLayoutMeta(root);
    if (meta.autoManaged) return;
    const key = getLayoutStorageKey(root);
    const backupKey = getManualBackupKey(root);
    if (!key || !backupKey) return;
    const current = getSavedPageLayout(key);
    if (current && Object.keys(current).length > 0) {
        try {
            localStorage.setItem(backupKey, JSON.stringify(current));
        } catch (e) {}
    }
}

function hasManualLayoutBackup(rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return false;
    const backupKey = getManualBackupKey(root);
    if (!backupKey) return false;
    const b = getSavedPageLayout(backupKey);
    return !!(b && Object.keys(b).length > 0);
}
window.hasManualLayoutBackup = hasManualLayoutBackup;

function restoreManualLayout(rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return false;
    const key = getLayoutStorageKey(root);
    const backupKey = getManualBackupKey(root);
    if (!key || !backupKey) return false;
    const backup = getSavedPageLayout(backupKey);
    if (!backup) return false;

    localStorage.setItem(key, JSON.stringify(backup));
    saveSmartLayoutMeta(root, { modeIdx: 0, autoManaged: false, activeProfileSlot: null });
    applySavedPageLayout(root);
    updateAutoArrangeButtonVisual(root);
    if (typeof window.updateDashboardSmartLayoutBadge === 'function') {
        window.updateDashboardSmartLayoutBadge();
    }
    refreshAutoArrangeModalIfOpen();
    return true;
}
window.restoreManualLayout = restoreManualLayout;

function isSmartAutoArrangeOnToggleEnabled() {
    return false;
}
window.isSmartAutoArrangeOnToggleEnabled = isSmartAutoArrangeOnToggleEnabled;

function setSmartAutoArrangeOnToggle(enabled) {
    try {
        localStorage.setItem('ed_smart_auto_arrange_toggle', enabled ? '1' : '0');
    } catch (e) {}
}
window.setSmartAutoArrangeOnToggle = setSmartAutoArrangeOnToggle;

function getActiveSmartModeLabel(rootId = null) {
    const targetId = rootId || activeLayoutRootId || 'liveDashboardGrid';
    const root = document.getElementById(targetId);
    if (!root) return 'DEFAULT GRID';
    const meta = loadSmartLayoutMeta(root);
    if (!root.classList.contains('custom-layout')) return 'DEFAULT GRID';
    if (meta.activeProfileSlot) {
        return `Custom ${getLayoutPageDisplayName(root)} Profile ${meta.activeProfileSlot}`;
    }
    if (!meta.autoManaged) return 'CUSTOM (SCALED)';
    return (SMART_LAYOUT_MODES[meta.modeIdx] || SMART_LAYOUT_MODES[0]).label;
}
window.getActiveSmartModeLabel = getActiveSmartModeLabel;

function updateAutoArrangeButtonVisual(root) {
    const btnArr = document.getElementById('btnAutoArrange');
    if (!btnArr) return;
    const label = root ? getActiveSmartModeLabel(root.id) : 'DEFAULT GRID';
    btnArr.innerText = '⊞ AUTO-ARRANGE';
    btnArr.title = `Open Window Arrangement & Custom Profiles (Active: ${label})`;
}

function syncHeaderLayoutButtons(canEdit) {
    const btnEdit = document.getElementById('btnEditLayout');
    const btnReset = document.getElementById('btnResetLayout');
    const btnArr = document.getElementById('btnAutoArrange');
    if (!btnEdit) return;

    if (canEdit) {
        btnEdit.style.display = 'inline-block';
        btnEdit.classList.add('btn-outline');
        btnEdit.innerText = 'EDIT LAYOUT';
        if (btnReset) btnReset.style.display = 'none';
        if (btnArr) {
            btnArr.style.display = 'none';
        }
    } else {
        btnEdit.style.display = 'none';
        if (btnReset) btnReset.style.display = 'none';
        if (btnArr) btnArr.style.display = 'none';
    }
}

function resetActiveLayoutState() {
    isLayoutEditMode = false;
    activeLayoutRootId = null;
    _activeDragAction = null;
    syncHeaderLayoutButtons(false);
}

function getLayoutStorageKey(root) {
    if (!root) return null;
    const base = root.dataset.layoutKey || (root.id === 'liveDashboardGrid' ? 'ed_dash_layout' : `ed_layout_${root.id}`);
    return ED_POPOUT_MODE ? `${base}_popout` : base;
}

function getSavedPageLayout(storageKey) {
    if (!storageKey) return null;
    try {
        const raw = JSON.parse(localStorage.getItem(storageKey));
        if (raw && typeof raw === 'object' && Object.keys(raw).length > 0) return raw;
    } catch (e) {}
    return null;
}

function getEditablePanels(root) {
    if (!root) return [];
    const direct = root.querySelectorAll(':scope > .layout-panel, :scope > .hud-panel');
    if (direct.length > 0) return Array.from(direct);
    return Array.from(root.querySelectorAll('.layout-panel, .hud-panel'));
}

function isStrictFullscreenRoot(root) {
    return !!root && STRICT_FULLSCREEN_ROOTS.includes(root.id);
}

function updateEditableRootBounds(root) {
    if (!root || !root.classList.contains('custom-layout')) return;

    if (isStrictFullscreenRoot(root)) {
        root.style.height = '';
        root.style.minHeight = '';
        return;
    }

    let maxBottom = 0;
    getEditablePanels(root).forEach(panel => {
        if (panel.classList.contains('widget-hidden')) return;
        const bottom = (parseInt(panel.style.top, 10) || 0) + (parseInt(panel.style.height, 10) || panel.offsetHeight) + 2;
        if (bottom > maxBottom) maxBottom = bottom;
    });
    if (maxBottom > root.clientHeight + 4) {
        root.style.minHeight = `${maxBottom}px`;
    } else {
        root.style.minHeight = '';
    }
}

function clampPanelIntoViewport(root, panel) {
    if (!root || !panel) return;
    const dims = getRootViewportDims(root);
    const maxW = dims.width;
    const maxH = dims.height;
    if (maxW < 260) return;

    let w = parseInt(panel.style.width, 10) || panel.offsetWidth;
    let h = parseInt(panel.style.height, 10) || panel.offsetHeight;
    let left = parseInt(panel.style.left, 10) || 0;
    let top = parseInt(panel.style.top, 10) || 0;

    w = Math.min(w, maxW);
    left = Math.max(0, Math.min(left, maxW - w));

    if (isStrictFullscreenRoot(root) && maxH >= 180) {
        h = Math.min(h, maxH);
        top = Math.max(0, Math.min(top, maxH - h));
    } else {
        top = Math.max(0, top);
    }

    panel.style.width = `${w}px`;
    panel.style.height = `${h}px`;
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
}

// Ensure any visible panel lacking explicit coordinates inside custom-layout gets clean fallback bounds instead of stacking at (0,0)
function placeUnpositionedCustomPanels(root) {
    if (!root || !root.classList.contains('custom-layout')) return false;
    const panels = getEditablePanels(root);
    let nextBottom = 0;
    const unpositioned = [];

    panels.forEach(p => {
        if (!p.id || p.classList.contains('widget-hidden')) return;
        const curW = parseInt(p.style.width, 10) || 0;
        const curH = parseInt(p.style.height, 10) || 0;
        if (curW >= 120 && curH >= 100) {
            const b = (parseInt(p.style.top, 10) || 0) + curH + 14;
            if (b > nextBottom) nextBottom = b;
        } else {
            unpositioned.push(p);
        }
    });

    if (unpositioned.length === 0) return false;

    const rootW = Math.max(480, root.clientWidth || 1180);
    const rootH = Math.max(320, root.clientHeight || 640);
    const strictFS = isStrictFullscreenRoot(root);
    const cols = rootW >= 1120 ? 3 : 2;
    const colW = Math.max(260, Math.min(400, Math.floor((rootW - (cols - 1) * 14) / cols)));

    unpositioned.forEach((p, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const w = colW;
        const h = 245;
        const left = col * (colW + 14);
        let top = nextBottom + row * (h + 14);
        if (strictFS) {
            top = Math.max(0, Math.min(top, Math.max(0, rootH - h)));
        }
        p.style.left = `${left}px`;
        p.style.top = `${top}px`;
        p.style.width = `${w}px`;
        p.style.height = `${h}px`;
        clampPanelIntoViewport(root, p);
    });

    updateEditableRootBounds(root);
    return true;
}
window.placeUnpositionedCustomPanels = placeUnpositionedCustomPanels;

function reclampActiveLayoutOnResize() {
    if (!activeLayoutRootId || isLayoutEditMode) return;
    if (window.innerWidth < 360 || window.innerHeight < 260) return;
    const root = document.getElementById(activeLayoutRootId);
    if (!root || !root.classList.contains('custom-layout') || root.style.display === 'none') return;

    const meta = loadSmartLayoutMeta(root);
    if (meta.autoManaged) {
        // Never mark built-in Flight Modes as customized purely because of a window resize
        applySmartLayoutToRoot(root, meta.modeIdx, { save: true, silent: true, skipFlightModeSync: true });
        return;
    }

    // Re-apply canonical saved positions proportionally to the new resolution without mutating baseW/baseH!
    const key = getLayoutStorageKey(root);
    const saved = getSavedPageLayout(key);
    if (saved) {
        applyScaledPositionsToRoot(root, saved);
    } else {
        getEditablePanels(root).forEach(panel => {
            if (panel.classList.contains('widget-hidden')) return;
            clampPanelIntoViewport(root, panel);
        });
        updateEditableRootBounds(root);
    }

    if (window.edOrreryInstances) {
        requestAnimationFrame(() => {
            Object.values(window.edOrreryInstances).forEach(inst => {
                if (inst && typeof inst.resize === 'function') inst.resize();
            });
        });
    }
}

if (!window._edLayoutResizeBound) {
    window._edLayoutResizeBound = true;
    window.addEventListener('resize', () => {
        if (_layoutResizeTimer) clearTimeout(_layoutResizeTimer);
        _layoutResizeTimer = setTimeout(reclampActiveLayoutOnResize, 120);
    });
    document.addEventListener('fullscreenchange', () => {
        if (_layoutResizeTimer) clearTimeout(_layoutResizeTimer);
        _layoutResizeTimer = setTimeout(reclampActiveLayoutOnResize, 160);
    });
}

// =========================================================================
// SMART BENTO-GRID GEOMETRY SOLVER (EXACT PIXEL PARTITIONING, ZERO OVERLAP)
// =========================================================================
function splitRectHorizontal(rect, weights, gap) {
    const count = weights.length;
    if (count <= 0) return [];
    if (count === 1) return [{ ...rect }];

    const totalGap = gap * (count - 1);
    const availW = Math.max(count * 120, rect.width - totalGap);
    const sumW = weights.reduce((a, b) => a + Math.max(0.2, Number(b || 1)), 0);
    const out = [];
    let curX = rect.left;

    for (let i = 0; i < count; i++) {
        const isLast = i === count - 1;
        const w = isLast
            ? Math.max(120, (rect.left + rect.width) - curX)
            : Math.round((availW * Math.max(0.2, Number(weights[i] || 1))) / sumW);
        out.push({ left: curX, top: rect.top, width: w, height: rect.height });
        curX += w + gap;
    }
    return out;
}

function splitRectVertical(rect, weights, gap) {
    const count = weights.length;
    if (count <= 0) return [];
    if (count === 1) return [{ ...rect }];

    const totalGap = gap * (count - 1);
    const availH = Math.max(count * 100, rect.height - totalGap);
    const sumH = weights.reduce((a, b) => a + Math.max(0.2, Number(b || 1)), 0);
    const out = [];
    let curY = rect.top;

    for (let i = 0; i < count; i++) {
        const isLast = i === count - 1;
        const h = isLast
            ? Math.max(100, (rect.top + rect.height) - curY)
            : Math.round((availH * Math.max(0.2, Number(weights[i] || 1))) / sumH);
        out.push({ left: rect.left, top: curY, width: rect.width, height: h });
        curY += h + gap;
    }
    return out;
}

function placeColumnsWithWeights(bounds, cols, gap) {
    const nonEmptyCols = cols.filter(c => Array.isArray(c) && c.length > 0);
    if (nonEmptyCols.length === 0) return [];

    const colWeights = nonEmptyCols.map(col => {
        const avgW = col.reduce((s, p) => s + getSmartPanelProfile(p).weightW, 0) / col.length;
        const hasWide = col.some(p => getSmartPanelProfile(p).type === 'wide');
        const allCompact = col.every(p => getSmartPanelProfile(p).type === 'compact');
        let w = avgW;
        if (hasWide) w *= 1.08;
        if (allCompact && nonEmptyCols.length >= 3) w *= 0.86;
        return Math.max(0.7, w);
    });

    const colRects = splitRectHorizontal(bounds, colWeights, gap);
    const placements = [];

    nonEmptyCols.forEach((col, cIdx) => {
        const rowWeights = col.map(p => getSmartPanelProfile(p).weightH);
        const cellRects = splitRectVertical(colRects[cIdx], rowWeights, gap);
        col.forEach((panel, rIdx) => {
            placements.push({ panel, rect: cellRects[rIdx] });
        });
    });

    return placements;
}

function placeRowsWithWeights(bounds, rows, gap) {
    const nonEmptyRows = rows.filter(r => Array.isArray(r) && r.length > 0);
    if (nonEmptyRows.length === 0) return [];

    const rowWeights = nonEmptyRows.map(row => {
        const maxH = row.reduce((m, p) => Math.max(m, getSmartPanelProfile(p).weightH), 0.7);
        const allCompact = row.every(p => getSmartPanelProfile(p).type === 'compact');
        return allCompact ? Math.min(0.78, maxH) : maxH;
    });

    const rowRects = splitRectVertical(bounds, rowWeights, gap);
    const placements = [];

    nonEmptyRows.forEach((row, rIdx) => {
        const colWeights = row.map(p => getSmartPanelProfile(p).weightW);
        const cellRects = splitRectHorizontal(rowRects[rIdx], colWeights, gap);
        row.forEach((panel, cIdx) => {
            placements.push({ panel, rect: cellRects[cIdx] });
        });
    });

    return placements;
}

function computeModeSmartBento(panels, bounds, gap) {
    const n = panels.length;
    const sorted = panels.slice().sort((a, b) => getSmartPanelProfile(a).priority - getSmartPanelProfile(b).priority);
    const compacts = sorted.filter(p => getSmartPanelProfile(p).type === 'compact');
    const talls = sorted.filter(p => getSmartPanelProfile(p).type === 'tall');
    const wides = sorted.filter(p => getSmartPanelProfile(p).type === 'wide');

    if (n === 1) return [{ panel: sorted[0], rect: { ...bounds } }];
    if (n === 2) {
        const rects = splitRectHorizontal(bounds, sorted.map(p => getSmartPanelProfile(p).weightW), gap);
        return sorted.map((panel, i) => ({ panel, rect: rects[i] }));
    }
    if (n === 3) {
        const leftPrimary = talls[0] || wides[0] || sorted[0];
        const rest = sorted.filter(p => p !== leftPrimary);
        return placeColumnsWithWeights(bounds, [[leftPrimary], rest], gap);
    }
    if (n === 4) {
        if (wides.length >= 2 && talls.length >= 2) {
            return placeColumnsWithWeights(bounds, [wides.slice(0, 2), talls.slice(0, 2)], gap);
        }
        if (talls.length >= 1 && (wides.length >= 1 || compacts.length >= 2)) {
            const leftTall = talls[0];
            const rem = sorted.filter(p => p !== leftTall);
            const bottomWide = rem.find(p => getSmartPanelProfile(p).type === 'wide') || rem[rem.length - 1];
            const topTwo = rem.filter(p => p !== bottomWide);

            const [leftRect, rightRect] = splitRectHorizontal(bounds, [0.36, 0.64], gap);
            const [topRect, botRect] = splitRectVertical(rightRect, [0.46, 0.54], gap);
            const topCols = splitRectHorizontal(topRect, topTwo.map(p => getSmartPanelProfile(p).weightW), gap);

            return [
                { panel: leftTall, rect: leftRect },
                { panel: topTwo[0], rect: topCols[0] },
                { panel: topTwo[1], rect: topCols[1] },
                { panel: bottomWide, rect: botRect }
            ];
        }
        return placeRowsWithWeights(bounds, [sorted.slice(0, 2), sorted.slice(2, 4)], gap);
    }
    if (n === 5) {
        const primary = talls[0] || wides[0] || sorted[2];
        const rem = sorted.filter(p => p !== primary);
        return placeColumnsWithWeights(bounds, [rem.slice(0, 2), [primary], rem.slice(2)], gap);
    }
    if (n === 6 || n === 7 || n === 8) {
        const col1 = [], col2 = [], col3 = [];
        const used = new Set();
        const take = (arr, target, limit) => {
            for (const p of arr) {
                if (target.length >= limit) break;
                if (!used.has(p)) { target.push(p); used.add(p); }
            }
        };
        const lim1 = n === 6 ? 2 : 3;
        const lim2 = 2;
        const lim3 = n === 8 ? 3 : 2;
        take(compacts, col1, lim1);
        if (n === 8) { take(wides, col2, 1); take(talls, col2, lim2); }
        else { take(talls, col2, 1); take(wides, col2, lim2); }
        take(talls, col3, lim3);
        take(wides, col3, lim3);
        take(sorted, col1, lim1);
        take(sorted, col2, lim2);
        take(sorted, col3, lim3);
        return placeColumnsWithWeights(bounds, [col1, col2, col3], gap);
    }

    const numCols = (n >= 10 && bounds.width >= 1700) ? 4 : 3;
    const cols = Array.from({ length: numCols }, () => []);
    const ordered = [...compacts, ...talls, ...wides];
    ordered.forEach((p, idx) => {
        cols[Math.floor((idx * numCols) / ordered.length)].push(p);
    });
    return placeColumnsWithWeights(bounds, cols, gap);
}

function computeModeCommandFocus(panels, bounds, gap) {
    const n = panels.length;
    if (n === 1) return [{ panel: panels[0], rect: { ...bounds } }];
    if (n === 2) {
        const sorted = panels.slice().sort((a, b) => getSmartPanelProfile(a).priority - getSmartPanelProfile(b).priority);
        const rects = splitRectHorizontal(bounds, [0.5, 0.5], gap);
        return [{ panel: sorted[0], rect: rects[0] }, { panel: sorted[1], rect: rects[1] }];
    }

    const byFocus = panels.slice().sort((a, b) => {
        const pa = getSmartPanelProfile(a);
        const pb = getSmartPanelProfile(b);
        return (pa.heroRank ?? 99) - (pb.heroRank ?? 99) || pa.priority - pb.priority;
    });

    const primary = byFocus[0];
    const rest = panels.filter(p => p !== primary).sort((a, b) => getSmartPanelProfile(a).priority - getSmartPanelProfile(b).priority);

    const focusShare = n <= 4 ? 0.50 : (n <= 6 ? 0.42 : 0.36);
    const [leftRect, rightRect] = splitRectHorizontal(bounds, [focusShare, 1 - focusShare], gap);

    let leftPlacements = [];
    let rightPanels = rest;
    if (n >= 7) {
        const underPrimary = rest.find(p => getSmartPanelProfile(p).type === 'compact') || rest[0];
        rightPanels = rest.filter(p => p !== underPrimary);
        const [primaryRect, subRect] = splitRectVertical(leftRect, [0.68, 0.32], gap);
        leftPlacements = [
            { panel: primary, rect: primaryRect },
            { panel: underPrimary, rect: subRect }
        ];
    } else {
        leftPlacements = [{ panel: primary, rect: leftRect }];
    }

    const rCols = rightPanels.length <= 2 ? 1 : 2;
    const cols = Array.from({ length: rCols }, () => []);
    rightPanels.forEach((p, i) => cols[i % rCols].push(p));

    return [...leftPlacements, ...placeColumnsWithWeights(rightRect, cols, gap)];
}

function computeModeWideHorizon(panels, bounds, gap) {
    const n = panels.length;
    if (n === 1) return [{ panel: panels[0], rect: { ...bounds } }];
    if (n === 2) {
        const sorted = panels.slice().sort((a, b) => getSmartPanelProfile(a).priority - getSmartPanelProfile(b).priority);
        const rects = splitRectVertical(bounds, sorted.map(p => getSmartPanelProfile(p).weightH), gap);
        return sorted.map((panel, i) => ({ panel, rect: rects[i] }));
    }

    const sorted = panels.slice().sort((a, b) => getSmartPanelProfile(a).priority - getSmartPanelProfile(b).priority);
    const compacts = sorted.filter(p => getSmartPanelProfile(p).type === 'compact');
    const others = sorted.filter(p => getSmartPanelProfile(p).type !== 'compact');

    const topCount = n <= 4 ? Math.min(2, Math.max(1, compacts.length)) : (n <= 7 ? 3 : 4);
    const topRow = [...compacts, ...others].slice(0, topCount);
    const bottomPanels = sorted.filter(p => !topRow.includes(p));

    const topShare = topRow.every(p => getSmartPanelProfile(p).type === 'compact')
        ? (bottomPanels.length <= 3 ? 0.32 : 0.28)
        : (bottomPanels.length <= 3 ? 0.42 : 0.35);

    const [topRect, bottomRect] = splitRectVertical(bounds, [topShare, 1 - topShare], gap);
    const topRects = splitRectHorizontal(topRect, topRow.map(p => getSmartPanelProfile(p).weightW), gap);
    const topPlacements = topRow.map((panel, i) => ({ panel, rect: topRects[i] }));

    if (bottomPanels.length <= 3) {
        const botRects = splitRectHorizontal(bottomRect, bottomPanels.map(p => getSmartPanelProfile(p).weightW), gap);
        return [...topPlacements, ...bottomPanels.map((panel, i) => ({ panel, rect: botRects[i] }))];
    }

    const mid = Math.ceil(bottomPanels.length / 2);
    const botRows = [bottomPanels.slice(0, mid), bottomPanels.slice(mid)];
    return [...topPlacements, ...placeRowsWithWeights(bottomRect, botRows, gap)];
}

function computeModeTacticalColumns(panels, bounds, gap) {
    const n = panels.length;
    if (n === 1) return [{ panel: panels[0], rect: { ...bounds } }];

    const sorted = panels.slice().sort((a, b) => {
        const pa = getSmartPanelProfile(a);
        const pb = getSmartPanelProfile(b);
        const rank = (t) => (t === 'wide' ? 0 : (t === 'tall' ? 1 : 2));
        return rank(pa.type) - rank(pb.type) || pa.priority - pb.priority;
    });

    if (n === 2) {
        const byPrio = panels.slice().sort((a, b) => getSmartPanelProfile(a).priority - getSmartPanelProfile(b).priority);
        const rects = splitRectHorizontal(bounds, [0.42, 0.58], gap);
        return [{ panel: byPrio[1], rect: rects[0] }, { panel: byPrio[0], rect: rects[1] }];
    }
    if (n === 3) {
        const byFocus = panels.slice().sort((a, b) => (getSmartPanelProfile(a).heroRank ?? 99) - (getSmartPanelProfile(b).heroRank ?? 99) || getSmartPanelProfile(a).priority - getSmartPanelProfile(b).priority);
        const primary = byFocus[0];
        const rest = panels.filter(p => p !== primary);
        return placeColumnsWithWeights(bounds, [rest, [primary]], gap);
    }

    const numCols = n <= 4 ? 2 : (n >= 8 && bounds.width >= 1360 ? 4 : 3);
    const cols = Array.from({ length: numCols }, () => []);
    const basePerCol = Math.floor(n / numCols);
    const extra = n % numCols;
    const capacities = Array.from({ length: numCols }, (_, i) => basePerCol + (i >= (numCols - extra) ? 1 : 0));

    let cursor = 0;
    for (let c = 0; c < numCols; c++) {
        for (let k = 0; k < capacities[c] && cursor < sorted.length; k++) {
            cols[c].push(sorted[cursor++]);
        }
    }

    return placeColumnsWithWeights(bounds, cols, gap);
}

function computeSmartBentoPlacements(root, modeIdx = 0) {
    const visible = getEditablePanels(root).filter(p => p.id && !p.classList.contains('widget-hidden'));
    if (visible.length === 0) return [];

    const gap = 10;
    const dims = getRootViewportDims(root);
    const W = Math.max(480, dims.width);
    const H = Math.max(320, dims.height);

    const minRowH = visible.length >= 7 ? 155 : 185;
    const estRows = visible.length >= 7 ? 3 : (visible.length >= 3 ? 2 : 1);
    const effectiveH = isStrictFullscreenRoot(root) ? H : Math.max(H, estRows * minRowH + (estRows - 1) * gap);

    const bounds = { left: 0, top: 0, width: W, height: effectiveH };
    const idx = ((Number(modeIdx) || 0) % SMART_LAYOUT_MODES.length + SMART_LAYOUT_MODES.length) % SMART_LAYOUT_MODES.length;

    if (idx === 1) return computeModeCommandFocus(visible, bounds, gap);
    if (idx === 2) return computeModeWideHorizon(visible, bounds, gap);
    if (idx === 3) return computeModeTacticalColumns(visible, bounds, gap);
    return computeModeSmartBento(visible, bounds, gap);
}

function applySmartLayoutToRoot(root, modeIdx = 0, options = {}) {
    if (!root || root.style.display === 'none') return false;
    const idx = ((Number(modeIdx) || 0) % SMART_LAYOUT_MODES.length + SMART_LAYOUT_MODES.length) % SMART_LAYOUT_MODES.length;

    if (options.save !== false) {
        backupManualLayoutIfCustom(root);
    }

    root.classList.add('custom-layout');
    const placements = computeSmartBentoPlacements(root, idx);
    if (placements.length === 0) return false;

    placements.forEach(({ panel, rect }) => {
        panel.style.left = `${Math.round(rect.left)}px`;
        panel.style.top = `${Math.round(rect.top)}px`;
        panel.style.width = `${Math.round(rect.width)}px`;
        panel.style.height = `${Math.round(rect.height)}px`;
    });

    updateEditableRootBounds(root);
    saveSmartLayoutMeta(root, { modeIdx: idx, autoManaged: true, activeProfileSlot: null });

    if (options.save !== false) {
        saveCurrentPageLayout(root, {
            preserveAutoManaged: true,
            skipFlightModeSync: !!options.skipFlightModeSync
        });
    }

    updateAutoArrangeButtonVisual(root);
    if (typeof window.updateDashboardSmartLayoutBadge === 'function') {
        window.updateDashboardSmartLayoutBadge();
    }
    refreshAutoArrangeModalIfOpen();
    return true;
}

function resolveTargetLayoutRoot(rootId = null) {
    const id = rootId || activeLayoutRootId || (window.currentActiveView === 'dashboard' ? 'liveDashboardGrid' : null);
    if (id) {
        const el = document.getElementById(id);
        if (el && el.style.display !== 'none') return el;
    }
    const fallback = document.querySelector('#contentArea .editable-layout-root');
    if (fallback && fallback.style.display !== 'none') return fallback;
    return null;
}

function autoArrangeActiveLayout(options = {}) {
    const root = resolveTargetLayoutRoot(options.rootId || null);
    if (!root) return false;
    const meta = loadSmartLayoutMeta(root);
    const modeIdx = options.modeIdx !== undefined
        ? options.modeIdx
        : (options.keepMode ? meta.modeIdx : 0);
    return applySmartLayoutToRoot(root, modeIdx, {
        save: true,
        skipFlightModeSync: !!options.skipFlightModeSync
    });
}
window.autoArrangeActiveLayout = autoArrangeActiveLayout;

function applySmartPresetByIndex(modeIdx, rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return false;
    return applySmartLayoutToRoot(root, modeIdx, { save: true });
}
window.applySmartPresetByIndex = applySmartPresetByIndex;

function cycleAutoArrangeActiveLayout(rootId = null) {
    openAutoArrangeModal(rootId);
}
window.cycleAutoArrangeActiveLayout = cycleAutoArrangeActiveLayout;

function shuffleActiveLayout(rootId = null) {
    openAutoArrangeModal(rootId);
}
window.shuffleActiveLayout = shuffleActiveLayout;

// =========================================================================
// CUSTOM WINDOW PROFILES (MAX 5 SLOTS PER PAGE: SAVE / LOAD / OVERWRITE / DELETE)
// =========================================================================
function captureCurrentRootLayoutSnapshot(root) {
    if (!root) return null;
    const rootRect = root.getBoundingClientRect();
    const dims = getRootViewportDims(root);
    const isCustom = root.classList.contains('custom-layout');
    const positions = {
        _meta: { baseW: dims.width, baseH: dims.height }
    };
    let visibleCount = 0;

    getEditablePanels(root).forEach(panel => {
        if (!panel.id || panel.classList.contains('widget-hidden')) return;
        visibleCount++;
        if (isCustom && panel.style.width) {
            positions[panel.id] = {
                left: parseInt(panel.style.left, 10) || 0,
                top: parseInt(panel.style.top, 10) || 0,
                width: parseInt(panel.style.width, 10) || panel.offsetWidth,
                height: parseInt(panel.style.height, 10) || panel.offsetHeight
            };
        } else {
            const r = panel.getBoundingClientRect();
            positions[panel.id] = {
                left: Math.round(r.left - rootRect.left),
                top: Math.round(r.top - rootRect.top),
                width: Math.round(r.width),
                height: Math.round(r.height)
            };
        }
    });

    const widgetsSnapshot = typeof window.getActivePageWidgetsSnapshot === 'function'
        ? window.getActivePageWidgetsSnapshot(root.id)
        : null;

    return {
        savedAt: new Date().toISOString(),
        visibleCount,
        positions,
        widgets: widgetsSnapshot
    };
}

function saveNewCustomWindowProfile(rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return;

    const profiles = loadCustomWindowProfiles(root);
    let freeSlot = null;
    for (let slot = 1; slot <= MAX_CUSTOM_WINDOW_PROFILES; slot++) {
        if (!profiles[slot]) {
            freeSlot = slot;
            break;
        }
    }

    const pageName = getLayoutPageDisplayName(root);
    if (!freeSlot) {
        if (typeof edAlert === 'function') {
            edAlert(`All ${MAX_CUSTOM_WINDOW_PROFILES} custom profile slots for ${pageName} are in use. Use OVERWRITE or DELETE on an existing slot.`, 'MAX PROFILES REACHED');
        }
        return;
    }

    const snap = captureCurrentRootLayoutSnapshot(root);
    if (!snap) return;

    profiles[freeSlot] = {
        slot: freeSlot,
        name: `Custom ${pageName} Profile ${freeSlot}`,
        ...snap
    };
    saveCustomWindowProfiles(root, profiles);
    saveSmartLayoutMeta(root, { modeIdx: 0, autoManaged: false, activeProfileSlot: freeSlot });
    updateAutoArrangeButtonVisual(root);
    if (typeof window.updateDashboardSmartLayoutBadge === 'function') {
        window.updateDashboardSmartLayoutBadge();
    }
    refreshAutoArrangeModalIfOpen();
}
window.saveNewCustomWindowProfile = saveNewCustomWindowProfile;

function loadCustomWindowProfileSlot(slot, rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return false;
    const profiles = loadCustomWindowProfiles(root);
    const prof = profiles[slot];
    if (!prof || !prof.positions) return false;

    if (prof.widgets && typeof window.applyActivePageWidgetsSnapshot === 'function') {
        window.applyActivePageWidgetsSnapshot(root.id, prof.widgets);
    }

    const key = getLayoutStorageKey(root);
    if (key) {
        localStorage.setItem(key, JSON.stringify(prof.positions));
    }
    saveSmartLayoutMeta(root, { modeIdx: 0, autoManaged: false, activeProfileSlot: Number(slot) });

    applyScaledPositionsToRoot(root, prof.positions);
    updateAutoArrangeButtonVisual(root);

    if (typeof window.updateDashboardSmartLayoutBadge === 'function') {
        window.updateDashboardSmartLayoutBadge();
    }
    refreshAutoArrangeModalIfOpen();
    return true;
}
window.loadCustomWindowProfileSlot = loadCustomWindowProfileSlot;

function overwriteCustomWindowProfileSlot(slot, rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return;
    const pageName = getLayoutPageDisplayName(root);
    const profName = `Custom ${pageName} Profile ${slot}`;
    const existingProfiles = loadCustomWindowProfiles(root);
    const slotExists = !!existingProfiles[slot];

    const doSave = () => {
        const profiles = loadCustomWindowProfiles(root);
        const snap = captureCurrentRootLayoutSnapshot(root);
        if (!snap) return;
        profiles[slot] = {
            slot: Number(slot),
            name: profName,
            ...snap
        };
        saveCustomWindowProfiles(root, profiles);
        saveSmartLayoutMeta(root, { modeIdx: 0, autoManaged: false, activeProfileSlot: Number(slot) });
        updateAutoArrangeButtonVisual(root);
        if (typeof window.updateDashboardSmartLayoutBadge === 'function') {
            window.updateDashboardSmartLayoutBadge();
        }
        refreshAutoArrangeModalIfOpen();
    };

    if (!slotExists) {
        doSave();
        return;
    }

    if (typeof edConfirm === 'function') {
        edConfirm(`Overwrite "${profName}" with your current ${pageName} window layout?`, doSave);
    } else if (confirm(`Overwrite "${profName}"?`)) {
        doSave();
    }
}
window.overwriteCustomWindowProfileSlot = overwriteCustomWindowProfileSlot;

function deleteCustomWindowProfileSlot(slot, rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return;
    const pageName = getLayoutPageDisplayName(root);
    const profName = `Custom ${pageName} Profile ${slot}`;

    const doDelete = () => {
        const profiles = loadCustomWindowProfiles(root);
        delete profiles[slot];
        saveCustomWindowProfiles(root, profiles);

        const meta = loadSmartLayoutMeta(root);
        if (Number(meta.activeProfileSlot) === Number(slot)) {
            saveSmartLayoutMeta(root, { ...meta, activeProfileSlot: null });
        }
        updateAutoArrangeButtonVisual(root);
        if (typeof window.updateDashboardSmartLayoutBadge === 'function') {
            window.updateDashboardSmartLayoutBadge();
        }
        refreshAutoArrangeModalIfOpen();
    };

    if (typeof edConfirm === 'function') {
        edConfirm(`Delete "${profName}" permanently?`, doDelete);
    } else if (confirm(`Delete "${profName}"?`)) {
        doDelete();
    }
}
window.deleteCustomWindowProfileSlot = deleteCustomWindowProfileSlot;

function resetActiveLayoutToDefaultGrid(rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return;
    backupManualLayoutIfCustom(root);
    const key = getLayoutStorageKey(root);
    if (key) localStorage.removeItem(key);
    const metaKey = getSmartMetaKey(root);
    if (metaKey) localStorage.removeItem(metaKey);

    root.classList.remove('custom-layout', 'edit-mode');
    root.style.height = '';
    root.style.minHeight = '';
    getEditablePanels(root).forEach(p => {
        p.style.left = '';
        p.style.top = '';
        p.style.width = '';
        p.style.height = '';
    });
    isLayoutEditMode = false;
    syncHeaderLayoutButtons(true);
    if (typeof window.syncExplorerLiveGridSpans === 'function') {
        window.syncExplorerLiveGridSpans();
    }
    if (typeof window.updateDashboardSmartLayoutBadge === 'function') {
        window.updateDashboardSmartLayoutBadge();
    }
    refreshAutoArrangeModalIfOpen();
}
window.resetActiveLayoutToDefaultGrid = resetActiveLayoutToDefaultGrid;

// =========================================================================
// AUTO-ARRANGE POP-UP MODAL UI
// =========================================================================
function openAutoArrangeModal(rootId = null) {
    const root = resolveTargetLayoutRoot(rootId);
    if (!root) return;

    let overlay = document.getElementById('autoArrangeModalOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'autoArrangeModalOverlay';
        overlay.className = 'holo-overlay';
        overlay.style.zIndex = '3450';
        overlay.style.pointerEvents = 'auto';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeAutoArrangeModal();
        });
        document.body.appendChild(overlay);
    }
    overlay.dataset.targetRootId = root.id;
    overlay.style.display = 'flex';
    renderAutoArrangeModal(root);
}
window.openAutoArrangeModal = openAutoArrangeModal;

function closeAutoArrangeModal() {
    const overlay = document.getElementById('autoArrangeModalOverlay');
    if (overlay) overlay.style.display = 'none';
}
window.closeAutoArrangeModal = closeAutoArrangeModal;

function refreshAutoArrangeModalIfOpen() {
    const overlay = document.getElementById('autoArrangeModalOverlay');
    if (!overlay || overlay.style.display !== 'flex') return;
    const root = resolveTargetLayoutRoot(overlay.dataset.targetRootId || null);
    if (root) renderAutoArrangeModal(root);
}

function fmtProfileSavedTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function renderAutoArrangeModal(root) {
    const overlay = document.getElementById('autoArrangeModalOverlay');
    if (!overlay || !root) return;

    const pageName = getLayoutPageDisplayName(root);
    const meta = loadSmartLayoutMeta(root);
    const isCustom = root.classList.contains('custom-layout');
    const activeLabel = getActiveSmartModeLabel(root.id);
    const profiles = loadCustomWindowProfiles(root);
    const hasManualBk = hasManualLayoutBackup(root.id);

    const usedSlots = [];
    for (let s = 1; s <= MAX_CUSTOM_WINDOW_PROFILES; s++) {
        if (profiles[s]) usedSlots.push(s);
    }
    const isFull = usedSlots.length >= MAX_CUSTOM_WINDOW_PROFILES;

    const presetCardsHtml = SMART_LAYOUT_MODES.map((m, idx) => {
        const isActive = isCustom && meta.autoManaged && meta.modeIdx === idx;
        return `
            <button type="button" onclick="applySmartPresetByIndex(${idx}, '${root.id}')" style="text-align:left; cursor:pointer; padding:9px 11px; background:${isActive ? 'rgba(0, 209, 255, 0.14)' : 'rgba(0,0,0,0.45)'}; border:1px solid ${isActive ? 'var(--ed-highlight)' : 'var(--ed-border)'}; color:#fff; font-family:inherit; transition:0.15s;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">
                    <span style="font-family:monospace; font-size:12px; font-weight:bold; letter-spacing:1.2px; color:${isActive ? 'var(--ed-highlight)' : 'var(--ed-orange)'};">${layEsc(m.label)}</span>
                    ${isActive ? `<span class="ed-badge ok" style="font-size:9px; padding:1px 5px;">ACTIVE</span>` : ''}
                </div>
                <div style="font-size:11px; color:#9bb0c9; line-height:1.35;">${layEsc(m.desc)}</div>
            </button>
        `;
    }).join('');

    let slotsHtml = '';
    for (let slot = 1; slot <= MAX_CUSTOM_WINDOW_PROFILES; slot++) {
        const prof = profiles[slot];
        const profTitle = `Custom ${pageName} Profile ${slot}`;
        if (prof) {
            const isSlotActive = isCustom && Number(meta.activeProfileSlot) === slot;
            const savedTxt = fmtProfileSavedTime(prof.savedAt);
            const pCount = Number(prof.visibleCount || Object.keys(prof.positions || {}).filter(k => k !== '_meta').length || 0);
            const resMeta = prof.positions && prof.positions._meta ? ` · ${prof.positions._meta.baseW}×${prof.positions._meta.baseH} (auto-scales)` : '';
            slotsHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:${isSlotActive ? 'rgba(0,255,102,0.08)' : 'rgba(0,0,0,0.48)'}; border:1px solid ${isSlotActive ? 'var(--ed-green)' : 'var(--ed-border)'}; flex-wrap:wrap;">
                    <div style="min-width:0; flex:1;">
                        <div style="font-family:monospace; font-size:12px; font-weight:bold; color:#fff;">
                            ${layEsc(profTitle)}
                            ${isSlotActive ? `<span class="ed-badge ok" style="font-size:9px; padding:1px 5px; margin-left:6px;">ACTIVE</span>` : ''}
                        </div>
                        <div style="font-family:monospace; font-size:10.5px; color:#8fa3bc; margin-top:2px;">
                            ${pCount} window${pCount === 1 ? '' : 's'}${savedTxt ? ` · Saved ${layEsc(savedTxt)}` : ''}${resMeta}
                        </div>
                    </div>
                    <div style="display:flex; gap:5px; flex-shrink:0;">
                        <button type="button" class="btn btn-small" style="padding:3px 10px; font-size:10.5px;" onclick="loadCustomWindowProfileSlot(${slot}, '${root.id}')" title="Load ${layEsc(profTitle)}">LOAD</button>
                        <button type="button" class="btn btn-outline btn-small" style="padding:3px 9px; font-size:10.5px; border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="overwriteCustomWindowProfileSlot(${slot}, '${root.id}')" title="Overwrite ${layEsc(profTitle)} with current layout">OVERWRITE</button>
                        <button type="button" class="btn btn-danger btn-small" style="padding:3px 9px; font-size:10.5px;" onclick="deleteCustomWindowProfileSlot(${slot}, '${root.id}')" title="Delete ${layEsc(profTitle)}">DELETE</button>
                    </div>
                </div>
            `;
        } else {
            slotsHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 10px; background:rgba(0,0,0,0.28); border:1px dashed #243247; font-family:monospace; font-size:11.5px; color:#64778f;">
                    <span>${layEsc(profTitle)} — <i style="color:#4e6078;">Empty Slot</i></span>
                    <button type="button" class="btn btn-outline btn-small" style="padding:2px 9px; font-size:10px; border-color:#3a4f6b; color:#9bb0c9;" onclick="overwriteCustomWindowProfileSlot(${slot}, '${root.id}')" title="Save current layout directly to Slot ${slot}">+ SAVE TO SLOT ${slot}</button>
                </div>
            `;
        }
    }

    overlay.innerHTML = `
        <div class="card" style="margin:0; width:min(660px, 94vw); max-height:88vh; display:flex; flex-direction:column; border:2px solid var(--ed-highlight); background:rgba(10,15,22,0.97); pointer-events:auto;">
            <!-- HEADER -->
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-highlight); padding-bottom:10px; margin-bottom:12px; flex-shrink:0; gap:10px;">
                <div>
                    <h2 style="margin:0; color:var(--ed-highlight); font-size:15.5px; letter-spacing:2px;">⊞ WINDOW ARRANGEMENT — ${layEsc(pageName.toUpperCase())}</h2>
                    <div style="font-size:11.5px; color:#9bb0c9; margin-top:3px; font-family:monospace;">
                        ACTIVE LAYOUT: <b style="color:var(--ed-orange);">${layEsc(activeLabel)}</b> · <span style="color:var(--ed-green);">Resolution Auto-Scale ON</span>
                    </div>
                </div>
                <button type="button" class="btn btn-danger btn-small" onclick="closeAutoArrangeModal()">X</button>
            </div>

            <div style="overflow-y:auto; flex:1; padding-right:4px; display:flex; flex-direction:column; gap:14px;">
                <!-- SECTION 1: AUTO-ARRANGE PRESETS -->
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:7px; flex-wrap:wrap;">
                        <span style="font-family:monospace; font-size:11px; font-weight:bold; letter-spacing:1.4px; color:var(--ed-orange);">AUTO-ARRANGE PRESETS</span>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="btn btn-outline btn-small" style="padding:2px 9px; font-size:10.5px;" onclick="resetActiveLayoutToDefaultGrid('${root.id}')" title="Reset ${layEsc(pageName)} to its built-in default CSS grid">↺ DEFAULT GRID</button>
                            ${hasManualBk ? `<button type="button" class="btn btn-outline btn-small" style="padding:2px 9px; font-size:10.5px; border-color:var(--ed-green); color:var(--ed-green);" onclick="restoreManualLayout('${root.id}')" title="Restore your last manually dragged/resized layout">↺ RESTORE MANUAL</button>` : ''}
                        </div>
                    </div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                        ${presetCardsHtml}
                    </div>
                </div>

                <!-- SECTION 2: CUSTOM WINDOW PROFILES (MAX 5 PER PAGE) -->
                <div style="border-top:1px dashed var(--ed-border); padding-top:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
                        <div>
                            <div style="font-family:monospace; font-size:11px; font-weight:bold; letter-spacing:1.4px; color:var(--ed-highlight);">
                                CUSTOM WINDOW PROFILES (${layEsc(pageName.toUpperCase())})
                            </div>
                            <div style="font-size:11px; color:#8fa3bc; margin-top:2px;">
                                Saves proportional window positions, sizes &amp; visible panels (${usedSlots.length}/${MAX_CUSTOM_WINDOW_PROFILES} slots used · scales automatically across monitors)
                            </div>
                        </div>
                    </div>

                    <button type="button" class="btn ${isFull ? 'btn-outline' : ''} btn-small" style="width:100%; padding:7px 12px; font-size:11.5px; letter-spacing:1px; margin-bottom:9px; ${isFull ? 'opacity:0.55; cursor:not-allowed;' : ''}" ${isFull ? 'disabled' : ''} onclick="saveNewCustomWindowProfile('${root.id}')">
                        ${isFull
                            ? `MAX ${MAX_CUSTOM_WINDOW_PROFILES} PROFILES REACHED FOR "${layEsc(pageName.toUpperCase())}" — USE OVERWRITE OR DELETE`
                            : `+ SAVE CURRENT WINDOW PROFILE FOR "${layEsc(pageName.toUpperCase())}"`}
                    </button>

                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${slotsHtml}
                    </div>
                </div>
            </div>
        </div>
    `;
}

// =========================================================================
// SAVE / LOAD / INIT / DRAG & RESIZE CORE
// =========================================================================
function applySavedPageLayout(root) {
    if (!root || root.style.display === 'none') return;
    const key = getLayoutStorageKey(root);
    const saved = getSavedPageLayout(key);
    const meta = loadSmartLayoutMeta(root);

    // Check autoManaged BEFORE !saved so off-page Flight Mode switches cleanly auto-arrange on return
    if (meta.autoManaged) {
        applySmartLayoutToRoot(root, meta.modeIdx, { save: false, silent: true, skipFlightModeSync: true });
        return;
    }
    if (!saved) return;

    applyScaledPositionsToRoot(root, saved);
}

function saveCurrentPageLayout(root, options = {}) {
    if (!root || root.style.display === 'none') return;
    const key = getLayoutStorageKey(root);
    if (!key) return;
    if ((root.clientWidth || 0) < 300 || window.innerHeight < 260) return;

    const existing = getSavedPageLayout(key) || {};
    const dims = getRootViewportDims(root);
    if (dims.width < 300 || dims.height < 200) return;
    const rootRect = root.getBoundingClientRect();
    const isCustom = root.classList.contains('custom-layout');
    const layout = { ...existing, _meta: { baseW: dims.width, baseH: dims.height } };

    getEditablePanels(root).forEach(panel => {
        if (!panel.id || panel.classList.contains('widget-hidden')) return;
        const hasInline = isCustom && panel.style.width && panel.style.height && panel.style.left !== '' && panel.style.top !== '';
        let left, top, w, h;
        if (hasInline) {
            left = parseInt(panel.style.left, 10) || 0;
            top = parseInt(panel.style.top, 10) || 0;
            w = parseInt(panel.style.width, 10) || panel.offsetWidth;
            h = parseInt(panel.style.height, 10) || panel.offsetHeight;
        } else {
            const r = panel.getBoundingClientRect();
            left = Math.max(0, Math.round(r.left - rootRect.left));
            top = Math.max(0, Math.round(r.top - rootRect.top));
            w = Math.round(r.width || panel.offsetWidth);
            h = Math.round(r.height || panel.offsetHeight);
        }
        if (w < 60 || h < 60) return;
        layout[panel.id] = { left, top, width: w, height: h };
    });
    localStorage.setItem(key, JSON.stringify(layout));

    if (!options.preserveAutoManaged) {
        const meta = loadSmartLayoutMeta(root);
        saveSmartLayoutMeta(root, { modeIdx: meta.modeIdx, autoManaged: false, activeProfileSlot: null });
        const backupKey = getManualBackupKey(root);
        if (backupKey) {
            try { localStorage.setItem(backupKey, JSON.stringify(layout)); } catch (e) {}
        }
    }

    updateEditableRootBounds(root);
    updateAutoArrangeButtonVisual(root);
    if (typeof window.updateDashboardSmartLayoutBadge === 'function') {
        window.updateDashboardSmartLayoutBadge();
    }
    // Never let popout windows or automatic resizes overwrite shared Flight Mode layouts
    if (root && root.id === 'liveDashboardGrid' && !ED_POPOUT_MODE && !options.skipFlightModeSync && typeof window.saveCurrentLayoutToActiveFlightMode === 'function') {
        window.saveCurrentLayoutToActiveFlightMode(null, true);
    }
}

function initPageLayout(rootId) {
    const root = document.getElementById(rootId);
    if (!root || root.style.display === 'none') {
        activeLayoutRootId = null;
        syncHeaderLayoutButtons(false);
        return;
    }

    activeLayoutRootId = rootId;
    isLayoutEditMode = false;
    root.classList.add('editable-layout-root');

    // Always apply .widget-hidden classes BEFORE computing Smart Bento / saved positions!
    if (typeof window.syncRootWidgetHiddenClasses === 'function') {
        window.syncRootWidgetHiddenClasses(rootId);
    }

    const initDims = getRootViewportDims(root);
    applySavedPageLayout(root);
    bindPageDragResize(root);
    syncHeaderLayoutButtons(true);

    // Re-apply canonical saved positions once if viewport finishes transitioning (e.g., startup fullscreen / Bar 3 settle)
    if (_startupSettleTimer) clearTimeout(_startupSettleTimer);
    _startupSettleTimer = setTimeout(() => {
        _startupSettleTimer = null;
        if (isLayoutEditMode || activeLayoutRootId !== rootId) return;
        const curRoot = document.getElementById(rootId);
        if (!curRoot || curRoot.style.display === 'none') return;
        const nowDims = getRootViewportDims(curRoot);
        if (Math.abs(nowDims.width - initDims.width) > 12 || Math.abs(nowDims.height - initDims.height) > 12) {
            applySavedPageLayout(curRoot);
        }
    }, 240);
}

function toggleDashboardEditMode() {
    const root = activeLayoutRootId ? document.getElementById(activeLayoutRootId) : null;
    const btnEdit = document.getElementById('btnEditLayout');
    const btnReset = document.getElementById('btnResetLayout');
    if (!root || !btnEdit || root.style.display === 'none') return;

    isLayoutEditMode = !isLayoutEditMode;

    if (isLayoutEditMode) {
        _editedInCurrentSession = false;
        if (!root.classList.contains('custom-layout')) {
            const rootRect = root.getBoundingClientRect();
            const snapshots = [];
            getEditablePanels(root).forEach(panel => {
                if (panel.classList.contains('widget-hidden')) return;
                const r = panel.getBoundingClientRect();
                snapshots.push({
                    panel,
                    left: Math.round(r.left - rootRect.left),
                    top: Math.round(r.top - rootRect.top),
                    width: Math.round(r.width),
                    height: Math.round(r.height)
                });
            });
            root.classList.add('custom-layout');
            snapshots.forEach(s => {
                s.panel.style.left = `${s.left}px`;
                s.panel.style.top = `${s.top}px`;
                s.panel.style.width = `${s.width}px`;
                s.panel.style.height = `${s.height}px`;
            });
        }
        root.classList.add('edit-mode');
        updateEditableRootBounds(root);
        btnEdit.classList.remove('btn-outline');
        btnEdit.innerText = 'LOCK & SAVE';
        if (btnReset) btnReset.style.display = 'inline-block';
    } else {
        root.classList.remove('edit-mode');
        btnEdit.classList.add('btn-outline');
        btnEdit.innerText = 'EDIT LAYOUT';
        if (btnReset) btnReset.style.display = 'none';
        const meta = loadSmartLayoutMeta(root);
        const keepAuto = !_editedInCurrentSession && !!meta.autoManaged;
        _editedInCurrentSession = false;
        saveCurrentPageLayout(root, { preserveAutoManaged: keepAuto });
    }
}

function resetDashboardLayout() {
    const root = activeLayoutRootId ? document.getElementById(activeLayoutRootId) : null;
    if (root) {
        backupManualLayoutIfCustom(root);
        const key = getLayoutStorageKey(root);
        if (key) localStorage.removeItem(key);
        const metaKey = getSmartMetaKey(root);
        if (metaKey) localStorage.removeItem(metaKey);
    }
    isLayoutEditMode = false;
    if (typeof showView === 'function') {
        showView(window.currentActiveView || 'dashboard', document.getElementById(window.currentActiveNavBtnId || 'navDash'));
    }
}

function bindPageDragResize(root) {
    if (!root) return;

    const SNAP = 10;

    getEditablePanels(root).forEach(panel => {
        if (panel.dataset.edDragBound === '1') return;
        panel.dataset.edDragBound = '1';

        const title = panel.querySelector('.layout-drag-handle, .hud-title');
        const handle = panel.querySelector('.panel-resize-handle');

        if (title) {
            title.addEventListener('mousedown', (e) => {
                if (!isLayoutEditMode) return;
                e.preventDefault();
                _editedInCurrentSession = true;
                panel.style.zIndex = ++_dragZCounter;
                _activeDragAction = {
                    type: 'drag',
                    root,
                    panel,
                    startX: e.clientX,
                    startY: e.clientY,
                    startLeft: parseInt(panel.style.left, 10) || 0,
                    startTop: parseInt(panel.style.top, 10) || 0
                };
            });
        }

        if (handle) {
            handle.addEventListener('mousedown', (e) => {
                if (!isLayoutEditMode) return;
                e.preventDefault();
                e.stopPropagation();
                _editedInCurrentSession = true;
                panel.style.zIndex = ++_dragZCounter;
                _activeDragAction = {
                    type: 'resize',
                    root,
                    panel,
                    startX: e.clientX,
                    startY: e.clientY,
                    startW: parseInt(panel.style.width, 10) || panel.offsetWidth,
                    startH: parseInt(panel.style.height, 10) || panel.offsetHeight
                };
            });
        }
    });

    const onMove = (e) => {
        if (!_activeDragAction) return;

        const r = _activeDragAction.root;
        const p = _activeDragAction.panel;
        const strictFS = isStrictFullscreenRoot(r);
        const dx = e.clientX - _activeDragAction.startX;
        const dy = e.clientY - _activeDragAction.startY;

        if (_activeDragAction.type === 'drag') {
            let newLeft = Math.max(0, Math.round((_activeDragAction.startLeft + dx) / SNAP) * SNAP);
            let newTop = Math.max(0, Math.round((_activeDragAction.startTop + dy) / SNAP) * SNAP);

            const dims = getRootViewportDims(r);
            const maxLeft = Math.max(0, dims.width - p.offsetWidth);
            newLeft = Math.min(newLeft, maxLeft);

            if (strictFS) {
                const maxTop = Math.max(0, dims.height - p.offsetHeight);
                newTop = Math.min(newTop, maxTop);
            }

            p.style.left = `${newLeft}px`;
            p.style.top = `${newTop}px`;
        } else if (_activeDragAction.type === 'resize') {
            const dims = getRootViewportDims(r);
            const curLeft = parseInt(p.style.left, 10) || 0;
            const curTop = parseInt(p.style.top, 10) || 0;

            let newW = Math.max(240, Math.round((_activeDragAction.startW + dx) / SNAP) * SNAP);
            let newH = Math.max(140, Math.round((_activeDragAction.startH + dy) / SNAP) * SNAP);

            const maxW = Math.max(240, dims.width - curLeft);
            newW = Math.min(newW, maxW);

            if (strictFS) {
                const maxH = Math.max(140, dims.height - curTop);
                newH = Math.min(newH, maxH);
            }

            p.style.width = `${newW}px`;
            p.style.height = `${newH}px`;
        }

        updateEditableRootBounds(r);
    };

    const onUp = () => {
        if (!_activeDragAction) return;
        const finishedRoot = _activeDragAction.root;
        _activeDragAction = null;
        saveCurrentPageLayout(finishedRoot, { preserveAutoManaged: false });
    };

    if (window._dashMoveHandler) window.removeEventListener('mousemove', window._dashMoveHandler);
    if (window._dashUpHandler) window.removeEventListener('mouseup', window._dashUpHandler);
    window._dashMoveHandler = onMove;
    window._dashUpHandler = onUp;
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
}


// Helper: Export all saved page & Flight Mode layouts for baking into STANDARD LAYOUT
window.exportAllStandardLayouts = function() {
    const out = { exportedAt: new Date().toISOString(), viewport: { w: window.innerWidth, h: window.innerHeight }, pages: {}, flightModes: null };
    Object.keys(LAYOUT_ROOT_LABELS).forEach(rootId => {
        const keyMap = {
            liveDashboardGrid: 'ed_dash_layout',
            explorerLiveGrid: 'ed_layout_explorer',
            explorerLedgerGrid: 'ed_layout_explorer_ledger',
            explorerRecordsGrid: 'ed_layout_explorer_records_v5',
            explorerCosmicGrid: 'ed_layout_explorer_cosmic_v2',
            fleetLayoutGrid: 'ed_layout_fleet',
            routePlotterLayoutGrid: 'ed_layout_route_plotter',
            cmdrLayoutGrid: 'ed_layout_cmdr_v2',
            utilityLayoutGrid: 'ed_layout_utility'
        };
        const k = keyMap[rootId];
        if (!k) return;
        try {
            const raw = localStorage.getItem(k);
            if (raw) out.pages[k] = JSON.parse(raw);
        } catch (e) {}
    });
    try {
        const fm = localStorage.getItem('ed_dash_flight_modes_v1');
        if (fm) out.flightModes = JSON.parse(fm);
    } catch (e) {}
    return out;
};
