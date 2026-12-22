// backend/records_engine.js
// Full-Career Exploration & Exobiology Records Calculator + Extended Codex Extremes (TODO-023)
// Ronde B: Expanded Career Top Rankings to Top 25 (with bodyId & bodyName metadata for named-body formatting) + 3D Keplerian Engine
// Ronde 1 Audit: Fixed AxialTilt rad->deg conversion (BUG-024), exact rotationPeriodSec for fastestRotation (BUG-027) & 3D inclined-orbit collision detection (BUG-030)

const {
    getExplorerCache,
    getLedgerSummary,
    getLedgerVersion
} = require('./explorer_engine');

let cachedRecords = null;
let cachedRecordsVersion = -1;
let cachedRecordsComputedAt = 0;

const RECORDS_MAX_AGE_MS = 5 * 60 * 1000; // Refresh Kepler predictions every 5 min even if ledgerVersion is unchanged
const LEADERBOARD_LIMIT = 25;
const DEG2RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

function calcDistFromSol(starPos) {
    if (!Array.isArray(starPos) || starPos.length !== 3) return null;
    const x = Number(starPos[0]);
    const y = Number(starPos[1]);
    const z = Number(starPos[2]);
    if (Number.isNaN(x) || Number.isNaN(y) || Number.isNaN(z)) return null;
    return Number(Math.sqrt(x * x + y * y + z * z).toFixed(2));
}

// Strictly distinguishes real planets/moons from DSS-scanned Rings, Belt Clusters & Barycenters
function isRealPlanetaryBody(b) {
    if (!b) return false;
    const bt = String(b.bodyType || '').toLowerCase();
    if (bt === 'star' || bt === 'ring' || bt === 'belt' || bt === 'barycentre' || bt === 'barycenter' || bt === 'null') {
        return false;
    }
    const name = String(b.name || '');
    const shortName = String(b.shortName || '');
    if (/\b(ring|belt|cluster)\b/i.test(name) || /\b(ring|belt|cluster)\b/i.test(shortName)) {
        return false;
    }
    const pc = String(b.planetClass || '').trim();
    if (!pc || /^(unknown|none|ring|belt|planetary ring)$/i.test(pc)) {
        return false;
    }
    if (Number(b.radiusKm || 0) <= 0) {
        return false;
    }
    return true;
}

function makeBodyRecord(sysName, b, value, unit, extra = '') {
    return {
        systemName: sysName,
        bodyId: b.bodyId !== undefined && b.bodyId !== null ? b.bodyId : null,
        bodyName: b.name || '',
        shortName: b.shortName || b.name || '',
        bodyType: b.bodyType || 'Planet',
        subType: b.bodyType === 'Star' ? `Class ${b.starType || '?'} Star` : (b.planetClass || 'Planet'),
        value,
        unit,
        extra
    };
}

function makeTacticalBodyMeta(b) {
    if (!b) return null;
    return {
        bodyId: b.bodyId,
        name: b.name || '',
        shortName: b.shortName || b.name || '',
        landable: !!b.landable,
        gravityG: Number(b.gravityG || 0),
        tempK: Number(b.tempK || 0),
        radiusKm: Number(b.radiusKm || 0),
        atmosphere: b.atmosphere || 'None',
        planetClass: b.planetClass || 'Planet',
        tidalLock: !!b.tidalLock
    };
}

// =========================================================================
// STRICT 3D KEPLERIAN ORBITAL PROPAGATOR & COSMIC EVENTS ENGINE
// =========================================================================
function hasKeplerElements(b) {
    if (!b) return false;
    const period = getBodyPeriodSec(b);
    return (
        Number(b.semiMajorAxisM || 0) > 0 &&
        period > 60 &&
        b.eccentricity !== null && b.eccentricity !== undefined &&
        b.meanAnomalyDeg !== null && b.meanAnomalyDeg !== undefined &&
        Number(b.scanTimestampMs || 0) > 0
    );
}

function getBodyPeriodSec(b) {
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
    for (let k = 0; k < 8; k++) {
        const f = E - e * Math.sin(E) - m;
        const fp = 1 - e * Math.cos(E);
        if (Math.abs(fp) < 1e-11) break;
        const dE = f / fp;
        E -= dE;
        if (Math.abs(dE) < 1e-10) break;
    }
    return E;
}

function buildKeplerState(b) {
    const a = Number(b.semiMajorAxisM || 0);
    const e = Math.max(0, Math.min(0.99, Number(b.eccentricity || 0)));
    const T = getBodyPeriodSec(b);
    const inc = Number(b.orbitalInclination || 0) * DEG2RAD;
    const omega = Number(b.periapsisDeg || 0) * DEG2RAD;
    const Omega = Number(b.ascendingNodeDeg || 0) * DEG2RAD;
    const M0 = Number(b.meanAnomalyDeg || 0) * DEG2RAD;
    const t0Sec = Number(b.scanTimestampMs || 0) / 1000;

    const cO = Math.cos(Omega), sO = Math.sin(Omega);
    const co = Math.cos(omega), so = Math.sin(omega);
    const ci = Math.cos(inc), si = Math.sin(inc);

    return {
        a,
        e,
        sqrtOneMinusE2: Math.sqrt(Math.max(0, 1 - e * e)),
        T,
        n: TWO_PI / T,
        M0,
        t0Sec,
        inc,
        omega,
        Px: cO * co - sO * so * ci,
        Py: sO * co + cO * so * ci,
        Pz: so * si,
        Qx: -cO * so - sO * co * ci,
        Qy: -sO * so + cO * co * ci,
        Qz: co * si
    };
}

function keplerPosAtSec(ks, tSec) {
    const M = ks.M0 + ks.n * (tSec - ks.t0Sec);
    const E = solveEccentricAnomaly(M, ks.e);
    const cosE = Math.cos(E);
    const sinE = Math.sin(E);
    const xp = ks.a * (cosE - ks.e);
    const yp = ks.a * ks.sqrtOneMinusE2 * sinE;
    return [
        ks.Px * xp + ks.Qx * yp,
        ks.Py * xp + ks.Qy * yp,
        ks.Pz * xp + ks.Qz * yp
    ];
}

function dist3D(p1, p2) {
    const dx = p1[0] - p2[0];
    const dy = p1[1] - p2[1];
    const dz = p1[2] - p2[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Quadrant-safe conversion: True Anomaly (nu) -> Mean Anomaly (M) in [0, 2*PI)
function trueToMeanAnomaly(nu, e) {
    const sinE = Math.sqrt(Math.max(0, 1 - e * e)) * Math.sin(nu);
    const cosE = e + Math.cos(nu);
    let E = Math.atan2(sinE, cosE);
    if (E < 0) E += TWO_PI;
    let M = (E - e * Math.sin(E)) % TWO_PI;
    if (M < 0) M += TWO_PI;
    return M;
}

// Returns upcoming event timestamps (in sec) for a given Mean Anomaly target,
// preserving an active event if its peak occurred within [nowSec - eventWindowSec, nowSec]
function getUpcomingTimesForMeanAnomaly(ks, targetM, nowSec, eventWindowSec, count = 3) {
    const refSec = nowSec - Math.max(0, eventWindowSec);
    let curM = (ks.M0 + ks.n * (refSec - ks.t0Sec)) % TWO_PI;
    if (curM < 0) curM += TWO_PI;
    let tgt = targetM % TWO_PI;
    if (tgt < 0) tgt += TWO_PI;
    let deltaM = tgt - curM;
    if (deltaM <= 1e-6) deltaM += TWO_PI;

    const firstSec = refSec + (deltaM / ks.n);
    const out = [];
    for (let k = 0; k < count; k++) {
        out.push(firstSec + k * ks.T);
    }
    return out;
}

function estimateMeanOrbitalSpeedKmS(aMeters, periodSec) {
    if (!aMeters || !periodSec || periodSec <= 0) return null;
    const speedMS = (TWO_PI * aMeters) / periodSec;
    return Number((speedMS / 1000).toFixed(2));
}

function calcArrivalMarginSec(cycleSec, defaultMarginSec = 1200) {
    if (!cycleSec || cycleSec <= 0) return defaultMarginSec;
    return Math.max(300, Math.min(defaultMarginSec, Math.floor(cycleSec * 0.25)));
}

// Golden-section search to refine exact timestamp of closest approach in [tLow, tHigh]
function refineClosestPair(ksA, ksB, tLow, tHigh) {
    const gr = (Math.sqrt(5) - 1) / 2;
    let a = tLow;
    let b = tHigh;
    let c = b - gr * (b - a);
    let d = a + gr * (b - a);
    let fc = dist3D(keplerPosAtSec(ksA, c), keplerPosAtSec(ksB, c));
    let fd = dist3D(keplerPosAtSec(ksA, d), keplerPosAtSec(ksB, d));

    for (let iter = 0; iter < 24; iter++) {
        if (fc < fd) {
            b = d;
            d = c;
            fd = fc;
            c = b - gr * (b - a);
            fc = dist3D(keplerPosAtSec(ksA, c), keplerPosAtSec(ksB, c));
        } else {
            a = c;
            c = d;
            fc = fd;
            d = a + gr * (b - a);
            fd = dist3D(keplerPosAtSec(ksA, d), keplerPosAtSec(ksB, d));
        }
        if ((b - a) < 3) break;
    }
    const tBest = (a + b) / 2;
    const dBest = dist3D(keplerPosAtSec(ksA, tBest), keplerPosAtSec(ksB, tBest));
    return { tSec: tBest, distM: dBest };
}

function estimatePairRelativeSpeedMS(ksA, ksB, tSec) {
    const pA1 = keplerPosAtSec(ksA, tSec - 5);
    const pA2 = keplerPosAtSec(ksA, tSec + 5);
    const pB1 = keplerPosAtSec(ksB, tSec - 5);
    const pB2 = keplerPosAtSec(ksB, tSec + 5);
    const vRelX = ((pA2[0] - pA1[0]) - (pB2[0] - pB1[0])) / 10;
    const vRelY = ((pA2[1] - pA1[1]) - (pB2[1] - pB1[1])) / 10;
    const vRelZ = ((pA2[2] - pA1[2]) - (pB2[2] - pB1[2])) / 10;
    return Math.sqrt(vRelX * vRelX + vRelY * vRelY + vRelZ * vRelZ);
}

function findNextPairEncounter(a, b, isNullBarycenter, nowSec) {
    if (!isRealPlanetaryBody(a) || !isRealPlanetaryBody(b)) return null;
    const sumRadiiM = ((a.radiusKm || 0) + (b.radiusKm || 0)) * 1000;
    if (sumRadiiM <= 0) return null;

    const pA = getBodyPeriodSec(a);
    const pB = getBodyPeriodSec(b);
    if (pA <= 60 || pB <= 60) return null;

    const periA = a.semiMajorAxisM * (1 - (a.eccentricity || 0));
    const apoA = a.semiMajorAxisM * (1 + (a.eccentricity || 0));
    const periB = b.semiMajorAxisM * (1 - (b.eccentricity || 0));
    const apoB = b.semiMajorAxisM * (1 + (b.eccentricity || 0));
    const samePeriod = (Math.abs(pA - pB) / Math.max(pA, pB)) < 0.025;

    let cycleSec = 0;
    let horizonSec = 0;
    let possibleCollision = false;

    const canPropagate = hasKeplerElements(a) && hasKeplerElements(b);

    if (isNullBarycenter && samePeriod) {
        const minCenterEst = periA + periB;
        if (minCenterEst > sumRadiiM * 2.5) return null;
        possibleCollision = minCenterEst <= sumRadiiM * 1.05;
        cycleSec = (pA + pB) / 2;
        horizonSec = Math.min(cycleSec * 2.2, 60 * 86400);
    } else {
        if (isNullBarycenter) return null;
        const radialGapM = Math.max(periB - apoA, periA - apoB);
        const incDiff = Math.abs((a.orbitalInclination || 0) - (b.orbitalInclination || 0));
        // BUG-030: With full 3D Kepler elements, allow inclined intersecting orbits (nodes can collide at any inclination!)
        if (radialGapM > sumRadiiM * 2.5 || (!canPropagate && incDiff > 5.0)) return null;
        possibleCollision = radialGapM <= sumRadiiM * 1.05 && incDiff < 2.0;
        const invDiff = Math.abs((1 / pA) - (1 / pB));
        cycleSec = invDiff > 1e-11 ? (1 / invDiff) : Math.max(pA, pB);
        horizonSec = Math.min(Math.max(cycleSec * 1.5, Math.min(pA, pB) * 3), 90 * 86400);
    }
    if (!canPropagate) {
        // Never emit a legacy collision false positive for 1:1 co-orbital / Trojan pairs lacking MeanAnomaly
        const periodDiffRatio = Math.abs(pA - pB) / Math.max(pA, pB);
        const smaDiffRatio = Math.abs(a.semiMajorAxisM - b.semiMajorAxisM) / Math.max(a.semiMajorAxisM, b.semiMajorAxisM);
        if (!isNullBarycenter && periodDiffRatio < 0.005 && smaDiffRatio < 0.015) return null;
        return {
            eventType: possibleCollision ? 'COLLISION' : 'CLOSE_PASS',
            exact: false,
            nextEventMs: null,
            upcomingEventMs: [],
            cycleSec: Math.round(cycleSec),
            arrivalMarginSec: calcArrivalMarginSec(cycleSec, 1200),
            eventWindowSec: 1200,
            minSurfaceGapKm: Math.round(((isNullBarycenter ? (periA + periB) : Math.max(periB - apoA, periA - apoB)) - sumRadiiM) / 1000),
            relSpeedKmS: null
        };
    }

    const ksA = buildKeplerState(a);
    const ksB = buildKeplerState(b);

    // Look back 45 minutes so an ongoing encounter stays in CURRENT EVENT across refreshes
    const lookbackSec = Math.min(2700, Math.floor(Math.min(pA, pB) * 0.25));
    const tStart = nowSec - lookbackSec;
    const totalSpan = lookbackSec + horizonSec;

    // Adaptive step size: never miss a fast close-pass, capped at 1400 steps for fast response
    const minPeriod = Math.min(pA, pB);
    const idealDt = Math.max(20, Math.min(minPeriod / 28, totalSpan / 520));
    const steps = Math.min(1400, Math.max(360, Math.ceil(totalSpan / idealDt)));
    const dt = totalSpan / steps;

    const dists = new Float64Array(steps + 1);
    for (let s = 0; s <= steps; s++) {
        const t = tStart + s * dt;
        dists[s] = dist3D(keplerPosAtSec(ksA, t), keplerPosAtSec(ksB, t));
    }

    // Collect ONLY genuine interior local minima (eliminates bestIdx === 0 reset bug)
    const maxAcceptDistM = sumRadiiM * 2.6;
    const validEncounters = [];

    for (let s = 1; s < steps; s++) {
        if (dists[s] <= dists[s - 1] && dists[s] < dists[s + 1] && dists[s] <= maxAcceptDistM * 1.35) {
            const refined = refineClosestPair(ksA, ksB, tStart + (s - 1) * dt, tStart + (s + 1) * dt);
            if (refined.distM <= maxAcceptDistM) {
                const vRelMS = estimatePairRelativeSpeedMS(ksA, ksB, refined.tSec);
                const estWindowSec = vRelMS > 10
                    ? Math.max(600, Math.min(3600, Math.round((sumRadiiM * 2.8) / vRelMS)))
                    : 1500;

                if (refined.tSec + estWindowSec > nowSec) {
                    validEncounters.push({
                        tSec: refined.tSec,
                        distM: refined.distM,
                        vRelMS,
                        eventWindowSec: estWindowSec
                    });
                    if (validEncounters.length >= 3) break;
                }
            }
        }
    }

    if (validEncounters.length === 0) return null;

    const first = validEncounters[0];
    const isCollision = first.distM <= sumRadiiM * 1.02;
    const surfaceGapKm = Math.round((first.distM - sumRadiiM) / 1000);

    const measuredCycle = validEncounters.length >= 2
        ? Math.round(validEncounters[1].tSec - validEncounters[0].tSec)
        : Math.round(cycleSec);

    return {
        eventType: isCollision ? 'COLLISION' : 'CLOSE_PASS',
        exact: true,
        nextEventMs: Math.round(first.tSec * 1000),
        upcomingEventMs: validEncounters.map(e => Math.round(e.tSec * 1000)),
        cycleSec: measuredCycle,
        arrivalMarginSec: calcArrivalMarginSec(measuredCycle, 1200),
        eventWindowSec: first.eventWindowSec,
        minSurfaceGapKm: surfaceGapKm,
        centerDistKm: Math.round(first.distM / 1000),
        relSpeedKmS: first.vRelMS > 0 ? Number((first.vRelMS / 1000).toFixed(2)) : null
    };
}

// Strict 3D Ring-Grazer / Shepherd Moon / Ring-Piercer detector (REAL MOONS ONLY — NEVER RINGS)
function evaluateRingGrazer(b, parent, nowSec) {
    if (!isRealPlanetaryBody(b)) return null;
    if (!parent || !Array.isArray(parent.rings) || parent.rings.length === 0) return null;
    const a = Number(b.semiMajorAxisM || 0);
    const pSec = getBodyPeriodSec(b);
    const moonRadKm = Number(b.radiusKm || 0);
    if (a <= 0 || pSec <= 60 || moonRadKm <= 0) return null;

    const ecc = Math.max(0, Math.min(0.99, Number(b.eccentricity || 0)));
    const incDeg = Math.abs(Number(b.orbitalInclination || 0));
    const moonRadM = moonRadKm * 1000;
    const p = a * (1 - ecc * ecc); // semi-latus rectum

    // Tight physical margin (2.5x moon radius, clamped 1,500 km .. 5,000 km)
    const edgeMarginM = Math.min(Math.max(moonRadM * 2.5, 1500000), 5000000);
    const orbSpeedKmS = estimateMeanOrbitalSpeedKmS(a, pSec);

    for (const r of parent.rings) {
        const innerR = Number(r.innerRad || 0);
        const outerR = Number(r.outerRad || 0);
        if (innerR <= 0 || outerR <= innerR) continue;

        const ringName = (r.name || 'Ring').replace(parent.name || '', '').trim() || 'Ring';
        const ringMeta = {
            parentName: parent.shortName || parent.name || 'Parent',
            ringName,
            ringClass: r.ringClass || 'Ring',
            innerRadKm: Math.round(innerR / 1000),
            outerRadKm: Math.round(outerR / 1000)
        };

        // CASE A: In-plane Shepherd Moon or Edge Skimmer (|inclination| < 1.5 deg)
        if (incDeg < 1.5) {
            const peri = a * (1 - ecc);
            const apo = a * (1 + ecc);
            if (peri > outerR + edgeMarginM || apo < innerR - edgeMarginM) continue;

            const insideBand = (peri >= innerR - moonRadM && apo <= outerR + moonRadM);
            let gapKm = 0;
            if (peri > outerR) gapKm = Math.max(0, Math.round((peri - outerR - moonRadM) / 1000));
            else if (apo < innerR) gapKm = Math.max(0, Math.round((innerR - apo - moonRadM) / 1000));

            const subType = insideBand ? 'INSIDE_RING' : 'RING_SKIMMER';
            const subMode = insideBand
                ? 'Inside Ring Band (Shepherd)'
                : (gapKm <= 0 ? 'Cuts Ring Edge (In-Plane)' : `Edge Skim (${gapKm.toLocaleString()} km gap)`);

            const eventWindowSec = Math.max(600, Math.min(1800, Math.round(pSec * 0.08)));
            let upcomingEventMs = [];
            let exact = false;

            if (hasKeplerElements(b)) {
                const ks = buildKeplerState(b);
                exact = true;
                const targetM = (apo < innerR + edgeMarginM && peri < innerR) ? Math.PI : 0;
                const timesSec = getUpcomingTimesForMeanAnomaly(ks, targetM, nowSec, eventWindowSec, 3);
                upcomingEventMs = timesSec.map(t => Math.round(t * 1000));
            }

            return {
                subType,
                title: insideBand ? 'SHEPHERD MOON (IN-RING)' : 'RING-SKIMMING MOON',
                ringMeta: { ...ringMeta, gapKm },
                detail: `${subMode} · Incl ${incDeg.toFixed(1)}° · Orbit ${(pSec / 3600).toFixed(1)}h`,
                exact,
                nextEventMs: upcomingEventMs[0] || null,
                upcomingEventMs,
                cycleSec: Math.round(pSec),
                arrivalMarginSec: calcArrivalMarginSec(pSec, 1200),
                eventWindowSec,
                inclinationDeg: Number(incDeg.toFixed(2)),
                orbitalSpeedKmS: orbSpeedKmS
            };
        }

        // CASE B: Inclined Ring-Piercer (|inclination| >= 1.5 deg)
        if (b.periapsisDeg === null || b.periapsisDeg === undefined) continue;
        const omegaRad = Number(b.periapsisDeg) * DEG2RAD;
        const nuAsc = ((-omegaRad) % TWO_PI + TWO_PI) % TWO_PI;
        const nuDesc = ((Math.PI - omegaRad) % TWO_PI + TWO_PI) % TWO_PI;

        const rAsc = p / (1 + ecc * Math.cos(nuAsc));
        const rDesc = p / (1 + ecc * Math.cos(nuDesc));

        const pierceMarginM = Math.min(Math.max(moonRadM * 2.0, 1000000), 3500000);
        const ascHits = rAsc >= (innerR - pierceMarginM) && rAsc <= (outerR + pierceMarginM);
        const descHits = rDesc >= (innerR - pierceMarginM) && rDesc <= (outerR + pierceMarginM);

        if (!ascHits && !descHits) continue;

        const hitsBoth = ascHits && descHits;
        const bestR = ascHits ? rAsc : rDesc;
        let gapKm = 0;
        if (bestR > outerR) gapKm = Math.max(0, Math.round((bestR - outerR - moonRadM) / 1000));
        else if (bestR < innerR) gapKm = Math.max(0, Math.round((innerR - bestR - moonRadM) / 1000));

        const vVertMS = orbSpeedKmS ? (orbSpeedKmS * 1000 * Math.sin(incDeg * DEG2RAD)) : 1000;
        const eventWindowSec = vVertMS > 20
            ? Math.max(600, Math.min(1800, Math.round((moonRadM * 4) / vVertMS)))
            : 900;

        let upcomingEventMs = [];
        let exact = false;
        let cycleSec = hitsBoth ? Math.round(pSec / 2) : Math.round(pSec);

        if (hasKeplerElements(b)) {
            const ks = buildKeplerState(b);
            exact = true;
            const nodeTimes = [];
            if (ascHits) {
                const mAsc = trueToMeanAnomaly(nuAsc, ks.e);
                nodeTimes.push(...getUpcomingTimesForMeanAnomaly(ks, mAsc, nowSec, eventWindowSec, 2));
            }
            if (descHits) {
                const mDesc = trueToMeanAnomaly(nuDesc, ks.e);
                nodeTimes.push(...getUpcomingTimesForMeanAnomaly(ks, mDesc, nowSec, eventWindowSec, 2));
            }
            nodeTimes.sort((t1, t2) => t1 - t2);
            const validTimes = nodeTimes.filter(t => t + eventWindowSec > nowSec).slice(0, 4);
            upcomingEventMs = validTimes.map(t => Math.round(t * 1000));
            if (validTimes.length >= 2) {
                cycleSec = Math.round(validTimes[1] - validTimes[0]);
            }
        }

        const piercingDesc = gapKm <= 0
            ? `Pierces ${ringName} at ${incDeg.toFixed(1)}°`
            : `Skims ${ringName} Plane (${gapKm.toLocaleString()} km gap · ${incDeg.toFixed(1)}°)`;

        return {
            subType: 'RING_PIERCER',
            title: 'RING-PIERCING MOON',
            ringMeta: { ...ringMeta, gapKm },
            detail: `${piercingDesc} · ${hitsBoth ? '2×/orbit' : '1×/orbit'} · Orbit ${(pSec / 3600).toFixed(1)}h`,
            exact,
            nextEventMs: upcomingEventMs[0] || null,
            upcomingEventMs,
            cycleSec,
            arrivalMarginSec: calcArrivalMarginSec(cycleSec, 1200),
            eventWindowSec,
            inclinationDeg: Number(incDeg.toFixed(2)),
            orbitalSpeedKmS: orbSpeedKmS
        };
    }

    return null;
}

function collectSystemCosmicEvents(sys, bodies, nowSec, outEvents) {
    if (!sys || !Array.isArray(bodies) || bodies.length === 0) return;

    const sysName = sys.systemName;
    const distSol = calcDistFromSol(sys.starPos);
    const byId = new Map();
    const byParent = new Map();

    bodies.forEach(b => {
        if (!b) return;
        byId.set(b.bodyId, b);
        const pKey = b.parentKey || 'root';
        if (pKey !== 'root' && b.parentId !== null && b.parentId !== undefined) {
            if (!byParent.has(pKey)) byParent.set(pKey, []);
            byParent.get(pKey).push(b);
        }
    });

    // 1. Planetary Collisions & Close-Pass Pairs (strictly real planetary bodies)
    for (const [parentKey, siblings] of byParent.entries()) {
        if (siblings.length < 2) continue;
        const planets = siblings.filter(x => isRealPlanetaryBody(x) && Number(x.semiMajorAxisM || 0) > 0);
        const isNull = String(parentKey).startsWith('Null_');

        for (let i = 0; i < planets.length; i++) {
            for (let j = i + 1; j < planets.length; j++) {
                const a = planets[i];
                const b = planets[j];
                const enc = findNextPairEncounter(a, b, isNull, nowSec);
                if (!enc) continue;

                const pairLabel = `${a.shortName || a.name} & ${b.shortName || b.name}`;
                const gapTxt = enc.minSurfaceGapKm <= 0
                    ? `SURFACE INTERSECTION (${Math.abs(enc.minSurfaceGapKm).toLocaleString()} km overlap)`
                    : `Min surface gap: ${enc.minSurfaceGapKm.toLocaleString()} km`;

                const subType = enc.eventType === 'COLLISION'
                    ? (isNull ? 'BINARY_COLLISION' : 'ORBITAL_COLLISION')
                    : (isNull ? 'BINARY_CLOSE_PASS' : 'ORBITAL_CLOSE_PASS');

                outEvents.push({
                    id: `pair|${sysName}|${a.bodyId}|${b.bodyId}`,
                    category: enc.eventType, // 'COLLISION' | 'CLOSE_PASS'
                    subType,
                    priority: enc.eventType === 'COLLISION' ? 1 : 2,
                    severity: enc.eventType === 'COLLISION' ? 'danger' : 'warn',
                    title: enc.eventType === 'COLLISION'
                        ? (isNull ? 'BINARY PLANETARY COLLISION' : 'ORBITAL COLLISION')
                        : (isNull ? 'BINARY CLOSE-PASS' : 'PLANETARY CLOSE-PASS'),
                    systemName: sysName,
                    starClass: sys.starClass || '',
                    distSol,
                    bodyName: a.name || '',
                    shortName: a.shortName || a.name || '',
                    pairLabel,
                    detail: gapTxt,
                    minSurfaceGapKm: enc.minSurfaceGapKm,
                    relSpeedKmS: enc.relSpeedKmS,
                    exact: enc.exact,
                    nextEventMs: enc.nextEventMs,
                    upcomingEventMs: enc.upcomingEventMs,
                    cycleSec: enc.cycleSec,
                    arrivalMarginSec: enc.arrivalMarginSec,
                    eventWindowSec: enc.eventWindowSec,
                    landable: !!(a.landable || b.landable),
                    bodies: [makeTacticalBodyMeta(a), makeTacticalBodyMeta(b)]
                });
            }
        }
    }

    // 2. Strict 3D Shepherd Moons / Ring-Piercers & Ultra-Fast Orbits (strictly real planetary bodies)
    bodies.forEach(b => {
        if (!isRealPlanetaryBody(b)) return;
        const pSec = getBodyPeriodSec(b);

        if (b.parentId !== null && b.parentId !== undefined && Number(b.semiMajorAxisM || 0) > 0) {
            const parent = byId.get(b.parentId);
            const rg = evaluateRingGrazer(b, parent, nowSec);
            if (rg) {
                outEvents.push({
                    id: `shep|${sysName}|${b.bodyId}`,
                    category: 'RING_GRAZER',
                    subType: rg.subType,
                    priority: 3,
                    severity: 'warn',
                    title: rg.title,
                    systemName: sysName,
                    starClass: sys.starClass || '',
                    distSol,
                    bodyName: b.name || '',
                    shortName: b.shortName || b.name || '',
                    pairLabel: `${b.shortName || b.name} ↔ ${rg.ringMeta.parentName} ${rg.ringMeta.ringName}`,
                    detail: rg.detail,
                    ringMeta: rg.ringMeta,
                    inclinationDeg: rg.inclinationDeg,
                    orbitalSpeedKmS: rg.orbitalSpeedKmS,
                    exact: rg.exact,
                    nextEventMs: rg.nextEventMs,
                    upcomingEventMs: rg.upcomingEventMs,
                    cycleSec: rg.cycleSec,
                    arrivalMarginSec: rg.arrivalMarginSec,
                    eventWindowSec: rg.eventWindowSec,
                    landable: !!b.landable,
                    bodies: [makeTacticalBodyMeta(b)]
                });
            }
        }

        // Ultra-Fast Orbit Periapsis (< 6 hours, landable or high-eccentricity worlds)
        if (pSec > 60 && pSec < 6 * 3600 && (b.landable || Number(b.eccentricity || 0) >= 0.05)) {
            const eventWindowSec = Math.max(360, Math.min(900, Math.round(pSec * 0.12)));
            let upcomingEventMs = [];
            let exact = false;
            if (hasKeplerElements(b)) {
                const ks = buildKeplerState(b);
                exact = true;
                upcomingEventMs = getUpcomingTimesForMeanAnomaly(ks, 0, nowSec, eventWindowSec, 3)
                    .map(t => Math.round(t * 1000));
            }
            const orbSpeedKmS = estimateMeanOrbitalSpeedKmS(Number(b.semiMajorAxisM || 0), pSec);
            const parent = b.parentId !== null && b.parentId !== undefined ? byId.get(b.parentId) : null;

            outEvents.push({
                id: `fast|${sysName}|${b.bodyId}`,
                category: 'FAST_ORBIT',
                subType: 'FAST_ORBIT',
                priority: 4,
                severity: 'info',
                title: 'ULTRA-FAST ORBIT CYCLE',
                systemName: sysName,
                starClass: sys.starClass || '',
                distSol,
                bodyName: b.name || '',
                shortName: b.shortName || b.name || '',
                pairLabel: parent ? `${b.shortName || b.name} around ${parent.shortName || parent.name}` : `${b.shortName || b.name}`,
                detail: `Full orbit every ${(pSec / 3600).toFixed(2)}h${orbSpeedKmS ? ` · ${orbSpeedKmS} km/s` : ''}${b.landable ? ' · Landable' : ''}`,
                orbitalSpeedKmS: orbSpeedKmS,
                exact,
                nextEventMs: upcomingEventMs[0] || null,
                upcomingEventMs,
                cycleSec: Math.round(pSec),
                arrivalMarginSec: calcArrivalMarginSec(pSec, 600),
                eventWindowSec,
                landable: !!b.landable,
                bodies: [makeTacticalBodyMeta(b)]
            });
        }
    });
}

// =========================================================================
// MAIN CAREER RECORDS + EXTENDED CODEX EXTREMES + COSMIC EVENTS
// =========================================================================
function computeCareerRecords() {
    const ver = getLedgerVersion();
    const nowMs = Date.now();
    if (cachedRecords && cachedRecordsVersion === ver && (nowMs - cachedRecordsComputedAt) < RECORDS_MAX_AGE_MS) {
        return cachedRecords;
    }

    const ec = getExplorerCache();
    const summary = getLedgerSummary();
    const systems = Object.values(ec.systems || {});
    const completedOrganics = Array.isArray(summary.completedOrganics) ? summary.completedOrganics : [];
    const nowSec = nowMs / 1000;

    const counts = {
        systemsVisited: systems.length,
        bodiesScanned: 0,
        starsScanned: 0,
        planetsScanned: 0,
        landableBodies: 0,
        mappedBodies: 0,
        earthLikes: 0,
        waterWorlds: 0,
        ammoniaWorlds: 0,
        terraformables: 0,
        neutronStars: 0,
        blackHoles: 0,
        firstDiscoveryBodies: 0,
        exobioLoggedCount: completedOrganics.length,
        exobioUniqueSpecies: 0,
        exobioUniqueGenuses: 0
    };

    // System milestones
    let furthestFromSol = null;
    let largestSystem = null;
    let mostVisitedSystem = null;
    let mostValuableSystem = null;
    let highestCartoSystem = null;
    let highestExobioSystem = null;

    // Planetary, Stellar & System extremes (34 records — TODO-023)
    const extremes = {
        highestGravityLandable: null,
        lowestGravityLandable: null,
        highestGravityAny: null,
        highestValueBody: null,
        mostBioSignalsBody: null,
        hottestPlanet: null,
        coldestPlanet: null,
        hottestLandable: null,
        coldestLandable: null,
        highestPressure: null,
        lowestPressure: null,
        largestPlanet: null,
        smallestPlanet: null,
        mostMassivePlanet: null,
        fastestOrbit: null,
        fastestRotation: null,
        slowestRotation: null,
        mostEccentricOrbit: null,
        highestAxialTilt: null,
        furthestBodyLS: null,
        closestBodyLS: null,
        largestRingSystem: null,
        mostRingsBody: null,

        largestStar: null,
        smallestStar: null,
        hottestStar: null,
        coldestStar: null,
        mostMassiveStar: null,
        oldestStar: null,
        youngestStar: null,

        mostElwSystem: null,
        mostWwSystem: null,
        mostBioSystem: null,
        mostLandablesSystem: null
    };

    const highGLandables = [];
    const topValueBodies = [];
    const cosmicEvents = [];

    const exoBySystem = summary.exoBySystem || {};

    systems.forEach(sys => {
        if (!sys || !sys.systemName) return;
        const sysName = sys.systemName;
        const bodies = Object.values(sys.bodies || {});
        const distSol = calcDistFromSol(sys.starPos);
        const visits = Number(sys.visitCount || (sys.lastVisited ? 1 : 0));
        const bodyCount = Math.max(Number(sys.bodyCount || 0), bodies.length);
        const cartoVal = bodies.reduce((acc, b) => acc + Number(b.estValue || 0), 0);
        const exoVal = Number((exoBySystem[sysName] && exoBySystem[sysName].effective) || 0);
        const totalVal = cartoVal + exoVal;

        if (distSol !== null && (!furthestFromSol || distSol > furthestFromSol.value)) {
            furthestFromSol = { systemName: sysName, value: distSol, unit: 'LY', extra: sys.starClass ? `Class ${sys.starClass}` : '' };
        }
        if (bodyCount > 0 && (!largestSystem || bodyCount > largestSystem.value)) {
            largestSystem = { systemName: sysName, value: bodyCount, unit: 'bodies', extra: `${bodies.length} scanned` };
        }
        if (visits > 0 && (!mostVisitedSystem || visits > mostVisitedSystem.value)) {
            mostVisitedSystem = { systemName: sysName, value: visits, unit: 'visits', extra: sys.systemAllegiance && sys.systemAllegiance !== '---' ? sys.systemAllegiance : '' };
        }
        if (totalVal > 0 && (!mostValuableSystem || totalVal > mostValuableSystem.value)) {
            mostValuableSystem = { systemName: sysName, value: totalVal, unit: 'CR', extra: 'Carto + Exobio' };
        }
        if (cartoVal > 0 && (!highestCartoSystem || cartoVal > highestCartoSystem.value)) {
            highestCartoSystem = { systemName: sysName, value: cartoVal, unit: 'CR', extra: `${bodies.length} bodies` };
        }
        if (exoVal > 0 && (!highestExobioSystem || exoVal > highestExobioSystem.value)) {
            highestExobioSystem = { systemName: sysName, value: exoVal, unit: 'CR', extra: `${(exoBySystem[sysName] && exoBySystem[sysName].count) || 0} samples` };
        }

        let sysElw = 0;
        let sysWw = 0;
        let sysBioTotal = 0;
        let sysLandables = 0;

        bodies.forEach(b => {
            if (!b) return;
            const isStar = b.bodyType === 'Star';
            const isPlanet = !isStar && isRealPlanetaryBody(b);
            if (!isStar && !isPlanet) return; // Skip scanned rings / belt clusters

            counts.bodiesScanned++;
            if (b.mappedByCmdr) counts.mappedBodies++;
            if (b.wasDiscovered === false) counts.firstDiscoveryBodies++;

            const distLS = Number(b.distanceLS || 0);
            if (distLS > 0 && (!extremes.furthestBodyLS || distLS > extremes.furthestBodyLS.value)) {
                extremes.furthestBodyLS = makeBodyRecord(sysName, b, distLS, 'ls');
            }

            if (Array.isArray(b.rings) && b.rings.length > 0) {
                const ringCnt = b.rings.length;
                if (!extremes.mostRingsBody || ringCnt > extremes.mostRingsBody.value) {
                    extremes.mostRingsBody = makeBodyRecord(sysName, b, ringCnt, 'rings', b.rings.map(r => r.ringClass).filter(Boolean).slice(0, 2).join(' / '));
                }
                b.rings.forEach(r => {
                    const outerKm = Math.round(Number(r.outerRad || 0) / 1000);
                    if (outerKm > 0 && (!extremes.largestRingSystem || outerKm > extremes.largestRingSystem.value)) {
                        extremes.largestRingSystem = makeBodyRecord(sysName, b, outerKm, 'km', r.ringClass || 'Ring');
                    }
                });
            }

            const estVal = Number(b.estValue || 0);
            if (estVal > 0) {
                if (!extremes.highestValueBody || estVal > extremes.highestValueBody.value) {
                    extremes.highestValueBody = makeBodyRecord(sysName, b, estVal, 'CR', b.mappedByCmdr ? 'DSS Mapped' : 'FSS');
                }
                if (estVal >= 500000) {
                    topValueBodies.push({
                        systemName: sysName,
                        bodyId: b.bodyId !== undefined && b.bodyId !== null ? b.bodyId : null,
                        bodyName: b.name || '',
                        shortName: b.shortName || b.name || '',
                        bodyType: b.bodyType || 'Planet',
                        subType: isStar ? `Class ${b.starType || '?'} Star` : (b.planetClass || 'Planet'),
                        value: estVal,
                        mapped: !!b.mappedByCmdr
                    });
                }
            }

            if (isStar) {
                counts.starsScanned++;
                const st = String(b.starType || '').toUpperCase();
                if (st === 'N') counts.neutronStars++;
                if (st === 'H' || st === 'SUPERMASSIVEBLACKHOLE') counts.blackHoles++;

                const rad = Number(b.radiusKm || 0);
                if (rad > 0) {
                    if (!extremes.largestStar || rad > extremes.largestStar.value) {
                        extremes.largestStar = makeBodyRecord(sysName, b, rad, 'km');
                    }
                    if (!extremes.smallestStar || rad < extremes.smallestStar.value) {
                        extremes.smallestStar = makeBodyRecord(sysName, b, rad, 'km');
                    }
                }
                const tmp = Number(b.tempK || 0);
                if (tmp > 0) {
                    if (!extremes.hottestStar || tmp > extremes.hottestStar.value) {
                        extremes.hottestStar = makeBodyRecord(sysName, b, tmp, 'K');
                    }
                    if (!extremes.coldestStar || tmp < extremes.coldestStar.value) {
                        extremes.coldestStar = makeBodyRecord(sysName, b, tmp, 'K');
                    }
                }
                const age = Number(b.ageMY || 0);
                if (age > 0) {
                    if (!extremes.oldestStar || age > extremes.oldestStar.value) {
                        extremes.oldestStar = makeBodyRecord(sysName, b, age, 'MY');
                    }
                    if (!extremes.youngestStar || age < extremes.youngestStar.value) {
                        extremes.youngestStar = makeBodyRecord(sysName, b, age, 'MY');
                    }
                }
                const sm = Number(b.stellarMass || 0);
                if (sm > 0 && (!extremes.mostMassiveStar || sm > extremes.mostMassiveStar.value)) {
                    extremes.mostMassiveStar = makeBodyRecord(sysName, b, Number(sm.toFixed(2)), 'SM');
                }
            } else {
                counts.planetsScanned++;
                const pc = String(b.planetClass || '').toLowerCase();
                if (pc.includes('earthlike')) { counts.earthLikes++; sysElw++; }
                else if (pc.includes('water world')) { counts.waterWorlds++; sysWw++; }
                else if (pc.includes('ammonia')) counts.ammoniaWorlds++;
                if (b.terraformState && b.terraformState !== '' && b.terraformState !== 'None') counts.terraformables++;

                if (distLS > 0 && (!extremes.closestBodyLS || distLS < extremes.closestBodyLS.value)) {
                    extremes.closestBodyLS = makeBodyRecord(sysName, b, distLS, 'ls');
                }

                const grav = Number(b.gravityG || 0);
                const tmp = Number(b.tempK || 0);
                if (b.landable) {
                    counts.landableBodies++;
                    sysLandables++;
                    if (grav > 0) {
                        if (!extremes.highestGravityLandable || grav > extremes.highestGravityLandable.value) {
                            extremes.highestGravityLandable = makeBodyRecord(sysName, b, grav, 'G');
                        }
                        if (!extremes.lowestGravityLandable || grav < extremes.lowestGravityLandable.value) {
                            extremes.lowestGravityLandable = makeBodyRecord(sysName, b, grav, 'G');
                        }
                        if (grav >= 1.5) {
                            highGLandables.push({
                                systemName: sysName,
                                bodyId: b.bodyId !== undefined && b.bodyId !== null ? b.bodyId : null,
                                bodyName: b.name || '',
                                shortName: b.shortName || b.name || '',
                                bodyType: b.bodyType || 'Planet',
                                subType: b.planetClass || 'Planet',
                                value: grav
                            });
                        }
                    }
                    if (tmp > 0) {
                        if (!extremes.hottestLandable || tmp > extremes.hottestLandable.value) {
                            extremes.hottestLandable = makeBodyRecord(sysName, b, tmp, 'K', 'Landable');
                        }
                        if (!extremes.coldestLandable || tmp < extremes.coldestLandable.value) {
                            extremes.coldestLandable = makeBodyRecord(sysName, b, tmp, 'K', 'Landable');
                        }
                    }
                }
                if (grav > 0 && (!extremes.highestGravityAny || grav > extremes.highestGravityAny.value)) {
                    extremes.highestGravityAny = makeBodyRecord(sysName, b, grav, 'G', b.landable ? 'Landable' : 'Non-Landable');
                }

                if (tmp > 0) {
                    if (!extremes.hottestPlanet || tmp > extremes.hottestPlanet.value) {
                        extremes.hottestPlanet = makeBodyRecord(sysName, b, tmp, 'K');
                    }
                    if (!extremes.coldestPlanet || tmp < extremes.coldestPlanet.value) {
                        extremes.coldestPlanet = makeBodyRecord(sysName, b, tmp, 'K');
                    }
                }

                const press = Number(b.pressureAtm || 0);
                if (press > 0) {
                    if (!extremes.highestPressure || press > extremes.highestPressure.value) {
                        extremes.highestPressure = makeBodyRecord(sysName, b, Number(press.toFixed(2)), 'atm', b.atmosphere || '');
                    }
                    if (!extremes.lowestPressure || press < extremes.lowestPressure.value) {
                        extremes.lowestPressure = makeBodyRecord(sysName, b, Number(press.toFixed(4)), 'atm', b.atmosphere || '');
                    }
                }

                const rad = Number(b.radiusKm || 0);
                if (rad > 0) {
                    if (!extremes.largestPlanet || rad > extremes.largestPlanet.value) {
                        extremes.largestPlanet = makeBodyRecord(sysName, b, rad, 'km');
                    }
                    if (!extremes.smallestPlanet || rad < extremes.smallestPlanet.value) {
                        extremes.smallestPlanet = makeBodyRecord(sysName, b, rad, 'km');
                    }
                }

                const mass = Number(b.massEM || 0);
                if (mass > 0 && (!extremes.mostMassivePlanet || mass > extremes.mostMassivePlanet.value)) {
                    extremes.mostMassivePlanet = makeBodyRecord(sysName, b, Number(mass.toFixed(2)), 'EM');
                }

                const orbSec = getBodyPeriodSec(b);
                if (orbSec > 0) {
                    const orbHours = Number((orbSec / 3600).toFixed(2));
                    if (!extremes.fastestOrbit || orbHours < extremes.fastestOrbit.value) {
                        extremes.fastestOrbit = makeBodyRecord(sysName, b, orbHours, 'h');
                    }
                }

                const rotSec = Math.abs(Number(b.rotationPeriodSec || 0)) || (Math.abs(Number(b.rotationPeriodDays || 0)) * 86400);
                if (rotSec > 0) {
                    const rotHrs = Number((rotSec / 3600).toFixed(2));
                    const rotDaysExact = rotSec / 86400;
                    if (!extremes.fastestRotation || rotHrs < extremes.fastestRotation.value) {
                        extremes.fastestRotation = makeBodyRecord(sysName, b, rotHrs, 'h');
                    }
                    if (!extremes.slowestRotation || rotDaysExact > extremes.slowestRotation.value) {
                        extremes.slowestRotation = makeBodyRecord(sysName, b, Number(rotDaysExact.toFixed(1)), 'd');
                    }
                }

                const ecc = Number(b.eccentricity || 0);
                if (ecc > 0 && ecc < 1 && (!extremes.mostEccentricOrbit || ecc > extremes.mostEccentricOrbit.value)) {
                    extremes.mostEccentricOrbit = makeBodyRecord(sysName, b, Number(ecc.toFixed(4)), 'e');
                }

                const rawTilt = Math.abs(Number(b.axialTilt || 0));
                if (rawTilt > 0) {
                    // BUG-024: ED Journal supplies AxialTilt in radians (-PI..+PI); convert to degrees
                    const tiltDeg = rawTilt > 3.2 ? rawTilt : (rawTilt * (180 / Math.PI));
                    if (!extremes.highestAxialTilt || tiltDeg > extremes.highestAxialTilt.value) {
                        extremes.highestAxialTilt = makeBodyRecord(sysName, b, Number(tiltDeg.toFixed(1)), '°');
                    }
                }

                const bioCnt = Number(b.bioSignals || 0);
                if (bioCnt > 0) {
                    sysBioTotal += bioCnt;
                    if (!extremes.mostBioSignalsBody || bioCnt > extremes.mostBioSignalsBody.value) {
                        extremes.mostBioSignalsBody = makeBodyRecord(sysName, b, bioCnt, 'signals');
                    }
                }
            }
        });

        if (sysElw > 0 && (!extremes.mostElwSystem || sysElw > extremes.mostElwSystem.value)) {
            extremes.mostElwSystem = { systemName: sysName, bodyName: '', shortName: sysName, bodyType: 'System', subType: `Class ${sys.starClass || '?'} System`, value: sysElw, unit: 'ELW', extra: `${bodies.length} bodies` };
        }
        if (sysWw > 0 && (!extremes.mostWwSystem || sysWw > extremes.mostWwSystem.value)) {
            extremes.mostWwSystem = { systemName: sysName, bodyName: '', shortName: sysName, bodyType: 'System', subType: `Class ${sys.starClass || '?'} System`, value: sysWw, unit: 'WW', extra: `${bodies.length} bodies` };
        }
        if (sysBioTotal > 0 && (!extremes.mostBioSystem || sysBioTotal > extremes.mostBioSystem.value)) {
            extremes.mostBioSystem = { systemName: sysName, bodyName: '', shortName: sysName, bodyType: 'System', subType: `Class ${sys.starClass || '?'} System`, value: sysBioTotal, unit: 'signals', extra: `${bodies.length} bodies` };
        }
        if (sysLandables > 0 && (!extremes.mostLandablesSystem || sysLandables > extremes.mostLandablesSystem.value)) {
            extremes.mostLandablesSystem = { systemName: sysName, bodyName: '', shortName: sysName, bodyType: 'System', subType: `Class ${sys.starClass || '?'} System`, value: sysLandables, unit: 'worlds', extra: `${bodies.length} bodies` };
        }

        // Strict 3D Cosmic Events scan
        collectSystemCosmicEvents(sys, bodies, nowSec, cosmicEvents);
    });

    // Sort Cosmic Events: live/active first, then priority (Collisions -> Close-Pass -> Ring-Grazers -> Fast Orbits), then soonest peak
    cosmicEvents.sort((a, b) => {
        const aLive = a.nextEventMs && nowMs >= a.nextEventMs && nowMs < (a.nextEventMs + (a.eventWindowSec || 900) * 1000);
        const bLive = b.nextEventMs && nowMs >= b.nextEventMs && nowMs < (b.nextEventMs + (b.eventWindowSec || 900) * 1000);
        if (aLive !== bLive) return aLive ? -1 : 1;
        if (a.priority !== b.priority) return a.priority - b.priority;
        const ta = a.nextEventMs || Number.MAX_SAFE_INTEGER;
        const tb = b.nextEventMs || Number.MAX_SAFE_INTEGER;
        return ta - tb;
    });

    const primaryEvents = cosmicEvents.filter(e => e.category !== 'FAST_ORBIT').slice(0, 50);
    const fastOrbitEvents = cosmicEvents.filter(e => e.category === 'FAST_ORBIT').slice(0, 15);
    const finalCosmicEvents = primaryEvents.concat(fastOrbitEvents);

    // Exobiology career stats & top species
    const speciesSet = new Set();
    const genusSet = new Set();
    const speciesMap = new Map();
    let bestSingleExobio = null;
    const exobioByPlanet = new Map();

    completedOrganics.forEach(o => {
        if (!o || !o.species) return;
        const sp = String(o.species).trim();
        const gen = String(o.genus || sp.split(' ')[0] || '').trim();
        const eff = Number(o.effectiveValue || o.firstValue || o.baseValue || 0);

        speciesSet.add(sp.toLowerCase());
        if (gen) genusSet.add(gen.toLowerCase());

        if (!bestSingleExobio || eff > bestSingleExobio.value) {
            bestSingleExobio = {
                systemName: o.system || 'UNKNOWN',
                bodyName: o.bodyName || '',
                species: sp,
                value: eff,
                unit: 'CR',
                extra: o.firstLogged ? '5x First Logged' : 'Base 1x'
            };
        }

        const pSys = String(o.system || 'UNKNOWN').trim();


        const pBodyId = (o.bodyId !== undefined && o.bodyId !== null) ? Number(o.bodyId) : null;


        const pBody = String(o.bodyName || (pBodyId !== null ? `Body ${pBodyId}` : 'Unknown Body')).trim();


        const pKey = `${pSys.toLowerCase()}|${pBodyId !== null ? `id:${pBodyId}` : pBody.toLowerCase()}`;


        if (!exobioByPlanet.has(pKey)) {


          exobioByPlanet.set(pKey, {


            systemName: pSys,


            bodyId: pBodyId,


            bodyName: pBody,


            shortName: pBody,


            value: 0,


            speciesCount: 0,


            firstLoggedCount: 0,


            unit: 'CR'


          });


        }


        const pRec = exobioByPlanet.get(pKey);


        if (pBody && !/^body\s+\d+$/i.test(pBody) && (/^body\s+\d+$/i.test(pRec.bodyName) || !pRec.bodyName)) {


          pRec.bodyName = pBody;


          pRec.shortName = pBody;


        }
        pRec.value += eff;
        pRec.speciesCount += 1;
        if (o.firstLogged) pRec.firstLoggedCount += 1;

        const key = sp.toLowerCase();
        if (!speciesMap.has(key)) {
            speciesMap.set(key, { species: sp, genus: gen, count: 0, totalEarned: 0, bestSingle: 0 });
        }
        const entry = speciesMap.get(key);
        entry.count++;
        entry.totalEarned += eff;
        if (eff > entry.bestSingle) entry.bestSingle = eff;
    });

    let bestExobioPlanet = null;
    exobioByPlanet.forEach(pRec => {
        if (!bestExobioPlanet || pRec.value > bestExobioPlanet.value) {
            bestExobioPlanet = {
                ...pRec,
                extra: `${pRec.speciesCount} ${pRec.speciesCount === 1 ? 'species' : 'species'}${pRec.firstLoggedCount > 0 ? ` · ${pRec.firstLoggedCount} First Logged` : ''}`
            };
        }
    });

    counts.exobioUniqueSpecies = speciesSet.size;
    counts.exobioUniqueGenuses = genusSet.size;

    const logged = Array.isArray(summary.loggedSystems) ? summary.loggedSystems : [];

    const leaderboards = {
        valuableSystems: logged
            .slice()
            .filter(s => Number(s.totalExplorationValue || 0) > 0)
            .sort((a, b) => (b.totalExplorationValue || 0) - (a.totalExplorationValue || 0))
            .slice(0, LEADERBOARD_LIMIT)
            .map(s => ({
                systemName: s.systemName,
                starClass: s.starClass || '',
                cartoValue: s.cartoValue || 0,
                exoValue: s.exoLoggedEffective || 0,
                totalValue: s.totalExplorationValue || 0,
                bodies: s.discoveredCount || 0
            })),

        mostVisited: logged
            .slice()
            .filter(s => Number(s.visitCount || 0) > 0)
            .sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0) || (b.lastVisited || '').localeCompare(a.lastVisited || ''))
            .slice(0, LEADERBOARD_LIMIT)
            .map(s => ({
                systemName: s.systemName,
                starClass: s.starClass || '',
                visits: s.visitCount || 0,
                allegiance: s.systemAllegiance || '---',
                lastVisited: s.lastVisited || ''
            })),

        highGLandables: highGLandables
            .sort((a, b) => b.value - a.value)
            .slice(0, LEADERBOARD_LIMIT),

        topBodies: topValueBodies
            .sort((a, b) => b.value - a.value)
            .slice(0, LEADERBOARD_LIMIT),

        topExobioSpecies: Array.from(speciesMap.values())
            .sort((a, b) => b.totalEarned - a.totalEarned)
            .slice(0, LEADERBOARD_LIMIT)
    };

    cachedRecords = {
        ok: true,
        ledgerVersion: ver,
        counts,
        milestones: {
            furthestFromSol,
            mostValuableSystem,
            highestCartoSystem,
            highestExobioSystem,
            mostVisitedSystem,
            largestSystem,
            bestSingleExobio,
            bestExobioPlanet
        },
        extremes,
        cosmicEvents: finalCosmicEvents,
        leaderboards
    };
    cachedRecordsVersion = ver;
    cachedRecordsComputedAt = nowMs;
    return cachedRecords;
}

module.exports = {
    computeCareerRecords
};
