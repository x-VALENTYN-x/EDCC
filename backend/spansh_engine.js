// backend/spansh_engine.js
// Spansh API Proxy (System Autocomplete, Neutron Plotter, Galaxy Plotter, Job Results)
// + Background Windows Clipboard Writer (works even when Elite Dangerous has foreground focus)

const https = require('https');
const { spawn } = require('child_process');

const SPANSH_HOST = 'spansh.co.uk';
const USER_AGENT = 'ED-Command-Center/1.0 (+local-desktop)';
const REQUEST_TIMEOUT_MS = 22000;

function spanshRequest(method, apiPath, formParams = null) {
    return new Promise((resolve, reject) => {
        let bodyStr = '';
        const headers = {
            'User-Agent': USER_AGENT,
            'Accept': 'application/json'
        };

        if (method === 'POST' && formParams && typeof formParams === 'object') {
            const usp = new URLSearchParams();
            Object.entries(formParams).forEach(([k, v]) => {
                if (v === undefined || v === null || v === '') return;
                usp.append(k, String(v));
            });
            bodyStr = usp.toString();
            headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=utf-8';
            headers['Content-Length'] = Buffer.byteLength(bodyStr);
        }

        const req = https.request({
            hostname: SPANSH_HOST,
            port: 443,
            path: apiPath,
            method,
            headers,
            timeout: REQUEST_TIMEOUT_MS
        }, (res) => {
            let chunks = '';
            res.setEncoding('utf8');
            res.on('data', (d) => { chunks += d; });
            res.on('end', () => {
                let parsed = null;
                try {
                    parsed = chunks ? JSON.parse(chunks) : {};
                } catch (e) {
                    return reject(new Error(`Invalid JSON from Spansh (HTTP ${res.statusCode})`));
                }
                if (res.statusCode >= 400) {
                    const errMsg = (parsed && (parsed.error || parsed.message)) || `Spansh HTTP ${res.statusCode}`;
                    return reject(new Error(errMsg));
                }
                resolve({ statusCode: res.statusCode, data: parsed });
            });
        });

        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Spansh request timed out'));
        });
        req.on('error', (err) => reject(err));

        if (bodyStr) req.write(bodyStr);
        req.end();
    });
}

// 1. Live System Name Autocomplete
async function searchSpanshSystems(query) {
    const q = String(query || '').trim();
    if (q.length < 2) return [];
    const { data } = await spanshRequest('GET', `/api/systems?q=${encodeURIComponent(q)}`);
    if (Array.isArray(data)) return data.slice(0, 15);
    if (data && Array.isArray(data.values)) return data.values.slice(0, 15);
    return [];
}

// 2. Submit Neutron Plotter Route (/api/route)
async function submitNeutronRoute(payload) {
    const from = String(payload.from || '').trim();
    const to = String(payload.to || '').trim();
    const range = Number(payload.range || 0);
    const efficiency = Math.max(1, Math.min(100, Math.round(Number(payload.efficiency || 60))));
    const superchargeMul = Number(payload.superchargeMultiplier || 4);

    if (!from || !to) throw new Error('Start and destination systems are required.');
    if (!(range > 1 && range <= 500)) throw new Error('Jump range must be between 1 and 500 LY.');

    const form = {
        from,
        to,
        range: range.toFixed(2),
        efficiency: String(efficiency)
    };
    if (superchargeMul && superchargeMul !== 4) {
        form.supercharge_multiplier = String(superchargeMul);
    }

    const { data } = await spanshRequest('POST', '/api/route', form);
    if (!data || !data.job) {
        throw new Error((data && data.error) || 'Spansh did not return a job ID.');
    }
    return { ok: true, mode: 'neutron', job: data.job };
}

// 3. Submit Galaxy Plotter Route (/api/generic/route)
async function submitGalaxyRoute(payload) {
    const source = String(payload.from || payload.source || '').trim();
    const destination = String(payload.to || payload.destination || '').trim();
    if (!source || !destination) throw new Error('Start and destination systems are required.');

    const form = {
        source,
        destination,
        is_supercharged: payload.isSupercharged ? '1' : '0',
        use_supercharge: payload.useSupercharge === false ? '0' : '1',
        use_injections: payload.useInjections ? '1' : '0',
        exclude_secondary: payload.excludeSecondary ? '1' : '0',
        refuel_every_scoopable: payload.refuelEveryScoopable ? '1' : '0',
        algorithm: String(payload.algorithm || 'optimistic'),
        cargo: String(Math.max(0, Math.round(Number(payload.cargo || 0)))),
        supercharge_multiplier: String(Number(payload.superchargeMultiplier || 4)),
        fuel_power: String(Number(payload.fuelPower || 2.45)),
        fuel_multiplier: String(Number(payload.fuelMultiplier || 0.012)),
        optimal_mass: String(Number(payload.optimalMass || 1050)),
        base_mass: String(Number(payload.baseMass || 320)),
        tank_size: String(Number(payload.tankSize || 32)),
        internal_tank_size: String(Number(payload.internalTankSize || 0.5)),
        max_fuel_per_jump: String(Number(payload.maxFuelPerJump || 5.0)),
        range_boost: String(Number(payload.rangeBoost || 0))
    };

    const { data } = await spanshRequest('POST', '/api/generic/route', form);
    if (!data || !data.job) {
        throw new Error((data && data.error) || 'Spansh Galaxy Plotter did not return a job ID.');
    }
    return { ok: true, mode: 'galaxy', job: data.job };
}

// 4. Normalize Neutron or Galaxy Route Result into Unified Schema
function normalizeSpanshResult(rawResult, modeHint = '') {
    if (!rawResult || typeof rawResult !== 'object') return null;

    // Galaxy Plotter returns result.jumps[]
    if (Array.isArray(rawResult.jumps)) {
        const rawJumps = rawResult.jumps;
        const from = String(rawResult.source || (rawJumps[0] && rawJumps[0].name) || '');
        const to = String(rawResult.destination || (rawJumps[rawJumps.length - 1] && rawJumps[rawJumps.length - 1].name) || '');

        let totalDist = 0;
        const jumps = [];
        for (let i = 0; i < rawJumps.length; i++) {
            const j = rawJumps[i] || {};
            const sysName = String(j.name || '').trim();
            // Skip origin row at index 0 (distance === 0 and matches source)
            if (i === 0 && sysName.toLowerCase() === from.toLowerCase() && Number(j.distance || 0) === 0) {
                continue;
            }
            const dist = Number(j.distance || 0);
            totalDist += dist;
            jumps.push({
                index: jumps.length + 1,
                system: sysName,
                distanceLy: Number(dist.toFixed(2)),
                distanceLeftLy: 0,
                jumpsSegment: 1,
                isNeutron: !!j.has_neutron,
                mustRefuel: !!j.must_refuel,
                hasScoopable: !!j.is_scoopable,
                fuelInTank: j.fuel_in_tank !== undefined ? Number(Number(j.fuel_in_tank).toFixed(2)) : null,
                fuelUsed: j.fuel_used !== undefined ? Number(Number(j.fuel_used).toFixed(2)) : null,
                x: j.x ?? null,
                y: j.y ?? null,
                z: j.z ?? null,
                id64: j.id64 ?? null
            });
        }

        // Compute remaining distance backwards
        let rem = 0;
        for (let i = jumps.length - 1; i >= 0; i--) {
            jumps[i].distanceLeftLy = Number(rem.toFixed(1));
            rem += jumps[i].distanceLy;
        }

        return {
            mode: 'galaxy',
            from,
            to,
            totalDistanceLy: Number(totalDist.toFixed(1)),
            totalJumps: jumps.length,
            waypointCount: jumps.length,
            neutronCount: jumps.filter(x => x.isNeutron).length,
            refuelCount: jumps.filter(x => x.mustRefuel).length,
            jumps
        };
    }

    // Neutron Plotter returns result.system_jumps[]
    if (Array.isArray(rawResult.system_jumps)) {
        const rawJumps = rawResult.system_jumps;
        const from = String(rawResult.source_system || (rawJumps[0] && rawJumps[0].system) || '');
        const to = String(rawResult.destination_system || (rawJumps[rawJumps.length - 1] && rawJumps[rawJumps.length - 1].system) || '');

        const jumps = [];
        let totalEstJumps = 0;
        for (let i = 0; i < rawJumps.length; i++) {
            const j = rawJumps[i] || {};
            const sysName = String(j.system || '').trim();
            // Skip origin row at index 0
            if (i === 0 && sysName.toLowerCase() === from.toLowerCase() && Number(j.jumps || 0) === 0) {
                continue;
            }
            const segJumps = Math.max(1, Number(j.jumps || 1));
            totalEstJumps += segJumps;
            jumps.push({
                index: jumps.length + 1,
                system: sysName,
                distanceLy: Number(Number(j.distance_jumped || 0).toFixed(2)),
                distanceLeftLy: Number(Number(j.distance_left || 0).toFixed(1)),
                jumpsSegment: segJumps,
                isNeutron: !!j.neutron_star,
                mustRefuel: false,
                hasScoopable: false,
                fuelInTank: null,
                fuelUsed: null,
                x: j.x ?? null,
                y: j.y ?? null,
                z: j.z ?? null,
                id64: j.id64 ?? null
            });
        }

        const totalDist = Number(rawResult.distance || jumps.reduce((s, x) => s + x.distanceLy, 0));
        return {
            mode: modeHint || 'neutron',
            from,
            to,
            totalDistanceLy: Number(totalDist.toFixed(1)),
            totalJumps: Number(rawResult.total_jumps || totalEstJumps),
            waypointCount: jumps.length,
            neutronCount: jumps.filter(x => x.isNeutron).length,
            refuelCount: 0,
            jumps
        };
    }

    return null;
}

// 5. Poll Job Result (/api/results/:job)
async function pollSpanshJob(jobId, modeHint = '') {
    const cleanJob = String(jobId || '').trim();
    if (!/^[A-Za-z0-9_-]{6,80}$/.test(cleanJob)) {
        throw new Error('Invalid Spansh job ID');
    }
    const { data } = await spanshRequest('GET', `/api/results/${encodeURIComponent(cleanJob)}`);
    if (!data) throw new Error('Empty response from Spansh');

    if (data.status === 'queued') {
        return { ok: true, status: 'queued', job: cleanJob };
    }
    if (data.error) {
        return { ok: false, status: 'error', error: String(data.error) };
    }
    if (data.status === 'ok' && data.result) {
        const normalized = normalizeSpanshResult(data.result, modeHint);
        if (!normalized) {
            return { ok: false, status: 'error', error: 'Unrecognized route format from Spansh' };
        }
        return { ok: true, status: 'ok', job: cleanJob, route: normalized };
    }
    return { ok: true, status: String(data.status || 'queued'), job: cleanJob };
}

// 6. Background Windows Clipboard Writer (works reliably while Elite Dangerous is focused)
function writeSystemClipboard(text, callback) {
    const clean = String(text ?? '');
    if (!clean) {
        if (typeof callback === 'function') callback(new Error('Empty clipboard text'));
        return;
    }

    let settled = false;
    const done = (err) => {
        if (settled) return;
        settled = true;
        if (typeof callback === 'function') callback(err || null);
    };

    try {
        // PowerShell Set-Clipboard via stdin handles full UTF-8 and quotes safely without shell escaping issues
        const ps = spawn('powershell.exe', [
            '-NoProfile',
            '-NonInteractive',
            '-Sta',
            '-Command',
            '[Console]::InputEncoding = [System.Text.Encoding]::UTF8; $t = [Console]::In.ReadToEnd(); Set-Clipboard -Value $t'
        ], { windowsHide: true });

        const timer = setTimeout(() => {
            try { ps.kill(); } catch (e) {}
            done(new Error('Clipboard timeout'));
        }, 4000);

        ps.on('error', () => {
            clearTimeout(timer);
            // Fallback to clip.exe
            try {
                const clip = spawn('clip.exe', [], { windowsHide: true });
                clip.on('error', (err2) => done(err2));
                clip.on('close', (code) => done(code === 0 ? null : new Error(`clip.exe exit ${code}`)));
                clip.stdin.end(clean, 'utf8');
            } catch (err3) {
                done(err3);
            }
        });

        ps.on('close', (code) => {
            clearTimeout(timer);
            if (code === 0) {
                done(null);
            } else {
                try {
                    const clip = spawn('clip.exe', [], { windowsHide: true });
                    clip.on('error', (err2) => done(err2));
                    clip.on('close', (c2) => done(c2 === 0 ? null : new Error(`Clipboard exit ${c2}`)));
                    clip.stdin.end(clean, 'utf8');
                } catch (err3) {
                    done(err3);
                }
            }
        });

        ps.stdin.end(clean, 'utf8');
    } catch (e) {
        done(e);
    }
}

module.exports = {
    searchSpanshSystems,
    submitNeutronRoute,
    submitGalaxyRoute,
    pollSpanshJob,
    writeSystemClipboard
};
