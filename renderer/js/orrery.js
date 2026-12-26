// js/orrery.js
// Interactive Schematic 2D System Map (Default) + 3D Keplerian Orrery (v36: Corner X-Y/X-Y-Z Axis Gizmo, 3D Scale Bar, Deep 750% Zoom, 3D Ring Shadows, Live Ship/SRV Pin & Space/H Hotkeys)
// Features:
//  - Universal 2-way view switch: 3D ORRERY | SYSTEM MAP (classic horizontal Universal Cartographics schematic)
//  - 3D Orrery: COMPACT | 1:1 SCALE switch, smooth exponential damping, unlocked full zoom-out while focused,
//    zoom-ratio responsive body scaling, LIVE / PAUSE / x100 / x10K / ★ PEAK controls
//  - 2D System Map: Glowing primary/companion stars, horizontal planetary axis, square binary U-brackets,
//    vertical moon columns, rings, landable/atmosphere arcs, bio/DSS/collision badges, wheel-to-cursor zoom
//  - Named bodies formatted as "BodyID [Name]" (e.g. "3 [Earth]") while procedural bodies stay clean ("3 a")
//  - Responsive full-height Vertical Zoom Slider (right) & full-width Horizontal Pan Slider (bottom)
//  - Optional WASD / ZX camera controls while hovering

(function initEDOrreryModule() {
    const DEG2RAD = Math.PI / 180;
    const TWO_PI = Math.PI * 2;
    const LS_METERS = 299792458;

    const STAR_COLORS = {
        O: { core: '#e6f4ff', mid: '#80c4ff', glow: '#3399ff', ring: '#7cc4ff' },
        B: { core: '#eef7ff', mid: '#99d1ff', glow: '#4da6ff', ring: '#99d1ff' },
        A: { core: '#ffffff', mid: '#dceeff', glow: '#8cc9ff', ring: '#cceeff' },
        F: { core: '#fffdf2', mid: '#fff0bd', glow: '#ffd966', ring: '#fff0bd' },
        G: { core: '#fff9e0', mid: '#ffe07d', glow: '#ffbf3b', ring: '#ffe08a' },
        K: { core: '#ffe6bd', mid: '#ffb35c', glow: '#ff7b1a', ring: '#ffb25c' },
        M: { core: '#ffd0a6', mid: '#ff8a47', glow: '#ff4212', ring: '#ff7b4d' },
        L: { core: '#ff5690', mid: '#d81a5e', glow: '#7c0a38', ring: '#e03b7a' },
        T: { core: '#e04a98', mid: '#8f1f6a', glow: '#430c3a', ring: '#c0448c' },
        Y: { core: '#9244b0', mid: '#521b75', glow: '#240a3b', ring: '#8a46aa' },
        N: { core: '#f0ffff', mid: '#7cefff', glow: '#00d9ff', ring: '#66f2ff', pulsar: true },
        D: { core: '#ffffff', mid: '#c8f2ff', glow: '#66c9ff', ring: '#bdf4ff', pulsar: true },
        H: { core: '#080b12', mid: '#121826', glow: '#ff944d', ring: '#ffb366', blackHole: true },
        W: { core: '#ebe6ff', mid: '#a694ff', glow: '#6f52ff', ring: '#a694ff' },
        C: { core: '#ffd099', mid: '#ff8533', glow: '#cc4400', ring: '#ff8533' },
        S: { core: '#ffd4a3', mid: '#ff944d', glow: '#d9480f', ring: '#ff944d' },
        TTS: { core: '#ffe5bf', mid: '#ffb366', glow: '#ff7a1f', ring: '#ffb366' },
        AEBE: { core: '#ebf7ff', mid: '#99d6ff', glow: '#4db8ff', ring: '#99d6ff' }
    };

    function injectOrreryStylesOnce() {
        const existing = document.getElementById('edOrreryHudStyles');
        if (existing) existing.remove();
        const st = document.createElement('style');
        st.id = 'edOrreryHudStyles';
        st.textContent = `
            .ed-orrery-mode-group,
            .ed-orrery-view-group {
                display: inline-flex;
                border: 1px solid rgba(140, 172, 208, 0.26);
                border-radius: 2px;
                background: rgba(6, 11, 20, 0.72);
                overflow: hidden;
            }
            .ed-orrery-mode-btn {
                border: none !important;
                border-radius: 0 !important;
                clip-path: none !important;
                margin: 0 !important;
                padding: 3px 8px !important;
                font-family: monospace;
                font-size: 10px !important;
                font-weight: bold;
                letter-spacing: 0.7px;
                cursor: pointer;
                background: transparent;
                color: #8fa3bc;
                transition: background 0.14s, color 0.14s;
                white-space: nowrap;
            }
            .ed-orrery-mode-btn:hover {
                color: #fff;
                background: rgba(255, 255, 255, 0.08);
            }
            .ed-orrery-mode-btn.active,
            .ed-orrery-mode-btn.active-view,
            .ed-orrery-mode-btn.active-true {
                background: rgba(0, 209, 255, 0.22);
                color: var(--ed-highlight, #00d1ff);
                box-shadow: inset 0 -2px 0 var(--ed-highlight, #00d1ff);
            }
            .ed-orrery-tool-btn {
                border: 1px solid rgba(140, 172, 208, 0.22) !important;
                border-radius: 2px !important;
                clip-path: none !important;
                background: rgba(8, 14, 24, 0.65);
                color: #9bb0c9;
                font-family: monospace;
                font-size: 10px !important;
                font-weight: bold;
                letter-spacing: 0.5px;
                padding: 2px 7px !important;
                line-height: 1.3;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.14s, color 0.14s, border-color 0.14s;
            }
            .ed-orrery-tool-btn:hover {
                color: #fff;
                background: rgba(255, 255, 255, 0.09);
                border-color: rgba(140, 172, 208, 0.48) !important;
            }
            .ed-orrery-tool-btn.is-active {
                background: rgba(0, 209, 255, 0.18);
                color: var(--ed-highlight, #00d1ff);
                border-color: rgba(0, 209, 255, 0.45) !important;
            }
            .ed-orrery-tool-btn.is-peak {
                color: var(--ed-warning, #ffcc00);
                border-color: rgba(255, 204, 0, 0.35) !important;
            }
            .ed-orrery-tool-btn.is-peak:hover {
                background: rgba(255, 204, 0, 0.14);
                color: #fff;
            }

            /* VERTICAL ZOOM SLIDER — SCALES DYNAMICALLY WITH WINDOW HEIGHT */
            .ed-orrery-vzoom-wrap {
                position: absolute;
                right: 8px;
                top: 10px;
                bottom: 26px;
                width: 28px;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 5px;
                padding: 5px 4px;
                background: rgba(7, 12, 20, 0.78);
                border: 1px solid rgba(0, 209, 255, 0.28);
                z-index: 4;
                user-select: none;
                box-sizing: border-box;
            }
            .ed-orrery-vzoom-rail {
                position: relative;
                flex: 1 1 auto;
                min-height: 36px;
                width: 18px;
                cursor: ns-resize;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .ed-orrery-vzoom-bar {
                position: absolute;
                top: 4px;
                bottom: 4px;
                left: 50%;
                transform: translateX(-50%);
                width: 4px;
                background: rgba(155, 176, 201, 0.24);
                border-radius: 2px;
                pointer-events: none;
            }
            .ed-orrery-vzoom-fill {
                position: absolute;
                left: 50%;
                bottom: 4px;
                transform: translateX(-50%);
                width: 4px;
                height: 45%;
                background: linear-gradient(to top, rgba(0, 209, 255, 0.35), var(--ed-highlight, #00d1ff));
                border-radius: 2px;
                pointer-events: none;
            }
            .ed-orrery-vzoom-thumb {
                position: absolute;
                left: 50%;
                bottom: 45%;
                transform: translate(-50%, 50%);
                width: 14px;
                height: 10px;
                border-radius: 2px;
                background: var(--ed-highlight, #00d1ff);
                border: 1px solid #04101a;
                box-shadow: 0 0 7px rgba(0, 209, 255, 0.8);
                pointer-events: none;
            }

            /* LEFT-SIDE VERTICAL MAP OVERLAY TOGGLE DOCK (ALL/HIDE, SCAN, BIO, MINE, STN, YOU) */
            .ed-orrery-left-dock {
                position: absolute;
                left: 10px;
                top: 10px;
                display: flex;
                flex-direction: column;
                gap: 3px;
                padding: 4px 4px;
                background: rgba(6, 11, 20, 0.86);
                border: 1px solid rgba(0, 209, 255, 0.28);
                z-index: 4;
                user-select: none;
                box-sizing: border-box;
                min-width: 78px;
                max-height: calc(100% - 112px);
                overflow-y: auto;
            }
            .ed-orrery-ov-btn {
                display: inline-flex;
                align-items: center;
                justify-content: flex-start;
                gap: 5px;
                width: 100%;
                padding: 2.5px 5px;
                border: 1px solid rgba(140, 172, 208, 0.20);
                border-radius: 2px;
                background: rgba(8, 14, 24, 0.65);
                color: #7d92ac;
                font-family: monospace;
                font-size: 9.5px;
                font-weight: bold;
                letter-spacing: 0.35px;
                cursor: pointer;
                transition: background 0.14s, color 0.14s, border-color 0.14s;
                box-sizing: border-box;
            }
            .ed-orrery-ov-btn .ov-cnt {
                margin-left: auto;
                font-size: 8.5px;
                opacity: 0.85;
                padding-left: 4px;
            }
            .ed-orrery-ov-btn .ov-cnt.is-zero {
                opacity: 0.32;
            }
            .ed-orrery-ov-btn:hover {
                color: #fff;
                background: rgba(255, 255, 255, 0.10);
                border-color: rgba(140, 172, 208, 0.50);
            }
            .ed-orrery-ov-btn.is-on {
                background: rgba(0, 209, 255, 0.16);
                color: var(--ed-highlight, #00d1ff);
                border-color: rgba(0, 209, 255, 0.52);
            }
            .ed-orrery-ov-btn.is-empty-hidden {
                display: none;
            }
            .ed-orrery-ov-btn.is-on[data-ov="orbital"] {
                background: rgba(255, 152, 56, 0.16);
                color: #ff9838;
                border-color: rgba(255, 152, 56, 0.55);
            }
            .ed-orrery-ov-btn.is-on[data-ov="sites"] {
                background: rgba(56, 217, 255, 0.15);
                color: #38d9ff;
                border-color: rgba(56, 217, 255, 0.52);
            }
            .ed-orrery-ov-btn.is-on[data-ov="bio"] {
                background: rgba(0, 255, 102, 0.15);
                color: var(--ed-green, #00ff66);
                border-color: rgba(0, 255, 102, 0.52);
            }
            .ed-orrery-ov-btn.is-on[data-ov="scan"] {
                background: color-mix(in srgb, var(--ed-orange, #ff7100) 16%, transparent);
                color: var(--ed-orange, #ff7100);
                border-color: color-mix(in srgb, var(--ed-orange, #ff7100) 55%, transparent);
            }
            .ed-orrery-ov-btn.is-on[data-ov="mining"] {
                background: rgba(255, 209, 102, 0.16);
                color: #ffd166;
                border-color: rgba(255, 209, 102, 0.55);
            }
            .ed-orrery-ov-sep {
                height: 1px;
                background: rgba(140, 172, 208, 0.24);
                margin: 2px 2px;
            }
            .ed-orrery-ov-btn.is-master {
                justify-content: center;
                padding: 3px 4px;
                font-size: 9px;
                letter-spacing: 0.6px;
                border-bottom: 1px solid rgba(0, 209, 255, 0.30);
                margin-bottom: 1px;
                color: #c8d8eb;
            }
            .ed-orrery-ov-btn.is-master:hover {
                background: rgba(0, 209, 255, 0.22);
                color: #fff;
            }

            /* INTERACTIVE CORNER AXIS GIZMO (X-Y IN 2D / X-Y-Z IN 3D) */
            .ed-orrery-gizmo-hit {
                position: absolute;
                left: 10px;
                bottom: 24px;
                width: 72px;
                height: 72px;
                z-index: 4;
                cursor: pointer;
                background: transparent;
                border: 1px solid transparent;
                border-radius: 2px;
                transition: border-color 0.14s, background 0.14s;
            }
            .ed-orrery-gizmo-hit:hover {
                border-color: rgba(0, 209, 255, 0.45);
                background: rgba(0, 209, 255, 0.06);
            }

            .ed-orrery-mini-btn {
                background: rgba(0, 0, 0, 0.55);
                color: var(--ed-highlight, #00d1ff);
                border: 1px solid rgba(140, 172, 208, 0.25);
                font-family: monospace;
                font-size: 10px;
                line-height: 1;
                width: 18px;
                height: 18px;
                padding: 0;
                cursor: pointer;
                flex-shrink: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            .ed-orrery-mini-btn:hover {
                background: rgba(0, 209, 255, 0.22);
                color: #fff;
            }
            .ed-orrery-zoom-pct {
                font-family: monospace;
                font-size: 8.5px;
                color: #9bb0c9;
                letter-spacing: 0.3px;
                flex-shrink: 0;
            }
            .ed-orrery-shell.is-expanded {
                position: fixed !important;
                inset: 0 !important;
                width: 100vw !important;
                height: 100vh !important;
                max-width: none !important;
                max-height: none !important;
                z-index: 9500 !important;
                border: none !important;
                margin: 0 !important;
                box-shadow: 0 0 0 2px var(--ed-highlight, #00d1ff) inset !important;
            }
            .ed-orrery-fs-only {
                display: none;
                align-items: center;
                gap: 4px;
            }
            .ed-orrery-shell.is-expanded .ed-orrery-fs-only {
                display: inline-flex;
            }
            .ed-orrery-fs-select {
                background: rgba(8, 14, 24, 0.94);
                border: 1px solid rgba(0, 209, 255, 0.35);
                color: #d8e6f5;
                font-family: monospace;
                font-size: 10px;
                padding: 2px 6px;
                border-radius: 2px;
                max-width: 175px;
                cursor: pointer;
                outline: none;
            }
            .ed-orrery-fs-select:focus {
                border-color: var(--ed-orange, #ff7100);
            }
            .ed-orrery-fs-sep {
                width: 1px;
                height: 14px;
                background: rgba(140, 172, 208, 0.28);
                margin: 0 2px;
            }

            /* TOP-RIGHT FLOATING SYSTEM COVAS BUTTON (FULLSCREEN ONLY — PANEL HEADER ALREADY HAS COVAS) */
            .ed-orrery-sys-covas-dock {
                position: absolute;
                right: 44px;
                top: 10px;
                z-index: 4;
                display: none;
                align-items: center;
                gap: 4px;
                user-select: none;
            }
            .ed-orrery-shell.is-expanded .ed-orrery-sys-covas-dock:not(.is-hidden) {
                display: inline-flex;
            }
            /* DEDICATED SYSTEM-WIDE ORBITAL FACILITIES BAR (CC-03: 1 GROUP BUTTON PER TYPE, NO SCROLLBAR) */
            .ed-orrery-orbital-bar {
                display: none;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
                padding: 4px 8px;
                background: rgba(6, 10, 18, 0.94);
                border-bottom: 1px solid rgba(0, 209, 255, 0.22);
                overflow: hidden;
                flex-shrink: 0;
                z-index: 5;
                user-select: none;
            }
            .ed-orrery-orbital-bar.has-items {
                display: flex;
            }
            .ed-orrery-orbital-lbl {
                font-family: monospace;
                font-size: 9.5px;
                font-weight: bold;
                letter-spacing: 0.7px;
                color: #7d96b2;
                white-space: nowrap;
                flex-shrink: 0;
                margin-right: 2px;
            }
            .ed-orrery-orb-chip {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 2.5px 7px;
                background: rgba(10, 17, 29, 0.92);
                border: 1px solid rgba(140, 172, 208, 0.28);
                border-radius: 2px;
                color: #dce8f5;
                font-family: monospace;
                font-size: 10px;
                font-weight: bold;
                white-space: nowrap;
                cursor: pointer;
                flex-shrink: 0;
                transition: background 0.14s, border-color 0.14s, color 0.14s;
            }
            .ed-orrery-orb-chip:hover {
                background: rgba(255, 255, 255, 0.11);
                border-color: rgba(255, 255, 255, 0.55);
                color: #ffffff;
            }
            .ed-orrery-orb-chip.is-selected {
                background: rgba(0, 209, 255, 0.18);
                border-color: var(--ed-highlight, #00d1ff);
                box-shadow: 0 0 8px rgba(0, 209, 255, 0.26);
                color: #ffffff;
            }
            .ed-orrery-orb-chip.is-you {
                border-color: var(--ed-highlight, #00d1ff);
                box-shadow: inset 0 0 0 1px rgba(0, 209, 255, 0.45);
            }
            .ed-orrery-orb-chip-dist {
                font-weight: normal;
                font-size: 9px;
                color: #8fa6c2;
            }
            .ed-orrery-orb-chip-you {
                font-size: 8.5px;
                padding: 0.5px 4px;
                border-radius: 2px;
                background: rgba(0, 209, 255, 0.22);
                border: 1px solid var(--ed-highlight, #00d1ff);
                color: #ffffff;
                letter-spacing: 0.4px;
            }

            /* RIGHT-DOCKED NON-DIMMING DOSSIER POPUP WINDOW (WORKS IN PANEL MODE & FULLSCREEN) */
            .ed-orrery-popup-wrap {
                position: absolute;
                top: 40px;
                right: 44px;
                bottom: 24px;
                width: min(390px, calc(100% - 134px));
                z-index: 16;
                display: none;
                flex-direction: column;
                align-items: stretch;
                justify-content: flex-start;
                padding: 0;
                background: transparent;
                pointer-events: none;
                box-sizing: border-box;
            }
            .ed-orrery-popup-wrap.is-open {
                display: flex;
            }
            .ed-orrery-popup-card {
                width: 100%;
                max-width: 100%;
                max-height: 100%;
                display: flex;
                flex-direction: column;
                background: rgba(7, 12, 22, 0.94);
                border: 1px solid var(--ed-highlight, #00d1ff);
                box-shadow: 0 8px 28px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(0, 209, 255, 0.16) inset;
                font-family: monospace;
                color: #dce6f2;
                overflow: hidden;
                pointer-events: auto;
            }
            .ed-orrery-popup-hdr {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                gap: 8px;
                padding: 9px 11px;
                background: linear-gradient(90deg, rgba(0, 209, 255, 0.12), color-mix(in srgb, var(--ed-orange, #ff7100) 8%, transparent));
                border-bottom: 1px solid rgba(0, 209, 255, 0.28);
                flex-shrink: 0;
            }
            .ed-orrery-popup-body {
                padding: 9px 11px 11px;
                overflow-y: auto;
                flex: 1 1 auto;
                font-size: 11px;
                line-height: 1.45;
            }
            .ed-orrery-popup-sec {
                margin-top: 9px;
                padding-top: 7px;
                border-top: 1px dashed rgba(140, 172, 208, 0.22);
            }
            .ed-orrery-popup-sec:first-child {
                margin-top: 0;
                padding-top: 0;
                border-top: none;
            }
            .ed-orrery-popup-sec-title {
                color: var(--ed-highlight, #00d1ff);
                font-weight: bold;
                font-size: 10px;
                letter-spacing: 0.9px;
                margin-bottom: 5px;
                text-transform: uppercase;
            }
            .ed-orrery-popup-kv-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 4px 10px;
            }
            .ed-orrery-popup-kv {
                display: flex;
                justify-content: space-between;
                gap: 6px;
                padding: 2px 0;
                border-bottom: 1px solid rgba(255, 255, 255, 0.04);
                font-size: 10.5px;
            }
            .ed-orrery-popup-kv-k {
                color: #8fa3bc;
                white-space: nowrap;
            }
            .ed-orrery-popup-kv-v {
                color: #e6eff9;
                font-weight: bold;
                text-align: right;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .ed-orrery-popup-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 1px 6px;
                border-radius: 2px;
                font-size: 9.5px;
                font-weight: bold;
                border: 1px solid rgba(140, 172, 208, 0.30);
                background: rgba(12, 20, 34, 0.85);
            }
            .ed-orrery-popup-fac-row {
                display: flex;
                flex-direction: column;
                gap: 2px;
                padding: 5px 7px;
                margin-bottom: 4px;
                background: rgba(0, 0, 0, 0.42);
                border: 1px solid rgba(140, 172, 208, 0.20);
                border-radius: 2px;
            }
            .ed-orrery-popup-fac-row.is-focus {
                border-color: var(--ed-orange, #ff7100);
                background: color-mix(in srgb, var(--ed-orange, #ff7100) 10%, transparent);
            }
        `;
        document.head.appendChild(st);
    }

    // Deterministic pseudo-random [0..1) for stable surface detail & starfield
    function hashRand(seed) {
        const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
        return x - Math.floor(x);
    }

    function getStarPalette(starType) {
        const raw = String(starType || 'G').trim().toUpperCase();
        if (raw === 'SUPERMASSIVEBLACKHOLE' || raw === 'H') return STAR_COLORS.H;
        if (STAR_COLORS[raw]) return STAR_COLORS[raw];
        const primary = raw.split('_')[0];
        if (STAR_COLORS[primary]) return STAR_COLORS[primary];
        if (primary.startsWith('D')) return STAR_COLORS.D;
        if (primary.startsWith('W')) return STAR_COLORS.W;
        if (primary.startsWith('C')) return STAR_COLORS.C;
        const first = primary.charAt(0);
        return STAR_COLORS[first] || STAR_COLORS.G;
    }

    function getPlanetColor(b) {
        const pc = String(b.planetClass || '').toLowerCase();
        if (pc.includes('earthlike')) return { fill: '#2c8fd6', dark: '#0d2945', rim: '#7be8ff', accent: '#00ff66', kind: 'elw' };
        if (pc.includes('water world')) return { fill: '#2078c9', dark: '#092242', rim: '#7dd3ff', accent: '#00d1ff', kind: 'water' };
        if (pc.includes('water giant')) return { fill: '#3f8fd6', dark: '#153257', rim: '#82c8ff', accent: '#38bdf8', kind: 'gas' };
        if (pc.includes('ammonia')) return { fill: '#b88240', dark: '#3d280f', rim: '#ffd185', accent: '#ff9e2c', kind: 'ammonia' };
        if (pc.includes('metal rich')) return { fill: '#b56e4b', dark: '#381e12', rim: '#f0b88d', accent: '#ff8833', kind: 'rock' };
        if (pc.includes('high metal content')) return { fill: '#8c7e70', dark: '#29221d', rim: '#d1c2ad', accent: '#c9a679', kind: 'rock' };
        if (pc.includes('class i') && pc.includes('gas')) return { fill: '#cbb694', dark: '#453b2b', rim: '#eddcc2', accent: '#d9c3a3', kind: 'gas' };
        if (pc.includes('class ii') && pc.includes('gas')) return { fill: '#dad7d0', dark: '#4f4e4a', rim: '#ffffff', accent: '#e0e6ed', kind: 'gas' };
        if (pc.includes('class iii') && pc.includes('gas')) return { fill: '#4e7eb8', dark: '#162840', rim: '#8cb8f0', accent: '#6fa4eb', kind: 'gas' };
        if (pc.includes('class iv') && pc.includes('gas')) return { fill: '#854e3e', dark: '#2b150f', rim: '#c47b64', accent: '#d97b54', kind: 'gas' };
        if (pc.includes('class v') && pc.includes('gas')) return { fill: '#b86d42', dark: '#3d2010', rim: '#f0b27a', accent: '#ff944d', kind: 'gas' };
        if (pc.includes('helium')) return { fill: '#a9a4bf', dark: '#312e3d', rim: '#d9d4eb', accent: '#bfb8db', kind: 'gas' };
        if (pc.includes('gas giant')) return { fill: '#bd9a6e', dark: '#3d2e1b', rim: '#e6c89e', accent: '#d9ab73', kind: 'gas' };
        if (pc.includes('rocky ice')) return { fill: '#8fa4b8', dark: '#26313d', rim: '#c8dce8', accent: '#9bc2d9', kind: 'ice' };
        if (pc.includes('icy')) return { fill: '#a6c9de', dark: '#2b4052', rim: '#d9f2ff', accent: '#80d4ff', kind: 'ice' };
        if (pc.includes('rocky')) return { fill: '#8f7d6e', dark: '#2b231d', rim: '#c2b0a0', accent: '#a89687', kind: 'rock' };
        return { fill: '#7d8fa3', dark: '#212a36', rim: '#b8c8db', accent: '#9bb0c9', kind: 'rock' };
    }



    // =========================================================================
    // DATA-DRIVEN MULTI-RINGS, LAVA WORLDS & TRUE-TILT PLANET SPIN HELPERS
    // =========================================================================
    function getAxialTiltRad(b) {
        if (!b || b.axialTilt === null || b.axialTilt === undefined) return 0;
        const raw = Number(b.axialTilt);
        if (Number.isNaN(raw)) return 0;
        // ED Journal Scan event supplies AxialTilt in radians (-PI..+PI);
        // gracefully convert if an external source supplies degrees (> 3.2)
        return Math.abs(raw) > 3.2 ? (raw * DEG2RAD) : raw;
    }

    function getAxialTiltDeg(b) {
        return getAxialTiltRad(b) * (180 / Math.PI);
    }

    function getLavaProfile(b) {
        if (window.EDPlanetRenderer && typeof window.EDPlanetRenderer.getLavaProfile === 'function') {
            return window.EDPlanetRenderer.getLavaProfile(b);
        }
        if (!b || b.bodyType === 'Star' || b.landable) return { isLava: false, intensity: 0 };
        const pc = String(b.planetClass || '').toLowerCase();
        const isSolid = pc.includes('metal rich') || pc.includes('high metal content') || pc.includes('rocky');
        if (!isSolid || pc.includes('icy') || pc.includes('ice')) return { isLava: false, intensity: 0 };
        const temp = Number(b.tempK || 0);
        const volc = String(b.volcanism || '').toLowerCase();
        const hasMagma = volc.includes('magma');
        if ((!hasMagma || temp < 1050) && temp < 1500) return { isLava: false, intensity: 0 };
        const rawInt = (temp - 980) / 1100;
        const boost = hasMagma && volc.includes('major') ? 0.14 : (hasMagma ? 0.05 : 0);
        return { isLava: true, intensity: Math.max(0.24, Math.min(1.0, rawInt + boost)), hasMagma };
    }

    function getPlanetaryRingPalette(ringClass) {
        const rc = String(ringClass || '').toLowerCase();
        if (rc.includes('icy')) {
            return {
                label: 'Icy',
                rgb: [176, 224, 255],
                hiRgb: [232, 248, 255],
                edgeRgb: [204, 238, 255]
            };
        }
        if (rc.includes('metalrich') || rc.includes('metal rich')) {
            return {
                label: 'Metal Rich',
                rgb: [216, 152, 98],
                hiRgb: [246, 198, 148],
                edgeRgb: [238, 178, 124]
            };
        }
        if (rc.includes('metallic')) {
            return {
                label: 'Metallic',
                rgb: [236, 194, 118],
                hiRgb: [255, 232, 170],
                edgeRgb: [250, 214, 140]
            };
        }
        // Rocky (default)
        return {
            label: 'Rocky',
            rgb: [194, 174, 148],
            hiRgb: [232, 216, 194],
            edgeRgb: [218, 198, 172]
        };
    }

    function computeRingDensity(ring) {
        const massMT = Number(ring.massMT || 0);
        const rInKm = Number(ring.innerRad || 0) / 1000;
        const rOutKm = Number(ring.outerRad || 0) / 1000;
        if (massMT <= 0 || rOutKm <= rInKm) return 0.56;
        const areaKm2 = Math.PI * (rOutKm * rOutKm - rInKm * rInKm);
        if (areaKm2 <= 0) return 0.56;
        const rho = massMT / areaKm2; // MT per km^2
        return Math.max(0.22, Math.min(0.92, 0.46 + 0.28 * Math.log10(Math.max(0.04, rho))));
    }

    function buildRingLayers(ringsArr, radKm) {
        if (!Array.isArray(ringsArr) || ringsArr.length === 0 || radKm <= 0) return null;
        const valid = ringsArr
            .filter(r => Number(r.innerRad || 0) > 0 && Number(r.outerRad || 0) > Number(r.innerRad || 0))
            .slice()
            .sort((a, b) => Number(a.innerRad) - Number(b.innerRad));
        if (valid.length === 0) return null;

        const minIn = Number(valid[0].innerRad);
        const maxOut = valid.reduce((m, r) => Math.max(m, Number(r.outerRad)), 0);
        if (maxOut <= minIn) return null;

        const logDenom = Math.log(maxOut / minIn);
        const linDenom = maxOut - minIn;
        const mapNorm = (radM) => {
            const lin = (radM - minIn) / Math.max(1, linDenom);
            const lg = logDenom > 1e-6 ? (Math.log(Math.max(minIn, radM) / minIn) / logDenom) : lin;
            // Blend 58% log + 42% linear so tight inner rings and broad outer rings stay legible while keeping real gaps
            return Math.max(0, Math.min(1, lg * 0.58 + lin * 0.42));
        };

        const layers = valid.map((r, idx) => {
            const rIn = Number(r.innerRad);
            const rOut = Number(r.outerRad);
            let u0 = mapNorm(rIn);
            let u1 = mapNorm(rOut);

            // Subtle hairline division when adjacent rings touch (e.g. A Ring -> B Ring), while preserving real gaps
            if (idx > 0) {
                const prevOut = Number(valid[idx - 1].outerRad);
                if (rIn <= prevOut * 1.02) {
                    u0 = Math.min(u1 - 0.04, u0 + 0.014);
                }
            }
            if (u1 - u0 < 0.05) {
                const mid = (u0 + u1) * 0.5;
                u0 = Math.max(0, mid - 0.025);
                u1 = Math.min(1, mid + 0.025);
            }

            const pal = getPlanetaryRingPalette(r.ringClass);
            const density = computeRingDensity(r);
            const rng = createSeededRng(hashStr32(`${r.name || 'ring'}|${idx}|${Math.round(rIn / 1000)}`));
            const subBands = [];
            const subCount = 3 + Math.floor(rng() * 3);
            for (let s = 0; s < subCount; s++) {
                const f0 = (s / subCount) + rng() * 0.06;
                const f1 = Math.min(0.98, f0 + (0.08 + rng() * 0.16));
                const bright = rng() > 0.45;
                const alphaMul = bright ? (0.14 + rng() * 0.24) : -(0.12 + rng() * 0.20);
                subBands.push({ f0, f1, alphaMul });
            }

            return {
                name: r.name || `Ring ${idx + 1}`,
                ringClass: r.ringClass || 'Rocky',
                ringClassLabel: pal.label,
                innerRadM: rIn,
                outerRadM: rOut,
                massMT: Number(r.massMT || 0),
                u0,
                u1,
                density,
                palette: pal,
                subBands
            };
        });

        return { minIn, maxOut, layers };
    }

    function buildPlanetSurfaceSpec(b, pal, seedKey) {
        const rng = createSeededRng(hashStr32(seedKey || String(b.name || b.bodyId || 'body')));
        const lava = getLavaProfile(b);
        const kind = lava.isLava ? 'lava' : (pal?.kind || 'rock');
        const spec = {
            kind,
            lava,
            bands: [],
            spots: [],
            continents: [],
            clouds: [],
            craters: [],
            cracks: [],
            hasIceCaps: false
        };

        if (kind === 'lava') {
            const crackCount = 6 + Math.floor(lava.intensity * 5);
            for (let c = 0; c < crackCount; c++) {
                let lon = (rng() * 2 - 1) * Math.PI;
                let lat = (rng() * 1.4 - 0.7);
                const segs = 4 + Math.floor(rng() * 4);
                const pts = [{ lon, lat }];
                const dirLon = (rng() > 0.5 ? 1 : -1) * (0.18 + rng() * 0.24);
                const dirLat = (rng() - 0.5) * 0.28;
                for (let s = 0; s < segs; s++) {
                    lon += dirLon + (rng() - 0.5) * 0.22;
                    lat = Math.max(-1.15, Math.min(1.15, lat + dirLat + (rng() - 0.5) * 0.26));
                    pts.push({ lon, lat });
                }
                spec.cracks.push({ pts, widthMul: 0.7 + rng() * 0.85, hot: rng() < lava.intensity });
            }
            for (let k = 0; k < 6; k++) {
                spec.craters.push({
                    lon: (rng() * 2 - 1) * Math.PI,
                    lat: (rng() * 1.3 - 0.65),
                    r: 0.11 + rng() * 0.14
                });
            }
        } else if (kind === 'gas' || kind === 'ammonia') {
            const bandCnt = kind === 'gas' ? 7 : 5;
            for (let bi = 0; bi < bandCnt; bi++) {
                const lat = -0.82 + ((bi + 0.5) / bandCnt) * 1.64;
                spec.bands.push({
                    lat,
                    halfH: 0.08 + rng() * 0.10,
                    isLight: bi % 2 === 0,
                    alpha: 0.10 + rng() * 0.11
                });
            }
            const spotCnt = kind === 'gas' ? 4 : 3;
            for (let s = 0; s < spotCnt; s++) {
                spec.spots.push({
                    lon: (rng() * 2 - 1) * Math.PI,
                    lat: (rng() * 1.1 - 0.55),
                    rx: 0.16 + rng() * 0.18,
                    ry: 0.07 + rng() * 0.08,
                    driftMul: 0.82 + rng() * 0.36,
                    isLight: rng() > 0.45
                });
            }
        } else if (kind === 'elw') {
            spec.hasIceCaps = true;
            for (let c = 0; c < 8; c++) {
                spec.continents.push({
                    lon: (rng() * 2 - 1) * Math.PI,
                    lat: (rng() * 1.25 - 0.625),
                    rx: 0.22 + rng() * 0.24,
                    ry: 0.14 + rng() * 0.16,
                    rot: (rng() - 0.5) * 1.2
                });
            }
            for (let cl = 0; cl < 6; cl++) {
                spec.clouds.push({
                    lon: (rng() * 2 - 1) * Math.PI,
                    lat: (rng() * 1.3 - 0.65),
                    rx: 0.24 + rng() * 0.28,
                    ry: 0.06 + rng() * 0.07,
                    driftMul: 1.18 + rng() * 0.18
                });
            }
        } else if (kind === 'water') {
            spec.hasIceCaps = Number(b.tempK || 270) < 295;
            for (let cl = 0; cl < 7; cl++) {
                spec.clouds.push({
                    lon: (rng() * 2 - 1) * Math.PI,
                    lat: (rng() * 1.3 - 0.65),
                    rx: 0.26 + rng() * 0.30,
                    ry: 0.07 + rng() * 0.07,
                    driftMul: 1.0 + rng() * 0.25
                });
            }
        } else {
            // Rocky / Ice / HMC / Metal-Rich
            const cnt = 8;
            for (let c = 0; c < cnt; c++) {
                spec.craters.push({
                    lon: (rng() * 2 - 1) * Math.PI,
                    lat: (rng() * 1.35 - 0.675),
                    r: 0.10 + rng() * 0.17,
                    isLight: kind === 'ice' ? (rng() > 0.45) : (rng() > 0.78)
                });
            }
        }

        // Spin angular speed (rad/sec for visual animation)
        const rotRaw = b.rotationPeriodDays;
        const rotDays = (rotRaw !== null && rotRaw !== undefined && !Number.isNaN(Number(rotRaw))) ? Number(rotRaw) : null;
        const isLocked = !!b.tidalLock;
        let visOmega = 0;
        if (!isLocked && rotDays !== null && Math.abs(rotDays) > 0.001) {
            const absD = Math.max(0.08, Math.abs(rotDays));
            const visPeriodSec = Math.max(6.5, Math.min(72, 15.0 * Math.pow(absD, 0.32)));
            const dir = rotDays < 0 ? -1 : 1; // Negative RotationPeriod = retrograde spin
            visOmega = (TWO_PI / visPeriodSec) * dir;
        }
        spec.rotDays = rotDays;
        spec.isLocked = isLocked;
        spec.isRetrograde = rotDays !== null && rotDays < 0;
        spec.visOmega = visOmega;
        spec.tiltRad = getAxialTiltRad(b);
        spec.tiltDeg = spec.tiltRad * (180 / Math.PI);
        spec.phase0 = rng() * TWO_PI;

        return spec;
    }

    function wrapAnglePI(a) {
        let x = (a + Math.PI) % TWO_PI;
        if (x < 0) x += TWO_PI;
        return x - Math.PI;
    }

    // =========================================================================
    // ASTEROID BELT HELPERS (Hybrid Option 1 Particulate Field + Option 2 Band)
    // =========================================================================
    function hashStr32(str) {
        let h = 2166136261 >>> 0;
        const s = String(str || '');
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function createSeededRng(seed) {
        let a = (seed >>> 0) || 1337;
        return function () {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function getBeltPalette(ringClass) {
        const rc = String(ringClass || '').toLowerCase();
        if (rc.includes('icy')) {
            return {
                label: 'Icy',
                bandFill: 'rgba(130, 212, 248, 0.065)',
                bandFillHover: 'rgba(130, 212, 248, 0.14)',
                edgeStroke: 'rgba(148, 224, 255, 0.30)',
                edgeStrokeHover: 'rgba(175, 236, 255, 0.72)',
                tickStroke: 'rgba(148, 224, 255, 0.22)',
                rockDark: '#688ea8',
                rockMid: '#a9d7ee',
                rockLit: '#e6f7ff',
                dust: 'rgba(182, 232, 255, 0.56)',
                badgeColor: '#8ad8ff'
            };
        }
        if (rc.includes('metalrich') || rc.includes('metal rich')) {
            return {
                label: 'Metal Rich',
                bandFill: 'rgba(224, 152, 82, 0.068)',
                bandFillHover: 'rgba(235, 165, 92, 0.145)',
                edgeStroke: 'rgba(238, 168, 94, 0.32)',
                edgeStrokeHover: 'rgba(255, 196, 125, 0.74)',
                tickStroke: 'rgba(238, 168, 94, 0.22)',
                rockDark: '#7a5234',
                rockMid: '#c98e57',
                rockLit: '#f3cfa0',
                dust: 'rgba(240, 185, 125, 0.52)',
                badgeColor: '#f0b16a'
            };
        }
        if (rc.includes('metallic')) {
            return {
                label: 'Metallic',
                bandFill: 'rgba(246, 194, 92, 0.075)',
                bandFillHover: 'rgba(255, 206, 108, 0.16)',
                edgeStroke: 'rgba(255, 204, 102, 0.36)',
                edgeStrokeHover: 'rgba(255, 224, 142, 0.78)',
                tickStroke: 'rgba(255, 204, 102, 0.25)',
                rockDark: '#856b38',
                rockMid: '#d9b56c',
                rockLit: '#fff0bd',
                dust: 'rgba(255, 224, 148, 0.58)',
                badgeColor: '#ffd166'
            };
        }
        // Rocky (default)
        return {
            label: 'Rocky',
            bandFill: 'rgba(210, 164, 108, 0.062)',
            bandFillHover: 'rgba(226, 178, 118, 0.138)',
            edgeStroke: 'rgba(222, 174, 114, 0.28)',
            edgeStrokeHover: 'rgba(245, 202, 140, 0.70)',
            tickStroke: 'rgba(222, 174, 114, 0.20)',
            rockDark: '#6b5e50',
            rockMid: '#b59d82',
            rockLit: '#e6d3b8',
            dust: 'rgba(218, 194, 162, 0.48)',
            badgeColor: '#d4b48c'
        };
    }

    function formatReserveLevel(res) {
        const raw = String(res || '').replace(/^ReserveLevel_/i, '').replace(/Resources$/i, '').trim();
        if (!raw) return '';
        return `${raw} Reserves`;
    }

    function formatBeltRadiusDist(meters) {
        const m = Number(meters || 0);
        if (!m || m <= 0) return '—';
        const ls = m / 299792458;
        if (ls >= 100) return `${Math.round(ls).toLocaleString()} ls`;
        if (ls >= 1) return `${ls.toFixed(1)} ls`;
        if (ls >= 0.05) return `${ls.toFixed(2)} ls`;
        const mm = m / 1e6;
        if (mm >= 1) return `${mm.toFixed(0)} Mm`;
        return `${Math.round(m / 1000).toLocaleString()} km`;
    }

    function buildBeltShortLabel(beltName, systemName, fallbackIdx) {
        const raw = String(beltName || '').trim();
        if (!raw) return `BELT ${fallbackIdx + 1}`;
        const sys = String(systemName || '').trim();
        let trimmed = raw;
        if (sys && raw.toLowerCase().startsWith(sys.toLowerCase())) {
            trimmed = raw.slice(sys.length).trim();
        }
        return (trimmed || raw).toUpperCase();
    }

    function makeAsteroidPolyVerts(rng) {
        const vc = 5 + Math.floor(rng() * 3);
        const verts = [];
        for (let k = 0; k < vc; k++) {
            const a = (k / vc) * TWO_PI + (rng() - 0.5) * 0.38;
            const rr = 0.58 + rng() * 0.50;
            verts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
        }
        return verts;
    }

    function generateBeltParticles3D(seedStr, count = 240) {
        const rng = createSeededRng(hashStr32(seedStr + '|3d_hd'));
        const pts = [];
        for (let i = 0; i < count; i++) {
            // Layered concentric density bands with organic scatter
            const bandPick = rng();
            const bandCenter = bandPick < 0.30 ? 0.28 : (bandPick < 0.72 ? 0.52 : 0.78);
            const uRad = Math.max(0.02, Math.min(0.98, bandCenter + (rng() + rng() - 1) * 0.24));
            const angle0 = rng() * Math.PI * 2;
            const yOff = (rng() + rng() - 1) * 0.62;
            const isChunk = rng() < 0.40;
            const size = isChunk ? (1.45 + rng() * 1.95) : (0.70 + rng() * 0.85);
            const shade = rng();
            const rot = rng() * Math.PI * 2;
            const glint = isChunk && rng() < 0.26;
            const verts = isChunk ? makeAsteroidPolyVerts(rng) : null;
            // Keplerian differential shear: inner rocks orbit faster than outer rocks
            const speedMul = (1.22 - uRad * 0.42) * (0.90 + rng() * 0.20);
            pts.push({ uRad, angle0, yOff, isChunk, size, shade, rot, glint, verts, speedMul });
        }
        return pts;
    }

    function generateBeltParticles2D(seedStr, count = 115) {
        const rng = createSeededRng(hashStr32(seedStr + '|2d_hd'));
        const pts = [];
        for (let i = 0; i < count; i++) {
            const yNorm = (rng() * 2 - 1);
            // Taper width subtly toward top & bottom tips + slight orbital bow curve
            const envelope = 0.38 + 0.62 * Math.sqrt(Math.max(0.04, 1 - yNorm * yNorm * 0.80));
            const curveShift = (1 - yNorm * yNorm) * 0.22;
            const xNorm = ((rng() + rng() - 1) * envelope) + curveShift;
            const isChunk = rng() < 0.44;
            const size = isChunk ? (1.75 + rng() * 2.35) : (0.75 + rng() * 0.95);
            const shade = rng();
            const rot = rng() * Math.PI * 2;
            const glint = isChunk && rng() < 0.28;
            const crater = isChunk && size >= 2.6 && rng() < 0.55;
            const verts = isChunk ? makeAsteroidPolyVerts(rng) : null;
            pts.push({ xNorm, yNorm, isChunk, size, shade, rot, glint, crater, verts });
        }
        return pts;
    }

    function isRealOrreryBody(b) {
        if (!b) return false;
        const bt = String(b.bodyType || '').toLowerCase();
        if (bt === 'ring' || bt === 'belt' || bt === 'barycentre' || bt === 'barycenter' || bt === 'null') return false;
        const name = String(b.name || '');
        const shortName = String(b.shortName || '');
        if (/\b(ring|belt|cluster)\b/i.test(name) || /\b(ring|belt|cluster)\b/i.test(shortName)) return false;
        if (bt === 'star') return true;
        const pc = String(b.planetClass || '').trim();
        if (!pc || /^(unknown|none|ring|belt|planetary ring)$/i.test(pc)) return false;
        return true;
    }

    function bodyKeyOf(b) {
        return `${b.bodyId ?? 'x'}|${b.name || ''}`;
    }

    // Named planets/moons show true astronomical orbital designation (e.g. "6 a [Yamaha's Grave]", "3 a [Moon]", "4 [Mars]")
    // while procedural bodies keep their exact procedural label ("6", "4 a", "8"). NEVER uses flat internal Journal BodyID!
    function stripSysPrefixCaseInsensitive(name, sysName) {
        const n = String(name || '').trim();
        const s = String(sysName || '').trim();
        if (!n || !s) return n;
        if (n.toLowerCase().startsWith(s.toLowerCase() + ' ')) {
            return n.slice(s.length + 1).trim();
        }
        return n;
    }

    function normalizeProceduralSpacing(shortTxt) {
        let s = String(shortTxt || '').trim();
        if (!s) return s;
        // Normalize compact moon designations from EDSM (e.g. "4a" -> "4 a", "A 4a" -> "A 4 a")
        s = s.replace(/^((?:[A-Z]{1,5}\s+)?\d+)([a-z]{1,2})$/i, '$1 $2');
        return s;
    }

    function isProceduralBodyDesignation(shortTxt) {
        const txt = normalizeProceduralSpacing(shortTxt);
        if (!txt) return true;
        if (/^body\s+\d+$/i.test(txt)) return true;
        return /^(?:[A-Z]{1,5}\s+)?\d+(?:\s+[A-Za-z0-9]{1,2})*$/.test(txt);
    }

    function indexToMoonLetters(idx) {
        let n = Math.max(1, Math.floor(Number(idx) || 1));
        let out = '';
        while (n > 0) {
            n--;
            out = String.fromCharCode(97 + (n % 26)) + out;
            n = Math.floor(n / 26);
        }
        return out;
    }

    function moonLettersToIndex(str) {
        const s = String(str || '').trim().toLowerCase();
        if (!/^[a-z]+$/.test(s)) return 0;
        let val = 0;
        for (let i = 0; i < s.length; i++) {
            val = val * 26 + (s.charCodeAt(i) - 96);
        }
        return val;
    }

    function extractTrailingPlanetNum(procShort) {
        const m = String(procShort || '').trim().match(/^(?:[A-Z]{1,5}\s+)?(\d+)$/);
        return m ? Number(m[1]) : 0;
    }

    function extractTrailingMoonIndex(procShort) {
        const m = String(procShort || '').trim().match(/\s+([a-z]{1,2})$/i);
        return m ? moonLettersToIndex(m[1]) : 0;
    }

    function getRawShortBodyName(body, sysName) {
        return body.shortName
            ? stripSysPrefixCaseInsensitive(body.shortName, sysName)
            : stripSysPrefixCaseInsensitive(body.name || `Body ${body.bodyId ?? '?'}`, sysName);
    }

    function formatBodyDisplayLabel(body, sysName, isStar) {
        const rawShort = getRawShortBodyName(body, sysName);
        if (isStar) return rawShort || String(body.name || sysName || 'Star');
        return rawShort;
    }

    // Assign true astronomical orbital designations across an already-linked scene graph
    function assignTreeOrbitalDesignations(nodes, rootNodes, sysName) {
        if (!Array.isArray(nodes) || !Array.isArray(rootNodes)) return;

        const hasStarInSubtree = (nd, seen = null) => {
            if (!nd) return false;
            if (nd.isStar) return true;
            if (!nd.isBarycenter || !Array.isArray(nd.children)) return false;
            const vis = seen || new Set();
            if (vis.has(nd)) return false;
            vis.add(nd);
            return nd.children.some(c => hasStarInSubtree(c, vis));
        };

        const realStars = nodes
            .filter(n => !n.isBarycenter && n.isStar)
            .slice()
            .sort((a, b) => Number(a.bodyId ?? 999) - Number(b.bodyId ?? 999));
        const isMultiStar = realStars.length > 1;

        realStars.forEach((st, idx) => {
            const rawSh = st._rawShort || getRawShortBodyName(st.body, sysName);
            st._rawShort = rawSh;
            if (!isMultiStar) {
                st._starPrefix = '';
            } else if (/^[A-Z]{1,3}$/.test(rawSh)) {
                st._starPrefix = rawSh;
            } else {
                st._starPrefix = String.fromCharCode(65 + (idx % 26));
            }
            st.orbitalDesig = st._starPrefix || rawSh;
            st.displayLabel = rawSh || String(st.body?.name || sysName || 'Star');
        });

        const getAnchorStarPrefix = (nd) => {
            if (!nd) return '';
            if (nd.isStar) return nd._starPrefix || '';
            if (nd.isBarycenter) {
                const letters = [];
                const collect = (x, seen) => {
                    if (!x || seen.has(x)) return;
                    seen.add(x);
                    if (x.isStar && x._starPrefix) letters.push(x._starPrefix);
                    else if (x.isBarycenter && Array.isArray(x.children)) x.children.forEach(c => collect(c, seen));
                };
                collect(nd, new Set());
                const uniq = Array.from(new Set(letters)).sort();
                return uniq.join('');
            }
            return '';
        };

        const flattenNonStarMembers = (childrenList) => {
            const out = [];
            sortChildrenByOrbit(childrenList || []).forEach(ch => {
                if (!ch) return;
                if (ch.isBarycenter) {
                    if (!hasStarInSubtree(ch)) {
                        out.push(...flattenNonStarMembers(ch.children));
                    }
                } else if (!ch.isStar) {
                    out.push(ch);
                }
            });
            return out;
        };

        const visitedMoons = new Set();
        const assignMoonsRecursive = (parentNode, parentDesig) => {
            const moons = flattenNonStarMembers(parentNode.children);
            let moonIdx = 0;
            moons.forEach(m => {
                if (!m || visitedMoons.has(m)) return;
                visitedMoons.add(m);
                const rawSh = m._rawShort || getRawShortBodyName(m.body, sysName);
                m._rawShort = rawSh;
                if (isProceduralBodyDesignation(rawSh)) {
                    const normSh = normalizeProceduralSpacing(rawSh);
                    m.orbitalDesig = normSh;
                    m.displayLabel = normSh;
                    const parsed = extractTrailingMoonIndex(normSh);
                    moonIdx = parsed > moonIdx ? parsed : (moonIdx + 1);
                } else {
                    moonIdx++;
                    const letter = indexToMoonLetters(moonIdx);
                    const desig = parentDesig ? `${parentDesig} ${letter}` : letter;
                    m.orbitalDesig = desig;
                    m.displayLabel = `${desig} [${rawSh}]`;
                }
                if (m.children && m.children.length > 0) {
                    assignMoonsRecursive(m, m.orbitalDesig);
                }
            });
        };

        const visitedAnchors = new Set();
        const walkStellarAnchor = (anchorNode) => {
            if (!anchorNode || visitedAnchors.has(anchorNode)) return;
            visitedAnchors.add(anchorNode);
            if (anchorNode.isBarycenter) {
                sortChildrenByOrbit(anchorNode.children).forEach(ch => {
                    if (ch.isStar || (ch.isBarycenter && hasStarInSubtree(ch))) {
                        walkStellarAnchor(ch);
                    }
                });
            }
            const sPref = getAnchorStarPrefix(anchorNode);
            const planets = flattenNonStarMembers(anchorNode.children);
            let planetNum = 0;
            planets.forEach(pl => {
                if (!pl || visitedMoons.has(pl)) return;
                visitedMoons.add(pl);
                const rawSh = pl._rawShort || getRawShortBodyName(pl.body, sysName);
                pl._rawShort = rawSh;
                if (isProceduralBodyDesignation(rawSh)) {
                    const normSh = normalizeProceduralSpacing(rawSh);
                    pl.orbitalDesig = normSh;
                    pl.displayLabel = normSh;
                    const parsed = extractTrailingPlanetNum(normSh);
                    planetNum = parsed > planetNum ? parsed : (planetNum + 1);
                } else {
                    planetNum++;
                    const desig = sPref ? `${sPref} ${planetNum}` : `${planetNum}`;
                    pl.orbitalDesig = desig;
                    pl.displayLabel = `${desig} [${rawSh}]`;
                }
                if (pl.children && pl.children.length > 0) {
                    assignMoonsRecursive(pl, pl.orbitalDesig);
                }
            });
        };

        sortChildrenByOrbit(rootNodes).forEach(rn => {
            if (rn.isStar || (rn.isBarycenter && hasStarInSubtree(rn))) {
                walkStellarAnchor(rn);
            } else if (!rn.isBarycenter) {
                const rawSh = rn._rawShort || getRawShortBodyName(rn.body, sysName);
                rn.orbitalDesig = isProceduralBodyDesignation(rawSh) ? rawSh : '';
                rn.displayLabel = rawSh;
                if (rn.children && rn.children.length > 0) {
                    assignMoonsRecursive(rn, rn.orbitalDesig);
                }
            }
        });
    }

    // Lightweight cached standalone resolver so Explorer table/cards get the EXACT same orbital designations
    const _orbitalLabelCache = { sig: '', map: new Map() };
    function computeSystemOrbitalLabels(bodies, sysName = '') {
        const list = (Array.isArray(bodies) ? bodies : []).filter(isRealOrreryBody);
        const cleanSys = String(sysName || '').trim();
        const sig = `${cleanSys}|${list.length}|${list.map(b => `${b.bodyId}:${b.name || ''}`).join(',')}`;
        if (sig === _orbitalLabelCache.sig) return _orbitalLabelCache.map;

        const outMap = new Map();
        if (list.length === 0) {
            _orbitalLabelCache.sig = sig;
            _orbitalLabelCache.map = outMap;
            return outMap;
        }

        const nodes = [];
        const byId = new Map();
        const byShort = new Map();
        list.forEach(b => {
            const isStar = b.bodyType === 'Star';
            const rawShort = getRawShortBodyName(b, cleanSys);
            const nd = {
                key: bodyKeyOf(b),
                bodyId: b.bodyId,
                name: b.name || `Body ${b.bodyId}`,
                shortName: b.shortName || b.name || '',
                _rawShort: rawShort,
                displayLabel: rawShort,
                orbitalDesig: '',
                isStar,
                isBarycenter: false,
                body: b,
                parentNode: null,
                children: [],
                orbit: { aM: Number(b.semiMajorAxisM || 0) }
            };
            nodes.push(nd);
            byId.set(b.bodyId, nd);
            byShort.set(String(nd.shortName || '').toLowerCase(), nd);
        });

        const stars = nodes.filter(n => n.isStar).sort((a, b) => (a.body.distanceLS || 0) - (b.body.distanceLS || 0) || (a.bodyId - b.bodyId));
        const primaryRoot = stars[0] || nodes[0];
        const baryMap = new Map();
        const rootNodes = [];

        const getOrCreateBary = (pk, pid) => {
            if (baryMap.has(pk)) return baryMap.get(pk);
            const bn = {
                key: `bary|${pk}`,
                bodyId: pid,
                name: pk,
                shortName: '',
                displayLabel: '',
                isStar: false,
                isBarycenter: true,
                body: null,
                parentNode: null,
                children: [],
                orbit: null
            };
            baryMap.set(pk, bn);
            nodes.push(bn);
            return bn;
        };

        const wouldCycle = (p, c) => {
            if (!p || !c || p === c) return true;
            let cur = p, g = 0;
            while (cur && g++ < 128) {
                if (cur === c) return true;
                cur = cur.parentNode;
            }
            return false;
        };
        const attach = (p, c) => {
            if (!c) return;
            if (p && !wouldCycle(p, c)) {
                c.parentNode = p;
                if (!p.children.includes(c)) p.children.push(c);
            } else {
                c.parentNode = null;
                if (!rootNodes.includes(c)) rootNodes.push(c);
            }
        };
        const hasStarDesc = (nd, seen = null) => {
            if (!nd) return false;
            if (nd.isStar) return true;
            if (!nd.isBarycenter || !Array.isArray(nd.children)) return false;
            const vis = seen || new Set();
            if (vis.has(nd)) return false;
            vis.add(nd);
            return nd.children.some(c => hasStarDesc(c, vis));
        };

        nodes.filter(n => !n.isBarycenter).forEach(n => {
            const b = n.body;
            const chain = Array.isArray(b.parents) && b.parents.length > 0 ? b.parents : null;
            if (chain) {
                let curChild = n;
                let attachedReal = false;
                for (let ci = 0; ci < chain.length; ci++) {
                    const entry = chain[ci];
                    if (!entry || !entry.key) continue;
                    const ek = String(entry.key);
                    const eid = entry.id;
                    if (ek.startsWith('Null_')) {
                        const bn = getOrCreateBary(ek, eid);
                        if (!curChild.parentNode) attach(bn, curChild);
                        curChild = bn;
                    } else {
                        const rp = byId.get(eid);
                        if (rp && rp !== curChild) {
                            if (!curChild.parentNode) attach(rp, curChild);
                            attachedReal = true;
                            break;
                        }
                    }
                }
                if (!attachedReal && !curChild.parentNode) {
                    if (curChild === primaryRoot || curChild.isStar || curChild.isBarycenter) {
                        if (!rootNodes.includes(curChild)) rootNodes.push(curChild);
                    } else {
                        attach(primaryRoot, curChild);
                    }
                }
                return;
            }
            const pKey = String(b.parentKey || 'root');
            const pId = b.parentId;
            if (pKey === 'root' || pId === null || pId === undefined) {
                if (n === primaryRoot || n.isStar) {
                    if (!rootNodes.includes(n)) rootNodes.push(n);
                } else attach(primaryRoot, n);
            } else if (pKey.startsWith('Null_')) {
                attach(getOrCreateBary(pKey, pId), n);
            } else {
                const rp = byId.get(pId);
                if (rp && rp !== n) attach(rp, n);
                else if (n === primaryRoot || n.isStar) { if (!rootNodes.includes(n)) rootNodes.push(n); }
                else attach(primaryRoot, n);
            }
        });

        for (const bn of baryMap.values()) {
            if (bn.parentNode) continue;
            if (hasStarDesc(bn) || bn.bodyId === 0) {
                if (!rootNodes.includes(bn)) rootNodes.push(bn);
            } else {
                let matchedParent = null;
                const sample = bn.children[0];
                if (sample) {
                    const tokens = String(sample.shortName || '').trim().split(/\s+/);
                    if (tokens.length >= 2) {
                        matchedParent = byShort.get(tokens.slice(0, -1).join(' ').toLowerCase()) || null;
                    }
                }
                const host = matchedParent || primaryRoot;
                if (host && !wouldCycle(host, bn)) attach(host, bn);
                else if (!rootNodes.includes(bn)) rootNodes.push(bn);
            }
        }

        const cleanRoots = rootNodes.filter((rn, i, a) => rn && !rn.parentNode && a.indexOf(rn) === i);
        nodes.forEach(n => { if (!n.parentNode && !cleanRoots.includes(n)) cleanRoots.push(n); });
        assignTreeOrbitalDesignations(nodes, cleanRoots, cleanSys);

        nodes.forEach(n => {
            if (!n.isBarycenter) outMap.set(n.key, n.displayLabel);
        });
        _orbitalLabelCache.sig = sig;
        _orbitalLabelCache.map = outMap;
        return outMap;
    }
    window.computeSystemOrbitalLabels = computeSystemOrbitalLabels;

    function getPeriodSec(b) {
        if (!b) return 0;
        const exact = Number(b.orbitalPeriodSec || 0);
        if (exact > 0) return exact;
        const days = Number(b.orbitalPeriodDays || 0);
        return days > 0 ? days * 86400 : 0;
    }

    function solveEccentricAnomaly(M, e) {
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

    function buildOrbitBasis(b, fallbackIndex) {
        const aM = Number(b.semiMajorAxisM || 0);
        const e = Math.max(0, Math.min(0.95, Number(b.eccentricity || 0)));
        const T = getPeriodSec(b);
        const inc = Number(b.orbitalInclination || 0) * DEG2RAD;
        const omega = Number(b.periapsisDeg || 0) * DEG2RAD;
        const Omega = Number(b.ascendingNodeDeg || 0) * DEG2RAD;

        const hasLiveMean = b.meanAnomalyDeg !== null && b.meanAnomalyDeg !== undefined && Number(b.scanTimestampMs || 0) > 0 && T > 10;
        const M0 = hasLiveMean
            ? Number(b.meanAnomalyDeg) * DEG2RAD
            : ((Number(b.bodyId ?? fallbackIndex) * 1.6180339887 * TWO_PI) % TWO_PI);
        const t0Sec = hasLiveMean ? (Number(b.scanTimestampMs) / 1000) : (Date.now() / 1000);
        const n = T > 10 ? (TWO_PI / T) : 0;

        const cO = Math.cos(Omega), sO = Math.sin(Omega);
        const co = Math.cos(omega), so = Math.sin(omega);
        const ci = Math.cos(inc), si = Math.sin(inc);

        const Px = cO * co - sO * so * ci;
        const Pz = sO * co + cO * so * ci;
        const Py = so * si;

        const Qx = -cO * so - sO * co * ci;
        const Qz = -sO * so + cO * co * ci;
        const Qy = co * si;

        const sqrtOneMinusE2 = Math.sqrt(Math.max(0, 1 - e * e));

        const SEGMENTS = 72;
        const unitLoop = new Float32Array((SEGMENTS + 1) * 3);
        for (let i = 0; i <= SEGMENTS; i++) {
            const E = (i / SEGMENTS) * TWO_PI;
            const xp = Math.cos(E) - e;
            const yp = sqrtOneMinusE2 * Math.sin(E);
            unitLoop[i * 3] = Px * xp + Qx * yp;
            unitLoop[i * 3 + 1] = Py * xp + Qy * yp;
            unitLoop[i * 3 + 2] = Pz * xp + Qz * yp;
        }

        return {
            aM,
            e,
            sqrtOneMinusE2,
            T,
            n,
            M0,
            t0Sec,
            hasLiveMean,
            Px, Py, Pz,
            Qx, Qy, Qz,
            unitLoop,
            segments: SEGMENTS
        };
    }

    function evalUnitOrbitAtSec(orb, tSec) {
        if (!orb) return [0, 0, 0];
        const M = orb.n > 0 ? (orb.M0 + orb.n * (tSec - orb.t0Sec)) : orb.M0;
        const E = solveEccentricAnomaly(M, orb.e);
        const xp = Math.cos(E) - orb.e;
        const yp = orb.sqrtOneMinusE2 * Math.sin(E);
        return [
            orb.Px * xp + orb.Qx * yp,
            orb.Py * xp + orb.Qy * yp,
            orb.Pz * xp + orb.Qz * yp
        ];
    }

    function fmtCRShort(num) {
        const n = Number(num || 0);
        if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
        if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
        if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
        return `${Math.round(n).toLocaleString()}`;
    }

    function escHtml(s) {
        return String(s ?? '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function getThemeCssVar(name, fallback) {
        try {
            const v = getComputedStyle(document.body).getPropertyValue(name).trim();
            if (v) return v;
        } catch (e) {}
        return fallback;
    }

    function getOrreryMapVisualCfg() {
        const cfg = (typeof window.getMapVisualsConfig === 'function') ? window.getMapVisualsConfig() : null;
        return {
            atmoIntensity: (cfg && cfg.atmoIntensity !== undefined) ? Number(cfg.atmoIntensity) : 1.0,
            atmoRedDamp: (cfg && cfg.atmoRedDamp !== undefined) ? Number(cfg.atmoRedDamp) : 0.72,
            landableGap: (cfg && cfg.landableGap !== undefined) ? Math.max(0.5, Math.min(2.0, Number(cfg.landableGap))) : 1.0,
            bracketOpacity: (cfg && cfg.bracketOpacity !== undefined) ? Math.max(0, Math.min(1, Number(cfg.bracketOpacity))) : 0.62,
            bracketStyle: (cfg && cfg.bracketStyle) ? String(cfg.bracketStyle) : 'square',
            showStations: cfg ? cfg.showStations !== false : true,
            showSurfacePorts: cfg ? cfg.showSurfacePorts !== false : true,
            showCarriers: cfg ? cfg.showCarriers !== false : true
        };
    }

    function getSubtreeMinBodyId(node, visited = null) {
        if (!node) return 999999;
        const seen = visited || new Set();
        if (seen.has(node)) return 999999;
        seen.add(node);
        if (!node.isBarycenter && node.bodyId !== null && node.bodyId !== undefined) {
            return Number(node.bodyId);
        }
        let minId = 999999;
        const children = Array.isArray(node.children) ? node.children : [];
        for (let i = 0; i < children.length; i++) {
            const cMin = getSubtreeMinBodyId(children[i], seen);
            if (cMin < minId) minId = cMin;
        }
        if (minId < 999999) return minId;
        return (node.bodyId !== null && node.bodyId !== undefined) ? Number(node.bodyId) : 999999;
    }

    function isCompactStellarRemnant(starType) {
        const raw = String(starType || '').trim().toUpperCase();
        const primary = raw.split('_')[0];
        return primary === 'N' || primary === 'H' || raw === 'SUPERMASSIVEBLACKHOLE' || primary === 'D' || /^D[A-Z0-9]*$/.test(primary);
    }

    function isGasOrIceGiantClass(planetClass) {
        const pc = String(planetClass || '').toLowerCase();
        return pc.includes('gas giant') || pc.includes('water giant') || pc.includes('helium');
    }

    // Exact Elite Dangerous ordering: real BodyID (or lowest member BodyID for binary barycenters)
    // eliminates distanceLS distortion on companion stars where B 3 / B 4 previously jumped behind B 6.
    function sortChildrenByOrbit(list) {
        return list.slice().sort((a, b) => {
            const idA = getSubtreeMinBodyId(a);
            const idB = getSubtreeMinBodyId(b);
            if (idA !== idB) return idA - idB;
            const aOrd = (a.orbit?.aM || 0);
            const bOrd = (b.orbit?.aM || 0);
            return aOrd - bOrd;
        });
    }

    // =========================================================================
    // UNIVERSAL 3D ORRERY + 2D SCHEMATIC SYSTEM MAP INSTANCE CLASS
    // =========================================================================
    class EDOrreryInstance {
        constructor(mountId, options = {}) {
            injectOrreryStylesOnce();
            this.mountId = mountId;
            this.options = options || {};
            this.onSelectBody = typeof options.onSelectBody === 'function' ? options.onSelectBody : null;
            this.onSelectBelt = typeof options.onSelectBelt === 'function' ? options.onSelectBelt : null;
            this.compact = !!options.compact;

            // System & scene graph
            this.systemName = '';
            this.rawBodies = [];
            this.dataSignature = '';
            this.nodes = [];
            this.nodeByKey = new Map();
            this.rootNodes = [];
            this.maxOrreryExtent = 140;
            this.maxTrueExtent = 500;
            this.trueScaleMetersPerUnit = 1e9;

            // Interactive state
            this.selectedKey = null;
            this.selectedBeltKey = null;
            this.focusKey = null;
            this.hoveredNode = null;
            this.hoveredBelt = null;
            this.hoveredStation = null;
            this.showStations = true;
            this.overlayContextKey = '';
            this.overlayManualOverride = false;
            this.overlays = {
                orbital: true,
                sites: false,
                scan: false,
                bio: false,
                mining: false,
                you: true
            };
            this.systemGroupCounts = {
                stations: 0, strongholds: 0, carriers: 0, megaships: 0,
                installations: 0, beacons: 0, engineers: 0, surface: 0
            };
            this.activePopup = null; // { type: 'body'|'belt', node?, belt?, focusStationHit? }
            this.systemStations = { stations: [], carriers: [], totalCarriers: 0 };
            this.stationSig = '';
            this.stationMapByNodeKey = new Map();
            this.systemOrbitalCatalog = {
                strongholds: [], stations: [], megaships: [],
                installations: [], beacons: [], carriers: [], extraCarrierCount: 0
            };
            this.orbitalBarHits = [];
            this.selectedOrbitalKey = null;
            this.projectedStations = [];
            this.highlightKeys = new Set();
            this.playerLocation = null; // { bodyId, bodyName, mode, landed }
            this._lastGridStep = 10;
            this.isExpanded = false;

            // View mode: '3d' (3D ORRERY) | 'map' (Schematic 2D SYSTEM MAP)
            this.viewMode = options.initialViewMode === '3d' ? '3d' : 'map';

            // 3D Camera current + smooth damped goal coordinates
            this.yaw = 0.58;
            this.pitch = 0.52;
            this.distance = 200;
            this.panOffset = [0, 0, 0];
            this.goalYaw = this.yaw;
            this.goalPitch = this.pitch;
            this.goalDistance = this.distance;
            this.goalPan = [0, 0, 0];
            this.target = [0, 0, 0];

            // 2D Schematic System Map layout & camera
            this.mapLayout = null;
            this.mapPanX = 0;
            this.mapPanY = 0;
            this.mapZoom = 1;
            this.mapGoalPanX = 0;
            this.mapGoalPanY = 0;
            this.mapGoalZoom = 1;
            this._mapFittedOnce = false;
            this.bgStars = [];

            // Custom slider drag state
            this._hPanValue = 0; // -100 .. +100
            this._activeSlider = null; // 'vzoom' | 'hpan' | null

            // Modes & time
            this.scaleMode = 'orrery'; // 'orrery' (COMPACT default) | 'true' (1:1 SCALE)
            this.showLabels = true;
            this.showGrid = true;
            this.showOrbits = true;
            this.showBelts = true;
            this.showSpin = true;
            this.showLighting = true;
            this.popupFocusCarrierLimit = 25;
            this.popupOrbCarrierLimit = 12;
            this.keysDown = new Set();
            this.spinClockSec = 0;
            this.timeScale = 1;
            this.simTimeMs = Date.now();
            this.lastFrameMs = performance.now();
            this.peakTimeMs = null;

            // Drag & hover state
            this.dragMode = null; // 'orbit' | 'pan' | null
            this.dragStartX = 0;
            this.dragStartY = 0;
            this.dragMoved = false;
            this.pointerX = -999;
            this.pointerY = -999;
            this._pointerInside = false;

            this.projectedNodes = [];
            this.projectedBelts = [];

            // DOM refs
            this.mountEl = null;
            this.shellEl = null;
            this.canvas = null;
            this.stageEl = null;
            this.ctx = null;
            this.tooltipEl = null;
            this.statusEl = null;
            this.hintEl = null;
            this.focusPillEl = null;
            this.peakBtnEl = null;
            this.expandBtnEl = null;
            this.scaleGroupEl = null;
            this.timeGroupEl = null;
            this.mapBadgeEl = null;
            this.vZoomRailEl = null;
            this.vZoomFillEl = null;
            this.vZoomThumbEl = null;
            this.vZoomPctEl = null;
            this.hPanRailEl = null;
            this.hPanFillEl = null;
            this.hPanThumbEl = null;
            this.resizeObserver = null;
            this.rafId = null;
            this.width = 0;
            this.height = 0;
            this.dpr = 1;

            this._boundResize = () => this.resize();
            this.mount();
        }

        // Dynamic zoom limits (3D: ALWAYS allows full zoom-out even while focused; 2D Map: [0.16..3.2])
        getZoomLimits() {
            if (this.viewMode === 'map') {
                return { min: 0.16, max: 7.5 };
            }
            const fNode = this.focusKey ? this.nodeByKey.get(this.focusKey) : null;
            const focusOffset = fNode ? Math.hypot(fNode.worldPos[0], fNode.worldPos[1], fNode.worldPos[2]) : 0;

            if (this.scaleMode === 'true') {
                const minD = fNode ? Math.max(0.18, fNode.trueRadius * 1.35) : 0.35;
                const maxD = Math.max(60000, (this.maxTrueExtent + focusOffset) * 4.5);
                return { min: minD, max: maxD };
            }
            const minD = fNode ? Math.max(2.1, fNode.visRadius * 1.25) : 4.5;
            const maxD = Math.max(900, (this.maxOrreryExtent + focusOffset) * 5.2);
            return { min: minD, max: maxD };
        }

        distanceToZoomFrac(dist) {
            const { min, max } = this.getZoomLimits();
            if (this.viewMode === 'map') {
                const clamped = Math.max(min, Math.min(max, dist));
                return (Math.log(clamped) - Math.log(min)) / Math.max(0.0001, Math.log(max) - Math.log(min));
            }
            const clamped = Math.max(min, Math.min(max, dist));
            const t = (Math.log(clamped) - Math.log(min)) / Math.max(0.0001, Math.log(max) - Math.log(min));
            return Math.max(0, Math.min(1, 1 - t));
        }

        zoomFracToValue(frac) {
            const { min, max } = this.getZoomLimits();
            const f = Math.max(0, Math.min(1, Number(frac)));
            if (this.viewMode === 'map') {
                return Math.exp(Math.log(min) + f * (Math.log(max) - Math.log(min)));
            }
            const t = 1 - f;
            return Math.exp(Math.log(min) + t * (Math.log(max) - Math.log(min)));
        }

        getHorizontalPanSpan() {
            if (this.viewMode === 'map') {
                if (!this.mapLayout) return 400;
                return Math.max(220, this.mapLayout.width * 0.55);
            }
            if (this.scaleMode === 'true') {
                return Math.max(30, Math.max(this.goalDistance * 1.1, this.maxTrueExtent * 0.9));
            }
            return Math.max(110, Math.max(this.maxOrreryExtent * 1.25, this.goalDistance * 0.85));
        }

        mount() {
            this.mountEl = document.getElementById(this.mountId);
            if (!this.mountEl) return false;

            this.mountEl.innerHTML = `
                <div class="ed-orrery-shell" style="position:relative; width:100%; height:100%; min-height:140px; display:flex; flex-direction:column; overflow:hidden; background:radial-gradient(ellipse at 50% 45%, #0c1424 0%, #050810 72%, #03050a 100%); border:1px solid var(--ed-border);">
                    <div class="ed-orrery-toolbar" style="display:flex; justify-content:space-between; align-items:center; gap:5px; padding:4px 7px; background:rgba(8,12,20,0.92); border-bottom:1px solid rgba(255,255,255,0.08); flex-wrap:wrap; flex-shrink:0; z-index:5;">
                        <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                            <!-- UNIVERSAL VIEW SWITCH: SYSTEM MAP (DEFAULT) | 3D ORRERY -->
                            <div class="ed-orrery-view-group" title="Switch between schematic 2D System Map and 3D Keplerian Orrery">
                                <button type="button" data-act="view-map" class="ed-orrery-mode-btn active-view">SYSTEM MAP</button>
                                <button type="button" data-act="view-3d" class="ed-orrery-mode-btn">3D ORRERY</button>
                            </div>

                            <!-- 3D-ONLY SCALE SWITCH -->
                            <div class="ed-orrery-mode-group" data-role="scale-group" title="Switch 3D Orrery Scale Mode: COMPACT overview vs TRUE 1:1 physical proportions">
                                <button type="button" data-act="mode-compact" class="ed-orrery-mode-btn">COMPACT</button>
                                <button type="button" data-act="mode-true" class="ed-orrery-mode-btn active-true">1:1 SCALE</button>
                            </div>

                            <!-- 3D-ONLY SCALABLE TIME CONTROLS -->
                            <div data-role="time-group" style="display:inline-flex; align-items:center; gap:3px;">
                                <button type="button" data-act="time-live" class="ed-orrery-tool-btn is-active" title="Reset to real-time current orbital positions (1x)">LIVE</button>
                                <button type="button" data-act="time-pause" class="ed-orrery-tool-btn" title="Pause / Resume orbital motion">⏸</button>
                                <button type="button" data-act="time-slower" class="ed-orrery-tool-btn" title="Step time warp slower">◀</button>
                                <input type="range" data-role="time-slider" min="0" max="9" step="1" value="1" title="Orbital time warp speed (Pause to 1 week/sec)" style="width:68px; height:12px; accent-color:var(--ed-highlight); cursor:pointer; margin:0 2px;">
                                <button type="button" data-act="time-faster" class="ed-orrery-tool-btn" title="Step time warp faster">▶</button>
                                <span data-role="time-label" style="font-family:monospace; font-size:10px; color:var(--ed-highlight); min-width:38px; text-align:center;">1×</span>
                                <button type="button" data-act="peak" class="ed-orrery-tool-btn is-peak" style="display:none;" title="Jump directly to exact Cosmic Event Peak">★ PEAK</button>
                            </div>
                        </div>
                        <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
                            <span data-role="focus-pill" style="display:none; font-family:monospace; font-size:10px; padding:2px 7px; border:1px solid rgba(0,209,255,0.4); border-radius:2px; color:var(--ed-highlight); background:rgba(0,209,255,0.10); cursor:pointer;" title="Click to clear focus and return to full system view">FOCUS</span>
                            <div class="ed-orrery-fs-only" data-role="fs-jump-group">
                                <select data-role="body-jump" class="ed-orrery-fs-select" title="Jump camera directly to any body in this system">
                                    <option value="">JUMP TO BODY...</option>
                                </select>
                                <span class="ed-orrery-fs-sep"></span>
                            </div>
                            <div class="ed-orrery-fs-only" data-role="fs-3d-group">
                                <button type="button" data-act="cam-top" class="ed-orrery-tool-btn" title="Top-down ecliptic camera (90°)">TOP</button>
                                <button type="button" data-act="cam-iso" class="ed-orrery-tool-btn" title="Isometric tactical angle">ISO</button>
                                <button type="button" data-act="cam-edge" class="ed-orrery-tool-btn" title="Edge-on inclination camera">EDGE</button>
                                <button type="button" data-act="orbits" class="ed-orrery-tool-btn is-active" title="Toggle 3D orbital ellipse lines">ORBITS</button>
                                <button type="button" data-act="fit-all" class="ed-orrery-tool-btn" title="Fit entire system cleanly in view">FIT</button>
                                <span class="ed-orrery-fs-sep"></span>
                            </div>
                            <button type="button" data-act="belts" class="ed-orrery-tool-btn is-active" title="Toggle Asteroid Belts">BELTS</button>
                            <button type="button" data-act="spin" class="ed-orrery-tool-btn is-active" title="Toggle Planet Rotation Spin">SPIN</button>
                            <button type="button" data-act="lighting" class="ed-orrery-tool-btn is-active" title="Toggle Live Starlight &amp; Shadows (OFF = Full Even Illumination, No Shadows)">LIGHT</button>
                            <button type="button" data-act="labels" class="ed-orrery-tool-btn is-active" title="Toggle body labels">LBL</button>
                            <button type="button" data-act="grid" class="ed-orrery-tool-btn is-active" title="Toggle grid">GRID</button>
                            <button type="button" data-act="locate-you" class="ed-orrery-tool-btn" style="display:none; border-color:rgba(0,209,255,0.55) !important; color:var(--ed-highlight);" title="Center camera on your current Ship / SRV / On-Foot location">⌖</button>
                            <button type="button" data-act="reset" class="ed-orrery-tool-btn" title="Reset camera & snap to Primary Star">↺</button>
                            <button type="button" data-act="expand" class="ed-orrery-tool-btn" title="Fullscreen Map (Esc to exit)">⛶</button>
                        </div>
                    </div>

                    <div class="ed-orrery-orbital-bar" data-role="orbital-bar" title="System-wide Orbital Facilities (filtered by left dock, sorted by arrival distance)"></div>

                    <div class="ed-orrery-stage" style="position:relative; flex:1; min-height:0; width:100%; overflow:hidden; cursor:grab; user-select:none;">
                        <canvas style="position:absolute; inset:0; display:block; width:100%; height:100%;"></canvas>

                        <!-- COMPACT LEFT-SIDE VERTICAL OVERLAY TOGGLE DOCK -->
                        <div class="ed-orrery-left-dock" data-role="left-dock" title="Show / Hide Map Overlays">
                            <button type="button" class="ed-orrery-ov-btn is-master" data-ov-act="toggle-all" title="Clear Map (hide all overlays &amp; labels) or Show All">CLEAR MAP</button>
                            <button type="button" class="ed-orrery-ov-btn is-empty-hidden" data-ov="orbital" title="Show / Hide System-Wide Orbital Facilities Bar (Starports, Strongholds, Fleet Carriers, Megaships, Installations &amp; Beacons)">
                                ${typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg('coriolis', 'currentColor', 12) : ''}<span>ORB</span><span class="ov-cnt is-zero" data-ov-cnt="orbital">0</span>
                            </button>
                            <button type="button" class="ed-orrery-ov-btn is-empty-hidden" data-ov="sites" title="Show / Hide Planetary Surface Ports, Odyssey Settlements &amp; Engineer Bases (max 1 icon per body)">
                                ${typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg('surface_port', 'currentColor', 12) : ''}<span>SITES</span><span class="ov-cnt is-zero" data-ov-cnt="sites">0</span>
                            </button>
                            <div class="ed-orrery-ov-sep" data-role="ov-sep" style="display:none;"></div>
                            <button type="button" class="ed-orrery-ov-btn" data-ov="scan" title="SCAN &amp; DSS ✓ Planet Mapping Badges">
                                ${typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg('scan', 'currentColor', 12) : ''}<span>SCAN</span>
                            </button>
                            <button type="button" class="ed-orrery-ov-btn" data-ov="bio" title="Exobiology DNA Signal Badges">
                                ${typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg('dna', 'currentColor', 12) : ''}<span>BIO</span>
                            </button>
                            <button type="button" class="ed-orrery-ov-btn" data-ov="mining" title="Ring Hotspots &amp; Mining Badges">
                                ${typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg('mining', 'currentColor', 12) : ''}<span>MINE</span>
                            </button>
                            <button type="button" class="ed-orrery-ov-btn" data-ov="you" title="Live YOU (Ship / SRV / Foot) Location Pin">
                                ${typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg('you', 'currentColor', 12) : ''}<span>YOU</span>
                            </button>
                        </div>

                        <!-- TOP-RIGHT FLOATING SYSTEM COVAS BUTTON (HIDDEN WHEN A DETAIL POPUP IS OPEN) -->
                        <div class="ed-orrery-sys-covas-dock" data-role="sys-covas-dock">
                            <button id="orreryMapSysCovasBtn_${this.mountId}" data-covas-btn="1" data-act="map-covas-sys" type="button" class="btn btn-outline btn-small" style="${window.ED_HDR_COVAS_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;'} background:rgba(6,10,16,0.88);" title="COVAS System Briefing">${typeof window.edHudIcon === 'function' ? window.edHudIcon('audio', '', 'margin-right:0;') : ''}<span>SYS COVAS</span></button>
                        </div>

                        <!-- BODY / ORBITAL / BELT CLICK DOSSIER POPUP WINDOW -->
                        <div class="ed-orrery-popup-wrap" data-role="detail-popup-wrap">
                            <div class="ed-orrery-popup-card" data-role="detail-popup-card"></div>
                        </div>

                        <!-- RESPONSIVE FULL-HEIGHT VERTICAL ZOOM SLIDER (RIGHT EDGE) -->
                        <div class="ed-orrery-vzoom-wrap" data-role="vzoom-wrap" title="Vertical Zoom Slider (Drag Up = Zoom In · Drag Down = Zoom Out)">
                            <button type="button" class="ed-orrery-mini-btn" data-act="zoom-in" title="Zoom In">+</button>
                            <div class="ed-orrery-vzoom-rail" data-role="vzoom-rail">
                                <div class="ed-orrery-vzoom-bar"></div>
                                <div class="ed-orrery-vzoom-fill" data-role="vzoom-fill"></div>
                                <div class="ed-orrery-vzoom-thumb" data-role="vzoom-thumb"></div>
                            </div>
                            <button type="button" class="ed-orrery-mini-btn" data-act="zoom-out" title="Zoom Out">−</button>
                            <span class="ed-orrery-zoom-pct" data-role="vzoom-pct">48%</span>
                        </div>

                        <!-- INTERACTIVE CORNER X-Y / X-Y-Z AXIS INDICATOR HIT ZONE -->
                        <div class="ed-orrery-gizmo-hit" data-role="axis-gizmo" title="Click to center on Primary Star (2D) or reset to ISO camera angle (3D)"></div>

                        <div data-role="hud-status" style="position:absolute; left:12px; bottom:5px; font-family:monospace; font-size:10px; color:rgba(155,176,201,0.88); pointer-events:none; text-shadow:0 1px 3px #000;"></div>
                        <div data-role="hud-hint" style="position:absolute; right:46px; bottom:5px; font-family:monospace; font-size:9.5px; color:rgba(143,163,188,0.68); pointer-events:none; text-shadow:0 1px 3px #000;">Drag: Orbit · R-Drag/Slider: Pan · Wheel/Slider: Zoom · Dbl-Click: Focus</div>
                        <div data-role="tooltip" style="display:none; position:absolute; z-index:6; pointer-events:none; background:rgba(8,13,22,0.94); border:1px solid var(--ed-highlight); padding:6px 8px; font-family:monospace; font-size:11px; color:#fff; max-width:250px; box-shadow:0 4px 14px rgba(0,0,0,0.75);"></div>
                    </div>
                </div>
            `;

            this.shellEl = this.mountEl.querySelector('.ed-orrery-shell');
            this.canvas = this.mountEl.querySelector('canvas');
            this.stageEl = this.mountEl.querySelector('.ed-orrery-stage');
            this.ctx = this.canvas.getContext('2d');
            this.tooltipEl = this.mountEl.querySelector('[data-role="tooltip"]');
            try { localStorage.removeItem('ed_map_facility_hosts'); } catch (e) {}
            this.orbitalBarEl = this.mountEl.querySelector('[data-role="orbital-bar"]');
            this.sysCovasDockEl = this.mountEl.querySelector('[data-role="sys-covas-dock"]');
            this.popupWrapEl = this.mountEl.querySelector('[data-role="detail-popup-wrap"]');
            this.popupCardEl = this.mountEl.querySelector('[data-role="detail-popup-card"]');
            this.statusEl = this.mountEl.querySelector('[data-role="hud-status"]');
            this.hintEl = this.mountEl.querySelector('[data-role="hud-hint"]');
            this.focusPillEl = this.mountEl.querySelector('[data-role="focus-pill"]');
            this.peakBtnEl = this.mountEl.querySelector('[data-act="peak"]');
            this.expandBtnEl = this.mountEl.querySelector('[data-act="expand"]');
            this.scaleGroupEl = this.mountEl.querySelector('[data-role="scale-group"]');
            this.timeGroupEl = this.mountEl.querySelector('[data-role="time-group"]');
            this.fs3dGroupEl = this.mountEl.querySelector('[data-role="fs-3d-group"]');
            this.bodyJumpEl = this.mountEl.querySelector('[data-role="body-jump"]');
            this.mapBadgeEl = this.mountEl.querySelector('[data-role="map-badge"]');
            this.vZoomRailEl = this.mountEl.querySelector('[data-role="vzoom-rail"]');
            this.vZoomFillEl = this.mountEl.querySelector('[data-role="vzoom-fill"]');
            this.vZoomThumbEl = this.mountEl.querySelector('[data-role="vzoom-thumb"]');
            this.vZoomPctEl = this.mountEl.querySelector('[data-role="vzoom-pct"]');
            this.axisGizmoEl = this.mountEl.querySelector('[data-role="axis-gizmo"]');
            this.hPanRailEl = null;
            this.hPanFillEl = null;
            this.hPanThumbEl = null;

            // Generate subtle background stars once
            this.bgStars = [];
            for (let i = 0; i < 65; i++) {
                this.bgStars.push({
                    u: hashRand(i * 3.1 + 1),
                    v: hashRand(i * 7.3 + 5),
                    r: 0.6 + hashRand(i * 11.7 + 9) * 1.1,
                    a: 0.14 + hashRand(i * 17.9 + 2) * 0.34
                });
            }

            this.bindEvents();
            this.syncToolbarButtons();
            this.syncSlidersFromCamera();
            this.resize();

            if (typeof ResizeObserver !== 'undefined') {
                this.resizeObserver = new ResizeObserver(() => this.resize());
                this.resizeObserver.observe(this.stageEl);
            } else {
                window.addEventListener('resize', this._boundResize);
            }

            this.startLoop();
            return true;
        }

        destroy() {
            if (this.isExpanded) {
                this.toggleExpand(false);
            }
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
            if (this.resizeObserver) {
                this.resizeObserver.disconnect();
                this.resizeObserver = null;
            }
            window.removeEventListener('resize', this._boundResize);
            if (this._onWinMouseMove) window.removeEventListener('mousemove', this._onWinMouseMove);
            if (this._onWinMouseUp) window.removeEventListener('mouseup', this._onWinMouseUp);
            if (this._onKeyDown) window.removeEventListener('keydown', this._onKeyDown);
            if (this._onKeyUp) window.removeEventListener('keyup', this._onKeyUp);
            if (this._onWinBlur) window.removeEventListener('blur', this._onWinBlur);
            if (this.keysDown) this.keysDown.clear();
        }

        getPrimaryStarNode() {
            const stars = this.nodes.filter(n => !n.isBarycenter && n.isStar);
            if (stars.length > 0) {
                stars.sort((a, b) => (Number(a.body?.distanceLS || 0) - Number(b.body?.distanceLS || 0)) || (Number(a.bodyId ?? 999) - Number(b.bodyId ?? 999)));
                return stars[0];
            }
            return this.nodes.find(n => !n.isBarycenter) || null;
        }

        snapToPrimaryStar(snapImmediate = false) {
            this.focusKey = null;
            this.goalPan = [0, 0, 0];
            this._hPanValue = 0;
            const pStar = this.getPrimaryStarNode();
            if (this.viewMode === 'map') {
                if (this.mapLayout) {
                    const lay = this.mapLayout;
                    const availW = Math.max(120, this.width - 76);
                    const availH = Math.max(100, this.height - 84);
                    const zx = availW / Math.max(120, lay.width);
                    const zy = availH / Math.max(100, lay.height);
                    const fitZ = Math.max(0.16, Math.min(2.0, Math.min(zx, zy) * 0.94));
                    if (pStar && pStar.mapPlaced) {
                        // Frame cleanly anchored on the Primary Star on the left-center of the viewport
                        const targetZ = Math.max(fitZ, Math.min(1.15, fitZ * 1.12));
                        const leftMargin = Math.min(availW * 0.34, Math.max(70, (pStar.mapR * targetZ) + 64));
                        const desiredPanX = pStar.mapX + (availW * 0.5 - leftMargin) / Math.max(0.15, targetZ);
                        // If the whole system already fits comfortably at fitZ, center cleanly while anchoring Primary Star vertically
                        this.mapGoalZoom = fitZ;
                        this.mapGoalPanX = (lay.width * fitZ <= availW * 0.96) ? lay.midX : desiredPanX;
                        this.mapGoalPanY = pStar.mapY;
                    } else {
                        this.mapGoalZoom = fitZ;
                        this.mapGoalPanX = lay.midX;
                        this.mapGoalPanY = lay.midY;
                    }
                    if (snapImmediate) {
                        this.mapPanX = this.mapGoalPanX;
                        this.mapPanY = this.mapGoalPanY;
                        this.mapZoom = this.mapGoalZoom;
                    }
                }
            } else {
                if (pStar) {
                    this.goalPan = [pStar.worldPos[0], 0, pStar.worldPos[2]];
                }
                this.fitCameraToCurrentContext(snapImmediate);
            }
            this.syncToolbarButtons();
            this.syncSlidersFromCamera();
        }

        setViewMode(mode) {
            const next = mode === 'map' ? 'map' : '3d';
            if (this.viewMode === next) return;
            this.viewMode = next;
            this.hoveredNode = null;
            this.hoveredBelt = null;
            if (this.tooltipEl) this.tooltipEl.style.display = 'none';
            // Snap cleanly to Primary Star whenever switching between 2D System Map & 3D Orrery
            this.snapToPrimaryStar(false);
        }

        toggleExpand(forceState = null) {
            if (!this.shellEl) return;
            const next = forceState !== null ? !!forceState : !this.isExpanded;
            if (next === this.isExpanded) return;
            this.isExpanded = next;
            if (this.isExpanded) {
                // Teleport shellEl to document.body so it escapes any ancestor overflow/grid/transform stacking contexts -> TRUE FULLSCREEN!
                if (this.shellEl.parentNode !== document.body) {
                    document.body.appendChild(this.shellEl);
                }
                this.shellEl.classList.add('is-expanded');
            } else {
                this.shellEl.classList.remove('is-expanded');
                if (this.mountEl && document.body.contains(this.mountEl) && this.shellEl.parentNode !== this.mountEl) {
                    this.mountEl.appendChild(this.shellEl);
                }
            }
            if (this.expandBtnEl) {
                this.expandBtnEl.innerText = this.isExpanded ? '⤡' : '⛶';
                this.expandBtnEl.classList.toggle('is-active', this.isExpanded);
                this.expandBtnEl.title = this.isExpanded ? 'Exit Fullscreen Map (Esc)' : 'Fullscreen Map (Esc to exit)';
            }
            this.syncToolbarButtons();
            setTimeout(() => {
                this.resize();
                if (this.viewMode === 'map') this.fitMapToViewport(false);
            }, 35);
        }

        updateVZoomVisual(frac) {
            const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
            if (this.vZoomFillEl) this.vZoomFillEl.style.height = `calc(${pct}% - 8px * ${pct / 100})`;
            if (this.vZoomThumbEl) this.vZoomThumbEl.style.bottom = `calc(4px + (100% - 8px) * ${pct / 100})`;
            if (this.vZoomPctEl) this.vZoomPctEl.innerText = `${pct}%`;
        }

        updateHPanVisual(val) {
            const clamped = Math.max(-100, Math.min(100, Number(val || 0)));
            const posPct = 50 + clamped * 0.5;
            if (this.hPanThumbEl) {
                this.hPanThumbEl.style.left = `calc(4px + (100% - 8px) * ${posPct / 100})`;
            }
            if (this.hPanFillEl) {
                const startPct = Math.min(50, posPct);
                const widthPct = Math.abs(posPct - 50);
                this.hPanFillEl.style.left = `calc(4px + (100% - 8px) * ${startPct / 100})`;
                this.hPanFillEl.style.width = `calc((100% - 8px) * ${widthPct / 100})`;
            }
        }

        applyVZoomFromClientY(clientY) {
            if (!this.vZoomRailEl) return;
            const rect = this.vZoomRailEl.getBoundingClientRect();
            const usable = Math.max(10, rect.height - 8);
            const relFromBottom = (rect.bottom - 4) - clientY;
            const frac = Math.max(0, Math.min(1, relFromBottom / usable));
            if (this.viewMode === 'map') {
                this.mapGoalZoom = this.zoomFracToValue(frac);
            } else {
                this.goalDistance = this.zoomFracToValue(frac);
            }
            this.updateVZoomVisual(frac);
        }

        applyHorizontalPanSlider(val) {
            const clamped = Math.max(-100, Math.min(100, Number(val || 0)));
            if (this.viewMode === 'map') {
                this._hPanValue = clamped;
                this.updateHPanVisual(clamped);
                if (this.mapLayout) {
                    const span = this.getHorizontalPanSpan();
                    this.mapGoalPanX = this.mapLayout.midX + (clamped / 100) * span;
                }
                return;
            }
            const delta = clamped - this._hPanValue;
            this._hPanValue = clamped;
            this.updateHPanVisual(clamped);
            if (Math.abs(delta) < 0.001) return;

            const span = this.getHorizontalPanSpan();
            const stepWorld = (delta / 100) * span;
            const rightX = Math.cos(this.goalYaw);
            const rightZ = -Math.sin(this.goalYaw);
            this.goalPan[0] += rightX * stepWorld;
            this.goalPan[1] = 0;
            this.goalPan[2] += rightZ * stepWorld;
        }

        applyHPanFromClientX(clientX) {
            if (!this.hPanRailEl) return;
            const rect = this.hPanRailEl.getBoundingClientRect();
            const usable = Math.max(10, rect.width - 8);
            const rel = (clientX - (rect.left + 4)) / usable;
            const val = Math.max(-100, Math.min(100, Math.round((rel * 2 - 1) * 100)));
            this.applyHorizontalPanSlider(val);
        }

        syncSlidersFromCamera() {
            if (this._activeSlider) return;
            if (this.viewMode === 'map') {
                this.updateVZoomVisual(this.distanceToZoomFrac(this.mapGoalZoom));
                if (this.mapLayout) {
                    const span = this.getHorizontalPanSpan();
                    const hVal = Math.max(-100, Math.min(100, Math.round(((this.mapGoalPanX - this.mapLayout.midX) / Math.max(1, span)) * 100)));
                    this._hPanValue = hVal;
                    this.updateHPanVisual(hVal);
                } else {
                    this._hPanValue = 0;
                    this.updateHPanVisual(0);
                }
                return;
            }

            const zFrac = this.distanceToZoomFrac(this.goalDistance);
            this.updateVZoomVisual(zFrac);

            const span = this.getHorizontalPanSpan();
            const rightX = Math.cos(this.goalYaw);
            const rightZ = -Math.sin(this.goalYaw);
            const proj = this.goalPan[0] * rightX + this.goalPan[2] * rightZ;
            const hVal = Math.max(-100, Math.min(100, Math.round((proj / Math.max(1, span)) * 100)));
            this._hPanValue = hVal;
            this.updateHPanVisual(hVal);
        }

        bindEvents() {
            this.mountEl.querySelectorAll('.ed-orrery-vzoom-wrap, .ed-orrery-gizmo-hit, .ed-orrery-left-dock, .ed-orrery-sys-covas-dock, .ed-orrery-popup-card, .ed-orrery-orbital-bar').forEach(w => {
                w.addEventListener('mousedown', (e) => e.stopPropagation());
                w.addEventListener('dblclick', (e) => e.stopPropagation());
                w.addEventListener('wheel', (e) => e.stopPropagation());
            });

            // Wire Left-Side Overlay Toggle Dock buttons
            this.mountEl.querySelectorAll('[data-ov]').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const key = btn.dataset.ov;
                    if (!key || !(key in this.overlays)) return;
                    this.overlays[key] = !this.overlays[key];
                    this.overlayManualOverride = true;
                    this.showStations = this.hasAnyOrbitalOverlayEnabled();
                    if (!this.showStations) this.hoveredStation = null;
                    if (key === 'sites') {
                        this.buildSystemMapLayout();
                    }
                    this.renderOrbitalFacilitiesBar();
                    this.syncOverlayDockButtons();
                });
            });
            const masterOvBtn = this.mountEl.querySelector('[data-ov-act="toggle-all"]');
            if (masterOvBtn) {
                masterOvBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const anyOn = Object.values(this.overlays).some(Boolean) || !!this.showLabels;
                    const nextVal = !anyOn;
                    Object.keys(this.overlays).forEach(k => { this.overlays[k] = nextVal; });
                    this.showLabels = nextVal;
                    this.overlayManualOverride = true;
                    this.showStations = nextVal;
                    if (!nextVal) this.hoveredStation = null;
                    this.buildSystemMapLayout();
                    this.renderOrbitalFacilitiesBar();
                    this.syncToolbarButtons();
                });
            }

            if (this.axisGizmoEl) {
                this.axisGizmoEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (this.viewMode === 'map') {
                        this.snapToPrimaryStar(false);
                    } else {
                        this.goalYaw = 0.58;
                        this.goalPitch = 0.52;
                        this.syncSlidersFromCamera();
                    }
                });
            }

            if (this.vZoomRailEl) {
                this.vZoomRailEl.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this._activeSlider = 'vzoom';
                    this.applyVZoomFromClientY(e.clientY);
                });
            }

            if (this.hPanRailEl) {
                this.hPanRailEl.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this._activeSlider = 'hpan';
                    this.applyHPanFromClientX(e.clientX);
                });
            }

            this.mountEl.querySelectorAll('[data-act]').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const act = btn.dataset.act;
                    if (act === 'view-3d') {
                        this.setViewMode('3d');
                        return;
                    } else if (act === 'view-map') {
                        this.setViewMode('map');
                        return;
                    } else if (act === 'mode-compact') {
                        if (this.scaleMode !== 'orrery') {
                            this.scaleMode = 'orrery';
                            this.fitCameraToCurrentContext();
                        }
                    } else if (act === 'mode-true') {
                        if (this.scaleMode !== 'true') {
                            this.scaleMode = 'true';
                            this.fitCameraToCurrentContext();
                        }
                    } else if (act === 'time-live') {
                        this.timeScale = 1;
                        this.simTimeMs = Date.now();
                    } else if (act === 'time-pause') {
                        if (this.timeScale === 0) {
                            this.timeScale = this._lastNonZeroTimeScale || 1;
                        } else {
                            this._lastNonZeroTimeScale = this.timeScale;
                            this.timeScale = 0;
                        }
                    } else if (act === 'time-slower' || act === 'time-faster') {
                        const TIME_STEPS = [0, 1, 10, 60, 300, 900, 3600, 21600, 86400, 604800];
                        let best = 0, bestDiff = Infinity;
                        for (let i = 0; i < TIME_STEPS.length; i++) {
                            const d = Math.abs(TIME_STEPS[i] - this.timeScale);
                            if (d < bestDiff) { bestDiff = d; best = i; }
                        }
                        const nextIdx = act === 'time-slower' ? Math.max(0, best - 1) : Math.min(TIME_STEPS.length - 1, best + 1);
                        this.timeScale = TIME_STEPS[nextIdx];
                        if (this.timeScale > 0) this._lastNonZeroTimeScale = this.timeScale;
                    } else if (act === 'peak' && this.peakTimeMs) {
                        this.simTimeMs = this.peakTimeMs;
                        this.timeScale = 0;
                    } else if (act === 'stations') {
                        this.showStations = !this.showStations;
                        this.hoveredStation = null;
                    } else if (act === 'belts') {
                        this.showBelts = !this.showBelts;
                        this.hoveredBelt = null;
                        this.buildSystemMapLayout();
                    } else if (act === 'spin') {
                        this.showSpin = !this.showSpin;
                    } else if (act === 'lighting') {
                        this.showLighting = !this.showLighting;
                    } else if (act === 'labels') {
                        this.showLabels = !this.showLabels;
                    } else if (act === 'grid') {
                        this.showGrid = !this.showGrid;
                    } else if (act === 'orbits') {
                        this.showOrbits = !this.showOrbits;
                    } else if (act === 'cam-top') {
                        this.goalPitch = 1.48;
                        this.syncSlidersFromCamera();
                    } else if (act === 'cam-iso') {
                        this.goalYaw = 0.58;
                        this.goalPitch = 0.52;
                        this.syncSlidersFromCamera();
                    } else if (act === 'cam-edge') {
                        this.goalPitch = 0.05;
                        this.syncSlidersFromCamera();
                    } else if (act === 'fit-all') {
                        this.focusKey = null;
                        this.goalPan = [0, 0, 0];
                        this._hPanValue = 0;
                        if (this.viewMode === 'map') this.fitMapToViewport(false);
                        else this.fitCameraToCurrentContext(false, true);
                    } else if (act === 'locate-you') {
                        const pNode = this.resolvePlayerNode();
                        if (pNode) {
                            this.focusOnBody(pNode.key);
                            if (typeof this.onSelectBody === 'function') this.onSelectBody(pNode.key, pNode.body);
                        } else {
                            this.snapToPrimaryStar(false);
                        }
                    } else if (act === 'map-covas-sys') {
                        this.speakCurrentSystemCovas();
                        return;
                    } else if (act === 'reset') {
                        this.resetCamera();
                    } else if (act === 'expand') {
                        this.toggleExpand();
                    } else if (act === 'zoom-in') {
                        const curVal = this.viewMode === 'map' ? this.mapGoalZoom : this.goalDistance;
                        const next = Math.min(1, this.distanceToZoomFrac(curVal) + 0.09);
                        if (this.viewMode === 'map') this.mapGoalZoom = this.zoomFracToValue(next);
                        else this.goalDistance = this.zoomFracToValue(next);
                        this.syncSlidersFromCamera();
                    } else if (act === 'zoom-out') {
                        const curVal = this.viewMode === 'map' ? this.mapGoalZoom : this.goalDistance;
                        const next = Math.max(0, this.distanceToZoomFrac(curVal) - 0.09);
                        if (this.viewMode === 'map') this.mapGoalZoom = this.zoomFracToValue(next);
                        else this.goalDistance = this.zoomFracToValue(next);
                        this.syncSlidersFromCamera();
                    } else if (act === 'pan-left') {
                        this.applyHorizontalPanSlider(Math.max(-100, this._hPanValue - 14));
                    } else if (act === 'pan-right') {
                        this.applyHorizontalPanSlider(Math.min(100, this._hPanValue + 14));
                    } else if (act === 'pan-center') {
                        if (this.viewMode === 'map' && this.mapLayout) {
                            this.mapGoalPanX = this.mapLayout.midX;
                            this.mapGoalPanY = this.mapLayout.midY;
                        } else {
                            this.goalPan = [0, 0, 0];
                        }
                        this._hPanValue = 0;
                        this.updateHPanVisual(0);
                    }
                    this.syncToolbarButtons();
                });
            });

            if (this.focusPillEl) {
                this.focusPillEl.addEventListener('click', () => {
                    this.snapToPrimaryStar(false);
                });
            }

            if (this.bodyJumpEl) {
                this.bodyJumpEl.addEventListener('change', () => {
                    const key = this.bodyJumpEl.value;
                    if (!key) return;
                    const node = this.nodeByKey.get(key);
                    if (node) {
                        this.focusOnBody(key);
                        if (typeof this.onSelectBody === 'function') {
                            this.onSelectBody(key, node.body);
                        }
                    }
                });
            }

            const st = this.stageEl;
            st.addEventListener('contextmenu', (e) => e.preventDefault());
            st.addEventListener('mouseenter', () => { this._pointerInside = true; });

            st.addEventListener('mousedown', (e) => {
                if (e.target !== this.canvas && e.target !== this.stageEl) return;
                e.preventDefault();
                if (this.viewMode === 'map') {
                    this.dragMode = 'pan';
                } else {
                    this.dragMode = (e.button === 2 || e.button === 1 || e.shiftKey) ? 'pan' : 'orbit';
                }
                this.dragStartX = e.clientX;
                this.dragStartY = e.clientY;
                this.dragMoved = false;
                st.style.cursor = 'grabbing';
            });

            this._onWinMouseMove = (e) => {
                if (this._activeSlider === 'vzoom') {
                    this.applyVZoomFromClientY(e.clientY);
                    return;
                }
                if (this._activeSlider === 'hpan') {
                    this.applyHPanFromClientX(e.clientX);
                    return;
                }

                if (!this.canvas) return;
                const rect = this.canvas.getBoundingClientRect();
                this.pointerX = e.clientX - rect.left;
                this.pointerY = e.clientY - rect.top;

                if (!this.dragMode) {
                    const overPopup = !!(e.target && e.target.closest && e.target.closest('.ed-orrery-popup-card'));
                    if (overPopup) {
                        this.hoveredNode = null;
                        this.hoveredBelt = null;
                        this.hoveredStation = null;
                        if (this.tooltipEl) this.tooltipEl.style.display = 'none';
                        return;
                    }
                    const inside = this.pointerX >= 0 && this.pointerX <= this.width && this.pointerY >= 0 && this.pointerY <= this.height;
                    this._pointerInside = inside;
                    if (inside) {
                        this.updateHover();
                    } else if (this.hoveredNode) {
                        this.hoveredNode = null;
                        if (this.tooltipEl) this.tooltipEl.style.display = 'none';
                    }
                    return;
                }

                const dx = e.clientX - this.dragStartX;
                const dy = e.clientY - this.dragStartY;
                if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.dragMoved = true;

                this.dragStartX = e.clientX;
                this.dragStartY = e.clientY;

                if (this.viewMode === 'map') {
                    const z = Math.max(0.08, this.mapZoom);
                    this.mapGoalPanX -= dx / z;
                    this.mapGoalPanY -= dy / z;
                    this.syncSlidersFromCamera();
                    return;
                }

                if (this.dragMode === 'orbit') {
                    this.goalYaw -= dx * 0.0068;
                    this.goalPitch = Math.max(-1.42, Math.min(1.42, this.goalPitch + dy * 0.0065));
                } else if (this.dragMode === 'pan') {
                    const panFactor = this.distance * 0.0016;
                    const rightX = Math.cos(this.yaw);
                    const rightZ = -Math.sin(this.yaw);
                    const flatFwdX = -Math.sin(this.yaw);
                    const flatFwdZ = -Math.cos(this.yaw);

                    this.goalPan[0] += (-rightX * dx + flatFwdX * dy) * panFactor;
                    this.goalPan[1] = 0;
                    this.goalPan[2] += (-rightZ * dx + flatFwdZ * dy) * panFactor;
                    this.syncSlidersFromCamera();
                }
            };

            this._onWinMouseUp = () => {
                if (this._activeSlider) {
                    this._activeSlider = null;
                    this.syncSlidersFromCamera();
                    return;
                }
                if (!this.dragMode) return;
                const wasClick = !this.dragMoved;
                this.dragMode = null;
                if (this.stageEl) this.stageEl.style.cursor = 'grab';
                if (wasClick) {
                    this.handleCanvasClick();
                }
            };

            const SMOOTH_NAV_KEYS = new Set(['w', 'a', 's', 'd', 'z', 'x', 'q', 'e', 'r', 'f', 'shift']);
            this._onKeyDown = (e) => {
                if (e.key === 'Escape') {
                    if (this.activePopup) {
                        this.closeDetailPopup();
                        return;
                    }
                    if (this.isExpanded) {
                        this.toggleExpand(false);
                        return;
                    }
                }
                if (!this.isExpanded && !this._pointerInside) return;
                const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
                if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
                if (e.ctrlKey || e.metaKey || e.altKey) return;
                if (!this.mountEl || !document.body.contains(this.mountEl)) return;
                const panel = this.mountEl.closest('.layout-panel');
                if (!this.isExpanded && panel && (panel.classList.contains('widget-hidden') || panel.offsetParent === null)) return;

                // Quick hotkey: Space = Pause/Resume 3D time
                if (e.code === 'Space' || e.key === ' ') {
                    if (this.viewMode === '3d') {
                        e.preventDefault();
                        if (this.timeScale === 0) {
                            this.timeScale = this._lastNonZeroTimeScale || 1;
                        } else {
                            this._lastNonZeroTimeScale = this.timeScale;
                            this.timeScale = 0;
                        }
                        this.syncToolbarButtons();
                    }
                    return;
                }

                const k = e.key.toLowerCase();
                // Quick hotkey: H = Home (snap cleanly back to Primary Star)
                if (k === 'h') {
                    e.preventDefault();
                    this.snapToPrimaryStar(false);
                    return;
                }

                if (!SMOOTH_NAV_KEYS.has(k)) return;
                if (k !== 'shift') e.preventDefault();
                this.keysDown.add(k);
            };

            this._onKeyUp = (e) => {
                const k = (e.key || '').toLowerCase();
                if (this.keysDown.has(k)) this.keysDown.delete(k);
            };

            this._onWinBlur = () => {
                this.keysDown.clear();
            };

            window.addEventListener('mousemove', this._onWinMouseMove);
            window.addEventListener('mouseup', this._onWinMouseUp);
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
            window.addEventListener('blur', this._onWinBlur);

            st.addEventListener('mouseleave', () => {
                this._pointerInside = false;
                if (!this.isExpanded) this.keysDown.clear();
                if (!this.dragMode && !this._activeSlider) {
                    this.pointerX = -999;
                    this.pointerY = -999;
                    this.hoveredNode = null;
                    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
                }
            });

            st.addEventListener('wheel', (e) => {
                e.preventDefault();
                if (this.viewMode === 'map') {
                    const { min, max } = this.getZoomLimits();
                    const oldZ = Math.max(0.08, this.mapGoalZoom);
                    const factor = e.deltaY > 0 ? 0.87 : 1.15;
                    const newZ = Math.max(min, Math.min(max, oldZ * factor));

                    // Keep world point directly under mouse cursor anchored
                    const cx = (this.width - 30) * 0.5;
                    const cy = (this.height - 26) * 0.48;
                    const rect = this.canvas.getBoundingClientRect();
                    const mx = e.clientX - rect.left;
                    const my = e.clientY - rect.top;
                    const wx = this.mapGoalPanX + (mx - cx) / oldZ;
                    const wy = this.mapGoalPanY + (my - cy) / oldZ;
                    this.mapGoalZoom = newZ;
                    this.mapGoalPanX = wx - (mx - cx) / newZ;
                    this.mapGoalPanY = wy - (my - cy) / newZ;
                    this.syncSlidersFromCamera();
                    return;
                }
                const { min, max } = this.getZoomLimits();
                const step = e.deltaY > 0 ? 1.11 : 0.90;
                this.goalDistance = Math.max(min, Math.min(max, this.goalDistance * step));
                this.syncSlidersFromCamera();
            }, { passive: false });

            st.addEventListener('dblclick', (e) => {
                if (e.target !== this.canvas && e.target !== this.stageEl) return;
                e.preventDefault();
                const hit = this.pickNodeAt(this.pointerX, this.pointerY);
                if (hit) {
                    this.focusOnBody(hit.key);
                } else {
                    this.resetCamera();
                }
            });
        }

        getActiveOverlayContextKey() {
            const view = String(window.currentActiveView || 'dashboard').toLowerCase();
            if (view === 'explorer' || String(this.mountId || '').toLowerCase().includes('exp')) {
                return 'explorer';
            }
            let fm = 'default';
            try { fm = String(localStorage.getItem('ed_dash_active_flight_mode') || 'default').toLowerCase(); } catch (e) {}
            return `dash:${fm}`;
        }

        hasAnyOrbitalOverlayEnabled() {
            return !!(this.overlays.orbital || this.overlays.sites);
        }

        getOrbitalOverlayVisSig() {
            return `${this.overlays.orbital ? 1 : 0}${this.overlays.sites ? 1 : 0}`;
        }

        syncOverlayDefaultsForContext(force = false) {
            const ctxKey = this.getActiveOverlayContextKey();
            if (!force && ctxKey === this.overlayContextKey) return;
            this.overlayContextKey = ctxKey;
            this.overlayManualOverride = false;

            // Clean default policy (CC-03): grouped ORB bar & YOU ON; SITES, SCAN, BIO & MINE OFF (1-click toggle)
            this.overlays.orbital = true;
            this.overlays.sites = false;
            this.overlays.scan = false;
            this.overlays.bio = false;
            this.overlays.mining = false;
            this.overlays.you = true;
            this.showStations = true;
            this.syncOverlayDockButtons();
        }

        syncOverlayDockButtons() {
            const root = this.shellEl || this.mountEl;
            if (!root) return;
            const cnts = this.systemGroupCounts || {};
            const orbTotal = Number(cnts.stations || 0) + Number(cnts.strongholds || 0) + Number(cnts.carriers || 0)
                + Number(cnts.megaships || 0) + Number(cnts.installations || 0) + Number(cnts.beacons || 0);
            const sitesTotal = Number(cnts.engineers || 0) + Number(cnts.surface || 0);
            const aggCounts = { orbital: orbTotal, sites: sitesTotal };

            root.querySelectorAll('[data-ov]').forEach(btn => {
                const k = btn.dataset.ov;
                btn.classList.toggle('is-on', !!this.overlays[k]);
                if (k === 'orbital' || k === 'sites') {
                    btn.classList.toggle('is-empty-hidden', (aggCounts[k] || 0) === 0);
                }
            });
            root.querySelectorAll('[data-ov-cnt]').forEach(el => {
                const k = el.dataset.ovCnt;
                const n = Number(aggCounts[k] ?? cnts[k] ?? 0);
                el.innerText = n > 99 ? '99+' : String(n);
                el.classList.toggle('is-zero', n === 0);
            });
            const sep = root.querySelector('[data-role="ov-sep"]');
            if (sep) {
                sep.style.display = (orbTotal > 0 || sitesTotal > 0) ? 'block' : 'none';
            }
            const master = root.querySelector('[data-ov-act="toggle-all"]');
            if (master) {
                const anyOn = Object.values(this.overlays).some(Boolean) || !!this.showLabels;
                master.innerText = anyOn ? 'CLEAR MAP' : 'SHOW ALL';
                master.title = anyOn
                    ? 'Clear Map — hide all overlays & body labels'
                    : 'Show All — show all overlays & body labels';
            }
        }

        syncToolbarButtons() {
            this.syncOverlayDefaultsForContext(false);
            this.syncOverlayDockButtons();
            const root = this.shellEl || this.mountEl;
            if (!root) return;
            const isMap = this.viewMode === 'map';

            const btn3d = root.querySelector('[data-act="view-3d"]');
            const btnMap = root.querySelector('[data-act="view-map"]');
            if (btn3d && btnMap) {
                btn3d.classList.toggle('active-view', !isMap);
                btnMap.classList.toggle('active-view', isMap);
            }

            if (this.scaleGroupEl) this.scaleGroupEl.style.display = isMap ? 'none' : 'inline-flex';
            if (this.timeGroupEl) this.timeGroupEl.style.display = isMap ? 'none' : 'inline-flex';
            if (this.fs3dGroupEl) this.fs3dGroupEl.style.display = (!isMap && this.isExpanded) ? 'inline-flex' : 'none';
            if (this.mapBadgeEl) this.mapBadgeEl.style.display = isMap ? 'inline-block' : 'none';

            if (this.hintEl) {
                this.hintEl.innerText = isMap
                    ? 'Drag / WASD: Pan · Wheel / Z-X: Zoom · H: Home · Dbl-Click: Center'
                    : 'Drag / Q-E-R-F: Orbit · WASD: Pan · Z-X: Zoom · Space: Pause · H: Home';
            }

            const setBtn = (act, active, text) => {
                const el = root.querySelector(`[data-act="${act}"]`);
                if (!el) return;
                el.classList.toggle('is-active', !!active);
                if (text !== undefined) el.innerText = text;
            };

            const btnCompact = root.querySelector('[data-act="mode-compact"]');
            const btnTrue = root.querySelector('[data-act="mode-true"]');
            if (btnCompact && btnTrue) {
                btnCompact.classList.toggle('active', this.scaleMode !== 'true');
                btnTrue.classList.toggle('active-true', this.scaleMode === 'true');
            }

            const TIME_STEPS = [0, 1, 10, 60, 300, 900, 3600, 21600, 86400, 604800];
            const TIME_LABELS = ['PAUSE', '1×', '10×', '1m/s', '5m/s', '15m/s', '1h/s', '6h/s', '1d/s', '1w/s'];
            let stepIdx = 0, bestDiff = Infinity;
            for (let i = 0; i < TIME_STEPS.length; i++) {
                const d = Math.abs(TIME_STEPS[i] - this.timeScale);
                if (d < bestDiff) { bestDiff = d; stepIdx = i; }
            }
            const tSlider = root.querySelector('[data-role="time-slider"]');
            if (tSlider) {
                if (!tSlider._edBound) {
                    tSlider._edBound = true;
                    tSlider.addEventListener('input', () => {
                        const idx = Math.max(0, Math.min(TIME_STEPS.length - 1, Number(tSlider.value || 0)));
                        this.timeScale = TIME_STEPS[idx];
                        if (this.timeScale > 0) this._lastNonZeroTimeScale = this.timeScale;
                        this.syncToolbarButtons();
                    });
                }
                tSlider.value = String(stepIdx);
            }
            const tLbl = root.querySelector('[data-role="time-label"]');
            if (tLbl) {
                tLbl.innerText = TIME_LABELS[stepIdx] || `×${this.timeScale}`;
                tLbl.style.color = this.timeScale === 0 ? 'var(--ed-warning)' : (this.timeScale === 1 ? 'var(--ed-green)' : 'var(--ed-highlight)');
            }
            const pauseBtn = root.querySelector('[data-act="time-pause"]');
            if (pauseBtn) pauseBtn.innerText = this.timeScale === 0 ? '▶' : '⏸';
            setBtn('time-live', this.timeScale === 1);
            setBtn('time-pause', this.timeScale === 0);
            const stnBtn = root.querySelector('[data-act="stations"]');
            if (stnBtn) {
                const mv = getOrreryMapVisualCfg();
                const anyAllowed = mv.showStations || mv.showSurfacePorts || mv.showCarriers;
                stnBtn.style.display = isMap ? 'inline-block' : 'none';
                stnBtn.classList.toggle('is-active', this.showStations && anyAllowed);
            }
            setBtn('belts', this.showBelts);
            setBtn('spin', this.showSpin);
            setBtn('lighting', this.showLighting);
            setBtn('labels', this.showLabels);
            setBtn('grid', this.showGrid);
            setBtn('orbits', this.showOrbits);
            const youBtn = root.querySelector('[data-act="locate-you"]');
            if (youBtn) {
                const pNode = this.resolvePlayerNode();
                youBtn.style.display = pNode ? 'inline-block' : 'none';
                if (pNode) {
                    const m = String(this.playerLocation?.mode || 'SHIP').toUpperCase();
                    youBtn.innerText = '⌖';
                    youBtn.title = `Center camera on your current ${m} location`;
                }
            }
            this.syncBodyJumpSelect();

            if (this.peakBtnEl) {
                this.peakBtnEl.style.display = (!isMap && this.peakTimeMs) ? 'inline-block' : 'none';
            }
            if (this.focusPillEl) {
                const fNode = this.focusKey ? this.nodeByKey.get(this.focusKey) : null;
                if (fNode) {
                    this.focusPillEl.style.display = 'inline-block';
                    this.focusPillEl.innerText = `FOCUS: ${fNode.displayLabel} ×`;
                } else {
                    this.focusPillEl.style.display = 'none';
                }
            }
        }

        syncBodyJumpSelect() {
            const sel = this.bodyJumpEl;
            if (!sel) return;
            const realBodies = this.nodes
                .filter(n => !n.isBarycenter)
                .slice()
                .sort((a, b) => (Number(a.bodyId ?? 999) - Number(b.bodyId ?? 999)));
            const sig = `${this.systemName}|${realBodies.map(n => n.key).join(',')}`;
            if (sel.dataset.optsSig !== sig) {
                sel.dataset.optsSig = sig;
                const opts = ['<option value="">JUMP TO BODY...</option>'];
                realBodies.forEach(n => {
                    const icon = n.isStar ? '★ ' : '• ';
                    const kind = n.isStar ? `Class ${n.body?.starType || '?'}` : String(n.body?.planetClass || 'Planet').replace(/Sudarsky /i, '');
                    opts.push(`<option value="${escHtml(n.key)}">${icon}${escHtml(n.displayLabel)} · ${escHtml(kind)}</option>`);
                });
                sel.innerHTML = opts.join('');
            }
            const activeK = this.focusKey || this.selectedKey || '';
            if (sel.value !== activeK && this.nodeByKey.has(activeK)) {
                sel.value = activeK;
            } else if (!activeK) {
                sel.value = '';
            }
        }

        resize() {
            if (!this.stageEl || !this.canvas) return;
            const rect = this.stageEl.getBoundingClientRect();
            if (rect.width < 10 || rect.height < 10) return;
            const wasEmpty = this.width < 10 || this.height < 10;
            this.dpr = Math.min(window.devicePixelRatio || 1, 2);
            this.width = Math.floor(rect.width);
            this.height = Math.floor(rect.height);
            this.canvas.width = Math.floor(this.width * this.dpr);
            this.canvas.height = Math.floor(this.height * this.dpr);
            if (this.viewMode === 'map' && this.mapLayout && (wasEmpty || !this._mapFittedOnce)) {
                this.fitMapToViewport(true);
            }
        }

        // =====================================================================
        // DATA INGESTION & HIERARCHY / SCALE GRAPH BUILDER
        // =====================================================================
        setData(systemName, bodies, opts = {}) {
            const cleanSys = String(systemName || 'UNKNOWN').trim();
            const list = (Array.isArray(bodies) ? bodies : []).filter(isRealOrreryBody);

            const sig = `${cleanSys}|${list.length}|${list.map(b => `${b.bodyId}:${b.mappedByCmdr ? 1 : 0}:${b.bioSignals || 0}:${b.rings ? b.rings.length : 0}:${b.belts ? b.belts.length : 0}:${Math.round(b.semiMajorAxisM || 0)}`).join(',')}`;

            if (opts.selectedKey !== undefined) {
                this.selectedKey = opts.selectedKey;
            }
            if (opts.peakTimeMs !== undefined) {
                this.peakTimeMs = opts.peakTimeMs || null;
                this.syncToolbarButtons();
            }
            if (Array.isArray(opts.highlightKeys)) {
                this.highlightKeys = new Set(opts.highlightKeys);
            }
            if (opts.playerLocation !== undefined) {
                const prevLocKey = this.playerLocation ? `${this.playerLocation.bodyId}|${this.playerLocation.bodyName}|${this.playerLocation.mode}|${this.playerLocation.inSystem ? 1 : 0}` : '';
                this.playerLocation = opts.playerLocation || null;
                const nextLocKey = this.playerLocation ? `${this.playerLocation.bodyId}|${this.playerLocation.bodyName}|${this.playerLocation.mode}|${this.playerLocation.inSystem ? 1 : 0}` : '';
                if (prevLocKey !== nextLocKey) this.syncToolbarButtons();
            }

            if (sig === this.dataSignature) {
                list.forEach(b => {
                    const node = this.nodeByKey.get(bodyKeyOf(b));
                    if (node) node.body = b;
                });
                this.refreshStations();
                if (opts.focusKey && opts.focusKey !== this.focusKey) {
                    this.focusOnBody(opts.focusKey, { scaleMode: opts.scaleMode });
                }
                return;
            }

            const systemChanged = cleanSys !== this.systemName;
            const prevBodyCount = Array.isArray(this.rawBodies) ? this.rawBodies.length : 0;
            const bodiesGrew = !systemChanged && list.length > prevBodyCount;
            this.systemName = cleanSys;
            this.rawBodies = list;
            this.dataSignature = sig;

            this.buildSceneGraph(list);
            this.buildSystemMapLayout();
            this.refreshStations(true);

            if (systemChanged) {
                this.closeDetailPopup();
                if (typeof window.fetchAstrogationForSystem === 'function' && cleanSys && !/^unknown(\s+system)?$/i.test(cleanSys)) {
                    window.fetchAstrogationForSystem(cleanSys);
                }
                this.focusKey = opts.focusKey || null;
                this.panOffset = [0, 0, 0];
                this.goalPan = [0, 0, 0];
                this._hPanValue = 0;
                this.yaw = 0.58;
                this.goalYaw = 0.58;
                this.pitch = 0.52;
                this.goalPitch = 0.52;
                this.scaleMode = opts.scaleMode || 'orrery';
                this.timeScale = opts.timeScale !== undefined ? opts.timeScale : 1;
                this.simTimeMs = opts.simTimeMs || Date.now();
                this._mapFittedOnce = false;
                this.updateWorldPositions(this.simTimeMs / 1000);
                this.fitCameraToCurrentContext(true);
                this.fitMapToViewport(true);
                this.syncToolbarButtons();
            } else if (opts.focusKey && opts.focusKey !== this.focusKey) {
                this.updateWorldPositions(this.simTimeMs / 1000);
                this.focusOnBody(opts.focusKey, { scaleMode: opts.scaleMode });
            } else if (bodiesGrew && !this.focusKey) {
                this.updateWorldPositions(this.simTimeMs / 1000);
                this.fitMapToViewport(false);
                this.fitCameraToCurrentContext(false);
            }
        }

        refreshStations(force = false) {
            const placed = this.nodes.filter(n => !n.isBarycenter && n.mapPlaced);
            if (placed.length === 0) return;

            const eff = (typeof window.getEffectiveSystemStations === 'function')
                ? window.getEffectiveSystemStations(this.systemName)
                : { stations: [], carriers: [], totalCarriers: 0 };
            const sList = Array.isArray(eff.stations) ? eff.stations : [];
            const cList = Array.isArray(eff.carriers) ? eff.carriers : [];
            const totC = Number(eff.totalCarriers || cList.length || 0);
            const stnDigest = sList.map(s => `${s.name}@${s.bodyName || ''}:${Math.round(Number(s.distLS || 0))}`).join(',');
            const carrDigest = `${cList.length}/${totC}:${cList.slice(0, 6).map(c => `${c.name}`).join(',')}`;
            const nextSig = `${this.systemName}|P:${placed.length}|S:${sList.length}|${stnDigest}|C:${carrDigest}`;
            if (!force && nextSig === this.stationSig) return;

            this.stationSig = nextSig;
            this.systemStations = { stations: sList, carriers: cList, totalCarriers: totC };
            this.stationMapByNodeKey = new Map();
            this.systemOrbitalCatalog = {
                strongholds: [],
                stations: [],
                megaships: [],
                installations: [],
                beacons: [],
                carriers: [],
                extraCarrierCount: 0
            };

            // Index ONLY real non-star bodies by exact names + normalized spacing ("4a" <-> "4 a")
            const byExactBodyName = new Map();
            const byExactBodyId = new Map();
            const sysLow = String(this.systemName || '').trim().toLowerCase();
            const addBodyLookupKey = (rawKey, node) => {
                const k = String(rawKey || '').trim().toLowerCase();
                if (!k) return;
                byExactBodyName.set(k, node);
                const spaced = normalizeProceduralSpacing(k).toLowerCase();
                if (spaced && spaced !== k) byExactBodyName.set(spaced, node);
                const compact = k.replace(/(\d)\s+([a-z]{1,2})$/i, '$1$2');
                if (compact && compact !== k) byExactBodyName.set(compact, node);
            };
            placed.forEach(n => {
                if (n.isStar) return;
                if (n.bodyId !== null && n.bodyId !== undefined) byExactBodyId.set(Number(n.bodyId), n);
                addBodyLookupKey(n.name, n);
                addBodyLookupKey(n.shortName, n);
                addBodyLookupKey(n.orbitalDesig, n);
                if (sysLow && n.shortName) addBodyLookupKey(`${sysLow} ${n.shortName}`, n);
                if (sysLow && n.orbitalDesig) addBodyLookupKey(`${sysLow} ${n.orbitalDesig}`, n);
            });

            // STRICT surface host resolver: ZERO distLS guessing, ZERO fallback to primary star!
            const resolveVerifiedSurfaceHost = (item) => {
                const bn = String(item.bodyName || '').trim().toLowerCase();
                if (bn) {
                    if (byExactBodyName.has(bn)) return byExactBodyName.get(bn);
                    if (sysLow && bn.startsWith(sysLow + ' ')) {
                        const stripped = bn.slice(sysLow.length + 1).trim();
                        if (byExactBodyName.has(stripped)) return byExactBodyName.get(stripped);
                    }
                }
                if (item.bodyId !== null && item.bodyId !== undefined && byExactBodyId.has(Number(item.bodyId))) {
                    return byExactBodyId.get(Number(item.bodyId));
                }
                return null;
            };

            const ensureSurfaceBucket = (nodeKey) => {
                let bk = this.stationMapByNodeKey.get(nodeKey);
                if (!bk) {
                    bk = { engineers: [], surface: [] };
                    this.stationMapByNodeKey.set(nodeKey, bk);
                }
                return bk;
            };

            const resolveBucketKind = (st) => {
                if (typeof window.classifySystemObject === 'function') {
                    return window.classifySystemObject(st).mapGroup;
                }
                if (st.mapGroup && ['stations', 'strongholds', 'carriers', 'megaships', 'installations', 'beacons', 'engineers', 'surface'].includes(st.mapGroup)) {
                    return st.mapGroup;
                }
                const cat = String(st.stationCategory || '').toLowerCase();
                if (cat === 'stronghold') return 'strongholds';
                if (cat === 'beacon') return 'beacons';
                if (cat === 'engineer') return 'engineers';
                if (cat === 'carrier') return 'carriers';
                if (cat === 'megaship') return 'megaships';
                if (cat === 'installation') return 'installations';
                if (st.isSurface || cat === 'surface' || cat === 'settlement') return 'surface';
                return 'stations';
            };

            const counts = {
                stations: 0, strongholds: 0, carriers: 0, megaships: 0,
                installations: 0, beacons: 0, engineers: 0, surface: 0
            };

            sList.forEach(st => {
                const bKind = resolveBucketKind(st);
                if (bKind === 'engineers' || bKind === 'surface') {
                    // Only place planetary surface sites & engineer bases on their 100% verified parent planet/moon
                    const host = resolveVerifiedSurfaceHost(st);
                    if (!host) return;
                    const bk = ensureSurfaceBucket(host.key);
                    bk[bKind].push(st);
                    counts[bKind] = (counts[bKind] || 0) + 1;
                } else if (Array.isArray(this.systemOrbitalCatalog[bKind])) {
                    // Orbital facilities go into the clean system-wide Orbital Facilities Bar (NEVER guessed onto a planet!)
                    this.systemOrbitalCatalog[bKind].push(st);
                    counts[bKind] = (counts[bKind] || 0) + 1;
                }
            });

            cList.forEach(cr => {
                this.systemOrbitalCatalog.carriers.push(cr);
                counts.carriers++;
            });

            const extraCarriers = Math.max(0, totC - cList.length);
            if (extraCarriers > 0) {
                this.systemOrbitalCatalog.extraCarrierCount = extraCarriers;
                counts.carriers += extraCarriers;
            }

            // Sort orbital lists cleanly: known arrival distance ascending first, then live FSS signals alphabetically
            const sortOrbital = (arr) => arr.sort((a, b) => {
                const da = Number(a.distLS || 0);
                const db = Number(b.distLS || 0);
                if (da > 0 && db > 0 && da !== db) return da - db;
                if (da > 0 && db <= 0) return -1;
                if (db > 0 && da <= 0) return 1;
                return String(a.name || '').localeCompare(String(b.name || ''));
            });
            sortOrbital(this.systemOrbitalCatalog.strongholds);
            sortOrbital(this.systemOrbitalCatalog.stations);
            sortOrbital(this.systemOrbitalCatalog.megaships);
            sortOrbital(this.systemOrbitalCatalog.installations);
            sortOrbital(this.systemOrbitalCatalog.beacons);
            sortOrbital(this.systemOrbitalCatalog.carriers);

            this.systemGroupCounts = counts;
            this.syncOverlayDockButtons();
            this.renderOrbitalFacilitiesBar();

            // Rebuild 2D System Map layout whenever any body's verified surface/engineer icons change
            let layoutNeedsRebuild = false;
            this.nodes.forEach(n => {
                if (!n || n.isBarycenter) return;
                const items = this.getAxisStationItemsForNode(n);
                const sig = items.map(it => `${it.key}:${it.totalCount}`).join('|');
                if (n._axisStationSig !== sig) {
                    n._axisStationSig = sig;
                    layoutNeedsRebuild = true;
                }
            });
            if (layoutNeedsRebuild) {
                this.buildSystemMapLayout();
            }

            // Keep any currently open popup synchronized with newly arrived EDSM data
            if (this.activePopup && this.activePopup.type === 'orbital' && this.activePopup.orbitalHit) {
                const prevKey = this.activePopup.orbitalHit.key;
                const updatedHit = this.orbitalBarHits.find(h => h.key === prevKey);
                if (updatedHit) {
                    this.openOrbitalDetailPopup(updatedHit, true);
                }
            } else if (this.activePopup && this.activePopup.type === 'body' && this.activePopup.node) {
                const liveNode = this.nodeByKey.get(this.activePopup.node.key);
                if (liveNode) {
                    let nextFocusHit = this.activePopup.focusStationHit || null;
                    const bkLive = this.stationMapByNodeKey.get(liveNode.key);
                    if (nextFocusHit && bkLive) {
                        const liveAll = [...(bkLive.engineers || []), ...(bkLive.surface || [])];
                        if (liveAll.length > 0) {
                            nextFocusHit = {
                                ...nextFocusHit,
                                isGroup: liveAll.length > 1,
                                items: liveAll,
                                totalCount: liveAll.length
                            };
                        }
                    }
                    this.openBodyDetailPopup(liveNode, nextFocusHit, true);
                }
            }
        }

        // 2D System Map body axes render AT MOST 1 CLEAN SITE ICON per planet/moon (click to inspect full list)!
        getAxisStationItemsForNode(node) {
            if (!node || node.isBarycenter || node.isStar) return [];
            if (!this.overlays.sites) return [];
            const bk = this.stationMapByNodeKey.get(node.key);
            if (!bk) return [];

            const engArr = Array.isArray(bk.engineers) ? bk.engineers : [];
            const surfArr = Array.isArray(bk.surface) ? bk.surface : [];
            const allSites = [...engArr, ...surfArr];
            if (allSites.length === 0) return [];

            const resolveIcon = (s, fb) => (typeof window.inferStationIconType === 'function' ? window.inferStationIconType(s) : (s?.stationIcon || fb));

            if (engArr.length > 0) {
                const badge = surfArr.length > 0
                    ? `ENG+${surfArr.length}`
                    : (engArr.length > 1 ? `ENG×${engArr.length}` : 'ENG');
                return [{
                    isGroup: allSites.length > 1,
                    groupType: surfArr.length > 0 ? 'sites' : 'engineers',
                    kind: resolveIcon(engArr[0], 'engineer_base'),
                    items: allSites,
                    totalCount: allSites.length,
                    badge,
                    key: `stn|${node.key}|sites`
                }];
            }

            return [{
                isGroup: surfArr.length > 1,
                groupType: 'surface',
                kind: resolveIcon(surfArr[0], 'surface_port'),
                items: surfArr,
                totalCount: surfArr.length,
                badge: surfArr.length > 1 ? `×${surfArr.length}` : '',
                key: `stn|${node.key}|sites`
            }];
        }

        renderOrbitalFacilitiesBar() {
            const bar = this.orbitalBarEl;
            if (!bar) return;
            if (!this.overlays.orbital) {
                this.orbitalBarHits = [];
                bar.classList.remove('has-items');
                bar.innerHTML = '';
                return;
            }

            const cat = this.systemOrbitalCatalog || {};
            const resolveIcon = (s, fb) => (typeof window.inferStationIconType === 'function' ? window.inferStationIconType(s) : (s?.stationIcon || fb));
            const hits = [];

            // CC-03: Always render at most 1 compact grouped button per present orbital facility type (no clutter, no scrollbar)
            const pushGroupBtn = (arr, groupType, fbIcon, labelSingular, labelPlural, totalOverride = null, iconOverride = null) => {
                const list = Array.isArray(arr) ? arr : [];
                const total = totalOverride !== null ? Number(totalOverride) : list.length;
                if (total <= 0) return;
                const lead = list.length > 0 ? list[0] : null;
                const kind = iconOverride || (lead ? resolveIcon(lead, fbIcon) : fbIcon);
                hits.push({
                    key: `orb|${groupType}_grp`,
                    groupType,
                    kind,
                    isGroup: total > 1,
                    items: list,
                    totalCount: total,
                    label: `${total === 1 ? labelSingular : labelPlural} (${total})`,
                    distLS: 0
                });
            };

            pushGroupBtn(cat.strongholds, 'strongholds', 'stronghold_carrier', 'STRONGHOLD', 'STRONGHOLDS');
            const allOrbStations = Array.isArray(cat.stations) ? cat.stations : [];
            const orbStarports = [];
            const orbOutposts = [];
            allOrbStations.forEach(s => {
                const ic = resolveIcon(s, 'coriolis');
                const tLow = String(s?.type || s?.stationType || '').toLowerCase();
                const isMajorStarport = ['coriolis', 'orbis', 'ocellus', 'asteroid', 'dodec'].includes(ic)
                    || /coriolis|orbis|ocellus|asteroid|starport|bernal/i.test(tLow);
                const isSmallStation = ic === 'outpost' || /outpost/i.test(tLow) || (!isMajorStarport && (s?.pad === 'M' || s?.pad === 'S'));
                if (isSmallStation) orbOutposts.push(s);
                else orbStarports.push(s);
            });
            pushGroupBtn(orbStarports, 'starports', 'coriolis', 'STARPORT', 'STARPORTS');
            pushGroupBtn(orbOutposts, 'outposts', 'outpost', 'STATION', 'STATIONS');
            pushGroupBtn(cat.megaships, 'megaships', 'megaship_dockable', 'MEGASHIP', 'MEGASHIPS');
            pushGroupBtn(cat.installations, 'installations', 'installation', 'INSTALLATION', 'INSTALLATIONS');
            pushGroupBtn(cat.beacons, 'beacons', 'tourist_beacon', 'BEACON', 'BEACONS');

            const totalCarr = (cat.carriers?.length || 0) + Number(cat.extraCarrierCount || 0);
            if (totalCarr > 0) {
                const rawLead = cat.carriers?.length > 0 ? resolveIcon(cat.carriers[0], 'fleet_carrier') : 'fleet_carrier';
                const leadIcon = ['fleet_carrier', 'squadron_carrier', 'fleet_carrier_decom'].includes(rawLead) ? rawLead : 'fleet_carrier';
                pushGroupBtn(cat.carriers || [], 'carriers', 'fleet_carrier', 'CARRIER', 'CARRIERS', totalCarr, leadIcon);
            }

            this.orbitalBarHits = hits;
            if (hits.length === 0) {
                bar.classList.remove('has-items');
                bar.innerHTML = '';
                return;
            }

            // Detect if Commander is currently docked / on foot at one of these orbital facilities
            const anc = this.overlays.you ? this.resolvePlayerAnchor() : null;
            const youStationLow = (anc && anc.kind === 'orbital' && anc.station?.name)
                ? String(anc.station.name).trim().toLowerCase()
                : '';

            const chipsHtml = hits.map((h, idx) => {
                const col = this.getStationIconColor(h.kind, 'var(--ed-orange)', 'var(--ed-highlight)');
                const ico = typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg(h.kind, col, 13) : '';
                const distHtml = h.distLS > 0 ? `<span class="ed-orrery-orb-chip-dist">${h.distLS.toLocaleString()} ls</span>` : '';
                const isSel = this.selectedOrbitalKey === h.key;
                const isYou = !!(youStationLow && (
                    (Array.isArray(h.items) && h.items.some(s => String(s?.name || '').trim().toLowerCase() === youStationLow)) ||
                    (h.groupType === 'carriers' && anc?.stationKind === 'carrier')
                ));
                const youBadge = isYou ? `<span class="ed-orrery-orb-chip-you">YOU</span>` : '';
                return `<button type="button" class="ed-orrery-orb-chip${isSel ? ' is-selected' : ''}${isYou ? ' is-you' : ''}" data-orb-idx="${idx}" style="border-left:2px solid ${col};" title="${escHtml(h.label)}${h.distLS > 0 ? ` · ${h.distLS.toLocaleString()} ls` : ''} · Click for dossier">${ico}<span style="color:${col};">${escHtml(h.label)}</span>${distHtml}${youBadge}</button>`;
            }).join('');

            bar.innerHTML = `<span class="ed-orrery-orbital-lbl">ORBITAL:</span>${chipsHtml}`;
            bar.classList.add('has-items');

            bar.querySelectorAll('[data-orb-idx]').forEach(btn => {
                btn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const idx = Number(btn.dataset.orbIdx);
                    const hit = this.orbitalBarHits[idx];
                    if (hit) {
                        this.openOrbitalDetailPopup(hit, false);
                    }
                });
            });
        }

        setSelectedKey(key) {
            this.selectedKey = key || null;
            if (key) this.selectedBeltKey = null;
        }

        findLightStarsForNode(node) {
            let primaryStar = null;
            let secondaryStar = null;
            let curP = node.parentNode;
            let lGuard = 0;
            while (curP && lGuard++ < 32) {
                if (curP.isStar) {
                    primaryStar = curP;
                    break;
                }
                if (curP.isBarycenter && Array.isArray(curP.children)) {
                    const bStars = curP.children.filter(c => c.isStar);
                    if (bStars.length >= 1 && !primaryStar) {
                        primaryStar = bStars[0];
                        if (bStars.length >= 2) secondaryStar = bStars[1];
                        break;
                    }
                }
                curP = curP.parentNode;
            }
            if (!primaryStar) {
                const allStars = this.nodes.filter(n => n.isStar);
                primaryStar = allStars[0] || null;
                if (allStars.length >= 2) secondaryStar = allStars[1];
            } else if (!secondaryStar && primaryStar.parentNode && primaryStar.parentNode.isBarycenter) {
                const sibStar = primaryStar.parentNode.children.find(c => c.isStar && c !== primaryStar);
                if (sibStar) secondaryStar = sibStar;
            }
            return { primaryStar, secondaryStar };
        }

        focusOnBody(key, opts = {}) {
            const node = this.nodeByKey.get(key);
            if (!node) return;
            this.focusKey = key;
            this.selectedKey = key;
            this.goalPan = [0, 0, 0];
            this._hPanValue = 0;
            if (opts.scaleMode) this.scaleMode = opts.scaleMode;

            if (this.viewMode === 'map' && node.mapPlaced) {
                this.mapGoalPanX = node.mapX;
                this.mapGoalPanY = node.mapY;
                this.mapGoalZoom = Math.max(this.mapGoalZoom, node.isStar ? 0.95 : 1.35);
                this.syncSlidersFromCamera();
            } else {
                this.fitCameraToCurrentContext(false);
            }
            this.syncToolbarButtons();
        }

        resetCamera() {
            if (this.viewMode !== 'map') {
                this.goalYaw = 0.58;
                this.goalPitch = 0.52;
            }
            this.snapToPrimaryStar(false);
        }

        getSmartPrimaryTrueExtent() {
            // Frame the primary star's planetary zone cleanly in 1:1 SCALE without zooming out to a 300k ls companion star
            const pStar = this.getPrimaryStarNode();
            const planetOrbits = [];
            const collect = (nd) => {
                if (!nd || !Array.isArray(nd.children)) return;
                nd.children.forEach(ch => {
                    if (!ch) return;
                    if (ch.isBarycenter) {
                        const hasStar = ch.children && ch.children.some(gc => gc.isStar);
                        if (!hasStar && ch.orbit && ch.orbit.aM > 0) {
                            planetOrbits.push((ch.orbit.aM * (1 + ch.orbit.e)) / this.trueScaleMetersPerUnit);
                        }
                    } else if (!ch.isStar && ch.orbit && ch.orbit.aM > 0) {
                        planetOrbits.push((ch.orbit.aM * (1 + ch.orbit.e)) / this.trueScaleMetersPerUnit);
                    }
                });
            };
            if (pStar) collect(pStar);
            if (planetOrbits.length > 0) {
                planetOrbits.sort((a, b) => a - b);
                const p85 = planetOrbits[Math.min(planetOrbits.length - 1, Math.floor(planetOrbits.length * 0.85))];
                return Math.max(22, Math.min(this.maxTrueExtent, p85 * 1.35));
            }
            return Math.max(45, Math.min(this.maxTrueExtent, 900));
        }

        fitCameraToCurrentContext(snapImmediate = false, fitAll = false) {
            const fNode = this.focusKey ? this.nodeByKey.get(this.focusKey) : null;
            let nextDist = 180;
            if (fNode) {
                if (this.scaleMode === 'true') {
                    let maxR = Math.max(fNode.trueRadius, fNode.trueRingOuter || 0);
                    fNode.children.forEach(ch => {
                        if (ch.orbit && ch.orbit.aM > 0) {
                            maxR = Math.max(maxR, (ch.orbit.aM * (1 + ch.orbit.e)) / this.trueScaleMetersPerUnit);
                        }
                    });
                    nextDist = Math.max(2.5, maxR * 2.8);
                } else {
                    let span = Math.max(fNode.visRadius * 4.5, (fNode.visRingOuter || 0) * 2.6);
                    fNode.children.forEach(ch => {
                        span = Math.max(span, ch.visOrbitA * 2.2);
                    });
                    nextDist = Math.max(24, Math.min(480, span * 1.35));
                }
            } else {
                if (this.scaleMode === 'true') {
                    const ext = fitAll ? this.maxTrueExtent : this.getSmartPrimaryTrueExtent();
                    nextDist = Math.max(36, Math.min(ext * 2.05, 60000));
                } else {
                    nextDist = Math.max(95, this.maxOrreryExtent * 1.65);
                }
            }
            const { min, max } = this.getZoomLimits();
            this.goalDistance = Math.max(min, Math.min(max, nextDist));
            if (snapImmediate || !this.distance || Number.isNaN(this.distance)) {
                this.distance = this.goalDistance;
            }
            this.syncSlidersFromCamera();
        }

        fitMapToViewport(snapImmediate = false) {
            if (!this.mapLayout) return;
            const lay = this.mapLayout;
            const availW = Math.max(120, this.width - 76);
            const availH = Math.max(100, this.height - 84);
            const zx = availW / Math.max(120, lay.width);
            const zy = availH / Math.max(100, lay.height);
            const targetZ = Math.max(0.16, Math.min(2.0, Math.min(zx, zy) * 0.94));

            this.mapGoalPanX = lay.midX;
            this.mapGoalPanY = lay.midY;
            this.mapGoalZoom = targetZ;

            if (snapImmediate) {
                this.mapPanX = this.mapGoalPanX;
                this.mapPanY = this.mapGoalPanY;
                this.mapZoom = this.mapGoalZoom;
            }
            if (this.width >= 10 && this.height >= 10) {
                this._mapFittedOnce = true;
            }
            this.syncSlidersFromCamera();
        }

        buildSceneGraph(bodies) {
            this.nodes = [];
            this.nodeByKey = new Map();
            this.rootNodes = [];
            if (bodies.length === 0) return;

            const byId = new Map();
            const byShort = new Map();

            bodies.forEach((b, idx) => {
                const isStar = b.bodyType === 'Star';
                const radKm = Math.max(isStar ? 10 : 120, Number(b.radiusKm || (isStar ? 695000 : 3000)));
                let visRadius;
                if (isStar) {
                    if (isCompactStellarRemnant(b.starType)) {
                        // White Dwarfs, Neutron Stars & Black Holes stay compact & crisp with halo/jets
                        visRadius = Math.max(3.2, Math.min(4.6, 2.8 + Math.log10(Math.max(10, radKm)) * 0.42));
                    } else {
                        visRadius = Math.max(6.8, Math.min(11.2, 1.8 + Math.log10(Math.max(50000, radKm)) * 1.48));
                    }
                } else if (isGasOrIceGiantClass(b.planetClass)) {
                    visRadius = Math.max(3.6, Math.min(5.4, 2.4 + Math.log10(Math.max(15000, radKm) / 10000) * 2.5));
                } else {
                    visRadius = Math.max(1.85, Math.min(3.15, 1.35 + Math.log10(Math.max(200, radKm) / 200) * 0.85));
                }

                const displayLabel = formatBodyDisplayLabel(b, this.systemName, isStar);

                const node = {
                    key: bodyKeyOf(b),
                    bodyId: b.bodyId,
                    name: b.name || `Body ${b.bodyId}`,
                    shortName: b.shortName || b.name || `Body ${b.bodyId}`,
                    displayLabel,
                    isStar,
                    isBarycenter: false,
                    body: b,
                    parentNode: null,
                    children: [],
                    orbit: buildOrbitBasis(b, idx),
                    depth: 0,
                    visRadius,
                    visOrbitA: 0,
                    visRingInner: 0,
                    visRingOuter: 0,
                    trueRadius: 0.5,
                    trueRingInner: 0,
                    trueRingOuter: 0,
                    worldPos: [0, 0, 0],
                    mapX: 0,
                    mapY: 0,
                    mapR: isStar ? 40 : 14,
                    mapRingOuter: 0,
                    mapPlaced: false,
                    belts: [],
                    ringLayers: [],
                    axialTiltRad: getAxialTiltRad(b),
                    surfaceSpec: null,
                    palette: isStar ? getStarPalette(b.starType) : getPlanetColor(b)
                };

                if (!isStar) {
                    node.surfaceSpec = buildPlanetSurfaceSpec(b, node.palette, `${this.systemName}|${node.name}|${node.bodyId}`);
                    if (node.surfaceSpec.lava && node.surfaceSpec.lava.isLava) {
                        node.palette = {
                            fill: '#2b1b15',
                            dark: '#0a0605',
                            rim: '#ff7b29',
                            accent: '#ff5500',
                            kind: 'lava'
                        };
                    }
                }

                if (Array.isArray(b.rings) && b.rings.length > 0 && radKm > 0) {
                    const ringData = buildRingLayers(b.rings, radKm);
                    if (ringData) {
                        const radM = radKm * 1000;
                        const inRatio = Math.max(1.22, Math.min(2.05, ringData.minIn / radM));
                        const outRatio = Math.max(inRatio + 0.36, Math.min(2.85, 1.38 + Math.log10(Math.max(1.5, ringData.maxOut / radM)) * 1.28));
                        node.visRingInner = node.visRadius * inRatio;
                        node.visRingOuter = node.visRadius * outRatio;
                        node._rawRingInnerM = ringData.minIn;
                        node._rawRingOuterM = ringData.maxOut;
                        node.ringLayers = ringData.layers;
                    }
                }

                if (Array.isArray(b.belts) && b.belts.length > 0) {
                    const sortedBelts = b.belts
                        .filter(bl => Number(bl.outerRad || bl.innerRad || 0) > 0)
                        .slice()
                        .sort((a, b2) => (Number(a.innerRad || 0) - Number(b2.innerRad || 0)));
                    node.belts = sortedBelts.map((bl, bIdx) => {
                        const innerRad = Math.max(0, Number(bl.innerRad || 0));
                        const outerRad = Math.max(innerRad + 1, Number(bl.outerRad || innerRad * 1.15));
                        const midRad = (innerRad + outerRad) * 0.5;
                        const beltName = bl.name || `${node.name} Belt ${bIdx + 1}`;
                        const pal = getBeltPalette(bl.ringClass);
                        return {
                            key: `belt|${node.key}|${bIdx}|${beltName}`,
                            name: beltName,
                            shortLabel: buildBeltShortLabel(beltName, this.systemName, bIdx),
                            ringClass: bl.ringClass || 'Rocky',
                            ringClassLabel: pal.label,
                            reserveLabel: formatReserveLevel(b.reserveLevel),
                            innerRad,
                            outerRad,
                            midRad,
                            massMT: Number(bl.massMT || 0),
                            starNode: node,
                            palette: pal,
                            visInner: 0,
                            visOuter: 0,
                            trueInner: 0,
                            trueOuter: 0,
                            particles3d: generateBeltParticles3D(`${this.systemName}|${beltName}`, 240),
                            particles2d: generateBeltParticles2D(`${this.systemName}|${beltName}`, 115)
                        };
                    });
                }

                this.nodes.push(node);
                this.nodeByKey.set(node.key, node);
                byId.set(b.bodyId, node);
                byShort.set(String(node.shortName || '').toLowerCase(), node);
            });

            const stars = this.nodes.filter(n => n.isStar).sort((a, b) => (a.body.distanceLS || 0) - (b.body.distanceLS || 0) || (a.bodyId - b.bodyId));
            const primaryRoot = stars[0] || this.nodes[0];

            const baryMap = new Map();
            const getOrCreateBary = (parentKey, parentId) => {
                if (baryMap.has(parentKey)) return baryMap.get(parentKey);
                const bn = {
                    key: `bary|${parentKey}`,
                    bodyId: parentId,
                    name: parentKey,
                    shortName: '',
                    displayLabel: '',
                    isStar: false,
                    isBarycenter: true,
                    body: null,
                    parentNode: null,
                    children: [],
                    orbit: null,
                    depth: 0,
                    visRadius: 1.5,
                    visOrbitA: 0,
                    visRingInner: 0,
                    visRingOuter: 0,
                    trueRadius: 0.1,
                    worldPos: [0, 0, 0]
                };
                baryMap.set(parentKey, bn);
                this.nodes.push(bn);
                return bn;
            };

            const wouldCreateCycle = (parent, child) => {
                if (!parent || !child || parent === child) return true;
                let cur = parent;
                let guard = 0;
                while (cur && guard < 128) {
                    if (cur === child) return true;
                    cur = cur.parentNode;
                    guard++;
                }
                return false;
            };

            const attachChildSafe = (parent, child) => {
                if (!child) return false;
                if (parent && !wouldCreateCycle(parent, child)) {
                    child.parentNode = parent;
                    if (!parent.children.includes(child)) parent.children.push(child);
                    return true;
                }
                child.parentNode = null;
                if (!this.rootNodes.includes(child)) this.rootNodes.push(child);
                return false;
            };

            const hasStarDescendant = (nd, seen = null) => {
                if (!nd) return false;
                if (nd.isStar) return true;
                if (!nd.isBarycenter || !Array.isArray(nd.children)) return false;
                const vis = seen || new Set();
                if (vis.has(nd)) return false;
                vis.add(nd);
                return nd.children.some(c => hasStarDescendant(c, vis));
            };

            this.nodes.filter(n => !n.isBarycenter).forEach(n => {
                const b = n.body;
                const chain = Array.isArray(b.parents) && b.parents.length > 0 ? b.parents : null;

                if (chain) {
                    let curChild = n;
                    let attachedToReal = false;
                    for (let ci = 0; ci < chain.length; ci++) {
                        const entry = chain[ci];
                        if (!entry || !entry.key) continue;
                        const ek = String(entry.key);
                        const eid = entry.id;
                        if (ek.startsWith('Null_')) {
                            const bn = getOrCreateBary(ek, eid);
                            if (curChild.parentNode !== bn) {
                                if (!curChild.parentNode) {
                                    attachChildSafe(bn, curChild);
                                }
                            }
                            curChild = bn;
                        } else {
                            const realParent = byId.get(eid);
                            if (realParent && realParent !== curChild) {
                                if (!curChild.parentNode) {
                                    attachChildSafe(realParent, curChild);
                                }
                                attachedToReal = true;
                                break;
                            }
                        }
                    }
                    if (!attachedToReal && !curChild.parentNode) {
                        if (curChild === primaryRoot || curChild.isStar || curChild.isBarycenter) {
                            if (!this.rootNodes.includes(curChild)) this.rootNodes.push(curChild);
                        } else {
                            attachChildSafe(primaryRoot, curChild);
                        }
                    }
                    return;
                }

                // Legacy single-parent fallback (pre-v10 cache entries)
                const pKey = String(b.parentKey || 'root');
                const pId = b.parentId;

                if (pKey === 'root' || pId === null || pId === undefined) {
                    if (n === primaryRoot || n.isStar) {
                        if (!this.rootNodes.includes(n)) this.rootNodes.push(n);
                    } else {
                        attachChildSafe(primaryRoot, n);
                    }
                    return;
                }

                if (pKey.startsWith('Null_')) {
                    const bn = getOrCreateBary(pKey, pId);
                    attachChildSafe(bn, n);
                    return;
                }

                const realParent = byId.get(pId);
                if (realParent && realParent !== n) {
                    attachChildSafe(realParent, n);
                } else if (n === primaryRoot || n.isStar) {
                    if (!this.rootNodes.includes(n)) this.rootNodes.push(n);
                } else {
                    attachChildSafe(primaryRoot, n);
                }
            });

            for (const bn of baryMap.values()) {
                // Skip barycenters already attached inside a nested ev.Parents chain, just give them a clean 3D orbit if needed
                if (bn.parentNode) {
                    if (!bn.orbit) {
                        const avgLS = bn.children.reduce((s, c) => s + Number(c.body?.distanceLS || 0), 0) / Math.max(1, bn.children.length);
                        const estA = Math.max(5e8, avgLS * LS_METERS);
                        bn.orbit = buildOrbitBasis({
                            bodyId: bn.bodyId ?? 50,
                            semiMajorAxisM: estA,
                            eccentricity: 0,
                            orbitalInclination: 0,
                            periapsisDeg: 0,
                            ascendingNodeDeg: 0,
                            orbitalPeriodSec: 0
                        }, bn.bodyId ?? 50);
                    }
                    continue;
                }
                const hasStarChild = hasStarDescendant(bn);
                if (hasStarChild || bn.bodyId === 0) {
                    if (!this.rootNodes.includes(bn)) this.rootNodes.push(bn);
                } else {
                    let matchedParent = null;
                    const sample = bn.children[0];
                    if (sample) {
                        const tokens = String(sample.shortName || '').trim().split(/\s+/);
                        if (tokens.length >= 2) {
                            const parentShort = tokens.slice(0, -1).join(' ').toLowerCase();
                            matchedParent = byShort.get(parentShort) || null;
                        }
                    }
                    let host = matchedParent || primaryRoot;
                    if (wouldCreateCycle(host, bn)) {
                        host = (!wouldCreateCycle(primaryRoot, bn)) ? primaryRoot : null;
                    }
                    if (!host) {
                        if (!this.rootNodes.includes(bn)) this.rootNodes.push(bn);
                        continue;
                    }
                    // Estimate barycenter semi-major axis cleanly relative to host star (falls back to sibling median instead of distanceLS from Star A)
                    const hostRealSiblings = host.children.filter(c => !c.isBarycenter && c.orbit && c.orbit.aM > 0);
                    const bnMinId = getSubtreeMinBodyId(bn);
                    let estA = 0;
                    const prevSib = hostRealSiblings.filter(c => getSubtreeMinBodyId(c) < bnMinId).sort((x, y) => getSubtreeMinBodyId(y) - getSubtreeMinBodyId(x))[0];
                    const nextSib = hostRealSiblings.filter(c => getSubtreeMinBodyId(c) > bnMinId).sort((x, y) => getSubtreeMinBodyId(x) - getSubtreeMinBodyId(y))[0];
                    if (prevSib && nextSib) estA = (prevSib.orbit.aM + nextSib.orbit.aM) * 0.5;
                    else if (prevSib) estA = prevSib.orbit.aM * 1.45;
                    else if (nextSib) estA = nextSib.orbit.aM * 0.65;
                    else {
                        const avgLS = bn.children.reduce((s, c) => s + Number(c.body.distanceLS || 0), 0) / Math.max(1, bn.children.length);
                        estA = Math.max(5e8, avgLS * LS_METERS);
                    }
                    bn.orbit = buildOrbitBasis({
                        bodyId: bn.bodyId ?? 50,
                        semiMajorAxisM: estA,
                        eccentricity: 0,
                        orbitalInclination: 0,
                        periapsisDeg: 0,
                        ascendingNodeDeg: 0,
                        orbitalPeriodSec: 0
                    }, bn.bodyId ?? 50);
                    attachChildSafe(host, bn);
                }
            }

            // Keep only true top-level roots (no node with an active parentNode, no duplicates)
            this.rootNodes = this.rootNodes.filter((rn, idx, arr) => rn && !rn.parentNode && arr.indexOf(rn) === idx);
            // Guarantee every node without a parent is reachable as a root
            this.nodes.forEach(n => {
                if (!n.parentNode && !this.rootNodes.includes(n)) {
                    this.rootNodes.push(n);
                }
            });
            if (this.rootNodes.length === 0 && primaryRoot) {
                primaryRoot.parentNode = null;
                this.rootNodes.push(primaryRoot);
            }

            // Compute true astronomical orbital designations for all named planets/moons (e.g. "6 a [Yamaha's Grave]")
            assignTreeOrbitalDesignations(this.nodes, this.rootNodes, this.systemName);

            const planetAs = this.nodes
                .filter(n => !n.isBarycenter && n.orbit && n.orbit.aM > 0)
                .map(n => n.orbit.aM)
                .sort((a, b) => a - b);
            const medianPlanetA = planetAs.length > 0 ? planetAs[Math.floor(planetAs.length * 0.4)] : 1e10;
            this.trueScaleMetersPerUnit = Math.max(1e6, medianPlanetA / 40);

            this.nodes.forEach(n => {
                if (n.isBarycenter) return;
                const radM = Math.max(100000, Number(n.body.radiusKm || 1000) * 1000);
                n.trueRadius = Math.max(0.08, radM / this.trueScaleMetersPerUnit);
                if (n._rawRingInnerM && n._rawRingOuterM) {
                    n.trueRingInner = n._rawRingInnerM / this.trueScaleMetersPerUnit;
                    n.trueRingOuter = n._rawRingOuterM / this.trueScaleMetersPerUnit;
                }
            });

            // Scale down moons (depth >= 2) relative to their parent planet so moons never rival gas giants
            const _depthVisited = new Set();
            const applyDepthRadiusHierarchy = (node, depth) => {
                if (!node || _depthVisited.has(node) || depth > 24) return;
                _depthVisited.add(node);
                node.depth = depth;
                if (!node.isBarycenter && !node.isStar && depth >= 2) {
                    const radKm = Math.max(120, Number(node.body?.radiusKm || 1200));
                    const baseMoonR = Math.max(0.85, Math.min(1.55, 0.72 + Math.log10(radKm / 120) * 0.46));
                    const parentCap = (node.parentNode && !node.parentNode.isBarycenter && !node.parentNode.isStar)
                        ? Math.max(0.85, node.parentNode.visRadius * 0.36)
                        : 1.55;
                    const nextR = Math.min(baseMoonR, parentCap);
                    if (node.visRingOuter > 0 && node.visRadius > 0) {
                        const ratioScale = nextR / node.visRadius;
                        node.visRingInner *= ratioScale;
                        node.visRingOuter *= ratioScale;
                    }
                    node.visRadius = nextR;
                }
                if (node.children && node.children.length > 0) {
                    node.children.forEach(ch => applyDepthRadiusHierarchy(ch, depth + 1));
                }
            };
            this.rootNodes.forEach(rn => applyDepthRadiusHierarchy(rn, 0));

            const getNodeOrbitSortM = (nd) => {
                if (nd.orbit && nd.orbit.aM > 0) return nd.orbit.aM;
                if (nd.isBarycenter && nd.children && nd.children.length > 0) {
                    let minA = Infinity;
                    nd.children.forEach(c => {
                        const ca = getNodeOrbitSortM(c);
                        if (ca > 0 && ca < minA) minA = ca;
                    });
                    if (minA < Infinity) return minA;
                }
                return 0;
            };

            const _radiiVisited = new Set();
            const assignOrreryRadii = (node, depth) => {
                if (!node || _radiiVisited.has(node) || depth > 24) return;
                _radiiVisited.add(node);
                node.depth = depth;
                const hasBelts = Array.isArray(node.belts) && node.belts.length > 0;
                const hasChildren = Array.isArray(node.children) && node.children.length > 0;

                if (hasBelts) {
                    node.belts.forEach(bl => {
                        const tIn = bl.innerRad / this.trueScaleMetersPerUnit;
                        const tOut = bl.outerRad / this.trueScaleMetersPerUnit;
                        bl.trueInner = Math.max(0.02, tIn);
                        bl.trueOuter = Math.max(bl.trueInner + Math.max(0.08, bl.trueInner * 0.045), tOut);
                    });
                }

                if (!hasChildren && !hasBelts) return;

                if (hasChildren) {
                    // Sort by lowest BodyID so binary barycenters always sit in their true orbital sequence
                    node.children.sort((a, b) => {
                        const idA = getSubtreeMinBodyId(a);
                        const idB = getSubtreeMinBodyId(b);
                        if (idA !== idB) return idA - idB;
                        return (a.orbit?.aM || 0) - (b.orbit?.aM || 0);
                    });
                    node.children.forEach(ch => assignOrreryRadii(ch, depth + 1));
                }

                const baseClearance = Math.max(
                    node.visRadius * (depth === 0 ? 2.1 : 1.75) + (depth === 0 ? 12 : 4.2),
                    (node.visRingOuter || 0) + (depth === 0 ? 9 : 4.0)
                );

                const childSpan = (ch) => {
                    let s = Math.max(ch.visRadius * 1.45, (ch.visRingOuter || 0) * 1.15);
                    if (ch.children && ch.children.length > 0) {
                        const maxChildOrb = ch.children.reduce((m, gc) => Math.max(m, gc.visOrbitA + gc.visRadius), 0);
                        s = Math.max(s, Math.min(54, maxChildOrb * 1.04));
                    }
                    return s;
                };

                // Build combined radial sequence so Asteroid Belts sit cleanly at their real orbital positions
                const entries = [];
                if (hasChildren) {
                    node.children.forEach((ch, idx) => {
                        entries.push({ kind: 'body', node: ch, sortM: getNodeOrbitSortM(ch), orderIdx: idx });
                    });
                }
                if (hasBelts) {
                    node.belts.forEach((bl, idx) => {
                        entries.push({ kind: 'belt', belt: bl, sortM: bl.midRad || bl.innerRad || 0, orderIdx: 1000 + idx });
                    });
                }
                if (hasBelts && hasChildren) {
                    entries.sort((a, b) => {
                        if (a.sortM > 0 && b.sortM > 0 && a.sortM !== b.sortM) return a.sortM - b.sortM;
                        return a.orderIdx - b.orderIdx;
                    });
                }

                let cursor = baseClearance;
                const minStep = depth === 0 ? 12.5 : (depth === 1 ? 4.8 : 3.4);
                let prevCenter = 0;
                let prevSpan = 0;
                let prevRawM = 0;

                entries.forEach((ent, idx) => {
                    if (ent.kind === 'belt') {
                        const bl = ent.belt;
                        const physRatio = bl.innerRad > 0 ? (bl.outerRad / bl.innerRad) : 1.45;
                        const bandWidth = Math.max(6.2, Math.min(13.5, 5.2 + Math.log10(Math.max(1.08, physRatio)) * 18));
                        const beltGap = idx === 0 ? 2.5 : 7.0;
                        const rIn = idx === 0 ? Math.max(baseClearance, cursor + beltGap) : (cursor + beltGap);
                        bl.visInner = rIn;
                        bl.visOuter = rIn + bandWidth;
                        prevCenter = (bl.visInner + bl.visOuter) * 0.5;
                        prevSpan = bandWidth * 0.5;
                        prevRawM = Math.max(1, bl.midRad || bl.innerRad || 1);
                        cursor = bl.visOuter;
                    } else {
                        const ch = ent.node;
                        const cSpan = childSpan(ch);
                        const rawA = Math.max(1, ch.orbit?.aM || 0);
                        const ratio = (idx > 0 && prevRawM > 0) ? Math.max(1, rawA / prevRawM) : 1;
                        const logStep = Math.min(24, Math.log10(ratio) * (depth === 0 ? 15 : 6.5));

                        if (idx === 0) {
                            ch.visOrbitA = Math.max(cursor + cSpan, baseClearance + cSpan * 0.75 + (node.isBarycenter ? 4.5 : 0));
                        } else {
                            const needed = cursor + cSpan + minStep * 0.85;
                            const logTarget = prevCenter + Math.max(minStep, logStep);
                            ch.visOrbitA = Math.max(needed, logTarget, prevCenter + prevSpan + cSpan + minStep * 0.75);
                        }
                        prevCenter = ch.visOrbitA;
                        prevSpan = cSpan;
                        prevRawM = rawA;
                        cursor = ch.visOrbitA + cSpan;
                    }
                });
            };

            this.rootNodes.forEach((rn, idx) => {
                if (rn.isStar && idx > 0 && rn.orbit && rn.orbit.aM > 0) {
                    rn.visOrbitA = 34 + idx * 24;
                }
                assignOrreryRadii(rn, 0);
            });

            const _cmpVisited = new Set();
            const calcMaxCompact = (node, accum) => {
                if (!node || _cmpVisited.has(node)) return accum;
                _cmpVisited.add(node);
                let beltMax = 0;
                if (Array.isArray(node.belts)) {
                    for (let k = 0; k < node.belts.length; k++) beltMax = Math.max(beltMax, node.belts[k].visOuter || 0);
                }
                const here = accum + (node.visOrbitA || 0) + Math.max(node.visRingOuter || node.visRadius || 0, beltMax);
                let best = here;
                for (let i = 0; i < node.children.length; i++) {
                    best = Math.max(best, calcMaxCompact(node.children[i], accum + (node.visOrbitA || 0)));
                }
                return best;
            };
            const _trueVisited = new Set();
            const calcMaxTrue = (node, accum) => {
                if (!node || _trueVisited.has(node)) return accum;
                _trueVisited.add(node);
                const rU = (node.orbit && node.orbit.aM > 0) ? ((node.orbit.aM * (1 + node.orbit.e)) / this.trueScaleMetersPerUnit) : 0;
                let beltMax = 0;
                if (Array.isArray(node.belts)) {
                    for (let k = 0; k < node.belts.length; k++) beltMax = Math.max(beltMax, node.belts[k].trueOuter || 0);
                }
                const here = accum + rU + Math.max(node.trueRingOuter || node.trueRadius || 0, beltMax);
                let best = here;
                for (let i = 0; i < node.children.length; i++) {
                    best = Math.max(best, calcMaxTrue(node.children[i], accum + rU));
                }
                return best;
            };

            let maxExt = 72;
            let maxTrue = 120;
            this.rootNodes.forEach(rn => {
                maxExt = Math.max(maxExt, calcMaxCompact(rn, 0));
                maxTrue = Math.max(maxTrue, calcMaxTrue(rn, 0));
            });
            this.maxOrreryExtent = maxExt;
            this.maxTrueExtent = maxTrue;
        }

        // =====================================================================
        // SCHEMATIC 2D SYSTEM MAP LAYOUT ENGINE (Classic ED Horizontal Tree)
        // =====================================================================
        computeMapBodyRadius(node, isPrimaryStar = false, role = null) {
            if (node.isStar) {
                const rKm = Number(node.body?.radiusKm || 695000);
                const base = 26 + Math.max(0, Math.min(26, (Math.log10(Math.max(10000, rKm)) - 4) * 10));
                return isPrimaryStar ? Math.max(38, Math.min(54, base)) : Math.max(24, Math.min(44, base * 0.85));
            }
            const rKm = Math.max(150, Number(node.body?.radiusKm || 3000));
            const pc = String(node.body?.planetClass || '').toLowerCase();
            if (pc.includes('gas') || pc.includes('water giant') || pc.includes('helium')) {
                return Math.max(18, Math.min(26, 13 + Math.log10(rKm / 1000) * 6.5));
            }
            const isMoonRole = role ? (role === 'moon' || role === 'submoon') : (node.depth >= 2);
            if (isMoonRole) {
                return Math.max(9.5, Math.min(13.5, 6.5 + Math.log10(rKm / 100) * 3.8));
            }
            return Math.max(12.5, Math.min(18.5, 8.5 + Math.log10(rKm / 100) * 4.8));
        }

        buildSystemMapLayout() {
            const visCfg = getOrreryMapVisualCfg();
            this._mapStationsVisSig = this.getOrbitalOverlayVisSig(visCfg);
            this.nodes.forEach(n => {
                n.mapPlaced = false;
                n.mapIsHorizSubMoon = false;
                n.mapHasHorizSubs = false;
                n.mapRole = n.isStar ? 'star' : 'planet';
                n.mapStationAxis = null;
                n.mapHasVerticalDrop = false;
                n.mapHasTopBracket = false;
            });

            if (!this.rootNodes || this.rootNodes.length === 0) {
                this.mapLayout = null;
                return;
            }

            // Build rows & true recursive stellar hierarchy tree (exact in-game Universal Cartographics dendrogram!)
            const rows = [];
            const hasStarBranch = (nd, seen = null) => {
                if (!nd) return false;
                if (nd.isStar) return true;
                if (!nd.isBarycenter || !Array.isArray(nd.children)) return false;
                const vis = seen || new Set();
                if (vis.has(nd)) return false;
                vis.add(nd);
                return nd.children.some(c => hasStarBranch(c, vis));
            };
            const getMinStarId = (nd, seen = null) => {
                if (!nd) return 999999;
                if (nd.isStar) return Number(nd.bodyId ?? 999999);
                if (!nd.isBarycenter || !Array.isArray(nd.children)) return Number(nd.bodyId ?? 999999);
                const vis = seen || new Set();
                if (vis.has(nd)) return 999999;
                vis.add(nd);
                let best = 999999;
                nd.children.forEach(c => {
                    if (hasStarBranch(c)) best = Math.min(best, getMinStarId(c, vis));
                });
                return best;
            };

            const _rowVisited = new Set();
            const extractStellarTree = (rootNode) => {
                if (!rootNode || _rowVisited.has(rootNode)) return null;
                _rowVisited.add(rootNode);
                if (rootNode.isBarycenter) {
                    const starChildren = rootNode.children
                        .filter(c => hasStarBranch(c))
                        .slice()
                        .sort((a, b) => getMinStarId(a) - getMinStarId(b));
                    const planetChildren = sortChildrenByOrbit(rootNode.children.filter(c => !starChildren.includes(c)));
                    const childTrees = [];
                    let baryRowIdx = null;
                    const splitIdx = Math.ceil(starChildren.length / 2);

                    starChildren.forEach((sc, idx) => {
                        if (planetChildren.length > 0 && baryRowIdx === null && idx === splitIdx) {
                            baryRowIdx = rows.length;
                            rows.push({
                                anchorStar: null,
                                isBaryRow: true,
                                baryLabel: rootNode.name || 'BARY',
                                planetItems: planetChildren
                            });
                        }
                        const sub = extractStellarTree(sc);
                        if (sub) childTrees.push(sub);
                    });

                    if (planetChildren.length > 0 && baryRowIdx === null) {
                        baryRowIdx = rows.length;
                        rows.push({
                            anchorStar: null,
                            isBaryRow: true,
                            baryLabel: rootNode.name || 'BARY',
                            planetItems: planetChildren
                        });
                    }

                    if (childTrees.length === 0) {
                        return baryRowIdx !== null ? { kind: 'leaf', rowIdx: baryRowIdx } : null;
                    }
                    if (childTrees.length === 1 && baryRowIdx === null) return childTrees[0];
                    return { kind: 'branch', children: childTrees, baryRowIdx };
                } else if (rootNode.isStar) {
                    const rowIdx = rows.length;
                    rows.push({
                        anchorStar: rootNode,
                        isBaryRow: false,
                        planetItems: sortChildrenByOrbit(rootNode.children)
                    });
                    return { kind: 'leaf', rowIdx };
                } else {
                    if (rows.length === 0) {
                        const rowIdx = rows.length;
                        rows.push({ anchorStar: null, isBaryRow: false, planetItems: [rootNode] });
                        return { kind: 'leaf', rowIdx };
                    }
                    rows[0].planetItems.push(rootNode);
                    return null;
                }
            };

            const sortedRoots = this.rootNodes.slice().sort((a, b) => {
                const idA = getMinStarId(a);
                const idB = getMinStarId(b);
                if (idA !== idB) return idA - idB;
                const aP = a.isStar ? (a.body?.distanceLS || 0) : 0;
                const bP = b.isStar ? (b.body?.distanceLS || 0) : 0;
                return aP - bP || (a.bodyId || 0) - (b.bodyId || 0);
            });
            const rootTrees = [];
            sortedRoots.forEach(rn => {
                const t = extractStellarTree(rn);
                if (t) rootTrees.push(t);
            });
            let stellarTree = null;
            if (rootTrees.length === 1) stellarTree = rootTrees[0];
            else if (rootTrees.length > 1) stellarTree = { kind: 'branch', children: rootTrees };

            const hLines = [];      // { x1, y1, x2, y2, kind }
            const brackets = [];    // { x1, x2, baseY, topY, legXs?, kind }
            const baryCrosses = []; // { x, y, small? } — Elite Universal Cartographics 'X' barycenter markers
            const mapBelts = [];    // { belt, mapX, mapY, halfW, halfH }
            const placedNodes = [];
            const rowAnchorYs = [];

            let curY = 0;
            let globalMinX = -70;
            let globalMaxX = 120;
            let globalMinY = -68;
            let globalMaxY = 68;

            const measureRingOuter = (node, r) => {
                if (!node || node.isBarycenter || !(node.visRingOuter > 0)) return 0;
                const ratio = node.visRingOuter / Math.max(0.1, node.visRadius);
                const maxCap = node.isStar ? 1.85 : 2.18;
                const minCap = node.isStar ? 1.42 : 1.55;
                return r * Math.min(maxCap, Math.max(minCap, ratio * 0.88));
            };

            const _moonVisited = new Set();
            const collectRealBaryMembers = (baryNode, seen = null) => {
                const vis = seen || new Set();
                if (!baryNode || vis.has(baryNode)) return [];
                vis.add(baryNode);
                const out = [];
                sortChildrenByOrbit(baryNode.children || []).forEach(c => {
                    if (!c) return;
                    if (c.isBarycenter) out.push(...collectRealBaryMembers(c, vis));
                    else out.push(c);
                });
                return out;
            };
            const splitPlanetBaryPartnersAndCircMoons = (baryNode) => {
                const allReal = collectRealBaryMembers(baryNode);
                if (allReal.length < 3) return { partners: allReal, circMoons: [] };
                const isPlanetDesig = (nd) => {
                    const lbl = normalizeProceduralSpacing(nd.orbitalDesig || nd._rawShort || nd.shortName || '');
                    return /(?:^|\s)\d+$/.test(lbl);
                };
                const isMoonDesig = (nd) => {
                    const lbl = normalizeProceduralSpacing(nd.orbitalDesig || nd._rawShort || nd.shortName || '');
                    return /\d+\s+[a-z]{1,2}$/i.test(lbl);
                };
                const pList = allReal.filter(isPlanetDesig);
                const mList = allReal.filter(isMoonDesig);
                if (pList.length >= 2 && mList.length >= 1 && (pList.length + mList.length === allReal.length)) {
                    return { partners: pList, circMoons: mList };
                }
                return { partners: allReal, circMoons: [] };
            };

            // Place stations/ports/carriers on a crisp VERTICAL DROP AXIS directly below a planet or horizontal sub-moon (Elite Universal Cartographics style!)
            const placeVerticalStationAxis = (hostNode) => {
                const items = this.getAxisStationItemsForNode(hostNode, visCfg);
                if (items.length === 0) {
                    hostNode.mapStationAxis = null;
                    return { count: 0, endY: hostNode.mapY + hostNode.mapR, maxY: hostNode.mapY + hostNode.mapR + 26, maxX: hostNode.mapX + Math.max(hostNode.mapR, hostNode.mapRingOuter || 0) + 22 };
                }
                const bottomExt = Math.max(hostNode.mapR, (hostNode.mapRingOuter || 0) * 0.45);
                const startY = hostNode.mapY + bottomExt + 40; // Clean vertical clearance below planet & centered body label
                const stepY = 30;
                const endY = startY + (items.length - 1) * stepY;
                hostNode.mapStationAxis = { dir: 'down', startX: hostNode.mapX, startY, step: stepY, count: items.length };
                hostNode.mapHasVerticalDrop = true;
                hLines.push({ x1: hostNode.mapX, y1: hostNode.mapY, x2: hostNode.mapX, y2: endY, kind: 'station' });
                const hasBadge = items.some(it => !!it.badge);
                return {
                    count: items.length,
                    endY,
                    maxY: endY + 26,
                    maxX: hostNode.mapX + Math.max(hostNode.mapR, hostNode.mapRingOuter || 0, hasBadge ? 34 : 18) + 12
                };
            };

            // Place stations/ports/carriers on a crisp HORIZONTAL AXIS to the RIGHT of a vertical moon
            const placeHorizontalStationAxis = (hostNode) => {
                const items = this.getAxisStationItemsForNode(hostNode, visCfg);
                const hostExt = Math.max(hostNode.mapR, hostNode.mapRingOuter || 0);
                if (items.length === 0) {
                    hostNode.mapStationAxis = null;
                    return { count: 0, endX: hostNode.mapX + hostExt, maxX: hostNode.mapX + hostExt + 24, maxY: hostNode.mapY + hostNode.mapR + 26 };
                }
                const startX = hostNode.mapX + hostExt + 26;
                const stepX = 32;
                const endX = startX + (items.length - 1) * stepX;
                hostNode.mapStationAxis = { dir: 'right', startX, startY: hostNode.mapY, step: stepX, count: items.length };
                hostNode.mapHasHorizSubs = true; // Push moon label cleanly to the LEFT so it never overlaps the horizontal station axis
                hLines.push({ x1: hostNode.mapX, y1: hostNode.mapY, x2: endX, y2: hostNode.mapY, kind: 'station' });
                const hasBadge = items.some(it => !!it.badge);
                return {
                    count: items.length,
                    endX,
                    maxX: endX + 24,
                    maxY: hostNode.mapY + Math.max(hostNode.mapR + 26, hasBadge ? 32 : 24)
                };
            };

            // Depth 3 (sub-moons like 2 b a, 2 b b): branch HORIZONTALLY to the RIGHT from parent moon (exact ED System Map!)
            const placeSubMoonRow = (subItems, parentNode, depth, startRightX = null) => {
                const startX = parentNode.mapX;
                const rowY = parentNode.mapY;
                const parentExt = Math.max(parentNode.mapR, parentNode.mapRingOuter || 0);
                let prevRight = startRightX !== null ? Math.max(startX + parentExt, startRightX) : (startX + parentExt);
                let lastX = startX;
                let maxDownY = rowY + parentNode.mapR + 28;
                let maxRightX = prevRight + 24;

                const sortedSubs = sortChildrenByOrbit(subItems);
                sortedSubs.forEach((sm, idx) => {
                    if (!sm || _moonVisited.has(sm)) return;
                    _moonVisited.add(sm);
                    if (sm.isBarycenter) {
                        const partners = collectRealBaryMembers(sm);
                        if (partners.length === 0) return;
                        let pStart = null, pEnd = null, pMaxR = 11;
                        partners.forEach((sp, si) => {
                            if (_moonVisited.has(sp)) return;
                            _moonVisited.add(sp);
                            sp.mapRole = 'submoon';
                            sp.mapR = this.computeMapBodyRadius(sp, false, 'submoon');
                            sp.mapRingOuter = measureRingOuter(sp, sp.mapR);
                            const ext = Math.max(sp.mapR, sp.mapRingOuter);
                            pMaxR = Math.max(pMaxR, ext);
                            const gap = si === 0 ? (idx === 0 ? 34 : 36) : 28;
                            const px = prevRight + gap + ext;
                            sp.mapX = px;
                            sp.mapY = rowY;
                            sp.mapIsHorizSubMoon = true;
                            sp.mapHasTopBracket = partners.length >= 2;
                            sp.mapPlaced = true;
                            placedNodes.push(sp);
                            if (pStart === null) pStart = px;
                            pEnd = px;
                            lastX = px;
                            prevRight = px + ext;
                            maxRightX = Math.max(maxRightX, px + ext + 26);
                            maxDownY = Math.max(maxDownY, rowY + sp.mapR + 28);

                            const stRes = placeVerticalStationAxis(sp);
                            maxDownY = Math.max(maxDownY, stRes.maxY);
                            maxRightX = Math.max(maxRightX, stRes.maxX);
                            if (sp.children && sp.children.length > 0 && depth < 6) {
                                const subCol = placeMoonColumn(sp.children, px, rowY, sp.mapR, depth + 1, stRes.count > 0 ? (stRes.endY + 12) : null);
                                maxDownY = Math.max(maxDownY, subCol.maxY);
                                maxRightX = Math.max(maxRightX, subCol.maxX);
                                prevRight = Math.max(prevRight, subCol.maxX - 14);
                            }
                        });
                        if (partners.length >= 2 && pStart !== null && pEnd !== null) {
                            brackets.push({ x1: pStart, x2: pEnd, baseY: rowY, topY: rowY - pMaxR - 18, kind: 'pair-top' });
                        }
                        return;
                    }

                    sm.mapRole = 'submoon';
                    sm.mapR = this.computeMapBodyRadius(sm, false, 'submoon');
                    sm.mapRingOuter = measureRingOuter(sm, sm.mapR);
                    const ext = Math.max(sm.mapR, sm.mapRingOuter);
                    const gap = idx === 0 ? 34 : 36;
                    const px = prevRight + gap + ext;
                    sm.mapX = px;
                    sm.mapY = rowY;
                    sm.mapIsHorizSubMoon = true;
                    sm.mapPlaced = true;
                    placedNodes.push(sm);
                    lastX = px;
                    prevRight = px + ext;
                    maxRightX = Math.max(maxRightX, px + ext + 26);
                    maxDownY = Math.max(maxDownY, rowY + sm.mapR + 28);

                    const stRes = placeVerticalStationAxis(sm);
                    maxDownY = Math.max(maxDownY, stRes.maxY);
                    maxRightX = Math.max(maxRightX, stRes.maxX);
                    if (sm.children && sm.children.length > 0 && depth < 6) {
                        const subCol = placeMoonColumn(sm.children, px, rowY, sm.mapR, depth + 1, stRes.count > 0 ? (stRes.endY + 12) : null);
                        maxDownY = Math.max(maxDownY, subCol.maxY);
                        maxRightX = Math.max(maxRightX, subCol.maxX);
                        prevRight = Math.max(prevRight, subCol.maxX - 14);
                    }
                });

                const subLineStartX = startRightX !== null ? Math.max(startX, startRightX - 12) : startX;
                if (lastX > subLineStartX) {
                    hLines.push({ x1: subLineStartX, y1: rowY, x2: lastX, y2: rowY, kind: 'moon' });
                }
                return { maxY: maxDownY, maxX: maxRightX };
            };

            // Depth 2 (moons of a planet, e.g. 2 a, 2 b): vertical column directly below parent planet (after any planet stations!)
            const placeMoonColumn = (moonItems, colX, parentY, parentR, depth, startCursorY = null) => {
                if (depth > 10) return { maxY: parentY + parentR + 20, maxX: colX + parentR + 20 };
                let cursorY = startCursorY !== null ? Math.max(parentY + parentR, startCursorY) : (parentY + parentR);
                let lastLineY = parentY;
                let maxDownY = cursorY + 26;
                let maxSubX = colX + parentR + 26;

                const sortedMoons = sortChildrenByOrbit(moonItems);
                sortedMoons.forEach((m, idx) => {
                    if (!m || _moonVisited.has(m)) return;
                    _moonVisited.add(m);
                    if (m.isBarycenter) {
                        const subPartners = collectRealBaryMembers(m);
                        if (subPartners.length === 0) return;
                        let pairTopY = null, pairBotY = null, pairMaxR = 11;
                        subPartners.forEach((sp, si) => {
                            if (_moonVisited.has(sp)) return;
                            _moonVisited.add(sp);
                            sp.mapRole = 'moon';
                            sp.mapR = this.computeMapBodyRadius(sp, false, 'moon');
                            sp.mapRingOuter = measureRingOuter(sp, sp.mapR);
                            const gap = si === 0 ? (idx === 0 ? 34 : 32) : 26;
                            const my = cursorY + gap + sp.mapR;
                            sp.mapX = colX;
                            sp.mapY = my;
                            sp.mapIsHorizSubMoon = false;
                            sp.mapHasHorizSubs = !!(sp.children && sp.children.length > 0);
                            sp.mapPlaced = true;
                            placedNodes.push(sp);
                            pairMaxR = Math.max(pairMaxR, Math.max(sp.mapR, sp.mapRingOuter));
                            if (pairTopY === null) pairTopY = my;
                            pairBotY = my;
                            lastLineY = my;
                            cursorY = my + sp.mapR;
                            maxDownY = Math.max(maxDownY, my + sp.mapR + 28);
                            maxSubX = Math.max(maxSubX, colX + Math.max(sp.mapR, sp.mapRingOuter) + 34);

                            const stRes = placeHorizontalStationAxis(sp);
                            maxDownY = Math.max(maxDownY, stRes.maxY);
                            maxSubX = Math.max(maxSubX, stRes.maxX);
                            if (sp.children && sp.children.length > 0) {
                                const subRes = placeSubMoonRow(sp.children, sp, depth + 1, stRes.count > 0 ? (stRes.endX + 12) : null);
                                maxDownY = Math.max(maxDownY, subRes.maxY);
                                maxSubX = Math.max(maxSubX, subRes.maxX);
                                cursorY = Math.max(cursorY, subRes.maxY - 12);
                            }
                        });
                        // Clean vertical binary bracket on the left of paired moons
                        if (subPartners.length >= 2 && pairTopY !== null && pairBotY !== null) {
                            const bx = colX - pairMaxR - 14;
                            hLines.push({ x1: colX, y1: pairTopY, x2: bx, y2: pairTopY, kind: 'moon' });
                            hLines.push({ x1: bx, y1: pairTopY, x2: bx, y2: pairBotY, kind: 'moon' });
                            hLines.push({ x1: bx, y1: pairBotY, x2: colX, y2: pairBotY, kind: 'moon' });
                        }
                        return;
                    }

                    m.mapRole = 'moon';
                    m.mapR = this.computeMapBodyRadius(m, false, 'moon');
                    m.mapRingOuter = measureRingOuter(m, m.mapR);
                    const gapY = idx === 0 ? 36 : 34;
                    const my = cursorY + gapY + m.mapR;

                    m.mapX = colX;
                    m.mapY = my;
                    m.mapIsHorizSubMoon = false;
                    m.mapHasHorizSubs = !!(m.children && m.children.length > 0);
                    m.mapPlaced = true;
                    placedNodes.push(m);

                    lastLineY = my;
                    cursorY = my + m.mapR;
                    maxDownY = Math.max(maxDownY, my + m.mapR + 28);
                    maxSubX = Math.max(maxSubX, colX + Math.max(m.mapR, m.mapRingOuter) + 34);

                    const stRes = placeHorizontalStationAxis(m);
                    maxDownY = Math.max(maxDownY, stRes.maxY);
                    maxSubX = Math.max(maxSubX, stRes.maxX);
                    if (m.children && m.children.length > 0) {
                        const subRes = placeSubMoonRow(m.children, m, depth + 1, stRes.count > 0 ? (stRes.endX + 12) : null);
                        maxDownY = Math.max(maxDownY, subRes.maxY);
                        maxSubX = Math.max(maxSubX, subRes.maxX);
                        cursorY = Math.max(cursorY, subRes.maxY - 12);
                    }
                });

                const moonLineStartY = startCursorY !== null ? Math.max(parentY, startCursorY - 12) : parentY;
                if (lastLineY > moonLineStartY) {
                    hLines.push({ x1: colX, y1: moonLineStartY, x2: colX, y2: lastLineY, kind: 'moon' });
                }

                return { maxY: maxDownY, maxX: maxSubX };
            };

            let maxStarRight = 44;
            let firstStarSeen = false;
            rows.forEach((rw) => {
                if (rw.anchorStar) {
                    const r = this.computeMapBodyRadius(rw.anchorStar, !firstStarSeen, 'star');
                    firstStarSeen = true;
                    const ext = Math.max(r, measureRingOuter(rw.anchorStar, r));
                    if (ext > maxStarRight) maxStarRight = ext;
                }
            });

            let placedPrimaryStar = false;
            rows.forEach((row, rIdx) => {
                const star = row.anchorStar;
                const isPrimaryStarRow = !!star && !placedPrimaryStar;
                if (isPrimaryStarRow) placedPrimaryStar = true;
                const starR = star ? this.computeMapBodyRadius(star, isPrimaryStarRow, 'star') : 0;
                const hasPairBracket = Array.isArray(row.planetItems) && row.planetItems.some(it => it && it.isBarycenter);
                if (rIdx === 0) {
                    curY = 0;
                } else if (star) {
                    curY += Math.max(starR + 36, hasPairBracket ? 78 : 68);
                } else {
                    curY += hasPairBracket ? 58 : 42;
                }

                const rowY = curY;
                row.rowY = rowY;
                row.pairGaps = [];
                rowAnchorYs.push(rowY);

                let cursorX = 0;
                let rowMaxBottom = rowY + Math.max(starR + 24, 46);
                let rowTopY = rowY - Math.max(starR + 24, hasPairBracket ? 64 : 40);
                let lastSpineX = 0;

                let starInlineEndX = 0;
                if (star) {
                    star.mapRole = 'star';
                    star.mapX = 0;
                    star.mapY = rowY;
                    star.mapR = starR;
                    star.mapRingOuter = measureRingOuter(star, starR);
                    star.mapPlaced = true;
                    placedNodes.push(star);
                    const starExt = Math.max(starR, star.mapRingOuter || 0);
                    globalMinX = Math.min(globalMinX, -starExt - 36);
                    const starItems = this.getAxisStationItemsForNode(star, visCfg);
                    if (starItems.length > 0) {
                        const inlineStep = 34;
                        // Start cleanly outside the star's glowing corona (corona extends ~1.88 * starR)
                        const startX = starExt + Math.max(36, Math.round(starR * 0.72));
                        star.mapStationAxis = { dir: 'right', startX, startY: rowY, step: inlineStep, count: starItems.length };
                        starInlineEndX = startX + (starItems.length - 1) * inlineStep;
                        cursorX = starInlineEndX + 54;
                        lastSpineX = starInlineEndX;
                    } else {
                        star.mapStationAxis = null;
                        cursorX = starExt + 62;
                        lastSpineX = 0;
                    }
                } else {
                    cursorX = maxStarRight + 62;
                    lastSpineX = -24;
                }

                const rawPItems = sortChildrenByOrbit(row.planetItems || []);
                const getMapItemOrbitM = (it) => {
                    if (it.orbit && it.orbit.aM > 0) return it.orbit.aM;
                    if (it.isBarycenter && it.children && it.children.length > 0) {
                        let minA = Infinity;
                        it.children.forEach(c => {
                            const ca = c.orbit?.aM || 0;
                            if (ca > 0 && ca < minA) minA = ca;
                        });
                        if (minA < Infinity) return minA;
                    }
                    return 0;
                };

                const rowEntries = rawPItems.map((it, i) => ({
                    kind: 'item',
                    item: it,
                    sortM: getMapItemOrbitM(it),
                    orderIdx: i
                }));

                if (this.showBelts && star && Array.isArray(star.belts) && star.belts.length > 0) {
                    star.belts.forEach((bl, bi) => {
                        rowEntries.push({
                            kind: 'belt',
                            belt: bl,
                            sortM: bl.midRad || bl.innerRad || 0,
                            orderIdx: 1000 + bi
                        });
                    });
                    rowEntries.sort((a, b) => {
                        if (a.sortM > 0 && b.sortM > 0 && a.sortM !== b.sortM) return a.sortM - b.sortM;
                        return a.orderIdx - b.orderIdx;
                    });
                }

                let prevRightEdge = cursorX - 30;
                let rowRightX = star ? Math.max(starR, star.mapRingOuter || 0) + 40 : 60;

                rowEntries.forEach((entry, idx) => {
                    if (entry.kind === 'belt') {
                        const bl = entry.belt;
                        const halfW = 13;
                        const halfH = Math.max(starR * 0.84, 36);
                        const gap = idx === 0 ? 30 : 34;
                        const bx = prevRightEdge + gap + halfW;
                        mapBelts.push({
                            belt: bl,
                            mapX: bx,
                            mapY: rowY,
                            halfW,
                            halfH
                        });
                        rowTopY = Math.min(rowTopY, rowY - halfH - 14);
                        rowMaxBottom = Math.max(rowMaxBottom, rowY + halfH + 22);
                        rowRightX = Math.max(rowRightX, bx + halfW + 22);
                        prevRightEdge = bx + halfW;
                        lastSpineX = bx;
                        return;
                    }
                    const item = entry.item;
                    if (item.isBarycenter) {
                        // Binary/trinary planetary pair with square bracket above (+ optional circumbinary moons below midpoint!)
                        const { partners: members, circMoons } = splitPlanetBaryPartnersAndCircMoons(item);
                        if (members.length === 0) return;

                        let pairStartX = null;
                        let pairEndX = null;
                        let pairMaxR = 16;

                        members.forEach((m, mi) => {
                            m.mapRole = 'planet';
                            m.mapR = this.computeMapBodyRadius(m, false, 'planet');
                            m.mapRingOuter = measureRingOuter(m, m.mapR);
                            const ext = Math.max(m.mapR, m.mapRingOuter);
                            pairMaxR = Math.max(pairMaxR, ext);
                            const minGap = mi === 0 ? (idx === 0 ? 40 : 48) : (circMoons.length > 0 ? 48 : 34);
                            const px = prevRightEdge + minGap + ext;
                            m.mapX = px;
                            m.mapY = rowY;
                            m.mapHasTopBracket = members.length >= 2;
                            m.mapPlaced = true;
                            placedNodes.push(m);
                            if (pairStartX === null) pairStartX = px;
                            pairEndX = px;
                            rowRightX = Math.max(rowRightX, px + ext + 22);
                            prevRightEdge = px + ext;

                            const stRes = placeVerticalStationAxis(m);
                            rowMaxBottom = Math.max(rowMaxBottom, stRes.maxY);
                            rowRightX = Math.max(rowRightX, stRes.maxX);

                            if (m.children && m.children.length > 0) {
                                m.mapHasVerticalDrop = true;
                                const mRes = placeMoonColumn(m.children, px, rowY, m.mapR, 2, stRes.count > 0 ? (stRes.endY + 12) : null);
                                rowMaxBottom = Math.max(rowMaxBottom, mRes.maxY);
                                prevRightEdge = Math.max(prevRightEdge, mRes.maxX - 18);
                                rowRightX = Math.max(rowRightX, mRes.maxX);
                            }
                        });

                        if (members.length >= 2 && pairStartX !== null && pairEndX !== null) {
                            const brY = rowY - pairMaxR - 26;
                            brackets.push({
                                x1: pairStartX,
                                x2: pairEndX,
                                legXs: members.map(m => m.mapX),
                                baseY: rowY,
                                topY: brY,
                                kind: 'pair-top'
                            });
                            row.pairGaps.push({ x1: pairStartX, x2: pairEndX });
                            rowTopY = Math.min(rowTopY, brY - 14);
                        }

                        if (circMoons.length > 0 && pairStartX !== null && pairEndX !== null) {
                            const midX = (pairStartX + pairEndX) * 0.5;
                            baryCrosses.push({ x: midX, y: rowY, small: true });
                            const cmRes = placeMoonColumn(circMoons, midX, rowY, Math.max(12, pairMaxR * 0.45), 2, null);
                            rowMaxBottom = Math.max(rowMaxBottom, cmRes.maxY);
                            prevRightEdge = Math.max(prevRightEdge, cmRes.maxX - 18);
                            rowRightX = Math.max(rowRightX, cmRes.maxX);
                        }
                        lastSpineX = pairEndX !== null ? pairEndX : lastSpineX;
                    } else {
                        item.mapRole = 'planet';
                        item.mapR = this.computeMapBodyRadius(item, false, 'planet');
                        item.mapRingOuter = measureRingOuter(item, item.mapR);
                        const ext = Math.max(item.mapR, item.mapRingOuter);
                        const gap = idx === 0 ? 40 : 44;
                        const px = prevRightEdge + gap + ext;
                        item.mapX = px;
                        item.mapY = rowY;
                        item.mapPlaced = true;
                        placedNodes.push(item);
                        rowRightX = Math.max(rowRightX, px + ext + 24);
                        prevRightEdge = px + ext;
                        lastSpineX = px;

                        const stRes = placeVerticalStationAxis(item);
                        rowMaxBottom = Math.max(rowMaxBottom, stRes.maxY);
                        rowRightX = Math.max(rowRightX, stRes.maxX);

                        if (item.children && item.children.length > 0) {
                            item.mapHasVerticalDrop = true;
                            const mRes = placeMoonColumn(item.children, px, rowY, item.mapR, 2, stRes.count > 0 ? (stRes.endY + 12) : null);
                            rowMaxBottom = Math.max(rowMaxBottom, mRes.maxY);
                            prevRightEdge = Math.max(prevRightEdge, mRes.maxX - 18);
                            rowRightX = Math.max(rowRightX, mRes.maxX);
                        }
                    }
                });

                const emitSegmentedRowAxis = (startX, endX, yVal, gaps) => {
                    if (endX <= startX) return;
                    const sortedGaps = (Array.isArray(gaps) ? gaps : [])
                        .filter(g => g && g.x2 > g.x1)
                        .slice()
                        .sort((a, b) => a.x1 - b.x1);
                    let segStart = startX;
                    sortedGaps.forEach(g => {
                        if (g.x1 > segStart) {
                            hLines.push({ x1: segStart, y1: yVal, x2: Math.min(endX, g.x1), y2: yVal, kind: 'axis' });
                        }
                        if (g.x2 > segStart) segStart = g.x2;
                    });
                    if (endX > segStart) {
                        hLines.push({ x1: segStart, y1: yVal, x2: endX, y2: yVal, kind: 'axis' });
                    }
                };

                row.axisEndX = Math.max(lastSpineX, starInlineEndX);
                row.hasAxisContent = (rowEntries.length > 0 || starInlineEndX > 0);
                if (row.hasAxisContent) {
                    if (star) {
                        const spineStartX = Math.max(starR, star.mapRingOuter || 0);
                        emitSegmentedRowAxis(spineStartX, row.axisEndX, rowY, row.pairGaps);
                        if (starInlineEndX > 0) {
                            rowRightX = Math.max(rowRightX, starInlineEndX + 26);
                        }
                    } else {
                        // Exact Elite Dangerous Universal Cartographics circumbinary row:
                        // 'X' barycenter marker at x=0 (star column centerline) -> horizontal axis right into planets, NEVER connected to left star bracket!
                        baryCrosses.push({ x: 0, y: rowY, small: false });
                        emitSegmentedRowAxis(0, row.axisEndX, rowY, row.pairGaps);
                    }
                }

                globalMinY = Math.min(globalMinY, rowTopY);
                globalMaxY = Math.max(globalMaxY, rowMaxBottom);
                globalMaxX = Math.max(globalMaxX, rowRightX + 30);
                curY = rowMaxBottom + 12;
            });

            // Multi-star recursive dendrogram brackets on the left (exact Universal Cartographics stepped hierarchy!)
            // Left brackets join ONLY the stars; circumbinary rows stand independently with their 'X' marker at x=0!
            const primaryStartLines = [];
            const starSpineLines = [];
            const starTreeSegments = [];
            if (rows.length > 1 && stellarTree && stellarTree.kind === 'branch') {
                // Base X sits cleanly outside the largest star disc + corona glow
                let minStarEdge = -44;
                rows.forEach(rw => {
                    if (rw.anchorStar) {
                        const edge = -Math.max(rw.anchorStar.mapR || 0, rw.anchorStar.mapRingOuter || 0);
                        if (edge < minStarEdge) minStarEdge = edge;
                    }
                });
                const baseBracketX = minStarEdge - 34;
                const STEP_X = 24;
                let leftMostX = baseBracketX;

                const layoutTree = (node) => {
                    if (node.kind === 'leaf') {
                        const rw = rows[node.rowIdx];
                        const y = rowAnchorYs[node.rowIdx];
                        const edgeX = (rw && rw.anchorStar)
                            ? -Math.max(rw.anchorStar.mapR || 0, rw.anchorStar.mapRingOuter || 0)
                            : 0;
                        return { y, x: edgeX, depth: 0 };
                    }
                    const subs = node.children.map(layoutTree).filter(Boolean);
                    const hasBaryRow = node.baryRowIdx !== undefined && node.baryRowIdx !== null && rows[node.baryRowIdx];
                    if (subs.length === 0) {
                        if (hasBaryRow) {
                            const by = rowAnchorYs[node.baryRowIdx];
                            return { y: by, x: 0, depth: 0 };
                        }
                        return null;
                    }
                    if (subs.length === 1 && !hasBaryRow) return subs[0];

                    const myDepth = subs.reduce((m, s) => Math.max(m, s.depth), 0) + 1;
                    const colX = baseBracketX - (myDepth - 1) * STEP_X;
                    if (colX < leftMostX) leftMostX = colX;

                    let minY = Infinity, maxY = -Infinity;
                    subs.forEach(s => {
                        if (s.y < minY) minY = s.y;
                        if (s.y > maxY) maxY = s.y;
                        // Horizontal connector from this bracket column to child star edge or inner bracket junction
                        starTreeSegments.push({ x1: colX, y1: s.y, x2: s.x, y2: s.y });
                    });

                    // Outer parent bracket branches LEFT at the circumbinary row's Y (aligned with 'X', zero line going right!)
                    const anchorY = hasBaryRow ? rowAnchorYs[node.baryRowIdx] : ((minY + maxY) * 0.5);

                    // Vertical bracket linking top star child to bottom star child
                    starTreeSegments.push({ x1: colX, y1: minY, x2: colX, y2: maxY });

                    return { y: anchorY, x: colX, depth: myDepth };
                };

                layoutTree(stellarTree);
                globalMinX = Math.min(globalMinX, leftMostX - 24);
            }

            const width = Math.max(160, globalMaxX - globalMinX);
            const height = Math.max(120, globalMaxY - globalMinY);

            this.mapLayout = {
                nodes: placedNodes,
                mapBelts,
                hLines,
                brackets,
                baryCrosses,
                primaryStartLines,
                starSpineLines,
                starTreeSegments,
                minX: globalMinX,
                maxX: globalMaxX,
                minY: globalMinY,
                maxY: globalMaxY,
                midX: (globalMinX + globalMaxX) * 0.5,
                midY: (globalMinY + globalMaxY) * 0.5,
                width,
                height
            };
        }

        // =====================================================================
        // WORLD POSITION PROPAGATION AT TIME tSec (3D)
        // =====================================================================
        updateWorldPositions(tSec) {
            const isTrue = this.scaleMode === 'true';

            const _walkVisited = new Set();
            const walk = (node, parentPos) => {
                if (!node || _walkVisited.has(node)) return;
                _walkVisited.add(node);
                if (!node.parentNode) {
                    if (node.visOrbitA > 0 && node.orbit) {
                        const u = evalUnitOrbitAtSec(node.orbit, tSec);
                        const r = isTrue ? (node.orbit.aM / this.trueScaleMetersPerUnit) : node.visOrbitA;
                        node.worldPos[0] = u[0] * r;
                        node.worldPos[1] = u[1] * r;
                        node.worldPos[2] = u[2] * r;
                    } else {
                        node.worldPos[0] = 0;
                        node.worldPos[1] = 0;
                        node.worldPos[2] = 0;
                    }
                } else {
                    const u = evalUnitOrbitAtSec(node.orbit, tSec);
                    const r = isTrue
                        ? ((node.orbit?.aM || 0) / this.trueScaleMetersPerUnit)
                        : node.visOrbitA;
                    node.worldPos[0] = parentPos[0] + u[0] * r;
                    node.worldPos[1] = parentPos[1] + u[1] * r;
                    node.worldPos[2] = parentPos[2] + u[2] * r;
                }

                for (let i = 0; i < node.children.length; i++) {
                    walk(node.children[i], node.worldPos);
                }
            };

            for (let i = 0; i < this.rootNodes.length; i++) {
                walk(this.rootNodes[i], [0, 0, 0]);
            }
        }

        // =====================================================================
        // 3D CAMERA PROJECTION
        // =====================================================================
        buildCamera() {
            const fNode = this.focusKey ? this.nodeByKey.get(this.focusKey) : null;
            const tx = (fNode ? fNode.worldPos[0] : 0) + this.panOffset[0];
            const ty = (fNode ? fNode.worldPos[1] : 0);
            const tz = (fNode ? fNode.worldPos[2] : 0) + this.panOffset[2];
            this.target = [tx, ty, tz];

            const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
            const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);

            const eyeX = tx + this.distance * cp * sy;
            const eyeY = ty + this.distance * sp;
            const eyeZ = tz + this.distance * cp * cy;

            const fx = tx - eyeX, fy = ty - eyeY, fz = tz - eyeZ;
            const fLen = Math.hypot(fx, fy, fz) || 1;
            const fnx = fx / fLen, fny = fy / fLen, fnz = fz / fLen;

            let rx = -fnz, ry = 0, rz = fnx;
            const rLen = Math.hypot(rx, ry, rz) || 1;
            rx /= rLen; rz /= rLen;

            const ux = ry * fnz - rz * fny;
            const uy = rz * fnx - rx * fnz;
            const uz = rx * fny - ry * fnx;

            const fovScale = Math.max(Math.min(this.width, this.height) * 1.12, this.width * 0.44);
            const cx = (this.width - 30) * 0.5;
            const cy2 = (this.height - 26) * 0.48;

            return {
                eyeX, eyeY, eyeZ,
                fnx, fny, fnz,
                rx, ry, rz,
                ux, uy, uz,
                fovScale,
                cx, cy: cy2
            };
        }

        project(cam, wx, wy, wz) {
            const dx = wx - cam.eyeX;
            const dy = wy - cam.eyeY;
            const dz = wz - cam.eyeZ;

            const z = dx * cam.fnx + dy * cam.fny + dz * cam.fnz;
            if (z <= 0.08) return null;

            const x = dx * cam.rx + dy * cam.ry + dz * cam.rz;
            const y = dx * cam.ux + dy * cam.uy + dz * cam.uz;

            const invZ = cam.fovScale / z;
            return {
                sx: cam.cx + x * invZ,
                sy: cam.cy - y * invZ,
                z,
                scale: invZ
            };
        }

        // =====================================================================
        // RENDER LOOP (SMOOTH EXPONENTIAL DAMPING FOR BOTH 3D & 2D MAP)
        // =====================================================================
        startLoop() {
            const tick = (nowPerf) => {
                this.rafId = requestAnimationFrame(tick);
                if (!this.isExpanded && (!this.mountEl || !document.body.contains(this.mountEl))) {
                    this.destroy();
                    return;
                }
                if (this.width < 10 || this.height < 10) return;
                const panel = this.mountEl.closest('.layout-panel');
                if (!this.isExpanded && panel && (panel.classList.contains('widget-hidden') || panel.offsetParent === null)) return;

                const dtMs = Math.min(80, Math.max(0, nowPerf - this.lastFrameMs));
                this.lastFrameMs = nowPerf;
                const dtSec = dtMs * 0.001;
                const k = 1 - Math.exp(-dtMs * 0.015);

                // Smooth 60fps keyboard camera integration (WASD pan, Z/X zoom, Q/E yaw, R/F pitch, Shift = 2x)
                if (this.keysDown && this.keysDown.size > 0) {
                    const kd = this.keysDown;
                    const boost = kd.has('shift') ? 2.1 : 1.0;
                    let moved = false;
                    if (this.viewMode === 'map') {
                        const panSpeed = (520 * boost * dtSec) / Math.max(0.22, this.mapGoalZoom);
                        if (kd.has('a')) { this.mapGoalPanX -= panSpeed; moved = true; }
                        if (kd.has('d')) { this.mapGoalPanX += panSpeed; moved = true; }
                        if (kd.has('w')) { this.mapGoalPanY -= panSpeed; moved = true; }
                        if (kd.has('s')) { this.mapGoalPanY += panSpeed; moved = true; }
                        if (kd.has('z')) { this.mapGoalZoom = Math.min(7.5, this.mapGoalZoom * Math.exp(1.35 * boost * dtSec)); moved = true; }
                        if (kd.has('x')) { this.mapGoalZoom = Math.max(0.16, this.mapGoalZoom * Math.exp(-1.35 * boost * dtSec)); moved = true; }
                    } else {
                        const { min, max } = this.getZoomLimits();
                        const panSpeed = this.distance * 0.85 * boost * dtSec;
                        const rightX = Math.cos(this.goalYaw);
                        const rightZ = -Math.sin(this.goalYaw);
                        const flatFwdX = -Math.sin(this.goalYaw);
                        const flatFwdZ = -Math.cos(this.goalYaw);
                        if (kd.has('a')) { this.goalPan[0] -= rightX * panSpeed; this.goalPan[2] -= rightZ * panSpeed; moved = true; }
                        if (kd.has('d')) { this.goalPan[0] += rightX * panSpeed; this.goalPan[2] += rightZ * panSpeed; moved = true; }
                        if (kd.has('w')) { this.goalPan[0] += flatFwdX * panSpeed; this.goalPan[2] += flatFwdZ * panSpeed; moved = true; }
                        if (kd.has('s')) { this.goalPan[0] -= flatFwdX * panSpeed; this.goalPan[2] -= flatFwdZ * panSpeed; moved = true; }
                        if (kd.has('q')) { this.goalYaw -= 1.35 * boost * dtSec; moved = true; }
                        if (kd.has('e')) { this.goalYaw += 1.35 * boost * dtSec; moved = true; }
                        if (kd.has('r')) { this.goalPitch = Math.min(1.48, this.goalPitch + 1.05 * boost * dtSec); moved = true; }
                        if (kd.has('f')) { this.goalPitch = Math.max(-1.42, this.goalPitch - 1.05 * boost * dtSec); moved = true; }
                        if (kd.has('z')) { this.goalDistance = Math.max(min, this.goalDistance * Math.exp(-1.45 * boost * dtSec)); moved = true; }
                        if (kd.has('x')) { this.goalDistance = Math.min(max, this.goalDistance * Math.exp(1.45 * boost * dtSec)); moved = true; }
                    }
                    if (moved) this.syncSlidersFromCamera();
                }

                if (this.viewMode === 'map') {
                    if (this.showSpin) this.spinClockSec += dtSec;
                    this.mapPanX += (this.mapGoalPanX - this.mapPanX) * k;
                    this.mapPanY += (this.mapGoalPanY - this.mapPanY) * k;
                    this.mapZoom += (this.mapGoalZoom - this.mapZoom) * k;
                    this.renderSystemMapFrame();
                    return;
                }

                if (this.showSpin && this.timeScale > 0) {
                    const spinWarp = this.timeScale <= 1 ? 1 : (1 + Math.log10(this.timeScale) * 0.9);
                    this.spinClockSec += (dtMs * 0.001) * spinWarp;
                }

                if (this.timeScale === 1) {
                    this.simTimeMs = Date.now();
                } else if (this.timeScale > 0) {
                    this.simTimeMs += dtMs * this.timeScale;
                }

                this.yaw += (this.goalYaw - this.yaw) * k;
                this.pitch += (this.goalPitch - this.pitch) * k;
                this.distance += (this.goalDistance - this.distance) * k;
                this.panOffset[0] += (this.goalPan[0] - this.panOffset[0]) * k;
                this.panOffset[1] = 0;
                this.panOffset[2] += (this.goalPan[2] - this.panOffset[2]) * k;

                this.renderFrame();
            };
            this.lastFrameMs = performance.now();
            this.rafId = requestAnimationFrame(tick);
        }

        // =====================================================================
        // LIVE SHIP / SRV / ON-FOOT LOCATION PIN + CORNER AXIS GIZMO & 3D SCALE BAR
        // =====================================================================
        resolvePlayerAnchor() {
            const loc = this.playerLocation;
            if (!loc || !Array.isArray(this.nodes) || this.nodes.length === 0) return null;
            const realNodes = this.nodes.filter(n => n && !n.isBarycenter);
            if (realNodes.length === 0) return null;

            // Read live Status Flags & Journal docking state so docked / On-Foot in Concourse never lands on the Primary Star!
            const tp = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload) ? latestTelemetryPayload : null;
            const stObj = tp?.status || {};
            const jObj = tp?.journal || {};
            const fl1 = Number(stObj.Flags || 0);
            const fl2 = Number(stObj.Flags2 || 0);
            const isDocked = (fl1 & 1) !== 0;
            const isOnFootInStation = (fl2 & (8 | 8192 | 16384)) !== 0; // OnFootInStation | OnFootInHangar | OnFootSocialSpace
            const isStationContext = isDocked || isOnFootInStation;

            // Gather candidate station names in priority order
            const stationCandidates = [];
            const pushCand = (nm) => {
                const c = String(nm || '').trim();
                if (c && !stationCandidates.some(x => x.toLowerCase() === c.toLowerCase())) {
                    stationCandidates.push(c);
                }
            };
            if (loc.stationName) pushCand(loc.stationName);
            if (stObj.StationName) pushCand(stObj.StationName);
            if (jObj.currentStation) pushCand(jObj.currentStation);
            if (jObj.stationName) pushCand(jObj.stationName);

            // Check recent journal Docked/Undocked timeline
            if (Array.isArray(jObj.recentComms)) {
                for (let i = 0; i < jObj.recentComms.length; i++) {
                    const ev = jObj.recentComms[i];
                    if (!ev) continue;
                    if (ev.event === 'Undocked') break;
                    if (ev.event === 'Docked' && ev.StationName) {
                        pushCand(ev.StationName);
                        break;
                    }
                }
            }
            if (isStationContext && jObj.lastDockingGranted?.stationName) {
                pushCand(jObj.lastDockingGranted.stationName);
            }
            if (isStationContext && jObj.lastVicinity?.name) {
                pushCand(jObj.lastVicinity.name);
            }
            // In Odyssey, Status/Journal BodyName is often the StationName itself while docked or on foot in Concourse!
            if (loc.bodyName) pushCand(loc.bodyName);
            if (stObj.BodyName) pushCand(stObj.BodyName);

            // 1. Match candidate station name against verified planetary surface sites AND system-wide orbital facilities
            if (stationCandidates.length > 0) {
                const candLows = stationCandidates.map(s => s.toLowerCase());
                const checkArr = (arr, kindTag) => {
                    if (!Array.isArray(arr)) return null;
                    for (let i = 0; i < arr.length; i++) {
                        const item = arr[i];
                        const nm = String(item?.name || '').trim().toLowerCase();
                        if (!nm) continue;
                        if (candLows.includes(nm)) return { item, kindTag };
                    }
                    return null;
                };

                // 1a. Verified planetary Surface Ports & Engineer Bases -> anchor YOU pin directly on their host planet!
                if (this.stationMapByNodeKey && this.stationMapByNodeKey.size > 0) {
                    for (const [nodeKey, bk] of this.stationMapByNodeKey.entries()) {
                        const hostNode = this.nodeByKey.get(nodeKey);
                        if (!hostNode) continue;
                        const hitSurf = checkArr(bk.engineers, 'engineer') || checkArr(bk.surface, 'surface');
                        if (hitSurf) {
                            return { kind: 'body', station: hitSurf.item, stationKind: hitSurf.kindTag, hostNode, isDocked, isOnFootInStation };
                        }
                    }
                }

                // 1b. System-wide Orbital Facilities (Starports, Strongholds, Megaships, Fleet Carriers) -> highlight chip in Orbital Bar!
                const cat = this.systemOrbitalCatalog;
                if (cat) {
                    const hitOrb = checkArr(cat.strongholds, 'stronghold')
                        || checkArr(cat.stations, 'orbital')
                        || checkArr(cat.megaships, 'megaship')
                        || checkArr(cat.carriers, 'carrier');
                    if (hitOrb) {
                        return { kind: 'orbital', station: hitOrb.item, stationKind: hitOrb.kindTag, hostNode: null, isDocked, isOnFootInStation };
                    }
                }
            }

            // 2. Match exact planet/moon/star by bodyName first
            const locName = String(loc.bodyName || '').trim().toLowerCase();
            if (locName) {
                const byName = realNodes.find(n =>
                    String(n.name || '').trim().toLowerCase() === locName ||
                    String(n.shortName || '').trim().toLowerCase() === locName
                );
                if (byName) {
                    return { kind: 'body', station: null, hostNode: byName, isDocked, isOnFootInStation };
                }
            }

            // 3. Match by bodyId (guard against bogus BodyID=0 primary star while docked/on-foot in a station)
            if (loc.bodyId !== null && loc.bodyId !== undefined) {
                const byId = realNodes.find(n => Number(n.bodyId) === Number(loc.bodyId));
                if (byId && !(isStationContext && byId.isStar)) {
                    return { kind: 'body', station: null, hostNode: byId, isDocked, isOnFootInStation };
                }
            }

            // 4. Fallback when flying in Supercruise / deep space inside the active live system: anchor to Primary Star
            if (loc.inSystem) {
                const pStar = this.getPrimaryStarNode();
                if (pStar) {
                    return { kind: 'body', station: null, hostNode: pStar, isDocked, isOnFootInStation, isFallbackStar: true };
                }
            }
            return null;
        }

        resolvePlayerNode() {
            const anc = this.resolvePlayerAnchor();
            return anc ? anc.hostNode : null;
        }

        isPlayerAtNode(node) {
            if (!node || node.isBarycenter || !this.playerLocation) return false;
            const anc = this.resolvePlayerAnchor();
            if (!anc || !anc.hostNode || anc.hostNode.key !== node.key) return false;
            // In 2D System Map with stations visible, an orbital station/carrier anchor draws its YOU pin directly on the station icon instead of the host planet/star
            if (this.viewMode === 'map' && anc.kind === 'station' && this.hasAnyOrbitalOverlayEnabled() && anc.hostNode.mapStationAxis && anc.hostNode.mapStationAxis.count > 0) {
                return false;
            }
            return true;
        }

        isPlayerAtStationItem(it, hostNode) {
            if (!it || !hostNode || !this.playerLocation) return false;
            const anc = this.resolvePlayerAnchor();
            if (!anc || anc.kind !== 'station' || !anc.station || !anc.hostNode || anc.hostNode.key !== hostNode.key) return false;
            const targetName = String(anc.station.name || '').trim().toLowerCase();
            if (!targetName) return false;
            if (Array.isArray(it.items) && it.items.some(s => String(s?.name || '').trim().toLowerCase() === targetName)) {
                return true;
            }
            if (anc.stationKind === 'carrier' && /carrier/.test(String(it.kind || ''))) {
                return true;
            }
            return false;
        }

        drawPlayerLocationPin(ctx, sx, sy, sr, themeCyan, themeGreen, is3D = false, anchorOpts = null) {
            const loc = this.playerLocation;
            if (!loc) return;
            const anc = anchorOpts?.anchor || this.resolvePlayerAnchor();
            const mode = String(loc.mode || 'SHIP').toUpperCase();
            const isStationFoot = !!(anc && anc.isOnFootInStation);
            const isDocked = !!(anc && anc.isDocked);
            const col = mode === 'SRV'
                ? themeGreen
                : ((mode === 'ON FOOT' || isStationFoot) ? '#ffcc00' : themeCyan);
            const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0065);
            const placement = anchorOpts?.placement || 'top'; // 'top' | 'right'

            let modeTag = mode === 'ON FOOT' ? 'FOOT' : (mode === 'SHIP' && loc.supercruise ? 'SC' : mode);
            if (isStationFoot) modeTag = 'CONCOURSE';
            else if (isDocked && mode === 'SHIP') modeTag = 'DOCKED';
            else if (anc && anc.isFallbackStar && modeTag === 'FOOT') modeTag = 'STN';
            const tagTxt = `YOU · ${modeTag}`;

            ctx.save();

            if (placement === 'right' && !is3D) {
                // Clean side-anchored pin for vertical drop-axis station icons (zero overlap with icons above/below!)
                const extraRight = Number(anchorOpts?.extraOffset || 0);
                const pinX = sx + sr + 10 + extraRight;
                const pinY = sy;

                const pRad = 4.5 + pulse * 5.5;
                ctx.strokeStyle = col;
                ctx.globalAlpha = (1.0 - pulse) * 0.72;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(pinX, pinY, pRad, 0, TWO_PI);
                ctx.stroke();
                ctx.globalAlpha = 1;

                // Crisp left-pointing chevron aimed right at the station icon
                const chS = 1.22;
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(pinX - 5.8 * chS, pinY);
                ctx.lineTo(pinX + 3.2 * chS, pinY - 4.8 * chS);
                ctx.lineTo(pinX + 1.0 * chS, pinY);
                ctx.lineTo(pinX + 3.2 * chS, pinY + 4.8 * chS);
                ctx.closePath();
                ctx.fill();

                ctx.font = 'bold 11px monospace';
                const tw = ctx.measureText(tagTxt).width;
                const boxW = tw + 12;
                const boxH = 18;
                const bx = pinX + 7;
                const by = pinY - boxH * 0.5;
                ctx.fillStyle = 'rgba(3, 9, 18, 0.95)';
                ctx.strokeStyle = col;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect ? ctx.roundRect(bx, by, boxW, boxH, 3) : ctx.rect(bx, by, boxW, boxH);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(tagTxt, bx + boxW * 0.5, pinY + 0.5);
                ctx.restore();
                return;
            }

            const pinX = sx;
            const pinY = is3D ? (sy - Math.max(sr + 22, 26)) : (sy - sr - 13);

            if (is3D) {
                // 3D Orrery Holographic Beacon: expanding sonar rings around body + glowing vertical stem
                const bodyPulseR = Math.max(sr + 4, 8) + pulse * 14;
                ctx.strokeStyle = col;
                ctx.globalAlpha = (1.0 - pulse) * 0.78;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(sx, sy, bodyPulseR, 0, TWO_PI);
                ctx.stroke();

                const p2 = (pulse + 0.5) % 1.0;
                ctx.globalAlpha = (1.0 - p2) * 0.52;
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.arc(sx, sy, Math.max(sr + 4, 8) + p2 * 14, 0, TWO_PI);
                ctx.stroke();
                ctx.globalAlpha = 1;

                const stemGrad = ctx.createLinearGradient(sx, sy - sr, sx, pinY + 5);
                stemGrad.addColorStop(0, 'rgba(0, 209, 255, 0.15)');
                stemGrad.addColorStop(1, col);
                ctx.strokeStyle = stemGrad;
                ctx.lineWidth = 1.5;
                ctx.setLineDash([2.5, 2]);
                ctx.beginPath();
                ctx.moveTo(sx, sy - Math.max(sr, 4));
                ctx.lineTo(pinX, pinY + 5);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Expanding tactical radar pulse ring at pin head
            const pRad = (is3D ? 6.5 : 5) + pulse * 6.5;
            ctx.strokeStyle = col;
            ctx.globalAlpha = (1.0 - pulse) * 0.72;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(pinX, pinY, pRad, 0, TWO_PI);
            ctx.stroke();
            ctx.globalAlpha = 1;

            // Bold downward locator pointer chevron (clear at a glance without squinting)
            const chS = is3D ? 1.48 : 1.38;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(pinX, pinY + 6.2 * chS);
            ctx.lineTo(pinX - 5.4 * chS, pinY - 3.6 * chS);
            ctx.lineTo(pinX, pinY - 1.1 * chS);
            ctx.lineTo(pinX + 5.4 * chS, pinY - 3.6 * chS);
            ctx.closePath();
            ctx.fill();

            // Large, high-contrast YOU ARE HERE pill above pin (12px bold monospace)
            ctx.font = 'bold 12px monospace';
            const tw = ctx.measureText(tagTxt).width;
            const boxW = tw + 14;
            const boxH = 19;
            const boxTop = pinY - 26;
            const bx = pinX - boxW * 0.5;
            ctx.fillStyle = 'rgba(3, 9, 18, 0.95)';
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(bx, boxTop, boxW, boxH, 3) : ctx.rect(bx, boxTop, boxW, boxH);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tagTxt, pinX, boxTop + boxH * 0.5 + 0.5);
            ctx.restore();
        }

        drawCornerAxisGizmo2D(ctx, themeCyan, themeOrange) {
            if (this.width < 180 || this.height < 140) return;
            const size = 72;
            const x0 = 10;
            const y0 = this.height - 24 - size;
            const cx = x0 + size * 0.5;
            const cy = y0 + size * 0.5 - 3;

            ctx.save();
            ctx.fillStyle = 'rgba(6, 11, 20, 0.82)';
            ctx.strokeStyle = 'rgba(0, 209, 255, 0.30)';
            ctx.lineWidth = 1;
            ctx.fillRect(x0, y0, size, size);
            ctx.strokeRect(x0 + 0.5, y0 + 0.5, size - 1, size - 1);

            // X / Y crosshair axes
            const arm = 22;
            ctx.strokeStyle = 'rgba(255, 113, 0, 0.65)';
            ctx.beginPath();
            ctx.moveTo(cx - arm, cy);
            ctx.lineTo(cx + arm, cy);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(0, 209, 255, 0.65)';
            ctx.beginPath();
            ctx.moveTo(cx, cy - arm);
            ctx.lineTo(cx, cy + arm);
            ctx.stroke();

            // Axis end labels
            ctx.font = 'bold 8px monospace';
            ctx.fillStyle = '#ff9848';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText('X', cx + arm + 2, cy);
            ctx.fillStyle = themeCyan;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText('Y', cx, cy - arm - 1);

            // Live camera offset dot relative to system center
            let normX = 0, normY = 0;
            if (this.mapLayout) {
                const halfW = Math.max(120, this.mapLayout.width * 0.65);
                const halfH = Math.max(100, this.mapLayout.height * 0.65);
                normX = Math.max(-1, Math.min(1, (this.mapPanX - this.mapLayout.midX) / halfW));
                normY = Math.max(-1, Math.min(1, (this.mapPanY - this.mapLayout.midY) / halfH));
            }
            const dotX = cx + normX * (arm - 3);
            const dotY = cy + normY * (arm - 3);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(dotX, dotY);
            ctx.stroke();

            ctx.fillStyle = (Math.abs(normX) < 0.08 && Math.abs(normY) < 0.08) ? themeCyan : themeOrange;
            ctx.beginPath();
            ctx.arc(dotX, dotY, 3.2, 0, TWO_PI);
            ctx.fill();

            // Compact coordinate readout at bottom of gizmo box
            const dx = this.mapLayout ? Math.round(this.mapPanX - this.mapLayout.midX) : 0;
            const dy = this.mapLayout ? Math.round(this.mapPanY - this.mapLayout.midY) : 0;
            ctx.font = '8px monospace';
            ctx.fillStyle = 'rgba(165, 188, 214, 0.86)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(`${dx >= 0 ? '+' : ''}${dx},${dy >= 0 ? '+' : ''}${dy}`, cx, y0 + size - 3);
            ctx.restore();
        }

        format3DPhysicalDist(meters) {
            const m = Math.max(0, Number(meters || 0));
            const AU = 149597870700;
            if (m >= AU * 0.1) return `${(m / AU).toFixed(m >= AU * 10 ? 1 : 2)} AU`;
            if (m >= LS_METERS * 0.5) {
                const ls = m / LS_METERS;
                return `${ls >= 100 ? Math.round(ls).toLocaleString() : ls.toFixed(1)} LS`;
            }
            if (m >= 1e6) return `${(m / 1e6).toFixed(m >= 1e8 ? 0 : 1)} Mm`;
            return `${Math.round(m / 1000).toLocaleString()} km`;
        }

        drawCornerAxisGizmo3DAndScale(ctx, cam, themeCyan, themeOrange) {
            if (this.width < 180 || this.height < 140) return;
            const size = 72;
            const x0 = 10;
            const y0 = this.height - 24 - size;
            const cx = x0 + size * 0.5;
            const cy = y0 + size * 0.5 - 2;

            ctx.save();
            ctx.fillStyle = 'rgba(6, 11, 20, 0.82)';
            ctx.strokeStyle = 'rgba(0, 209, 255, 0.30)';
            ctx.lineWidth = 1;
            ctx.fillRect(x0, y0, size, size);
            ctx.strokeRect(x0 + 0.5, y0 + 0.5, size - 1, size - 1);

            // Project unit world axes (X, Y, Z) onto the 2D gizmo using camera basis
            const arm = 23;
            const axes = [
                { lbl: 'X', col: '#ff6b57', vx: cam.rx, vy: -cam.ux, vz: cam.fnx },
                { lbl: 'Y', col: '#00ff88', vx: cam.ry, vy: -cam.uy, vz: cam.fny },
                { lbl: 'Z', col: '#38b6ff', vx: cam.rz, vy: -cam.uz, vz: cam.fnz }
            ];
            axes.sort((a, b) => a.vz - b.vz);

            axes.forEach(ax => {
                const ex = cx + ax.vx * arm;
                const ey = cy + ax.vy * arm;
                const alpha = ax.vz < -0.25 ? 0.45 : 0.96;
                ctx.globalAlpha = alpha;
                ctx.strokeStyle = ax.col;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(ex, ey);
                ctx.stroke();

                ctx.fillStyle = ax.col;
                ctx.beginPath();
                ctx.arc(ex, ey, 2.3, 0, TWO_PI);
                ctx.fill();

                ctx.font = 'bold 8.5px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(ax.lbl, cx + ax.vx * (arm + 7.5), cy + ax.vy * (arm + 7.5));
            });

            ctx.globalAlpha = 1;
            ctx.fillStyle = '#dce8f5';
            ctx.beginPath();
            ctx.arc(cx, cy, 2.1, 0, TWO_PI);
            ctx.fill();

            ctx.font = '7.5px monospace';
            ctx.fillStyle = 'rgba(150, 174, 202, 0.78)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText('3D AXIS · ISO', cx, y0 + size - 2.5);

            // Dynamic Scale Bar cleanly placed right next to the 3D gizmo
            const pTarget = this.project(cam, this.target[0], this.target[1], this.target[2]);
            if (pTarget && this.width >= 300) {
                const stepU = Math.max(0.1, Number(this._lastGridStep || 10));
                const pxPerGrid = stepU * pTarget.scale;
                // Choose a nice visual bar width between 48px and 130px
                let barUnits = stepU;
                let barPx = pxPerGrid;
                while (barPx < 48 && barUnits < 1e9) { barUnits *= 2; barPx *= 2; }
                while (barPx > 130 && barUnits > 1e-4) { barUnits *= 0.5; barPx *= 0.5; }
                barPx = Math.max(44, Math.min(136, barPx));

                const bx = x0 + size + 10;
                const by = y0 + size - 14;
                ctx.strokeStyle = 'rgba(0, 209, 255, 0.72)';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(bx, by - 4);
                ctx.lineTo(bx, by);
                ctx.lineTo(bx + barPx, by);
                ctx.lineTo(bx + barPx, by - 4);
                ctx.stroke();

                const scaleTxt = this.scaleMode === 'true'
                    ? this.format3DPhysicalDist(barUnits * this.trueScaleMetersPerUnit)
                    : `COMPACT · ${barUnits >= 10 ? Math.round(barUnits) : barUnits.toFixed(1)}u`;
                ctx.font = 'bold 9.5px monospace';
                ctx.fillStyle = 'rgba(186, 212, 238, 0.90)';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'bottom';
                ctx.fillText(scaleTxt, bx, by - 5);
            }

            ctx.restore();
        }

        // =====================================================================
        // RENDERER A: SCHEMATIC 2D SYSTEM MAP (Universal Cartographics Style)
        // =====================================================================
        renderSystemMapFrame() {
            const ctx = this.ctx;
            if (!ctx) return;
            this.syncOverlayDefaultsForContext(false);

            if (window.EDPlanetRenderer) window.EDPlanetRenderer.beginFrame();

            ctx.save();
            ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            ctx.clearRect(0, 0, this.width, this.height);

            // Deep space backdrop
            ctx.fillStyle = '#05080f';
            ctx.fillRect(0, 0, this.width, this.height);

            // Subtle distant starfield
            for (let i = 0; i < this.bgStars.length; i++) {
                const s = this.bgStars[i];
                ctx.fillStyle = `rgba(210, 228, 250, ${s.a.toFixed(2)})`;
                ctx.fillRect(s.u * this.width, s.v * this.height, s.r, s.r);
            }

            const themeOrange = getThemeCssVar('--ed-orange', '#ff7100');
            const themeCyan = getThemeCssVar('--ed-highlight', '#00d1ff');
            const themeGreen = getThemeCssVar('--ed-green', '#00ff66');
            const themeRed = getThemeCssVar('--ed-red', '#ff3333');

            const cx = (this.width - 30) * 0.5;
            const cy = (this.height - 26) * 0.48;
            const z = Math.max(0.08, this.mapZoom);
            const toSX = (wx) => cx + (wx - this.mapPanX) * z;
            const toSY = (wy) => cy + (wy - this.mapPanY) * z;

            // Classic crisp orthogonal graph-paper grid
            if (this.showGrid) {
                const worldStep = 64;
                const pxStep = worldStep * z;
                if (pxStep >= 18) {
                    const startX = Math.floor((this.mapPanX - cx / z) / worldStep) * worldStep;
                    const endX = Math.ceil((this.mapPanX + (this.width - cx) / z) / worldStep) * worldStep;
                    const startY = Math.floor((this.mapPanY - cy / z) / worldStep) * worldStep;
                    const endY = Math.ceil((this.mapPanY + (this.height - cy) / z) / worldStep) * worldStep;

                    ctx.strokeStyle = 'rgba(130, 165, 200, 0.085)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    for (let gx = startX; gx <= endX; gx += worldStep) {
                        const sx = Math.round(toSX(gx)) + 0.5;
                        ctx.moveTo(sx, 0);
                        ctx.lineTo(sx, this.height);
                    }
                    for (let gy = startY; gy <= endY; gy += worldStep) {
                        const sy = Math.round(toSY(gy)) + 0.5;
                        ctx.moveTo(0, sy);
                        ctx.lineTo(this.width, sy);
                    }
                    ctx.stroke();
                }
            }

            const visCfg = getOrreryMapVisualCfg();
            const curStnVisSig = this.getOrbitalOverlayVisSig(visCfg);
            if (this.mapLayout && curStnVisSig !== this._mapStationsVisSig) {
                this.buildSystemMapLayout();
            }

            if (!this.mapLayout || this.mapLayout.nodes.length === 0) {
                ctx.fillStyle = 'rgba(155, 176, 201, 0.72)';
                ctx.font = '12px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('AWAITING SYSTEM SCAN TELEMETRY', this.width * 0.5, this.height * 0.5);
                ctx.restore();
                return;
            }

            const lay = this.mapLayout;

            // 1. Primary star left start-line & multi-star vertical spine (Universal Cartographics style)
            if (lay.primaryStartLines && lay.primaryStartLines.length > 0) {
                ctx.strokeStyle = 'rgba(198, 218, 238, 0.52)';
                ctx.lineWidth = Math.max(1.1, Math.min(2.2, z * 1.45));
                ctx.beginPath();
                lay.primaryStartLines.forEach(pl => {
                    ctx.moveTo(toSX(pl.x1), toSY(pl.y));
                    ctx.lineTo(toSX(pl.x2), toSY(pl.y));
                });
                ctx.stroke();
            }
            if (lay.starTreeSegments && lay.starTreeSegments.length > 0) {
                ctx.strokeStyle = 'rgba(198, 220, 242, 0.58)';
                ctx.lineWidth = Math.max(1.1, Math.min(2.2, z * 1.45));
                ctx.beginPath();
                lay.starTreeSegments.forEach(seg => {
                    ctx.moveTo(toSX(seg.x1), toSY(seg.y1));
                    ctx.lineTo(toSX(seg.x2), toSY(seg.y2));
                });
                ctx.stroke();
            }
            if (lay.starSpineLines.length > 0) {
                ctx.strokeStyle = 'rgba(195, 218, 240, 0.52)';
                ctx.lineWidth = Math.max(1.1, Math.min(2.2, z * 1.45));
                ctx.beginPath();
                lay.starSpineLines.forEach(sl => {
                    const lx = toSX(sl.x);
                    // Horizontal start-line entering primary star row on far left
                    if (sl.leadX !== undefined && sl.anchorYs.length > 0) {
                        ctx.moveTo(toSX(sl.leadX), toSY(sl.anchorYs[0]));
                        ctx.lineTo(lx, toSY(sl.anchorYs[0]));
                    }
                    ctx.moveTo(lx, toSY(sl.y1));
                    ctx.lineTo(lx, toSY(sl.y2));
                    sl.anchorYs.forEach((ay, i) => {
                        const rw = sl.rows[i];
                        const targetX = rw.anchorStar ? toSX(-Math.max(rw.anchorStar.mapR, rw.anchorStar.mapRingOuter || 0)) : toSX(-24);
                        ctx.moveTo(lx, toSY(ay));
                        ctx.lineTo(targetX, toSY(ay));
                    });
                });
                ctx.stroke();
            }

            // 2. Horizontal stellar axis & vertical moon drop lines
            ctx.strokeStyle = 'rgba(175, 202, 230, 0.44)';
            ctx.lineWidth = Math.max(1, Math.min(2, z * 1.3));
            ctx.beginPath();
            lay.hLines.forEach(ln => {
                ctx.moveTo(toSX(ln.x1), toSY(ln.y1));
                ctx.lineTo(toSX(ln.x2), toSY(ln.y2));
            });
            ctx.stroke();

            // 3. Binary/trinary square brackets above paired planets (customizable via Settings -> MAP VISUALS)
            if (visCfg.bracketStyle !== 'off' && visCfg.bracketOpacity > 0.01 && lay.brackets.length > 0) {
                ctx.save();
                ctx.strokeStyle = `rgba(220, 234, 248, ${visCfg.bracketOpacity.toFixed(2)})`;
                ctx.lineWidth = Math.max(1.0, Math.min(2.2, z * (visCfg.bracketStyle === 'dashed' ? 1.15 : 1.45)));
                if (visCfg.bracketStyle === 'dashed') ctx.setLineDash([4, 3]);
                lay.brackets.forEach(br => {
                    const sx1 = toSX(br.x1);
                    const sx2 = toSX(br.x2);
                    const sBase = toSY(br.baseY);
                    const sTop = toSY(br.topY);
                    ctx.beginPath();
                    ctx.moveTo(sx1, sBase);
                    ctx.lineTo(sx1, sTop);
                    ctx.lineTo(sx2, sTop);
                    ctx.lineTo(sx2, sBase);
                    if (Array.isArray(br.legXs) && br.legXs.length > 2) {
                        for (let li = 1; li < br.legXs.length - 1; li++) {
                            const lx = toSX(br.legXs[li]);
                            ctx.moveTo(lx, sTop);
                            ctx.lineTo(lx, sBase);
                        }
                    }
                    ctx.stroke();
                });
                ctx.restore();
            }

            // 3a. Universal Cartographics 'X' barycenter markers (circumbinary star rows & circumbinary moon rows)
            if (Array.isArray(lay.baryCrosses) && lay.baryCrosses.length > 0) {
                ctx.save();
                ctx.lineCap = 'square';
                lay.baryCrosses.forEach(bc => {
                    const bx = toSX(bc.x);
                    const by = toSY(bc.y);
                    const arm = Math.max(bc.small ? 3.5 : 5.0, Math.min(bc.small ? 7.5 : 11.5, (bc.small ? 5.5 : 8.0) * z));

                    // Subtle dark backing halo so the X pops crisply off the grid
                    ctx.strokeStyle = 'rgba(5, 8, 15, 0.85)';
                    ctx.lineWidth = Math.max(3.4, arm * 0.48);
                    ctx.beginPath();
                    ctx.moveTo(bx - arm, by - arm);
                    ctx.lineTo(bx + arm, by + arm);
                    ctx.moveTo(bx - arm, by + arm);
                    ctx.lineTo(bx + arm, by - arm);
                    ctx.stroke();

                    // Crisp silver-white Universal Cartographics 'X' cross
                    ctx.strokeStyle = 'rgba(222, 236, 250, 0.90)';
                    ctx.lineWidth = Math.max(1.4, Math.min(2.6, z * 1.8));
                    ctx.beginPath();
                    ctx.moveTo(bx - arm, by - arm);
                    ctx.lineTo(bx + arm, by + arm);
                    ctx.moveTo(bx - arm, by + arm);
                    ctx.lineTo(bx + arm, by - arm);
                    ctx.stroke();
                });
                ctx.restore();
            }

            // 3b. Draw 2D Asteroid Belts (Hybrid Option 1 rocks + Option 2 subtle holo band)
            this.projectedBelts = [];
            if (this.showBelts && Array.isArray(lay.mapBelts) && lay.mapBelts.length > 0) {
                for (let i = 0; i < lay.mapBelts.length; i++) {
                    const mb = lay.mapBelts[i];
                    const sx = toSX(mb.mapX);
                    const sy = toSY(mb.mapY);
                    const hw = Math.max(5, mb.halfW * z);
                    const hh = Math.max(16, mb.halfH * z);
                    if (sx + hw < -60 || sx - hw > this.width + 60 || sy + hh < -60 || sy - hh > this.height + 60) {
                        continue;
                    }
                    this.projectedBelts.push({
                        mode: 'map',
                        belt: mb.belt,
                        sx,
                        sy,
                        hw: Math.max(12, hw + 5),
                        hh: Math.max(20, hh + 4)
                    });
                    this.drawMapAsteroidBelt(ctx, mb.belt, sx, sy, hw, hh, z);
                }
            }

            // 4. Draw all Stars, Planets & Moons (+ Station/Outpost/Settlement/Carrier icons)
            this.projectedNodes = [];
            this.projectedStations = [];
            for (let i = 0; i < lay.nodes.length; i++) {
                const n = lay.nodes[i];
                const sx = toSX(n.mapX);
                const sy = toSY(n.mapY);
                const sr = Math.max(n.isStar ? 7 : 3, n.mapR * z);
                const rOut = n.mapRingOuter > 0 ? n.mapRingOuter * z : 0;

                if (sx + Math.max(sr, rOut) < -80 || sx - Math.max(sr, rOut) > this.width + 80 ||
                    sy + sr < -80 || sy - sr > this.height + 80) {
                    continue;
                }

                this.projectedNodes.push({
                    key: n.key,
                    node: n,
                    sx,
                    sy,
                    hitR: Math.max(11, sr + 5),
                    z: 0
                });

                this.drawMapBody(ctx, n, sx, sy, sr, rOut, z, themeOrange, themeCyan, themeGreen, themeRed);
                if (this.hasAnyOrbitalOverlayEnabled() && sr >= 4) {
                    this.drawMapBodyStations(ctx, n, sx, sy, sr, rOut, z, visCfg, themeOrange, themeCyan, themeGreen);
                }
            }

            this.drawCornerAxisGizmo2D(ctx, themeCyan, themeOrange);

            if (this.statusEl) {
                const pct = Math.round(this.mapZoom * 100);
                this.statusEl.innerText = `${this.systemName.toUpperCase()} · SYSTEM MAP · ${this.rawBodies.length} BODIES · ${pct}%`;
            }

            ctx.restore();
        }

        drawMapAsteroidBelt(ctx, belt, sx, sy, hw, hh, z) {
            const pal = belt.palette || getBeltPalette(belt.ringClass);
            const isSelBelt = this.selectedBeltKey === belt.key;
            const isHov = isSelBelt || (this.hoveredBelt && this.hoveredBelt.key === belt.key);

            ctx.save();

            // Square/rectangular tactical targeting frame on hover or selection (no oval rim)
            if (isHov) {
                const padX = hw + 3;
                const padY = hh + 3;
                ctx.fillStyle = isSelBelt ? 'rgba(255, 113, 0, 0.08)' : pal.bandFill;
                ctx.fillRect(sx - padX, sy - padY, padX * 2, padY * 2);

                ctx.strokeStyle = isSelBelt ? getThemeCssVar('--ed-orange', '#ff7100') : pal.edgeStrokeHover;
                ctx.lineWidth = isSelBelt ? 1.2 : 1.0;
                ctx.setLineDash(isSelBelt ? [] : [3, 3]);
                ctx.strokeRect(sx - padX, sy - padY, padX * 2, padY * 2);
                ctx.setLineDash([]);
            }

            // Detailed Volumetric Particulate Field (3D-shaded irregular faceted asteroids + mineral glints + dust)
            const pts = belt.particles2d || [];
            const scalePx = Math.max(0.55, Math.min(1.55, z));
            for (let i = 0; i < pts.length; i++) {
                const pt = pts[i];
                const px = sx + pt.xNorm * hw * 0.96;
                const py = sy + pt.yNorm * hh * 0.94;
                const r = pt.size * scalePx;

                if (pt.isChunk && r >= 1.1) {
                    const verts = pt.verts;
                    ctx.save();
                    ctx.translate(px, py);
                    ctx.rotate(pt.rot);
                    ctx.beginPath();
                    if (verts && verts.length >= 4) {
                        for (let k = 0; k < verts.length; k++) {
                            const vx = verts[k][0] * r, vy = verts[k][1] * r;
                            if (k === 0) ctx.moveTo(vx, vy);
                            else ctx.lineTo(vx, vy);
                        }
                    } else {
                        ctx.moveTo(-r, -r * 0.35); ctx.lineTo(-r * 0.25, -r * 0.95);
                        ctx.lineTo(r * 0.85, -r * 0.45); ctx.lineTo(r * 0.95, r * 0.45);
                        ctx.lineTo(r * 0.1, r * 0.9); ctx.lineTo(-r * 0.82, r * 0.52);
                    }
                    ctx.closePath();

                    // Directional sunlit gradient across each asteroid (star is to the left)
                    if (r >= 2.1) {
                        const rkG = ctx.createLinearGradient(-r, -r * 0.4, r, r * 0.5);
                        rkG.addColorStop(0, pal.rockLit);
                        rkG.addColorStop(0.48, pt.shade > 0.35 ? pal.rockMid : pal.rockDark);
                        rkG.addColorStop(1, '#12151c');
                        ctx.fillStyle = rkG;
                    } else {
                        ctx.fillStyle = pt.shade > 0.62 ? pal.rockLit : (pt.shade > 0.24 ? pal.rockMid : pal.rockDark);
                    }
                    ctx.fill();

                    // Subtle dark shadow crater & sunlit mineral rim on larger boulders
                    if (pt.crater && r >= 2.6) {
                        ctx.fillStyle = 'rgba(6, 9, 14, 0.48)';
                        ctx.beginPath();
                        ctx.arc(r * 0.16, r * 0.12, r * 0.28, 0, TWO_PI);
                        ctx.fill();
                    }
                    if (r >= 1.9) {
                        ctx.strokeStyle = pal.rockLit;
                        ctx.globalAlpha = 0.42;
                        ctx.lineWidth = 0.65;
                        ctx.stroke();
                        ctx.globalAlpha = 1;
                    }
                    ctx.restore();

                    // Mineral/ice specular glint speck
                    if (pt.glint && r >= 1.7) {
                        ctx.fillStyle = '#ffffff';
                        ctx.globalAlpha = 0.72;
                        ctx.fillRect(px - r * 0.45, py - r * 0.25, 1.35, 1.35);
                        ctx.globalAlpha = 1;
                    }
                } else {
                    ctx.fillStyle = pt.shade > 0.5 ? pal.dust : pal.rockMid;
                    ctx.fillRect(px - r * 0.5, py - r * 0.5, Math.max(0.95, r), Math.max(0.95, r));
                }
            }

            if (isSelBelt) {
                ctx.strokeStyle = getThemeCssVar('--ed-orange', '#ff7100');
                ctx.lineWidth = 1.6;
                const bx = hw + 3, by = hh + 3, bl = 6;
                ctx.beginPath();
                ctx.moveTo(sx - bx, sy - by + bl); ctx.lineTo(sx - bx, sy - by); ctx.lineTo(sx - bx + bl, sy - by);
                ctx.moveTo(sx + bx - bl, sy - by); ctx.lineTo(sx + bx, sy - by); ctx.lineTo(sx + bx, sy - by + bl);
                ctx.moveTo(sx + bx, sy + by - bl); ctx.lineTo(sx + bx, sy + by); ctx.lineTo(sx + bx - bl, sy + by);
                ctx.moveTo(sx - bx + bl, sy + by); ctx.lineTo(sx - bx, sy + by); ctx.lineTo(sx - bx, sy + by - bl);
                ctx.stroke();
            }

            // Label below the belt
            if (this.showLabels && hh >= 18) {
                const fontSize = Math.max(8, Math.min(10.5, 9.2 * Math.sqrt(Math.max(0.5, z))));
                ctx.font = `${isHov ? 'bold ' : ''}${fontSize.toFixed(1)}px monospace`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                ctx.fillStyle = isHov ? pal.badgeColor : 'rgba(182, 198, 218, 0.72)';
                ctx.fillText(belt.shortLabel, sx, sy + hh + 5);
            }

            ctx.restore();
        }

        getNode2DRingTilt(node) {
            const raw = Number(node.axialTiltRad || 0);
            if (Math.abs(raw) < 0.025) return -0.18;
            // Wrap into (-PI/2 .. +PI/2) for symmetric equatorial ring plane orientation
            let a = raw % Math.PI;
            if (a > Math.PI * 0.5) a -= Math.PI;
            if (a < -Math.PI * 0.5) a += Math.PI;
            // Clamp extreme vertical angles slightly in 2D schematic so horizontal spacing stays clean
            return Math.max(-0.92, Math.min(0.92, -a));
        }

        drawMapRingHalf(ctx, node, sx, sy, sr, rOut, half) {
            if (rOut <= sr + 1.5) return;
            const spanIn = Math.max(sr * 1.18, rOut * (node.visRingInner && node.visRingOuter ? Math.max(0.42, Math.min(0.76, node.visRingInner / node.visRingOuter)) : 0.56));
            const spanW = Math.max(1.5, rOut - spanIn);
            const layers = (Array.isArray(node.ringLayers) && node.ringLayers.length > 0)
                ? node.ringLayers
                : [{
                    u0: 0,
                    u1: 1,
                    density: 0.56,
                    palette: getPlanetaryRingPalette(node.body?.rings?.[0]?.ringClass),
                    subBands: []
                }];

            const tiltAngle = this.getNode2DRingTilt(node);
            const flatRatio = 0.255;

            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(tiltAngle);

            for (let li = 0; li < layers.length; li++) {
                const ly = layers[li];
                const r0 = spanIn + ly.u0 * spanW;
                const r1 = spanIn + ly.u1 * spanW;
                if (r1 <= r0 + 0.45) continue;

                const pal = ly.palette || getPlanetaryRingPalette(ly.ringClass);
                const [r, g, b] = pal.rgb;
                const [er, eg, eb] = pal.edgeRgb;
                const baseAlpha = Math.max(0.16, Math.min(0.78, 0.14 + ly.density * 0.62));

                ctx.beginPath();
                if (half === 'back') {
                    ctx.ellipse(0, 0, r1, r1 * flatRatio, 0, Math.PI, TWO_PI, false);
                    ctx.ellipse(0, 0, r0, r0 * flatRatio, 0, TWO_PI, Math.PI, true);
                } else {
                    ctx.ellipse(0, 0, r1, r1 * flatRatio, 0, 0, Math.PI, false);
                    ctx.ellipse(0, 0, r0, r0 * flatRatio, 0, Math.PI, 0, true);
                }
                ctx.closePath();
                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${baseAlpha.toFixed(3)})`;
                ctx.fill();

                // Concentric Cassini-style ringlets when zoomed in enough
                if ((r1 - r0) >= 3.2 && Array.isArray(ly.subBands)) {
                    const rw = r1 - r0;
                    for (let si = 0; si < ly.subBands.length; si++) {
                        const sb = ly.subBands[si];
                        const sr0 = r0 + sb.f0 * rw;
                        const sr1 = r0 + sb.f1 * rw;
                        if (sr1 <= sr0 + 0.35) continue;
                        ctx.beginPath();
                        if (half === 'back') {
                            ctx.ellipse(0, 0, sr1, sr1 * flatRatio, 0, Math.PI, TWO_PI, false);
                            ctx.ellipse(0, 0, sr0, sr0 * flatRatio, 0, TWO_PI, Math.PI, true);
                        } else {
                            ctx.ellipse(0, 0, sr1, sr1 * flatRatio, 0, 0, Math.PI, false);
                            ctx.ellipse(0, 0, sr0, sr0 * flatRatio, 0, Math.PI, 0, true);
                        }
                        ctx.closePath();
                        if (sb.alphaMul > 0) {
                            const [hr, hg, hb] = pal.hiRgb;
                            ctx.fillStyle = `rgba(${hr}, ${hg}, ${hb}, ${(sb.alphaMul * ly.density).toFixed(3)})`;
                        } else {
                            ctx.fillStyle = `rgba(5, 8, 15, ${(Math.abs(sb.alphaMul) * 0.82).toFixed(3)})`;
                        }
                        ctx.fill();
                    }
                }

                // Crisp inner & outer edge rim per ring layer
                const edgeA = Math.min(0.85, baseAlpha + 0.24);
                ctx.strokeStyle = `rgba(${er}, ${eg}, ${eb}, ${edgeA.toFixed(3)})`;
                ctx.lineWidth = 0.75;
                ctx.beginPath();
                if (half === 'back') {
                    ctx.ellipse(0, 0, r1, r1 * flatRatio, 0, Math.PI, TWO_PI, false);
                } else {
                    ctx.ellipse(0, 0, r1, r1 * flatRatio, 0, 0, Math.PI, false);
                }
                ctx.stroke();

                ctx.strokeStyle = `rgba(${er}, ${eg}, ${eb}, ${(edgeA * 0.55).toFixed(3)})`;
                ctx.beginPath();
                if (half === 'back') {
                    ctx.ellipse(0, 0, r0, r0 * flatRatio, 0, Math.PI, TWO_PI, false);
                } else {
                    ctx.ellipse(0, 0, r0, r0 * flatRatio, 0, 0, Math.PI, false);
                }
                ctx.stroke();
            }

            ctx.restore();
        }

        drawPlanetSphereDetails(ctx, node, sx, sy, sr, lightDirX = -1, lightDirY = -0.35) {
            const spec = node.surfaceSpec;
            const pal = node.palette;
            if (!spec || sr < 2.2) return;

            const spinPhase = spec.phase0 + (this.showSpin ? (this.spinClockSec * spec.visOmega) : 0);
            const tiltAngle = -(spec.tiltRad || 0);
            const isLava = spec.kind === 'lava' && spec.lava && spec.lava.isLava;

            ctx.save();
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, TWO_PI);
            ctx.clip();

            // 1. Base sphere color (unrotated daylight fill before terminator overlay)
            const flatLit = !this.showLighting;
            const lxOff = flatLit ? 0 : lightDirX * sr * 0.35;
            const lyOff = flatLit ? 0 : lightDirY * sr * 0.35;
            if (isLava) {
                const baseG = ctx.createRadialGradient(
                    sx + lxOff, sy + lyOff, sr * 0.06,
                    sx, sy, sr * 1.05
                );
                baseG.addColorStop(0, '#5a3628');
                baseG.addColorStop(0.65, flatLit ? '#3a2219' : '#221410');
                baseG.addColorStop(1, flatLit ? '#261611' : '#090505');
                ctx.fillStyle = baseG;
                ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
            } else {
                const baseG = ctx.createRadialGradient(
                    sx + lxOff, sy + lyOff, sr * 0.08,
                    sx, sy, sr * 1.08
                );
                baseG.addColorStop(0, pal.rim);
                baseG.addColorStop(flatLit ? 0.72 : 0.52, pal.fill);
                baseG.addColorStop(1, flatLit ? pal.fill : (pal.dark || '#0a0f18'));
                ctx.fillStyle = baseG;
                ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
            }

            // 2. Rotating surface features oriented along true axialTilt
            if (sr >= 5.5) {
                ctx.save();
                ctx.translate(sx, sy);
                ctx.rotate(tiltAngle);

                if (spec.kind === 'gas' || spec.kind === 'ammonia') {
                    // Latitude cloud bands
                    for (let bi = 0; bi < spec.bands.length; bi++) {
                        const bd = spec.bands[bi];
                        const by = Math.sin(bd.lat) * sr;
                        const bh = bd.halfH * sr * 2;
                        ctx.fillStyle = bd.isLight
                            ? `rgba(255, 248, 235, ${bd.alpha.toFixed(3)})`
                            : `rgba(18, 12, 8, ${(bd.alpha * 1.25).toFixed(3)})`;
                        ctx.fillRect(-sr, by - bh * 0.5, sr * 2, bh);
                    }
                    // Rotating storm ovals / eddies on front hemisphere
                    for (let si = 0; si < spec.spots.length; si++) {
                        const sp = spec.spots[si];
                        const lon = wrapAnglePI(sp.lon + spinPhase * sp.driftMul);
                        const cosL = Math.cos(lon);
                        if (cosL <= -0.1) continue;
                        const cosLat = Math.cos(sp.lat);
                        const fx = Math.sin(lon) * cosLat * sr;
                        const fy = Math.sin(sp.lat) * sr;
                        const alpha = Math.min(1, Math.max(0, (cosL + 0.08) / 0.42)) * 0.38;
                        const rx = Math.max(0.8, sp.rx * sr * Math.max(0.18, cosL));
                        const ry = Math.max(0.7, sp.ry * sr);
                        ctx.fillStyle = sp.isLight
                            ? `rgba(255, 245, 228, ${alpha.toFixed(3)})`
                            : `rgba(145, 68, 34, ${(alpha * 1.15).toFixed(3)})`;
                        ctx.beginPath();
                        ctx.ellipse(fx, fy, rx, ry, 0, 0, TWO_PI);
                        ctx.fill();
                    }
                } else if (spec.kind === 'elw') {
                    // Rotating continents
                    for (let ci = 0; ci < spec.continents.length; ci++) {
                        const ct = spec.continents[ci];
                        const lon = wrapAnglePI(ct.lon + spinPhase);
                        const cosL = Math.cos(lon);
                        if (cosL <= -0.12) continue;
                        const fx = Math.sin(lon) * Math.cos(ct.lat) * sr;
                        const fy = Math.sin(ct.lat) * sr;
                        const alpha = Math.min(1, Math.max(0, (cosL + 0.1) / 0.38)) * 0.78;
                        const rx = Math.max(1.0, ct.rx * sr * Math.max(0.15, cosL));
                        const ry = Math.max(1.0, ct.ry * sr);
                        ctx.fillStyle = `rgba(46, 178, 92, ${alpha.toFixed(3)})`;
                        ctx.beginPath();
                        ctx.ellipse(fx, fy, rx, ry, ct.rot * cosL, 0, TWO_PI);
                        ctx.fill();
                    }
                    // Faster drifting clouds
                    for (let cl = 0; cl < spec.clouds.length; cl++) {
                        const cd = spec.clouds[cl];
                        const lon = wrapAnglePI(cd.lon + spinPhase * cd.driftMul);
                        const cosL = Math.cos(lon);
                        if (cosL <= -0.1) continue;
                        const fx = Math.sin(lon) * Math.cos(cd.lat) * sr;
                        const fy = Math.sin(cd.lat) * sr;
                        const alpha = Math.min(1, Math.max(0, (cosL + 0.08) / 0.4)) * 0.36;
                        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
                        ctx.beginPath();
                        ctx.ellipse(fx, fy, Math.max(1, cd.rx * sr * Math.max(0.16, cosL)), Math.max(0.8, cd.ry * sr), 0, 0, TWO_PI);
                        ctx.fill();
                    }
                } else if (spec.kind === 'water') {
                    for (let cl = 0; cl < spec.clouds.length; cl++) {
                        const cd = spec.clouds[cl];
                        const lon = wrapAnglePI(cd.lon + spinPhase * cd.driftMul);
                        const cosL = Math.cos(lon);
                        if (cosL <= -0.1) continue;
                        const fx = Math.sin(lon) * Math.cos(cd.lat) * sr;
                        const fy = Math.sin(cd.lat) * sr;
                        const alpha = Math.min(1, Math.max(0, (cosL + 0.08) / 0.4)) * 0.34;
                        ctx.fillStyle = `rgba(225, 246, 255, ${alpha.toFixed(3)})`;
                        ctx.beginPath();
                        ctx.ellipse(fx, fy, Math.max(1, cd.rx * sr * Math.max(0.16, cosL)), Math.max(0.8, cd.ry * sr), 0, 0, TWO_PI);
                        ctx.fill();
                    }
                } else {
                    // Rotating craters / surface patches (rocky, ice, lava crust)
                    for (let ci = 0; ci < spec.craters.length; ci++) {
                        const cr = spec.craters[ci];
                        const lon = wrapAnglePI(cr.lon + spinPhase);
                        const cosL = Math.cos(lon);
                        if (cosL <= -0.1) continue;
                        const fx = Math.sin(lon) * Math.cos(cr.lat) * sr;
                        const fy = Math.sin(cr.lat) * sr;
                        const alpha = Math.min(1, Math.max(0, (cosL + 0.08) / 0.42)) * 0.24;
                        const rx = Math.max(0.8, cr.r * sr * Math.max(0.18, cosL));
                        const ry = Math.max(0.8, cr.r * sr);
                        ctx.fillStyle = cr.isLight
                            ? `rgba(235, 248, 255, ${alpha.toFixed(3)})`
                            : `rgba(8, 10, 14, ${(alpha * 1.15).toFixed(3)})`;
                        ctx.beginPath();
                        ctx.ellipse(fx, fy, rx, ry, 0, 0, TWO_PI);
                        ctx.fill();
                    }
                }

                // Polar ice caps on ELW / cool Water Worlds
                if (spec.hasIceCaps && sr >= 8) {
                    ctx.fillStyle = 'rgba(236, 248, 255, 0.52)';
                    ctx.beginPath();
                    ctx.ellipse(0, -sr * 0.92, sr * 0.48, sr * 0.16, 0, 0, TWO_PI);
                    ctx.ellipse(0, sr * 0.92, sr * 0.48, sr * 0.16, 0, 0, TWO_PI);
                    ctx.fill();
                }

                ctx.restore();
            }

            // 3. Night-side terminator shadow (skipped when Live Lighting & Shadows is OFF)
            if (!flatLit) {
                const termG = ctx.createRadialGradient(
                    sx + lightDirX * sr * 0.44, sy + lightDirY * sr * 0.34, sr * 0.18,
                    sx, sy, sr * 1.06
                );
                termG.addColorStop(0, 'rgba(0, 0, 0, 0)');
                termG.addColorStop(0.55, 'rgba(0, 0, 0, 0.08)');
                termG.addColorStop(0.84, 'rgba(3, 6, 12, 0.48)');
                termG.addColorStop(1, 'rgba(2, 4, 9, 0.72)');
                ctx.fillStyle = termG;
                ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
            }

            // 4. Lava World incandescent magma fissures (drawn AFTER shadow so magma glows fiercely on the night side!)
            if (isLava) {
                const intens = spec.lava.intensity;
                if (sr >= 4.2) {
                    ctx.save();
                    ctx.translate(sx, sy);
                    ctx.rotate(tiltAngle);
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';

                    for (let ci = 0; ci < spec.cracks.length; ci++) {
                        const ck = spec.cracks[ci];
                        const projPts = [];
                        for (let pi = 0; pi < ck.pts.length; pi++) {
                            const p0 = ck.pts[pi];
                            const lon = wrapAnglePI(p0.lon + spinPhase);
                            const cosL = Math.cos(lon);
                            if (cosL <= -0.05) {
                                if (projPts.length > 0) projPts.push(null);
                                continue;
                            }
                            projPts.push({
                                x: Math.sin(lon) * Math.cos(p0.lat) * sr,
                                y: Math.sin(p0.lat) * sr,
                                vis: Math.min(1, Math.max(0, (cosL + 0.04) / 0.35))
                            });
                        }

                        // Pass A: wide glowing ember halo
                        ctx.strokeStyle = `rgba(255, 62, 12, ${(0.28 + intens * 0.45).toFixed(3)})`;
                        ctx.lineWidth = Math.max(1.4, sr * 0.14 * ck.widthMul);
                        ctx.beginPath();
                        let started = false;
                        for (let k = 0; k < projPts.length; k++) {
                            const pt = projPts[k];
                            if (!pt) { started = false; continue; }
                            if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
                            else ctx.lineTo(pt.x, pt.y);
                        }
                        ctx.stroke();

                        // Pass B: crisp molten orange-yellow core
                        ctx.strokeStyle = ck.hot
                            ? `rgba(255, 224, 112, ${(0.55 + intens * 0.42).toFixed(3)})`
                            : `rgba(255, 146, 28, ${(0.52 + intens * 0.40).toFixed(3)})`;
                        ctx.lineWidth = Math.max(0.75, sr * 0.055 * ck.widthMul);
                        ctx.stroke();
                    }
                    ctx.restore();
                } else {
                    // Small distant lava dot still shows unmistakable molten ember core
                    ctx.fillStyle = `rgba(255, 110, 24, ${(0.55 + intens * 0.35).toFixed(3)})`;
                    ctx.beginPath();
                    ctx.arc(sx, sy, sr * 0.62, 0, TWO_PI);
                    ctx.fill();
                }
            }

            ctx.restore();

            // Thermal volcanic aura outside rim for Lava Worlds
            if (isLava && sr >= 3.5) {
                const intens = spec.lava.intensity;
                const aura = ctx.createRadialGradient(sx, sy, sr * 0.86, sx, sy, sr * (1.28 + intens * 0.25));
                aura.addColorStop(0, `rgba(255, 92, 18, ${(0.26 + intens * 0.32).toFixed(3)})`);
                aura.addColorStop(1, 'rgba(255, 60, 0, 0)');
                ctx.fillStyle = aura;
                ctx.beginPath();
                ctx.arc(sx, sy, sr * (1.28 + intens * 0.25), 0, TWO_PI);
                ctx.fill();
            }
        }

        drawSpinAxisIndicator(ctx, node, sx, sy, sr) {
            const spec = node.surfaceSpec;
            if (!spec || node.isStar || sr < 5) return;

            const tiltAngle = -(spec.tiltRad || 0);
            const axisLen = sr * 1.52 + 5;

            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(tiltAngle);

            // Subtle dashed polar axis line
            ctx.strokeStyle = spec.isLocked
                ? 'rgba(255, 196, 82, 0.55)'
                : (spec.isRetrograde ? 'rgba(255, 118, 84, 0.68)' : 'rgba(0, 215, 255, 0.62)');
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 2.5]);
            ctx.beginPath();
            ctx.moveTo(0, -axisLen);
            ctx.lineTo(0, axisLen);
            ctx.stroke();
            ctx.setLineDash([]);

            // North pole dot
            ctx.fillStyle = spec.isLocked ? '#ffcc55' : (spec.isRetrograde ? '#ff7a59' : '#00d9ff');
            ctx.beginPath();
            ctx.arc(0, -axisLen, 2.0, 0, TWO_PI);
            ctx.fill();

            // Curved spin direction arrow near North pole (omitted if tidally locked)
            if (!spec.isLocked && spec.visOmega !== 0) {
                const arX = Math.max(5.5, Math.min(11, sr * 0.38));
                const arY = arX * 0.42;
                const poleY = -axisLen + 4;
                const dir = spec.isRetrograde ? -1 : 1;

                ctx.strokeStyle = spec.isRetrograde ? 'rgba(255, 130, 96, 0.88)' : 'rgba(0, 224, 255, 0.88)';
                ctx.lineWidth = 1.15;
                ctx.beginPath();
                ctx.ellipse(0, poleY, arX, arY, 0, Math.PI * 0.15, Math.PI * 0.85, false);
                ctx.stroke();

                // Tiny arrowhead indicating prograde (right) vs retrograde (left)
                const tipX = dir > 0 ? (arX * Math.cos(Math.PI * 0.15)) : (arX * Math.cos(Math.PI * 0.85));
                const tipY = poleY + arY * Math.sin(Math.PI * 0.15);
                ctx.beginPath();
                ctx.moveTo(tipX, tipY);
                ctx.lineTo(tipX - dir * 3.2, tipY - 1.5);
                ctx.moveTo(tipX, tipY);
                ctx.lineTo(tipX - dir * 2.2, tipY + 2.4);
                ctx.stroke();
            }

            ctx.restore();
        }

        // Large, human-readable top-right EXOBIOLOGY DNA helix + signal count pill (uniform with Exobiology & Cartography!)
        drawBodyBioBadge(ctx, sx, sy, sr, bioCnt, isHighBio, allBioDone, themeGreen, noFootBlock = false, nightSideOnly = false) {
            if (!bioCnt || bioCnt <= 0) return;
            const col = noFootBlock ? '#ff5a5f' : (allBioDone ? '#7fd8a4' : (nightSideOnly ? '#ffcc00' : (isHighBio ? '#ffd166' : themeGreen)));
            const bx = sx + Math.max(sr * 0.76, 8) + 6;
            const by = sy - Math.max(sr * 0.76, 8) - 6;
            const countTxt = noFootBlock ? `${bioCnt}✕` : (allBioDone ? '✓' : (nightSideOnly ? `${bioCnt}◐` : String(bioCnt)));

            ctx.save();
            ctx.font = 'bold 12px monospace';
            const numW = ctx.measureText(countTxt).width;
            const icoW = 13;
            const pillW = Math.max(30, icoW + numW + 10);
            const pillH = 19;
            const px = bx - 3;
            const py = by - pillH * 0.5;

            ctx.fillStyle = 'rgba(3, 10, 18, 0.94)';
            ctx.strokeStyle = col;
            ctx.lineWidth = isHighBio && !allBioDone ? 1.7 : 1.35;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(px, py, pillW, pillH, 3.5) : ctx.rect(px, py, pillW, pillH);
            ctx.fill();
            ctx.stroke();

            // Uniform DNA double-helix vector icon
            if (typeof window.drawEdMapIconOnCanvas === 'function') {
                window.drawEdMapIconOnCanvas(ctx, 'dna', px + 9.5, by + 0.3, 13.5, col);
            } else {
                const dx = px + 9.5, dy = by;
                ctx.strokeStyle = col;
                ctx.lineWidth = 1.35;
                ctx.beginPath();
                ctx.moveTo(dx - 3, dy - 5); ctx.bezierCurveTo(dx - 3, dy - 1, dx + 3, dy - 1, dx + 3, dy + 1);
                ctx.bezierCurveTo(dx + 3, dy + 3, dx - 3, dy + 3, dx - 3, dy + 5);
                ctx.stroke();
            }

            // Signal count directly beside the DNA helix
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(countTxt, px + icoW + 4.5, by + 0.5);
            ctx.restore();
        }

        // Mining Hotspot / Ring Reserve badge (shown when left dock MINE toggle is active)
        drawBodyMiningBadge(ctx, sx, sy, sr, body, hasBioBadge, hasScanBadge) {
            if (!body) return;
            const hs = Array.isArray(body.ringHotspots) ? body.ringHotspots : [];
            const rings = Array.isArray(body.rings) ? body.rings : [];
            const mineSig = Number(body.miningSignals || 0);
            const hasMetallicRing = rings.some(r => /metallic|icy|metalrich/i.test(String(r.ringClass || '')));
            if (hs.length === 0 && mineSig <= 0 && !hasMetallicRing) return;

            let label = '';
            if (hs.length > 0) {
                const totalHs = hs.reduce((s, h) => s + Number(h.count || 1), 0);
                label = `${totalHs}★`;
            } else if (mineSig > 0) {
                label = String(mineSig);
            } else {
                const rCls = rings.some(r => /metallic/i.test(String(r.ringClass || ''))) ? 'MET' : (rings.some(r => /icy/i.test(String(r.ringClass || ''))) ? 'ICY' : 'MR');
                label = rCls;
            }

            const col = hs.length > 0 ? '#ffd166' : '#e6b873';
            const bx = sx - Math.max(sr * 0.78, 8) - 6;
            const by = sy - Math.max(sr * 0.76, 8) - 6;

            ctx.save();
            ctx.font = 'bold 11px monospace';
            const tw = ctx.measureText(label).width;
            const icoW = 12;
            const pillW = Math.max(28, icoW + tw + 9);
            const pillH = 18;
            const px = bx - pillW + 3;
            const py = by - pillH * 0.5;

            ctx.fillStyle = 'rgba(20, 14, 4, 0.94)';
            ctx.strokeStyle = col;
            ctx.lineWidth = hs.length > 0 ? 1.5 : 1.15;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(px, py, pillW, pillH, 3) : ctx.rect(px, py, pillW, pillH);
            ctx.fill();
            ctx.stroke();

            if (typeof window.drawEdMapIconOnCanvas === 'function') {
                window.drawEdMapIconOnCanvas(ctx, 'mining', px + 8.5, by + 0.3, 12.5, col);
            }
            ctx.fillStyle = '#fff5d6';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, px + icoW + 4, by + 0.5);
            ctx.restore();
        }

        // Large, readable SCAN (needs DSS mapping) or DSS ✓ (already mapped) badge
        drawBodyScanBadge(ctx, sx, sy, sr, kind, hasBioBadge, themeOrange, themeCyan, nightSideBio = false) {
            if (!kind) return;
            const isNeed = kind === 'scan';
            const txt = isNeed ? (nightSideBio ? 'SCAN ◐' : 'SCAN') : (nightSideBio ? 'DSS ✓ ◐' : 'DSS ✓');
            const col = nightSideBio ? '#ffcc00' : (isNeed ? themeOrange : themeCyan);
            // Place cleanly bottom-right (or top-right if no BIO badge present) so badges never collide
            const bx = sx + Math.max(sr * 0.76, 8) + 6;
            const by = hasBioBadge
                ? (sy + Math.max(sr * 0.72, 7) + 4)
                : (sy - Math.max(sr * 0.76, 8) - 6);

            ctx.save();
            ctx.font = 'bold 11px monospace';
            const tw = ctx.measureText(txt).width;
            const pillW = tw + 10;
            const pillH = 17;
            const px = bx - 3;
            const py = by - pillH * 0.5;

            ctx.fillStyle = isNeed ? 'rgba(28, 12, 3, 0.94)' : 'rgba(3, 12, 22, 0.92)';
            ctx.strokeStyle = col;
            ctx.lineWidth = isNeed ? 1.5 : 1.2;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(px, py, pillW, pillH, 3) : ctx.rect(px, py, pillW, pillH);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = isNeed ? '#fff2dc' : '#dff8ff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(txt, px + pillW * 0.5, by + 0.5);
            ctx.restore();
        }

        drawMapBody(ctx, node, sx, sy, sr, rOut, z, themeOrange, themeCyan, themeGreen, themeRed) {
            const b = node.body;
            const isSel = node.key === this.selectedKey;
            const isHov = this.hoveredNode && this.hoveredNode.key === node.key;
            const isHl = this.highlightKeys.has(node.key);
            const seed = Number(node.bodyId || 1) + 1.37;

            if (rOut > 0) this.drawMapRingHalf(ctx, node, sx, sy, sr, rOut, 'back');

            if (node.isStar) {
                const rendered3dStar = window.EDPlanetRenderer
                    ? window.EDPlanetRenderer.drawStar3D(ctx, node, sx, sy, sr, this.spinClockSec, this.showSpin, isSel || isHov)
                    : false;
                if (!rendered3dStar) {
                const pal = node.palette;
                const glowR = sr * (pal.pulsar ? 2.2 : 1.75);
                const grad = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, glowR);
                if (pal.blackHole) {
                    grad.addColorStop(0, '#000000');
                    grad.addColorStop(0.54, '#000000');
                    grad.addColorStop(0.68, 'rgba(255, 148, 77, 0.88)');
                    grad.addColorStop(1, 'rgba(255, 148, 77, 0)');
                } else {
                    grad.addColorStop(0, pal.core);
                    grad.addColorStop(0.52, pal.glow);
                    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                }
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(sx, sy, glowR, 0, TWO_PI);
                ctx.fill();

                if (pal.pulsar) {
                    ctx.save();
                    ctx.strokeStyle = 'rgba(0, 230, 255, 0.6)';
                    ctx.lineWidth = Math.max(1, sr * 0.12);
                    ctx.beginPath();
                    ctx.moveTo(sx - sr * 0.35, sy - sr * 1.9);
                    ctx.lineTo(sx + sr * 0.35, sy + sr * 1.9);
                    ctx.stroke();
                    ctx.restore();
                }

                // Solar disc with subtle deterministic surface granulation
                const disc = ctx.createRadialGradient(sx - sr * 0.18, sy - sr * 0.18, sr * 0.08, sx, sy, sr);
                disc.addColorStop(0, pal.core);
                disc.addColorStop(0.75, pal.mid);
                disc.addColorStop(1, pal.glow);
                ctx.fillStyle = disc;
                ctx.beginPath();
                ctx.arc(sx, sy, sr, 0, TWO_PI);
                ctx.fill();

                if (!pal.blackHole && sr >= 14) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(sx, sy, sr * 0.96, 0, TWO_PI);
                    ctx.clip();
                    for (let k = 0; k < 14; k++) {
                        const ang = hashRand(seed + k * 2.3) * TWO_PI;
                        const rr = Math.sqrt(hashRand(seed + k * 5.7)) * sr * 0.85;
                        const spotR = sr * (0.08 + hashRand(seed + k * 9.1) * 0.18);
                        ctx.fillStyle = k % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(180,60,0,0.14)';
                        ctx.beginPath();
                        ctx.arc(sx + Math.cos(ang) * rr, sy + Math.sin(ang) * rr, spotR, 0, TWO_PI);
                        ctx.fill();
                    }
                    ctx.restore();
                }
                }
            } else {
                const pal = node.palette;
                // True 3D spherical procedural rendering in bright color-accurate Cartographics 2D mode
                const rendered3d = (window.EDPlanetRenderer && sr >= 3.0)
                    ? window.EDPlanetRenderer.drawPlanet3D(ctx, node, sx, sy, sr, this.spinClockSec, this.showSpin, -0.58, -0.24, 0.78, isSel || isHov, { mapStyle: true, flatLit: !this.showLighting })
                    : false;
                if (!rendered3d) {
                    this.drawPlanetSphereDetails(ctx, node, sx, sy, sr, -1.0, -0.32);
                    if (b.atmosphere && !/^(none|no atmosphere)$/i.test(String(b.atmosphere).trim())) {
                        const aRgb = pal.kind === 'ammonia' ? '255, 195, 110' : '90, 200, 255';
                        const hR = sr * 1.26 + 2;
                        const aGrad = ctx.createRadialGradient(sx, sy, sr * 0.90, sx, sy, hR);
                        aGrad.addColorStop(0, `rgba(${aRgb}, 0.40)`);
                        aGrad.addColorStop(0.6, `rgba(${aRgb}, 0.16)`);
                        aGrad.addColorStop(1, `rgba(${aRgb}, 0)`);
                        ctx.fillStyle = aGrad;
                        ctx.beginPath();
                        ctx.arc(sx, sy, hR, 0, TWO_PI);
                        ctx.fill();
                    }
                }

                // Classic Elite blue crescent indicator for LANDABLE bodies (airy in-game clearance + Settings -> MAP VISUALS tunable)
                const _landGapMul = getOrreryMapVisualCfg().landableGap;
                if (b.landable) {
                    const landGap = Math.max(3.0, Math.max(5.5, sr * 0.30) * _landGapMul);
                    ctx.save();
                    ctx.strokeStyle = b.hasAtmoLandable ? 'rgba(64, 210, 255, 0.88)' : 'rgba(132, 196, 255, 0.72)';
                    ctx.lineWidth = Math.max(1.5, Math.min(2.6, sr * 0.095));
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.arc(sx, sy, sr + landGap, Math.PI * 0.58, Math.PI * 1.42);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            if (rOut > 0) this.drawMapRingHalf(ctx, node, sx, sy, sr, rOut, 'front');
            if ((isSel || isHov) && !node.isStar) {
                this.drawSpinAxisIndicator(ctx, node, sx, sy, sr);
            }

            // Signal rings / badges
            const bioCnt = Number(b.bioSignals || 0);
            const hasCollision = Array.isArray(b.notable) && b.notable.some(x => x.type === 'COLLISION');
            const isHighVal = b.scanAdvice && (b.scanAdvice.isHighValueCarto || b.scanAdvice.highBio);

            const isHighBio = !!(b.scanAdvice && b.scanAdvice.highBio) || (bioCnt > 0 && Number(b.estBioValue || 0) >= 10000000);
            const allBioDone = !!(b.bioProgress && b.bioProgress.total > 0 && b.bioProgress.complete);
            const noFootMap = !node.isStar && !!b.landable && (b.disembarkBlocked !== undefined ? !!b.disembarkBlocked : Number(b.gravityG || 0) >= 2.7);
            const nightSideMap = !node.isStar && !!b.landable && !noFootMap && (b.nightSideRequired !== undefined ? !!b.nightSideRequired : Number(b.tempK || 0) > 800);
            const showBioNow = this.overlays.bio && bioCnt > 0 && sr >= 3.5;
            if (showBioNow) {
                this.drawBodyBioBadge(ctx, sx, sy, sr, bioCnt, isHighBio, allBioDone, themeGreen, noFootMap, nightSideMap);
            }
            let showScanNow = false;
            if (this.overlays.scan && !node.isStar && sr >= 6) {
                const nightBioScan = nightSideMap && bioCnt > 0 && !allBioDone;
                if (b.scanAdvice && b.scanAdvice.needsMap && !b.mappedByCmdr) {
                    this.drawBodyScanBadge(ctx, sx, sy, sr, 'scan', showBioNow, themeOrange, themeCyan, nightBioScan);
                    showScanNow = true;
                } else if (b.mappedByCmdr && (sr >= 8 || isSel || isHov)) {
                    this.drawBodyScanBadge(ctx, sx, sy, sr, 'dss', showBioNow, themeOrange, themeCyan, nightBioScan);
                    showScanNow = true;
                }
            }
            if (this.overlays.mining && !node.isStar && sr >= 5.5) {
                this.drawBodyMiningBadge(ctx, sx, sy, sr, b, showBioNow, showScanNow);
            }

            if (hasCollision) {
                const d = sr + 6;
                ctx.strokeStyle = themeRed;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(sx, sy - d);
                ctx.lineTo(sx + d, sy);
                ctx.lineTo(sx, sy + d);
                ctx.lineTo(sx - d, sy);
                ctx.closePath();
                ctx.stroke();
            }

            if (this.overlays.you && this.isPlayerAtNode(node)) {
                this.drawPlayerLocationPin(ctx, sx, sy, sr, themeCyan, themeGreen);
            }

            // Selection / hover / highlight bracket
            if (isSel || isHov || isHl) {
                const _lgm = getOrreryMapVisualCfg().landableGap;
                const landExt = (!node.isStar && b.landable) ? (sr + Math.max(3.0, Math.max(5.5, sr * 0.30) * _lgm)) : sr;
                const rBox = Math.max(landExt, rOut * 0.92) + 5;
                const col = isSel ? themeOrange : (isHl ? themeRed : themeCyan);
                ctx.strokeStyle = col;
                ctx.lineWidth = isSel ? 2 : 1.35;
                const len = Math.max(5, Math.min(9, rBox * 0.35));
                ctx.beginPath();
                ctx.moveTo(sx - rBox, sy - rBox + len);
                ctx.lineTo(sx - rBox, sy - rBox);
                ctx.lineTo(sx - rBox + len, sy - rBox);
                ctx.moveTo(sx + rBox - len, sy - rBox);
                ctx.lineTo(sx + rBox, sy - rBox);
                ctx.lineTo(sx + rBox, sy - rBox + len);
                ctx.moveTo(sx + rBox, sy + rBox - len);
                ctx.lineTo(sx + rBox, sy + rBox);
                ctx.lineTo(sx + rBox - len, sy + rBox);
                ctx.moveTo(sx - rBox + len, sy + rBox);
                ctx.lineTo(sx - rBox, sy + rBox);
                ctx.lineTo(sx - rBox, sy + rBox - len);
                ctx.stroke();
            }

            // Label (displays "BodyID [Name]" for named planets/moons!)
            if (this.showLabels || isSel || isHov || isHl) {
                const tags = [];
                const pcLow = String(b.planetClass || '').toLowerCase();
                if (pcLow.includes('earthlike')) tags.push('ELW');
                else if (pcLow.includes('water world')) tags.push('WW');
                else if (pcLow.includes('ammonia')) tags.push('AW');
                if (this.overlays.bio && bioCnt > 0) tags.push(`B:${bioCnt}`);

                const labelStr = tags.length > 0 ? `${node.displayLabel} [${tags.join(' ')}]` : node.displayLabel;
                const fSize = Math.max(11, Math.min(13.5, 11.5 * (0.72 + z * 0.34)));
                ctx.font = (isSel || isHov || node.isStar) ? `bold ${fSize.toFixed(0)}px monospace` : `${fSize.toFixed(0)}px monospace`;

                const role = node.mapRole || (node.isStar ? 'star' : (node.mapIsHorizSubMoon ? 'submoon' : (node.depth >= 2 ? 'moon' : 'planet')));
                if (role === 'submoon') {
                    // Horizontal sub-moons (e.g. 2 b a, 2 b b): center label cleanly below the body (above any vertical station/moon drop)
                    const ly = sy + Math.max(sr, rOut * 0.45) + 12;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    const tw = ctx.measureText(labelStr).width;
                    ctx.fillStyle = 'rgba(5, 8, 15, 0.88)';
                    ctx.fillRect(sx - tw * 0.5 - 3, ly - 6.5, tw + 6, 13);
                    ctx.fillStyle = isSel ? themeOrange : (bioCnt > 0 ? themeGreen : (isHighVal ? themeCyan : '#c8d8eb'));
                    ctx.fillText(labelStr, sx, ly);
                } else if (role === 'moon' && node.mapHasHorizSubs) {
                    // Vertical moon that branches horizontally to the right (sub-moons or horizontal station axis): place label cleanly on the LEFT
                    ctx.textAlign = 'right';
                    ctx.textBaseline = 'middle';
                    const _lgmL = getOrreryMapVisualCfg().landableGap;
                    const leftPad = (!node.isStar && b.landable) ? (sr + Math.max(3.0, Math.max(5.5, sr * 0.30) * _lgmL)) : sr;
                    const lx = sx - Math.max(leftPad, rOut * 0.85) - 7;
                    const tw = ctx.measureText(labelStr).width;
                    ctx.fillStyle = 'rgba(5, 8, 15, 0.84)';
                    ctx.fillRect(lx - tw - 2, sy - 6.5, tw + 4, 13);
                    ctx.fillStyle = isSel ? themeOrange : (bioCnt > 0 ? themeGreen : (isHighVal ? themeCyan : '#c8d8eb'));
                    ctx.fillText(labelStr, lx, sy);
                } else if (role === 'moon') {
                    // Standard vertical moons: place label neatly to the right
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'middle';
                    const lx = sx + Math.max(sr, rOut * 0.85) + 7;
                    const tw = ctx.measureText(labelStr).width;
                    ctx.fillStyle = 'rgba(5, 8, 15, 0.80)';
                    ctx.fillRect(lx - 2, sy - 6.5, tw + 4, 13);
                    ctx.fillStyle = isSel ? themeOrange : (bioCnt > 0 ? themeGreen : (isHighVal ? themeCyan : '#c8d8eb'));
                    ctx.fillText(labelStr, lx, sy);
                } else {
                    // Stars & ALL main-row planets (solo AND binary pairs!): centered cleanly below (masks vertical drop line behind pill, never collides with binary partners or top brackets!)
                    const ly = sy + Math.max(sr, rOut * 0.45) + 13;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    const tw = ctx.measureText(labelStr).width;
                    ctx.fillStyle = 'rgba(5, 8, 15, 0.88)';
                    ctx.fillRect(sx - tw * 0.5 - 3, ly - 6.5, tw + 6, 13);
                    ctx.fillStyle = isSel ? themeOrange : (node.isStar ? '#fff2d6' : (bioCnt > 0 ? themeGreen : (isHighVal ? themeCyan : '#dce6f2')));
                    ctx.fillText(labelStr, sx, ly);
                }
            }
        }

        // =====================================================================
        // TODO-029: 2D SYSTEM MAP STATIONS, OUTPOSTS, SETTLEMENTS & FLEET CARRIERS
        // =====================================================================
        getStationIconColor(iconKind, themeOrange, themeCyan) {
            const k = String(iconKind || '').toLowerCase();
            if (k === 'stronghold_carrier' || k === 'stronghold') return '#ff6e4a';
            if (k === 'fleet_carrier_decom') return '#ff6666';
            if (k === 'fleet_carrier' || k === 'squadron_carrier' || k === 'carrier') return '#c89eff';
            if (k === 'engineer_base' || k === 'engineer') return '#ffd166';
            if (k === 'megaship_dockable' || k === 'megaship') return '#ffca57';
            if (k === 'dredger') return '#ff9e57';
            if (k === 'megaship_nondockable') return '#c9a675';
            if (k === 'tourist_beacon' || k === 'beacon') return '#5cb8ff';
            if (k === 'installation') return '#7de8ff';
            if (k === 'surface_port' || k === 'surface' || k === 'settlement') return '#38d9ff';
            if (k === 'outpost') return '#f0b86e';
            if (k === 'asteroid_base') return '#e89c5a';
            return themeOrange;
        }

        drawStationVectorIcon(ctx, iconKind, x, y, sz, isHov, themeOrange, themeCyan) {
            const baseCol = this.getStationIconColor(iconKind, themeOrange, themeCyan);
            const col = isHov ? '#ffffff' : baseCol;
            const drawSize = Math.max(14, sz * 2.35);
            const bgFill = isHov ? 'rgba(18, 30, 48, 0.96)' : 'rgba(5, 10, 18, 0.90)';
            const ringCol = isHov ? '#ffffff' : 'rgba(255, 255, 255, 0.16)';

            if (typeof window.drawEdMapIconOnCanvas === 'function') {
                window.drawEdMapIconOnCanvas(ctx, iconKind, x, y, drawSize, col, bgFill, ringCol);
                return;
            }

            // Minimal fallback if hud_icons.js wasn't loaded
            ctx.save();
            ctx.translate(x, y);
            ctx.fillStyle = bgFill;
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, 0, sz, 0, TWO_PI);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        drawMapBodyStations(ctx, node, sx, sy, sr, rOut, z, visCfg, themeOrange, themeCyan, themeGreen = '#00ff66') {
            const axis = node.mapStationAxis;
            if (!axis || axis.count <= 0) return;
            const items = this.getAxisStationItemsForNode(node, visCfg);
            if (items.length === 0) return;

            const sz = Math.max(7.2, Math.min(11.5, 8.4 * Math.sqrt(Math.max(0.65, z))));
            const isDown = axis.dir === 'down';

            items.forEach((it, idx) => {
                const ix = isDown
                    ? sx
                    : (sx + ((axis.startX - node.mapX) + idx * axis.step) * z);
                const iy = isDown
                    ? (sy + ((axis.startY - node.mapY) + idx * axis.step) * z)
                    : sy;
                const isHov = this.hoveredStation && this.hoveredStation.key === it.key;

                this.drawStationVectorIcon(ctx, it.kind, ix, iy, sz * (node.isStar ? 1.04 : 0.98), isHov, themeOrange, themeCyan);

                if (it.badge) {
                    ctx.save();
                    ctx.font = 'bold 9.5px monospace';
                    ctx.fillStyle = isHov ? '#ffffff' : this.getStationIconColor(it.kind, themeOrange, themeCyan);
                    if (isDown) {
                        // On vertical drop axes: place badge neatly to the RIGHT so it never crosses the vertical axis line
                        ctx.textAlign = 'left';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(it.badge, ix + sz * 1.15 + 4, iy + 0.5);
                    } else {
                        // On horizontal axes (stars & vertical moons): place badge neatly centered BELOW the icon
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'top';
                        ctx.fillText(it.badge, ix, iy + sz * 1.22 + 3);
                    }
                    ctx.restore();
                }

                if (this.overlays.you && this.isPlayerAtStationItem(it, node)) {
                    const anc = this.resolvePlayerAnchor();
                    const badgePad = (isDown && it.badge) ? (ctx.measureText(it.badge).width + 10) : 0;
                    this.drawPlayerLocationPin(ctx, ix, iy, sz * 1.15, themeCyan, themeGreen, false, {
                        anchor: anc,
                        placement: isDown ? 'right' : 'top',
                        extraOffset: badgePad
                    });
                }

                const baseR = Math.max(13, sz + 6);
                const badgeExtraRight = (isDown && it.badge) ? Math.max(24, it.badge.length * 6.5 + 10) : 0;
                const badgeExtraDown = (!isDown && it.badge) ? 16 : 0;
                this.projectedStations.push({
                    key: it.key,
                    groupType: it.groupType || 'stations',
                    kind: it.kind,
                    isGroup: it.isGroup,
                    items: it.items,
                    totalCount: it.totalCount,
                    hostNode: node,
                    sx: ix,
                    sy: iy,
                    hitR: baseR,
                    boxMinX: ix - baseR,
                    boxMaxX: ix + baseR + badgeExtraRight,
                    boxMinY: iy - baseR,
                    boxMaxY: iy + baseR + badgeExtraDown
                });
            });
        }

        pickStationAt(mx, my) {
            if (this.viewMode !== 'map' || !this.hasAnyOrbitalOverlayEnabled() || !Array.isArray(this.projectedStations) || this.projectedStations.length === 0) {
                return null;
            }
            let best = null;
            let bestDist = Infinity;
            for (let i = 0; i < this.projectedStations.length; i++) {
                const ps = this.projectedStations[i];
                const d = Math.hypot(mx - ps.sx, my - ps.sy);
                const inBox = (mx >= ps.boxMinX && mx <= ps.boxMaxX && my >= ps.boxMinY && my <= ps.boxMaxY);
                if ((d <= ps.hitR || inBox) && d < bestDist) {
                    best = ps;
                    bestDist = d;
                }
            }
            return best;
        }

        // =====================================================================
        // RENDERER B: 3D KEPLERIAN ORRERY
        // =====================================================================
        renderFrame() {
            const ctx = this.ctx;
            if (!ctx) return;
            this.syncOverlayDefaultsForContext(false);

            if (window.EDPlanetRenderer) window.EDPlanetRenderer.beginFrame();

            ctx.save();
            ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            ctx.clearRect(0, 0, this.width, this.height);

            const tSec = this.simTimeMs / 1000;
            this.updateWorldPositions(tSec);
            const cam = this.buildCamera();
            const zoomFrac = this.distanceToZoomFrac(this.distance);

            const themeOrange = getThemeCssVar('--ed-orange', '#ff7100');
            const themeCyan = getThemeCssVar('--ed-highlight', '#00d1ff');
            const themeGreen = getThemeCssVar('--ed-green', '#00ff66');
            const themeRed = getThemeCssVar('--ed-red', '#ff3333');

            if (this.showGrid) {
                this.drawEclipticGrid(ctx, cam, themeCyan);
            }

            if (this.nodes.length === 0) {
                ctx.fillStyle = 'rgba(155, 176, 201, 0.72)';
                ctx.font = '12px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('AWAITING SYSTEM SCAN TELEMETRY', this.width * 0.5, this.height * 0.5);
                ctx.restore();
                return;
            }

            const drawList = [];
            this.projectedNodes = [];
            this.projectedBelts = [];
            const isTrue = this.scaleMode === 'true';

            // Prepare & draw 3D Asteroid Belts (holo ribbon + back particles behind star; front particles keyed by host star)
            const frontBeltsByStar = this.showBelts
                ? this.renderAsteroidBelts3DBackPass(ctx, cam, tSec, isTrue)
                : null;

            for (let i = 0; i < this.nodes.length; i++) {
                const n = this.nodes[i];
                if (n.isBarycenter) continue;
                const p = this.project(cam, n.worldPos[0], n.worldPos[1], n.worldPos[2]);
                if (!p) continue;
                if (p.sx < -160 || p.sx > this.width + 160 || p.sy < -160 || p.sy > this.height + 160) continue;

                let screenR;
                if (isTrue) {
                    const truePx = n.trueRadius * p.scale;
                    const minDot = n.isStar
                        ? (2.2 + zoomFrac * 2.4)
                        : (n.depth >= 2 ? (1.0 + zoomFrac * 1.3) : (1.4 + zoomFrac * 1.8));
                    screenR = Math.max(minDot, Math.min(320, truePx));
                } else {
                    // Pure perspective scaling with generous close-up caps (matches 3D rings 1:1 even at extreme close-up!)
                    const perspPx = n.visRadius * p.scale;
                    const minDot = n.isStar
                        ? (isCompactStellarRemnant(n.body?.starType) ? 2.2 : 3.0)
                        : (n.depth >= 2 ? 1.15 : 1.75);
                    const maxCap = n.isStar
                        ? (isCompactStellarRemnant(n.body?.starType) ? 140 : 340)
                        : (n.depth >= 2 ? 240 : 300);
                    screenR = Math.max(minDot, Math.min(maxCap, perspPx));
                }

                const item = { node: n, p, screenR };
                drawList.push(item);
                this.projectedNodes.push({
                    key: n.key,
                    node: n,
                    sx: p.sx,
                    sy: p.sy,
                    hitR: Math.max(10, screenR + 5),
                    z: p.z
                });
            }

            // Sort visible bodies back-to-front (largest z first, closest to camera last)
            drawList.sort((a, b) => b.p.z - a.p.z);

            // Partition 3D orbital line segments into exact depth slots between sorted bodies so
            // far orbital arcs disappear cleanly BEHIND stars/planets while near arcs pass cleanly IN FRONT!
            const orbitSlots = this.showOrbits
                ? this.buildDepthSortedOrbitSlots(cam, drawList, themeOrange, themeCyan, themeGreen, themeRed)
                : null;

            if (orbitSlots && orbitSlots[0].length > 0) {
                this.drawOrbitSlot(ctx, orbitSlots[0]);
            }

            for (let i = 0; i < drawList.length; i++) {
                const { node, p, screenR } = drawList[i];
                this.drawBody(ctx, cam, node, p, screenR, zoomFrac, themeOrange, themeCyan, themeGreen, themeRed);
                if (frontBeltsByStar && frontBeltsByStar.has(node.key)) {
                    const frontBundles = frontBeltsByStar.get(node.key);
                    for (let fb = 0; fb < frontBundles.length; fb++) {
                        this.drawBeltParticles3DList(ctx, frontBundles[fb].belt, frontBundles[fb].frontPts, frontBundles[fb].labelAnchor);
                    }
                }
                if (orbitSlots && orbitSlots[i + 1].length > 0) {
                    this.drawOrbitSlot(ctx, orbitSlots[i + 1]);
                }
            }

            this.drawCornerAxisGizmo3DAndScale(ctx, cam, themeCyan, themeOrange);

            if (this.statusEl) {
                const simDate = new Date(this.simTimeMs);
                const edYear = simDate.getUTCFullYear() + 1286;
                const tsTxt = `${edYear}-${String(simDate.getUTCMonth() + 1).padStart(2, '0')}-${String(simDate.getUTCDate()).padStart(2, '0')} ${String(simDate.getUTCHours()).padStart(2, '0')}:${String(simDate.getUTCMinutes()).padStart(2, '0')} UTC`;
                const speedTxt = this.timeScale === 1 ? 'LIVE' : (this.timeScale === 0 ? 'PAUSED' : `×${this.timeScale.toLocaleString()}`);
                const modeTxt = isTrue ? 'MODE: 1:1 SCALE' : 'MODE: COMPACT';
                this.statusEl.innerText = `${this.systemName.toUpperCase()} · ${modeTxt} · ${this.rawBodies.length} BODIES · ${speedTxt} · ${tsTxt}`;
            }

            ctx.restore();
        }

        drawEclipticGrid(ctx, cam) {
            const baseExtent = this.scaleMode === 'true'
                ? Math.max(40, this.distance * 1.45)
                : Math.max(this.maxOrreryExtent * 1.35, this.distance * 0.95);
            const rawStep = baseExtent / 8;
            const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(0.1, rawStep))));
            const norm = rawStep / pow10;
            const step = (norm < 2 ? 1 : (norm < 5 ? 2 : 5)) * pow10;
            this._lastGridStep = step;

            const halfLines = 9;
            const centerX = Math.round(this.target[0] / step) * step;
            const centerZ = Math.round(this.target[2] / step) * step;
            const gridY = this.target[1];
            const span = halfLines * step;

            ctx.lineWidth = 1;
            for (let i = -halfLines; i <= halfLines; i++) {
                const offset = i * step;
                const fade = 1 - (Math.abs(i) / (halfLines + 1.2));
                const alpha = (i === 0 ? 0.14 : 0.065) * fade;
                ctx.strokeStyle = i === 0 ? `rgba(0, 209, 255, ${alpha.toFixed(3)})` : `rgba(120, 165, 215, ${alpha.toFixed(3)})`;

                const a1 = this.project(cam, centerX - span, gridY, centerZ + offset);
                const a2 = this.project(cam, centerX + span, gridY, centerZ + offset);
                if (a1 && a2) {
                    ctx.beginPath();
                    ctx.moveTo(a1.sx, a1.sy);
                    ctx.lineTo(a2.sx, a2.sy);
                    ctx.stroke();
                }

                const b1 = this.project(cam, centerX + offset, gridY, centerZ - span);
                const b2 = this.project(cam, centerX + offset, gridY, centerZ + span);
                if (b1 && b2) {
                    ctx.beginPath();
                    ctx.moveTo(b1.sx, b1.sy);
                    ctx.lineTo(b2.sx, b2.sy);
                    ctx.stroke();
                }
            }
        }

        buildDepthSortedOrbitSlots(cam, drawList, themeOrange, themeCyan, themeGreen, themeRed) {
            const M = drawList.length;
            const slots = new Array(M + 1);
            for (let s = 0; s <= M; s++) slots[s] = [];

            const bodyZs = new Float64Array(M);
            const drawByNodeKey = new Map();
            for (let i = 0; i < M; i++) {
                bodyZs[i] = drawList[i].p.z;
                drawByNodeKey.set(drawList[i].node.key, drawList[i]);
            }

            // Binary search descending bodyZs: returns count of bodies strictly farther than zVal (0..M)
            const findSlot = (zVal) => {
                let lo = 0, hi = M;
                while (lo < hi) {
                    const mid = (lo + hi) >> 1;
                    if (bodyZs[mid] > zVal) lo = mid + 1;
                    else hi = mid;
                }
                return lo;
            };

            const isTrue = this.scaleMode === 'true';

            for (let i = 0; i < this.nodes.length; i++) {
                const n = this.nodes[i];
                if (!n.orbit || (!n.parentNode && n.visOrbitA <= 0)) continue;
                const r = isTrue ? (n.orbit.aM / this.trueScaleMetersPerUnit) : n.visOrbitA;
                if (r <= 0.05) continue;

                const px = n.parentNode ? n.parentNode.worldPos[0] : 0;
                const py = n.parentNode ? n.parentNode.worldPos[1] : 0;
                const pz = n.parentNode ? n.parentNode.worldPos[2] : 0;

                const isSel = n.key === this.selectedKey;
                const isHov = this.hoveredNode && this.hoveredNode.key === n.key;
                const isHl = this.highlightKeys.has(n.key);
                const isFocusChild = this.focusKey && n.parentNode && n.parentNode.key === this.focusKey;

                if (n.depth >= 2 && !isSel && !isHov && !isHl && !isFocusChild) {
                    const pCenter = this.project(cam, px, py, pz);
                    if (!pCenter || (r * pCenter.scale) < 6) continue;
                }

                const hasCollision = n.body && Array.isArray(n.body.notable) && n.body.notable.some(x => x.type === 'COLLISION');
                const adv = n.body && n.body.scanAdvice;

                let strokeStyle, lineWidth;
                if (isSel || isHl) {
                    strokeStyle = hasCollision ? themeRed : themeOrange;
                    lineWidth = 1.7;
                } else if (isHov) {
                    strokeStyle = themeCyan;
                    lineWidth = 1.4;
                } else if (hasCollision) {
                    strokeStyle = 'rgba(255, 51, 51, 0.58)';
                    lineWidth = 1.15;
                } else if (adv && (adv.needsMap || adv.highBio)) {
                    strokeStyle = adv.highBio ? 'rgba(0, 255, 102, 0.38)' : 'rgba(255, 165, 50, 0.40)';
                    lineWidth = 1;
                } else if (n.depth >= 2) {
                    strokeStyle = isFocusChild ? 'rgba(0, 209, 255, 0.48)' : 'rgba(130, 175, 220, 0.24)';
                    lineWidth = 0.9;
                } else {
                    strokeStyle = 'rgba(165, 195, 230, 0.28)';
                    lineWidth = 1;
                }

                const loop = n.orbit.unitLoop;
                const segs = n.orbit.segments;
                const ownDraw = drawByNodeKey.get(n.key) || null;
                const ownGuardR = ownDraw ? Math.max(4, ownDraw.screenR * 1.25) : 0;

                // Project all orbit vertices once
                const projPts = new Array(segs + 1);
                for (let s = 0; s <= segs; s++) {
                    projPts[s] = this.project(
                        cam,
                        px + loop[s * 3] * r,
                        py + loop[s * 3 + 1] * r,
                        pz + loop[s * 3 + 2] * r
                    );
                }

                // Group consecutive segments sharing the same depth slot into compact polyline runs
                let curSlot = -1;
                let curPts = null;
                for (let s = 0; s < segs; s++) {
                    const p0 = projPts[s];
                    const p1 = projPts[s + 1];
                    if (!p0 || !p1) {
                        curSlot = -1;
                        curPts = null;
                        continue;
                    }
                    let zMid = (p0.z + p1.z) * 0.5;
                    // Keep the planet's own disc cleanly on top of the exact point where it rides its own orbit
                    if (ownDraw) {
                        const mx = (p0.sx + p1.sx) * 0.5;
                        const my = (p0.sy + p1.sy) * 0.5;
                        if (Math.hypot(mx - ownDraw.p.sx, my - ownDraw.p.sy) <= ownGuardR) {
                            zMid = Math.max(zMid, ownDraw.p.z + 0.05);
                        }
                    }
                    const slotIdx = findSlot(zMid);
                    if (slotIdx !== curSlot || !curPts) {
                        curSlot = slotIdx;
                        curPts = [p0.sx, p0.sy, p1.sx, p1.sy];
                        slots[slotIdx].push({ strokeStyle, lineWidth, pts: curPts });
                    } else {
                        curPts.push(p1.sx, p1.sy);
                    }
                }
            }

            return slots;
        }

        drawOrbitSlot(ctx, runs) {
            if (!runs || runs.length === 0) return;
            for (let i = 0; i < runs.length; i++) {
                const run = runs[i];
                const pts = run.pts;
                if (!pts || pts.length < 4) continue;
                ctx.strokeStyle = run.strokeStyle;
                ctx.lineWidth = run.lineWidth;
                ctx.beginPath();
                ctx.moveTo(pts[0], pts[1]);
                for (let k = 2; k < pts.length; k += 2) {
                    ctx.lineTo(pts[k], pts[k + 1]);
                }
                ctx.stroke();
            }
        }

        drawBodyRings3DPass(ctx, cam, node, innerU, outerU, centerZ, isTrue, pass) {
            if (!innerU || !outerU || outerU <= innerU) return;
            const tilt = node.axialTiltRad || getAxialTiltRad(node.body);
            const inc = Number(node.body?.orbitalInclination || 0) * DEG2RAD;
            const totalTilt = Math.abs(tilt) > 0.005 ? tilt : inc;
            const ct = Math.cos(totalTilt), st = Math.sin(totalTilt);

            const wx = node.worldPos[0], wy = node.worldPos[1], wz = node.worldPos[2];
            const SEGS = 52;
            const layers = (Array.isArray(node.ringLayers) && node.ringLayers.length > 0)
                ? node.ringLayers
                : [{
                    u0: 0,
                    u1: 1,
                    innerRadM: node._rawRingInnerM || 1,
                    outerRadM: node._rawRingOuterM || 2,
                    density: 0.56,
                    palette: getPlanetaryRingPalette(node.body?.rings?.[0]?.ringClass),
                    subBands: []
                }];

            const spanU = outerU - innerU;
            const drawArcBand = (rIn, rOut, fillStyle, strokeOuter, strokeInner) => {
                const outerPts = [];
                const innerPts = [];
                const isFront = [];
                for (let i = 0; i < SEGS; i++) {
                    const ang = (i / SEGS) * TWO_PI;
                    const ca = Math.cos(ang), sa = Math.sin(ang);
                    const po = this.project(cam, wx + ca * rOut, wy + sa * rOut * st, wz + sa * rOut * ct);
                    const pi = this.project(cam, wx + ca * rIn, wy + sa * rIn * st, wz + sa * rIn * ct);
                    if (!po || !pi) return;
                    outerPts.push(po);
                    innerPts.push(pi);
                    isFront.push(((po.z + pi.z) * 0.5) < centerZ);
                }

                // Collect contiguous segment runs matching the requested pass ('back' vs 'front')
                const wantFront = pass === 'front';
                const segMatch = new Array(SEGS);
                for (let i = 0; i < SEGS; i++) {
                    const nxt = (i + 1) % SEGS;
                    const avgZ = (outerPts[i].z + outerPts[nxt].z + innerPts[i].z + innerPts[nxt].z) * 0.25;
                    segMatch[i] = wantFront ? (avgZ < centerZ) : (avgZ >= centerZ);
                }

                // Find start index where a run begins (prev is false, cur is true)
                let startIdx = -1;
                let anyTrue = false;
                let allTrue = true;
                for (let i = 0; i < SEGS; i++) {
                    if (segMatch[i]) anyTrue = true;
                    else allTrue = false;
                }
                if (!anyTrue) return;

                if (allTrue) {
                    ctx.beginPath();
                    for (let i = 0; i <= SEGS; i++) {
                        const pt = outerPts[i % SEGS];
                        if (i === 0) ctx.moveTo(pt.sx, pt.sy);
                        else ctx.lineTo(pt.sx, pt.sy);
                    }
                    for (let i = SEGS; i >= 0; i--) {
                        const pt = innerPts[i % SEGS];
                        ctx.lineTo(pt.sx, pt.sy);
                    }
                    ctx.closePath();
                    ctx.fillStyle = fillStyle;
                    ctx.fill('evenodd');
                    if (strokeOuter) {
                        ctx.strokeStyle = strokeOuter;
                        ctx.lineWidth = 0.8;
                        ctx.beginPath();
                        for (let i = 0; i <= SEGS; i++) {
                            const pt = outerPts[i % SEGS];
                            if (i === 0) ctx.moveTo(pt.sx, pt.sy);
                            else ctx.lineTo(pt.sx, pt.sy);
                        }
                        ctx.stroke();
                    }
                    return;
                }

                for (let i = 0; i < SEGS; i++) {
                    if (segMatch[i] && !segMatch[(i - 1 + SEGS) % SEGS]) {
                        startIdx = i;
                        break;
                    }
                }
                if (startIdx < 0) startIdx = 0;

                let visited = 0;
                let idx = startIdx;
                while (visited < SEGS) {
                    if (!segMatch[idx]) {
                        idx = (idx + 1) % SEGS;
                        visited++;
                        continue;
                    }
                    const runNodes = [idx];
                    while (visited < SEGS && segMatch[idx]) {
                        const nxt = (idx + 1) % SEGS;
                        runNodes.push(nxt);
                        idx = nxt;
                        visited++;
                    }
                    if (runNodes.length < 2) continue;

                    ctx.beginPath();
                    for (let k = 0; k < runNodes.length; k++) {
                        const pt = outerPts[runNodes[k]];
                        if (k === 0) ctx.moveTo(pt.sx, pt.sy);
                        else ctx.lineTo(pt.sx, pt.sy);
                    }
                    for (let k = runNodes.length - 1; k >= 0; k--) {
                        const pt = innerPts[runNodes[k]];
                        ctx.lineTo(pt.sx, pt.sy);
                    }
                    ctx.closePath();
                    ctx.fillStyle = fillStyle;
                    ctx.fill();

                    if (strokeOuter) {
                        ctx.strokeStyle = strokeOuter;
                        ctx.lineWidth = 0.8;
                        ctx.beginPath();
                        for (let k = 0; k < runNodes.length; k++) {
                            const pt = outerPts[runNodes[k]];
                            if (k === 0) ctx.moveTo(pt.sx, pt.sy);
                            else ctx.lineTo(pt.sx, pt.sy);
                        }
                        ctx.stroke();
                    }
                    if (strokeInner) {
                        ctx.strokeStyle = strokeInner;
                        ctx.lineWidth = 0.65;
                        ctx.beginPath();
                        for (let k = 0; k < runNodes.length; k++) {
                            const pt = innerPts[runNodes[k]];
                            if (k === 0) ctx.moveTo(pt.sx, pt.sy);
                            else ctx.lineTo(pt.sx, pt.sy);
                        }
                        ctx.stroke();
                    }
                }
            };

            ctx.save();
            for (let li = 0; li < layers.length; li++) {
                const ly = layers[li];
                const r0 = isTrue
                    ? (ly.innerRadM / this.trueScaleMetersPerUnit)
                    : (innerU + ly.u0 * spanU);
                const r1 = isTrue
                    ? (ly.outerRadM / this.trueScaleMetersPerUnit)
                    : (innerU + ly.u1 * spanU);
                if (!r1 || r1 <= r0) continue;

                const pal = ly.palette || getPlanetaryRingPalette(ly.ringClass);
                const [r, g, b] = pal.rgb;
                const [er, eg, eb] = pal.edgeRgb;
                const alpha = Math.max(0.14, Math.min(0.68, 0.12 + ly.density * 0.52));
                const edgeA = Math.min(0.78, alpha + 0.22);

                drawArcBand(
                    r0,
                    r1,
                    `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`,
                    `rgba(${er}, ${eg}, ${eb}, ${edgeA.toFixed(3)})`,
                    `rgba(${er}, ${eg}, ${eb}, ${(edgeA * 0.55).toFixed(3)})`
                );

                // Subtle sub-band striations on larger 3D rings
                const approxBandPx = (r1 - r0) * (cam.fovScale / Math.max(1, centerZ));
                if (approxBandPx >= 5 && Array.isArray(ly.subBands)) {
                    const rw = r1 - r0;
                    for (let si = 0; si < ly.subBands.length; si++) {
                        const sb = ly.subBands[si];
                        const sr0 = r0 + sb.f0 * rw;
                        const sr1 = r0 + sb.f1 * rw;
                        if (sr1 <= sr0) continue;
                        let subFill;
                        if (sb.alphaMul > 0) {
                            const [hr, hg, hb] = pal.hiRgb;
                            subFill = `rgba(${hr}, ${hg}, ${hb}, ${(sb.alphaMul * ly.density * 0.85).toFixed(3)})`;
                        } else {
                            subFill = `rgba(5, 8, 15, ${(Math.abs(sb.alphaMul) * 0.65).toFixed(3)})`;
                        }
                        drawArcBand(sr0, sr1, subFill, null, null);
                    }
                }
            }

            // Cast realistic cylindrical planet shadow across rings opposite the host star (skipped when Live Lighting is OFF)!
            if (this.showLighting && !node.isStar) {
                const { primaryStar: shadowStar } = this.findLightStarsForNode(node);
                if (shadowStar && shadowStar !== node) {
                    const sdx = wx - shadowStar.worldPos[0];
                    const sdy = wy - shadowStar.worldPos[1];
                    const sdz = wz - shadowStar.worldPos[2];
                    const sLen = Math.hypot(sdx, sdy, sdz);
                    if (sLen > 0.01) {
                        const ux = sdx / sLen, uy = sdy / sLen, uz = sdz / sLen;
                        const pRad = isTrue ? node.trueRadius : node.visRadius;
                        const rShadowIn = isTrue ? (layers[0].innerRadM / this.trueScaleMetersPerUnit) : innerU;
                        const rShadowOut = isTrue ? (layers[layers.length - 1].outerRadM / this.trueScaleMetersPerUnit) : outerU;
                        const wantFront = pass === 'front';

                        for (let i = 0; i < SEGS; i++) {
                            const nxt = (i + 1) % SEGS;
                            const a0 = (i / SEGS) * TWO_PI;
                            const a1 = (nxt / SEGS) * TWO_PI;
                            const aMid = (a0 + a1) * 0.5;
                            const rMid = (rShadowIn + rShadowOut) * 0.5;
                            const rx = Math.cos(aMid) * rMid;
                            const ry = Math.sin(aMid) * rMid * st;
                            const rz = Math.sin(aMid) * rMid * ct;

                            // Must lie behind planet relative to host star
                            const along = rx * ux + ry * uy + rz * uz;
                            if (along <= pRad * 0.25) continue;

                            // Perpendicular distance from anti-solar shadow axis
                            const pxRel = rx - ux * along;
                            const pyRel = ry - uy * along;
                            const pzRel = rz - uz * along;
                            const perp = Math.hypot(pxRel, pyRel, pzRel);
                            if (perp > pRad * 1.18) continue;

                            const po0 = this.project(cam, wx + Math.cos(a0) * rShadowOut, wy + Math.sin(a0) * rShadowOut * st, wz + Math.sin(a0) * rShadowOut * ct);
                            const pi0 = this.project(cam, wx + Math.cos(a0) * rShadowIn, wy + Math.sin(a0) * rShadowIn * st, wz + Math.sin(a0) * rShadowIn * ct);
                            const po1 = this.project(cam, wx + Math.cos(a1) * rShadowOut, wy + Math.sin(a1) * rShadowOut * st, wz + Math.sin(a1) * rShadowOut * ct);
                            const pi1 = this.project(cam, wx + Math.cos(a1) * rShadowIn, wy + Math.sin(a1) * rShadowIn * st, wz + Math.sin(a1) * rShadowIn * ct);
                            if (!po0 || !pi0 || !po1 || !pi1) continue;

                            const avgZ = (po0.z + po1.z + pi0.z + pi1.z) * 0.25;
                            if ((avgZ < centerZ) !== wantFront) continue;

                            const umbraF = perp <= pRad * 0.90 ? 1.0 : Math.max(0, 1.0 - (perp - pRad * 0.90) / (pRad * 0.28));
                            ctx.beginPath();
                            ctx.moveTo(po0.sx, po0.sy);
                            ctx.lineTo(po1.sx, po1.sy);
                            ctx.lineTo(pi1.sx, pi1.sy);
                            ctx.lineTo(pi0.sx, pi0.sy);
                            ctx.closePath();
                            ctx.fillStyle = `rgba(2, 4, 10, ${(0.72 * umbraF).toFixed(3)})`;
                            ctx.fill();
                        }
                    }
                }
            }
            ctx.restore();
        }

        renderAsteroidBelts3DBackPass(ctx, cam, tSec, isTrue) {
            const frontMap = new Map();
            const SEGMENTS = 72;
            const TICK_COUNT = 16;

            for (let ni = 0; ni < this.nodes.length; ni++) {
                const star = this.nodes[ni];
                if (!Array.isArray(star.belts) || star.belts.length === 0) continue;

                const px = star.worldPos[0];
                const py = star.worldPos[1];
                const pz = star.worldPos[2];
                const starProj = this.project(cam, px, py, pz);
                const starZ = starProj ? starProj.z : 1e9;

                for (let bi = 0; bi < star.belts.length; bi++) {
                    const belt = star.belts[bi];
                    const rIn = isTrue ? belt.trueInner : belt.visInner;
                    const rOut = isTrue ? belt.trueOuter : belt.visOuter;
                    if (!rOut || rOut <= 0.1 || rOut <= rIn) continue;

                    const approxOuterPx = starProj ? (rOut * starProj.scale) : 0;
                    if (starProj && approxOuterPx < 5) continue;

                    const pal = belt.palette || getBeltPalette(belt.ringClass);
                    const isHov = (this.selectedBeltKey === belt.key) || (this.hoveredBelt && this.hoveredBelt.key === belt.key);

                    // Project inner & outer boundary rings for Option 2 subtle holographic band
                    const outerPts = [];
                    const innerPts = [];
                    let validAll = true;
                    for (let s = 0; s < SEGMENTS; s++) {
                        const a = (s / SEGMENTS) * Math.PI * 2;
                        const ca = Math.cos(a);
                        const sa = Math.sin(a);
                        const po = this.project(cam, px + rOut * ca, py, pz + rOut * sa);
                        const pi = this.project(cam, px + rIn * ca, py, pz + rIn * sa);
                        if (!po || !pi) {
                            validAll = false;
                            break;
                        }
                        outerPts.push(po);
                        innerPts.push(pi);
                    }

                    // Store projected hit geometry for 3D hover picking
                    if (validAll && outerPts.length === SEGMENTS) {
                        this.projectedBelts.push({
                            mode: '3d',
                            belt,
                            outerPts,
                            innerPts,
                            z: starZ
                        });

                        ctx.save();

                        // 1. Translucent holographic annular band (evenodd cutout)
                        ctx.beginPath();
                        for (let s = 0; s < SEGMENTS; s++) {
                            if (s === 0) ctx.moveTo(outerPts[s].sx, outerPts[s].sy);
                            else ctx.lineTo(outerPts[s].sx, outerPts[s].sy);
                        }
                        ctx.closePath();
                        for (let s = SEGMENTS - 1; s >= 0; s--) {
                            if (s === SEGMENTS - 1) ctx.moveTo(innerPts[s].sx, innerPts[s].sy);
                            else ctx.lineTo(innerPts[s].sx, innerPts[s].sy);
                        }
                        ctx.closePath();
                        ctx.fillStyle = isHov ? pal.bandFillHover : pal.bandFill;
                        ctx.fill('evenodd');

                        // 2. Crisp thin inner & outer wireframe edges
                        ctx.strokeStyle = isHov ? pal.edgeStrokeHover : pal.edgeStroke;
                        ctx.lineWidth = isHov ? 1.35 : 0.8;
                        ctx.beginPath();
                        for (let s = 0; s < SEGMENTS; s++) {
                            if (s === 0) ctx.moveTo(outerPts[s].sx, outerPts[s].sy);
                            else ctx.lineTo(outerPts[s].sx, outerPts[s].sy);
                        }
                        ctx.closePath();
                        ctx.stroke();

                        ctx.beginPath();
                        for (let s = 0; s < SEGMENTS; s++) {
                            if (s === 0) ctx.moveTo(innerPts[s].sx, innerPts[s].sy);
                            else ctx.lineTo(innerPts[s].sx, innerPts[s].sy);
                        }
                        ctx.closePath();
                        ctx.stroke();

                        // 3. Subtle radial graduation ticks across the band (Option 2 accent)
                        if (approxOuterPx >= 26) {
                            ctx.strokeStyle = isHov ? pal.edgeStrokeHover : pal.tickStroke;
                            ctx.lineWidth = isHov ? 0.95 : 0.65;
                            ctx.beginPath();
                            const step = Math.floor(SEGMENTS / TICK_COUNT);
                            for (let s = 0; s < SEGMENTS; s += step) {
                                ctx.moveTo(innerPts[s].sx, innerPts[s].sy);
                                ctx.lineTo(outerPts[s].sx, outerPts[s].sy);
                            }
                            ctx.stroke();
                        }

                        ctx.restore();
                    }

                    // 4. Option 1 Volumetric Particulate Field (split behind vs in front of host star)
                    const bandW = rOut - rIn;
                    const yAmp = Math.max(0.25, Math.min(2.6, bandW * 0.24));
                    // Gentle Keplerian angular drift (smooth at 1x, lively on time warp)
                    const baseOmega = 0.0000012 / Math.pow(Math.max(1, rIn / 18), 1.25);
                    const driftBase = (tSec % 31557600) * baseOmega;

                    const backPts = [];
                    const frontPts = [];
                    const pts = belt.particles3d || [];

                    for (let k = 0; k < pts.length; k++) {
                        const pt = pts[k];
                        const r = rIn + pt.uRad * bandW;
                        const ang = pt.angle0 + driftBase * pt.speedMul;
                        const wx = px + r * Math.cos(ang);
                        const wy = py + pt.yOff * yAmp;
                        const wz = pz + r * Math.sin(ang);
                        const pr = this.project(cam, wx, wy, wz);
                        if (!pr) continue;
                        if (pr.sx < -40 || pr.sx > this.width + 40 || pr.sy < -40 || pr.sy > this.height + 40) continue;

                        const pxSize = Math.max(0.65, Math.min(4.2, pt.size * Math.min(1.55, Math.max(0.55, pr.scale * 0.24))));
                        const item = { sx: pr.sx, sy: pr.sy, r: pxSize, isChunk: pt.isChunk, shade: pt.shade, rot: pt.rot + ang * 0.4, glint: pt.glint, verts: pt.verts };
                        if (pr.z >= starZ) backPts.push(item);
                        else frontPts.push(item);
                    }

                    // Draw back half immediately (behind host star)
                    if (backPts.length > 0) {
                        this.drawBeltParticles3DList(ctx, belt, backPts, null);
                    }

                    // Pick an uncluttered label anchor on the rightmost/front edge of the outer ring
                    let labelAnchor = null;
                    if (this.showLabels && validAll && approxOuterPx >= 34) {
                        let bestPt = outerPts[0];
                        for (let s = 1; s < SEGMENTS; s++) {
                            if (outerPts[s].sx > bestPt.sx) bestPt = outerPts[s];
                        }
                        if (bestPt && bestPt.sx > 20 && bestPt.sx < this.width - 40 && bestPt.sy > 16 && bestPt.sy < this.height - 16) {
                            labelAnchor = { sx: bestPt.sx + 6, sy: bestPt.sy };
                        }
                    }

                    if (frontPts.length > 0 || labelAnchor) {
                        if (!frontMap.has(star.key)) frontMap.set(star.key, []);
                        frontMap.get(star.key).push({ belt, frontPts, labelAnchor });
                    }
                }
            }

            return frontMap;
        }

        drawBeltParticles3DList(ctx, belt, list, labelAnchor) {
            const pal = belt.palette || getBeltPalette(belt.ringClass);
            const isHov = (this.selectedBeltKey === belt.key) || (this.hoveredBelt && this.hoveredBelt.key === belt.key);
            ctx.save();

            for (let i = 0; i < list.length; i++) {
                const p = list[i];
                const r = isHov ? p.r * 1.15 : p.r;
                if (p.isChunk && r >= 1.15) {
                    ctx.save();
                    ctx.translate(p.sx, p.sy);
                    ctx.rotate(p.rot);
                    ctx.beginPath();
                    if (p.verts && p.verts.length >= 4) {
                        for (let k = 0; k < p.verts.length; k++) {
                            const vx = p.verts[k][0] * r, vy = p.verts[k][1] * r;
                            if (k === 0) ctx.moveTo(vx, vy);
                            else ctx.lineTo(vx, vy);
                        }
                    } else {
                        ctx.moveTo(-r, -r * 0.3); ctx.lineTo(-r * 0.2, -r * 0.92);
                        ctx.lineTo(r * 0.85, -r * 0.42); ctx.lineTo(r * 0.92, r * 0.48);
                        ctx.lineTo(r * 0.08, r * 0.88); ctx.lineTo(-r * 0.8, r * 0.48);
                    }
                    ctx.closePath();
                    ctx.fillStyle = p.shade > 0.62 ? pal.rockLit : (p.shade > 0.24 ? pal.rockMid : pal.rockDark);
                    ctx.fill();
                    if (r >= 1.9) {
                        ctx.strokeStyle = pal.rockLit;
                        ctx.globalAlpha = 0.40;
                        ctx.lineWidth = 0.6;
                        ctx.stroke();
                        ctx.globalAlpha = 1;
                    }
                    ctx.restore();
                    if (p.glint && r >= 1.65) {
                        ctx.fillStyle = '#ffffff';
                        ctx.globalAlpha = 0.68;
                        ctx.fillRect(p.sx - 0.5, p.sy - 0.5, 1.2, 1.2);
                        ctx.globalAlpha = 1;
                    }
                } else {
                    ctx.fillStyle = p.shade > 0.45 ? pal.dust : pal.rockMid;
                    ctx.fillRect(p.sx - r * 0.5, p.sy - r * 0.5, Math.max(0.85, r), Math.max(0.85, r));
                }
            }

            if (labelAnchor && this.showLabels) {
                ctx.font = `${isHov ? 'bold ' : ''}9.5px monospace`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = isHov ? pal.badgeColor : 'rgba(182, 198, 218, 0.62)';
                ctx.fillText(belt.shortLabel, labelAnchor.sx, labelAnchor.sy);
            }

            ctx.restore();
        }

        pointInPolygon2D(px, py, pts) {
            let inside = false;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                const xi = pts[i].sx, yi = pts[i].sy;
                const xj = pts[j].sx, yj = pts[j].sy;
                const intersect = ((yi > py) !== (yj > py)) &&
                    (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
                if (intersect) inside = !inside;
            }
            return inside;
        }

        pickBeltAt(mx, my) {
            if (!this.showBelts || !Array.isArray(this.projectedBelts) || this.projectedBelts.length === 0) return null;
            for (let i = 0; i < this.projectedBelts.length; i++) {
                const pb = this.projectedBelts[i];
                if (pb.mode === 'map') {
                    if (Math.abs(mx - pb.sx) <= pb.hw && Math.abs(my - pb.sy) <= pb.hh) {
                        return { belt: pb.belt, sx: mx, sy: my };
                    }
                } else if (pb.mode === '3d') {
                    const inOuter = this.pointInPolygon2D(mx, my, pb.outerPts);
                    if (inOuter) {
                        const inInner = this.pointInPolygon2D(mx, my, pb.innerPts);
                        if (!inInner) {
                            return { belt: pb.belt, sx: mx, sy: my };
                        }
                    }
                }
            }
            return null;
        }

        drawBody(ctx, cam, node, p, screenR, zoomFrac, themeOrange, themeCyan, themeGreen, themeRed) {
            const b = node.body;
            const isSel = node.key === this.selectedKey;
            const isHov = this.hoveredNode && this.hoveredNode.key === node.key;
            const isHl = this.highlightKeys.has(node.key);
            const isTrue = this.scaleMode === 'true';

            if ((isSel || isHov || Math.abs(node.worldPos[1] - this.target[1]) > 4) && this.showGrid) {
                const pGrid = this.project(cam, node.worldPos[0], this.target[1], node.worldPos[2]);
                if (pGrid && Math.abs(pGrid.sy - p.sy) > 4) {
                    ctx.save();
                    ctx.strokeStyle = isSel ? 'rgba(255, 113, 0, 0.45)' : 'rgba(0, 209, 255, 0.22)';
                    ctx.setLineDash([2, 3]);
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(p.sx, p.sy);
                    ctx.lineTo(pGrid.sx, pGrid.sy);
                    ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.fillStyle = isSel ? themeOrange : 'rgba(0, 209, 255, 0.45)';
                    ctx.fillRect(pGrid.sx - 1.5, pGrid.sy - 1.5, 3, 3);
                    ctx.restore();
                }
            }

            const rIn = isTrue ? node.trueRingInner : node.visRingInner;
            const rOut = isTrue ? node.trueRingOuter : node.visRingOuter;
            const drawRingsNow = rOut > 0 && (rOut * p.scale) > 1.8;
            if (drawRingsNow) {
                this.drawBodyRings3DPass(ctx, cam, node, rIn, rOut, p.z, isTrue, 'back');
            }

            if (node.isStar) {
                const rendered3dStar = (window.EDPlanetRenderer && screenR >= 4.0)
                    ? window.EDPlanetRenderer.drawStar3D(ctx, node, p.sx, p.sy, screenR, this.spinClockSec, this.showSpin, isSel || isHov || node.key === this.focusKey)
                    : false;
                if (!rendered3dStar) {
                    const pal = node.palette;
                    const glowR = screenR * (pal.pulsar ? 3.2 : 2.5);
                    const grad = ctx.createRadialGradient(p.sx, p.sy, screenR * 0.15, p.sx, p.sy, glowR);
                    if (pal.blackHole) {
                        grad.addColorStop(0, '#000000');
                        grad.addColorStop(0.45, '#000000');
                        grad.addColorStop(0.62, 'rgba(255, 148, 77, 0.78)');
                        grad.addColorStop(1, 'rgba(255, 148, 77, 0)');
                    } else {
                        grad.addColorStop(0, pal.core);
                        grad.addColorStop(0.38, pal.glow);
                        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    }
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy, glowR, 0, TWO_PI);
                    ctx.fill();

                    if (pal.pulsar) {
                        const rawSt = String(node.body?.starType || '').toUpperCase();
                        const isWd = rawSt.startsWith('D');
                        const jLen = Math.max(10, screenR * 3.4);
                        const jW = Math.max(3.2, screenR * 0.9);
                        ctx.save();
                        ctx.translate(p.sx, p.sy);
                        if (isWd) {
                            ctx.fillStyle = 'rgba(180, 232, 255, 0.55)';
                            ctx.beginPath();
                            ctx.ellipse(0, 0, Math.max(11, screenR * 3.8), Math.max(1.2, screenR * 0.2), 0, 0, TWO_PI);
                            ctx.fill();
                        }
                        ctx.rotate(-0.3);
                        for (const d of [-1, 1]) {
                            const cg = ctx.createLinearGradient(0, 0, 0, d * jLen);
                            cg.addColorStop(0, 'rgba(230, 252, 255, 0.85)');
                            cg.addColorStop(0.5, isWd ? 'rgba(150, 220, 255, 0.38)' : 'rgba(40, 215, 255, 0.48)');
                            cg.addColorStop(1, 'rgba(0, 180, 255, 0)');
                            ctx.fillStyle = cg;
                            ctx.beginPath();
                            ctx.moveTo(-1, 0);
                            ctx.lineTo(-jW, d * jLen);
                            ctx.lineTo(jW, d * jLen);
                            ctx.lineTo(1, 0);
                            ctx.closePath();
                            ctx.fill();
                        }
                        ctx.restore();
                    }

                    ctx.fillStyle = pal.core;
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy, screenR, 0, TWO_PI);
                    ctx.fill();
                }
            } else {
                // Find the actual host star + optional binary companion star for true 3D multi-star lighting
                const { primaryStar: hostStar, secondaryStar: compStar } = this.findLightStarsForNode(node);

                let lx3 = -0.78, ly3 = -0.22, lz3 = 0.58;
                let dPrimary = 1;
                if (hostStar) {
                    const dwx = hostStar.worldPos[0] - node.worldPos[0];
                    const dwy = hostStar.worldPos[1] - node.worldPos[1];
                    const dwz = hostStar.worldPos[2] - node.worldPos[2];
                    const dwLen = Math.hypot(dwx, dwy, dwz);
                    if (dwLen > 0.01) {
                        dPrimary = dwLen;
                        const ux = dwx / dwLen, uy = dwy / dwLen, uz = dwz / dwLen;
                        lx3 = ux * cam.rx + uy * cam.ry + uz * cam.rz;
                        ly3 = -(ux * cam.ux + uy * cam.uy + uz * cam.uz);
                        lz3 = -(ux * cam.fnx + uy * cam.fny + uz * cam.fnz);
                    }
                }

                let light2 = null;
                if (compStar && compStar !== hostStar) {
                    const sdx = compStar.worldPos[0] - node.worldPos[0];
                    const sdy = compStar.worldPos[1] - node.worldPos[1];
                    const sdz = compStar.worldPos[2] - node.worldPos[2];
                    const sLen = Math.hypot(sdx, sdy, sdz);
                    if (sLen > 0.01 && sLen < dPrimary * 4.5) {
                        const sux = sdx / sLen, suy = sdy / sLen, suz = sdz / sLen;
                        const ratioStr = Math.max(0.14, Math.min(0.42, (dPrimary / sLen) * 0.36));
                        light2 = {
                            lx: sux * cam.rx + suy * cam.ry + suz * cam.rz,
                            ly: -(sux * cam.ux + suy * cam.uy + suz * cam.uz),
                            lz: -(sux * cam.fnx + suy * cam.fny + suz * cam.fnz),
                            starType: compStar.body?.starType || 'G',
                            strength: ratioStr
                        };
                    }
                }

                const isPriority3d = isSel || isHov || node.key === this.focusKey;
                const rendered3d = (window.EDPlanetRenderer && screenR >= 3.2)
                    ? window.EDPlanetRenderer.drawPlanet3D(ctx, node, p.sx, p.sy, screenR, this.spinClockSec, this.showSpin, lx3, ly3, lz3, isPriority3d, {
                        hostStarType: hostStar?.body?.starType || 'G',
                        light2,
                        flatLit: !this.showLighting
                    })
                    : false;

                if (!rendered3d) {
                    if (screenR >= 2.3) {
                        this.drawPlanetSphereDetails(ctx, node, p.sx, p.sy, screenR, lx3, ly3);
                    } else {
                        const pal = node.palette;
                        ctx.fillStyle = pal.kind === 'lava' ? '#ff6a22' : pal.fill;
                        ctx.beginPath();
                        ctx.arc(p.sx, p.sy, screenR, 0, TWO_PI);
                        ctx.fill();
                    }
                }

                if (b.landable && screenR >= 2.2) {
                    const landGap3d = Math.max(1.8, Math.max(2.8, screenR * 0.20) * getOrreryMapVisualCfg().landableGap);
                    ctx.save();
                    ctx.strokeStyle = b.hasAtmoLandable ? 'rgba(64, 210, 255, 0.84)' : 'rgba(132, 196, 255, 0.60)';
                    ctx.lineWidth = Math.max(1.1, Math.min(2.0, screenR * 0.08));
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy, screenR + landGap3d, Math.PI * 0.58, Math.PI * 1.42);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            if (drawRingsNow) {
                this.drawBodyRings3DPass(ctx, cam, node, rIn, rOut, p.z, isTrue, 'front');
            }
            if ((isSel || isHov) && !node.isStar && screenR >= 5) {
                this.drawSpinAxisIndicator(ctx, node, p.sx, p.sy, screenR);
            }

            const bioCnt = Number(b.bioSignals || 0);
            const hasCollision = Array.isArray(b.notable) && b.notable.some(x => x.type === 'COLLISION');
            const isHighVal = b.scanAdvice && (b.scanAdvice.isHighValueCarto || b.scanAdvice.highBio);

            const isHighBio3d = !!(b.scanAdvice && b.scanAdvice.highBio) || (bioCnt > 0 && Number(b.estBioValue || 0) >= 10000000);
            const allBioDone3d = !!(b.bioProgress && b.bioProgress.total > 0 && b.bioProgress.complete);
            const noFoot3d = !node.isStar && !!b.landable && (b.disembarkBlocked !== undefined ? !!b.disembarkBlocked : Number(b.gravityG || 0) >= 2.7);
            const nightSide3d = !node.isStar && !!b.landable && !noFoot3d && (b.nightSideRequired !== undefined ? !!b.nightSideRequired : Number(b.tempK || 0) > 800);
            const showBio3d = this.overlays.bio && bioCnt > 0 && (screenR >= 2.2 || isSel || isHov);
            if (showBio3d) {
                this.drawBodyBioBadge(ctx, p.sx, p.sy, screenR, bioCnt, isHighBio3d, allBioDone3d, themeGreen, noFoot3d, nightSide3d);
            }
            let showScan3d = false;
            if (this.overlays.scan && !node.isStar && (screenR >= 4.5 || isSel || isHov)) {
                const nightBioScan3d = nightSide3d && bioCnt > 0 && !allBioDone3d;
                if (b.scanAdvice && b.scanAdvice.needsMap && !b.mappedByCmdr) {
                    this.drawBodyScanBadge(ctx, p.sx, p.sy, screenR, 'scan', showBio3d, themeOrange, themeCyan, nightBioScan3d);
                    showScan3d = true;
                } else if (b.mappedByCmdr && (screenR >= 7 || isSel || isHov)) {
                    this.drawBodyScanBadge(ctx, p.sx, p.sy, screenR, 'dss', showBio3d, themeOrange, themeCyan, nightBioScan3d);
                    showScan3d = true;
                }
            }
            if (this.overlays.mining && !node.isStar && (screenR >= 4.5 || isSel || isHov)) {
                this.drawBodyMiningBadge(ctx, p.sx, p.sy, screenR, b, showBio3d, showScan3d);
            }

            if (hasCollision) {
                const d = screenR + 5.5;
                ctx.strokeStyle = themeRed;
                ctx.lineWidth = 1.35;
                ctx.beginPath();
                ctx.moveTo(p.sx, p.sy - d);
                ctx.lineTo(p.sx + d, p.sy);
                ctx.lineTo(p.sx, p.sy + d);
                ctx.lineTo(p.sx - d, p.sy);
                ctx.closePath();
                ctx.stroke();
            }

            if (this.overlays.you && this.isPlayerAtNode(node)) {
                this.drawPlayerLocationPin(ctx, p.sx, p.sy, screenR, themeCyan, themeGreen, true);
            }

            if (isSel || isHov || isHl) {
                const rBox = Math.max(7, screenR + 6);
                const col = isSel ? themeOrange : (isHl ? themeRed : themeCyan);
                ctx.strokeStyle = col;
                ctx.lineWidth = isSel ? 1.7 : 1.25;
                const len = Math.max(4, Math.min(8, rBox * 0.42));
                ctx.beginPath();
                ctx.moveTo(p.sx - rBox, p.sy - rBox + len);
                ctx.lineTo(p.sx - rBox, p.sy - rBox);
                ctx.lineTo(p.sx - rBox + len, p.sy - rBox);
                ctx.moveTo(p.sx + rBox - len, p.sy - rBox);
                ctx.lineTo(p.sx + rBox, p.sy - rBox);
                ctx.lineTo(p.sx + rBox, p.sy - rBox + len);
                ctx.moveTo(p.sx + rBox, p.sy + rBox - len);
                ctx.lineTo(p.sx + rBox, p.sy + rBox);
                ctx.lineTo(p.sx + rBox - len, p.sy + rBox);
                ctx.moveTo(p.sx - rBox + len, p.sy + rBox);
                ctx.lineTo(p.sx - rBox, p.sy + rBox);
                ctx.lineTo(p.sx - rBox, p.sy + rBox - len);
                ctx.stroke();
            }

            const showThisLabel = isSel || isHov || isHl || (
                this.showLabels && (
                    node.isStar ||
                    (node.depth <= 1 && (zoomFrac >= 0.18 || bioCnt > 0 || isHighVal)) ||
                    (this.focusKey && node.parentNode && node.parentNode.key === this.focusKey && zoomFrac >= 0.25) ||
                    (zoomFrac >= 0.48 && (screenR >= 4.2 || bioCnt > 0 || isHighVal))
                )
            );

            if (showThisLabel) {
                const tags = [];
                const pcLow = String(b.planetClass || '').toLowerCase();
                if (pcLow.includes('earthlike')) tags.push('ELW');
                else if (pcLow.includes('water world')) tags.push('WW');
                else if (pcLow.includes('ammonia')) tags.push('AW');
                if (this.overlays.bio && bioCnt > 0) tags.push(`B:${bioCnt}`);

                const labelStr = tags.length > 0 ? `${node.displayLabel} [${tags.join(' ')}]` : node.displayLabel;
                ctx.font = (isSel || isHov) ? 'bold 12px monospace' : '11px monospace';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';

                const lx = p.sx + screenR + 6;
                const ly = p.sy;
                ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
                const tw = ctx.measureText(labelStr).width;
                ctx.fillRect(lx - 2, ly - 6.5, tw + 4, 13);

                ctx.fillStyle = isSel ? themeOrange : (bioCnt > 0 ? themeGreen : (isHighVal ? themeCyan : '#c8d8eb'));
                ctx.fillText(labelStr, lx, ly);
            }
        }

        // =====================================================================
        // PICKING / HOVER / CLICK (SHARED BY BOTH 3D ORRERY & 2D SYSTEM MAP)
        // =====================================================================
        pickNodeAt(mx, my) {
            let best = null;
            let bestDist = Infinity;
            for (let i = 0; i < this.projectedNodes.length; i++) {
                const pn = this.projectedNodes[i];
                const d = Math.hypot(mx - pn.sx, my - pn.sy);
                if (d <= pn.hitR && (d < bestDist || (Math.abs(d - bestDist) < 2 && pn.z < (best?.z ?? Infinity)))) {
                    best = pn;
                    bestDist = d;
                }
            }
            return best;
        }

        getSystemContextForCovas() {
            const sysLow = String(this.systemName || '').trim().toLowerCase();
            if (window.latestExplorerData && String(window.latestExplorerData.systemName || '').trim().toLowerCase() === sysLow) {
                return window.latestExplorerData;
            }
            if (window.explorerSelectedLedgerSysDetail && String(window.explorerSelectedLedgerSysDetail.systemName || '').trim().toLowerCase() === sysLow) {
                return window.explorerSelectedLedgerSysDetail;
            }
            const pStar = this.getPrimaryStarNode();
            return {
                systemName: this.systemName || 'UNKNOWN',
                starClass: pStar?.body?.starType || '',
                discoveredCount: this.rawBodies.length,
                bodyCount: this.rawBodies.length,
                bodies: this.rawBodies
            };
        }

        speakCurrentSystemCovas() {
            if (typeof window.speakSystemSummary === 'function') {
                window.speakSystemSummary(this.getSystemContextForCovas());
            }
        }

        speakPopupBodyCovas(bodyObj) {
            if (typeof window.speakBodySummary === 'function' && bodyObj) {
                window.speakBodySummary(bodyObj, this.getSystemContextForCovas());
            }
        }

        speakPopupStationCovas(stationOrGroup, hostBody = null) {
            if (!stationOrGroup) return;
            if (typeof window.speakStationSummary === 'function') {
                window.speakStationSummary(stationOrGroup, hostBody, this.getSystemContextForCovas());
                return;
            }
            const items = Array.isArray(stationOrGroup.items) ? stationOrGroup.items : [];
            const lead = items.length > 0 ? items[0] : stationOrGroup;
            const nm = lead?.name || 'selected facility';
            const cnt = Number(stationOrGroup.totalCount || items.length || 1);
            const msg = cnt > 1
                ? `Commander, ${cnt} facilities detected in ${this.systemName}.`
                : `Commander, ${nm} selected.`;
            if (typeof window.covasSpeakNow === 'function') window.covasSpeakNow(msg, 'info');
        }

        speakPopupBeltCovas(beltObj) {
            if (typeof window.speakBeltSummary === 'function' && beltObj) {
                window.speakBeltSummary(beltObj, beltObj.starNode?.body || null, this.getSystemContextForCovas());
            }
        }

        closeDetailPopup() {
            this.activePopup = null;
            this.selectedOrbitalKey = null;
            if (this.popupWrapEl) this.popupWrapEl.classList.remove('is-open');
            if (this.popupCardEl) this.popupCardEl.innerHTML = '';
            if (this.sysCovasDockEl) this.sysCovasDockEl.classList.remove('is-hidden');
            this.renderOrbitalFacilitiesBar();
        }

        renderFacilityRowHtml(st, kindHint, isFocused = false, covasList = null, rowOpts = null) {
            const opts = rowOpts || {};
            const resolveIcon = (s, fb) => (typeof window.inferStationIconType === 'function' ? window.inferStationIconType(s) : (s?.stationIcon || fb));
            const iconKind = resolveIcon(st, kindHint || 'coriolis');
            const col = this.getStationIconColor(iconKind, 'var(--ed-orange)', 'var(--ed-highlight)');
            const ico = typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg(iconKind, col, 14) : '';
            const isNonDock = !!(st.isNonDockable || iconKind === 'installation' || iconKind === 'dredger' || iconKind === 'megaship_nondockable' || iconKind === 'tourist_beacon');
            const padTxt = isNonDock ? 'Non-Dockable' : (st.pad && st.pad !== '?' ? `Pad ${st.pad}` : '');
            const distTxt = Number(st.distLS || 0) > 0 ? `${Number(st.distLS).toLocaleString()} ls` : '';
            const meta = [st.type || 'Facility', padTxt, distTxt].filter(Boolean).join(' · ');
            const ecoFac = [
                st.economy && st.economy !== '---' && st.economy !== 'Private Enterprise' ? st.economy : '',
                st.faction && st.faction !== '---' && st.faction !== 'Fleet Carrier' ? st.faction : ''
            ].filter(Boolean).join(' · ');
            const svcs = [];
            if (st.hasUC) svcs.push('UC');
            if (st.hasVista) svcs.push('VISTA');
            if (st.hasShipyard) svcs.push('SHIPYARD');
            if (st.hasOutfitting) svcs.push('OUTFIT');
            if (st.hasMarket) svcs.push('MARKET');
            if (st.hasRefuel) svcs.push('FUEL');
            if (st.hasRepair) svcs.push('REPAIR');
            if (st.hasRestock || st.hasRearm) svcs.push('RESTOCK');
            if (st.hasBlackMarket) svcs.push('BLACK MKT');
            const svcHtml = svcs.length > 0
                ? `<div style="color:var(--ed-green); font-size:9.5px; margin-top:2px;">${svcs.join(' · ')}</div>`
                : (st.fromLiveJournal ? `<div style="color:var(--ed-highlight); font-size:9.5px; margin-top:2px;">LIVE FSS SIGNAL</div>` : '');

            let facCovBtnHtml = '';
            if (Array.isArray(covasList)) {
                const idx = covasList.length;
                covasList.push(st);
                const audioIco = typeof window.edHudIcon === 'function' ? window.edHudIcon('audio', '', 'margin-right:0;') : '';
                facCovBtnHtml = `<button id="orreryFacCovasBtn_${this.mountId}_${idx}" data-covas-btn="1" data-fac-covas-idx="${idx}" type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9px; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:3px; font-weight:bold; flex-shrink:0;" title="COVAS Briefing: ${escHtml(st.name || 'Facility')}">${audioIco}<span>COVAS</span></button>`;
            }

            const numPrefix = (opts.numberIndex !== undefined && opts.numberIndex !== null)
                ? `<span style="color:#c89eff; font-size:10px; font-weight:bold; min-width:20px; flex-shrink:0;">#${opts.numberIndex}</span>`
                : '';

            return `
                <div class="ed-orrery-popup-fac-row ${isFocused ? 'is-focus' : ''}">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                        <span style="display:inline-flex; align-items:center; gap:5px; font-weight:bold; color:${col}; min-width:0;">
                            ${numPrefix}${ico}<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(st.name || 'Unknown Facility')}</span>
                        </span>
                        <span style="display:inline-flex; align-items:center; gap:4px; flex-shrink:0;">
                            ${facCovBtnHtml}
                        </span>
                    </div>
                    ${meta ? `<div style="color:#c8d6e5; font-size:10px;">${escHtml(meta)}</div>` : ''}
                    ${ecoFac ? `<div style="color:#8fa3bc; font-size:9.5px;">${escHtml(ecoFac)}</div>` : ''}
                    ${svcHtml}
                </div>
            `;
        }

        openOrbitalDetailPopup(orbitalHit, preserveLimits = false) {
            if (!orbitalHit || !this.popupWrapEl || !this.popupCardEl) return;
            const prevBodyEl = this.popupCardEl.querySelector('.ed-orrery-popup-body');
            const prevScrollTop = (preserveLimits && prevBodyEl) ? prevBodyEl.scrollTop : 0;
            if (!preserveLimits) {
                this.popupFocusCarrierLimit = 25;
            }
            this.selectedOrbitalKey = orbitalHit.key;
            this.activePopup = { type: 'orbital', orbitalHit };
            if (this.tooltipEl) this.tooltipEl.style.display = 'none';
            if (this.sysCovasDockEl) this.sysCovasDockEl.classList.add('is-hidden');
            this.renderOrbitalFacilitiesBar();

            const covasStyle = window.ED_HDR_COVAS_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
            const audioIco = typeof window.edHudIcon === 'function' ? window.edHudIcon('audio', '', 'margin-right:0;') : '';
            const facCovasItems = [];
            const kv = (k, v, col = '') => `<div class="ed-orrery-popup-kv"><span class="ed-orrery-popup-kv-k">${escHtml(k)}</span><span class="ed-orrery-popup-kv-v"${col ? ` style="color:${col};"` : ''}>${escHtml(v)}</span></div>`;

            const focusItems = Array.isArray(orbitalHit.items) ? orbitalHit.items : [];
            const focusTotal = Number(orbitalHit.totalCount || focusItems.length || 0);
            const focusGrpType = String(orbitalHit.groupType || '').toLowerCase();
            const isFocusCarr = focusGrpType === 'carriers';
            const isFocusShc = focusGrpType === 'strongholds';
            const isFocusGroup = !!(orbitalHit.isGroup || focusItems.length > 1 || focusTotal > 1 || (isFocusCarr && focusItems.length === 0));
            const leadStn = focusItems.length > 0 ? focusItems[0] : null;
            const leadKind = leadStn
                ? (typeof window.inferStationIconType === 'function' ? window.inferStationIconType(leadStn) : (orbitalHit.kind || 'coriolis'))
                : (orbitalHit.kind || 'coriolis');
            const stnCol = this.getStationIconColor(leadKind, 'var(--ed-orange)', 'var(--ed-highlight)');
            const stnIco = typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg(leadKind, stnCol, 15) : '';
            const isNonDock = !!(leadStn && (leadStn.isNonDockable || ['installation', 'dredger', 'megaship_nondockable', 'tourist_beacon'].includes(leadKind)));

            const grpLabelMap = {
                carriers: `Fleet Carriers (${focusTotal})`,
                strongholds: `Stronghold Carriers (${focusTotal})`,
                megaships: `Megaships & Dredgers (${focusTotal})`,
                installations: `Space Installations (${focusTotal})`,
                beacons: `Tourist Beacons (${focusTotal})`,
                starports: `Orbital Starports (${focusTotal})`,
                outposts: `Orbital Stations & Outposts (${focusTotal})`,
                stations: `Orbital Stations (${focusTotal})`
            };

            let hdrTitleHtml = '';
            let hdrSubText = '';
            let hdrCovasTitle = '';
            const pills = [];

            if (isFocusCarr) {
                const carrTitle = focusTotal > 1 ? `Fleet Carriers (${focusTotal})` : (leadStn?.name || 'Fleet Carrier');
                hdrTitleHtml = `<span style="display:inline-flex; align-items:center; gap:5px;">${stnIco}<span style="overflow:hidden; text-overflow:ellipsis;">${escHtml(carrTitle)}</span></span>`;
                hdrSubText = `In ${this.systemName}`;
                hdrCovasTitle = `COVAS Briefing: ${carrTitle}`;
                if (focusTotal === 1 && leadStn?.pad) {
                    pills.push(`<span class="ed-orrery-popup-pill" style="color:#c89eff; border-color:rgba(200,158,255,0.45);">PAD ${escHtml(leadStn.pad)}</span>`);
                }
            } else if (isFocusGroup || !leadStn) {
                const grpLabel = grpLabelMap[focusGrpType] || `Orbital Facilities (${focusTotal})`;
                hdrTitleHtml = `<span style="display:inline-flex; align-items:center; gap:5px;">${stnIco}<span>${escHtml(grpLabel)}</span></span>`;
                hdrSubText = `In ${this.systemName}`;
                hdrCovasTitle = `COVAS Briefing: ${grpLabel}`;
            } else {
                hdrTitleHtml = `<span style="display:inline-flex; align-items:center; gap:5px;">${stnIco}<span style="overflow:hidden; text-overflow:ellipsis;">${escHtml(leadStn.name || 'Facility')}</span></span>`;
                hdrSubText = `${leadStn.type || 'Orbital Facility'} · ${this.systemName}`;
                hdrCovasTitle = `COVAS Briefing: ${leadStn.name || 'Facility'}`;

                if (isNonDock) pills.push(`<span class="ed-orrery-popup-pill" style="color:#7de8ff; border-color:rgba(125,232,255,0.45);">NON-DOCKABLE</span>`);
                else if (isFocusShc) pills.push(`<span class="ed-orrery-popup-pill" style="color:#ff6e4a; border-color:rgba(255,110,74,0.55);">POWERPLAY 2.0 STRONGHOLD</span>`);
                else if (leadStn.pad && leadStn.pad !== '?') pills.push(`<span class="ed-orrery-popup-pill" style="color:var(--ed-orange); border-color:color-mix(in srgb, var(--ed-orange) 45%, transparent);">PAD ${escHtml(leadStn.pad)}</span>`);
            }

            let bodyContentHtml = '';
            if (!isFocusGroup && !isFocusCarr && leadStn) {
                const fRows = [];
                fRows.push(kv('Type', leadStn.type || 'Orbital Facility', stnCol));
                fRows.push(kv('Docking', isNonDock ? 'Non-Dockable' : (leadStn.pad && leadStn.pad !== '?' ? `Pad ${leadStn.pad}` : 'Dockable')));
                if (Number(leadStn.distLS || 0) > 0) fRows.push(kv('Arrival Dist', `${Number(leadStn.distLS).toLocaleString()} ls`));
                if (leadStn.economy && leadStn.economy !== '---') fRows.push(kv('Economy', leadStn.economy));
                if (leadStn.faction && leadStn.faction !== '---') fRows.push(kv('Faction', leadStn.faction));
                fRows.push(kv('System', this.systemName, 'var(--ed-highlight)'));

                const svcs = [];
                if (leadStn.hasUC) svcs.push('UNIVERSAL CARTOGRAPHICS');
                if (leadStn.hasVista) svcs.push('VISTA GENOMICS');
                if (leadStn.hasShipyard) svcs.push('SHIPYARD');
                if (leadStn.hasOutfitting) svcs.push('OUTFITTING');
                if (leadStn.hasMarket) svcs.push('MARKET');
                if (leadStn.hasRefuel) svcs.push('REFUEL');
                if (leadStn.hasRepair) svcs.push('REPAIR');
                if (leadStn.hasRestock || leadStn.hasRearm) svcs.push('RESTOCK');
                if (leadStn.hasBlackMarket) svcs.push('BLACK MARKET');

                const svcBlock = svcs.length > 0
                    ? `<div class="ed-orrery-popup-sec">
                           <div class="ed-orrery-popup-sec-title" style="color:var(--ed-green);">FACILITY SERVICES</div>
                           <div style="display:flex; flex-wrap:wrap; gap:4px;">${svcs.map(sv => `<span class="ed-orrery-popup-pill" style="color:var(--ed-green); border-color:rgba(0,255,102,0.40);">${sv}</span>`).join('')}</div>
                       </div>`
                    : (leadStn.fromLiveJournal
                        ? `<div class="ed-orrery-popup-sec"><div style="color:#8fcce8; font-size:10px;">Detected via live FSS scanner${isNonDock ? ' (non-dockable orbital point of interest)' : ''}.</div></div>`
                        : '');

                bodyContentHtml = `
                    <div class="ed-orrery-popup-sec">
                        <div class="ed-orrery-popup-sec-title" style="color:${stnCol};">FACILITY TELEMETRY</div>
                        <div class="ed-orrery-popup-kv-grid">${fRows.join('')}</div>
                    </div>
                    ${svcBlock}
                `;
            } else {
                const fLim = Math.max(15, Number(this.popupFocusCarrierLimit || 15));
                const shownFocus = focusItems.slice(0, fLim);
                const rowsHtml = shownFocus.map((s, idx) => this.renderFacilityRowHtml(
                    s,
                    orbitalHit.kind,
                    false,
                    facCovasItems,
                    { numberIndex: isFocusCarr ? (idx + 1) : null }
                )).join('');

                const remNamed = Math.max(0, focusItems.length - shownFocus.length);
                const remUnnamed = Math.max(0, focusTotal - focusItems.length);
                let moreHtml = '';
                if (remNamed > 0) {
                    const nextStep = Math.min(25, remNamed);
                    moreHtml = `
                        <div style="display:flex; align-items:center; gap:6px; margin-top:5px;">
                            <button type="button" data-popup-act="show-more-focus" class="ed-orrery-tool-btn" style="flex:1; color:#c89eff; border-color:rgba(200,158,255,0.45) !important;">▼ SHOW MORE (+${nextStep})</button>
                            ${remNamed > nextStep ? `<button type="button" data-popup-act="show-all-focus" class="ed-orrery-tool-btn" style="color:var(--ed-highlight); border-color:rgba(0,209,255,0.45) !important;">SHOW ALL (${focusItems.length})</button>` : ''}
                        </div>
                    `;
                } else if (remUnnamed > 0) {
                    moreHtml = `<div style="color:#c89eff; font-size:10px; padding:4px 6px; margin-top:4px; background:rgba(200,158,255,0.08); border:1px dashed rgba(200,158,255,0.30);">${remUnnamed} unindexed Fleet Carrier${remUnnamed === 1 ? '' : 's'} reported by EDSM (FSS / Nav Beacon scan adds live callsigns).</div>`;
                }

                const secTitleMap = {
                    carriers: `FLEET CARRIERS IN ${this.systemName.toUpperCase()} (${focusTotal})`,
                    strongholds: `STRONGHOLD CARRIERS (${focusTotal})`,
                    megaships: `MEGASHIPS & DREDGERS (${focusTotal})`,
                    installations: `SPACE INSTALLATIONS (${focusTotal})`,
                    beacons: `TOURIST BEACONS (${focusTotal})`,
                    stations: `ORBITAL STATIONS (${focusTotal})`
                };
                bodyContentHtml = `
                    <div class="ed-orrery-popup-sec">
                        <div class="ed-orrery-popup-sec-title" style="color:${stnCol};">${escHtml(secTitleMap[focusGrpType] || `ORBITAL FACILITIES (${focusTotal})`)}</div>
                        ${rowsHtml}
                        ${moreHtml}
                    </div>
                `;
            }

            this.popupCardEl.innerHTML = `
                <div class="ed-orrery-popup-hdr">
                    <div style="min-width:0;">
                        <div style="font-size:13px; font-weight:bold; color:${stnCol}; letter-spacing:0.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${hdrTitleHtml}</div>
                        <div style="font-size:10.5px; color:#b8cde4; margin-top:1px;">${escHtml(hdrSubText)}</div>
                        ${pills.length ? `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;">${pills.join('')}</div>` : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                        <button id="orreryPopupCovasBtn_${this.mountId}" data-covas-btn="1" data-popup-act="covas-primary" type="button" class="btn btn-outline btn-small" style="${covasStyle}" title="${escHtml(hdrCovasTitle)}">${audioIco}<span>COVAS</span></button>
                        <button data-popup-act="close" type="button" class="ed-orrery-tool-btn" style="color:#ff8a8a; border-color:rgba(255,90,90,0.40) !important;" title="Close Popup (Esc)">✕</button>
                    </div>
                </div>
                <div class="ed-orrery-popup-body">
                    ${bodyContentHtml}
                </div>
            `;

            const covBtn = this.popupCardEl.querySelector('[data-popup-act="covas-primary"]');
            if (covBtn) {
                covBtn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    this.speakPopupStationCovas(orbitalHit, null);
                });
            }
            this.popupCardEl.querySelectorAll('[data-fac-covas-idx]').forEach(btn => {
                btn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const idx = Number(btn.dataset.facCovasIdx);
                    const facObj = facCovasItems[idx];
                    if (facObj) this.speakPopupStationCovas(facObj, null);
                });
            });
            const smFocus = this.popupCardEl.querySelector('[data-popup-act="show-more-focus"]');
            if (smFocus) smFocus.addEventListener('click', () => {
                this.popupFocusCarrierLimit = Number(this.popupFocusCarrierLimit || 15) + 25;
                this.openOrbitalDetailPopup(orbitalHit, true);
            });
            const saFocus = this.popupCardEl.querySelector('[data-popup-act="show-all-focus"]');
            if (saFocus) saFocus.addEventListener('click', () => {
                this.popupFocusCarrierLimit = Math.max(9999, focusItems.length);
                this.openOrbitalDetailPopup(orbitalHit, true);
            });
            const clsBtn = this.popupCardEl.querySelector('[data-popup-act="close"]');
            if (clsBtn) clsBtn.addEventListener('click', () => this.closeDetailPopup());

            this.popupWrapEl.classList.add('is-open');
            if (preserveLimits && prevScrollTop > 0) {
                const newBodyEl = this.popupCardEl.querySelector('.ed-orrery-popup-body');
                if (newBodyEl) newBodyEl.scrollTop = prevScrollTop;
            }
        }

        openBodyDetailPopup(node, focusStationHit = null, preserveLimits = false) {
            if (!node || !node.body || !this.popupWrapEl || !this.popupCardEl) return;
            const prevBodyEl = this.popupCardEl.querySelector('.ed-orrery-popup-body');
            const prevScrollTop = (preserveLimits && prevBodyEl) ? prevBodyEl.scrollTop : 0;
            if (!preserveLimits) {
                this.popupFocusCarrierLimit = 25;
            }
            if (this.selectedOrbitalKey) {
                this.selectedOrbitalKey = null;
                this.renderOrbitalFacilitiesBar();
            }
            this.activePopup = { type: 'body', node, focusStationHit };
            if (this.tooltipEl) this.tooltipEl.style.display = 'none';
            if (this.sysCovasDockEl) this.sysCovasDockEl.classList.add('is-hidden');

            const b = node.body;
            const bk = this.stationMapByNodeKey.get(node.key) || { engineers: [], surface: [] };
            const typeStr = node.isStar ? `Class ${b.starType || '?'} Star` : (b.planetClass || 'Planet');
            const covasStyle = window.ED_HDR_COVAS_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
            const audioIco = typeof window.edHudIcon === 'function' ? window.edHudIcon('audio', '', 'margin-right:0;') : '';
            const facCovasItems = [];
            const kv = (k, v, col = '') => `<div class="ed-orrery-popup-kv"><span class="ed-orrery-popup-kv-k">${escHtml(k)}</span><span class="ed-orrery-popup-kv-v"${col ? ` style="color:${col};"` : ''}>${escHtml(v)}</span></div>`;

            const rawShortTitle = node._rawShort || getRawShortBodyName(b, this.systemName);
            const isNamedBody = !node.isStar && !isProceduralBodyDesignation(rawShortTitle);
            const bodyFullTitle = isNamedBody
                ? (node.orbitalDesig ? `${b.name || rawShortTitle} (${node.orbitalDesig})` : (b.name || rawShortTitle))
                : (b.name && b.name.toLowerCase() !== String(node.displayLabel).toLowerCase()
                    ? b.name
                    : `${this.systemName} ${node.displayLabel}`);

            const focusItems = Array.isArray(focusStationHit?.items) ? focusStationHit.items : [];
            const focusTotal = Number(focusStationHit?.totalCount || focusItems.length || 0);
            const hasStationFocus = !!(focusStationHit && (focusItems.length > 0 || focusTotal > 0));

            // =================================================================
            // MODE A: PLANETARY SURFACE / ENGINEER BASE POPUP (100% verified host body)
            // =================================================================
            if (hasStationFocus) {
                const focusGrpType = String(focusStationHit?.groupType || '').toLowerCase();
                const isFocusEng = focusGrpType === 'engineers';
                const isFocusGroup = !!(focusStationHit.isGroup || focusItems.length > 1 || focusTotal > 1);
                const leadStn = focusItems.length > 0 ? focusItems[0] : null;
                const leadKind = leadStn
                    ? (typeof window.inferStationIconType === 'function' ? window.inferStationIconType(leadStn) : (focusStationHit.kind || 'surface_port'))
                    : (focusStationHit.kind || 'surface_port');
                const stnCol = this.getStationIconColor(leadKind, 'var(--ed-orange)', 'var(--ed-highlight)');
                const stnIco = typeof window.edMapIconSvg === 'function' ? window.edMapIconSvg(leadKind, stnCol, 15) : '';

                let hdrTitleHtml = '';
                let hdrSubText = '';
                let hdrCovasTitle = '';
                const pills = [];

                if (isFocusGroup || !leadStn) {
                    const grpLabel = isFocusEng
                        ? `Engineer Bases (${focusTotal})`
                        : (focusGrpType === 'sites' ? `Planetary Sites (${focusTotal})` : `Surface Sites (${focusTotal})`);
                    hdrTitleHtml = `<span style="display:inline-flex; align-items:center; gap:5px;">${stnIco}<span>${escHtml(grpLabel)}</span></span>`;
                    hdrSubText = `On ${bodyFullTitle}`;
                    hdrCovasTitle = `COVAS Briefing: ${grpLabel}`;
                } else {
                    hdrTitleHtml = `<span style="display:inline-flex; align-items:center; gap:5px;">${stnIco}<span style="overflow:hidden; text-overflow:ellipsis;">${escHtml(leadStn.name || 'Surface Site')}</span></span>`;
                    hdrSubText = `${leadStn.type || 'Planetary Facility'} · On ${bodyFullTitle}`;
                    hdrCovasTitle = `COVAS Briefing: ${leadStn.name || 'Surface Site'}`;

                    if (isFocusEng) pills.push(`<span class="ed-orrery-popup-pill" style="color:#ffd166; border-color:rgba(255,209,102,0.55);">ENGINEER WORKSHOP</span>`);
                    else if (leadStn.pad && leadStn.pad !== '?') pills.push(`<span class="ed-orrery-popup-pill" style="color:#38d9ff; border-color:rgba(56,217,255,0.45);">PAD ${escHtml(leadStn.pad)}</span>`);
                }
                pills.push(`<button type="button" data-popup-act="open-host-body" class="ed-orrery-popup-pill" style="color:var(--ed-highlight); border-color:rgba(0,209,255,0.45); cursor:pointer;" title="Switch popup to Host Body dossier (${escHtml(bodyFullTitle)})">HOST: ${escHtml(node.displayLabel)} →</button>`);

                let bodyContentHtml = '';
                if (!isFocusGroup && leadStn) {
                    const fRows = [];
                    fRows.push(kv('Type', leadStn.type || 'Planetary Facility', stnCol));
                    fRows.push(kv('Docking', leadStn.pad && leadStn.pad !== '?' ? `Pad ${leadStn.pad}` : 'Dockable'));
                    if (Number(leadStn.distLS || 0) > 0) fRows.push(kv('Arrival Dist', `${Number(leadStn.distLS).toLocaleString()} ls`));
                    if (leadStn.economy && leadStn.economy !== '---') fRows.push(kv('Economy', leadStn.economy));
                    if (leadStn.faction && leadStn.faction !== '---') fRows.push(kv('Faction', leadStn.faction));
                    fRows.push(kv('Planet', bodyFullTitle, 'var(--ed-highlight)'));

                    const svcs = [];
                    if (leadStn.hasUC) svcs.push('UNIVERSAL CARTOGRAPHICS');
                    if (leadStn.hasVista) svcs.push('VISTA GENOMICS');
                    if (leadStn.hasShipyard) svcs.push('SHIPYARD');
                    if (leadStn.hasOutfitting) svcs.push('OUTFITTING');
                    if (leadStn.hasMarket) svcs.push('MARKET');
                    if (leadStn.hasRefuel) svcs.push('REFUEL');
                    if (leadStn.hasRepair) svcs.push('REPAIR');
                    if (leadStn.hasRestock || leadStn.hasRearm) svcs.push('RESTOCK');
                    if (leadStn.hasBlackMarket) svcs.push('BLACK MARKET');

                    const svcBlock = svcs.length > 0
                        ? `<div class="ed-orrery-popup-sec">
                               <div class="ed-orrery-popup-sec-title" style="color:var(--ed-green);">FACILITY SERVICES</div>
                               <div style="display:flex; flex-wrap:wrap; gap:4px;">${svcs.map(sv => `<span class="ed-orrery-popup-pill" style="color:var(--ed-green); border-color:rgba(0,255,102,0.40);">${sv}</span>`).join('')}</div>
                           </div>`
                        : '';

                    bodyContentHtml = `
                        <div class="ed-orrery-popup-sec">
                            <div class="ed-orrery-popup-sec-title" style="color:${stnCol};">FACILITY TELEMETRY</div>
                            <div class="ed-orrery-popup-kv-grid">${fRows.join('')}</div>
                        </div>
                        ${svcBlock}
                    `;
                } else {
                    // Show ALL planetary sites on this body directly in the scrollable dossier!
                    const engItems = focusItems.filter(s => s && (s.stationCategory === 'engineer' || s.mapGroup === 'engineers'));
                    const surfItems = focusItems.filter(s => !engItems.includes(s));
                    const parts = [];
                    if (engItems.length > 0) {
                        parts.push(`
                            <div class="ed-orrery-popup-sec">
                                <div class="ed-orrery-popup-sec-title" style="color:#ffd166;">ENGINEER BASES ON ${escHtml(node.displayLabel)} (${engItems.length})</div>
                                ${engItems.map(s => this.renderFacilityRowHtml(s, 'engineer_base', false, facCovasItems)).join('')}
                            </div>
                        `);
                    }
                    if (surfItems.length > 0) {
                        parts.push(`
                            <div class="ed-orrery-popup-sec">
                                <div class="ed-orrery-popup-sec-title" style="color:#38d9ff;">SURFACE PORTS &amp; SETTLEMENTS ON ${escHtml(node.displayLabel)} (${surfItems.length})</div>
                                ${surfItems.map(s => this.renderFacilityRowHtml(s, 'surface_port', false, facCovasItems)).join('')}
                            </div>
                        `);
                    }
                    bodyContentHtml = parts.join('');
                }

                this.popupCardEl.innerHTML = `
                    <div class="ed-orrery-popup-hdr">
                        <div style="min-width:0;">
                            <div style="font-size:13px; font-weight:bold; color:${stnCol}; letter-spacing:0.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${hdrTitleHtml}</div>
                            <div style="font-size:10.5px; color:#b8cde4; margin-top:1px;">${escHtml(hdrSubText)}</div>
                            ${pills.length ? `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;">${pills.join('')}</div>` : ''}
                        </div>
                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                            <button id="orreryPopupCovasBtn_${this.mountId}" data-covas-btn="1" data-popup-act="covas-primary" type="button" class="btn btn-outline btn-small" style="${covasStyle}" title="${escHtml(hdrCovasTitle)}">${audioIco}<span>COVAS</span></button>
                            <button data-popup-act="focus-body" type="button" class="ed-orrery-tool-btn" title="Center &amp; Focus camera on host body">◎</button>
                            <button data-popup-act="close" type="button" class="ed-orrery-tool-btn" style="color:#ff8a8a; border-color:rgba(255,90,90,0.40) !important;" title="Close Popup (Esc)">✕</button>
                        </div>
                    </div>
                    <div class="ed-orrery-popup-body">
                        ${bodyContentHtml}
                    </div>
                `;

                const covBtn = this.popupCardEl.querySelector('[data-popup-act="covas-primary"]');
                if (covBtn) {
                    covBtn.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        this.speakPopupStationCovas(focusStationHit, b);
                    });
                }
                const openHostBtn = this.popupCardEl.querySelector('[data-popup-act="open-host-body"]');
                if (openHostBtn) {
                    openHostBtn.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        this.openBodyDetailPopup(node, null, false);
                    });
                }
                this.popupCardEl.querySelectorAll('[data-fac-covas-idx]').forEach(btn => {
                    btn.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        const idx = Number(btn.dataset.facCovasIdx);
                        const facObj = facCovasItems[idx];
                        if (facObj) this.speakPopupStationCovas(facObj, b);
                    });
                });
                const smFocus = this.popupCardEl.querySelector('[data-popup-act="show-more-focus"]');
                if (smFocus) smFocus.addEventListener('click', () => {
                    this.popupFocusCarrierLimit = Number(this.popupFocusCarrierLimit || 15) + 25;
                    this.openBodyDetailPopup(node, focusStationHit, true);
                });
                const saFocus = this.popupCardEl.querySelector('[data-popup-act="show-all-focus"]');
                if (saFocus) saFocus.addEventListener('click', () => {
                    this.popupFocusCarrierLimit = Math.max(9999, focusItems.length);
                    this.openBodyDetailPopup(node, focusStationHit, true);
                });
                const focBtn = this.popupCardEl.querySelector('[data-popup-act="focus-body"]');
                if (focBtn) focBtn.addEventListener('click', () => { this.focusOnBody(node.key); });
                const clsBtn = this.popupCardEl.querySelector('[data-popup-act="close"]');
                if (clsBtn) clsBtn.addEventListener('click', () => this.closeDetailPopup());

                this.popupWrapEl.classList.add('is-open');
                if (preserveLimits && prevScrollTop > 0) {
                    const newBodyEl = this.popupCardEl.querySelector('.ed-orrery-popup-body');
                    if (newBodyEl) newBodyEl.scrollTop = prevScrollTop;
                }
                return;
            }

            // =================================================================
            // MODE B: BODY DOSSIER POPUP (clicked directly on a Star/Planet/Moon)
            // =================================================================
            const pills = [];
            if (b.landable) pills.push(`<span class="ed-orrery-popup-pill" style="color:var(--ed-highlight); border-color:rgba(0,209,255,0.45);">LANDABLE</span>`);
            if (b.terraformState && !/^none$/i.test(String(b.terraformState).trim())) {
                pills.push(`<span class="ed-orrery-popup-pill" style="color:var(--ed-green); border-color:rgba(0,255,102,0.45);">TERRAFORMABLE</span>`);
            }
            if (b.mappedByCmdr) pills.push(`<span class="ed-orrery-popup-pill" style="color:var(--ed-green); border-color:rgba(0,255,102,0.45);">DSS ✓</span>`);
            if (b.footfalledByCmdr) pills.push(`<span class="ed-orrery-popup-pill" style="color:#ffd166; border-color:rgba(255,209,102,0.45);">FIRST FOOTFALL</span>`);
            if (bk.engineers.length > 0) pills.push(`<span class="ed-orrery-popup-pill" style="color:#ffd166; border-color:rgba(255,209,102,0.55);">ENGINEER BASE</span>`);
            if (!node.isStar && window.EDPlanetRenderer) {
                const atmoVis = window.EDPlanetRenderer.getAtmosphereVisual(b);
                if (atmoVis && atmoVis.rareVariant) {
                    pills.push(`<span class="ed-orrery-popup-pill" style="color:${atmoVis.rareVariant.color}; border-color:${atmoVis.rareVariant.color};">★ ${escHtml(atmoVis.rareVariant.label)}</span>`);
                }
            }

            const kvRows = [];
            if (Number(b.distanceLS || 0) > 0) kvRows.push(kv('Arrival Dist', `${Number(b.distanceLS).toLocaleString()} ls`));
            if (node.isStar) {
                if (b.stellarMass) kvRows.push(kv('Stellar Mass', `${Number(b.stellarMass).toFixed(2)} M☉`));
                if (b.tempK) kvRows.push(kv('Surface Temp', `${Number(b.tempK).toLocaleString()} K`));
                if (b.radiusKm) kvRows.push(kv('Radius', `${Math.round(Number(b.radiusKm)).toLocaleString()} km`));
                if (b.ageMY) kvRows.push(kv('Age', `${Number(b.ageMY).toLocaleString()} MY`));
                if (b.luminosity) kvRows.push(kv('Luminosity', String(b.luminosity)));
            } else {
                if (b.gravityG) kvRows.push(kv('Gravity', `${Number(b.gravityG).toFixed(2)} G`, Number(b.gravityG) >= 2.0 ? 'var(--ed-red)' : ''));
                if (b.tempK) kvRows.push(kv('Surface Temp', `${Number(b.tempK).toLocaleString()} K`));
                if (b.radiusKm) kvRows.push(kv('Radius', `${Math.round(Number(b.radiusKm)).toLocaleString()} km`));
                if (b.massEM) kvRows.push(kv('Mass', `${Number(b.massEM).toFixed(4)} M⊕`));
                const atmoStr = b.atmosphere && !/^(none|no atmosphere)$/i.test(String(b.atmosphere).trim())
                    ? `${String(b.atmosphere).replace(/\s+atmosphere$/i, '')}${Number(b.pressureAtm || 0) > 0 ? ` (${Number(b.pressureAtm).toFixed(Number(b.pressureAtm) < 0.1 ? 3 : 2)} atm)` : ''}`
                    : 'None';
                kvRows.push(kv('Atmosphere', atmoStr));
                if (b.volcanism && !/^none$/i.test(String(b.volcanism).trim())) kvRows.push(kv('Volcanism', String(b.volcanism)));
                if (b.orbitalPeriodDays) kvRows.push(kv('Orbital Period', `${Number(b.orbitalPeriodDays).toFixed(2)} d`));
                if (node.surfaceSpec) {
                    const sp = node.surfaceSpec;
                    if (sp.isLocked) kvRows.push(kv('Rotation', 'Tidally Locked', '#ffd166'));
                    else if (sp.rotDays !== null) {
                        const absR = Math.abs(sp.rotDays);
                        kvRows.push(kv('Rotation', `${absR < 1 ? `${(absR * 24).toFixed(1)} h` : `${absR.toFixed(2)} d`}${sp.isRetrograde ? ' (Retro)' : ''}`));
                    }
                    if (Math.abs(sp.tiltDeg) >= 0.1) kvRows.push(kv('Axial Tilt', `${sp.tiltDeg.toFixed(1)}°`));
                }
            }
            if (Number(b.estValue || 0) > 0) kvRows.push(kv('Carto Value', `${fmtCRShort(b.estValue)} CR`, 'var(--ed-orange)'));
            if (Number(b.estBioValue || 0) > 0) kvRows.push(kv('Exobio Value', `${fmtCRShort(b.estBioValue)} CR`, 'var(--ed-green)'));

            let atmoCompHtml = '';
            if (Array.isArray(b.atmosphereComposition) && b.atmosphereComposition.length > 0) {
                atmoCompHtml = `<div style="margin-top:5px; font-size:10px; color:#9bb0c9;"><b style="color:#c8d8eb;">Composition:</b> ${b.atmosphereComposition.map(a => `${escHtml(a.name)} ${Number(a.percent).toFixed(1)}%`).join(' · ')}</div>`;
            }

            const sigs = [];
            if (Number(b.bioSignals || 0) > 0) sigs.push(`<span class="ed-orrery-popup-pill" style="color:var(--ed-green); border-color:rgba(0,255,102,0.45);">BIO: ${b.bioSignals}</span>`);
            if (Number(b.geoSignals || 0) > 0) sigs.push(`<span class="ed-orrery-popup-pill" style="color:var(--ed-orange); border-color:color-mix(in srgb, var(--ed-orange) 45%, transparent);">GEO: ${b.geoSignals}</span>`);
            if (Number(b.miningSignals || 0) > 0) sigs.push(`<span class="ed-orrery-popup-pill" style="color:#ffd166; border-color:rgba(255,209,102,0.45);">MINING: ${b.miningSignals}</span>`);
            if (Number(b.humanSignals || 0) > 0) sigs.push(`<span class="ed-orrery-popup-pill" style="color:#d8e6f5;">HUMAN: ${b.humanSignals}</span>`);
            if (Number(b.guardianSignals || 0) > 0) sigs.push(`<span class="ed-orrery-popup-pill" style="color:var(--ed-highlight);">GUARDIAN: ${b.guardianSignals}</span>`);
            if (Number(b.thargoidSignals || 0) > 0) sigs.push(`<span class="ed-orrery-popup-pill" style="color:var(--ed-red);">THARGOID: ${b.thargoidSignals}</span>`);
            const signalsHtml = sigs.length > 0 ? `
                <div class="ed-orrery-popup-sec">
                    <div class="ed-orrery-popup-sec-title">SURFACE SIGNALS</div>
                    <div style="display:flex; flex-wrap:wrap; gap:5px;">${sigs.join('')}</div>
                    ${b.topBioHint && b.topBioHint.species ? `<div style="margin-top:4px; font-size:10px; color:var(--ed-green);">Top Bio Target: <b>${escHtml(b.topBioHint.species)}</b>${b.topBioHint.confirmed ? ' (Confirmed)' : ' (Probable)'}</div>` : ''}
                </div>
            ` : '';

            const mkSec = (title, col, arr, iconFb) => arr.length > 0 ? `
                <div class="ed-orrery-popup-sec">
                    <div class="ed-orrery-popup-sec-title" style="color:${col};">${title} (${arr.length})</div>
                    ${arr.map(s => this.renderFacilityRowHtml(s, iconFb, false, facCovasItems)).join('')}
                </div>
            ` : '';

            const facilitiesHtml =
                mkSec('ENGINEER BASES', '#ffd166', bk.engineers, 'engineer_base') +
                mkSec('SURFACE PORTS & SETTLEMENTS', '#38d9ff', bk.surface, 'surface_port');

            let ringsHtml = '';
            if ((Array.isArray(node.ringLayers) && node.ringLayers.length > 0) || (Array.isArray(b.ringHotspots) && b.ringHotspots.length > 0)) {
                const rRows = (node.ringLayers || []).map(ly => `
                    <div style="display:flex; justify-content:space-between; font-size:10px; padding:2px 0; color:#c8d6e5;">
                        <span>${escHtml(ly.name)} <span style="color:#8fa3bc;">(${escHtml(ly.ringClassLabel)})</span></span>
                        <span style="color:#9bb0c9;">${formatBeltRadiusDist(ly.innerRadM)} – ${formatBeltRadiusDist(ly.outerRadM)}</span>
                    </div>
                `).join('');
                const hs = Array.isArray(b.ringHotspots) ? b.ringHotspots : [];
                const hsHtml = hs.length > 0
                    ? `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:4px;">${hs.map(h => `<span class="ed-orrery-popup-pill" style="color:#ffd166; border-color:rgba(255,209,102,0.45);">${escHtml(h.name)} ×${h.count || 1}</span>`).join('')}</div>`
                    : '';
                ringsHtml = `
                    <div class="ed-orrery-popup-sec">
                        <div class="ed-orrery-popup-sec-title">PLANETARY RINGS</div>
                        ${rRows}
                        ${hsHtml}
                    </div>
                `;
            }

            let matsHtml = '';
            if (Array.isArray(b.materials) && b.materials.length > 0) {
                const sortedMats = b.materials.slice().sort((a, b2) => Number(b2.percent || 0) - Number(a.percent || 0));
                matsHtml = `
                    <div class="ed-orrery-popup-sec">
                        <div class="ed-orrery-popup-sec-title">SURFACE MATERIALS</div>
                        <div style="display:flex; flex-wrap:wrap; gap:4px;">
                            ${sortedMats.map(m => `<span class="ed-orrery-popup-pill" style="${m.highGrade ? 'color:#ffd166; border-color:rgba(255,209,102,0.50);' : 'color:#c8d8eb;'}">${escHtml(m.name)} ${Number(m.percent || 0).toFixed(1)}%</span>`).join('')}
                        </div>
                    </div>
                `;
            }

            this.popupCardEl.innerHTML = `
                <div class="ed-orrery-popup-hdr">
                    <div style="min-width:0;">
                        <div style="font-size:13px; font-weight:bold; color:var(--ed-orange); letter-spacing:0.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(bodyFullTitle)}</div>
                        <div style="font-size:10.5px; color:#b8cde4; margin-top:1px;">${escHtml(typeStr)}</div>
                        ${pills.length ? `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;">${pills.join('')}</div>` : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                        <button id="orreryPopupCovasBtn_${this.mountId}" data-covas-btn="1" data-popup-act="covas-primary" type="button" class="btn btn-outline btn-small" style="${covasStyle}" title="COVAS Body Briefing">${audioIco}<span>COVAS</span></button>
                        <button data-popup-act="focus-body" type="button" class="ed-orrery-tool-btn" title="Center &amp; Focus camera on this body">◎</button>
                        <button data-popup-act="close" type="button" class="ed-orrery-tool-btn" style="color:#ff8a8a; border-color:rgba(255,90,90,0.40) !important;" title="Close Popup (Esc)">✕</button>
                    </div>
                </div>
                <div class="ed-orrery-popup-body">
                    <div class="ed-orrery-popup-sec">
                        <div class="ed-orrery-popup-sec-title">TELEMETRY</div>
                        <div class="ed-orrery-popup-kv-grid">${kvRows.join('')}</div>
                        ${atmoCompHtml}
                    </div>
                    ${signalsHtml}
                    ${facilitiesHtml}
                    ${ringsHtml}
                    ${matsHtml}
                </div>
            `;

            const covBtn = this.popupCardEl.querySelector('[data-popup-act="covas-primary"]');
            if (covBtn) covBtn.addEventListener('click', (ev) => { ev.stopPropagation(); this.speakPopupBodyCovas(b); });

            this.popupCardEl.querySelectorAll('[data-fac-covas-idx]').forEach(btn => {
                btn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const idx = Number(btn.dataset.facCovasIdx);
                    const facObj = facCovasItems[idx];
                    if (facObj) this.speakPopupStationCovas(facObj, b);
                });
            });

            const focBtn = this.popupCardEl.querySelector('[data-popup-act="focus-body"]');
            if (focBtn) focBtn.addEventListener('click', () => { this.focusOnBody(node.key); });
            const clsBtn = this.popupCardEl.querySelector('[data-popup-act="close"]');
            if (clsBtn) clsBtn.addEventListener('click', () => this.closeDetailPopup());

            this.popupWrapEl.classList.add('is-open');
            if (preserveLimits && prevScrollTop > 0) {
                const newBodyEl = this.popupCardEl.querySelector('.ed-orrery-popup-body');
                if (newBodyEl) newBodyEl.scrollTop = prevScrollTop;
            }
        }

        openBeltDetailPopup(belt) {
            if (!belt || !this.popupWrapEl || !this.popupCardEl) return;
            this.activePopup = { type: 'belt', belt };
            if (this.tooltipEl) this.tooltipEl.style.display = 'none';
            if (this.sysCovasDockEl) this.sysCovasDockEl.classList.add('is-hidden');
            const pal = belt.palette || getBeltPalette(belt.ringClass);
            const covasStyle = window.ED_HDR_COVAS_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:color-mix(in srgb, var(--ed-orange) 12%, transparent); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
            const audioIco = typeof window.edHudIcon === 'function' ? window.edHudIcon('audio', '', 'margin-right:0;') : '';
            const massStr = belt.massMT > 0
                ? (belt.massMT >= 1e9 ? `${(belt.massMT / 1e9).toFixed(2)}B MT`
                    : (belt.massMT >= 1e6 ? `${(belt.massMT / 1e6).toFixed(1)}M MT`
                    : `${Math.round(belt.massMT).toLocaleString()} MT`))
                : '—';
            const kv = (k, v, col = '') => `<div class="ed-orrery-popup-kv"><span class="ed-orrery-popup-kv-k">${escHtml(k)}</span><span class="ed-orrery-popup-kv-v"${col ? ` style="color:${col};"` : ''}>${escHtml(v)}</span></div>`;

            this.popupCardEl.innerHTML = `
                <div class="ed-orrery-popup-hdr">
                    <div style="min-width:0;">
                        <div style="font-size:13px; font-weight:bold; color:${pal.badgeColor}; letter-spacing:0.6px;">${escHtml(belt.name)}</div>
                        <div style="font-size:10.5px; color:#b8cde4; margin-top:1px;">${escHtml(belt.ringClassLabel)} Asteroid Belt</div>
                    </div>
                    <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                        <button id="orreryPopupCovasBtn_${this.mountId}" data-covas-btn="1" data-popup-act="covas-belt" type="button" class="btn btn-outline btn-small" style="${covasStyle}" title="COVAS Asteroid Belt Briefing">${audioIco}<span>COVAS</span></button>
                        <button data-popup-act="close" type="button" class="ed-orrery-tool-btn" style="color:#ff8a8a; border-color:rgba(255,90,90,0.40) !important;" title="Close Popup (Esc)">✕</button>
                    </div>
                </div>
                <div class="ed-orrery-popup-body">
                    <div class="ed-orrery-popup-sec">
                        <div class="ed-orrery-popup-sec-title">BELT TELEMETRY</div>
                        <div class="ed-orrery-popup-kv-grid">
                            ${kv('Type', belt.ringClassLabel, pal.badgeColor)}
                            ${kv('Reserves', belt.reserveLabel || 'Unknown')}
                            ${kv('Inner Radius', formatBeltRadiusDist(belt.innerRad))}
                            ${kv('Outer Radius', formatBeltRadiusDist(belt.outerRad))}
                            ${kv('Mass', massStr)}
                            ${kv('Host Star', belt.starNode?.displayLabel || this.systemName)}
                        </div>
                    </div>
                </div>
            `;
            const covBtn = this.popupCardEl.querySelector('[data-popup-act="covas-belt"]');
            if (covBtn) covBtn.addEventListener('click', () => this.speakPopupBeltCovas(belt));
            const clsBtn = this.popupCardEl.querySelector('[data-popup-act="close"]');
            if (clsBtn) clsBtn.addEventListener('click', () => this.closeDetailPopup());
            this.popupWrapEl.classList.add('is-open');
        }

        updateHover() {
            const stnHit = this.pickStationAt(this.pointerX, this.pointerY);
            const hit = stnHit ? null : this.pickNodeAt(this.pointerX, this.pointerY);
            const beltHit = (stnHit || hit) ? null : this.pickBeltAt(this.pointerX, this.pointerY);
            this.hoveredStation = stnHit || null;
            this.hoveredNode = hit ? hit.node : null;
            this.hoveredBelt = beltHit ? beltHit.belt : null;

            if (this.stageEl && !this.dragMode) {
                this.stageEl.style.cursor = (stnHit || hit || beltHit) ? 'pointer' : 'grab';
            }
            if (!this.tooltipEl) return;

            if (!stnHit && !hit && !beltHit) {
                this.tooltipEl.style.display = 'none';
                return;
            }

            // Concise hover tooltip (full dossier opens on click!)
            if (stnHit) {
                const grpT = String(stnHit.groupType || '').toLowerCase();
                const col = this.getStationIconColor(stnHit.kind, 'var(--ed-orange)', 'var(--ed-highlight)');
                const tipIco = (typeof window.edMapIconSvg === 'function') ? window.edMapIconSvg(stnHit.kind, col, 14) : '';
                const grpHeaders = {
                    carriers: `FLEET CARRIERS (${stnHit.totalCount})`,
                    strongholds: `STRONGHOLD CARRIERS (${stnHit.totalCount})`,
                    engineers: `ENGINEER BASES (${stnHit.totalCount})`,
                    megaships: `MEGASHIPS & DREDGERS (${stnHit.totalCount})`,
                    installations: `SPACE INSTALLATIONS (${stnHit.totalCount})`,
                    beacons: `TOURIST BEACONS (${stnHit.totalCount})`,
                    sites: `PLANETARY SITES (${stnHit.totalCount})`,
                    surface: `SURFACE SITES (${stnHit.totalCount})`,
                    starports: `ORBITAL STARPORTS (${stnHit.totalCount})`,
                    outposts: `ORBITAL STATIONS & OUTPOSTS (${stnHit.totalCount})`,
                    stations: `ORBITAL STATIONS (${stnHit.totalCount})`
                };
                if (stnHit.isGroup || stnHit.items.length > 1 || stnHit.items.length === 0) {
                    const hdr = grpHeaders[grpT] || `ORBITAL FACILITIES (${stnHit.totalCount})`;
                    this.tooltipEl.innerHTML = `
                        <div style="font-weight:bold; color:${col}; display:flex; align-items:center; gap:5px;">${tipIco}<span>${hdr}</span></div>
                        <div style="color:#9bb0c9; font-size:9.5px; margin-top:2px;">Host: ${escHtml(stnHit.hostNode?.displayLabel || this.systemName)} · Click for details</div>
                    `;
                } else {
                    const s = stnHit.items[0] || {};
                    const isNonDock = !!(s.isNonDockable || ['installation', 'dredger', 'megaship_nondockable', 'tourist_beacon'].includes(String(stnHit.kind || '')));
                    const padTxt = isNonDock ? 'Non-Dockable' : (s.pad && s.pad !== '?' ? `Pad ${s.pad}` : '');
                    const distTxt = Number(s.distLS || 0) > 0 ? `${Number(s.distLS).toLocaleString()} ls` : '';
                    const meta = [s.type || 'Orbital Facility', padTxt, distTxt].filter(Boolean).join(' · ');
                    this.tooltipEl.innerHTML = `
                        <div style="font-weight:bold; color:${col}; display:flex; align-items:center; gap:5px;">${tipIco}<span>${escHtml(s.name || 'Facility')}</span></div>
                        <div style="color:#c8d6e5; font-size:9.8px;">${escHtml(meta)}</div>
                        <div style="color:#64778f; font-size:9px; margin-top:2px;">Click: Open Dossier</div>
                    `;
                }
                const pad = 12;
                const left = Math.min(this.width - 250, Math.max(6, stnHit.sx + pad));
                const top = Math.min(this.height - 74, Math.max(6, stnHit.sy - 14));
                this.tooltipEl.style.left = `${left}px`;
                this.tooltipEl.style.top = `${top}px`;
                this.tooltipEl.style.display = 'block';
                return;
            }

            if (beltHit) {
                const bl = beltHit.belt;
                const pal = bl.palette || getBeltPalette(bl.ringClass);
                this.tooltipEl.innerHTML = `
                    <div style="font-weight:bold; color:${pal.badgeColor};">${escHtml(bl.name)}</div>
                    <div style="color:#c8d6e5; font-size:10px;">${escHtml(bl.ringClassLabel)} Belt${bl.reserveLabel ? ` · ${escHtml(bl.reserveLabel)}` : ''}</div>
                    <div style="color:#64778f; font-size:9px; margin-top:2px;">Click: Open Dossier</div>
                `;
                const pad = 12;
                const left = Math.min(this.width - 250, Math.max(6, beltHit.sx + pad));
                const top = Math.min(this.height - 68, Math.max(6, beltHit.sy - 14));
                this.tooltipEl.style.left = `${left}px`;
                this.tooltipEl.style.top = `${top}px`;
                this.tooltipEl.style.display = 'block';
                return;
            }

            const n = hit.node;
            const b = n.body;
            const typeStr = n.isStar ? `Class ${b.starType || '?'} Star` : (b.planetClass || 'Planet');
            const stats = [];
            if (!n.isStar && b.gravityG) stats.push(`${b.gravityG.toFixed(2)}G`);
            if (b.tempK) stats.push(`${b.tempK.toLocaleString()}K`);
            if (b.distanceLS) stats.push(`${Number(b.distanceLS).toLocaleString()} ls`);
            if (b.landable) stats.push('Landable');

            const bk = this.stationMapByNodeKey.get(n.key);
            const badges = [];
            if (Number(b.bioSignals || 0) > 0) badges.push(`<span style="color:var(--ed-green);">BIO:${b.bioSignals}</span>`);
            if (bk && bk.engineers?.length > 0) badges.push(`<span style="color:#ffd166;">ENG:${bk.engineers.length}</span>`);
            if (bk && bk.surface?.length > 0) badges.push(`<span style="color:#38d9ff;">SURF:${bk.surface.length}</span>`);

            this.tooltipEl.innerHTML = `
                <div style="font-weight:bold; color:var(--ed-orange);">${escHtml(n.displayLabel)}</div>
                <div style="color:#c8d6e5; font-size:10px;">${escHtml(typeStr)}</div>
                ${stats.length ? `<div style="color:#8fa3bc; font-size:9.5px; margin-top:1px;">${escHtml(stats.join(' · '))}</div>` : ''}
                ${badges.length ? `<div style="font-size:9.5px; margin-top:2px; display:flex; gap:7px; flex-wrap:wrap;">${badges.join('')}</div>` : ''}
                <div style="color:#64778f; font-size:9px; margin-top:2px;">Click: Open Dossier · Dbl-Click: ${this.viewMode === 'map' ? 'Center' : 'Focus'}</div>
            `;

            const pad = 12;
            const left = Math.min(this.width - 250, Math.max(6, hit.sx + pad));
            const top = Math.min(this.height - 86, Math.max(6, hit.sy - 14));
            this.tooltipEl.style.left = `${left}px`;
            this.tooltipEl.style.top = `${top}px`;
            this.tooltipEl.style.display = 'block';
        }

        handleCanvasClick() {
            const stnHit = this.pickStationAt(this.pointerX, this.pointerY);
            if (stnHit && stnHit.hostNode) {
                this.selectedKey = stnHit.hostNode.key;
                this.selectedBeltKey = null;
                if (this.onSelectBody) {
                    this.onSelectBody(stnHit.hostNode.key, stnHit.hostNode.body);
                }
                this.openBodyDetailPopup(stnHit.hostNode, stnHit);
                return;
            }
            const hit = this.pickNodeAt(this.pointerX, this.pointerY);
            if (hit) {
                this.selectedKey = hit.key;
                this.selectedBeltKey = null;
                if (this.onSelectBody) {
                    this.onSelectBody(hit.key, hit.node.body);
                }
                this.openBodyDetailPopup(hit.node, null);
                return;
            }
            const beltHit = this.pickBeltAt(this.pointerX, this.pointerY);
            if (beltHit) {
                this.selectedBeltKey = beltHit.belt.key;
                this.selectedKey = null;
                if (this.onSelectBelt) {
                    this.onSelectBelt(beltHit.belt);
                }
                this.openBeltDetailPopup(beltHit.belt);
                return;
            }
            if (this.activePopup) {
                this.closeDetailPopup();
            }
        }
    }

    // =========================================================================
    // GLOBAL REGISTRY & CONVENIENCE API
    // =========================================================================
    window.edOrreryInstances = window.edOrreryInstances || {};

    function ensureOrreryMounted(mountId, options = {}) {
        const el = document.getElementById(mountId);
        if (!el) return null;
        let inst = window.edOrreryInstances[mountId];
        if (inst && inst.mountEl === el && (el.querySelector('canvas') || inst.isExpanded)) {
            if (options.onSelectBody) inst.onSelectBody = options.onSelectBody;
            if (options.onSelectBelt) inst.onSelectBelt = options.onSelectBelt;
            return inst;
        }
        if (inst) {
            inst.destroy();
        }
        inst = new EDOrreryInstance(mountId, options);
        window.edOrreryInstances[mountId] = inst;
        return inst;
    }

    function updateOrreryMount(mountId, systemName, bodies, options = {}) {
        const inst = ensureOrreryMounted(mountId, options);
        if (!inst) return null;
        inst.setData(systemName, bodies, options);
        return inst;
    }

    function selectOrreryBody(mountId, bodyKey) {
        const inst = window.edOrreryInstances[mountId];
        if (inst) inst.setSelectedKey(bodyKey);
    }

    function focusOrreryBody(mountId, bodyKey, opts = {}) {
        const inst = window.edOrreryInstances[mountId];
        if (inst) inst.focusOnBody(bodyKey, opts);
    }

    window.EDOrreryInstance = EDOrreryInstance;
    window.ensureOrreryMounted = ensureOrreryMounted;
    window.updateOrreryMount = updateOrreryMount;
    window.selectOrreryBody = selectOrreryBody;
    window.focusOrreryBody = focusOrreryBody;
})();
