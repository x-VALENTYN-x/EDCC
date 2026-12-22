// js/codex_lore.js
// In-Universe Pilots' Federation & Vista Genomics Codex Archive, 3312 Calendar Helpers, Extra Notable Telemetry & Holographic SVG / Hybrid Image Visuals
// v23: Removed redundant GRADE-4 RAW MATS from Notable Phenomena (already displayed in dedicated SURFACE RAW MATERIALS section)

(function initCodexLoreEngine() {
    const ED_YEAR_OFFSET = 1286;

    const MONTH_NAMES = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function ordinalDay(n) {
        const num = Number(n || 1);
        const m100 = num % 100;
        if (m100 >= 11 && m100 <= 13) return `${num}th`;
        const m10 = num % 10;
        if (m10 === 1) return `${num}st`;
        if (m10 === 2) return `${num}nd`;
        if (m10 === 3) return `${num}rd`;
        return `${num}th`;
    }

    function parseDateSafe(input) {
        if (!input) return null;
        const d = input instanceof Date ? input : new Date(input);
        return Number.isNaN(d.getTime()) ? null : d;
    }

    // Short in-game date: "3312-12-16"
    function formatInGameDateShort(isoOrMs) {
        const d = parseDateSafe(isoOrMs);
        if (!d) return '---';
        const y = d.getUTCFullYear() + ED_YEAR_OFFSET;
        const m = String(d.getUTCMonth() + 1).padStart(2, '0');
        const day = String(d.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    // Spoken / readable in-game date: "October 13th, 3311"
    function formatInGameDateLong(isoOrMs) {
        const d = parseDateSafe(isoOrMs);
        if (!d) return '';
        const y = d.getUTCFullYear() + ED_YEAR_OFFSET;
        const mon = MONTH_NAMES[d.getUTCMonth()] || '';
        const day = ordinalDay(d.getUTCDate());
        return `${mon} ${day}, ${y}`;
    }

    // Exact calendar relative time: "earlier today", "yesterday", "2 days ago", "1 year, 2 months and 3 days ago"
    function formatRelativeTime(isoOrMs) {
        const past = parseDateSafe(isoOrMs);
        if (!past) return '';
        const now = new Date();
        if (past.getTime() >= now.getTime()) return 'just now';

        const diffMs = now.getTime() - past.getTime();
        const diffDaysTotal = Math.floor(diffMs / 86400000);
        if (diffDaysTotal === 0) {
            const diffHrs = Math.floor(diffMs / 3600000);
            if (diffHrs <= 0) return 'moments ago';
            return diffHrs === 1 ? 'an hour ago' : `${diffHrs} hours ago`;
        }
        if (diffDaysTotal === 1) return 'yesterday';

        let years = now.getUTCFullYear() - past.getUTCFullYear();
        let months = now.getUTCMonth() - past.getUTCMonth();
        let days = now.getUTCDate() - past.getUTCDate();

        if (days < 0) {
            months -= 1;
            const prevMonthDays = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).getUTCDate();
            days += prevMonthDays;
        }
        if (months < 0) {
            years -= 1;
            months += 12;
        }

        const parts = [];
        if (years > 0) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
        if (months > 0) parts.push(`${months} ${months === 1 ? 'month' : 'months'}`);
        if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);

        if (parts.length === 0) return 'earlier today';
        if (parts.length === 1) return `${parts[0]} ago`;
        if (parts.length === 2) return `${parts[0]} and ${parts[1]} ago`;
        return `${parts[0]}, ${parts[1]} and ${parts[2]} ago`;
    }

    function buildRelativeDatePhrase(isoOrMs, leadPhrase = 'You last visited this system') {
        const rel = formatRelativeTime(isoOrMs);
        const full = formatInGameDateLong(isoOrMs);
        if (!rel && !full) return '';
        return `${leadPhrase} ${rel}, on ${full}.`;
    }

    // =========================================================================
    // EXTRA NOTABLE PHENOMENA COLLECTOR (BODY & SYSTEM LEVEL)
    // =========================================================================
    function getBodyAllNotables(body) {
        if (!body) return [];
        const out = [];
        const seenTypes = new Set();

        const pushNote = (type, label, severity = 'info', speech = '') => {
            const key = `${type}|${label}`;
            if (seenTypes.has(key)) return;
            seenTypes.add(key);
            out.push({ type, label, severity, speech: speech || label });
        };

        if (Array.isArray(body.notable)) {
            body.notable.forEach(n => {
                // Skip redundant raw material notables if cached from older builds
                if (n && (n.type === 'RARE_MATS' || /GRADE-4 RAW MATS/i.test(String(n.label || '')))) return;
                pushNote(n.type || 'NOTABLE', n.label, n.severity || 'warn', n.label.replace(/\([^)]*\)/g, '').trim());
            });
        }

        const isStar = body.bodyType === 'Star';
        if (Number(body.thargoidSignals || 0) > 0) {
            pushNote('THARGOID', `THARGOID SIGNALS (${body.thargoidSignals})`, 'danger', `${body.thargoidSignals} Thargoid surface signals`);
        }
        if (Number(body.guardianSignals || 0) > 0) {
            pushNote('GUARDIAN', `GUARDIAN RUINS / SIGNALS (${body.guardianSignals})`, 'ok', `${body.guardianSignals} ancient Guardian sites`);
        }

        if (!isStar) {
            if (body.tidalLock) {
                pushNote('TIDAL_LOCK', 'TIDALLY LOCKED ROTATION', 'info', 'a tidally locked rotation keeping one face permanently toward its parent');
            }
            if (body.axialTilt !== null && body.axialTilt !== undefined && Math.abs(Number(body.axialTilt)) >= 60) {
                const tilt = Math.abs(Number(body.axialTilt)).toFixed(1);
                pushNote('AXIAL_TILT', `EXTREME AXIAL TILT (${tilt}°)`, 'warn', `an extreme axial tilt of ${tilt} degrees`);
            }
            if (body.eccentricity !== null && body.eccentricity !== undefined && Number(body.eccentricity) >= 0.25) {
                const ecc = Number(body.eccentricity).toFixed(2);
                pushNote('ECCENTRIC', `HIGHLY ECCENTRIC ORBIT (e=${ecc})`, 'warn', `a strongly elliptical orbit with eccentricity ${ecc}`);
            }
            if (Number(body.distanceLS || 0) >= 50000) {
                pushNote('DEEP_ORBIT', `DEEP-ORBIT ARRIVAL (${Number(body.distanceLS).toLocaleString()} ls)`, 'info', `a distant orbit over ${Math.round(Number(body.distanceLS) / 1000)} thousand light seconds from arrival`);
            }
            if (Array.isArray(body.ringHotspots) && body.ringHotspots.length > 0) {
                const topHs = body.ringHotspots.slice(0, 2).map(h => `${h.name} ×${h.count}`).join(', ');
                pushNote('HOTSPOTS', `RING HOTSPOTS: ${topHs.toUpperCase()}`, 'warn', `mineral ring hotspots including ${body.ringHotspots[0].name}`);
            }
        } else {
            const st = String(body.starType || '').toUpperCase();
            if (st === 'H' || st === 'SUPERMASSIVEBLACKHOLE') {
                pushNote('BLACK_HOLE', 'GRAVITATIONAL SINGULARITY (BLACK HOLE)', 'warn', 'a gravitational singularity');
            } else if (st === 'N') {
                pushNote('NEUTRON', 'NEUTRON STAR — 4× FSD SUPERCHARGE', 'info', 'a relativistic neutron star capable of four-times Frame Shift Drive supercharging');
            } else if (st === 'D' || /^D[A-Z0-9]*$/.test(st)) {
                pushNote('WHITE_DWARF', 'WHITE DWARF — WIDE EXCLUSION ZONE', 'warn', 'a dense white dwarf with an expansive exclusion zone');
            }
        }

        return out;
    }

    function collectSystemNotables(sysDetail) {
        if (!sysDetail || !Array.isArray(sysDetail.bodies)) return [];
        const items = [];
        const bodies = sysDetail.bodies;

        bodies.forEach(b => {
            const bLabel = b.shortName || b.name || 'Body';
            if (Array.isArray(b.notable)) {
                b.notable.forEach(n => {
                    if (n && (n.type === 'RARE_MATS' || /GRADE-4 RAW MATS/i.test(String(n.label || '')))) return;
                    items.push({ body: bLabel, label: n.label, severity: n.severity || 'warn', priority: 1 });
                });
            }
            if (Number(b.thargoidSignals || 0) > 0) {
                items.push({ body: bLabel, label: `${b.thargoidSignals} THARGOID SIGNAL${b.thargoidSignals === 1 ? '' : 'S'}`, severity: 'danger', priority: 0 });
            }
            if (Number(b.guardianSignals || 0) > 0) {
                items.push({ body: bLabel, label: `${b.guardianSignals} GUARDIAN SITE${b.guardianSignals === 1 ? '' : 'S'}`, severity: 'ok', priority: 1 });
            }
            const pc = String(b.planetClass || '').toLowerCase();
            if (b.bodyType !== 'Star' && pc.includes('earthlike')) {
                items.push({ body: bLabel, label: 'EARTH-LIKE WORLD', severity: 'ok', priority: 2 });
            } else if (b.bodyType !== 'Star' && pc.includes('ammonia')) {
                items.push({ body: bLabel, label: 'AMMONIA WORLD', severity: 'warn', priority: 2 });
            }
            if (b.bodyType === 'Star') {
                const st = String(b.starType || '').toUpperCase();
                if (st === 'H' || st === 'SUPERMASSIVEBLACKHOLE') items.push({ body: bLabel, label: 'BLACK HOLE', severity: 'warn', priority: 1 });
                else if (st === 'N') items.push({ body: bLabel, label: 'NEUTRON STAR', severity: 'info', priority: 2 });
            }
            if (b.footfalledByCmdr) {
                items.push({ body: bLabel, label: 'YOUR FIRST FOOTFALL', severity: 'ok', priority: 2 });
            }
        });

        items.sort((a, b) => a.priority - b.priority);
        const dedup = [];
        const seen = new Set();
        for (const it of items) {
            const k = `${it.body}|${it.label}`;
            if (!seen.has(k)) {
                seen.add(k);
                dedup.push(it);
            }
        }
        return dedup.slice(0, 10);
    }

    // =========================================================================
    // IN-UNIVERSE CODEX ARCHIVE (VISTA GENOMICS & PILOTS' FEDERATION)
    // =========================================================================
    const EXOBIO_SPECIES_LORE = {
        'stratum tectonicas': {
            title: 'Stratum Tectonicas',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Dense, layered colonial organisms that anchor along flat, high-metal-content plains warmed by subsurface tectonic activity. Their rugged chitinous plates conserve moisture beneath tenuous sulphur dioxide, oxygen or water atmospheres, making them among the most sought-after exobiology specimens in the galaxy.',
            speech: 'Vista Genomics records describe Stratum Tectonicas as dense, plate-like colonial organisms that thrive across flat, high-metal-content plains warmed by tectonic activity, making them one of the most prized biological discoveries in deep space.'
        },
        'stratum cucumisis': {
            title: 'Stratum Cucumisis',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Tubular, ribbed colonies forming raised ridges across arid rocky and metal-rich basins. Their thickened outer membranes filter harsh unfiltered starlight while extracting trace minerals from regolith dust.',
            speech: 'Stratum Cucumisis forms ribbed, tubular colonies across arid plains, using thickened membranes to harvest trace minerals from planetary dust.'
        },
        'fonticulua fluctus': {
            title: 'Fonticulua Fluctus',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Rare, undulating cryogenic flora found exclusively on frigid icy worlds with tenuous oxygen atmospheres. Their translucent membranes ripple slightly as internal antifreeze compounds circulate nutrients.',
            speech: 'Fonticulua Fluctus is an exceptionally rare cryogenic organism found on frigid icy worlds with thin oxygen skies, prized by Vista Genomics for its biological antifreeze chemistry.'
        },
        'fonticulua segmentatus': {
            title: 'Fonticulua Segmentatus',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Segmented, tower-like ice-dwelling organisms anchored in frozen neon-rich plains. Their layered chambers expand and contract slowly across long diurnal temperature swings.',
            speech: 'Fonticulua Segmentatus grows in segmented cryogenic towers across frozen neon plains, adapting to extreme temperature swings.'
        },
        'tussock stigmasis': {
            title: 'Tussock Stigmasis',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Spiky, clustered vascular flora adapted to sulphur-dioxide rich atmospheres and rocky terrain. Their narrow stalks minimize thermal loss while dispersing hardy spores across low-gravity valleys.',
            speech: 'Tussock Stigmasis is a rare, spiky vascular plant that endures thin sulphur dioxide atmospheres across low-gravity rocky terrain.'
        },
        'concha biconcavis': {
            title: 'Concha Biconcavis',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Shell-like, double-curved organisms sheltering inside rocky ravines and crater basins under nitrogen-rich skies. Their hardened exterior shields delicate photosensitive tissues inside.',
            speech: 'Concha Biconcavis are shell-like organisms that shelter inside rocky valleys, using hardened bi-concave husks to protect sensitive inner tissue.'
        },
        'recepta deltahedronix': {
            title: 'Recepta Deltahedronix',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Geometric, faceted cup-like organisms capable of harvesting diffuse starlight in cold, tenuous sulphur dioxide atmospheres. Their crisp polyhedral symmetry fascinates xenobotanists.',
            speech: 'Recepta Deltahedronix exhibits striking geometric, faceted fronds adapted to harvest faint starlight under frigid sulphur dioxide skies.'
        },
        'cactoida vermis': {
            title: 'Cactoida Vermis',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Coiled, segmented succulent flora that cluster along undulating plains beneath thin water atmospheres, storing precious condensed vapor inside their spiraled stems.',
            speech: 'Cactoida Vermis are spiraled succulent organisms that condense trace atmospheric water inside thick, segmented stems.'
        },
        'clypeus speculumi': {
            title: 'Clypeus Speculumi',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Broad, parabolic shield-shaped flora that angle their reflective dishes toward the primary star to concentrate scarce radiant warmth across water-vapor plains.',
            speech: 'Clypeus Speculumi grows wide, reflective dish-like shields that focus weak starlight across tenuous water-vapor worlds.'
        },
        'fumerola extremus': {
            title: 'Fumerola Extremus',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Thermophilic ventside organisms clinging directly to active geological fumaroles. They convert superheated mineral exhaust into chemical energy without needing sunlight.',
            speech: 'Fumerola Extremus is an extremophile colony that thrives right beside active volcanic vents, feeding on mineral-rich thermal exhaust.'
        },
        'electricae pluma': {
            title: 'Electricae Pluma',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Bioluminescent, feather-like filaments that harvest ambient electromagnetic currents on frigid icy worlds orbiting energetic high-luminosity stars.',
            speech: 'Electricae Pluma forms glowing, feather-like filaments that siphon electromagnetic energy on frozen worlds bathed in intense stellar radiation.'
        },
        'electricae radialem': {
            title: 'Electricae Radialem',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Radiant, star-shaped bio-electric organisms anchored on cryogenic argon and neon worlds near energetic stars, pulsing softly as they discharge static potentials.',
            speech: 'Electricae Radialem are luminescent, star-shaped organisms that draw energy from charged particles across frozen worlds.'
        },
        'bacterium informem': {
            title: 'Bacterium Informem',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Sprawling, amorphous microbial mats thriving beneath tenuous nitrogen atmospheres. Often camouflaged against pale regolith, they are valued for their resilient cellular repair enzymes.',
            speech: 'Bacterium Informem forms sprawling microbial mats across nitrogen-bearing plains, prized by researchers for its resilient cellular repair chemistry.'
        },
        'bacterium volu': {
            title: 'Bacterium Volu',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Thin oxygen-thriving bacterial colonies forming subtle marbled rings across flat basins. Their oxygen metabolism provides key clues to early planetary oxygenation.',
            speech: 'Bacterium Volu is an oxygen-adapted microbial colony prized for insights into how simple life shapes early planetary atmospheres.'
        },
        'osseus discus': {
            title: 'Osseus Discus',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Calcified, disc-shaped skeletal flora anchored in rocky outcrops. Their bone-like mineral frames resist abrasive dust storms while framing porous nutrient cores.',
            speech: 'Osseus Discus builds calcified, bone-like discs anchored into rocky outcrops to withstand harsh surface conditions.'
        },
        'aleoida gravis': {
            title: 'Aleoida Gravis',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Stout, rosette-leafed organisms rooted in dusty carbon-dioxide basins. Their broad pigmented fronds absorb weak infrared radiation across wide plains.',
            speech: 'Aleoida Gravis grows in dense, low-lying rosettes across carbon-dioxide plains, capturing faint stellar warmth.'
        }
    };

    const EXOBIO_GENUS_LORE = {
        stratum: {
            title: 'Genus Stratum',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Low-profile, plated colonial organisms favoring flat plains on rocky and high-metal-content worlds. Their layered structures resist desiccation and radiation while anchoring tightly to mineral-rich soil.',
            speech: 'Stratum species are sturdy, plate-like colonial organisms that favor flat plains and extract trace minerals from dense regolith.'
        },
        fonticulua: {
            title: 'Genus Fonticulua',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Cryogenic flora native to icy worlds with tenuous atmospheres. Fonticulua utilize specialized organic antifreeze fluids to maintain cellular activity at temperatures well below freezing.',
            speech: 'Fonticulua are specialized cryogenic organisms that survive on frozen icy worlds using natural antifreeze chemistry.'
        },
        bacterium: {
            title: 'Genus Bacterium',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Widespread single-celled colonial mats that coat flat regolith plains across nearly every thin atmosphere type. Despite their simple form, different atmospheric strains hold distinct biochemical value.',
            speech: "Bacterium colonies form flat microbial mats across open plains, adapting their chemistry to each world's thin atmosphere."
        },
        tussock: {
            title: 'Genus Tussock',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Fibrous, grass-like clusters native to rocky and high-metal-content worlds. Tussock species colonize open valleys and crater rims where fine regolith retains trace moisture.',
            speech: 'Tussock are resilient, tufted surface flora that colonize rocky plains and shallow crater floors.'
        },
        clypeus: {
            title: 'Genus Clypeus',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Tall, shield-crowned organisms that orient broad concave faces toward the star to trap heat and trace water vapor in thin atmospheres.',
            speech: 'Clypeus grow distinctive concave shields that focus starlight and capture scarce atmospheric moisture.'
        },
        cactoida: {
            title: 'Genus Cactoida',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Thick-skinned succulent organisms with pleated or coiled stems engineered to retain internal fluids under low atmospheric pressure.',
            speech: 'Cactoida are hardy succulent-like organisms adapted to conserve moisture beneath near-vacuum skies.'
        },
        concha: {
            title: 'Genus Concha',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Armored, bivalve-like organisms typically found tucked into rugged terrain and canyons, opening slightly to absorb light while shielding sensitive inner membranes.',
            speech: 'Concha are shell-encased organisms that thrive in rugged valleys and sheltered rocky terrain.'
        },
        recepta: {
            title: 'Genus Recepta',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Cupped and faceted light-harvesting organisms adapted to sulphur-dioxide atmospheres, valued highly by Vista Genomics for their unusual metabolic pigments.',
            speech: 'Recepta are distinctive cup-shaped organisms adapted to harsh sulphur dioxide worlds and valued for their rare pigments.'
        },
        aleoida: {
            title: 'Genus Aleoida',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Stalked and rosette-forming flora that spread across flat dusty basins beneath carbon dioxide and ammonia atmospheres.',
            speech: 'Aleoida are broad-leafed flora that flourish across dusty plains under carbon dioxide and ammonia skies.'
        },
        osseus: {
            title: 'Genus Osseus',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Slow-growing organisms with calcified, skeletal outer lattices that prefer rocky slopes and require wide separation between genetically distinct colonies.',
            speech: 'Osseus construct calcified, bone-like frameworks across rocky slopes and demand wide genetic separation between samples.'
        },
        tubus: {
            title: 'Genus Tubus',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Tall, hollow-stemmed organisms rising from low-gravity plains like slender chimneys, cycling trace atmospheric gases through internal chambers.',
            speech: 'Tubus are tall, chimney-like flora that flourish on low-gravity plains by cycling trace atmospheric gases.'
        },
        frutexa: {
            title: 'Genus Frutexa',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Compact, shrub-like foliage clinging stubbornly to sloped rocky hillsides and mountain foothills where few other organisms anchor.',
            speech: 'Frutexa are hardy, shrub-like plants that prefer sloped rocky hills and rugged foothills.'
        },
        fungoida: {
            title: 'Genus Fungoida',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Fungal-like fruiting bodies often found high in mountainous or craggy terrain, releasing buoyant spores into tenuous atmospheres.',
            speech: 'Fungoida are spore-bearing organisms that favor elevated ridges and rough mountainous terrain.'
        },
        electricae: {
            title: 'Genus Electricae',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Bioluminescent organisms that draw energy from ionizing stellar radiation on icy worlds orbiting hot stars or nebulae, requiring 1,000-meter sample diversity.',
            speech: 'Electricae are glowing bio-electric organisms found on icy worlds bathed in intense radiation from energetic stars.'
        },
        fumerola: {
            title: 'Genus Fumerola',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: 'Geothermal extremophiles restricted to active volcanic fumaroles and geysers, thriving on heat and dissolved minerals rather than sunlight.',
            speech: 'Fumerola are geothermal extremophiles that grow exclusively around active volcanic vents and geysers.'
        },
        anemone: {
            title: 'Bioluminescent Anemone',
            category: "PILOTS' FEDERATION CODEX — ORGANIC",
            summary: 'Luminous, pumpkin-like bio-structures found on airless metal-rich and rocky worlds near hot Class B and O stars, absorbing hard radiation.',
            speech: 'Anemones are bioluminescent vacuum-adapted organisms that harvest fierce radiation on airless worlds near hot blue stars.'
        },
        'brain tree': {
            title: 'Guardian Brain Trees',
            category: "PILOTS' FEDERATION CODEX — XENO-FLORA",
            summary: 'Twisted, metallic-veined flora historically associated with ancient Guardian space. Their seed pods concentrate raw elements drawn from volcanic regolith.',
            speech: 'Brain Trees are gnarled, mineral-rich organisms closely linked to regions once inhabited by the ancient Guardians.'
        },
        'bark mounds': {
            title: 'Bark Mounds',
            category: "PILOTS' FEDERATION CODEX — ORGANIC",
            summary: 'Fibrous volcanic mounds commonly discovered inside nebula regions on airless moons, venting trace organic spores from mineral crusts.',
            speech: 'Bark Mounds are rugged organic formations typically found on airless worlds nestled inside nebulae.'
        },
        sinuous: {
            title: 'Sinuous Tubers',
            category: "PILOTS' FEDERATION CODEX — ORGANIC",
            summary: 'Burrowing, vine-like vacuum organisms that erupt through volcanic soil in clusters, displaying subtle bioluminescence.',
            speech: 'Sinuous Tubers are vacuum-dwelling organisms that erupt in glowing clusters across volcanically active terrain.'
        },
        amphora: {
            title: 'Amphora Plants',
            category: "PILOTS' FEDERATION CODEX — ORGANIC",
            summary: 'Vase-shaped metallic-lined flora found on volcanically active, airless worlds, capable of synthesizing conductive compounds.',
            speech: 'Amphora Plants are rare, vase-shaped organisms that thrive on airless, volcanically active worlds.'
        }
    };

    const STAR_LORE = {
        O: {
            title: 'Class O Blue-White Supergiant',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Among the hottest, brightest, and rarest main-sequence stars in the galaxy. Burning through their hydrogen fuel in mere millions of years, Class O stars flood surrounding space with fierce ultraviolet radiation and end their short lives in cataclysmic supernovae.',
            speech: 'Class O stars are dazzling blue-white giants among the hottest and shortest-lived stars in the galaxy, destined to end in violent supernovae.'
        },
        B: {
            title: 'Class B Blue-White Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Intensely luminous blue-white stars with rapid rotation and powerful stellar winds. Frequently found anchoring young open clusters and illuminating surrounding nebulae.',
            speech: 'Class B stars are intensely bright blue-white suns whose powerful radiation often lights up nearby nebulae.'
        },
        A: {
            title: 'Class A White Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Bright white to blue-white main-sequence stars exhibiting strong hydrogen absorption lines. Their wide habitable zones often host scenic high-metal-content and water worlds.',
            speech: 'Class A stars are crisp white suns with wide orbital habitable zones that frequently harbor valuable water and metal-rich worlds.'
        },
        F: {
            title: 'Class F Yellow-White Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Energetic yellow-white stars hotter and brighter than Sol. Well regarded by deep-space cartographers for their high statistical likelihood of hosting Earth-like and terraformable worlds.',
            speech: 'Class F stars are bright yellow-white suns prized by explorers for their strong chance of hosting terraformable and Earth-like worlds.'
        },
        G: {
            title: 'Class G Yellow Main-Sequence Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Stable yellow stars of the same spectral class as Sol. Their steady multi-billion-year lifespans provide prime conditions for complex planetary biospheres.',
            speech: 'Class G stars share the same steady spectral class as Sol, offering long-lived stability ideal for life-bearing worlds.'
        },
        K: {
            title: 'Class K Orange Dwarf Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Warm amber-orange main-sequence stars cooler and longer-lived than Sol. Their calm radiative output makes them reliable fuel-scooping beacons and frequent hosts of terraformable planets.',
            speech: 'Class K orange dwarfs burn steadily for tens of billions of years and are classic cartography targets for terraformable worlds.'
        },
        M: {
            title: 'Class M Red Dwarf Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'The most abundant stellar class in the Milky Way. Small, cool, and immensely long-lived, red dwarfs remain fuel-scoopable while bathing close-orbiting worlds in deep crimson light.',
            speech: 'Class M red dwarfs are the most common stars in the galaxy, burning slowly for trillions of years while casting deep red light across nearby worlds.'
        },
        BROWN: {
            title: 'Sub-Stellar Brown Dwarf (Class L / T / Y)',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Failed stars lacking sufficient mass to sustain core hydrogen fusion. Glowing faintly in dim crimson or magenta, brown dwarfs cannot be fuel-scooped and require careful route management.',
            speech: 'Brown dwarfs are cool substellar objects that never ignited sustained hydrogen fusion, rendering them non-scoopable navigation hazards.'
        },
        PROTO: {
            title: 'Pre-Main-Sequence Protostar (T Tauri / Herbig Ae/Be)',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Young, gravitationally contracting stars still settling onto the main sequence. Volatile and non-scoopable, they are often surrounded by turbulent protoplanetary disks and young moons.',
            speech: 'Protostars are turbulent young suns still contracting toward stable fusion, making them unsuitable for fuel scooping.'
        },
        WR: {
            title: 'Wolf-Rayet Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Massive, evolved stars stripped of their outer hydrogen envelopes by ferocious stellar winds. Extremely rare and intensely luminous, they represent the final fiery chapter before core collapse.',
            speech: 'Wolf-Rayet stars are extraordinarily rare, massive stars shedding their outer layers in ferocious winds on the brink of collapse.'
        },
        CARBON: {
            title: 'Carbon Giant Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'Luminous red giant stars whose atmospheres contain more carbon than oxygen, forging smoky ruby-red light as carbon compounds shroud their outer shells.',
            speech: 'Carbon stars are vast, evolved red giants whose soot-rich atmospheres glow a deep ruby hue.'
        },
        WD: {
            title: 'White Dwarf Stellar Remnant',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'The ultra-dense, Earth-sized core left behind by a dying sun-like star. Its relativistic polar jets can supercharge a Frame Shift Drive by 50 percent, though its massive exclusion zone demands extreme caution.',
            speech: 'White dwarfs are dense stellar remnants whose jet cones grant a fifty percent jump boost, but whose wide exclusion zones have claimed many careless vessels.'
        },
        N: {
            title: 'Neutron Star',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'The city-sized, hyper-dense collapsed core of a massive supernova, spinning rapidly and firing blazing polar jets. Supercharging a Frame Shift Drive inside a neutron jet quadruples jump range for the next hyperspace transit.',
            speech: 'Neutron stars are hyper-dense supernova remnants whose relativistic jet cones let Commanders quadruple their Frame Shift Drive jump range.'
        },
        BH: {
            title: 'Black Hole Singularity',
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: 'A region of spacetime where stellar collapse has created gravity so intense that not even light can escape its event horizon. Nearby starlight warps dramatically around its gravitational lens.',
            speech: 'Black holes are collapsed singularities whose immense gravity bends the surrounding starfield into a shimmering gravitational lens.'
        }
    };

    const PLANET_LORE = {
        earthlike: {
            title: 'Earth-Like World',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Rare, temperate terrestrial worlds boasting liquid surface oceans, breathable nitrogen-oxygen atmospheres, and thriving indigenous biospheres. Universal Cartographics pays top premiums for every newly charted specimen.',
            speech: 'Earth-like worlds are the crown jewels of deep-space cartography, cradling breathable skies, liquid oceans, and thriving native ecosystems.'
        },
        water: {
            title: 'Water World',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Oceanic worlds largely or entirely blanketed in liquid water. When positioned inside the stellar habitable zone, they become prime terraforming candidates prized by Universal Cartographics.',
            speech: 'Water worlds are vast oceanic planets whose deep global seas make them lucrative targets for Universal Cartographics, especially when terraformable.'
        },
        ammonia: {
            title: 'Ammonia World',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: "Frigid worlds rich in liquid and gaseous ammonia, capable of supporting exotic ammonia-based biochemistry. Their association with Thargoid biology keeps them high on Pilots' Federation survey priorities.",
            speech: 'Ammonia worlds harbor frigid ammonia oceans capable of sustaining exotic biochemistry closely tied to Thargoid biology.'
        },
        hmc: {
            title: 'High Metal Content World',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Dense terrestrial planets rich in heavy metals and silicate rock. Landable atmospheric specimens are the primary habitat for high-value Stratum colonies, while warmer orbits frequently yield terraformable candidates.',
            speech: 'High-metal-content worlds are dense, mineral-rich planets that often host terraformable candidates or lucrative Stratum exobiology.'
        },
        metalrich: {
            title: 'Metal-Rich Body',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Scorched, core-heavy worlds formed close to their parent star, composed predominantly of iron and heavy metallic alloys with intense surface volcanism.',
            speech: 'Metal-rich worlds are dense, furnace-forged bodies orbiting close to their star, packed with heavy metals and active geology.'
        },
        rocky: {
            title: 'Rocky Body',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Silicate-dominated terrestrial worlds and moons sculpted by ancient impacts and tectonic rifts. Thin-atmosphere rocky bodies host the widest diversity of Odyssey surface flora.',
            speech: 'Rocky bodies are silicate worlds whose thin-atmosphere plains and canyons host a rich variety of surface flora.'
        },
        rockyice: {
            title: 'Rocky Ice World',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Hybrid outer-system worlds combining a solid silicate mantle with thick frozen crusts of water, methane, and nitrogen ice.',
            speech: 'Rocky ice worlds blend silicate bedrock with frozen volatile crusts across the colder outer reaches of a star system.'
        },
        icy: {
            title: 'Icy Body',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Frozen worlds composed largely of water, ammonia, and methane ices. Despite sub-zero temperatures, thin atmospheres on icy worlds can shelter rare Fonticulua and bioluminescent Electricae.',
            speech: 'Icy bodies are frozen worlds of water and methane ice that can still shelter rare cryogenic life like Fonticulua and Electricae.'
        },
        gaslife: {
            title: 'Life-Bearing Gas Giant',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Massive hydrogen-helium giants whose upper cloud decks sustain airborne microbial and plankton-like ecosystems drifting through warm atmospheric bands.',
            speech: 'Life-bearing gas giants harbor floating ecosystems suspended within their turbulent upper cloud layers.'
        },
        gasgiant: {
            title: 'Gas Giant',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Colossal hydrogen and helium worlds sculpted into sweeping storm bands and frequently encircled by vast planetary ring systems rich in mining hotspots.',
            speech: 'Gas giants are immense storm-banded worlds whose sweeping ring systems often conceal valuable mineral hotspots.'
        }
    };

    function getExobioLore(species, genus) {
        const sp = String(species || '').trim().toLowerCase();
        if (sp && EXOBIO_SPECIES_LORE[sp]) return EXOBIO_SPECIES_LORE[sp];
        if (sp) {
            for (const [key, entry] of Object.entries(EXOBIO_SPECIES_LORE)) {
                if (sp.includes(key)) return entry;
            }
        }
        const gSearch = `${genus || ''} ${species || ''}`.toLowerCase();
        for (const [gKey, entry] of Object.entries(EXOBIO_GENUS_LORE)) {
            if (gSearch.includes(gKey)) return entry;
        }
        return {
            title: species || genus || 'Exobiology Specimen',
            category: 'VISTA GENOMICS — EXOBIOLOGY',
            summary: "Catalogued planetary lifeform recorded by the Commander's Artemis genetic sampler for Vista Genomics biological research.",
            speech: 'Vista Genomics catalogues this organism as an extremophile adapted to survive tenuous planetary environments.'
        };
    }

    function getStarLore(starType) {
        const raw = String(starType || '').trim().toUpperCase();
        const primary = raw.split('_')[0];
        if (primary === 'H' || raw.includes('BLACKHOLE')) return STAR_LORE.BH;
        if (primary === 'N') return STAR_LORE.N;
        if (primary === 'D' || /^D[A-Z0-9]*$/.test(primary)) return STAR_LORE.WD;
        if (['L', 'T', 'Y'].includes(primary)) return STAR_LORE.BROWN;
        if (primary === 'TTS' || primary === 'AEBE') return STAR_LORE.PROTO;
        if (/^W/.test(primary)) return STAR_LORE.WR;
        if (['C', 'CN', 'CJ', 'CS', 'MS', 'S'].includes(primary)) return STAR_LORE.CARBON;
        if (STAR_LORE[primary]) return STAR_LORE[primary];
        return {
            title: `Class ${starType || 'Unknown'} Star`,
            category: "PILOTS' FEDERATION CODEX — STELLAR",
            summary: "Stellar body logged by the ship's Full Spectrum System Scanner and archived for Universal Cartographics astrometry.",
            speech: ''
        };
    }

    function getPlanetLore(planetClass) {
        const pc = String(planetClass || '').toLowerCase();
        if (pc.includes('earthlike')) return PLANET_LORE.earthlike;
        if (pc.includes('water world')) return PLANET_LORE.water;
        if (pc.includes('ammonia')) return PLANET_LORE.ammonia;
        if (pc.includes('high metal content')) return PLANET_LORE.hmc;
        if (pc.includes('metal rich')) return PLANET_LORE.metalrich;
        if (pc.includes('rocky ice')) return PLANET_LORE.rockyice;
        if (pc.includes('rocky body')) return PLANET_LORE.rocky;
        if (pc.includes('icy')) return PLANET_LORE.icy;
        if (pc.includes('with water based life') || pc.includes('with ammonia based life') || pc.includes('water giant with life')) return PLANET_LORE.gaslife;
        if (pc.includes('gas giant') || pc.includes('water giant') || pc.includes('helium')) return PLANET_LORE.gasgiant;
        return {
            title: planetClass || 'Planetary Body',
            category: "PILOTS' FEDERATION CODEX — PLANETARY",
            summary: 'Planetary world scanned and catalogued for Universal Cartographics navigation records.',
            speech: ''
        };
    }

    function getBodyLore(body) {
        if (!body) return null;
        return body.bodyType === 'Star' ? getStarLore(body.starType) : getPlanetLore(body.planetClass);
    }

    // =========================================================================
    // HOLOGRAPHIC VISUAL ENGINE (STARS, PLANETS, SYSTEMS & HYBRID EXOBIO)
    // =========================================================================
    function getStarVisualColors(starType) {
        const p = String(starType || '').trim().toUpperCase().split('_')[0];
        if (p === 'O') return { core: '#e6f2ff', mid: '#6bb8ff', halo: '#1d78ff' };
        if (p === 'B') return { core: '#f0f7ff', mid: '#8ccaff', halo: '#3898ff' };
        if (p === 'A') return { core: '#ffffff', mid: '#d8ecff', halo: '#84bfff' };
        if (p === 'F') return { core: '#fffdf2', mid: '#ffe9a8', halo: '#ffd166' };
        if (p === 'G') return { core: '#fffbe6', mid: '#ffd866', halo: '#ff9e1b' };
        if (p === 'K') return { core: '#fff0d6', mid: '#ff9d42', halo: '#ff5e00' };
        if (p === 'M') return { core: '#ffd9c2', mid: '#ff5a2b', halo: '#b81d00' };
        if (['L', 'T', 'Y'].includes(p)) return { core: '#f2b8ff', mid: '#9b3088', halo: '#4c1147' };
        if (p === 'N') return { core: '#ffffff', mid: '#7ce8ff', halo: '#00d1ff', jets: true };
        if (p === 'D' || /^D[A-Z0-9]*$/.test(p)) return { core: '#ffffff', mid: '#c4f0ff', halo: '#60bfff', jets: true };
        if (p === 'H' || String(starType || '').toUpperCase().includes('BLACKHOLE')) return { core: '#020408', mid: '#0b0f19', halo: '#ff8c24', blackHole: true };
        return { core: '#fff2d6', mid: '#ff8c24', halo: '#ff5500' };
    }

    function renderStarVisualSvg(starType, size = 76) {
        const c = getStarVisualColors(starType);
        const uid = `st_${Math.random().toString(36).slice(2, 8)}`;
        if (c.blackHole) {
            return `
                <svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
                    <defs>
                        <radialGradient id="${uid}_bh" cx="50%" cy="50%" r="50%">
                            <stop offset="48%" stop-color="#000000"/>
                            <stop offset="62%" stop-color="${c.halo}" stop-opacity="0.95"/>
                            <stop offset="76%" stop-color="#00d1ff" stop-opacity="0.45"/>
                            <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
                        </radialGradient>
                    </defs>
                    <circle cx="50" cy="50" r="46" fill="url(#${uid}_bh)"/>
                    <ellipse cx="50" cy="50" rx="42" ry="12" transform="rotate(-18 50 50)" fill="none" stroke="${c.halo}" stroke-width="2" stroke-opacity="0.75"/>
                    <circle cx="50" cy="50" r="22" fill="#020307" stroke="#ffd28a" stroke-width="1.2" stroke-opacity="0.8"/>
                </svg>
            `;
        }
        const jetsHtml = c.jets ? `
            <path d="M50 50 L20 6 L34 6 Z" fill="${c.halo}" fill-opacity="0.45"/>
            <path d="M50 50 L80 94 L66 94 Z" fill="${c.halo}" fill-opacity="0.45"/>
            <line x1="18" y1="6" x2="82" y2="94" stroke="#ffffff" stroke-width="1.4" stroke-opacity="0.85"/>
        ` : '';
        return `
            <svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
                <defs>
                    <radialGradient id="${uid}_glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="${c.core}"/>
                        <stop offset="45%" stop-color="${c.mid}"/>
                        <stop offset="72%" stop-color="${c.halo}" stop-opacity="0.55"/>
                        <stop offset="100%" stop-color="${c.halo}" stop-opacity="0"/>
                    </radialGradient>
                </defs>
                ${jetsHtml}
                <circle cx="50" cy="50" r="46" fill="url(#${uid}_glow)"/>
                <circle cx="50" cy="50" r="${c.jets ? 14 : 25}" fill="${c.core}" fill-opacity="0.92"/>
                <circle cx="50" cy="50" r="${c.jets ? 22 : 34}" fill="none" stroke="${c.mid}" stroke-width="0.9" stroke-dasharray="3 4" stroke-opacity="0.55"/>
            </svg>
        `;
    }

    function renderPlanetVisualSvg(body, size = 76) {
        const pc = String(body?.planetClass || '').toLowerCase();
        const hasRings = Array.isArray(body?.rings) && body.rings.length > 0;
        const hasAtmo = !!body?.atmosphere && !/^(none|no atmosphere)$/i.test(String(body.atmosphere).trim());
        const uid = `pl_${Math.random().toString(36).slice(2, 8)}`;

        let c1 = '#7ea6c8', c2 = '#29405c', rim = '#00d1ff', bands = false, elw = false;
        if (pc.includes('earthlike')) { c1 = '#2da8ff'; c2 = '#134473'; rim = '#66e0ff'; elw = true; }
        else if (pc.includes('water world')) { c1 = '#1f9cff'; c2 = '#0a3366'; rim = '#4dd2ff'; }
        else if (pc.includes('ammonia')) { c1 = '#d9964e'; c2 = '#5e3415'; rim = '#ffb347'; bands = true; }
        else if (pc.includes('high metal content')) { c1 = '#c78c56'; c2 = '#4a2e1f'; rim = '#ff9847'; }
        else if (pc.includes('metal rich')) { c1 = '#ff783b'; c2 = '#4a1b12'; rim = '#ff5722'; }
        else if (pc.includes('icy') || pc.includes('rocky ice')) { c1 = '#c7e9ff'; c2 = '#4a7091'; rim = '#8ae6ff'; }
        else if (pc.includes('rocky')) { c1 = '#b59d88'; c2 = '#45382e'; rim = '#d6c2ae'; }
        else if (pc.includes('gas giant') || pc.includes('water giant') || pc.includes('helium')) {
            c1 = '#e8be8c'; c2 = '#6b4728'; rim = '#ffd08a'; bands = true;
        }

        const r = hasRings ? 22 : 29;
        return `
            <svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
                <defs>
                    <radialGradient id="${uid}_sp" cx="34%" cy="32%" r="68%">
                        <stop offset="0%" stop-color="${c1}"/>
                        <stop offset="68%" stop-color="${c2}"/>
                        <stop offset="100%" stop-color="#070c14"/>
                    </radialGradient>
                    <clipPath id="${uid}_clip"><circle cx="50" cy="50" r="${r}"/></clipPath>
                </defs>
                ${hasAtmo ? `<circle cx="50" cy="50" r="${r + 4}" fill="none" stroke="${rim}" stroke-width="2.2" stroke-opacity="0.5"/>` : ''}
                ${hasRings ? `<ellipse cx="50" cy="50" rx="44" ry="11" transform="rotate(-22 50 50)" fill="none" stroke="${rim}" stroke-width="4.5" stroke-opacity="0.35"/>` : ''}
                <circle cx="50" cy="50" r="${r}" fill="url(#${uid}_sp)" stroke="${rim}" stroke-width="1" stroke-opacity="0.65"/>
                <g clip-path="url(#${uid}_clip)">
                    ${elw ? `
                        <path d="M32 36 Q42 28 50 38 T64 42 Q58 55 46 53 T32 46 Z" fill="#2bd96b" fill-opacity="0.65"/>
                        <path d="M52 58 Q64 56 68 68 L54 74 Q48 66 52 58 Z" fill="#2bd96b" fill-opacity="0.55"/>
                        <path d="M24 30 Q48 24 72 34" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.45"/>
                    ` : ''}
                    ${bands ? `
                        <rect x="18" y="34" width="64" height="5" fill="#ffffff" fill-opacity="0.16"/>
                        <rect x="18" y="45" width="64" height="7" fill="#000000" fill-opacity="0.22"/>
                        <rect x="18" y="57" width="64" height="4" fill="#ffffff" fill-opacity="0.14"/>
                    ` : ''}
                </g>
                ${hasRings ? `<path d="M12 64 A44 11 -22 0 0 88 36" fill="none" stroke="${rim}" stroke-width="2.5" stroke-opacity="0.72"/>` : ''}
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--ed-highlight)" stroke-width="0.7" stroke-dasharray="2 5" stroke-opacity="0.35"/>
            </svg>
        `;
    }

    function renderSystemVisualSvg(starClass, bodyCount = 0, size = 76) {
        const c = getStarVisualColors(starClass);
        const orbitCount = Math.max(2, Math.min(4, Math.ceil(Number(bodyCount || 6) / 6)));
        const orbits = [22, 31, 39, 45].slice(0, orbitCount).map((rad, i) => {
            const ang = (i * 1.45) + 0.6;
            const px = (50 + rad * Math.cos(ang)).toFixed(1);
            const py = (50 + rad * Math.sin(ang)).toFixed(1);
            return `
                <circle cx="50" cy="50" r="${rad}" fill="none" stroke="var(--ed-highlight)" stroke-width="0.8" stroke-opacity="0.42" stroke-dasharray="${i % 2 ? '3 3' : ''}"/>
                <circle cx="${px}" cy="${py}" r="${i === 1 ? 3.2 : 2.3}" fill="${i === 1 ? 'var(--ed-orange)' : '#e2f4ff'}"/>
            `;
        }).join('');
        return `
            <svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
                ${orbits}
                <circle cx="50" cy="50" r="11" fill="${c.halo}" fill-opacity="0.38"/>
                <circle cx="50" cy="50" r="7" fill="${c.core}" stroke="${c.mid}" stroke-width="1.5"/>
            </svg>
        `;
    }

    function renderExobioSvg(species, genus, size = 76) {
        const key = `${genus || ''} ${species || ''}`.toLowerCase();
        let art = `
            <path d="M32 20 C32 38 68 38 68 50 C68 62 32 62 32 80" fill="none" stroke="var(--ed-green)" stroke-width="2.6"/>
            <path d="M68 20 C68 38 32 38 32 50 C32 62 68 62 68 80" fill="none" stroke="var(--ed-highlight)" stroke-width="2.6"/>
            <line x1="38" y1="32" x2="62" y2="32" stroke="#fff" stroke-opacity="0.55" stroke-width="1.5"/>
            <line x1="38" y1="68" x2="62" y2="68" stroke="#fff" stroke-opacity="0.55" stroke-width="1.5"/>
        `;
        if (key.includes('stratum')) {
            art = `
                <ellipse cx="50" cy="70" rx="34" ry="10" fill="var(--ed-green)" fill-opacity="0.22" stroke="var(--ed-green)" stroke-width="1.8"/>
                <ellipse cx="50" cy="58" rx="26" ry="8" fill="var(--ed-green)" fill-opacity="0.30" stroke="var(--ed-green)" stroke-width="1.8"/>
                <ellipse cx="50" cy="46" rx="17" ry="6" fill="var(--ed-highlight)" fill-opacity="0.28" stroke="var(--ed-highlight)" stroke-width="1.8"/>
                <circle cx="50" cy="36" r="5" fill="#fff" fill-opacity="0.7"/>
            `;
        } else if (key.includes('fonticulua')) {
            art = `
                <path d="M50 18 L66 76 L34 76 Z" fill="var(--ed-highlight)" fill-opacity="0.2" stroke="var(--ed-highlight)" stroke-width="2"/>
                <path d="M30 42 L42 76 L20 76 Z" fill="var(--ed-green)" fill-opacity="0.22" stroke="var(--ed-green)" stroke-width="1.6"/>
                <path d="M70 42 L80 76 L58 76 Z" fill="var(--ed-green)" fill-opacity="0.22" stroke="var(--ed-green)" stroke-width="1.6"/>
                <line x1="22" y1="76" x2="78" y2="76" stroke="var(--ed-highlight)" stroke-width="1.5"/>
            `;
        } else if (key.includes('electricae')) {
            art = `
                <circle cx="50" cy="50" r="10" fill="#ffffff" fill-opacity="0.85"/>
                <path d="M50 14 L54 38 L78 24 L60 46 L86 52 L60 56 L76 78 L52 62 L48 86 L44 62 L22 76 L40 54 L14 48 L40 44 L24 22 L46 38 Z" fill="var(--ed-highlight)" fill-opacity="0.28" stroke="var(--ed-highlight)" stroke-width="1.5"/>
            `;
        } else if (key.includes('clypeus') || key.includes('recepta')) {
            art = `
                <path d="M50 82 L50 52" stroke="var(--ed-green)" stroke-width="3"/>
                <path d="M22 36 Q50 66 78 36 Q50 24 22 36 Z" fill="var(--ed-green)" fill-opacity="0.24" stroke="var(--ed-green)" stroke-width="2"/>
                <ellipse cx="50" cy="36" rx="18" ry="6" fill="var(--ed-highlight)" fill-opacity="0.3" stroke="var(--ed-highlight)" stroke-width="1.3"/>
            `;
        } else if (key.includes('bacterium')) {
            art = `
                <circle cx="38" cy="44" r="14" fill="var(--ed-green)" fill-opacity="0.2" stroke="var(--ed-green)" stroke-width="1.6"/>
                <circle cx="62" cy="54" r="16" fill="var(--ed-highlight)" fill-opacity="0.2" stroke="var(--ed-highlight)" stroke-width="1.6"/>
                <circle cx="44" cy="64" r="10" fill="var(--ed-green)" fill-opacity="0.28" stroke="var(--ed-green)" stroke-width="1.4"/>
                <circle cx="56" cy="34" r="7" fill="#fff" fill-opacity="0.35"/>
            `;
        } else if (key.includes('tussock') || key.includes('frutexa') || key.includes('aleoida')) {
            art = `
                <path d="M50 78 Q34 52 24 30 M50 78 Q44 48 40 22 M50 78 Q56 48 60 22 M50 78 Q66 52 76 30" fill="none" stroke="var(--ed-green)" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M26 78 L74 78" stroke="var(--ed-highlight)" stroke-width="1.5"/>
            `;
        }
        return `
            <svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
                <rect x="6" y="6" width="88" height="88" fill="rgba(0,0,0,0.35)" stroke="var(--ed-green)" stroke-opacity="0.45" stroke-width="1"/>
                ${art}
            </svg>
        `;
    }

    function slugifyAsset(name) {
        return String(name || '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    }

    function renderExobioVisualHtml(species, genus, size = 78) {
        const spSlug = slugifyAsset(species);
        const genSlug = slugifyAsset(genus || String(species || '').split(/\s+/)[0]);
        const candidates = [];
        if (spSlug) {
            candidates.push(`assets/exobio/${spSlug}.jpg`, `assets/exobio/${spSlug}.png`, `assets/exobio/${spSlug}.webp`);
        }
        if (genSlug && genSlug !== spSlug) {
            candidates.push(`assets/exobio/${genSlug}.jpg`, `assets/exobio/${genSlug}.png`, `assets/exobio/${genSlug}.webp`);
        }
        const imgId = `exoImg_${Math.random().toString(36).slice(2, 9)}`;

        if (candidates.length > 0) {
            setTimeout(() => probeLocalBioImage(imgId, candidates, 0), 20);
        }

        return `
            <div style="position:relative; width:${size}px; height:${size}px; flex-shrink:0; border:1px solid var(--ed-border); background:rgba(0,0,0,0.5); overflow:hidden; display:flex; align-items:center; justify-content:center;">
                ${renderExobioSvg(species, genus, size - 2)}
                <img id="${imgId}" alt="${esc(species || genus || 'Exobiology')}" style="display:none; position:absolute; inset:0; width:100%; height:100%; object-fit:cover;">
            </div>
        `;
    }

    function probeLocalBioImage(imgId, list, idx) {
        if (!Array.isArray(list) || idx >= list.length) return;
        const target = document.getElementById(imgId);
        if (!target) return;
        const tester = new Image();
        tester.onload = () => {
            const el = document.getElementById(imgId);
            if (el) {
                el.src = list[idx];
                el.style.display = 'block';
            }
        };
        tester.onerror = () => probeLocalBioImage(imgId, list, idx + 1);
        tester.src = list[idx];
    }

    function renderHoloVisualFrame(kind, data, size = 78) {
        if (kind === 'exobio') {
            return renderExobioVisualHtml(data?.species, data?.genus, size);
        }
        if (kind === 'body' && data) {
            const inner = data.bodyType === 'Star'
                ? renderStarVisualSvg(data.starType, size - 2)
                : renderPlanetVisualSvg(data, size - 2);
            return `<div style="width:${size}px; height:${size}px; flex-shrink:0; border:1px solid var(--ed-border); background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center;">${inner}</div>`;
        }
        const inner = renderSystemVisualSvg(data?.starClass || '', data?.bodyCount || data?.bodies?.length || 6, size - 2);
        return `<div style="width:${size}px; height:${size}px; flex-shrink:0; border:1px solid var(--ed-border); background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center;">${inner}</div>`;
    }

    window.EDCodexLore = {
        ED_YEAR_OFFSET,
        formatInGameDateShort,
        formatInGameDateLong,
        formatRelativeTime,
        buildRelativeDatePhrase,
        getBodyAllNotables,
        collectSystemNotables,
        getExobioLore,
        getStarLore,
        getPlanetLore,
        getBodyLore,
        renderStarVisualSvg,
        renderPlanetVisualSvg,
        renderSystemVisualSvg,
        renderExobioVisualHtml,
        renderHoloVisualFrame
    };
})();
