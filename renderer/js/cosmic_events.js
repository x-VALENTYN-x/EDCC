// js/cosmic_events.js
// Dedicated COSMIC EVENTS Tab — 3-Phase Live Kepler Timers (ARRIVE IN -> PEAK IN -> CURRENT EVENT), 3D Event Orrery with ★ PEAK Simulation (TODO-008), Persistent Ignore, Approach & Landing Guide, Tactical COVAS Briefing
// Ronde 3 Audit (v25): Apostrophe-safe cosEncAttr (BUG-044), request-token race guard & fresh ev-data refresh (BUG-046), uniform COVAS+COPY headers in Orrery & Approach Guide (BUG-047), scroll preservation on table (BUG-048), gravity > 0 speech guard & empty-filter context cleanup (BUG-051)

window.recordsCosmicFilter = window.recordsCosmicFilter || 'all'; // 'all' | 'collisions' | 'closepass' | 'rings' | 'fast' | 'ignored'
window.cosmicSelectedEventId = window.cosmicSelectedEventId || null;
window._cosmicActiveContext = null;
window._cosmicV2Ticker = window._cosmicV2Ticker || null;
window._cosmicRefreshPending = false;

if (typeof STRICT_FULLSCREEN_ROOTS !== 'undefined' && Array.isArray(STRICT_FULLSCREEN_ROOTS)) {
    if (!STRICT_FULLSCREEN_ROOTS.includes('explorerCosmicGrid')) {
        STRICT_FULLSCREEN_ROOTS.push('explorerCosmicGrid');
    }
}

function syncCosmicGridForOrreryVisibility() {
    const grid = document.getElementById('explorerCosmicGrid');
    const listPanel = document.getElementById('cosPanelList');
    const orrPanel = document.getElementById('cosPanelOrrery');
    if (!grid || !listPanel || !orrPanel) return;
    if (grid.classList.contains('custom-layout')) return;
    const orrHidden = orrPanel.classList.contains('widget-hidden');
    listPanel.style.gridRow = orrHidden ? '1 / 3' : '1';
}

// =========================================================================
// PERSISTENT IGNORED EVENTS STORE (SYNCED AUTOMATICALLY TO command_center_data.json)
// =========================================================================
function loadIgnoredCosmicEvents() {
    try {
        const raw = JSON.parse(localStorage.getItem('ed_cosmic_ignored_events'));
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    } catch (e) {}
    return {};
}

let _ignoredCosmicMap = loadIgnoredCosmicEvents();

function saveIgnoredCosmicEvents() {
    try {
        localStorage.setItem('ed_cosmic_ignored_events', JSON.stringify(_ignoredCosmicMap));
    } catch (e) {}
}

function isCosmicEventIgnored(eventId) {
    return !!(_ignoredCosmicMap && eventId && _ignoredCosmicMap[eventId]);
}

function getIgnoredCosmicCount(allEvents) {
    if (!Array.isArray(allEvents)) return 0;
    return allEvents.filter(e => isCosmicEventIgnored(e.id)).length;
}

function requestIgnoreCosmicEvent(encodedId, encodedTitle) {
    const id = decodeURIComponent(encodedId || '');
    const title = decodeURIComponent(encodedTitle || 'this Cosmic Event');
    if (!id) return;

    const doIgnore = () => {
        _ignoredCosmicMap[id] = { ignoredAt: new Date().toISOString() };
        saveIgnoredCosmicEvents();
        if (window.cosmicSelectedEventId === id) {
            window.cosmicSelectedEventId = null;
            window._cosmicActiveContext = null;
        }
        renderCosmicEventsTabData();
    };

    const msg = `Ignore "${title}"?\n\nThis event will be hidden from your active Cosmic Events lists. You can restore it anytime under the IGNORED tab.`;
    if (typeof edConfirm === 'function') {
        edConfirm(msg, doIgnore);
    } else if (confirm(msg)) {
        doIgnore();
    }
}
window.requestIgnoreCosmicEvent = requestIgnoreCosmicEvent;

function restoreIgnoredCosmicEvent(encodedId) {
    const id = decodeURIComponent(encodedId || '');
    if (!id || !_ignoredCosmicMap[id]) return;
    delete _ignoredCosmicMap[id];
    saveIgnoredCosmicEvents();
    renderCosmicEventsTabData();
}
window.restoreIgnoredCosmicEvent = restoreIgnoredCosmicEvent;

function restoreAllIgnoredCosmicEvents() {
    const cnt = Object.keys(_ignoredCosmicMap).length;
    if (cnt === 0) return;
    const doRestoreAll = () => {
        _ignoredCosmicMap = {};
        saveIgnoredCosmicEvents();
        if (window.recordsCosmicFilter === 'ignored') {
            window.recordsCosmicFilter = 'all';
        }
        renderCosmicEventsTabData();
    };
    if (typeof edConfirm === 'function') {
        edConfirm(`Restore all ${cnt} ignored cosmic event${cnt === 1 ? '' : 's'} back to your active list?`, doRestoreAll);
    } else if (confirm(`Restore all ${cnt} ignored cosmic events?`)) {
        doRestoreAll();
    }
}
window.restoreAllIgnoredCosmicEvents = restoreAllIgnoredCosmicEvents;

// =========================================================================
// SAFE FORMATTERS & CATEGORY STYLING
// =========================================================================
function cosEsc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function cosEncAttr(str) {
    if (typeof window.expEncAttr === 'function') return window.expEncAttr(str);
    return encodeURIComponent(String(str ?? '')).replace(/'/g, '%27');
}

function cosCovasStyle() {
    return window.ED_HDR_COVAS_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:rgba(255,113,0,0.12); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
}

function cosCopyStyle() {
    return window.ED_HDR_COPY_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-highlight); color:var(--ed-highlight); background:rgba(0,209,255,0.08); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
}

function cosIcon(name, title = '', extraStyle = '') {
    if (typeof window.edHudIcon === 'function') {
        return window.edHudIcon(name, title, extraStyle);
    }
    return '';
}

function cosFmtDurationCompact(totalSec) {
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

function cosFmtDurationSpeech(totalSec) {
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

function cosFmtCycleShort(cycleSec) {
    const sec = Number(cycleSec || 0);
    if (sec <= 0) return 'Periodic';
    if (sec < 3600) return `Every ${Math.round(sec / 60)}m`;
    if (sec < 86400 * 2) return `Every ${(sec / 3600).toFixed(1)}h`;
    return `Every ${(sec / 86400).toFixed(1)}d`;
}

function cosFmtInGameDateTime(ms) {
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

function cosCatStyle(ev) {
    const cat = ev?.category || '';
    const sub = ev?.subType || '';
    if (cat === 'COLLISION') return { label: sub === 'BINARY_COLLISION' ? 'BIN COLLISION' : 'COLLISION', col: 'var(--ed-red)' };
    if (cat === 'CLOSE_PASS') return { label: sub === 'BINARY_CLOSE_PASS' ? 'BIN CLOSE-PASS' : 'CLOSE-PASS', col: 'var(--ed-orange)' };
    if (cat === 'RING_GRAZER') {
        if (sub === 'RING_PIERCER') return { label: 'RING PIERCER', col: 'var(--ed-warning)' };
        if (sub === 'INSIDE_RING') return { label: 'INSIDE RING', col: 'var(--ed-warning)' };
        return { label: 'RING SKIMMER', col: 'var(--ed-warning)' };
    }
    return { label: 'FAST ORBIT', col: 'var(--ed-highlight)' };
}

// =========================================================================
// 3-PHASE KEPLER TIMER STATE RESOLVER (ARRIVE IN -> PEAK IN -> CURRENT EVENT)
// =========================================================================
function resolveCosmicTimerPhase(ev, nowMs = Date.now()) {
    if (!ev) return { phase: 'NONE', peakMs: null, arriveByMs: null, windowEndMs: null, remSec: null };

    const marginMs = Math.max(300, Number(ev.arrivalMarginSec || 1200)) * 1000;
    const windowMs = Math.max(300, Number(ev.eventWindowSec || 900)) * 1000;
    const cycleMs = Number(ev.cycleSec || 0) * 1000;

    const list = Array.isArray(ev.upcomingEventMs) && ev.upcomingEventMs.length > 0
        ? ev.upcomingEventMs.map(Number).filter(n => n > 0)
        : (ev.nextEventMs ? [Number(ev.nextEventMs)] : []);

    let peakMs = null;
    for (let i = 0; i < list.length; i++) {
        if (list[i] + windowMs > nowMs) {
            peakMs = list[i];
            break;
        }
    }

    if (!peakMs && list.length > 0 && cycleMs >= 60000) {
        let last = list[list.length - 1];
        const skips = Math.ceil((nowMs - (last + windowMs)) / cycleMs) + 1;
        peakMs = last + Math.max(1, skips) * cycleMs;
    }

    if (!peakMs) {
        return { phase: 'NONE', peakMs: null, arriveByMs: null, windowEndMs: null, remSec: null, marginMin: Math.round(marginMs / 60000), windowMin: Math.round(windowMs / 60000) };
    }

    const arriveByMs = peakMs - marginMs;
    const windowEndMs = peakMs + windowMs;

    if (nowMs >= peakMs && nowMs < windowEndMs) {
        return {
            phase: 'CURRENT',
            peakMs,
            arriveByMs,
            windowEndMs,
            remSec: Math.max(0, Math.floor((windowEndMs - nowMs) / 1000)),
            elapsedSec: Math.max(0, Math.floor((nowMs - peakMs) / 1000)),
            marginMin: Math.round(marginMs / 60000),
            windowMin: Math.round(windowMs / 60000)
        };
    }

    if (nowMs >= arriveByMs && nowMs < peakMs) {
        return {
            phase: 'PEAK',
            peakMs,
            arriveByMs,
            windowEndMs,
            remSec: Math.max(0, Math.floor((peakMs - nowMs) / 1000)),
            marginMin: Math.round(marginMs / 60000),
            windowMin: Math.round(windowMs / 60000)
        };
    }

    return {
        phase: 'ARRIVE',
        peakMs,
        arriveByMs,
        windowEndMs,
        remSec: Math.max(0, Math.floor((arriveByMs - nowMs) / 1000)),
        peakRemSec: Math.max(0, Math.floor((peakMs - nowMs) / 1000)),
        marginMin: Math.round(marginMs / 60000),
        windowMin: Math.round(windowMs / 60000)
    };
}

function buildPhaseTimerDisplay(state, defaultCol) {
    if (!state || state.phase === 'NONE') {
        return {
            mainText: 'SYNC JOURNALS',
            subText: 'No Kepler epoch cached',
            color: '#8fa3bc'
        };
    }
    if (state.phase === 'CURRENT') {
        return {
            mainText: '● CURRENT EVENT',
            subText: `Window ends in ${cosFmtDurationCompact(state.remSec)}`,
            color: 'var(--ed-green)'
        };
    }
    if (state.phase === 'PEAK') {
        return {
            mainText: `PEAK IN ${cosFmtDurationCompact(state.remSec)}`,
            subText: `On-site window active · Peak ${cosFmtInGameDateTime(state.peakMs).slice(11)}`,
            color: 'var(--ed-red)'
        };
    }
    return {
        mainText: `ARRIVE IN ${cosFmtDurationCompact(state.remSec)}`,
        subText: `Peak ${cosFmtInGameDateTime(state.peakMs)} (−${state.marginMin}m margin)`,
        color: defaultCol || 'var(--ed-highlight)'
    };
}

// =========================================================================
// EVENT SUMMARY + EXTENDED LANDING & APPROACH GUIDE ENGINE
// =========================================================================
function buildCosmicExpeditionGuide(ev, sysDetail) {
    const evBodies = Array.isArray(ev.bodies) && ev.bodies.length > 0 ? ev.bodies : [];
    const landableBodies = evBodies.filter(b => b && b.landable);

    const scoreLandingBody = (b) => {
        let score = 100;
        const g = Number(b.gravityG || 0);
        const t = Number(b.tempK || 0);
        if (g >= 2.5) score -= 50;
        else if (g >= 1.5) score -= 25;
        else if (g > 0 && g <= 0.6) score += 10;
        if (t >= 700) score -= 45;
        else if (t >= 500) score -= 20;
        else if (t > 0 && t <= 70) score -= 10;
        return score;
    };

    const sortedLandables = landableBodies.slice().sort((a, b) => scoreLandingBody(b) - scoreLandingBody(a));
    const bestLanding = sortedLandables[0] || null;
    const altLanding = sortedLandables[1] || null;
    // BUG-051: Never speak "0.00 G" if gravityG is missing
    const bestGravSpeech = (bestLanding && Number(bestLanding.gravityG || 0) > 0) ? `, ${bestLanding.gravityG.toFixed(2)} G` : '';
    const altGravText = (altLanding && Number(altLanding.gravityG || 0) > 0) ? `, ${altLanding.gravityG.toFixed(2)}G` : '';

    const marginMin = Math.round(Math.max(300, Number(ev.arrivalMarginSec || 1200)) / 60);
    const windowMin = Math.round(Math.max(300, Number(ev.eventWindowSec || 900)) / 60);
    const hazards = [];

    if (bestLanding) {
        if (bestLanding.gravityG >= 2.0) {
            hazards.push({ sev: 'danger', text: `EXTREME HIGH-G (${bestLanding.gravityG.toFixed(2)}G) on ${bestLanding.shortName}: Approach shallow (< 20°), keep shields at 4 pips, avoid vertical down-thrusters.` });
        } else if (bestLanding.gravityG >= 1.2) {
            hazards.push({ sev: 'warn', text: `ELEVATED GRAVITY (${bestLanding.gravityG.toFixed(2)}G) on ${bestLanding.shortName}: Monitor descent rate during final glide and touchdown.` });
        } else if (bestLanding.gravityG > 0 && bestLanding.gravityG <= 0.10) {
            hazards.push({ sev: 'info', text: `LOW GRAVITY (${bestLanding.gravityG.toFixed(2)}G) on ${bestLanding.shortName}: SRV traction is light; use gentle throttle near ridges.` });
        }

        if (bestLanding.tempK >= 650) {
            hazards.push({ sev: 'danger', text: `EXTREME SURFACE HEAT (${bestLanding.tempK} K): Disembarking on foot is lethal; remain inside ship or SRV.` });
        } else if (bestLanding.tempK >= 480) {
            hazards.push({ sev: 'warn', text: `HIGH SURFACE HEAT (${bestLanding.tempK} K): Watch suit thermal limits if stepping outside; land in shade if possible.` });
        } else if (bestLanding.tempK > 0 && bestLanding.tempK <= 80) {
            hazards.push({ sev: 'info', text: `CRYOGENIC SURFACE (${bestLanding.tempK} K): Elevated suit battery drain on foot.` });
        }
    }

    let eventSummary = '';
    let landingTitle = '';
    let landingAdvice = '';
    let steps = [];
    let speechEvent = '';
    let speechLanding = '';
    let speechSafety = '';

    if (ev.category === 'COLLISION') {
        const overlapKm = Math.abs(Number(ev.minSurfaceGapKm || 0));
        const spdTxt = ev.relSpeedKmS ? ` at ~${ev.relSpeedKmS} km/s relative speed` : '';
        const isBin = ev.subType === 'BINARY_COLLISION';
        eventSummary = isBin
            ? `Binary pair ${ev.pairLabel} physically intersects during periapsis${overlapKm > 0 ? ` (~${overlapKm.toLocaleString()} km surface overlap)` : ''}${spdTxt}. Active visual overlap lasts roughly ${windowMin} minutes.`
            : `Crossing orbits bring ${ev.pairLabel} into direct surface intersection${overlapKm > 0 ? ` (~${overlapKm.toLocaleString()} km overlap)` : ''}${spdTxt}. Active encounter window lasts ~${windowMin} minutes.`;

        hazards.unshift({
            sev: 'danger',
            text: 'COLLISION SAFETY: Dismiss your ship to orbit once in your SRV before contact, or observe from Normal Space / high altitude — overlapping terrain geometry can destroy parked ships.'
        });

        if (bestLanding) {
            landingTitle = `LAND ON ${bestLanding.shortName} (${bestLanding.gravityG ? `${bestLanding.gravityG.toFixed(2)}G` : 'Landable'} · ${bestLanding.tempK ? `${bestLanding.tempK}K` : '—'})`;
            landingAdvice = `Land on the hemisphere facing the incoming partner, just near the daylight/shadow terminator for maximum horizon contrast${altLanding ? ` (Alternative: ${altLanding.shortName}${altGravText})` : ''}.`;
            steps = [
                `Jump to ${ev.systemName} and enter orbit at least ${marginMin} minutes before T-0 (when the ARRIVE timer reaches zero).`,
                `Target ${bestLanding.shortName} and align your orbital glide toward the partner-facing side near the terminator line.`,
                `Touch down on elevated flat terrain with a clear horizon, deploy your SRV, and DISMISS YOUR SHIP before contact.`,
                `Wait through the PEAK countdown — the active CURRENT EVENT window lasts ~${windowMin} minutes.`
            ];
            speechLanding = `Recommended observation site is landable body ${bestLanding.shortName}${bestGravSpeech}. Land on the hemisphere facing its partner near the terminator line, deploy your SRV, and dismiss your ship to orbit before surface contact.`;
        } else {
            landingTitle = 'ORBITAL OBSERVATION (NON-LANDABLE PAIR)';
            landingAdvice = 'Neither body is landable. Observe from Normal Space just outside the exclusion zone on the lit side of the intersection point.';
            steps = [
                `Arrive in ${ev.systemName} at least ${marginMin} minutes before peak.`,
                `Approach ${ev.pairLabel} in Supercruise and position on the sunlit side facing the approach vector.`,
                `Drop to Normal Space well outside both exclusion zones to watch the intersection safely.`,
                `Stay clear of shifting gravity wells during the ~${windowMin}-minute active window.`
            ];
            speechLanding = `Neither body is landable. Position your vessel in normal space on the sunlit side outside both exclusion zones at least ${marginMin} minutes before peak.`;
        }

        speechEvent = `${ev.pairLabel} are on a ${isBin ? 'binary ' : ''}collision trajectory${overlapKm > 0 ? ` with roughly ${overlapKm.toLocaleString()} kilometers of surface overlap` : ''}.`;
        speechSafety = bestLanding && bestLanding.gravityG >= 1.5
            ? `Caution: ${bestLanding.gravityG.toFixed(2)} G gravity on descent, and remember to dismiss your ship before surface intersection.`
            : 'Safety reminder: intersecting terrain can destroy docked or landed ships; dismiss your vessel or stay in orbit.';

    } else if (ev.category === 'CLOSE_PASS') {
        const gapKm = Math.max(0, Number(ev.minSurfaceGapKm || 0));
        const spdTxt = ev.relSpeedKmS ? ` at ~${ev.relSpeedKmS} km/s relative speed` : '';
        const isBin = ev.subType === 'BINARY_CLOSE_PASS';
        eventSummary = isBin
            ? `Binary pair ${ev.pairLabel} sweeps past each other at ~${gapKm.toLocaleString()} km surface separation${spdTxt}, filling the sky from the surface for ~${windowMin} minutes.`
            : `Independent orbits bring ${ev.pairLabel} to a ~${gapKm.toLocaleString()} km surface close-pass${spdTxt} with an active peak window of ~${windowMin} minutes.`;

        if (bestLanding) {
            landingTitle = `LAND ON ${bestLanding.shortName} (${bestLanding.gravityG ? `${bestLanding.gravityG.toFixed(2)}G` : 'Landable'} · ${bestLanding.tempK ? `${bestLanding.tempK}K` : '—'})`;
            landingAdvice = `Land on the partner-facing hemisphere slightly offset toward the terminator so the passing world rises dramatically across the horizon${altLanding ? ` (Alternative: ${altLanding.shortName}${altGravText})` : ''}.`;
            steps = [
                `Arrive in ${ev.systemName} when ARRIVE IN reaches zero (at least ${marginMin} minutes prior to peak).`,
                `Target ${bestLanding.shortName} and descend onto the side facing its partner (near the sunlit terminator for best lighting).`,
                `Land on a ridge or crater rim with an unobstructed view of the sky.`,
                `Watch the partner sweep past across the ~${windowMin}-minute CURRENT EVENT window.`
            ];
            speechLanding = `Best landing world is ${bestLanding.shortName}${bestGravSpeech}. Touch down on the hemisphere facing its partner near the sunlit terminator for the strongest horizon view.`;
        } else {
            landingTitle = 'ORBITAL OBSERVATION (NON-LANDABLE PAIR)';
            landingAdvice = 'Neither world is landable. Drop into Normal Space on the sunlit flank between the two bodies outside their exclusion zones.';
            steps = [
                `Arrive in ${ev.systemName} at least ${marginMin} minutes before peak.`,
                `Position in Supercruise off to the lit side of the pair so both globes stay framed together.`,
                `Drop to Normal Space outside both exclusion zones before PEAK IN ends.`,
                `Track the close-pass across the ~${windowMin}-minute active window.`
            ];
            speechLanding = `Neither body is landable. Drop into normal space on the sunlit flank outside both exclusion zones to frame both worlds during the pass.`;
        }

        speechEvent = `${ev.pairLabel} perform a ${isBin ? 'binary ' : ''}close-pass at roughly ${gapKm.toLocaleString()} kilometers surface separation.`;
        speechSafety = bestLanding && bestLanding.gravityG >= 1.5
            ? `Caution: elevated gravity of ${bestLanding.gravityG.toFixed(2)} G on approach.`
            : '';

    } else if (ev.category === 'RING_GRAZER') {
        const rm = ev.ringMeta || {};
        const rLabel = `${rm.parentName || 'parent'} ${rm.ringName || 'ring'}`;
        const incTxt = ev.inclinationDeg !== undefined ? `${ev.inclinationDeg}° inclination` : '';
        const spdTxt = ev.orbitalSpeedKmS ? ` at ~${ev.orbitalSpeedKmS} km/s` : '';

        if (ev.subType === 'RING_PIERCER') {
            eventSummary = `Moon ${ev.shortName} dives straight through the plane of ${rLabel} at ${incTxt}${spdTxt}. Ring plane crossing lasts roughly ${windowMin} minutes.`;
        } else if (ev.subType === 'INSIDE_RING') {
            eventSummary = `Shepherd moon ${ev.shortName} orbits directly inside the ${rLabel} band (${rm.innerRadKm ? `${rm.innerRadKm.toLocaleString()}–${rm.outerRadKm.toLocaleString()} km` : 'in-ring'})${spdTxt}. Periapsis intensifies the view every ${cosFmtCycleShort(ev.cycleSec).toLowerCase()}.`;
        } else {
            const gapTxt = rm.gapKm > 0 ? ` within ${rm.gapKm.toLocaleString()} km of the ring edge` : ' skimming the ring edge';
            eventSummary = `Moon ${ev.shortName} grazes ${rLabel}${gapTxt} (${incTxt})${spdTxt}. Closest edge skim lasts ~${windowMin} minutes.`;
        }

        hazards.push({
            sev: 'warn',
            text: 'RING MASS-LOCK & SPEED: Approaching a fast-moving moon inside a ring can drop you into the ring instance instead of the moon. Approach slightly above or below the ring plane until within 1 Mm.'
        });

        if (bestLanding) {
            landingTitle = `LAND ON ${bestLanding.shortName} (${bestLanding.gravityG ? `${bestLanding.gravityG.toFixed(2)}G` : 'Landable'} · ${bestLanding.tempK ? `${bestLanding.tempK}K` : '—'})`;
            landingAdvice = ev.subType === 'RING_PIERCER'
                ? `Land near the equator facing ${rm.parentName || 'the parent planet'} so you watch the entire ring sheet slice overhead as ${bestLanding.shortName} pierces the plane.`
                : `Land on the planet-facing hemisphere near the terminator — the ring arc will cut straight across the sky above the parent giant.`;
            steps = [
                `Arrive in ${ev.systemName} at least ${marginMin} minutes before peak (when ARRIVE IN hits zero).`,
                `Approach ${bestLanding.shortName} from slightly above or below the ring plane to avoid accidental ring drop-out.`,
                `Land on the side facing ${rm.parentName || 'the parent body'} with the ring plane crossing overhead.`,
                `Hold position through PEAK IN into the ~${windowMin}-minute CURRENT EVENT ring crossing.`
            ];
            speechLanding = `Land on moon ${bestLanding.shortName}${bestGravSpeech}, approaching slightly above or below the ring plane to avoid ring drop-out. Touch down facing the parent planet near the terminator.`;
        } else {
            landingTitle = 'ORBITAL OBSERVATION (NON-LANDABLE MOON)';
            landingAdvice = `Approach ${ev.shortName} from outside the ring plane and drop into Normal Space near the crossing point to watch the moon sweep past the ring boulders.`;
            steps = [
                `Arrive in ${ev.systemName} at least ${marginMin} minutes before peak.`,
                `Stay clear of the ring exclusion zone until aligned with ${ev.shortName}.`,
                `Drop to Normal Space slightly above the ring plane as PEAK IN approaches.`,
                `Observe the crossing across the ~${windowMin}-minute active window.`
            ];
            speechLanding = `Moon ${ev.shortName} is not landable. Approach slightly above the ring plane and drop into normal space before the crossing window.`;
        }

        speechEvent = ev.subType === 'RING_PIERCER'
            ? `Moon ${ev.shortName} pierces the ring plane of ${rLabel} at ${ev.inclinationDeg || 0} degrees inclination.`
            : `Shepherd moon ${ev.shortName} closely grazes ${rLabel}.`;
        speechSafety = 'Approach slightly above or below the ring plane to avoid being dropped into the rings prematurely.';

    } else {
        const hrs = ev.cycleSec ? (ev.cycleSec / 3600).toFixed(2) : '?';
        const spdTxt = ev.orbitalSpeedKmS ? ` at ~${ev.orbitalSpeedKmS} km/s` : '';
        eventSummary = `Body ${ev.shortName} completes an entire orbit every ${hrs} hours${spdTxt}. Rapid sky motion and frequent eclipses peak around periapsis for ~${windowMin} minutes.`;

        if (bestLanding) {
            landingTitle = `LAND ON ${bestLanding.shortName} (${bestLanding.gravityG ? `${bestLanding.gravityG.toFixed(2)}G` : 'Landable'} · ${bestLanding.tempK ? `${bestLanding.tempK}K` : '—'})`;
            landingAdvice = 'Land on the parent-facing hemisphere near the terminator to watch the parent body, rings or neighboring moons race visibly across the horizon.';
            steps = [
                `Arrive in ${ev.systemName} at least ${marginMin} minutes before periapsis.`,
                `Intercept ${bestLanding.shortName} ahead of its orbital path — fast moons can outrun a slow Supercruise tail-chase.`,
                `Touch down on the parent-facing side near a ridge or crater rim.`,
                `Enjoy rapid real-time sky motion through periapsis (repeats every ${hrs} hours).`
            ];
            speechLanding = `Land on ${bestLanding.shortName}${bestGravSpeech}. Intercept the body ahead of its orbital path rather than chasing from behind, and touch down on the parent-facing hemisphere.`;
        } else {
            landingTitle = 'ORBITAL INTERCEPT (NON-LANDABLE)';
            landingAdvice = `Intercept ${ev.shortName} ahead of its orbit line and match velocity in Normal Space near periapsis.`;
            steps = [
                `Arrive in ${ev.systemName} at least ${marginMin} minutes before periapsis.`,
                `Lead your Supercruise intercept ahead of ${ev.shortName}'s orbit line.`,
                `Drop to Normal Space near periapsis to observe rapid orbital parallax.`
            ];
            speechLanding = `Body ${ev.shortName} is not landable. Lead your supercruise approach ahead of its orbit line and drop near periapsis.`;
        }

        speechEvent = `Body ${ev.shortName} completes a full ultra-fast orbit every ${hrs} hours.`;
        speechSafety = 'Intercept ahead of its orbital track in supercruise, as fast bodies can outpace a rear approach.';
    }

    return {
        eventSummary,
        landingTitle,
        landingAdvice,
        bestLanding,
        altLanding,
        evBodies,
        hazards,
        steps,
        marginMin,
        windowMin,
        speechEvent,
        speechLanding,
        speechSafety
    };
}

// =========================================================================
// LIVE 1-SECOND 3-PHASE TICKER (ZERO FLICKER + SMOOTH PHASE TRANSITIONS)
// =========================================================================
function tickCosmicEventsV2() {
    const grid = document.getElementById('explorerCosmicGrid');
    if (!grid) {
        if (window._cosmicV2Ticker) {
            clearInterval(window._cosmicV2Ticker);
            window._cosmicV2Ticker = null;
        }
        return;
    }

    const data = window.explorerRecordsCache;
    const allEvents = (data && Array.isArray(data.cosmicEvents)) ? data.cosmicEvents : [];
    const byId = new Map();
    allEvents.forEach(e => byId.set(e.id, e));

    const nowMs = Date.now();
    let needsRefresh = false;

    document.querySelectorAll('.cosmic-phase-box').forEach(box => {
        const evId = box.dataset.eventId;
        const ev = byId.get(evId);
        if (!ev) return;

        const st = cosCatStyle(ev);
        const state = resolveCosmicTimerPhase(ev, nowMs);
        const disp = buildPhaseTimerDisplay(state, st.col);

        const mainEl = box.querySelector('.cosmic-phase-main');
        const subEl = box.querySelector('.cosmic-phase-sub');
        if (mainEl) {
            mainEl.innerText = disp.mainText;
            mainEl.style.color = disp.color;
        }
        if (subEl) {
            subEl.innerText = disp.subText;
        }

        if (box.classList.contains('mini-kpi-box')) {
            box.style.borderColor = state.phase === 'CURRENT'
                ? 'var(--ed-green)'
                : (state.phase === 'PEAK' ? 'var(--ed-red)' : st.col);
        }

        if (state.phase === 'CURRENT' && box.dataset.prevPhase && box.dataset.prevPhase !== 'CURRENT') {
            needsRefresh = true;
        } else if (state.phase !== 'CURRENT' && box.dataset.prevPhase === 'CURRENT') {
            needsRefresh = true;
        }
        box.dataset.prevPhase = state.phase;
    });

    const nextKpi = document.getElementById('cosNextArrivalKpi');
    if (nextKpi) {
        const activeEvents = allEvents.filter(e => !isCosmicEventIgnored(e.id));
        let liveCnt = 0;
        let soonestState = null;
        let soonestScore = Infinity;

        activeEvents.forEach(ev => {
            const state = resolveCosmicTimerPhase(ev, nowMs);
            if (state.phase === 'CURRENT') {
                liveCnt++;
            } else if (state.phase === 'PEAK' || state.phase === 'ARRIVE') {
                const target = state.phase === 'PEAK' ? state.peakMs : state.arriveByMs;
                if (target < soonestScore) {
                    soonestScore = target;
                    soonestState = state;
                }
            }
        });

        if (liveCnt > 0) {
            nextKpi.innerText = `● ${liveCnt} LIVE NOW`;
            nextKpi.style.color = 'var(--ed-green)';
        } else if (soonestState) {
            const prefix = soonestState.phase === 'PEAK' ? 'PEAK ' : 'ARR ';
            nextKpi.innerText = `${prefix}${cosFmtDurationCompact(soonestState.remSec)}`;
            nextKpi.style.color = soonestState.phase === 'PEAK' ? 'var(--ed-red)' : 'var(--ed-green)';
        } else {
            nextKpi.innerText = '---';
            nextKpi.style.color = '#7789a0';
        }
    }

    if (needsRefresh && !window._cosmicRefreshPending && typeof fetchExplorerRecords === 'function') {
        window._cosmicRefreshPending = true;
        fetchExplorerRecords(true).finally(() => {
            window._cosmicRefreshPending = false;
            if (window.explorerMainMode === 'cosmic' && document.getElementById('explorerCosmicGrid')) {
                renderCosmicEventsTabData();
            }
        });
    }
}

function ensureCosmicV2Ticker() {
    if (window._cosmicV2Ticker) return;
    window._cosmicV2Ticker = setInterval(tickCosmicEventsV2, 1000);
}

// =========================================================================
// TAB UI SHELL & LIST RENDERER (WITH MODULAR 3D EVENT ORRERY)
// =========================================================================
function setCosmicTabFilter(filter) {
    window.recordsCosmicFilter = filter || 'all';
    document.querySelectorAll('.cos-tab-filter').forEach(btn => {
        btn.classList.toggle('btn-outline', btn.dataset.filter !== window.recordsCosmicFilter);
    });
    renderCosmicEventsTabData();
}
window.setCosmicTabFilter = setCosmicTabFilter;

function buildCosmicEventsTabHtml() {
    const cf = window.recordsCosmicFilter || 'all';

    return `
        <div id="explorerViewRoot" style="display:flex; flex-direction:column; gap:10px; flex:1; min-height:0;">
            <!-- COSMIC EVENTS KPI STRIP -->
            <div class="card" style="margin:0; padding:8px 14px; flex-shrink:0;">
                <div id="cosmicKpiStrip" style="display:grid; grid-template-columns: repeat(6, 1fr); gap:8px; font-family:monospace;">
                    <div class="mini-kpi-box"><div class="mini-kpi-label">ACTIVE EVENTS</div><div class="mini-kpi-val" style="color:var(--ed-highlight);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">COLLISIONS</div><div class="mini-kpi-val" style="color:var(--ed-red);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">CLOSE-PASSES</div><div class="mini-kpi-val" style="color:var(--ed-orange);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">RING-GRAZERS</div><div class="mini-kpi-val" style="color:var(--ed-warning);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">FAST ORBITS</div><div class="mini-kpi-val" style="color:var(--ed-highlight);">---</div></div>
                    <div class="mini-kpi-box"><div class="mini-kpi-label">NEXT ARRIVAL / LIVE</div><div id="cosNextArrivalKpi" class="mini-kpi-val" style="color:var(--ed-green);">---</div></div>
                </div>
            </div>

            <!-- FULLSCREEN LOCKED COSMIC EVENTS GRID (LIST + 3D EVENT ORRERY + APPROACH GUIDE) -->
            <div id="explorerCosmicGrid" class="editable-layout-root" data-layout-key="ed_layout_explorer_cosmic_v2" style="display:grid; grid-template-columns: 1.25fr 1.05fr; grid-template-rows: 1.05fr 0.95fr; gap:12px; flex:1; min-height:0;">

                <!-- TOP LEFT PANEL: COSMIC EVENTS TABLE -->
                <div class="hud-panel card layout-panel" id="cosPanelList" style="grid-row: 1; grid-column: 1; padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
                        <h3 class="hud-title layout-drag-handle" style="margin:0;">COSMIC EVENTS <span id="cosListCount" style="color:var(--ed-highlight); font-size:11px; font-weight:normal;"></span></h3>
                        <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center;">
                            <button class="btn ${cf === 'all' ? '' : 'btn-outline'} btn-small cos-tab-filter" data-filter="all" onclick="setCosmicTabFilter('all')">ALL</button>
                            <button class="btn ${cf === 'collisions' ? '' : 'btn-outline'} btn-small cos-tab-filter" data-filter="collisions" onclick="setCosmicTabFilter('collisions')">COLLISIONS</button>
                            <button class="btn ${cf === 'closepass' ? '' : 'btn-outline'} btn-small cos-tab-filter" data-filter="closepass" onclick="setCosmicTabFilter('closepass')">CLOSE-PASS</button>
                            <button class="btn ${cf === 'rings' ? '' : 'btn-outline'} btn-small cos-tab-filter" data-filter="rings" onclick="setCosmicTabFilter('rings')">RING-GRAZERS</button>
                            <button class="btn ${cf === 'fast' ? '' : 'btn-outline'} btn-small cos-tab-filter" data-filter="fast" onclick="setCosmicTabFilter('fast')">FAST ORBITS</button>
                            <button id="cosIgnoredTabBtn" class="btn ${cf === 'ignored' ? '' : 'btn-outline'} btn-small cos-tab-filter" data-filter="ignored" style="border-color:#5b6d85; color:#9bb0c9;" onclick="setCosmicTabFilter('ignored')">IGNORED (0)</button>
                        </div>
                    </div>
                    <div id="cosEventsTableWrap" class="exp-table-wrap">
                        <table class="exp-table">
                            <thead>
                                <tr>
                                    <th>EVENT</th>
                                    <th>SYSTEM / BODIES</th>
                                    <th>ARRIVAL / PEAK TIMER</th>
                                    <th class="num">ACTIONS</th>
                                </tr>
                            </thead>
                            <tbody id="cosEventsTbody">
                                <tr><td colspan="4" style="text-align:center; padding:26px; color:var(--ed-highlight);">Propagating 3D Keplerian orbits...</td></tr>
                            </tbody>
                        </table>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- BOTTOM LEFT PANEL: 3D EVENT ORRERY (AUTO-FOCUSED + ★ PEAK SIMULATION) -->
                <div class="hud-panel card layout-panel" id="cosPanelOrrery" style="grid-row: 2; grid-column: 1; padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-shrink:0;">
                        <div style="display:flex; align-items:center; gap:7px; min-width:0;">
                            <h3 class="hud-title layout-drag-handle" style="margin:0; white-space:nowrap;">3D EVENT ORRERY</h3>
                            <span id="cosOrreryBadge" style="font-family:monospace; font-size:11px; color:var(--ed-highlight); font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">SELECT EVENT</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            <button type="button" class="btn btn-outline btn-small" style="${cosCovasStyle()}" onclick="speakSelectedCosmicEventBriefing()" title="Tactical COVAS approach & safety briefing">${cosIcon('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
                            <button id="cosOrreryCopyBtn" type="button" class="btn btn-outline btn-small" style="${cosCopyStyle()} display:none;" onclick="" title="Copy event system name">${cosIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>
                        </div>
                    </div>
                    <div id="cosOrreryMount" style="flex:1; min-height:0; width:100%; position:relative;"></div>
                    <div class="panel-resize-handle"></div>
                </div>

                <!-- RIGHT PANEL (FULL HEIGHT): TACTICAL EVENT & APPROACH GUIDE -->
                <div class="hud-panel card layout-panel" id="cosPanelTelemetry" style="grid-row: 1 / 3; grid-column: 2; padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
                        <div style="display:flex; align-items:center; gap:7px; min-width:0;">
                            <h3 class="hud-title layout-drag-handle" style="margin:0;">EXPEDITION APPROACH GUIDE</h3>
                            <span id="cosTelemetryBadge" class="ed-badge info">SELECT AN EVENT</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            <button type="button" class="btn btn-outline btn-small" style="${cosCovasStyle()}" onclick="speakSelectedCosmicEventBriefing()" title="Tactical COVAS approach & safety briefing">${cosIcon('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
                            <button id="cosHeaderCopyBtn" type="button" class="btn btn-outline btn-small" style="${cosCopyStyle()} display:none;" onclick="" title="Copy event system name">${cosIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>
                            <button id="cosHeaderLedgerBtn" type="button" class="btn btn-outline btn-small" style="display:none; padding:2px 7px; font-size:10px; border-color:var(--ed-border); color:#c8d8eb; align-items:center;" onclick="" title="Open system in System Ledger">LEDGER ↗</button>
                            <button id="cosHeaderIgnoreBtn" type="button" class="btn btn-danger btn-small" style="display:none; padding:2px 7px; font-size:10px; align-items:center;" onclick="" title="Ignore / Restore this cosmic event">✕</button>
                        </div>
                    </div>
                    <div id="cosTelemetryPane" style="flex:1; min-height:0; overflow-y:auto; padding-right:4px;">
                        <div style="color:#7789a0; text-align:center; padding:28px 14px; font-style:italic; font-size:13px;">
                            Select any cosmic event on the left to inspect its 3-phase Kepler countdown, 3D orbital encounter, best landing world, approach checklist and safety briefing.
                        </div>
                    </div>
                    <div class="panel-resize-handle"></div>
                </div>

            </div>
        </div>
    `;
}

function clearCosmicHeaderButtons() {
    ['cosOrreryCopyBtn', 'cosHeaderCopyBtn', 'cosHeaderLedgerBtn', 'cosHeaderIgnoreBtn'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
}

function renderCosmicEventsTabData() {
    const data = window.explorerRecordsCache;
    const tbody = document.getElementById('cosEventsTbody');
    const tableWrap = document.getElementById('cosEventsTableWrap');
    const cntEl = document.getElementById('cosListCount');
    const kpiStrip = document.getElementById('cosmicKpiStrip');
    const ignBtn = document.getElementById('cosIgnoredTabBtn');
    if (!tbody || !data || !data.ok) return;

    const prevScroll = tableWrap ? tableWrap.scrollTop : 0;
    syncCosmicGridForOrreryVisibility();

    const allEvents = Array.isArray(data.cosmicEvents) ? data.cosmicEvents : [];
    const ignoredCount = getIgnoredCosmicCount(allEvents);
    const activeEvents = allEvents.filter(e => !isCosmicEventIgnored(e.id));

    if (ignBtn) {
        ignBtn.innerText = `IGNORED (${ignoredCount})`;
        ignBtn.style.display = (ignoredCount > 0 || window.recordsCosmicFilter === 'ignored') ? '' : 'none';
    }

    const colCnt = activeEvents.filter(e => e.category === 'COLLISION').length;
    const cpCnt = activeEvents.filter(e => e.category === 'CLOSE_PASS').length;
    const rgCnt = activeEvents.filter(e => e.category === 'RING_GRAZER').length;
    const foCnt = activeEvents.filter(e => e.category === 'FAST_ORBIT').length;

    if (kpiStrip) {
        kpiStrip.innerHTML = `
            <div class="mini-kpi-box"><div class="mini-kpi-label">ACTIVE EVENTS</div><div class="mini-kpi-val" style="color:var(--ed-highlight);">${activeEvents.length}</div></div>
            <div class="mini-kpi-box"><div class="mini-kpi-label">COLLISIONS</div><div class="mini-kpi-val" style="color:var(--ed-red);">${colCnt}</div></div>
            <div class="mini-kpi-box"><div class="mini-kpi-label">CLOSE-PASSES</div><div class="mini-kpi-val" style="color:var(--ed-orange);">${cpCnt}</div></div>
            <div class="mini-kpi-box"><div class="mini-kpi-label">RING-GRAZERS</div><div class="mini-kpi-val" style="color:var(--ed-warning);">${rgCnt}</div></div>
            <div class="mini-kpi-box"><div class="mini-kpi-label">FAST ORBITS</div><div class="mini-kpi-val" style="color:var(--ed-highlight);">${foCnt}</div></div>
            <div class="mini-kpi-box"><div class="mini-kpi-label">NEXT ARRIVAL / LIVE</div><div id="cosNextArrivalKpi" class="mini-kpi-val" style="color:var(--ed-green);">---</div></div>
        `;
    }

    const filter = window.recordsCosmicFilter || 'all';
    const isIgnoredTab = filter === 'ignored';

    const filtered = (isIgnoredTab ? allEvents.filter(e => isCosmicEventIgnored(e.id)) : activeEvents).filter(ev => {
        if (isIgnoredTab || filter === 'all') return true;
        if (filter === 'collisions') return ev.category === 'COLLISION';
        if (filter === 'closepass') return ev.category === 'CLOSE_PASS';
        if (filter === 'rings') return ev.category === 'RING_GRAZER';
        if (filter === 'fast') return ev.category === 'FAST_ORBIT';
        return true;
    });

    const nowMs = Date.now();
    filtered.sort((a, b) => {
        const sa = resolveCosmicTimerPhase(a, nowMs);
        const sb = resolveCosmicTimerPhase(b, nowMs);
        const rank = (p) => (p === 'CURRENT' ? 0 : (p === 'PEAK' ? 1 : (p === 'ARRIVE' ? 2 : 3)));
        if (rank(sa.phase) !== rank(sb.phase)) return rank(sa.phase) - rank(sb.phase);
        if (a.priority !== b.priority) return a.priority - b.priority;
        return (sa.peakMs || Number.MAX_SAFE_INTEGER) - (sb.peakMs || Number.MAX_SAFE_INTEGER);
    });

    if (cntEl) cntEl.innerText = `(${filtered.length})`;

    const filterLabels = {
        all: 'ALL',
        collisions: 'COLLISIONS',
        closepass: 'CLOSE-PASS',
        rings: 'RING-GRAZERS',
        fast: 'FAST ORBITS',
        ignored: 'IGNORED'
    };

    if (filtered.length === 0) {
        // BUG-051: Clear stale context & header action buttons when filter has no events
        window.cosmicSelectedEventId = null;
        window._cosmicActiveContext = null;
        clearCosmicHeaderButtons();
        const badge = document.getElementById('cosTelemetryBadge');
        if (badge) { badge.className = 'ed-badge info'; badge.innerText = 'NO SELECTION'; }
        const orrBadge = document.getElementById('cosOrreryBadge');
        if (orrBadge) orrBadge.innerText = 'NO EVENT';

        const hint = isIgnoredTab
            ? 'No ignored cosmic events.'
            : (activeEvents.length === 0
                ? 'No verified 3D collisions, close-passes, ring-piercers or ultra-fast orbits detected in your archive yet.'
                : `No active cosmic events match filter "${filterLabels[filter] || filter.toUpperCase()}".`);
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:26px; color:#7789a0; font-style:italic;">${hint}</td></tr>`;
        const pane = document.getElementById('cosTelemetryPane');
        if (pane) {
            pane.innerHTML = `<div style="color:#7789a0; text-align:center; padding:28px 14px; font-style:italic; font-size:13px;">${hint}</div>`;
        }
        ensureCosmicV2Ticker();
        tickCosmicEventsV2();
        return;
    }

    if (!window.cosmicSelectedEventId || !filtered.some(e => e.id === window.cosmicSelectedEventId)) {
        window.cosmicSelectedEventId = filtered[0].id;
    }

    const restoreBarHtml = isIgnoredTab && filtered.length > 1
        ? `<tr><td colspan="4" style="padding:6px 8px; background:rgba(0,0,0,0.45); text-align:right;">
               <button type="button" class="btn btn-outline btn-small" onclick="restoreAllIgnoredCosmicEvents()">↺ RESTORE ALL (${filtered.length})</button>
           </td></tr>`
        : '';

    tbody.innerHTML = restoreBarHtml + filtered.map(ev => {
        const st = cosCatStyle(ev);
        const isSel = ev.id === window.cosmicSelectedEventId;
        const encSys = cosEncAttr(ev.systemName || '');
        const encId = cosEncAttr(ev.id || '');
        const encTitle = cosEncAttr(`${ev.systemName} — ${ev.pairLabel}`);
        const state = resolveCosmicTimerPhase(ev, nowMs);
        const disp = buildPhaseTimerDisplay(state, st.col);
        const distTxt = (ev.distSol !== null && ev.distSol !== undefined) ? `${Math.round(ev.distSol).toLocaleString()} LY` : '';
        const cycleTxt = cosFmtCycleShort(ev.cycleSec);

        const actionHtml = isIgnoredTab
            ? `<button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px; border-color:var(--ed-green); color:var(--ed-green);" onclick="event.stopPropagation(); restoreIgnoredCosmicEvent('${encId}')" title="Restore event to active list">↺ RESTORE</button>`
            : `<div style="display:inline-flex; gap:4px; align-items:center;">
                   <button type="button" class="btn btn-outline btn-small" style="${cosCopyStyle()}" onclick="event.stopPropagation(); expCopySystemName('${encSys}', this)" title="Copy system name">${cosIcon('copy', '', 'margin-right:0;')}<span>COPY</span></button>
                   <button type="button" class="btn btn-danger btn-small" style="padding:2px 6px; font-size:10px;" onclick="event.stopPropagation(); requestIgnoreCosmicEvent('${encId}','${encTitle}')" title="Ignore / hide this cosmic event">✕</button>
               </div>`;

        return `
            <tr class="exp-row ${isSel ? 'selected' : ''}" onclick="selectCosmicEventRow('${encId}')" title="${cosEsc(ev.title)} — ${cosEsc(ev.detail)}">
                <td>
                    <span class="exp-sig-pill" style="color:${st.col};">${st.label}</span>
                    ${ev.landable ? `<span style="color:var(--ed-green); margin-left:4px;" title="Landable observation world available">${cosIcon('land')}</span>` : ''}
                </td>
                <td class="wrap-cell">
                    <div style="color:#fff; font-weight:bold;">
                        ${ev.starClass && typeof expRenderStarSquare === 'function' ? expRenderStarSquare(ev.starClass) : ''}${cosEsc(ev.systemName)}
                        <span style="color:var(--ed-highlight); font-weight:normal;">· ${cosEsc(ev.pairLabel)}</span>
                    </div>
                    <div style="font-size:10.5px; color:#8fa3bc;">${cosEsc(ev.detail)}${distTxt ? ` · ${distTxt}` : ''} · ${cosEsc(cycleTxt)}</div>
                </td>
                <td>
                    <div class="cosmic-phase-box" data-event-id="${cosEsc(ev.id)}" data-prev-phase="${state.phase}">
                        <div class="cosmic-phase-main" style="color:${disp.color}; font-weight:bold; font-family:monospace; font-size:12px;">${cosEsc(disp.mainText)}</div>
                        <div class="cosmic-phase-sub" style="font-size:10px; color:#8fa3bc; font-family:monospace;">${cosEsc(disp.subText)}</div>
                    </div>
                </td>
                <td class="num">${actionHtml}</td>
            </tr>
        `;
    }).join('');

    if (tableWrap) tableWrap.scrollTop = prevScroll;

    ensureCosmicV2Ticker();
    tickCosmicEventsV2();

    const activeEv = filtered.find(e => e.id === window.cosmicSelectedEventId) || filtered[0];
    if (activeEv) {
        loadCosmicEventTelemetryPanel(activeEv);
    }
}

function selectCosmicEventRow(encodedId) {
    const id = decodeURIComponent(encodedId || '');
    if (!id) return;
    window.cosmicSelectedEventId = id;
    renderCosmicEventsTabData();
}
window.selectCosmicEventRow = selectCosmicEventRow;

// =========================================================================
// RIGHT PANEL: EXPEDITION APPROACH GUIDE + 3D EVENT ORRERY SYNC
// =========================================================================
function updateCosmicEventOrrery(ev, sysDetail, state) {
    const mount = document.getElementById('cosOrreryMount');
    const badge = document.getElementById('cosOrreryBadge');
    if (!mount || typeof window.updateOrreryMount !== 'function' || !ev) return;

    if (badge) {
        badge.innerText = `— ${String(ev.systemName || '').toUpperCase()} · ${String(ev.pairLabel || '').toUpperCase()}`;
    }
    const orrCopy = document.getElementById('cosOrreryCopyBtn');
    if (orrCopy) {
        if (ev.systemName) {
            orrCopy.style.display = 'inline-flex';
            orrCopy.setAttribute('onclick', `expCopySystemName('${cosEncAttr(ev.systemName)}', this)`);
        } else {
            orrCopy.style.display = 'none';
        }
    }

    const bodies = (sysDetail && Array.isArray(sysDetail.bodies)) ? sysDetail.bodies : [];
    const byId = new Map();
    bodies.forEach(b => byId.set(b.bodyId, b));

    const highlightKeys = [];
    const evBodies = Array.isArray(ev.bodies) ? ev.bodies : [];
    evBodies.forEach(eb => {
        const fullB = byId.get(eb.bodyId) || bodies.find(x => x.name === eb.name || x.shortName === eb.shortName);
        if (fullB && typeof expBodyKey === 'function') {
            highlightKeys.push(expBodyKey(fullB));
        }
    });

    let focusKey = highlightKeys[0] || null;
    if (evBodies.length > 0) {
        const firstFull = byId.get(evBodies[0].bodyId);
        if (firstFull && firstFull.parentId !== null && firstFull.parentId !== undefined) {
            const parentObj = byId.get(firstFull.parentId);
            if (parentObj && typeof expBodyKey === 'function') {
                focusKey = expBodyKey(parentObj);
            }
        }
    }

    window.updateOrreryMount('cosOrreryMount', ev.systemName, bodies, {
        selectedKey: highlightKeys[0] || focusKey,
        focusKey,
        highlightKeys,
        peakTimeMs: (state && state.peakMs) ? state.peakMs : null,
        onSelectBody: (key) => {
            if (typeof window.selectOrreryBody === 'function') {
                window.selectOrreryBody('cosOrreryMount', key);
            }
        }
    });
}

async function loadCosmicEventTelemetryPanel(ev) {
    const pane = document.getElementById('cosTelemetryPane');
    const badge = document.getElementById('cosTelemetryBadge');
    if (!pane || !ev) return;

    const st = cosCatStyle(ev);
    if (badge) {
        badge.className = `ed-badge ${ev.category === 'COLLISION' ? 'danger' : (ev.category === 'FAST_ORBIT' ? 'info' : 'warn')}`;
        badge.innerText = st.label;
    }

    // BUG-046: Update ev reference with fresh timers even when the same event ID is already active
    if (window._cosmicActiveContext && window._cosmicActiveContext.ev && window._cosmicActiveContext.ev.id === ev.id) {
        window._cosmicActiveContext.ev = ev;
        renderCosmicTelemetryContent();
        return;
    }

    const reqSeq = (window._cosmicLoadReqSeq = (window._cosmicLoadReqSeq || 0) + 1);

    pane.innerHTML = `
        <div style="padding:28px 14px; text-align:center; font-family:monospace; color:var(--ed-highlight); letter-spacing:1.2px;">
            PREPARING EXPEDITION APPROACH BRIEFING...
        </div>
    `;

    let sysDetail = null;
    if (ev.systemName && typeof fetchSystemDetailForRecord === 'function') {
        sysDetail = await fetchSystemDetailForRecord(ev.systemName);
    }
    if (reqSeq !== window._cosmicLoadReqSeq) return;

    let matchedBody = null;
    if (sysDetail && typeof findRecordBodyInSystem === 'function') {
        matchedBody = findRecordBodyInSystem(sysDetail, ev.bodyName, ev.shortName);
    }

    window._cosmicActiveContext = { ev, sysDetail, matchedBody };
    renderCosmicTelemetryContent();
}

function renderCosmicTelemetryContent() {
    const pane = document.getElementById('cosTelemetryPane');
    const ctx = window._cosmicActiveContext;
    if (!pane || !ctx || !ctx.ev) return;

    const { ev, sysDetail, matchedBody } = ctx;
    const st = cosCatStyle(ev);
    const L = window.EDCodexLore || null;
    const encSys = cosEncAttr(ev.systemName || '');
    const encBody = cosEncAttr(ev.bodyName || ev.shortName || '');
    const encId = cosEncAttr(ev.id || '');
    const encTitle = cosEncAttr(`${ev.systemName} — ${ev.pairLabel}`);
    const isIgnored = isCosmicEventIgnored(ev.id);

    // BUG-047: Sync uniform header buttons (COVAS + COPY + LEDGER + IGNORE) on EXPEDITION APPROACH GUIDE
    const hdrCopy = document.getElementById('cosHeaderCopyBtn');
    if (hdrCopy) {
        hdrCopy.style.display = ev.systemName ? 'inline-flex' : 'none';
        hdrCopy.setAttribute('onclick', `expCopySystemName('${encSys}', this)`);
    }
    const hdrLedger = document.getElementById('cosHeaderLedgerBtn');
    if (hdrLedger) {
        hdrLedger.style.display = ev.systemName ? 'inline-flex' : 'none';
        hdrLedger.setAttribute('onclick', `openRecordSystemInLedger('${encSys}','${encBody}')`);
    }
    const hdrIgnore = document.getElementById('cosHeaderIgnoreBtn');
    if (hdrIgnore) {
        hdrIgnore.style.display = 'inline-flex';
        if (isIgnored) {
            hdrIgnore.className = 'btn btn-outline btn-small';
            hdrIgnore.style.borderColor = 'var(--ed-green)';
            hdrIgnore.style.color = 'var(--ed-green)';
            hdrIgnore.innerText = '↺ RESTORE';
            hdrIgnore.title = 'Restore event to active list';
            hdrIgnore.setAttribute('onclick', `restoreIgnoredCosmicEvent('${encId}')`);
        } else {
            hdrIgnore.className = 'btn btn-danger btn-small';
            hdrIgnore.style.borderColor = '';
            hdrIgnore.style.color = '';
            hdrIgnore.innerText = '✕ IGNORE';
            hdrIgnore.title = 'Ignore / hide this cosmic event';
            hdrIgnore.setAttribute('onclick', `requestIgnoreCosmicEvent('${encId}','${encTitle}')`);
        }
    }

    const state = resolveCosmicTimerPhase(ev, Date.now());
    const disp = buildPhaseTimerDisplay(state, st.col);
    const cycleTxt = cosFmtCycleShort(ev.cycleSec);
    const starSq = ev.starClass && typeof expRenderStarSquare === 'function' ? expRenderStarSquare(ev.starClass) : '';
    const guide = buildCosmicExpeditionGuide(ev, sysDetail);

    updateCosmicEventOrrery(ev, sysDetail, state);

    const sysBodies = (sysDetail && Array.isArray(sysDetail.bodies)) ? sysDetail.bodies : [];
    const findFullBody = (cand) => {
        if (!cand) return null;
        return sysBodies.find(x =>
            (cand.bodyId !== undefined && cand.bodyId !== null && Number(x.bodyId) === Number(cand.bodyId)) ||
            (cand.name && String(x.name || '').toLowerCase() === String(cand.name).toLowerCase()) ||
            (cand.shortName && String(x.shortName || '').toLowerCase() === String(cand.shortName).toLowerCase())
        ) || null;
    };
    const previewBody = matchedBody
        || findFullBody(guide.bestLanding)
        || findFullBody(guide.evBodies[0])
        || sysBodies.find(x => x && x.bodyType === 'Star')
        || guide.bestLanding
        || guide.evBodies[0]
        || (ev.starClass ? { bodyType: 'Star', starType: ev.starClass, name: ev.systemName } : null);
    const hostStarInfo = (previewBody && typeof expResolveHostStarTypes === 'function' && sysBodies.length > 0)
        ? expResolveHostStarTypes(previewBody, sysBodies)
        : { primary: ev.starClass || 'G', secondary: '' };
    const cosPreviewId = 'cosApproachBody3dPreview';
    const canUse3d = !!(previewBody && window.EDPlanetRenderer && typeof window.EDPlanetRenderer.mountBodyPreview === 'function');
    const visualHtml = canUse3d
        ? `<canvas id="${cosPreviewId}" width="92" height="84" title="${previewBody.bodyType === 'Star' ? '3D Stellar Preview' : '3D Planetary Preview — drag to orbit starlight phase'}" style="width:92px; height:84px; flex-shrink:0; border:1px solid rgba(0,209,255,0.28); background:#04070e; cursor:${previewBody.bodyType === 'Star' ? 'default' : 'grab'};"></canvas>`
        : ((L && typeof L.renderHoloVisualFrame === 'function')
            ? (matchedBody
                ? L.renderHoloVisualFrame('body', matchedBody, 68)
                : L.renderHoloVisualFrame('system', { starClass: ev.starClass, bodyCount: sysDetail?.bodies?.length || 6 }, 68))
            : '');

    const kpiBorderCol = state.phase === 'CURRENT'
        ? 'var(--ed-green)'
        : (state.phase === 'PEAK' ? 'var(--ed-red)' : st.col);

    const bodiesCardsHtml = guide.evBodies.length > 0
        ? `
            <div style="display:grid; grid-template-columns: repeat(${Math.min(2, guide.evBodies.length)}, 1fr); gap:8px; margin-bottom:10px;">
                ${guide.evBodies.map(b => {
                    const isBest = guide.bestLanding && guide.bestLanding.bodyId === b.bodyId;
                    const gravCol = b.gravityG >= 2.0 ? 'var(--ed-red)' : (b.gravityG >= 1.2 ? 'var(--ed-warning)' : 'var(--ed-green)');
                    return `
                        <div style="background:rgba(0,0,0,0.45); border:1px solid ${isBest ? 'var(--ed-green)' : 'var(--ed-border)'}; padding:7px 9px; font-family:monospace; font-size:11.5px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:4px;">
                                <span style="color:#fff; font-weight:bold;">${cosEsc(b.shortName || b.name)}</span>
                                ${isBest
                                    ? `<span class="ed-badge ok" style="font-size:9px; padding:1px 5px;">★ BEST LANDING</span>`
                                    : (b.landable
                                        ? `<span class="ed-badge info" style="font-size:9px; padding:1px 5px;">LANDABLE</span>`
                                        : `<span class="ed-badge warn" style="font-size:9px; padding:1px 5px;">NON-LANDABLE</span>`)}
                            </div>
                            <div style="color:#9bb0c9; font-size:11px; line-height:1.45;">
                                Gravity: <b style="color:${b.landable ? gravCol : '#d2dce8'};">${b.gravityG ? `${b.gravityG.toFixed(2)} G` : '—'}</b> · Temp: <b style="color:${b.tempK >= 500 ? 'var(--ed-red)' : '#fff'};">${b.tempK ? `${b.tempK} K` : '—'}</b><br>
                                Radius: <b style="color:#d2dce8;">${b.radiusKm ? `${Number(b.radiusKm).toLocaleString()} km` : '—'}</b> · Atmo: <span style="color:#c8d6e5;">${cosEsc(b.atmosphere || 'None')}</span>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        ` : '';

    const hazardsHtml = guide.hazards.length > 0
        ? `
            <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:10px;">
                ${guide.hazards.map(h => {
                    const col = h.sev === 'danger' ? 'var(--ed-red)' : (h.sev === 'warn' ? 'var(--ed-warning)' : 'var(--ed-highlight)');
                    const bg = h.sev === 'danger' ? 'rgba(255,51,51,0.08)' : (h.sev === 'warn' ? 'rgba(255,204,0,0.07)' : 'rgba(0,209,255,0.06)');
                    return `<div style="background:${bg}; border:1px solid var(--ed-border); border-left:3px solid ${col}; padding:6px 9px; font-family:monospace; font-size:11.5px; color:#e6eef8; line-height:1.4;">${cosEsc(h.text)}</div>`;
                }).join('')}
            </div>
        ` : '';

    const stepsHtml = guide.steps.map((stepTxt, idx) => `
        <div style="display:flex; gap:8px; align-items:flex-start; padding:4px 0; border-bottom:1px dashed rgba(255,255,255,0.06); font-size:12px; color:#d8e3f0; line-height:1.4;">
            <span style="color:var(--ed-highlight); font-weight:bold; font-family:monospace; flex-shrink:0;">0${idx + 1}.</span>
            <span>${cosEsc(stepTxt)}</span>
        </div>
    `).join('');

    pane.innerHTML = `
        <!-- EVENT HEADER -->
        <div style="display:flex; align-items:center; gap:12px; border-bottom:1px solid var(--ed-border); padding-bottom:10px; margin-bottom:10px;">
            ${visualHtml}
            <div style="min-width:0; flex:1;">
                <div style="font-size:10.5px; color:${st.col}; font-weight:bold; letter-spacing:1.5px; text-transform:uppercase;">${cosEsc(ev.title)}</div>
                <div style="font-size:16px; font-weight:bold; color:#fff; margin-top:2px; line-height:1.25;">
                    ${starSq}${cosEsc(ev.systemName)} <span style="color:var(--ed-highlight);">— ${cosEsc(ev.pairLabel)}</span>
                </div>
                <div style="font-family:monospace; font-size:11.5px; color:#9bb0c9; margin-top:3px;">
                    ${ev.distSol !== null && ev.distSol !== undefined ? `${Number(ev.distSol).toLocaleString()} LY from Sol` : 'Distance unknown'}
                    · ${cosEsc(cycleTxt)} · Active Window ~${guide.windowMin}m
                </div>
            </div>
        </div>

        <!-- 3-PHASE TIMING STRIP -->
        <div style="display:grid; grid-template-columns: 1.25fr 1fr 1fr; gap:8px; margin-bottom:10px;">
            <div class="mini-kpi-box cosmic-phase-box" data-event-id="${cosEsc(ev.id)}" data-prev-phase="${state.phase}" style="border-color:${kpiBorderCol};">
                <div class="mini-kpi-label">LIVE PHASE TIMER</div>
                <div class="cosmic-phase-main" style="font-size:13.5px; font-weight:bold; color:${disp.color}; font-family:monospace; margin-top:2px;">${cosEsc(disp.mainText)}</div>
                <div class="cosmic-phase-sub" style="font-size:10px; color:#8fa3bc; font-family:monospace; margin-top:2px;">${cosEsc(disp.subText)}</div>
            </div>
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">ARRIVE ON SITE BY</div>
                <div style="font-size:11.5px; font-weight:bold; color:var(--ed-highlight); margin-top:3px; font-family:monospace;">
                    ${state.arriveByMs ? cosEsc(cosFmtInGameDateTime(state.arriveByMs)) : '---'}
                </div>
                <div style="font-size:10px; color:#8fa3bc; font-family:monospace; margin-top:2px;">${guide.marginMin}m arrival margin</div>
            </div>
            <div class="mini-kpi-box">
                <div class="mini-kpi-label">EXACT PEAK / WINDOW</div>
                <div style="font-size:11.5px; font-weight:bold; color:#fff; margin-top:3px; font-family:monospace;">
                    ${state.peakMs ? cosEsc(cosFmtInGameDateTime(state.peakMs)) : '---'}
                </div>
                <div style="font-size:10px; color:#8fa3bc; font-family:monospace; margin-top:2px;">Stays live ~${guide.windowMin}m</div>
            </div>
        </div>

        <!-- EVENT SUMMARY -->
        <div style="background:rgba(0, 209, 255, 0.05); border:1px solid var(--ed-border); border-left:3px solid ${st.col}; padding:8px 10px; margin-bottom:10px;">
            <div style="font-size:10px; color:${st.col}; font-weight:bold; letter-spacing:1.3px; font-family:monospace; margin-bottom:3px;">EVENT DYNAMICS</div>
            <div style="font-size:12.5px; color:#e6eef8; line-height:1.45;">${cosEsc(guide.eventSummary)}</div>
        </div>

        <!-- WHERE TO LAND / OBSERVE -->
        <div style="background:rgba(0, 255, 102, 0.045); border:1px solid var(--ed-border); border-left:3px solid ${guide.bestLanding ? 'var(--ed-green)' : 'var(--ed-highlight)'}; padding:8px 10px; margin-bottom:10px;">
            <div style="font-size:10.5px; color:${guide.bestLanding ? 'var(--ed-green)' : 'var(--ed-highlight)'}; font-weight:bold; letter-spacing:1.3px; font-family:monospace; margin-bottom:3px;">
                ${guide.bestLanding ? cosIcon('land', '', 'margin-right:4px;') : cosIcon('ship', '', 'margin-right:4px;')}${cosEsc(guide.landingTitle)}
            </div>
            <div style="font-size:12px; color:#d8e8df; line-height:1.45;">${cosEsc(guide.landingAdvice)}</div>
        </div>

        <!-- INVOLVED BODIES PHYSICAL COMPARISON -->
        ${bodiesCardsHtml}

        <!-- SAFETY & HAZARD CHECKS -->
        ${hazardsHtml}

        <!-- APPROACH CHECKLIST -->
        <div style="background:rgba(0,0,0,0.42); border:1px solid var(--ed-border); padding:9px 11px;">
            <div style="font-size:10.5px; font-weight:bold; letter-spacing:1.4px; color:var(--ed-orange); font-family:monospace; margin-bottom:6px;">
                EXPEDITION APPROACH CHECKLIST
            </div>
            <div>${stepsHtml}</div>
        </div>
    `;

    if (canUse3d) {
        window.EDPlanetRenderer.mountBodyPreview(cosPreviewId, previewBody, {
            hostStarType: hostStarInfo.primary,
            secondaryStarType: hostStarInfo.secondary,
            systemName: ev.systemName || ''
        });
    }

    tickCosmicEventsV2();
}

// =========================================================================
// TACTICAL COVAS BRIEFING
// =========================================================================
function speakSelectedCosmicEventBriefing() {
    const ctx = window._cosmicActiveContext;
    if (!ctx || !ctx.ev || typeof window.covasSpeakNow !== 'function') return;

    const { ev, sysDetail } = ctx;
    const guide = buildCosmicExpeditionGuide(ev, sysDetail);
    const state = resolveCosmicTimerPhase(ev, Date.now());
    const parts = [];

    parts.push(`Commander, cosmic event briefing for system ${ev.systemName}. ${guide.speechEvent}`);

    if (state.phase === 'CURRENT') {
        parts.push(`This event is currently active, with approximately ${cosFmtDurationSpeech(state.remSec)} remaining in the primary window.`);
    } else if (state.phase === 'PEAK') {
        parts.push(`Arrival window is open now. Peak encounter occurs in ${cosFmtDurationSpeech(state.remSec)}.`);
    } else if (state.phase === 'ARRIVE') {
        parts.push(`Arrive on site within ${cosFmtDurationSpeech(state.remSec)}, which gives a ${guide.marginMin} minute margin before peak.`);
    }

    if (guide.speechLanding) {
        parts.push(guide.speechLanding);
    }
    if (guide.speechSafety) {
        parts.push(guide.speechSafety);
    }

    window.covasSpeakNow(parts.join(' '), ev.severity === 'danger' ? 'warn' : 'info');
}
window.speakSelectedCosmicEventBriefing = speakSelectedCosmicEventBriefing;

// =========================================================================
// CLEAN MODULAR HOOKS INTO EXPLORER & RECORDS
// =========================================================================
(function initCosmicEventsTabHooks() {
    if (window._edCosmicTabHooked) return;
    window._edCosmicTabHooked = true;

    const origSetMode = window.setExplorerMainMode;
    window.setExplorerMainMode = function(mode) {
        if (mode === 'cosmic') {
            if (window.explorerMainMode === 'cosmic' && document.getElementById('explorerCosmicGrid')) return;
            window.explorerMainMode = 'cosmic';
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
        if (window.explorerMainMode === 'cosmic' && content) {
            if (typeof window.renderExplorerSubNavBar === 'function') {
                window.renderExplorerSubNavBar('cosmic');
            }
            content.innerHTML = buildCosmicEventsTabHtml();
            if (typeof initPageLayout === 'function') initPageLayout('explorerCosmicGrid');
            if (typeof applyActivePageWidgetVisibility === 'function') applyActivePageWidgetVisibility();
            syncCosmicGridForOrreryVisibility();
            if (window.explorerRecordsCache) {
                renderCosmicEventsTabData();
            }
            if (typeof fetchExplorerRecords === 'function') {
                fetchExplorerRecords(false).then(() => {
                    if (window.explorerMainMode === 'cosmic' && document.getElementById('explorerCosmicGrid')) {
                        renderCosmicEventsTabData();
                    }
                });
            }
            return;
        }
        if (typeof origRender === 'function') origRender(content);
    };

    const origUpdate = window.updateExplorerLiveUI;
    window.updateExplorerLiveUI = function(explorer) {
        if (window.explorerMainMode === 'cosmic') {
            if (explorer) window.latestExplorerData = explorer;
            const liveData = explorer || window.latestExplorerData;
            if (liveData && document.getElementById('explorerCosmicGrid')) {
                const stats = liveData.historyStats || {};
                const histEl = document.getElementById('expHistoryMeta');
                if (histEl) histEl.innerText = `Indexed: ${Number(stats.totalSystems || 0).toLocaleString()} systems (${Number(stats.totalFiles || 0)} journals)`;
                if (Number(liveData.ledgerVersion || 0) !== window.explorerRecordsVersion && typeof fetchExplorerRecords === 'function') {
                    fetchExplorerRecords(true).then(() => {
                        if (window.explorerMainMode === 'cosmic' && document.getElementById('explorerCosmicGrid')) {
                            renderCosmicEventsTabData();
                        }
                    });
                }
            }
            return;
        }
        if (typeof origUpdate === 'function') origUpdate(explorer);
    };

    if (typeof window.applyActivePageWidgetVisibility === 'function' && !window._edCosmicOrreryVisHooked) {
        const _origCosVis = window.applyActivePageWidgetVisibility;
        window.applyActivePageWidgetVisibility = function(options) {
            _origCosVis(options);
            syncCosmicGridForOrreryVisibility();
        };
        window._edCosmicOrreryVisHooked = true;
    }
})();
