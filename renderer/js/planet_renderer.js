// js/planet_renderer.js
// Dedicated Procedural 3D Celestial Sphere Renderer for Elite Dangerous Command Center (v4.6: Data-Driven Solid Atmospheres, No Gas-Giant Bands on Solid Worlds & Calibrated HMC/Rocky Palettes)
// Features:
//  - In-game calibrated palettes matching Elite Dangerous FSS & Universal Cartographics:
//    * Bright white/ivory/silver-grey Icy Bodies (including thick Methane/Helium atmospheres)
//    * Authentic Rocky / High Metal Content / Metal Rich worlds driven by Composition (Rock/Metal/Ice %), Materials & Temp
//    * Clear vs cloud-forming atmosphere physics (Nitrogen/Oxygen/Argon/Neon/Helium stay transparent; NO Gas Giant bands on solid worlds!)
//    * True Sudarsky Class I-V Gas Giants (never misclassified by 28-33.9% Helium!) + true Helium-Rich Gas Giants
//    * Authentic Class O/B/A radiant blue-white stars, crimson-magenta Class L & banded mauve-purple Class T brown dwarfs
//    * CMDR Arcanic exact Odyssey Rare Atmosphere Variant rules:
//      - Ammonia: <= 161K Golden-Yellow vs > 161K Blood-Red
//      - Argon / Neon: any Volcanism -> Vibrant Blue
//      - Oxygen: >= 0.087 atm -> Ultra-Rare Rich Red-Pink vs < 0.087 atm Light Sky-Blue
//  - Distinct lighting modes:
//    * 2D System Map: bright, color-accurate Universal Cartographics front-left lighting (no color washout)
//    * 3D Orrery & Body Info: true 3D phases + tasteful host-star light tinting + binary fill light
//  - Dedicated interactive HD 3D Body Info Preview (mountBodyPreview + mountBeltPreview) with multi-layer rings

(function initEDPlanetRenderer() {
    const TWO_PI = Math.PI * 2;
    const DEG2RAD = Math.PI / 180;

    // Calibrated directly against in-game Elite Dangerous System Map stars (Achenar B6 V, Harma, LP 933-24 M, Noonitokomu K/M/L/T)
    const STAR_PALETTES = {
        O:    { core: '#ffffff', mid: '#e2f2ff', glow: '#78b8ff' },
        B:    { core: '#ffffff', mid: '#edf6ff', glow: '#9ecbff' },
        A:    { core: '#ffffff', mid: '#f5faff', glow: '#c8e4ff' },
        F:    { core: '#fffef6', mid: '#fff3cc', glow: '#ffdf85' },
        G:    { core: '#fffbe8', mid: '#ffe48f', glow: '#ffbf47' },
        K:    { core: '#fff0d4', mid: '#ffba66', glow: '#ff7e24' },
        M:    { core: '#ffe2bd', mid: '#ff9652', glow: '#ff4e1c' },
        L:    { core: '#ff5690', mid: '#d81a5e', glow: '#7c0a38', brownDwarf: 'L' },
        T:    { core: '#e04a98', mid: '#8f1f6a', glow: '#430c3a', brownDwarf: 'T' },
        Y:    { core: '#9244b0', mid: '#521b75', glow: '#240a3b', brownDwarf: 'Y' },
        N:    { core: '#ffffff', mid: '#a8ecff', glow: '#2894ff', pulsar: 'neutron' },
        D:    { core: '#ffffff', mid: '#e2f4ff', glow: '#78b8ff', pulsar: 'wd' },
        H:    { core: '#080b12', mid: '#121826', glow: '#ff944d', blackHole: true },
        W:    { core: '#f6f2ff', mid: '#c6b8ff', glow: '#846bff' },
        C:    { core: '#ffdaab', mid: '#ff8a38', glow: '#cc4400' },
        S:    { core: '#ffddb3', mid: '#ff9852', glow: '#d94c14' },
        TTS:  { core: '#ffe9c7', mid: '#ffb86e', glow: '#ff7d26' },
        AEBE: { core: '#f4faff', mid: '#bfe2ff', glow: '#70c0ff' }
    };

    // Subtle, tasteful 3D starlight tint multipliers (preserve authentic planet colors without washing out white ice into brown)
    const STAR_LIGHT_TINTS = {
        O:    [0.93, 0.97, 1.05],
        B:    [0.95, 0.98, 1.04],
        A:    [0.98, 0.99, 1.02],
        F:    [1.00, 1.00, 0.98],
        G:    [1.01, 0.99, 0.96],
        K:    [1.03, 0.96, 0.90],
        M:    [1.05, 0.91, 0.84],
        L:    [1.04, 0.86, 0.88],
        T:    [0.99, 0.88, 0.96],
        Y:    [0.96, 0.88, 0.98],
        N:    [0.93, 0.99, 1.05],
        D:    [0.95, 0.99, 1.04],
        H:    [0.98, 0.95, 0.92],
        W:    [0.95, 0.96, 1.04],
        C:    [1.05, 0.90, 0.82],
        S:    [1.05, 0.92, 0.84],
        TTS:  [1.03, 0.95, 0.89],
        AEBE: [0.96, 0.98, 1.03]
    };

    function getStarVisualPalette(starType) {
        const raw = String(starType || 'G').trim().toUpperCase();
        if (raw === 'SUPERMASSIVEBLACKHOLE' || raw === 'H') return STAR_PALETTES.H;
        if (STAR_PALETTES[raw]) return STAR_PALETTES[raw];
        const primary = raw.split('_')[0];
        if (STAR_PALETTES[primary]) return STAR_PALETTES[primary];
        if (primary.startsWith('D')) return STAR_PALETTES.D;
        if (primary.startsWith('W')) return STAR_PALETTES.W;
        if (primary.startsWith('C')) return STAR_PALETTES.C;
        return STAR_PALETTES[primary.charAt(0)] || STAR_PALETTES.G;
    }

    function getStarLightRgb(starType) {
        if (!starType) return [1.0, 1.0, 0.99];
        const raw = String(starType).trim().toUpperCase();
        if (raw === 'SUPERMASSIVEBLACKHOLE' || raw === 'H') return STAR_LIGHT_TINTS.H;
        if (STAR_LIGHT_TINTS[raw]) return STAR_LIGHT_TINTS[raw];
        const primary = raw.split('_')[0];
        if (STAR_LIGHT_TINTS[primary]) return STAR_LIGHT_TINTS[primary];
        if (primary.startsWith('D')) return STAR_LIGHT_TINTS.D;
        if (primary.startsWith('W')) return STAR_LIGHT_TINTS.W;
        if (primary.startsWith('C')) return STAR_LIGHT_TINTS.C;
        return STAR_LIGHT_TINTS[primary.charAt(0)] || [1.0, 1.0, 0.99];
    }

    // -------------------------------------------------------------------------
    // DETERMINISTIC HASHING & SEAMLESS 3D VALUE NOISE / FBM
    // -------------------------------------------------------------------------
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

    function clamp01(v) {
        return v < 0 ? 0 : (v > 1 ? 1 : v);
    }

    function clamp255(v) {
        return v < 0 ? 0 : (v > 255 ? 255 : v);
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function mixRgb(c1, c2, t) {
        const k = clamp01(t);
        return [
            c1[0] + (c2[0] - c1[0]) * k,
            c1[1] + (c2[1] - c1[1]) * k,
            c1[2] + (c2[2] - c1[2]) * k
        ];
    }

    function shiftRgb(c, dr, dg, db) {
        return [
            clamp255(c[0] + dr),
            clamp255(c[1] + dg),
            clamp255(c[2] + db)
        ];
    }

    function hash3(ix, iy, iz, seed) {
        let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647) + Math.imul(seed, 1274126177);
        n = (n ^ (n >>> 13)) | 0;
        n = Math.imul(n, 1274126177);
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    }

    function valueNoise3D(x, y, z, seed) {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const iz = Math.floor(z);
        const fx = x - ix;
        const fy = y - iy;
        const fz = z - iz;
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const uz = fz * fz * (3 - 2 * fz);

        const n000 = hash3(ix,     iy,     iz,     seed);
        const n100 = hash3(ix + 1, iy,     iz,     seed);
        const n010 = hash3(ix,     iy + 1, iz,     seed);
        const n110 = hash3(ix + 1, iy + 1, iz,     seed);
        const n001 = hash3(ix,     iy,     iz + 1, seed);
        const n101 = hash3(ix + 1, iy,     iz + 1, seed);
        const n011 = hash3(ix,     iy + 1, iz + 1, seed);
        const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

        const x00 = n000 + (n100 - n000) * ux;
        const x10 = n010 + (n110 - n010) * ux;
        const x01 = n001 + (n101 - n001) * ux;
        const x11 = n011 + (n111 - n011) * ux;

        const y0 = x00 + (x10 - x00) * uy;
        const y1 = x01 + (x11 - x01) * uy;
        return y0 + (y1 - y0) * uz;
    }

    function fbm3D(x, y, z, seed, octaves = 4) {
        let sum = 0;
        let amp = 0.52;
        let freq = 1.0;
        let norm = 0;
        for (let o = 0; o < octaves; o++) {
            sum += valueNoise3D(x * freq, y * freq, z * freq, seed + o * 97) * amp;
            norm += amp;
            freq *= 2.04;
            amp *= 0.5;
        }
        return sum / norm;
    }

    function ridged3D(x, y, z, seed, octaves = 3) {
        let sum = 0;
        let amp = 0.55;
        let freq = 1.0;
        let norm = 0;
        for (let o = 0; o < octaves; o++) {
            const v = valueNoise3D(x * freq, y * freq, z * freq, seed + o * 131);
            const r = 1.0 - Math.abs(v * 2.0 - 1.0);
            sum += r * r * amp;
            norm += amp;
            freq *= 2.1;
            amp *= 0.48;
        }
        return sum / norm;
    }

    // -------------------------------------------------------------------------
    // PRECOMPUTED UNIT-SPHERE LOOKUP TABLES (64, 104, 144, 184, 256 px)
    // -------------------------------------------------------------------------
    const sphereLuts = new Map();

    function getSphereLut(size) {
        if (sphereLuts.has(size)) return sphereLuts.get(size);
        const half = size * 0.5;
        const rad = half - 0.85;
        const invR = 1 / rad;

        const indices = [];
        const nxArr = [];
        const nyArr = [];
        const nzArr = [];
        const latArr = [];
        const lonArr = [];
        const edgeArr = [];
        const fresnelArr = [];

        for (let py = 0; py < size; py++) {
            const y = (py + 0.5 - half) * invR;
            const y2 = y * y;
            for (let px = 0; px < size; px++) {
                const x = (px + 0.5 - half) * invR;
                const r2 = x * x + y2;
                if (r2 > 1.06) continue;
                const r = Math.sqrt(r2);
                const edgeA = clamp01((1.0 - r) * rad * 1.15 + 0.35);
                if (edgeA <= 0.01) continue;

                const clampedR2 = Math.min(0.9999, r2);
                const scaleBack = r > 1 ? (0.9995 / r) : 1;
                const nx = x * scaleBack;
                const ny = y * scaleBack;
                const nz = Math.sqrt(Math.max(0.0001, 1.0 - clampedR2));

                indices.push((py * size + px) * 4);
                nxArr.push(nx);
                nyArr.push(ny);
                nzArr.push(nz);
                latArr.push(Math.asin(Math.max(-1, Math.min(1, ny))));
                lonArr.push(Math.atan2(nx, nz));
                edgeArr.push(edgeA);
                const omz = 1.0 - nz;
                fresnelArr.push(omz * omz * omz);
            }
        }

        const lut = {
            size,
            count: indices.length,
            idx: new Uint32Array(indices),
            nx: new Float32Array(nxArr),
            ny: new Float32Array(nyArr),
            nz: new Float32Array(nzArr),
            lat: new Float32Array(latArr),
            lon: new Float32Array(lonArr),
            edgeA: new Float32Array(edgeArr),
            fresnel: new Float32Array(fresnelArr)
        };
        sphereLuts.set(size, lut);
        return lut;
    }

    // -------------------------------------------------------------------------
    // TELEMETRY CLASSIFIERS (TILT, MAGMA SURFACE, RARE ATMOSPHERES, GAS GIANTS)
    // -------------------------------------------------------------------------
    function getAxialTiltRad(b) {
        if (!b || b.axialTilt === null || b.axialTilt === undefined) return 0;
        const raw = Number(b.axialTilt);
        if (Number.isNaN(raw)) return 0;
        return Math.abs(raw) > 3.2 ? (raw * DEG2RAD) : raw;
    }

    function getAxialTiltDeg(b) {
        return getAxialTiltRad(b) * (180 / Math.PI);
    }

    function hasActiveVolcanism(b) {
        const v = String(b?.volcanism || '').trim().toLowerCase();
        return !!v && !/^(none|no volcanism)$/i.test(v);
    }

    // Visual-only molten magma fissures (strictly non-landable extreme volcanic worlds; never fabricates a "Lava World" class label)
    function getLavaProfile(b) {
        if (!b || b.bodyType === 'Star' || b.landable) return { isLava: false, intensity: 0, isSilicateVapour: false };
        const pc = String(b.planetClass || '').toLowerCase();
        const isSolid = pc.includes('metal rich') || pc.includes('high metal content') || pc.includes('rocky');
        if (!isSolid || pc.includes('icy') || pc.includes('ice')) return { isLava: false, intensity: 0, isSilicateVapour: false };

        const temp = Number(b.tempK || 0);
        const volc = String(b.volcanism || '').toLowerCase();
        const atmo = String(b.atmosphere || b.atmosphereType || '').toLowerCase();
        const hasMagma = volc.includes('magma');
        const isSilicateVapour = atmo.includes('silicate') || atmo.includes('metallic');
        const extremeMolten = temp >= 1650;

        if ((!hasMagma || temp < 1100) && !extremeMolten) {
            return { isLava: false, intensity: 0, isSilicateVapour };
        }
        const rawInt = (temp - 1050) / 1300;
        const boost = hasMagma && volc.includes('major') ? 0.12 : (hasMagma ? 0.04 : 0);
        // Thick silicate vapour worlds (like Noonitokomu B 1) show mostly dusty tan crust with subtle small magma pockets
        const intensity = isSilicateVapour
            ? Math.max(0.18, Math.min(0.42, rawInt * 0.45))
            : Math.max(0.22, Math.min(0.92, rawInt + boost));
        return { isLava: true, intensity, hasMagma, isSilicateVapour };
    }

    // Exact Elite Dangerous Odyssey Atmosphere Colors & Rare Variant Detection (CMDR Arcanic journal rules)
    function getAtmosphereVisual(b) {
        if (!b || b.bodyType === 'Star') {
            return { hasAtmo: false, rgb: [90, 195, 255], haloRgb: [90, 195, 255], strength: 0, thickDeck: false, isCloudForming: false, cloudCoverage: 0, cloudOpacity: 0, cloudRgb: [238, 242, 248], rareVariant: null };
        }
        const rawAtmo = String(b.atmosphereType || b.atmosphere || '').trim();
        if (!rawAtmo || /^(none|no atmosphere)$/i.test(rawAtmo)) {
            return { hasAtmo: false, rgb: [90, 195, 255], haloRgb: [90, 195, 255], strength: 0, thickDeck: false, isCloudForming: false, cloudCoverage: 0, cloudOpacity: 0, cloudRgb: [238, 242, 248], rareVariant: null };
        }
        const a = rawAtmo.toLowerCase();
        const p = Number(b.pressureAtm || 0);
        const temp = Number(b.tempK || 0);
        const pc = String(b.planetClass || '').toLowerCase();
        const isGas = pc.includes('gas') || pc.includes('water giant') || pc.includes('helium');
        const isIcy = pc.includes('icy') || pc.includes('rocky ice');
        const hasVolc = hasActiveVolcanism(b);

        let rgb = [108, 196, 255];
        let cloudRgb = [236, 240, 246];
        let rareVariant = null;
        let isCloudForming = false;

        if (a.includes('ammonia')) {
            isCloudForming = true;
            cloudRgb = [228, 206, 166];
            // CMDR Arcanic rule: SurfaceTemperature <= 161K -> Golden-Yellow sunset/rim; > 161K -> Soft Crimson/Rust sunset/rim
            if (temp > 0 && temp <= 161) {
                rgb = [222, 190, 96];
                if (b.landable) {
                    rareVariant = { label: 'RARE GOLD AMMONIA ATMO', color: '#f5ce48', detail: `Temp ${temp}K ≤ 161K (Golden-Yellow variant)` };
                }
            } else {
                rgb = [188, 92, 82];
            }
        } else if (a.includes('argon')) {
            cloudRgb = [224, 228, 240];
            // CMDR Arcanic rule: Argon + ANY volcanism -> Vibrant Blue rare variant!
            if (hasVolc) {
                rgb = [54, 172, 255];
                if (b.landable) {
                    rareVariant = { label: 'RARE BLUE ARGON ATMO', color: '#38b2ff', detail: `Volcanism trigger (${b.volcanism})` };
                }
            } else {
                rgb = [166, 162, 214];
            }
        } else if (a.includes('neon')) {
            cloudRgb = [238, 224, 220];
            // CMDR Arcanic rule: Neon + ANY volcanism -> Vibrant Blue rare variant!
            if (hasVolc) {
                rgb = [54, 178, 255];
                if (b.landable) {
                    rareVariant = { label: 'RARE BLUE NEON ATMO', color: '#38b6ff', detail: `Volcanism trigger (${b.volcanism})` };
                }
            } else {
                rgb = [224, 166, 152];
            }
        } else if (a.includes('oxygen')) {
            cloudRgb = [238, 244, 250];
            // CMDR Arcanic rule: Oxygen with SurfacePressure >= 0.087 atm -> Ultra-rare rich Red-Pink variant!
            if (b.landable && p >= 0.087) {
                rgb = [202, 108, 134];
                rareVariant = { label: 'RARE RED-PINK OXYGEN ATMO', color: '#f05680', detail: `Pressure ${p.toFixed(4)} atm ≥ 0.087 atm` };
            } else {
                rgb = [118, 198, 255];
            }
        } else if (a.includes('sulphur') || a.includes('sulfur')) {
            isCloudForming = true;
            rgb = [232, 194, 102];
            cloudRgb = [234, 216, 168];
        } else if (a.includes('carbon') || a.includes('co2')) {
            isCloudForming = true;
            rgb = p > 0.8 ? [226, 188, 134] : [196, 176, 146];
            cloudRgb = [232, 218, 192];
        } else if (a.includes('methane')) {
            isCloudForming = !isIcy && p >= 3.0;
            // Methane on icy worlds in ED stays crisp pale-cyan / icy blue-white (NOT orange!)
            rgb = isIcy ? [168, 214, 240] : [132, 206, 216];
            cloudRgb = [222, 236, 242];
        } else if (a.includes('helium')) {
            rgb = [184, 212, 240];
            cloudRgb = [232, 238, 246];
        } else if (a.includes('water')) {
            isCloudForming = true;
            rgb = [98, 194, 255];
            cloudRgb = [242, 247, 252];
        } else if (a.includes('nitrogen')) {
            rgb = [138, 204, 248];
            cloudRgb = [232, 240, 248];
        } else if (a.includes('silicate') || a.includes('metallic')) {
            // In-game Universal Cartographics shows a bright blue atmospheric shell around hot thick silicate worlds (Noonitokomu B 1)
            rgb = [88, 186, 238];
            cloudRgb = [212, 196, 176];
        }

        // Only true Venusian cloud-forming atmospheres (CO2 / SO2 / Ammonia / Water) at high pressure form a full opaque cloud shroud;
        // Clear gases (Nitrogen, Oxygen, Argon, Neon, Helium) stay transparent so the real rocky/HMC surface remains visible!
        const thickDeck = !isGas && !isIcy && !b.landable && isCloudForming && (a.includes('thick') || p >= 8.0) && !pc.includes('earthlike') && !pc.includes('water world') && !a.includes('silicate') && !a.includes('metallic');

        // Soft marbled cloud layer over solid worlds (replaces harsh gas-giant banding)
        let cloudCoverage = 0;
        let cloudOpacity = 0;
        if (!isGas && !b.landable && !pc.includes('earthlike') && !pc.includes('water world') && !a.includes('silicate') && !a.includes('metallic')) {
            if (thickDeck) {
                cloudCoverage = 0.86;
                cloudOpacity = 0.88;
            } else if (isCloudForming) {
                const pf = clamp01(Math.log10(1 + Math.max(0, p) * 2.5) / 1.35);
                cloudCoverage = 0.24 + pf * 0.42;
                cloudOpacity = 0.22 + pf * 0.46;
            } else if (p >= 0.4) {
                // Clear gases (Nitrogen, Oxygen, Argon, Neon, Helium): light wispy clouds/haze only, never opaque teal
                const pf = clamp01(Math.log10(1 + p) / 1.65);
                cloudCoverage = 0.14 + pf * 0.24;
                cloudOpacity = 0.10 + pf * 0.20;
            }
        }

        // 3 distinct visual thickness tiers driven by Journal atmosphere descriptor & SurfacePressure (atm)
        let densityTier = 'standard';
        if (a.includes('thick') || a.includes('silicate') || a.includes('metallic') || (isCloudForming ? p >= 4.0 : p >= 8.0)) {
            densityTier = 'thick';
        } else if (a.includes('thin') || (b.landable && p < 0.12) || (p > 0 && p < 0.10)) {
            densityTier = 'thin';
        }

        const strength = isGas
            ? 0.22
            : (densityTier === 'thin'
                ? 0.34
                : (densityTier === 'thick' ? 0.72 : 0.48));

        const haloRgb = rgb;

        return { hasAtmo: true, isGas, landable: !!b.landable, densityTier, rgb, haloRgb, strength, thickDeck, isCloudForming, cloudCoverage, cloudOpacity, cloudRgb, rareVariant };
    }

    function getMaterialFraction(b, matNameLower) {
        if (!b || !Array.isArray(b.materials)) return 0;
        for (let i = 0; i < b.materials.length; i++) {
            const m = b.materials[i];
            if (String(m.raw || m.name || '').toLowerCase() === matNameLower) {
                return Number(m.percent || 0);
            }
        }
        return 0;
    }

    function getAtmoGasFraction(b, gasLower) {
        if (!b || !Array.isArray(b.atmosphereComposition)) return 0;
        for (let i = 0; i < b.atmosphereComposition.length; i++) {
            const a = b.atmosphereComposition[i];
            if (String(a.name || '').toLowerCase().includes(gasLower)) {
                return Number(a.percent || 0);
            }
        }
        return 0;
    }

    function getGasGiantRarityInfo() {
        // Helium-Rich Boxel / High Metallicity badges disabled per Commander preference
        return null;
    }

    function getPlanetaryRingPalette(ringClass) {
        const rc = String(ringClass || '').toLowerCase();
        if (rc.includes('icy')) return { label: 'Icy', rgb: [194, 224, 245], hiRgb: [238, 248, 255], edgeRgb: [218, 238, 252] };
        if (rc.includes('metalrich') || rc.includes('metal rich')) return { label: 'Metal Rich', rgb: [212, 164, 122], hiRgb: [244, 206, 168], edgeRgb: [232, 186, 144] };
        if (rc.includes('metallic')) return { label: 'Metallic', rgb: [232, 198, 134], hiRgb: [252, 234, 184], edgeRgb: [245, 214, 154] };
        return { label: 'Rocky', rgb: [188, 174, 156], hiRgb: [228, 216, 198], edgeRgb: [214, 200, 180] };
    }

    function buildPreviewRingLayers(ringsArr) {
        if (!Array.isArray(ringsArr) || ringsArr.length === 0) return [];
        const valid = ringsArr
            .filter(r => Number(r.innerRad || 0) > 0 && Number(r.outerRad || 0) > Number(r.innerRad || 0))
            .slice()
            .sort((a, b) => Number(a.innerRad) - Number(b.innerRad));
        if (valid.length === 0) return [];
        const minIn = Number(valid[0].innerRad);
        const maxOut = valid.reduce((m, r) => Math.max(m, Number(r.outerRad)), 0);
        if (maxOut <= minIn) return [];
        const logDenom = Math.log(maxOut / minIn);
        const linDenom = maxOut - minIn;
        const mapNorm = (radM) => {
            const lin = (radM - minIn) / Math.max(1, linDenom);
            const lg = logDenom > 1e-6 ? (Math.log(Math.max(minIn, radM) / minIn) / logDenom) : lin;
            return Math.max(0, Math.min(1, lg * 0.58 + lin * 0.42));
        };
        return valid.map((r, idx) => {
            const rIn = Number(r.innerRad);
            const rOut = Number(r.outerRad);
            let u0 = mapNorm(rIn);
            let u1 = mapNorm(rOut);
            if (idx > 0 && rIn <= Number(valid[idx - 1].outerRad) * 1.02) u0 = Math.min(u1 - 0.04, u0 + 0.015);
            if (u1 - u0 < 0.05) { const mid = (u0 + u1) * 0.5; u0 = Math.max(0, mid - 0.025); u1 = Math.min(1, mid + 0.025); }
            const massMT = Number(r.massMT || 0);
            const rInKm = rIn / 1000, rOutKm = rOut / 1000;
            const area = Math.PI * (rOutKm * rOutKm - rInKm * rInKm);
            const density = (massMT > 0 && area > 0) ? Math.max(0.22, Math.min(0.92, 0.46 + 0.28 * Math.log10(Math.max(0.04, massMT / area)))) : 0.56;
            const pal = getPlanetaryRingPalette(r.ringClass);
            const rng = createSeededRng(hashStr32(`${r.name || 'ring'}|${idx}|${Math.round(rInKm)}`));
            const subBands = [];
            const subCnt = 4 + Math.floor(rng() * 3);
            for (let s = 0; s < subCnt; s++) {
                const f0 = (s / subCnt) + rng() * 0.05;
                const f1 = Math.min(0.98, f0 + (0.07 + rng() * 0.14));
                const bright = rng() > 0.45;
                subBands.push({ f0, f1, alphaMul: bright ? (0.14 + rng() * 0.24) : -(0.12 + rng() * 0.22) });
            }
            return { u0, u1, density, palette: pal, subBands };
        });
    }

    // Calibrated in-game color palettes (LP 933-24, Achenar, Noonitokomu, Harma, Ushornt + CMDR Arcanic specs)
    function resolveBodyPalette(b, seed) {
        const rng = createSeededRng(seed ^ 0x51a7c3);
        const jitter = (amp) => (rng() - 0.5) * 2 * amp;

        const pc = String(b.planetClass || '').toLowerCase();
        const temp = Number(b.tempK || 200);
        const lava = getLavaProfile(b);
        const atmo = getAtmosphereVisual(b);
        const comp = b.composition || null;
        const volc = String(b.volcanism || '').toLowerCase();

        // 1. MOLTEN VOLCANIC SURFACE (strictly non-landable extreme magma worlds)
        if (lava.isLava) {
            if (lava.isSilicateVapour) {
                // Like Noonitokomu B 1: dusty pale-tan / warm stone-brown crust with localized ember magma pockets
                return {
                    mode: 'lava',
                    cDark: shiftRgb([82, 64, 54], jitter(6), jitter(5), jitter(5)),
                    cMid: shiftRgb([138, 114, 96], jitter(8), jitter(7), jitter(6)),
                    cHi: shiftRgb([192, 168, 146], jitter(8), jitter(7), jitter(6)),
                    lavaIntensity: lava.intensity,
                    atmo
                };
            }
            const metalRich = pc.includes('metal rich') || (comp && comp.metal > 0.65);
            const cDark = metalRich ? [28, 25, 26] : [34, 30, 28];
            const cMid = metalRich ? [66, 58, 54] : [76, 66, 60];
            const cHi = metalRich ? [106, 92, 84] : [122, 106, 94];
            return {
                mode: 'lava',
                cDark: shiftRgb(cDark, jitter(5), jitter(4), jitter(4)),
                cMid: shiftRgb(cMid, jitter(7), jitter(6), jitter(5)),
                cHi: shiftRgb(cHi, jitter(8), jitter(7), jitter(6)),
                lavaIntensity: lava.intensity,
                atmo
            };
        }

        // 2. GAS GIANTS — NEVER override Sudarsky Class I-V with Helium %! Only explicit Helium-rich class uses Helium palette!
        if (pc.includes('gas giant') || pc.includes('water giant') || pc.includes('helium')) {
            let stops;
            let stormRgb = [225, 198, 165];
            let thermalGlow = 0;

            if (pc.includes('water giant')) {
                stops = [[62, 102, 158], [102, 154, 210], [158, 202, 236], [210, 232, 248]];
                stormRgb = [220, 240, 252];
            } else if (/water[- ]based life/i.test(pc)) {
                stops = [[124, 104, 78], [178, 158, 128], [228, 214, 186], [116, 134, 110]];
                stormRgb = [238, 224, 194];
            } else if (/ammonia[- ]based life/i.test(pc)) {
                stops = [[116, 82, 58], [174, 128, 86], [222, 186, 140], [142, 104, 72]];
                stormRgb = [238, 196, 146];
            } else if (/\bclass\s+v\b/i.test(pc)) {
                stops = [[108, 62, 42], [168, 102, 58], [228, 156, 88], [142, 82, 48]];
                stormRgb = [252, 202, 132];
                thermalGlow = clamp01((temp - 1250) / 600) * 0.72;
            } else if (/\bclass\s+iv\b/i.test(pc)) {
                // Achenar 9 & similar Class IV: dusty rose-mauve / warm slate-brown / deep plum-umber bands (not muddy dark black!)
                const warmT = clamp01((temp - 750) / 550);
                stops = [
                    mixRgb([126, 98, 112], [96, 62, 52], warmT),
                    mixRgb([168, 136, 150], [142, 92, 74], warmT),
                    mixRgb([204, 174, 186], [186, 132, 104], warmT),
                    mixRgb([144, 114, 128], [116, 74, 62], warmT)
                ];
                stormRgb = mixRgb([218, 192, 202], [208, 148, 112], warmT);
                thermalGlow = clamp01((temp - 1100) / 450) * 0.45;
            } else if (/\bclass\s+iii\b/i.test(pc)) {
                // Calibrated to LP 933-24 1 (deep indigo-slate blue) & Achenar 4/6 (vivid cobalt / soft lavender-violet)
                const variant = rng();
                if (variant < 0.62) {
                    const t3 = clamp01((temp - 320) / 460);
                    stops = [
                        mixRgb([58, 76, 146], [68, 70, 122], t3),
                        mixRgb([88, 112, 192], [94, 98, 154], t3),
                        mixRgb([132, 158, 224], [134, 138, 188], t3),
                        mixRgb([72, 92, 168], [82, 84, 138], t3)
                    ];
                    stormRgb = [174, 196, 240];
                } else {
                    // Pale lavender / periwinkle-lilac Class III (like Achenar 6)
                    stops = [[142, 126, 158], [178, 162, 192], [212, 198, 224], [158, 142, 174]];
                    stormRgb = [228, 218, 238];
                }
            } else if (/\bclass\s+ii\b/i.test(pc)) {
                // Bright ivory / pearl-white / pale silver cloud giants (like Achenar 7/8)
                stops = [[192, 194, 202], [220, 222, 228], [244, 244, 246], [204, 208, 218]];
                stormRgb = [252, 252, 255];
            } else if (/\bclass\s+i\b/i.test(pc)) {
                // Ammonia clouds: soft sand/cream to warm tan-cinnamon (Harma Class I)
                const warmT = clamp01((temp - 75) / 85);
                stops = [
                    mixRgb([144, 134, 122], [118, 92, 68], warmT),
                    mixRgb([192, 180, 164], [174, 142, 106], warmT),
                    mixRgb([232, 224, 210], [224, 198, 162], warmT),
                    mixRgb([164, 152, 138], [142, 112, 82], warmT)
                ];
                stormRgb = mixRgb([242, 234, 216], [214, 142, 92], warmT * 0.55);
            } else if (pc.includes('helium')) {
                // True Helium-Rich / Helium Gas Giants (wild temperature-spanning cloud displays per CMDR Arcanic)
                const hotT = clamp01((temp - 150) / 700);
                stops = [
                    mixRgb([124, 118, 154], [164, 108, 126], hotT),
                    mixRgb([168, 164, 198], [208, 154, 142], hotT),
                    mixRgb([214, 210, 236], [242, 212, 182], hotT),
                    mixRgb([144, 148, 182], [182, 132, 148], hotT)
                ];
                stormRgb = [238, 228, 246];
            } else {
                stops = [[138, 118, 96], [188, 164, 136], [226, 208, 182], [158, 136, 112]];
            }

            const jR = jitter(10), jG = jitter(8), jB = jitter(8);
            return {
                mode: 'gas',
                stops: stops.map(s => shiftRgb(s, jR, jG, jB)),
                stormRgb: shiftRgb(stormRgb, jR * 0.6, jG * 0.6, jB * 0.6),
                thermalGlow,
                atmo
            };
        }

        // 3. EARTH-LIKE WORLD
        if (pc.includes('earthlike')) {
            const coldT = clamp01((292 - temp) / 55);
            return {
                mode: 'elw',
                oceanDeep: shiftRgb([22, 70, 140], jitter(6), jitter(8), jitter(10)),
                oceanShallow: shiftRgb([42, 136, 194], jitter(8), jitter(10), jitter(10)),
                landLow: shiftRgb([56, 138, 72], jitter(10), jitter(12), jitter(8)),
                landMid: shiftRgb([144, 138, 88], jitter(12), jitter(10), jitter(8)),
                landHigh: shiftRgb([136, 128, 120], jitter(8), jitter(8), jitter(8)),
                iceCapLat: lerp(0.84, 0.56, coldT),
                cloudCoverage: 0.48 + rng() * 0.14,
                atmo: { hasAtmo: true, isGas: false, landable: false, rgb: [98, 192, 255], haloRgb: [98, 192, 255], strength: 0.72, thickDeck: false, rareVariant: null }
            };
        }

        // 4. WATER WORLD
        if (pc.includes('water world')) {
            const frozenT = clamp01((268 - temp) / 55);
            const steamT = clamp01((temp - 315) / 90);
            return {
                mode: 'water',
                oceanDeep: shiftRgb([18, 68, 146], jitter(6), jitter(10), jitter(12)),
                oceanMid: shiftRgb([38, 124, 198], jitter(8), jitter(10), jitter(12)),
                iceCapLat: lerp(0.88, 0.12, frozenT),
                cloudCoverage: clamp01(0.42 + steamT * 0.36 + rng() * 0.12),
                atmo: {
                    hasAtmo: true,
                    isGas: false,
                    landable: !!b.landable,
                    rgb: atmo.hasAtmo ? atmo.rgb : [96, 194, 255],
                    haloRgb: atmo.hasAtmo ? atmo.haloRgb : [96, 194, 255],
                    strength: Math.max(0.54, atmo.strength),
                    thickDeck: false,
                    rareVariant: atmo.rareVariant
                }
            };
        }

        // 5. AMMONIA WORLD
        if (pc.includes('ammonia')) {
            return {
                mode: 'ammonia',
                seaDark: shiftRgb([96, 66, 38], jitter(8), jitter(6), jitter(4)),
                landMid: shiftRgb([168, 128, 82], jitter(12), jitter(10), jitter(8)),
                landHi: shiftRgb([216, 182, 132], jitter(12), jitter(10), jitter(8)),
                cloudCoverage: 0.44 + rng() * 0.16,
                cloudRgb: [236, 204, 156],
                atmo: { hasAtmo: true, isGas: false, landable: false, rgb: [228, 174, 96], haloRgb: [228, 174, 96], strength: 0.68, thickDeck: false, rareVariant: null }
            };
        }

        // 6. SOLID WORLDS: ICY / ROCKY ICE / ROCKY / HIGH METAL CONTENT / METAL RICH
        // (All solid worlds ALWAYS render their real cratered/rocky/icy surface; thick cloud-forming atmospheres add a marbled cloud overlay rather than Gas Giant stripes!)
        const isIcy = pc.includes('icy') && !pc.includes('rocky ice');
        const isRockyIce = pc.includes('rocky ice');
        const isMetalRich = pc.includes('metal rich');
        const isHmc = pc.includes('high metal content');

        const fePct = getMaterialFraction(b, 'iron') + getMaterialFraction(b, 'nickel');
        const sPct = getMaterialFraction(b, 'sulphur');
        const cPct = getMaterialFraction(b, 'carbon');

        let cDark, cMid, cHi;
        const iceFrac = comp ? Number(comp.ice || 0) : (isIcy ? 0.85 : (isRockyIce ? 0.45 : 0));
        const metalFrac = comp ? Number(comp.metal || 0) : (isMetalRich ? 0.85 : (isHmc ? 0.42 : 0.12));

        if (isIcy || iceFrac > 0.62) {
            // Calibrated directly to LP 933-24 3 b, 3 c, 3 d, 3 e, 3 g, 3 h, 3 i & 6:
            // Bright snow-white, ivory-white, pale warm-cream, or cool cratered light-grey (NEVER cyan-blue!)
            const iceTone = rng();
            if (iceTone < 0.48) {
                cDark = [164, 168, 172];
                cMid = [220, 223, 226];
                cHi = [248, 249, 251];
            } else if (iceTone < 0.78) {
                cDark = [156, 144, 140];
                cMid = [208, 196, 188];
                cHi = [242, 232, 224];
            } else {
                cDark = [118, 120, 124];
                cMid = [168, 170, 174];
                cHi = [214, 216, 220];
            }
            if (atmo.hasAtmo && Number(b.pressureAtm || 0) >= 1.5) {
                cDark = mixRgb(cDark, [196, 198, 202], 0.45);
                cMid = mixRgb(cMid, [236, 238, 240], 0.55);
                cHi = [252, 252, 254];
            }
        } else if (isRockyIce || iceFrac > 0.28) {
            cDark = [104, 102, 108];
            cMid = [164, 168, 174];
            cHi = [226, 230, 236];
        } else if (isMetalRich || metalFrac > 0.62) {
            const warmRust = temp > 420 ? 0.42 : 0.20;
            cDark = mixRgb([78, 72, 74], [96, 68, 56], warmRust);
            cMid = mixRgb([146, 132, 122], [180, 124, 96], warmRust);
            cHi = mixRgb([204, 188, 174], [228, 176, 144], warmRust);
        } else if (isHmc || metalFrac > 0.28) {
            // Calibrated to Ushornt KV-Y d1 6 (67.2% Rock / 32.8% Metal, 156K): sandy-ochre highlands with darker basalt/iron-carbon craters
            const rustBias = clamp01((fePct - 18) / 24 + (temp > 320 ? 0.22 : 0));
            const sulphurBias = clamp01((sPct - 14) / 16 + (volc.includes('silicate') || volc.includes('sulphur') ? 0.20 : 0));
            const carbonBias = clamp01((cPct - 10) / 16);
            cDark = [86, 80, 74];
            cMid = [160, 146, 128];
            cHi = [214, 198, 176];
            if (rustBias > 0.12) {
                cDark = mixRgb(cDark, [96, 70, 58], rustBias * 0.48);
                cMid = mixRgb(cMid, [178, 134, 104], rustBias * 0.48);
                cHi = mixRgb(cHi, [226, 186, 152], rustBias * 0.40);
            }
            if (sulphurBias > 0.18) {
                cMid = mixRgb(cMid, [190, 176, 122], sulphurBias * 0.38);
                cHi = mixRgb(cHi, [228, 216, 162], sulphurBias * 0.38);
            }
            if (carbonBias > 0.15) {
                cDark = mixRgb(cDark, [62, 64, 70], carbonBias * 0.45);
            }
        } else {
            // Rocky body: neutral regolith grey, sandy tan, or soft dusty brown
            const darkBias = clamp01((cPct - 10) / 14);
            const warmBias = rng() * 0.65;
            cDark = mixRgb([84, 80, 78], [98, 82, 70], warmBias);
            cMid = mixRgb([148, 142, 138], [174, 150, 128], warmBias);
            cHi = mixRgb([202, 196, 190], [222, 200, 176], warmBias);
            if (darkBias > 0.2) {
                cDark = mixRgb(cDark, [58, 56, 56], darkBias * 0.45);
                cMid = mixRgb(cMid, [108, 104, 102], darkBias * 0.40);
            }
        }

        const jR = jitter(10), jG = jitter(8), jB = jitter(8);
        return {
            mode: (isIcy || iceFrac > 0.62) ? 'icy' : 'solid',
            cDark: shiftRgb(cDark, jR * 0.5, jG * 0.5, jB * 0.5),
            cMid: shiftRgb(cMid, jR * 0.8, jG * 0.8, jB * 0.8),
            cHi: shiftRgb(cHi, jR * 0.6, jG * 0.6, jB * 0.6),
            isIcy: isIcy || iceFrac > 0.62,
            isRockyIce: isRockyIce || (iceFrac > 0.28 && iceFrac <= 0.62),
            cloudCoverage: atmo.cloudCoverage || 0,
            cloudOpacity: atmo.cloudOpacity || 0,
            cloudRgb: atmo.cloudRgb || [236, 240, 246],
            atmo
        };
    }

    // -------------------------------------------------------------------------
    // PROCEDURAL EQUIRECTANGULAR TEXTURE GENERATOR (128x64 STD | 256x128 HD)
    // -------------------------------------------------------------------------
    function generatePlanetTexture(b, seedKey, texW = 128, texH = 64) {
        const seed = hashStr32(seedKey);
        const rng = createSeededRng(seed);
        const pal = resolveBodyPalette(b, seed);

        const count = texW * texH;
        const albedo = new Uint8Array(count * 3);
        const height = new Float32Array(count);
        const bumpLon = new Int8Array(count);
        const bumpLat = new Int8Array(count);
        const specMask = new Uint8Array(count);
        const emissive = new Uint8Array(count * 3);
        const cloudAlpha = new Uint8Array(count);
        let hasEmissive = false;
        let hasClouds = false;

        const craters = [];
        if (pal.mode === 'solid' || pal.mode === 'icy' || pal.mode === 'lava') {
            const crCount = pal.mode === 'icy' ? 12 : (pal.mode === 'lava' ? 12 : 18);
            for (let k = 0; k < crCount; k++) {
                const clon = (rng() * 2 - 1) * Math.PI;
                const clat = Math.asin(rng() * 1.7 - 0.85);
                const cCosLat = Math.cos(clat);
                craters.push({
                    x: cCosLat * Math.sin(clon),
                    y: Math.sin(clat),
                    z: cCosLat * Math.cos(clon),
                    rad: 0.09 + rng() * 0.21,
                    depth: 0.20 + rng() * 0.26
                });
            }
        }

        const storms = [];
        if (pal.mode === 'gas') {
            const stCount = 3 + Math.floor(rng() * 3);
            for (let k = 0; k < stCount; k++) {
                storms.push({
                    lon: (rng() * 2 - 1) * Math.PI,
                    lat: (rng() * 1.15 - 0.575),
                    rx: 0.16 + rng() * 0.24,
                    ry: 0.06 + rng() * 0.09,
                    sign: rng() > 0.42 ? 1 : -1
                });
            }
        }

        const hotspots = [];
        if (pal.mode === 'lava') {
            const hsCount = 5 + Math.floor(pal.lavaIntensity * 6);
            for (let k = 0; k < hsCount; k++) {
                const hlon = (rng() * 2 - 1) * Math.PI;
                const hlat = Math.asin(rng() * 1.65 - 0.825);
                const hc = Math.cos(hlat);
                hotspots.push({
                    x: hc * Math.sin(hlon),
                    y: Math.sin(hlat),
                    z: hc * Math.cos(hlon),
                    rad: 0.10 + rng() * (0.12 + pal.lavaIntensity * 0.11)
                });
            }
        }

        const bandFreq = 5.5 + rng() * 5.0;
        const bandPhase = rng() * TWO_PI;
        const octHi = texW >= 256 ? 5 : 4;

        for (let py = 0; py < texH; py++) {
            const lat = ((py + 0.5) / texH - 0.5) * Math.PI;
            const sinLat = Math.sin(lat);
            const cosLat = Math.cos(lat);
            const absLat = Math.abs(sinLat);

            for (let px = 0; px < texW; px++) {
                const lon = ((px + 0.5) / texW - 0.5) * TWO_PI;
                const sx = cosLat * Math.sin(lon);
                const sy = sinLat;
                const sz = cosLat * Math.cos(lon);

                const idx = py * texW + px;
                const idx3 = idx * 3;
                let col = [160, 160, 160];
                let hVal = 0.5;

                if (pal.mode === 'gas') {
                    const warp1 = fbm3D(sx * 2.2, sy * 3.8, sz * 2.2, seed + 11, 3) - 0.5;
                    const warp2 = fbm3D(sx * 4.6 + warp1 * 1.6, sy * 7.5, sz * 4.6 + warp1 * 1.6, seed + 37, 3) - 0.5;
                    const turbLat = sy + warp1 * 0.18 + warp2 * 0.08;
                    const bandWave = Math.sin(turbLat * bandFreq * Math.PI + bandPhase) * 0.5 + 0.5;
                    const fineBand = Math.sin(turbLat * bandFreq * 2.35 * Math.PI + warp2 * 3.2) * 0.5 + 0.5;
                    const tBand = clamp01(bandWave * 0.68 + fineBand * 0.32);

                    const stops = pal.stops;
                    const segF = tBand * (stops.length - 1);
                    const s0 = Math.min(stops.length - 2, Math.floor(segF));
                    col = mixRgb(stops[s0], stops[s0 + 1], segF - s0);

                    if (absLat > 0.72) {
                        const pDark = clamp01((absLat - 0.72) / 0.28) * 0.24;
                        col = mixRgb(col, stops[0], pDark);
                    }

                    let stormH = 0;
                    for (let si = 0; si < storms.length; si++) {
                        const st = storms[si];
                        let dLon = lon - st.lon;
                        if (dLon > Math.PI) dLon -= TWO_PI;
                        if (dLon < -Math.PI) dLon += TWO_PI;
                        const dLat = lat - st.lat;
                        const d2 = (dLon * dLon) / (st.rx * st.rx) + (dLat * dLat) / (st.ry * st.ry);
                        if (d2 < 1.0) {
                            const f = 1.0 - d2;
                            const swirl = f * f;
                            const tgt = st.sign > 0 ? (pal.stormRgb || stops[2]) : stops[0];
                            col = mixRgb(col, tgt, swirl * 0.70);
                            stormH += swirl * 0.35;
                        }
                    }

                    hVal = 0.5 + (tBand - 0.5) * 0.26 + warp2 * 0.14 + stormH;

                    if (pal.thermalGlow > 0.05) {
                        const glowBand = clamp01((1.0 - tBand) * 1.45 - 0.55) * pal.thermalGlow * (1.0 - absLat * 0.65);
                        if (glowBand > 0.04) {
                            hasEmissive = true;
                            emissive[idx3] = clamp255(Math.round(glowBand * 255));
                            emissive[idx3 + 1] = clamp255(Math.round(glowBand * glowBand * 140));
                            emissive[idx3 + 2] = clamp255(Math.round(glowBand * glowBand * 32));
                        }
                    }
                } else if (pal.mode === 'elw') {
                    const cont = fbm3D(sx * 2.1, sy * 2.1, sz * 2.1, seed + 17, octHi);
                    const detail = fbm3D(sx * 5.8, sy * 5.8, sz * 5.8, seed + 53, 3);
                    const elev = cont * 0.78 + detail * 0.22;

                    if (absLat > pal.iceCapLat + (detail - 0.5) * 0.10) {
                        col = [238, 246, 252];
                        hVal = 0.64;
                        specMask[idx] = 65;
                    } else if (elev < 0.51) {
                        const depthT = clamp01(elev / 0.51);
                        col = mixRgb(pal.oceanDeep, pal.oceanShallow, depthT * depthT);
                        hVal = 0.42;
                        specMask[idx] = 215;
                    } else {
                        const landT = clamp01((elev - 0.51) / 0.36);
                        if (landT < 0.45) {
                            const dryLat = clamp01(1.0 - Math.abs(absLat - 0.28) * 3.2) * (detail > 0.52 ? 0.55 : 0.12);
                            col = mixRgb(pal.landLow, pal.landMid, landT / 0.45 * 0.45 + dryLat);
                        } else if (landT < 0.80) {
                            col = mixRgb(pal.landMid, pal.landHigh, (landT - 0.45) / 0.35);
                        } else {
                            col = mixRgb(pal.landHigh, [238, 242, 246], (landT - 0.80) / 0.20);
                        }
                        hVal = 0.50 + landT * 0.48;
                    }

                    const cl = fbm3D(sx * 2.9 + 3.1, sy * 3.6, sz * 2.9 - 1.7, seed + 211, octHi);
                    const cMask = clamp01((cl - (1.0 - pal.cloudCoverage)) * 3.1);
                    if (cMask > 0.04) {
                        hasClouds = true;
                        cloudAlpha[idx] = clamp255(Math.round(cMask * 235));
                    }
                } else if (pal.mode === 'water') {
                    const wave = fbm3D(sx * 3.1, sy * 3.1, sz * 3.1, seed + 29, 3);
                    if (absLat > pal.iceCapLat + (wave - 0.5) * 0.14) {
                        col = mixRgb([204, 228, 244], [242, 250, 255], wave);
                        hVal = 0.60 + wave * 0.14;
                        specMask[idx] = 90;
                    } else {
                        col = mixRgb(pal.oceanDeep, pal.oceanMid, wave);
                        hVal = 0.44;
                        specMask[idx] = 230;
                    }
                    const cl = fbm3D(sx * 2.8 - 2.3, sy * 3.4, sz * 2.8 + 4.1, seed + 241, octHi);
                    const cMask = clamp01((cl - (1.0 - pal.cloudCoverage)) * 2.8);
                    if (cMask > 0.04) {
                        hasClouds = true;
                        cloudAlpha[idx] = clamp255(Math.round(cMask * 225));
                    }
                } else if (pal.mode === 'ammonia') {
                    const n1 = fbm3D(sx * 2.4, sy * 2.4, sz * 2.4, seed + 41, octHi);
                    const n2 = fbm3D(sx * 6.0, sy * 6.0, sz * 6.0, seed + 79, 3);
                    const elev = n1 * 0.75 + n2 * 0.25;
                    if (elev < 0.46) {
                        col = mixRgb(pal.seaDark, pal.landMid, elev / 0.46 * 0.45);
                        hVal = 0.42;
                        specMask[idx] = 110;
                    } else {
                        const lt = clamp01((elev - 0.46) / 0.42);
                        col = mixRgb(pal.landMid, pal.landHi, lt);
                        hVal = 0.50 + lt * 0.44;
                    }
                    const cl = fbm3D(sx * 3.2, sy * 4.4, sz * 3.2, seed + 271, 3);
                    const cMask = clamp01((cl - (1.0 - pal.cloudCoverage)) * 2.7);
                    if (cMask > 0.05) {
                        hasClouds = true;
                        cloudAlpha[idx] = clamp255(Math.round(cMask * 190));
                    }
                } else if (pal.mode === 'lava') {
                    const n1 = fbm3D(sx * 2.8, sy * 2.8, sz * 2.8, seed + 61, octHi);
                    const ridge = ridged3D(sx * 3.6, sy * 3.6, sz * 3.6, seed + 109, 3);

                    let craterMod = 0;
                    for (let ci = 0; ci < craters.length; ci++) {
                        const cr = craters[ci];
                        const dx = sx - cr.x, dy = sy - cr.y, dz = sz - cr.z;
                        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
                        if (d < cr.rad) {
                            const u = d / cr.rad;
                            if (u < 0.78) craterMod -= cr.depth * (1.0 - (u / 0.78) * (u / 0.78));
                            else craterMod += cr.depth * 0.34 * Math.sin(((u - 0.78) / 0.22) * Math.PI);
                        }
                    }

                    const surfT = clamp01(n1 * 0.72 + (1 - ridge) * 0.28 + craterMod * 0.45);
                    col = surfT < 0.5
                        ? mixRgb(pal.cDark, pal.cMid, surfT * 2)
                        : mixRgb(pal.cMid, pal.cHi, (surfT - 0.5) * 2);
                    hVal = clamp01(0.50 + (n1 - 0.5) * 0.45 + craterMod);

                    let pocketHeat = 0;
                    for (let hi = 0; hi < hotspots.length; hi++) {
                        const hs = hotspots[hi];
                        const dx = sx - hs.x, dy = sy - hs.y, dz = sz - hs.z;
                        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
                        if (d < hs.rad) {
                            const u = 1.0 - d / hs.rad;
                            pocketHeat = Math.max(pocketHeat, u * u);
                        }
                    }

                    const veinThreshold = lerp(0.88, 0.76, pal.lavaIntensity);
                    const vein = clamp01((ridge - veinThreshold) / Math.max(0.06, 1.0 - veinThreshold));
                    const pocketCore = clamp01((pocketHeat * (0.55 + n1 * 0.72) - (0.40 - pal.lavaIntensity * 0.14)) * 2.4);
                    const lavaHeat = clamp01(Math.max(pocketCore, vein * (0.30 + pocketHeat * 0.90)));

                    if (lavaHeat > 0.06) {
                        hasEmissive = true;
                        col = mixRgb(col, [24, 14, 10], clamp01(lavaHeat * 0.65));
                        emissive[idx3] = clamp255(Math.round(lerp(185, 255, lavaHeat) * clamp01(lavaHeat * 1.4)));
                        emissive[idx3 + 1] = clamp255(Math.round(lerp(36, 224, lavaHeat * lavaHeat) * clamp01(lavaHeat * 1.2)));
                        emissive[idx3 + 2] = clamp255(Math.round(lerp(4, 90, lavaHeat * lavaHeat * lavaHeat) * lavaHeat));
                        hVal = Math.max(0.18, hVal - lavaHeat * 0.20);
                    }
                } else {
                    const n1 = fbm3D(sx * 2.6, sy * 2.6, sz * 2.6, seed + 71, octHi);
                    const n2 = ridged3D(sx * 4.4, sy * 4.4, sz * 4.4, seed + 149, 3);
                    let craterMod = 0;
                    for (let ci = 0; ci < craters.length; ci++) {
                        const cr = craters[ci];
                        const dx = sx - cr.x, dy = sy - cr.y, dz = sz - cr.z;
                        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
                        if (d < cr.rad) {
                            const u = d / cr.rad;
                            if (u < 0.76) craterMod -= cr.depth * (1.0 - (u / 0.76) * (u / 0.76));
                            else craterMod += cr.depth * 0.34 * Math.sin(((u - 0.76) / 0.24) * Math.PI);
                        }
                    }

                    const t = clamp01(n1 * 0.74 + (pal.isIcy ? n2 * 0.26 : (1 - n2) * 0.22) + craterMod * 0.36);
                    col = t < 0.5
                        ? mixRgb(pal.cDark, pal.cMid, t * 2)
                        : mixRgb(pal.cMid, pal.cHi, (t - 0.5) * 2);
                    if (pal.isIcy) {
                        if (n2 > 0.76) col = mixRgb(col, [246, 248, 250], (n2 - 0.76) * 2.0);
                        specMask[idx] = Math.round(35 + t * 35);
                    } else if (pal.isRockyIce && absLat > 0.58) {
                        col = mixRgb(col, [232, 236, 240], clamp01((absLat - 0.58) / 0.34) * 0.65);
                        specMask[idx] = 35;
                    }
                    hVal = clamp01(0.5 + (n1 - 0.5) * 0.38 + (n2 - 0.5) * 0.20 + craterMod);

                    // Soft marbled atmospheric clouds/haze over solid worlds (zero Gas Giant banding!)
                    if (pal.cloudCoverage > 0.04 && pal.cloudOpacity > 0.04) {
                        const cl = fbm3D(sx * 2.7 + 1.9, sy * 3.1, sz * 2.7 - 2.3, seed + 293, 3);
                        const cMask = clamp01((cl - (1.0 - pal.cloudCoverage)) * 2.6);
                        if (cMask > 0.04) {
                            hasClouds = true;
                            cloudAlpha[idx] = clamp255(Math.round(cMask * pal.cloudOpacity * 255));
                        }
                    }
                }

                albedo[idx3] = clamp255(Math.round(col[0]));
                albedo[idx3 + 1] = clamp255(Math.round(col[1]));
                albedo[idx3 + 2] = clamp255(Math.round(col[2]));
                height[idx] = hVal;
            }
        }

        const bumpScale = (pal.mode === 'gas' ? 28 : (pal.isIcy ? 62 : 88)) * (texW / 128);
        for (let py = 0; py < texH; py++) {
            const pyU = Math.max(0, py - 1);
            const pyD = Math.min(texH - 1, py + 1);
            for (let px = 0; px < texW; px++) {
                const pxL = (px - 1 + texW) & (texW - 1);
                const pxR = (px + 1) & (texW - 1);
                const idx = py * texW + px;
                const dLon = (height[py * texW + pxR] - height[py * texW + pxL]) * bumpScale;
                const dLat = (height[pyD * texW + px] - height[pyU * texW + px]) * bumpScale;
                bumpLon[idx] = Math.max(-120, Math.min(120, Math.round(dLon)));
                bumpLat[idx] = Math.max(-120, Math.min(120, Math.round(dLat)));
            }
        }

        return { texW, texH, albedo, bumpLon, bumpLat, specMask, emissive, cloudAlpha, hasEmissive, hasClouds, pal };
    }

    // -------------------------------------------------------------------------
    // PROCEDURAL STAR TEXTURE (INCLUDING BANDED CLASS T & MOTTLED CLASS L)
    // -------------------------------------------------------------------------
    function parseHexRgb(hex, fallback) {
        const s = String(hex || '').trim();
        if (/^#[0-9a-f]{6}$/i.test(s)) {
            return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
        }
        return fallback;
    }

    function generateStarTexture(starPal, seedKey, texW = 128, texH = 64) {
        const seed = hashStr32(seedKey + '|star');
        const cCore = parseHexRgb(starPal?.core, [255, 250, 224]);
        const cMid = parseHexRgb(starPal?.mid, [255, 210, 118]);
        const cGlow = parseHexRgb(starPal?.glow, [255, 138, 38]);
        const bdKind = starPal?.brownDwarf || '';

        const count = texW * texH;
        const albedo = new Uint8Array(count * 3);
        const oct = texW >= 256 ? 4 : 3;

        for (let py = 0; py < texH; py++) {
            const lat = ((py + 0.5) / texH - 0.5) * Math.PI;
            const sinLat = Math.sin(lat);
            const cosLat = Math.cos(lat);
            for (let px = 0; px < texW; px++) {
                const lon = ((px + 0.5) / texW - 0.5) * TWO_PI;
                const sx = cosLat * Math.sin(lon);
                const sy = sinLat;
                const sz = cosLat * Math.cos(lon);

                let col;
                if (bdKind === 'T' || bdKind === 'Y') {
                    // Authentic Elite Dangerous T/Y brown dwarfs: deep plum-magenta swirling cloud decks with warm glowing equatorial belts
                    const warp1 = fbm3D(sx * 1.9, sy * 2.6, sz * 1.9, seed + 23, 3) - 0.5;
                    const warp2 = fbm3D(sx * 4.2, sy * 5.2, sz * 4.2, seed + 61, 3) - 0.5;
                    const b1 = Math.sin((sy + warp1 * 0.28) * 3.1 * Math.PI) * 0.5 + 0.5;
                    const b2 = Math.sin((sy * 1.8 + warp2 * 0.22 + 0.7) * 3.8 * Math.PI) * 0.5 + 0.5;
                    const wisps = fbm3D(sx * 3.6 + warp1 * 1.2, sy * 7.0, sz * 3.6 + warp2 * 1.2, seed + 109, 3);
                    const polarDark = clamp01(1.0 - Math.pow(Math.abs(sy), 1.75) * 0.48);
                    const tVal = clamp01((b1 * 0.54 + b2 * 0.22 + wisps * 0.24) * polarDark);
                    const deepPlum = [cGlow[0] * 0.72, cGlow[1] * 0.62, cGlow[2] * 0.85];
                    if (tVal < 0.34) {
                        col = mixRgb(deepPlum, cGlow, tVal / 0.34);
                    } else if (tVal < 0.74) {
                        col = mixRgb(cGlow, cMid, (tVal - 0.34) / 0.40);
                    } else {
                        col = mixRgb(cMid, cCore, (tVal - 0.74) / 0.26);
                    }
                } else if (bdKind === 'L') {
                    // Vivid crimson-magenta mottled convective cells (Noonitokomu L0 V!)
                    const g1 = fbm3D(sx * 3.4, sy * 3.4, sz * 3.4, seed + 29, oct);
                    const g2 = ridged3D(sx * 5.2, sy * 5.2, sz * 5.2, seed + 71, 2);
                    const t = clamp01(g1 * 0.65 + g2 * 0.35);
                    col = t < 0.45
                        ? mixRgb(cGlow, cMid, t / 0.45)
                        : mixRgb(cMid, cCore, (t - 0.45) / 0.55);
                } else {
                    const g1 = fbm3D(sx * 4.2, sy * 4.2, sz * 4.2, seed + 19, oct);
                    const g2 = ridged3D(sx * 7.8, sy * 7.8, sz * 7.8, seed + 83, 2);
                    const gran = clamp01(g1 * 0.58 + g2 * 0.42);
                    if (gran < 0.24) {
                        col = mixRgb([cGlow[0] * 0.62, cGlow[1] * 0.55, cGlow[2] * 0.52], cGlow, gran / 0.24);
                    } else if (gran < 0.65) {
                        col = mixRgb(cGlow, cMid, (gran - 0.24) / 0.41);
                    } else {
                        col = mixRgb(cMid, cCore, (gran - 0.65) / 0.35);
                    }
                }

                const idx3 = (py * texW + px) * 3;
                albedo[idx3] = clamp255(Math.round(col[0]));
                albedo[idx3 + 1] = clamp255(Math.round(col[1]));
                albedo[idx3 + 2] = clamp255(Math.round(col[2]));
            }
        }

        return { texW, texH, albedo, cCore, cMid, cGlow, bdKind };
    }

    // -------------------------------------------------------------------------
    // SPHERE RASTERIZERS (BRIGHT 2D CARTOGRAPHICS MODE vs DRAMATIC 3D ORRERY MODE)
    // -------------------------------------------------------------------------
    function getPrMapVisualCfg() {
        const cfg = (typeof window.getMapVisualsConfig === 'function') ? window.getMapVisualsConfig() : null;
        return {
            atmoIntensity: (cfg && cfg.atmoIntensity !== undefined) ? Math.max(0, Math.min(2.0, Number(cfg.atmoIntensity))) : 1.0,
            atmoRedDamp: (cfg && cfg.atmoRedDamp !== undefined) ? Math.max(0.30, Math.min(1.20, Number(cfg.atmoRedDamp))) : 0.72
        };
    }

    function rasterizePlanetSphere(entry, size, spinPhase, lx, ly, lz, starTintRgb, light2, isMapStyle, atmoScale = 1.0, flatLit = false) {
        const lut = getSphereLut(size);
        const tex = entry.tex;
        const texW = tex.texW;
        const texH = tex.texH;
        const texWMask = texW - 1;

        if (!entry.canvas || entry.canvas.width !== size) {
            entry.canvas = document.createElement('canvas');
            entry.canvas.width = size;
            entry.canvas.height = size;
            entry.ctx = entry.canvas.getContext('2d');
            entry.imgData = entry.ctx.createImageData(size, size);
        }

        const data = entry.imgData.data;
        data.fill(0);

        const albedo = tex.albedo;
        const bumpLon = tex.bumpLon;
        const bumpLat = tex.bumpLat;
        const specMask = tex.specMask;
        const emissive = tex.emissive;
        const cloudAlpha = tex.cloudAlpha;
        const hasEmissive = tex.hasEmissive;
        const hasClouds = tex.hasClouds;
        const atmo = tex.pal.atmo;
        const hasAtmo = !!(atmo && atmo.hasAtmo);
        const atmoR = hasAtmo ? atmo.rgb[0] : 0;
        const atmoG = hasAtmo ? atmo.rgb[1] : 0;
        const atmoB = hasAtmo ? atmo.rgb[2] : 0;
        const atmoStr = hasAtmo ? atmo.strength : 0;
        const cRgb = tex.pal.cloudRgb || (tex.pal.mode === 'ammonia' ? [236, 204, 156] : [250, 252, 255]);
        const cBaseR = cRgb[0], cBaseG = cRgb[1], cBaseB = cRgb[2];

        const lLen = Math.hypot(lx, ly, lz) || 1;
        const Lx = lx / lLen, Ly = ly / lLen, Lz = lz / lLen;
        // 2D System Map & flatLit mode use neutral studio illumination so true surface colors show everywhere
        const sR = (isMapStyle || flatLit) ? 1.0 : (starTintRgb ? starTintRgb[0] : 1.0);
        const sG = (isMapStyle || flatLit) ? 1.0 : (starTintRgb ? starTintRgb[1] : 1.0);
        const sB = (isMapStyle || flatLit) ? 1.0 : (starTintRgb ? starTintRgb[2] : 1.0);

        const hasL2 = !isMapStyle && !flatLit && !!(light2 && light2.strength > 0.02);
        let L2x = 0, L2y = 0, L2z = 0, s2R = 1, s2G = 1, s2B = 1, l2Str = 0;
        if (hasL2) {
            const len2 = Math.hypot(light2.lx, light2.ly, light2.lz) || 1;
            L2x = light2.lx / len2;
            L2y = light2.ly / len2;
            L2z = light2.lz / len2;
            s2R = light2.rgb ? light2.rgb[0] : 1.0;
            s2G = light2.rgb ? light2.rgb[1] : 1.0;
            s2B = light2.rgb ? light2.rgb[2] : 1.0;
            l2Str = light2.strength;
        }

        const hxRaw = Lx, hyRaw = Ly, hzRaw = Lz + 1.0;
        const hLen = Math.hypot(hxRaw, hyRaw, hzRaw) || 1;
        const Hx = hxRaw / hLen, Hy = hyRaw / hLen, Hz = hzRaw / hLen;

        const invTwoPi = 1 / TWO_PI;
        const invPi = 1 / Math.PI;
        const cloudPhase = spinPhase * 1.24 + 0.85;
        const bumpStrength = (tex.pal.mode === 'gas') ? 0.0020 : 0.0046;

        const count = lut.count;
        const idxArr = lut.idx;
        const nxArr = lut.nx;
        const nyArr = lut.ny;
        const nzArr = lut.nz;
        const latArr = lut.lat;
        const lonArr = lut.lon;
        const edgeArr = lut.edgeA;
        const fresnelArr = lut.fresnel;

        for (let i = 0; i < count; i++) {
            const nx = nxArr[i];
            const ny = nyArr[i];
            const nz = nzArr[i];

            let u = (lonArr[i] - spinPhase) * invTwoPi + 0.5;
            u -= Math.floor(u);
            const v = latArr[i] * invPi + 0.5;
            const fx = u * texW - 0.5;
            const fy = v * texH - 0.5;
            const x0 = Math.floor(fx) & texWMask;
            const x1 = (x0 + 1) & texWMask;
            const y0 = Math.min(texH - 1, Math.max(0, Math.floor(fy)));
            const y1 = Math.min(texH - 1, y0 + 1);
            const wx = fx - Math.floor(fx);
            const wy = fy - Math.floor(fy);
            const invWx = 1.0 - wx;
            const invWy = 1.0 - wy;
            const w00 = invWx * invWy;
            const w10 = wx * invWy;
            const w01 = invWx * wy;
            const w11 = wx * wy;
            const i00 = (y0 * texW + x0) * 3;
            const i10 = (y0 * texW + x1) * 3;
            const i01 = (y1 * texW + x0) * 3;
            const i11 = (y1 * texW + x1) * 3;
            const tx = (u * texW) & texWMask;
            const ty = Math.min(texH - 1, Math.max(0, (v * texH) | 0));
            const tIdx = ty * texW + tx;
            const tIdx3 = tIdx * 3;

            const bLon = bumpLon[tIdx] * bumpStrength;
            const bLat = bumpLat[tIdx] * bumpStrength;
            const pnx = nx - nz * bLon;
            const pny = ny - bLat;
            const pnz = nz + nx * bLon;

            const ndlRaw = pnx * Lx + pny * Ly + pnz * Lz;
            let diffuse, shade;
            if (flatLit) {
                // Live lighting & shadows OFF: full even illumination across the entire sphere with subtle 3D limb clarity
                diffuse = 1.0;
                shade = 0.88 + 0.14 * Math.sqrt(nz);
            } else if (isMapStyle) {
                // Soft 3D Cartographics shading: full sphere legible with smooth 3D limb falloff (matches in-game System Map!)
                diffuse = clamp01((ndlRaw + 0.36) / 1.36);
                const limbSoft = 0.72 + 0.28 * Math.sqrt(nz);
                shade = (0.34 + 0.72 * diffuse) * limbSoft;
            } else {
                const wrap = hasAtmo ? 0.14 : 0.06;
                diffuse = clamp01((ndlRaw + wrap) / (1.0 + wrap));
                shade = 0.075 + 0.96 * (diffuse * (0.78 + 0.22 * diffuse));
            }

            let litR = shade * sR;
            let litG = shade * sG;
            let litB = shade * sB;

            if (hasL2) {
                const ndl2 = clamp01((pnx * L2x + pny * L2y + pnz * L2z + 0.10) / 1.10);
                if (ndl2 > 0.01) {
                    const sh2 = ndl2 * (0.78 + 0.22 * ndl2) * l2Str;
                    litR += sh2 * s2R;
                    litG += sh2 * s2G;
                    litB += sh2 * s2B;
                }
            }

            const aR = albedo[i00] * w00 + albedo[i10] * w10 + albedo[i01] * w01 + albedo[i11] * w11;
            const aG = albedo[i00 + 1] * w00 + albedo[i10 + 1] * w10 + albedo[i01 + 1] * w01 + albedo[i11 + 1] * w11;
            const aB = albedo[i00 + 2] * w00 + albedo[i10 + 2] * w10 + albedo[i01 + 2] * w01 + albedo[i11 + 2] * w11;
            let r = aR * litR;
            let g = aG * litG;
            let b = aB * litB;

            const spM = specMask[tIdx];
            if (!flatLit && spM > 0 && ndlRaw > 0.04) {
                const ndh = clamp01(pnx * Hx + pny * Hy + pnz * Hz);
                const ndh2 = ndh * ndh;
                const ndh4 = ndh2 * ndh2;
                const ndh16 = ndh4 * ndh4 * ndh4 * ndh4;
                const glint = ndh16 * (spM / 255) * (isMapStyle ? 0.45 : 0.72) * clamp01(ndlRaw * 2.2);
                r += 250 * sR * glint;
                g += 246 * sG * glint;
                b += 238 * sB * glint;
            }

            if (hasClouds) {
                let cu = (lonArr[i] - cloudPhase) * invTwoPi + 0.5;
                cu -= Math.floor(cu);
                const ctx2 = (cu * texW) & texWMask;
                const cA = cloudAlpha[ty * texW + ctx2] / 255;
                if (cA > 0.02) {
                    const cNdl = flatLit ? 1.0 : clamp01((nx * Lx + ny * Ly + nz * Lz + (isMapStyle ? 0.38 : 0.16)) / (isMapStyle ? 1.38 : 1.16));
                    const cBase = flatLit ? 0.96 : ((isMapStyle ? 0.38 : 0.08) + (isMapStyle ? 0.66 : 0.94) * cNdl);
                    let cLitR = cBase * sR;
                    let cLitG = cBase * sG;
                    let cLitB = cBase * sB;
                    if (hasL2) {
                        const cNdl2 = clamp01((nx * L2x + ny * L2y + nz * L2z + 0.16) / 1.16) * l2Str;
                        cLitR += cNdl2 * s2R;
                        cLitG += cNdl2 * s2G;
                        cLitB += cNdl2 * s2B;
                    }
                    const cr = cBaseR * cLitR;
                    const cg = cBaseG * cLitG;
                    const cb = cBaseB * cLitB;
                    const invC = 1.0 - cA;
                    r = r * invC + cr * cA;
                    g = g * invC + cg * cA;
                    b = b * invC + cb * cA;
                }
            }

            if (hasEmissive) {
                const eR = emissive[tIdx3];
                if (eR > 0) {
                    const eG = emissive[tIdx3 + 1];
                    const eB = emissive[tIdx3 + 2];
                    const nightBoost = 0.92 + (1.0 - diffuse) * 0.32;
                    r += eR * nightBoost;
                    g += eG * nightBoost;
                    b += eB * nightBoost;
                }
            }

            if (hasAtmo) {
                const fres = fresnelArr[i];
                const sunRim = flatLit
                    ? 1.0
                    : (isMapStyle
                        ? (0.48 + 0.52 * clamp01((nx * Lx + ny * Ly + nz * Lz + 0.55) / 1.4))
                        : clamp01((nx * Lx + ny * Ly + nz * Lz + 0.42) / 1.35));
                const mapFresMul = isMapStyle ? 0.42 : 0.68;
                const atmoAdd = fres * atmoStr * mapFresMul * atmoScale * (0.18 + 0.82 * sunRim);
                r += atmoR * atmoAdd * (0.75 + 0.25 * sR);
                g += atmoG * atmoAdd * (0.75 + 0.25 * sG);
                b += atmoB * atmoAdd * (0.75 + 0.25 * sB);
            }

            const oIdx = idxArr[i];
            data[oIdx] = r > 255 ? 255 : (r < 0 ? 0 : r | 0);
            data[oIdx + 1] = g > 255 ? 255 : (g < 0 ? 0 : g | 0);
            data[oIdx + 2] = b > 255 ? 255 : (b < 0 ? 0 : b | 0);
            data[oIdx + 3] = (edgeArr[i] * 255) | 0;
        }

        entry.ctx.putImageData(entry.imgData, 0, 0);
        entry.lastSize = size;
        entry.lastSpin = spinPhase;
        entry.lastLx = Lx;
        entry.lastLy = Ly;
        entry.lastLz = Lz;
        entry.lastTintKey = `${isMapStyle ? 'M' : '3'}|F${flatLit ? 1 : 0}|${sR.toFixed(2)},${sG.toFixed(2)},${sB.toFixed(2)}|${hasL2 ? l2Str.toFixed(2) : '0'}|A${atmoScale.toFixed(2)}`;
    }

    function rasterizeStarSphere(entry, size, spinPhase) {
        const lut = getSphereLut(size);
        const tex = entry.tex;
        const texW = tex.texW;
        const texH = tex.texH;
        const texWMask = texW - 1;
        const isBD = !!tex.bdKind;

        if (!entry.canvas || entry.canvas.width !== size) {
            entry.canvas = document.createElement('canvas');
            entry.canvas.width = size;
            entry.canvas.height = size;
            entry.ctx = entry.canvas.getContext('2d');
            entry.imgData = entry.ctx.createImageData(size, size);
        }

        const data = entry.imgData.data;
        data.fill(0);
        const albedo = tex.albedo;
        const cCore = tex.cCore;
        const cGlow = tex.cGlow;

        const invTwoPi = 1 / TWO_PI;
        const invPi = 1 / Math.PI;
        const count = lut.count;
        const idxArr = lut.idx;
        const nzArr = lut.nz;
        const latArr = lut.lat;
        const lonArr = lut.lon;
        const edgeArr = lut.edgeA;

        for (let i = 0; i < count; i++) {
            const nz = nzArr[i];
            let u = (lonArr[i] - spinPhase) * invTwoPi + 0.5;
            u -= Math.floor(u);
            const v = latArr[i] * invPi + 0.5;
            const fx = u * texW - 0.5;
            const fy = v * texH - 0.5;
            const x0 = Math.floor(fx) & texWMask;
            const x1 = (x0 + 1) & texWMask;
            const y0 = Math.min(texH - 1, Math.max(0, Math.floor(fy)));
            const y1 = Math.min(texH - 1, y0 + 1);
            const wx = fx - Math.floor(fx);
            const wy = fy - Math.floor(fy);
            const invWx = 1.0 - wx;
            const invWy = 1.0 - wy;
            const w00 = invWx * invWy;
            const w10 = wx * invWy;
            const w01 = invWx * wy;
            const w11 = wx * wy;
            const i00 = (y0 * texW + x0) * 3;
            const i10 = (y0 * texW + x1) * 3;
            const i01 = (y1 * texW + x0) * 3;
            const i11 = (y1 * texW + x1) * 3;
            const aR = albedo[i00] * w00 + albedo[i10] * w10 + albedo[i01] * w01 + albedo[i11] * w11;
            const aG = albedo[i00 + 1] * w00 + albedo[i10 + 1] * w10 + albedo[i01 + 1] * w01 + albedo[i11 + 1] * w11;
            const aB = albedo[i00 + 2] * w00 + albedo[i10 + 2] * w10 + albedo[i01 + 2] * w01 + albedo[i11 + 2] * w11;

            const limb = Math.pow(nz, isBD ? 0.54 : 0.44);
            const coreHot = isBD ? (Math.pow(nz, 2.2) * 0.14) : (Math.pow(nz, 2.0) * 0.38);
            const rimBlend = (1.0 - limb) * (isBD ? 0.48 : 0.48);

            const r = aR * (1.0 - rimBlend) + cGlow[0] * rimBlend + cCore[0] * coreHot;
            const g = aG * (1.0 - rimBlend) + cGlow[1] * rimBlend + cCore[1] * coreHot;
            const b = aB * (1.0 - rimBlend) + cGlow[2] * rimBlend + cCore[2] * coreHot;

            const oIdx = idxArr[i];
            data[oIdx] = r > 255 ? 255 : (r < 0 ? 0 : r | 0);
            data[oIdx + 1] = g > 255 ? 255 : (g < 0 ? 0 : g | 0);
            data[oIdx + 2] = b > 255 ? 255 : (b < 0 ? 0 : b | 0);
            data[oIdx + 3] = (edgeArr[i] * 255) | 0;
        }

        entry.ctx.putImageData(entry.imgData, 0, 0);
        entry.lastSize = size;
        entry.lastSpin = spinPhase;
    }

    // -------------------------------------------------------------------------
    // CACHE & STAGGERED FRAME BUDGET MANAGER (STD + HD FOCUS TIER)
    // -------------------------------------------------------------------------
    const MAX_CACHE_ENTRIES = 240;
    const MAX_HD_ENTRIES = 18;
    const bodyCache = new Map();
    const hdCache = new Map();
    let frameTexBudget = 4;
    let frameRasterBudget = 8;

    function pruneMap(map, limit) {
        if (map.size <= limit) return;
        const excess = map.size - Math.floor(limit * 0.8);
        let removed = 0;
        for (const k of map.keys()) {
            map.delete(k);
            removed++;
            if (removed >= excess) break;
        }
    }

    function pickTierSize(screenR, allowHd) {
        // Always-On HD sphere tiers including ultra-crisp 256px close-up tier for deep 2D/3D zoom!
        const diam = screenR * 2;
        if (diam <= 44) return 64;
        if (diam <= 86) return 104;
        if (diam <= 136) return 144;
        if (diam <= 204) return 184;
        return 256;
    }

    function beginFrame() {
        frameTexBudget = 6;
        frameRasterBudget = 16;
    }

    function drawPlanet3D(ctx, node, sx, sy, sr, spinClockSec, showSpin, lx, ly, lz, isPriority, extraOpts) {
        const b = node.body;
        if (!b || sr < 2.2) return false;

        const isMapStyle = !!(extraOpts && extraOpts.mapStyle);
        const flatLit = !!(extraOpts && extraOpts.flatLit);
        const targetMap = bodyCache;
        const texW = 256;
        const texH = 128;

        const cacheKey = `PHD46|${node.key}|${b.tempK || 0}|${b.planetClass || ''}|${b.landable ? 1 : 0}|${b.volcanism || ''}|${b.atmosphereType || b.atmosphere || ''}|${b.pressureAtm || 0}|${b.composition ? Math.round((b.composition.ice || 0) * 100) : 'x'}`;
        let entry = targetMap.get(cacheKey);
        if (!entry) {
            if (!isPriority && frameTexBudget <= 0) return false;
            frameTexBudget--;
            pruneMap(targetMap, MAX_CACHE_ENTRIES);
            entry = {
                tex: generatePlanetTexture(b, `P|${node.key}|${b.tempK || 0}|${b.planetClass || ''}`, texW, texH),
                canvas: null,
                ctx: null,
                imgData: null,
                lastSize: 0,
                lastSpin: -999,
                lastLx: 0,
                lastLy: 0,
                lastLz: 0,
                lastTintKey: ''
            };
            targetMap.set(cacheKey, entry);
        }

        const spec = node.surfaceSpec;
        const spinPhase = (spec ? spec.phase0 : 0) + (showSpin && spec ? (spinClockSec * spec.visOmega) : 0);
        const tiltAngle = -(node.axialTiltRad || getAxialTiltRad(b));

        const ct = Math.cos(-tiltAngle);
        const st = Math.sin(-tiltAngle);
        const rLx = lx * ct - ly * st;
        const rLy = lx * st + ly * ct;
        const rLz = lz;

        const starTintRgb = (isMapStyle || flatLit)
            ? [1, 1, 1]
            : (extraOpts?.starTintRgb || (extraOpts?.hostStarType ? getStarLightRgb(extraOpts.hostStarType) : null));
        let light2 = null;
        if (!isMapStyle && !flatLit && extraOpts && extraOpts.light2 && extraOpts.light2.strength > 0.02) {
            const l2 = extraOpts.light2;
            light2 = {
                lx: l2.lx * ct - l2.ly * st,
                ly: l2.lx * st + l2.ly * ct,
                lz: l2.lz,
                rgb: l2.rgb || getStarLightRgb(l2.starType),
                strength: l2.strength
            };
        }

        const visCfg = getPrMapVisualCfg();
        const atmoScale = visCfg.atmoIntensity;

        const tier = pickTierSize(sr, true);
        const lLen = Math.hypot(rLx, rLy, rLz) || 1;
        const nLx = rLx / lLen, nLy = rLy / lLen, nLz = rLz / lLen;
        const tintKey = `${isMapStyle ? 'M' : '3'}|F${flatLit ? 1 : 0}|${starTintRgb ? `${starTintRgb[0].toFixed(2)},${starTintRgb[1].toFixed(2)},${starTintRgb[2].toFixed(2)}` : '1.00,1.00,1.00'}|${light2 ? light2.strength.toFixed(2) : '0'}|A${atmoScale.toFixed(2)}`;

        const needsInit = !entry.canvas || entry.lastSize !== tier;
        const dSpin = Math.abs(spinPhase - entry.lastSpin);
        const dLight = flatLit ? 0 : (Math.abs(nLx - entry.lastLx) + Math.abs(nLy - entry.lastLy) + Math.abs(nLz - entry.lastLz));
        const needsUpdate = needsInit || dSpin > 0.028 || dLight > 0.035 || tintKey !== entry.lastTintKey;

        if (needsUpdate && (needsInit || isPriority || frameRasterBudget > 0)) {
            if (!needsInit) frameRasterBudget--;
            rasterizePlanetSphere(entry, tier, spinPhase, nLx, nLy, nLz, starTintRgb, light2, isMapStyle, atmoScale, flatLit);
        }

        if (!entry.canvas) return false;

        // Hybrid 3-tier atmospheric bubble: keeps full chemical gas colors & Rare Variants,
        // with balanced Elite-style bubble proportions (thin stays crisp & visible; thick stays translucent, never blown-out neon)
        const atmo = entry.tex.pal.atmo;
        if (atmo && atmo.hasAtmo && !atmo.isGas && sr >= 3.2 && atmoScale > 0.01) {
            const [ar, ag, ab] = atmo.haloRgb || atmo.rgb;
            const isRare = !!atmo.rareVariant;
            const isRedDominant = ar > (ag * 1.45) && ar > (ab * 1.35);
            const redDamp = isRedDominant ? Math.max(0.82, visCfg.atmoRedDamp) : 1.0;
            const dTier = atmo.densityTier || (atmo.landable ? 'thin' : 'standard');

            let baseMul, minPxPad, basePeak;
            if (dTier === 'thin') {
                // Smooth outward atmospheric fade harmonizing cleanly inside the landable blue crescent
                baseMul = isMapStyle ? 1.24 : 1.18;
                minPxPad = isRare ? 3.2 : 2.6;
                basePeak = isRare ? (isMapStyle ? 0.48 : 0.36) : (isMapStyle ? 0.38 : 0.28);
            } else if (dTier === 'thick') {
                // Lush soft atmospheric glow fading organically outward (no hard outer ring)
                baseMul = isMapStyle ? 1.36 : 1.28;
                minPxPad = 4.2;
                basePeak = isMapStyle ? 0.46 : 0.38;
            } else {
                // Standard (ELW / WW / normal pressure)
                baseMul = isMapStyle ? 1.28 : 1.22;
                minPxPad = 3.2;
                basePeak = isRare ? (isMapStyle ? 0.48 : 0.38) : (isMapStyle ? 0.40 : 0.31);
            }

            const haloMul = 1.0 + (baseMul - 1.0) * (0.65 + 0.35 * atmoScale);
            const haloR = Math.max(sr + minPxPad * Math.min(1.4, atmoScale), sr * haloMul);
            const peakA = Math.min(0.68, basePeak * redDamp * atmoScale);

            // Pure smooth outward radial fade (no hard outer stroke line)
            const hGrad = ctx.createRadialGradient(sx, sy, sr * 0.90, sx, sy, haloR);
            hGrad.addColorStop(0, `rgba(${ar | 0}, ${ag | 0}, ${ab | 0}, ${peakA.toFixed(3)})`);
            hGrad.addColorStop(0.38, `rgba(${ar | 0}, ${ag | 0}, ${ab | 0}, ${(peakA * (dTier === 'thick' ? 0.60 : 0.50)).toFixed(3)})`);
            hGrad.addColorStop(0.72, `rgba(${ar | 0}, ${ag | 0}, ${ab | 0}, ${(peakA * 0.18).toFixed(3)})`);
            hGrad.addColorStop(1, `rgba(${ar | 0}, ${ag | 0}, ${ab | 0}, 0)`);
            ctx.fillStyle = hGrad;
            ctx.beginPath();
            ctx.arc(sx, sy, haloR, 0, TWO_PI);
            ctx.fill();
        }

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.translate(sx, sy);
        if (Math.abs(tiltAngle) > 0.004) ctx.rotate(tiltAngle);
        ctx.drawImage(entry.canvas, -sr, -sr, sr * 2, sr * 2);
        ctx.restore();
        return true;
    }

    function drawPulsarRemnant3D(ctx, node, pal, sx, sy, sr, spinClockSec, showSpin) {
        const isNeutron = pal.pulsar === 'neutron';
        const tAnim = showSpin ? spinClockSec : 1.6;
        const seedVal = hashStr32(String(node.key || node.body?.name || 'pulsar'));
        const seedPhase = (seedVal % 6283) / 1000;
        const tiltSign = (seedVal & 1) ? 1 : -1;
        const baseTilt = isNeutron ? (0.11 + ((seedVal % 45) / 1000)) * tiltSign : (0.09 * tiltSign);
        const sway = showSpin
            ? Math.sin(tAnim * (isNeutron ? 1.8 : 0.7) + seedPhase) * (isNeutron ? 0.015 : 0.008)
            : 0;
        const jetAngle = baseTilt + sway;
        const pulse = showSpin ? (0.97 + 0.03 * Math.sin(tAnim * (isNeutron ? 4.8 : 1.9) + seedPhase)) : 1.0;

        const jetLen = sr * (isNeutron ? 3.25 : 2.75);
        const maxConeW = sr * (isNeutron ? 0.88 : 0.78);
        const neckBase = Math.max(0.9, sr * 0.065);

        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalCompositeOperation = 'lighter';

        // 1. Diepe saffier-indigo ruimtegloed (exact Optie A)
        const deepR = sr * (isNeutron ? 3.15 : 2.95);
        const deepG = ctx.createRadialGradient(0, 0, sr * 0.08, 0, 0, deepR);
        if (isNeutron) {
            deepG.addColorStop(0, 'rgba(135, 178, 255, 0.42)');
            deepG.addColorStop(0.28, 'rgba(56, 98, 235, 0.24)');
            deepG.addColorStop(0.62, 'rgba(28, 52, 168, 0.09)');
            deepG.addColorStop(1, 'rgba(12, 24, 95, 0)');
        } else {
            deepG.addColorStop(0, 'rgba(175, 212, 255, 0.44)');
            deepG.addColorStop(0.30, 'rgba(84, 134, 245, 0.22)');
            deepG.addColorStop(0.64, 'rgba(42, 68, 178, 0.08)');
            deepG.addColorStop(1, 'rgba(18, 32, 105, 0)');
        }
        ctx.fillStyle = deepG;
        ctx.beginPath();
        ctx.arc(0, 0, deepR, 0, TWO_PI);
        ctx.fill();

        // 2. Bipolaire volumetrische twin cones (5 gestapelde saffier-lagen + gloeiende vlecht)
        ctx.save();
        ctx.rotate(jetAngle);
        const coneSpecs = [
            { wMul: 1.00, lMul: 1.00, a0: 0.22, a1: 0.11, col: isNeutron ? [92, 128, 255] : [115, 152, 255] },
            { wMul: 0.78, lMul: 0.96, a0: 0.26, a1: 0.13, col: isNeutron ? [108, 148, 255] : [132, 174, 255] },
            { wMul: 0.56, lMul: 0.90, a0: 0.34, a1: 0.16, col: isNeutron ? [136, 178, 255] : [164, 202, 255] },
            { wMul: 0.36, lMul: 0.80, a0: 0.46, a1: 0.18, col: isNeutron ? [184, 214, 255] : [206, 228, 255] },
            { wMul: 0.18, lMul: 0.64, a0: 0.72, a1: 0.24, col: [242, 248, 255] }
        ];

        for (const dir of [-1, 1]) {
            const y0 = dir * sr * 0.06;

            // 2a. Zachte gestapelde kegels
            for (let ci = 0; ci < coneSpecs.length; ci++) {
                const sp = coneSpecs[ci];
                const yEnd = dir * jetLen * sp.lMul;
                const wEnd = maxConeW * sp.wMul;
                const nW = neckBase * (0.55 + sp.wMul * 0.75);
                const [cr, cg, cb] = sp.col;
                const cgGrad = ctx.createLinearGradient(0, y0, 0, yEnd);
                cgGrad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${sp.a0})`);
                cgGrad.addColorStop(0.42, `rgba(${cr}, ${cg}, ${cb}, ${sp.a1})`);
                cgGrad.addColorStop(0.82, `rgba(${cr}, ${cg}, ${cb}, ${(sp.a1 * 0.28).toFixed(3)})`);
                cgGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
                ctx.fillStyle = cgGrad;
                ctx.beginPath();
                ctx.moveTo(-nW, y0);
                ctx.quadraticCurveTo(-wEnd * 0.44, dir * jetLen * sp.lMul * 0.46, -wEnd, yEnd);
                ctx.lineTo(wEnd, yEnd);
                ctx.quadraticCurveTo(wEnd * 0.44, dir * jetLen * sp.lMul * 0.46, nW, y0);
                ctx.closePath();
                ctx.fill();
            }

            // 2b. Gevlochten wit-lavendel plasma-strengen (2 passes: brede gloed + scherpe witte kern)
            if (sr >= 6) {
                const steps = 42;
                const ribbonEnd = dir * jetLen * 0.94;
                const freq = isNeutron ? 1.48 : 1.05;
                const flowSpeed = isNeutron ? 3.8 : 1.55;
                const ribbons = [
                    { phase: 0.0, amp: 0.44, wGlow: 0.145, wCore: 0.044, alpha: 1.0 },
                    { phase: 2.1, amp: 0.36, wGlow: 0.125, wCore: 0.038, alpha: 0.88 },
                    { phase: 4.2, amp: 0.26, wGlow: 0.105, wCore: 0.032, alpha: 0.78 }
                ];
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';

                for (let ri = 0; ri < ribbons.length; ri++) {
                    const rb = ribbons[ri];
                    const ph = rb.phase + seedPhase + (dir < 0 ? 1.1 : 0);
                    const pts = [];
                    for (let s = 0; s <= steps; s++) {
                        const u = s / steps;
                        const yy = y0 + (ribbonEnd - y0) * u;
                        const taper = Math.pow(u, 0.78) * (1 - 0.14 * u * u);
                        const env = (neckBase * 0.35 + maxConeW * rb.amp * taper);
                        const xx = Math.sin(u * TWO_PI * freq - tAnim * flowSpeed + ph) * env;
                        pts.push([xx, yy]);
                    }

                    const buildPath = () => {
                        ctx.beginPath();
                        ctx.moveTo(pts[0][0], pts[0][1]);
                        for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
                    };

                    // Pass 1: Zachte periwinkle/saffier gloed om de streng
                    const gStroke = ctx.createLinearGradient(0, y0, 0, ribbonEnd);
                    gStroke.addColorStop(0, 'rgba(205, 228, 255, 0.72)');
                    gStroke.addColorStop(0.28, `rgba(128, 168, 255, ${(0.44 * rb.alpha).toFixed(3)})`);
                    gStroke.addColorStop(0.72, `rgba(98, 132, 255, ${(0.18 * rb.alpha).toFixed(3)})`);
                    gStroke.addColorStop(1, 'rgba(65, 100, 240, 0)');
                    buildPath();
                    ctx.strokeStyle = gStroke;
                    ctx.lineWidth = Math.max(1.5, sr * rb.wGlow);
                    ctx.stroke();

                    // Pass 2: Strakke withete kern-filament
                    const cStroke = ctx.createLinearGradient(0, y0, 0, ribbonEnd);
                    cStroke.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * rb.alpha).toFixed(3)})`);
                    cStroke.addColorStop(0.32, `rgba(232, 244, 255, ${(0.76 * rb.alpha).toFixed(3)})`);
                    cStroke.addColorStop(0.72, `rgba(175, 206, 255, ${(0.28 * rb.alpha).toFixed(3)})`);
                    cStroke.addColorStop(1, 'rgba(130, 175, 255, 0)');
                    buildPath();
                    ctx.strokeStyle = cStroke;
                    ctx.lineWidth = Math.max(0.75, sr * rb.wCore);
                    ctx.stroke();
                }
            }
        }
        ctx.restore();

        // 3. Brede, vloeiende anamorfische horizontale lens-flare (3 lagen, exact Optie A)
        const flareLen = sr * (isNeutron ? 2.15 : 2.45) * pulse;

        // 3a. Brede saffier-waas
        const fWash = ctx.createLinearGradient(-flareLen, 0, flareLen, 0);
        fWash.addColorStop(0, 'rgba(55, 98, 230, 0)');
        fWash.addColorStop(0.22, 'rgba(72, 122, 245, 0.26)');
        fWash.addColorStop(0.45, 'rgba(155, 205, 255, 0.56)');
        fWash.addColorStop(0.5, 'rgba(235, 248, 255, 0.78)');
        fWash.addColorStop(0.55, 'rgba(155, 205, 255, 0.56)');
        fWash.addColorStop(0.78, 'rgba(72, 122, 245, 0.26)');
        fWash.addColorStop(1, 'rgba(55, 98, 230, 0)');
        ctx.fillStyle = fWash;
        ctx.beginPath();
        ctx.ellipse(0, 0, flareLen, Math.max(1.8, sr * (isNeutron ? 0.22 : 0.25)), 0, 0, TWO_PI);
        ctx.fill();

        // 3b. Heldere ijsblauwe middenstreep
        const midLen = flareLen * 0.82;
        const fMid = ctx.createLinearGradient(-midLen, 0, midLen, 0);
        fMid.addColorStop(0, 'rgba(120, 180, 255, 0)');
        fMid.addColorStop(0.24, 'rgba(155, 212, 255, 0.48)');
        fMid.addColorStop(0.46, 'rgba(235, 248, 255, 0.88)');
        fMid.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
        fMid.addColorStop(0.54, 'rgba(235, 248, 255, 0.88)');
        fMid.addColorStop(0.76, 'rgba(155, 212, 255, 0.48)');
        fMid.addColorStop(1, 'rgba(120, 180, 255, 0)');
        ctx.fillStyle = fMid;
        ctx.beginPath();
        ctx.ellipse(0, 0, midLen, Math.max(1.1, sr * (isNeutron ? 0.105 : 0.125)), 0, 0, TWO_PI);
        ctx.fill();

        // 3c. Haarscherpe witte kernlijn
        const coreFlareLen = flareLen * 0.56;
        const fCore = ctx.createLinearGradient(-coreFlareLen, 0, coreFlareLen, 0);
        fCore.addColorStop(0, 'rgba(255, 255, 255, 0)');
        fCore.addColorStop(0.32, 'rgba(235, 248, 255, 0.72)');
        fCore.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
        fCore.addColorStop(0.68, 'rgba(235, 248, 255, 0.72)');
        fCore.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = fCore;
        ctx.beginPath();
        ctx.ellipse(0, 0, coreFlareLen, Math.max(0.65, sr * 0.042), 0, 0, TWO_PI);
        ctx.fill();

        // 4. Naadloze verblindend witte kern-bloom (GEEN harde cirkelrand, GEEN sprieten)
        const midBloomR = sr * (isNeutron ? 1.18 : 1.28) * pulse;
        const midBloom = ctx.createRadialGradient(0, 0, 0, 0, 0, midBloomR);
        midBloom.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
        midBloom.addColorStop(0.28, 'rgba(248, 252, 255, 0.96)');
        midBloom.addColorStop(0.52, isNeutron ? 'rgba(155, 212, 255, 0.62)' : 'rgba(182, 224, 255, 0.66)');
        midBloom.addColorStop(0.76, 'rgba(72, 134, 255, 0.22)');
        midBloom.addColorStop(1, 'rgba(36, 76, 220, 0)');
        ctx.fillStyle = midBloom;
        ctx.beginPath();
        ctx.arc(0, 0, midBloomR, 0, TWO_PI);
        ctx.fill();

        const hotCoreR = sr * (isNeutron ? 0.56 : 0.64) * pulse;
        const hotCore = ctx.createRadialGradient(0, 0, 0, 0, 0, hotCoreR);
        hotCore.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
        hotCore.addColorStop(0.55, 'rgba(255, 255, 255, 0.96)');
        hotCore.addColorStop(0.84, 'rgba(215, 238, 255, 0.42)');
        hotCore.addColorStop(1, 'rgba(155, 205, 255, 0)');
        ctx.fillStyle = hotCore;
        ctx.beginPath();
        ctx.arc(0, 0, hotCoreR, 0, TWO_PI);
        ctx.fill();

        ctx.restore();
        return true;
    }

    function drawStar3D(ctx, node, sx, sy, sr, spinClockSec, showSpin, preferHd = false) {
        const pal = getStarVisualPalette(node.body?.starType) || node.palette || STAR_PALETTES.G;
        if (sr < 3) return false;

        if (pal.blackHole) {
            const lensR = sr * 2.4;
            const g = ctx.createRadialGradient(sx, sy, sr * 0.82, sx, sy, lensR);
            g.addColorStop(0, 'rgba(0,0,0,1)');
            g.addColorStop(0.36, 'rgba(255, 198, 128, 0.92)');
            g.addColorStop(0.50, 'rgba(255, 122, 48, 0.42)');
            g.addColorStop(0.76, 'rgba(120, 168, 255, 0.14)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(sx, sy, lensR, 0, TWO_PI);
            ctx.fill();

            ctx.fillStyle = '#020306';
            ctx.beginPath();
            ctx.arc(sx, sy, sr * 0.96, 0, TWO_PI);
            ctx.fill();
            return true;
        }

        if (pal.pulsar) {
            return drawPulsarRemnant3D(ctx, node, pal, sx, sy, sr, spinClockSec, showSpin);
        }

        const glowR = sr * (pal.brownDwarf ? 1.48 : 1.88);
        const grad = ctx.createRadialGradient(sx, sy, sr * 0.38, sx, sy, glowR);
        grad.addColorStop(0, pal.core || '#ffffff');
        grad.addColorStop(0.45, pal.mid || '#ffe07d');
        grad.addColorStop(0.72, pal.glow || '#ff9933');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, glowR, 0, TWO_PI);
        ctx.fill();


        const targetMap = bodyCache;
        const cacheKey = `SHD|${node.key}|${node.body?.starType || ''}`;
        let entry = targetMap.get(cacheKey);
        if (!entry) {
            pruneMap(targetMap, MAX_CACHE_ENTRIES);
            entry = {
                tex: generateStarTexture(pal, `S|${node.key}|${node.body?.starType || ''}`, 256, 128),
                canvas: null,
                ctx: null,
                imgData: null,
                lastSize: 0,
                lastSpin: -999
            };
            targetMap.set(cacheKey, entry);
        }

        const tier = pickTierSize(sr, true);
        const spinPhase = showSpin ? (spinClockSec * 0.14) : 0.4;
        const needsInit = !entry.canvas || entry.lastSize !== tier;
        if (needsInit || (Math.abs(spinPhase - entry.lastSpin) > 0.025 && (preferHd || frameRasterBudget > 0))) {
            if (!needsInit) frameRasterBudget--;
            rasterizeStarSphere(entry, tier, spinPhase);
        }

        if (entry.canvas) {
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(entry.canvas, sx - sr, sy - sr, sr * 2, sr * 2);
            ctx.restore();
            return true;
        }
        return false;
    }

    // -------------------------------------------------------------------------
    // DEDICATED HD 3D BODY INFO PREVIEW WIDGET (INTERACTIVE DRAG-TO-RELIGHT)
    // -------------------------------------------------------------------------
    const activePreviews = new Map();

    function stopPreview(canvasId) {
        const prev = activePreviews.get(canvasId);
        if (prev) {
            if (prev.rafId) cancelAnimationFrame(prev.rafId);
            if (prev.cleanup) prev.cleanup();
            activePreviews.delete(canvasId);
        }
    }

    function drawPreviewRingHalf(ctx, layers, sx, sy, sr, rOut, tiltAngle, half, lightVec = null) {
        if (!layers || layers.length === 0 || rOut <= sr + 2) return;
        const spanIn = sr * 1.24;
        const spanW = Math.max(2, rOut - spanIn);
        const flatRatio = 0.27;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(tiltAngle);

        for (let li = 0; li < layers.length; li++) {
            const ly = layers[li];
            const r0 = spanIn + ly.u0 * spanW;
            const r1 = spanIn + ly.u1 * spanW;
            if (r1 <= r0 + 0.5) continue;
            const pal = ly.palette;
            const [r, g, b] = pal.rgb;
            const [er, eg, eb] = pal.edgeRgb;
            const baseA = Math.max(0.18, Math.min(0.80, 0.16 + ly.density * 0.62));

            ctx.beginPath();
            if (half === 'back') {
                ctx.ellipse(0, 0, r1, r1 * flatRatio, 0, Math.PI, TWO_PI, false);
                ctx.ellipse(0, 0, r0, r0 * flatRatio, 0, TWO_PI, Math.PI, true);
            } else {
                ctx.ellipse(0, 0, r1, r1 * flatRatio, 0, 0, Math.PI, false);
                ctx.ellipse(0, 0, r0, r0 * flatRatio, 0, Math.PI, 0, true);
            }
            ctx.closePath();
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${baseA.toFixed(3)})`;
            ctx.fill();

            if ((r1 - r0) >= 3 && Array.isArray(ly.subBands)) {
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
                        ctx.fillStyle = `rgba(5, 8, 15, ${(Math.abs(sb.alphaMul) * 0.85).toFixed(3)})`;
                    }
                    ctx.fill();
                }
            }

            const edgeA = Math.min(0.88, baseA + 0.24);
            ctx.strokeStyle = `rgba(${er}, ${eg}, ${eb}, ${edgeA.toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            if (half === 'back') ctx.ellipse(0, 0, r1, r1 * flatRatio, 0, Math.PI, TWO_PI, false);
            else ctx.ellipse(0, 0, r1, r1 * flatRatio, 0, 0, Math.PI, false);
            ctx.stroke();
        }

        // Cast realistic planet shadow cone across the ring opposite the active light direction
        if (lightVec) {
            const cT = Math.cos(-tiltAngle), sT = Math.sin(-tiltAngle);
            const lxRot = lightVec.lx * cT - lightVec.ly * sT;
            const lzRot = lightVec.lz;
            const sxDir = -lxRot;
            const szDir = -lzRot;
            const sLen = Math.hypot(sxDir, szDir);
            if (sLen > 0.12) {
                const ux = sxDir / sLen;
                const uz = szDir / sLen;
                const shadowAng = Math.atan2(uz, ux);
                const isBackShadow = shadowAng < 0;
                const matchesHalf = (half === 'back' && isBackShadow) || (half === 'front' && !isBackShadow);
                if (matchesHalf) {
                    const shadowHalfSpan = Math.min(0.55, Math.asin(Math.min(0.95, sr / Math.max(sr * 1.15, spanIn + spanW * 0.45))) * 0.92);
                    const a0 = shadowAng - shadowHalfSpan;
                    const a1 = shadowAng + shadowHalfSpan;
                    const p0 = shadowAng - shadowHalfSpan * 1.38;
                    const p1 = shadowAng + shadowHalfSpan * 1.38;

                    ctx.save();
                    ctx.beginPath();
                    if (half === 'back') {
                        ctx.ellipse(0, 0, rOut, rOut * flatRatio, 0, Math.PI, TWO_PI, false);
                        ctx.ellipse(0, 0, spanIn, spanIn * flatRatio, 0, TWO_PI, Math.PI, true);
                    } else {
                        ctx.ellipse(0, 0, rOut, rOut * flatRatio, 0, 0, Math.PI, false);
                        ctx.ellipse(0, 0, spanIn, spanIn * flatRatio, 0, Math.PI, 0, true);
                    }
                    ctx.closePath();
                    ctx.clip();

                    ctx.beginPath();
                    ctx.ellipse(0, 0, rOut * 1.05, rOut * 1.05 * flatRatio, 0, p0, p1, false);
                    ctx.ellipse(0, 0, spanIn * 0.95, spanIn * 0.95 * flatRatio, 0, p1, p0, true);
                    ctx.closePath();
                    ctx.fillStyle = 'rgba(2, 4, 10, 0.42)';
                    ctx.fill();

                    ctx.beginPath();
                    ctx.ellipse(0, 0, rOut * 1.05, rOut * 1.05 * flatRatio, 0, a0, a1, false);
                    ctx.ellipse(0, 0, spanIn * 0.95, spanIn * 0.95 * flatRatio, 0, a1, a0, true);
                    ctx.closePath();
                    ctx.fillStyle = 'rgba(2, 4, 10, 0.74)';
                    ctx.fill();
                    ctx.restore();
                }
            }
        }
        ctx.restore();
    }

    function mountBodyPreview(canvasId, body, opts = {}) {
        stopPreview(canvasId);
        const canvas = document.getElementById(canvasId);
        if (!canvas || !body) return;

        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.clientWidth || Number(canvas.getAttribute('width')) || 124;
        const cssH = canvas.clientHeight || Number(canvas.getAttribute('height')) || 112;
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);

        const isStar = body.bodyType === 'Star';
        const sysName = opts.systemName || '';
        const bodyKey = `${body.bodyId ?? 'x'}|${body.name || ''}`;
        const tiltRad = getAxialTiltRad(body);
        const rotRaw = body.rotationPeriodDays;
        const rotDays = (rotRaw !== null && rotRaw !== undefined && !Number.isNaN(Number(rotRaw))) ? Number(rotRaw) : null;
        const isLocked = !!body.tidalLock;
        let visOmega = 0;
        if (!isStar && !isLocked && rotDays !== null && Math.abs(rotDays) > 0.001) {
            const absD = Math.max(0.08, Math.abs(rotDays));
            const visPeriodSec = Math.max(6.5, Math.min(72, 15.0 * Math.pow(absD, 0.32)));
            visOmega = (TWO_PI / visPeriodSec) * (rotDays < 0 ? -1 : 1);
        }

        const ringLayers = buildPreviewRingLayers(body.rings);
        const hasRings = ringLayers.length > 0;
        const starTintRgb = getStarLightRgb(opts.hostStarType || 'G');
        const light2 = opts.secondaryStarType
            ? { lx: 0.72, ly: 0.25, lz: 0.35, rgb: getStarLightRgb(opts.secondaryStarType), strength: 0.22 }
            : null;

        const synthNode = {
            key: bodyKey,
            body,
            isStar,
            axialTiltRad: tiltRad,
            palette: isStar ? getStarVisualPalette(body.starType) : null,
            surfaceSpec: {
                phase0: (hashStr32(sysName + '|' + bodyKey) % 628) / 100,
                visOmega,
                isLocked,
                isRetrograde: rotDays !== null && rotDays < 0,
                tiltRad
            }
        };

        const rng = createSeededRng(hashStr32(bodyKey + '|bg'));
        const bgStars = [];
        for (let i = 0; i < 26; i++) {
            bgStars.push({ x: rng() * cssW, y: rng() * cssH, r: 0.55 + rng() * 0.9, a: 0.16 + rng() * 0.42 });
        }

        let lightAz = -0.68;
        let lightEl = -0.22;
        let dragging = false;
        let hovering = false;
        let lastX = 0, lastY = 0;

        const onDown = (e) => {
            if (isStar) return;
            dragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            canvas.style.cursor = 'grabbing';
        };
        const onMove = (e) => {
            if (!dragging) return;
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            lightAz += dx * 0.022;
            lightEl = Math.max(-1.1, Math.min(1.1, lightEl + dy * 0.018));
        };
        const onUp = () => {
            if (!dragging) return;
            dragging = false;
            canvas.style.cursor = isStar ? 'default' : 'grab';
        };
        const onEnter = () => { hovering = true; };
        const onLeave = () => { hovering = false; };

        if (!isStar) {
            canvas.style.cursor = 'grab';
            canvas.addEventListener('mousedown', onDown);
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
        }
        canvas.addEventListener('mouseenter', onEnter);
        canvas.addEventListener('mouseleave', onLeave);

        const state = {
            rafId: null,
            cleanup: () => {
                canvas.removeEventListener('mousedown', onDown);
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', onUp);
                canvas.removeEventListener('mouseenter', onEnter);
                canvas.removeEventListener('mouseleave', onLeave);
            }
        };
        activePreviews.set(canvasId, state);

        let lastMs = performance.now();
        let clockSec = 0;

        const cx = cssW * 0.5;
        const cy = cssH * 0.5;
        const maxSide = Math.min(cssW, cssH);
        const sr = hasRings ? Math.max(18, maxSide * 0.255) : (isStar ? Math.max(20, maxSide * 0.28) : Math.max(24, maxSide * 0.365));
        const rOut = hasRings ? Math.min(cssW * 0.47, sr * 2.12) : 0;

        let ringTilt = -0.22;
        if (Math.abs(tiltRad) >= 0.025) {
            let a = tiltRad % Math.PI;
            if (a > Math.PI * 0.5) a -= Math.PI;
            if (a < -Math.PI * 0.5) a += Math.PI;
            ringTilt = Math.max(-0.78, Math.min(0.78, -a));
        }

        const tick = (nowMs) => {
            if (!document.body.contains(canvas) || activePreviews.get(canvasId) !== state) {
                stopPreview(canvasId);
                return;
            }
            state.rafId = requestAnimationFrame(tick);

            const dt = Math.min(0.08, Math.max(0, (nowMs - lastMs) * 0.001));
            lastMs = nowMs;
            clockSec += dt;

            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = '#04070e';
            ctx.fillRect(0, 0, cssW, cssH);

            for (let i = 0; i < bgStars.length; i++) {
                const s = bgStars[i];
                ctx.fillStyle = `rgba(205, 224, 248, ${s.a.toFixed(2)})`;
                ctx.fillRect(s.x, s.y, s.r, s.r);
            }

            let previewLightVec = null;
            if (!isStar) {
                const cEl = Math.cos(lightEl);
                previewLightVec = {
                    lx: Math.sin(lightAz) * cEl,
                    ly: Math.sin(lightEl),
                    lz: Math.cos(lightAz) * cEl
                };
            }

            if (hasRings) {
                drawPreviewRingHalf(ctx, ringLayers, cx, cy, sr, rOut, ringTilt, 'back', previewLightVec);
            }

            if (isStar) {
                drawStar3D(ctx, synthNode, cx, cy, sr, clockSec, true, true);
            } else {
                drawPlanet3D(ctx, synthNode, cx, cy, sr, clockSec, true, previewLightVec.lx, previewLightVec.ly, previewLightVec.lz, true, {
                    forceHd: true,
                    starTintRgb,
                    light2
                });
            }

            if (hasRings) {
                drawPreviewRingHalf(ctx, ringLayers, cx, cy, sr, rOut, ringTilt, 'front', previewLightVec);
            }

            if (!isStar && hovering) {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(-tiltRad);
                const aLen = sr * 1.24 + 4;
                ctx.strokeStyle = isLocked ? 'rgba(255,196,82,0.58)' : (synthNode.surfaceSpec.isRetrograde ? 'rgba(255,122,89,0.72)' : 'rgba(0,215,255,0.68)');
                ctx.lineWidth = 1;
                ctx.setLineDash([2, 2.5]);
                ctx.beginPath();
                ctx.moveTo(0, -aLen);
                ctx.lineTo(0, aLen);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.fillStyle = isLocked ? '#ffcc55' : (synthNode.surfaceSpec.isRetrograde ? '#ff7a59' : '#00d9ff');
                ctx.beginPath();
                ctx.arc(0, -aLen, 2, 0, TWO_PI);
                ctx.fill();
                ctx.restore();
            }

            ctx.restore();
        };

        state.rafId = requestAnimationFrame(tick);
    }

    function mountBeltPreview(canvasId, belt, hostStar) {
        stopPreview(canvasId);
        const canvas = document.getElementById(canvasId);
        if (!canvas || !belt) return;

        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.clientWidth || Number(canvas.getAttribute('width')) || 124;
        const cssH = canvas.clientHeight || Number(canvas.getAttribute('height')) || 112;
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);

        const rc = String(belt.ringClass || '').toLowerCase();
        const pal = rc.includes('icy')
            ? { band: 'rgba(130,212,248,0.12)', edge: 'rgba(148,224,255,0.45)', r0: '#688ea8', r1: '#a9d7ee', r2: '#e6f7ff' }
            : (rc.includes('metallic')
                ? { band: 'rgba(246,194,92,0.13)', edge: 'rgba(255,204,102,0.52)', r0: '#856b38', r1: '#d9b56c', r2: '#fff0bd' }
                : (rc.includes('metalrich') || rc.includes('metal rich')
                    ? { band: 'rgba(224,152,82,0.12)', edge: 'rgba(238,168,94,0.48)', r0: '#7a5234', r1: '#c98e57', r2: '#f3cfa0' }
                    : { band: 'rgba(210,164,108,0.11)', edge: 'rgba(222,174,114,0.42)', r0: '#6b5e50', r1: '#b59d82', r2: '#e6d3b8' }));

        const rng = createSeededRng(hashStr32(String(belt.name || 'belt') + '|prev_hd'));
        const rocks = [];
        for (let i = 0; i < 176; i++) {
            const uRad = Math.max(0.03, Math.min(0.97, 0.5 + (rng() + rng() - 1) * 0.52));
            const isChunk = rng() < 0.42;
            const verts = [];
            if (isChunk) {
                const vc = 5 + Math.floor(rng() * 3);
                for (let k = 0; k < vc; k++) {
                    const a = (k / vc) * TWO_PI + (rng() - 0.5) * 0.35;
                    const rr = 0.62 + rng() * 0.48;
                    verts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
                }
            }
            rocks.push({
                uRad,
                ang: rng() * TWO_PI,
                yOff: (rng() + rng() - 1) * 4.8,
                size: isChunk ? (1.65 + rng() * 2.15) : (0.75 + rng() * 0.9),
                isChunk,
                verts,
                glint: rng() < 0.22,
                rot0: rng() * TWO_PI,
                rotSpd: (rng() - 0.5) * 1.1,
                shade: rng(),
                speed: (0.28 - uRad * 0.13) * (0.88 + rng() * 0.24)
            });
        }

        const starPal = getStarVisualPalette(hostStar?.starType || 'G');
        const synthStar = {
            key: `beltStar|${hostStar?.name || belt.name}`,
            body: hostStar || { starType: 'G' },
            isStar: true,
            palette: starPal
        };

        const state = { rafId: null, cleanup: null };
        activePreviews.set(canvasId, state);

        let lastMs = performance.now();
        let clockSec = 0;
        const cx = cssW * 0.5;
        const cy = cssH * 0.5;
        const rIn = Math.min(cssW, cssH) * 0.25;
        const rOut = Math.min(cssW, cssH) * 0.44;
        const tiltY = 0.42;

        const tick = (nowMs) => {
            if (!document.body.contains(canvas) || activePreviews.get(canvasId) !== state) {
                stopPreview(canvasId);
                return;
            }
            state.rafId = requestAnimationFrame(tick);
            const dt = Math.min(0.08, Math.max(0, (nowMs - lastMs) * 0.001));
            lastMs = nowMs;
            clockSec += dt;

            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = '#04070e';
            ctx.fillRect(0, 0, cssW, cssH);

            ctx.beginPath();
            ctx.ellipse(cx, cy, rOut, rOut * tiltY, -0.18, 0, TWO_PI);
            ctx.ellipse(cx, cy, rIn, rIn * tiltY, -0.18, TWO_PI, 0, true);
            ctx.fillStyle = pal.band;
            ctx.fill('evenodd');
            ctx.strokeStyle = pal.edge;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rOut, rOut * tiltY, -0.18, 0, TWO_PI);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(cx, cy, rIn, rIn * tiltY, -0.18, 0, TWO_PI);
            ctx.stroke();

            const rot = -0.18;
            const cr = Math.cos(rot), sr2 = Math.sin(rot);
            const back = [], front = [];
            for (let i = 0; i < rocks.length; i++) {
                const rk = rocks[i];
                const a = rk.ang + clockSec * rk.speed;
                const rr = rIn + rk.uRad * (rOut - rIn);
                const lx = Math.cos(a) * rr;
                const ly = Math.sin(a) * rr * tiltY + rk.yOff;
                const sx = cx + lx * cr - ly * sr2;
                const sy = cy + lx * sr2 + ly * cr;
                const item = { sx, sy, rk };
                if (Math.sin(a) < 0) back.push(item);
                else front.push(item);
            }

            const drawRocks = (arr) => {
                for (let i = 0; i < arr.length; i++) {
                    const { sx, sy, rk } = arr[i];
                    if (rk.isChunk && rk.verts && rk.verts.length >= 4) {
                        const r = rk.size;
                        const angSpin = rk.rot0 + clockSec * rk.rotSpd;
                        const dlx = cx - sx, dly = cy - sy;
                        const dl = Math.hypot(dlx, dly) || 1;
                        ctx.save();
                        ctx.translate(sx, sy);
                        ctx.rotate(angSpin);
                        ctx.beginPath();
                        for (let k = 0; k < rk.verts.length; k++) {
                            const vx = rk.verts[k][0] * r, vy = rk.verts[k][1] * r;
                            if (k === 0) ctx.moveTo(vx, vy);
                            else ctx.lineTo(vx, vy);
                        }
                        ctx.closePath();
                        ctx.fillStyle = rk.shade > 0.55 ? pal.r1 : pal.r0;
                        ctx.fill();
                        ctx.strokeStyle = pal.r2;
                        ctx.globalAlpha = 0.52;
                        ctx.lineWidth = 0.65;
                        ctx.stroke();
                        ctx.restore();
                        if (rk.glint && r >= 2.0) {
                            ctx.fillStyle = pal.r2;
                            ctx.fillRect(sx + (dlx / dl) * r * 0.35 - 0.6, sy + (dly / dl) * r * 0.35 - 0.6, 1.3, 1.3);
                        }
                    } else {
                        ctx.fillStyle = rk.shade > 0.55 ? pal.r2 : pal.r1;
                        ctx.globalAlpha = 0.72;
                        ctx.fillRect(sx - rk.size * 0.5, sy - rk.size * 0.5, rk.size, rk.size);
                        ctx.globalAlpha = 1;
                    }
                }
            };

            drawRocks(back);
            drawStar3D(ctx, synthStar, cx, cy, Math.min(cssW, cssH) * 0.145, clockSec, true, false);
            drawRocks(front);

            ctx.restore();
        };

        state.rafId = requestAnimationFrame(tick);
    }

    function clearCache() {
        bodyCache.clear();
        hdCache.clear();
    }

    window.EDPlanetRenderer = {
        version: '4.7',
        beginFrame,
        drawPlanet3D,
        drawStar3D,
        mountBodyPreview,
        mountBeltPreview,
        stopPreview,
        clearCache,
        getAxialTiltRad,
        getAxialTiltDeg,
        getLavaProfile,
        getAtmosphereVisual,
        getGasGiantRarityInfo,
        getStarLightRgb,
        getStarVisualPalette,
        resolveBodyPalette
    };
})();
