// js/visual_engine.js
// Themes 2.5 — Visual Engine (Opacity, Glass Blur, Cockpit Fonts, Density, Corners, HUD Glow & 6 Window Border Styles)

const DEFAULT_VISUAL_SETTINGS = {
    opacity: 90,        // 35 - 100 (%)
    blur: 0,            // 0 - 16 (px)
    font: 'classic',    // 'classic' | 'rajdhani' | 'exo' | 'orbitron' | 'terminal'
    density: 'normal',  // 'compact' | 'normal' | 'large'
    corners: 'chamfer', // 'chamfer' | 'sharp' | 'rounded'
    glow: 'subtle',     // 'off' | 'subtle' | 'high'
    border: 'classic'   // 'classic' | 'tactical' | 'double' | 'neon' | 'minimal' | 'industrial'
};

let _themePanelRgb = [20, 29, 46];
let _themeHudRgb = [10, 15, 22];
let _lastAppliedPanelBg = '';
let _lastAppliedHudBg = '';

function injectWindowBorderStylesOnce() {
    if (document.getElementById('edWindowBorderStyles')) return;
    const st = document.createElement('style');
    st.id = 'edWindowBorderStyles';
    st.textContent = `
        /* 1. CLASSIC HUD (default existing style — untouched) */

        /* 2. TACTICAL BRACKETS (glowing corner L-brackets + subtle stealth sides) */
        body.border-tactical .card:not(.settings-window):not(.windows-modal-card),
        body.border-tactical .hud-panel {
            border-color: color-mix(in srgb, var(--ed-border) 55%, transparent);
            background-image:
                linear-gradient(var(--ed-highlight), var(--ed-highlight)),
                linear-gradient(var(--ed-highlight), var(--ed-highlight)),
                linear-gradient(var(--ed-highlight), var(--ed-highlight)),
                linear-gradient(var(--ed-highlight), var(--ed-highlight)),
                linear-gradient(var(--ed-orange), var(--ed-orange)),
                linear-gradient(var(--ed-orange), var(--ed-orange)),
                linear-gradient(var(--ed-orange), var(--ed-orange)),
                linear-gradient(var(--ed-orange), var(--ed-orange));
            background-repeat: no-repeat;
            background-size:
                16px 2px, 2px 16px,
                16px 2px, 2px 16px,
                16px 2px, 2px 16px,
                16px 2px, 2px 16px;
            background-position:
                top left, top left,
                top right, top right,
                bottom left, bottom left,
                bottom right, bottom right;
        }
        body.border-tactical .card::before {
            opacity: 0.35;
        }

        /* 3. DOUBLE HULL (precision dual-line bulkhead frame with inner recessed hairline) */
        body.border-double .card:not(.settings-window):not(.windows-modal-card),
        body.border-double .hud-panel {
            border: 1px solid color-mix(in srgb, var(--ed-highlight) 58%, var(--ed-border));
            box-shadow:
                inset 0 0 0 3px rgba(4, 8, 15, 0.72),
                inset 0 0 0 4px color-mix(in srgb, var(--ed-border) 88%, transparent);
        }
        body.border-double .card::before {
            height: 2px;
            background: linear-gradient(90deg, var(--ed-orange) 0%, var(--ed-highlight) 55%, transparent 100%);
        }

        /* 4. HOLO NEON (crisp outer + inner luminous cockpit edge glow) */
        body.border-neon .card:not(.settings-window):not(.windows-modal-card),
        body.border-neon .hud-panel {
            border: 1px solid color-mix(in srgb, var(--ed-highlight) 78%, #fff);
            box-shadow:
                0 0 12px color-mix(in srgb, var(--ed-highlight) 28%, transparent),
                inset 0 0 12px color-mix(in srgb, var(--ed-highlight) 14%, transparent);
        }
        body.border-neon .card::before {
            height: 2px;
            background: linear-gradient(90deg, var(--ed-highlight) 0%, var(--ed-orange) 50%, var(--ed-highlight) 100%);
            box-shadow: 0 0 8px var(--ed-highlight);
        }

        /* 5. MINIMAL ACCENT RAIL (stealth borderless sides + clean left accent bar) */
        body.border-minimal .card:not(.settings-window):not(.windows-modal-card),
        body.border-minimal .hud-panel {
            border: 1px solid rgba(255, 255, 255, 0.06);
            border-left: 3px solid var(--ed-orange);
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.36);
        }
        body.border-minimal .card::before {
            display: none;
        }

        /* 6. LAKON INDUSTRIAL (reinforced top/bottom accent rails + subtle dashed sides) */
        body.border-industrial .card:not(.settings-window):not(.windows-modal-card),
        body.border-industrial .hud-panel {
            border-top: 2px solid var(--ed-orange);
            border-bottom: 2px solid color-mix(in srgb, var(--ed-highlight) 70%, var(--ed-border));
            border-left: 1px dashed color-mix(in srgb, var(--ed-border) 85%, transparent);
            border-right: 1px dashed color-mix(in srgb, var(--ed-border) 85%, transparent);
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        body.border-industrial .card::before {
            display: none;
        }
    `;
    document.head.appendChild(st);
}

function parseColorToRgb(str, fallbackRgb) {
    if (!str) return fallbackRgb;
    const s = String(str).trim();
    const rgbaMatch = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbaMatch) {
        return [parseInt(rgbaMatch[1], 10), parseInt(rgbaMatch[2], 10), parseInt(rgbaMatch[3], 10)];
    }
    const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hexMatch) {
        let hex = hexMatch[1];
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        return [
            parseInt(hex.slice(0, 2), 16),
            parseInt(hex.slice(2, 4), 16),
            parseInt(hex.slice(4, 6), 16)
        ];
    }
    return fallbackRgb;
}

function loadVisualSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem('ed_visual_engine'));
        if (saved && typeof saved === 'object') {
            return { ...DEFAULT_VISUAL_SETTINGS, ...saved };
        }
    } catch (e) {}
    return { ...DEFAULT_VISUAL_SETTINGS };
}

let visualSettings = loadVisualSettings();

function saveVisualSettings() {
    try {
        localStorage.setItem('ed_visual_engine', JSON.stringify(visualSettings));
    } catch (e) {}
}

function applyVisualEngineSettings() {
    injectWindowBorderStylesOnce();
    const root = document.documentElement;
    const body = document.body;
    if (!root || !body) return;

    const s = visualSettings;

    const inlinePanelBg = root.style.getPropertyValue('--ed-panel-bg').trim();
    const inlineHudBg = root.style.getPropertyValue('--ed-hud-bg').trim();
    const computed = getComputedStyle(root);

    if (inlinePanelBg && inlinePanelBg !== _lastAppliedPanelBg) {
        _themePanelRgb = parseColorToRgb(inlinePanelBg, _themePanelRgb);
    } else if (!_lastAppliedPanelBg) {
        _themePanelRgb = parseColorToRgb(computed.getPropertyValue('--ed-panel-bg') || computed.getPropertyValue('--ed-panel'), _themePanelRgb);
    }

    if (inlineHudBg && inlineHudBg !== _lastAppliedHudBg) {
        _themeHudRgb = parseColorToRgb(inlineHudBg, _themeHudRgb);
    } else if (!_lastAppliedHudBg) {
        _themeHudRgb = parseColorToRgb(computed.getPropertyValue('--ed-hud-bg') || computed.getPropertyValue('--ed-dark'), _themeHudRgb);
    }

    const hudAlpha = Math.max(0.35, Math.min(1, Number(s.opacity || 90) / 100));
    const panelAlpha = s.opacity >= 99 ? 1 : Math.max(0.25, Number((hudAlpha - 0.14).toFixed(2)));
    const nextPanelBg = `rgba(${_themePanelRgb[0]}, ${_themePanelRgb[1]}, ${_themePanelRgb[2]}, ${panelAlpha})`;
    const nextHudBg = `rgba(${_themeHudRgb[0]}, ${_themeHudRgb[1]}, ${_themeHudRgb[2]}, ${hudAlpha})`;

    _lastAppliedPanelBg = nextPanelBg;
    _lastAppliedHudBg = nextHudBg;

    root.style.setProperty('--ed-panel-bg', nextPanelBg);
    root.style.setProperty('--ed-hud-bg', nextHudBg);
    root.style.setProperty('--ed-glass-blur', `${Math.max(0, Math.min(16, Number(s.blur || 0)))}px`);

    body.classList.remove('font-classic', 'font-rajdhani', 'font-exo', 'font-orbitron', 'font-terminal');
    body.classList.add(`font-${s.font || 'classic'}`);

    body.classList.remove('ui-density-compact', 'ui-density-normal', 'ui-density-large');
    body.classList.add(`ui-density-${s.density || 'normal'}`);

    body.classList.remove('corners-chamfer', 'corners-sharp', 'corners-rounded');
    body.classList.add(`corners-${s.corners || 'chamfer'}`);

    body.classList.remove('glow-off', 'glow-subtle', 'glow-high');
    body.classList.add(`glow-${s.glow || 'subtle'}`);

    body.classList.remove('border-classic', 'border-tactical', 'border-double', 'border-neon', 'border-minimal', 'border-industrial');
    body.classList.add(`border-${s.border || 'classic'}`);
}

function setVisualSetting(key, value, fromSlider = false) {
    visualSettings[key] = value;
    saveVisualSettings();
    applyVisualEngineSettings();

    if (fromSlider) {
        if (key === 'opacity') {
            const lbl = document.getElementById('veOpacityVal');
            if (lbl) lbl.innerText = `${value}%`;
        } else if (key === 'blur') {
            const lbl = document.getElementById('veBlurVal');
            if (lbl) lbl.innerText = `${value}px`;
        }
    } else {
        refreshVisualEngineSectionHtml();
    }
}

function resetVisualEngineSettings() {
    visualSettings = { ...DEFAULT_VISUAL_SETTINGS };
    saveVisualSettings();
    applyVisualEngineSettings();
    refreshVisualEngineSectionHtml();
}

function buildVisualEngineLeftHtml() {
    const s = visualSettings;
    const mkPills = (settingKey, options) => options.map(([val, label]) => `
        <button type="button" class="visual-pill ${s[settingKey] === val ? 'active' : ''}" onclick="setVisualSetting('${settingKey}', '${val}', false)">${label}</button>
    `).join('');

    return `
        <div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--ed-border); display:flex; flex-direction:column; gap:10px;">
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                <div>
                    <div class="visual-control-head" style="margin-bottom:4px;">
                        <span>PANEL OPACITY</span>
                        <b id="veOpacityVal">${s.opacity}%</b>
                    </div>
                    <input type="range" data-ve="1" min="35" max="100" step="1" value="${s.opacity}" oninput="setVisualSetting('opacity', Number(this.value), true)">
                </div>
                <div>
                    <div class="visual-control-head" style="margin-bottom:4px;">
                        <span>GLASS BLUR</span>
                        <b id="veBlurVal">${s.blur}px</b>
                    </div>
                    <input type="range" data-ve="1" min="0" max="16" step="1" value="${s.blur}" oninput="setVisualSetting('blur', Number(this.value), true)">
                </div>
            </div>

            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
                <div class="visual-control-card" style="padding:8px;">
                    <div class="visual-control-head" style="margin-bottom:5px;"><span>UI DENSITY</span></div>
                    <div class="visual-pill-row">
                        ${mkPills('density', [
                            ['compact', 'COMPACT'],
                            ['normal', 'NORMAL'],
                            ['large', 'LARGE']
                        ])}
                    </div>
                </div>
                <div class="visual-control-card" style="padding:8px;">
                    <div class="visual-control-head" style="margin-bottom:5px;"><span>CORNER STYLE</span></div>
                    <div class="visual-pill-row">
                        ${mkPills('corners', [
                            ['chamfer', 'CHAMFER'],
                            ['sharp', 'SHARP'],
                            ['rounded', 'ROUNDED']
                        ])}
                    </div>
                </div>
                <div class="visual-control-card" style="padding:8px;">
                    <div class="visual-control-head" style="margin-bottom:5px;"><span>HUD GLOW</span></div>
                    <div class="visual-pill-row">
                        ${mkPills('glow', [
                            ['off', 'OFF'],
                            ['subtle', 'SUBTLE'],
                            ['high', 'HIGH']
                        ])}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function buildVisualEngineRightHtml() {
    const s = visualSettings;
    const mkPills = (settingKey, options) => options.map(([val, label, extraStyle]) => `
        <button type="button" class="visual-pill ${s[settingKey] === val ? 'active' : ''}" style="${extraStyle || ''}" onclick="setVisualSetting('${settingKey}', '${val}', false)">${label}</button>
    `).join('');

    return `
        <div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--ed-border); display:flex; flex-direction:column; gap:10px;">
            <div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                    <span class="visual-control-head" style="margin:0;"><span>WINDOW BORDER STYLE (6)</span></span>
                    <button type="button" class="btn btn-outline btn-small" style="padding:2px 8px; font-size:9px;" onclick="resetVisualEngineSettings()">RESET VISUALS</button>
                </div>
                <div class="visual-pill-row">
                    ${mkPills('border', [
                        ['classic', 'CLASSIC HUD'],
                        ['tactical', 'BRACKETS'],
                        ['double', 'DOUBLE HULL'],
                        ['neon', 'HOLO NEON'],
                        ['minimal', 'MINIMAL RAIL'],
                        ['industrial', 'INDUSTRIAL']
                    ])}
                </div>
            </div>

            <div>
                <div class="visual-control-head" style="margin-bottom:6px;"><span>COCKPIT FONT</span></div>
                <div class="visual-pill-row">
                    ${mkPills('font', [
                        ['classic', 'SEGOE UI', "font-family:'Segoe UI',sans-serif;"],
                        ['rajdhani', 'RAJDHANI', "font-family:'Rajdhani',sans-serif;"],
                        ['exo', 'EXO 2', "font-family:'Exo 2',sans-serif;"],
                        ['orbitron', 'ORBITRON (HUD)', "font-family:'Orbitron',sans-serif;"],
                        ['terminal', 'JETBRAINS MONO', "font-family:'JetBrains Mono',monospace;"]
                    ])}
                </div>
            </div>
        </div>
    `;
}

function refreshVisualEngineSectionHtml() {
    const leftBox = document.getElementById('visualEngineLeftBox');
    if (leftBox) leftBox.innerHTML = buildVisualEngineLeftHtml();
    const rightBox = document.getElementById('visualEngineRightBox');
    if (rightBox) rightBox.innerHTML = buildVisualEngineRightHtml();
}

function findLowestCommonAncestor(elA, elB, boundary) {
    let node = elA;
    while (node && node !== boundary) {
        if (node.contains(elB)) return node;
        node = node.parentElement;
    }
    return null;
}

function getDirectChildContaining(parent, descendant) {
    let node = descendant;
    while (node && node.parentElement !== parent) {
        node = node.parentElement;
    }
    return node;
}

function injectVisualEngineIntoSettingsModal() {
    const win = document.querySelector('.settings-window');
    if (!win) return;

    const patternGrid = win.querySelector('.pattern-grid');
    const brightnessInput = Array.from(win.querySelectorAll('input[type="range"]')).find(el => !el.dataset.ve);
    if (!patternGrid || !brightnessInput) return;

    ['#visualEngineSettingsBox', '#visualEngineSlidersBox', '#visualEngineStyleCol'].forEach(sel => {
        const old = win.querySelector(sel);
        if (old) old.remove();
    });

    const lca = findLowestCommonAncestor(brightnessInput, patternGrid, win);
    if (!lca) return;

    const leftBox = getDirectChildContaining(lca, brightnessInput);
    const rightBox = getDirectChildContaining(lca, patternGrid);

    lca.style.display = 'grid';
    lca.style.gridTemplateColumns = '1fr 1fr';
    lca.style.gap = '12px';
    lca.style.alignItems = 'stretch';

    if (leftBox && !win.querySelector('#visualEngineLeftBox')) {
        const divL = document.createElement('div');
        divL.id = 'visualEngineLeftBox';
        divL.innerHTML = buildVisualEngineLeftHtml();
        leftBox.appendChild(divL);
    }

    if (rightBox && !win.querySelector('#visualEngineRightBox')) {
        const divR = document.createElement('div');
        divR.id = 'visualEngineRightBox';
        divR.innerHTML = buildVisualEngineRightHtml();
        rightBox.appendChild(divR);
    }

    const themeGrid = win.querySelector('.theme-grid');
    if (themeGrid) {
        themeGrid.style.maxHeight = 'none';
        themeGrid.style.overflow = 'visible';
        const tgParent = themeGrid.parentElement;
        if (tgParent && tgParent !== win && !tgParent.contains(lca)) {
            tgParent.style.maxHeight = 'none';
            tgParent.style.overflow = 'visible';
        }
    }
}

function initVisualEngineObservers() {
    if (window._edVisualEngineInit) return;
    window._edVisualEngineInit = true;

    applyVisualEngineSettings();

    const rootObs = new MutationObserver(() => {
        const root = document.documentElement;
        const curP = root.style.getPropertyValue('--ed-panel-bg').trim();
        const curH = root.style.getPropertyValue('--ed-hud-bg').trim();
        if ((curP && curP !== _lastAppliedPanelBg) || (curH && curH !== _lastAppliedHudBg)) {
            applyVisualEngineSettings();
        }
    });
    rootObs.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });

    let injectScheduled = false;
    const bodyObs = new MutationObserver(() => {
        if (injectScheduled) return;
        injectScheduled = true;
        requestAnimationFrame(() => {
            injectScheduled = false;
            injectVisualEngineIntoSettingsModal();
        });
    });
    if (document.body) {
        bodyObs.observe(document.body, { childList: true, subtree: true });
        injectVisualEngineIntoSettingsModal();
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'ed_visual_engine') {
            visualSettings = loadVisualSettings();
            applyVisualEngineSettings();
            refreshVisualEngineSectionHtml();
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVisualEngineObservers);
} else {
    initVisualEngineObservers();
}
