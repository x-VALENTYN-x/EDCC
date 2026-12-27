// js/settings.js
// Theme Engine (Pilots Federation, Major Powers & Powerplay 2.0 in-game colors — 3 subthemes each) + Brightness + 10 Background Patterns
// Etappe 2A: Legacy COVAS 1.0 engine & UI removed — cleanly delegates COVAS tab to COVAS 4.0 (covas.js) (BUG-016)
// Ronde 2 Audit (BUG-042): Eliminated 3x redundant startup saveSettings() calls via persist flag
// CC-30: Added SYSTEM tab with Shutdown Sequence settings (Full / Fast / Off, Power-Down Tone, COVAS Farewell & Safe Preview)
// CC-18: Added UPLINK tab (EDDN / EDSM / Inara silent background uplink, Anti-Snipe Vault, GET API KEY links & live error display)

function hexToRgba(hex, alpha) {
  const clean = String(hex || '#0b0f19').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function makeSub(id, name, accent, highlight, bg, panel, border, text = '#b8c4d4') {
  return {
    id,
    name,
    vars: {
      '--ed-bg': bg,
      '--ed-dark': bg,
      '--ed-panel': panel,
      '--ed-panel-bg': hexToRgba(panel, 0.72),
      '--ed-hud-bg': hexToRgba(bg, 0.93),
      '--ed-orange': accent,
      '--ed-highlight': highlight,
      '--ed-text': text,
      '--ed-border': border,
      '--ed-green': '#00ff66',
      '--ed-red': '#ff3b3b',
      '--ed-warning': '#ffcc00'
    }
  };
}

const ED_BG_PATTERNS = [
  { id: 'solid', label: 'Solid' },
  { id: 'dots', label: 'Dots' },
  { id: 'grid', label: 'Grid' },
  { id: 'scanlines', label: 'Scanlines' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'hex', label: 'Hex Mesh' },
  { id: 'starfield', label: 'Starfield' },
  { id: 'radar', label: 'Radar' },
  { id: 'circuit', label: 'Circuit' },
  { id: 'nebula', label: 'Nebula' }
];

const ED_THEMES = {
  // --- STANDARD ---
  pilots_federation: {
    name: 'Pilots Federation',
    category: 'standard',
    groupLabel: 'STANDARD',
    subthemes: [
      makeSub('classic', 'Classic Cockpit', '#ff7100', '#00d1ff', '#0b0f19', '#141d2e', '#2a3c5a'),
      makeSub('stealth', 'Carbon Stealth', '#e67e22', '#4cc9f0', '#080a0e', '#12161f', '#262f40'),
      makeSub('elite_gold', 'Elite Prestige', '#e5ad15', '#38bdf8', '#0c0b09', '#1c1812', '#473c26', '#d6cbb8')
    ]
  },

  // --- MAJOR POWERS ---
  federation: {
    name: 'Federation',
    category: 'major',
    groupLabel: 'MAJOR POWER',
    subthemes: [
      makeSub('navy', 'Federal Navy', '#e63946', '#4da6ff', '#0c0a0f', '#1a1521', '#422733', '#c8c4d1'),
      makeSub('core_dynamics', 'Core Dynamics', '#d62839', '#8ecae6', '#0a0b0e', '#171921', '#3b262d'),
      makeSub('sol_command', 'Sol Command', '#2d8cff', '#ff595e', '#080d17', '#111b2e', '#243c63')
    ]
  },
  empire: {
    name: 'Empire',
    category: 'major',
    groupLabel: 'MAJOR POWER',
    subthemes: [
      makeSub('gutamaya', 'Gutamaya Bask', '#38b6ff', '#f4c95d', '#080d18', '#101b30', '#233b66', '#d2dff0'),
      makeSub('achenar_gold', 'Achenar Gold', '#d9a520', '#7bdff2', '#0b0c12', '#171a26', '#3d3624', '#dbd5c5'),
      makeSub('imperial_guard', 'Imperial Guard', '#cddbe8', '#22a6f2', '#0a0e14', '#141c29', '#2b3e59', '#c7d5e5')
    ]
  },
  alliance: {
    name: 'Alliance',
    category: 'major',
    groupLabel: 'MAJOR POWER',
    subthemes: [
      makeSub('alioth', 'Alioth Standard', '#28b463', '#52e59b', '#08120d', '#10241a', '#214d36', '#c2dbc9'),
      makeSub('lakon', 'Lakon Industrial', '#6abf87', '#e59852', '#0d100d', '#192119', '#344734', '#cdd4c9'),
      makeSub('defender', 'AX Defender', '#00d26a', '#38bdf8', '#070f0e', '#0e1f1d', '#1d4742')
    ]
  },
  independent: {
    name: 'Independent',
    category: 'major',
    groupLabel: 'MAJOR POWER',
    subthemes: [
      makeSub('frontier', 'Frontier Drift', '#e6951a', '#2dd4bf', '#0c0f12', '#171e24', '#33414d'),
      makeSub('free_trader', 'Free Trader', '#d97757', '#60a5fa', '#0e0d0d', '#1e1b1b', '#423838', '#d4c9c5'),
      makeSub('deep_space', 'Deep Space', '#cbd5e1', '#38bdf8', '#07090d', '#11161f', '#283345')
    ]
  },

  // --- POWERPLAY 2.0: EMPIRE ---
  aisling_duval: {
    name: 'Aisling Duval',
    category: 'powerplay',
    groupLabel: 'EMPIRE POWER',
    subthemes: [
      makeSub('cubeo', 'Cubeo Sky Blue', '#14a8ff', '#7dd3fc', '#060c17', '#0e1b30', '#1d3e66', '#cde3f7'),
      makeSub('prismatic', 'Prismatic Ice', '#38bdf8', '#bae6fd', '#060c14', '#0d1929', '#1b3a5c', '#d5ebf7'),
      makeSub('sapphire', 'Imperial Azure', '#0284c7', '#67e8f9', '#070a14', '#10182b', '#22385e', '#c9dbf0')
    ]
  },
  arissa_lavigny_duval: {
    name: 'Arissa Lavigny-Duval',
    category: 'powerplay',
    groupLabel: 'EMPIRE POWER',
    subthemes: [
      makeSub('kamadhenu', 'Kamadhenu Violet', '#8b5cf6', '#38bdf8', '#0c0814', '#181129', '#38265c', '#d6cbe8'),
      makeSub('shield_justice', 'Shield of Justice', '#a78bfa', '#eab308', '#0b0812', '#171024', '#3f2b5e', '#dcd2eb'),
      makeSub('amethyst', 'Imperial Amethyst', '#7c3aed', '#c084fc', '#09070f', '#140e24', '#342057', '#d1c4e3')
    ]
  },
  denton_patreus: {
    name: 'Denton Patreus',
    category: 'powerplay',
    groupLabel: 'EMPIRE POWER',
    subthemes: [
      makeSub('eotienses', 'Eotienses Cyan', '#00bcd4', '#67e8f9', '#061114', '#0d2229', '#1b4a57', '#c5e3e8'),
      makeSub('admiral', 'Admiral Teal', '#06b6d4', '#94a3b8', '#080e12', '#111d24', '#233f4d'),
      makeSub('plasma', 'Plasma Fleet', '#22d3ee', '#f97316', '#060f14', '#0e1f29', '#1d4052')
    ]
  },
  zemina_torval: {
    name: 'Zemina Torval',
    category: 'powerplay',
    groupLabel: 'EMPIRE POWER',
    subthemes: [
      makeSub('synteini', 'Synteini Royal Blue', '#2979ff', '#82b1ff', '#060a17', '#0e1630', '#1f336b', '#ccd8f0'),
      makeSub('mining_guild', 'Mastopolos Cobalt', '#1d63e6', '#f5b800', '#080b14', '#111829', '#24355c'),
      makeSub('slate_blue', 'Imperial Navy Blue', '#3b82f6', '#38bdf8', '#070a12', '#0f1626', '#213354')
    ]
  },

  // --- POWERPLAY 2.0: FEDERATION ---
  jerome_archer: {
    name: 'Jerome Archer',
    category: 'powerplay',
    groupLabel: 'FEDERATION POWER',
    subthemes: [
      makeSub('nanomam', 'Nanomam Magenta', '#d926c9', '#f472b6', '#120712', '#240f24', '#542152', '#e3cae2'),
      makeSub('shadow', 'Shadow Orchid', '#c026d3', '#60a5fa', '#0e0712', '#1d0f24', '#472154'),
      makeSub('tactical', 'Fuchsia Command', '#e040fb', '#cbd5e1', '#0c070f', '#190e1f', '#421e52')
    ]
  },
  felicia_winters: {
    name: 'Felicia Winters',
    category: 'powerplay',
    groupLabel: 'FEDERATION POWER',
    subthemes: [
      makeSub('rhea', 'Rhea Amber Gold', '#e69d00', '#38bdf8', '#120e06', '#241b0d', '#4f3b1c', '#e3d8c5'),
      makeSub('flame', 'Liberal Ochre', '#f0a818', '#fde047', '#110d06', '#21190c', '#4a3819'),
      makeSub('copper', 'Federal Brass', '#d98a00', '#93c5fd', '#0d0b08', '#1c1710', '#403422')
    ]
  },

  // --- POWERPLAY 2.0: ALLIANCE ---
  edmund_mahon: {
    name: 'Edmund Mahon',
    category: 'powerplay',
    groupLabel: 'ALLIANCE POWER',
    subthemes: [
      makeSub('gateway', 'Gateway Green', '#1fb538', '#6ee787', '#061208', '#0e2412', '#1e4f28', '#c7e3cd'),
      makeSub('concord', 'Trade Concord', '#169e2e', '#facc15', '#081009', '#122114', '#244729'),
      makeSub('emerald', 'Alliance Pine', '#22c55e', '#2dd4bf', '#06110b', '#0d2116', '#1c4730')
    ]
  },
  nakato_kaine: {
    name: 'Nakato Kaine',
    category: 'powerplay',
    groupLabel: 'ALLIANCE POWER',
    subthemes: [
      makeSub('tionisla', 'Tionisla Lime', '#7cd900', '#bef264', '#0b1205', '#16240a', '#324f16', '#d5e6c3'),
      makeSub('old_worlds', 'Old Worlds Acid', '#84cc16', '#38bdf8', '#090f06', '#141f0d', '#2b451c'),
      makeSub('verdant', 'Verdant Reform', '#65a30d', '#f59e0b', '#0a0e06', '#151d0c', '#2e3f1b')
    ]
  },

  // --- POWERPLAY 2.0: INDEPENDENT ---
  li_yong_rui: {
    name: 'Li Yong-Rui',
    category: 'powerplay',
    groupLabel: 'INDEPENDENT POWER',
    subthemes: [
      makeSub('lembava', 'Lembava Emerald', '#00c888', '#5eead4', '#06120f', '#0d241e', '#1c4d40', '#c4e3da'),
      makeSub('sirius', 'Sirius Seafoam', '#10b981', '#e2e8f0', '#07100e', '#10211d', '#21453c'),
      makeSub('discount', 'Corporate Mint', '#00d48f', '#38bdf8', '#060f0e', '#0d1f1d', '#1c423d')
    ]
  },
  archon_delaine: {
    name: 'Archon Delaine',
    category: 'powerplay',
    groupLabel: 'INDEPENDENT POWER',
    subthemes: [
      makeSub('harma', 'Harma Crimson', '#e61c24', '#f87171', '#120607', '#240d0f', '#541e22', '#e3c5c7'),
      makeSub('kumo', 'Kumo Blood Red', '#dc2626', '#fbbf24', '#0f0607', '#1f0d0f', '#4a1b1f'),
      makeSub('pirate_steel', 'Syndicate Redline', '#ef4444', '#94a3b8', '#0c0708', '#1a1012', '#421e24')
    ]
  },
  pranav_antal: {
    name: 'Pranav Antal',
    category: 'powerplay',
    groupLabel: 'INDEPENDENT POWER',
    subthemes: [
      makeSub('polevnic', 'Polevnic Yellow', '#f5d800', '#38bdf8', '#111006', '#211f0c', '#4a451a', '#e3e0c5'),
      makeSub('sim_archive', 'Sim-Archive Gold', '#eab308', '#a78bfa', '#0d0d08', '#1a190f', '#3d3b21'),
      makeSub('transcendent', 'Utopia Solar', '#facc15', '#2dd4bf', '#0b0c09', '#171912', '#363b26')
    ]
  },
  yuri_grom: {
    name: 'Yuri Grom',
    category: 'powerplay',
    groupLabel: 'INDEPENDENT POWER',
    subthemes: [
      makeSub('clayakarma', 'Clayakarma Orange', '#ff7300', '#fbbf24', '#120b06', '#24150c', '#52301a', '#e3cfc2'),
      makeSub('egp', 'EG Union Rust', '#ea580c', '#94a3b8', '#0d0b0a', '#1c1714', '#402e24'),
      makeSub('dictator', 'Tactical Ember', '#f97316', '#4ade80', '#100a07', '#1f130d', '#472a1c')
    ]
  }
};

const DEFAULT_SETTINGS = {
  theme: 'pilots_federation',
  subtheme: 'classic',
  brightness: 1.0,
  bgPattern: 'dots',
  ppIconStyle: 'color',
  shutdownMode: 'full',
  shutdownSound: true,
  shutdownCovas: true
};

const DEFAULT_MAP_VISUALS = {
  atmoIntensity: 1.0,
  atmoRedDamp: 0.72,
  landableGap: 1.0,
  bracketOpacity: 0.62,
  bracketStyle: 'square',
  showStations: true,
  showSurfacePorts: true,
  showCarriers: true
};

function loadMapVisualsConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem('ed_map_visuals'));
    if (raw && typeof raw === 'object') {
      const clampNum = (v, lo, hi, fb) => {
        const n = Number(v);
        return (!Number.isNaN(n) && n >= lo && n <= hi) ? n : fb;
      };
      const validStyle = ['square', 'dashed', 'off'].includes(raw.bracketStyle)
        ? raw.bracketStyle
        : DEFAULT_MAP_VISUALS.bracketStyle;
      return {
        atmoIntensity: clampNum(raw.atmoIntensity, 0.0, 2.0, DEFAULT_MAP_VISUALS.atmoIntensity),
        atmoRedDamp: clampNum(raw.atmoRedDamp, 0.30, 1.20, DEFAULT_MAP_VISUALS.atmoRedDamp),
        landableGap: clampNum(raw.landableGap, 0.50, 2.00, DEFAULT_MAP_VISUALS.landableGap),
        bracketOpacity: clampNum(raw.bracketOpacity, 0.0, 1.0, DEFAULT_MAP_VISUALS.bracketOpacity),
        bracketStyle: validStyle,
        showStations: raw.showStations !== undefined ? !!raw.showStations : DEFAULT_MAP_VISUALS.showStations,
        showSurfacePorts: raw.showSurfacePorts !== undefined ? !!raw.showSurfacePorts : DEFAULT_MAP_VISUALS.showSurfacePorts,
        showCarriers: raw.showCarriers !== undefined ? !!raw.showCarriers : DEFAULT_MAP_VISUALS.showCarriers
      };
    }
  } catch (e) {}
  return { ...DEFAULT_MAP_VISUALS };
}

let edMapVisuals = loadMapVisualsConfig();
window.edMapVisualsConfig = edMapVisuals;

function saveMapVisualsConfig() {
  try {
    localStorage.setItem('ed_map_visuals', JSON.stringify(edMapVisuals));
  } catch (e) {}
}

function getMapVisualsConfig() {
  return edMapVisuals;
}
window.getMapVisualsConfig = getMapVisualsConfig;

function notifyMapVisualsChanged() {
  if (window.edOrreryInstances) {
    Object.values(window.edOrreryInstances).forEach(inst => {
      if (!inst) return;
      if (typeof inst.syncToolbarButtons === 'function') inst.syncToolbarButtons();
    });
  }
}

function setMapVisualsProp(key, value, fromSlider = false) {
  if (!(key in DEFAULT_MAP_VISUALS)) return;
  edMapVisuals[key] = value;
  window.edMapVisualsConfig = edMapVisuals;
  saveMapVisualsConfig();
  notifyMapVisualsChanged();

  if (fromSlider) {
    const pct = Math.round(Number(value) * 100);
    const mapIds = {
      atmoIntensity: 'mapAtmoIntVal',
      atmoRedDamp: 'mapRedDampVal',
      landableGap: 'mapLandGapVal',
      bracketOpacity: 'mapBracketOpVal'
    };
    const elId = mapIds[key];
    if (elId) {
      const el = document.getElementById(elId);
      if (el) el.innerText = `${pct}%`;
    }
  } else {
    renderSettingsModalBody();
  }
}
window.setMapVisualsProp = setMapVisualsProp;

function resetMapVisualsDefaults() {
  edMapVisuals = { ...DEFAULT_MAP_VISUALS };
  window.edMapVisualsConfig = edMapVisuals;
  saveMapVisualsConfig();
  notifyMapVisualsChanged();
  renderSettingsModalBody();
}
window.resetMapVisualsDefaults = resetMapVisualsDefaults;

function buildMapVisualsSettingsHtml() {
  const mv = edMapVisuals;
  const atmoPct = Math.round(mv.atmoIntensity * 100);
  const redPct = Math.round(mv.atmoRedDamp * 100);
  const gapPct = Math.round(mv.landableGap * 100);
  const brPct = Math.round(mv.bracketOpacity * 100);

  const styleBtn = (id, label) => {
    const act = mv.bracketStyle === id;
    return `<button type="button" class="btn ${act ? '' : 'btn-outline'} btn-small" onclick="setMapVisualsProp('bracketStyle', '${id}', false)">${label}</button>`;
  };

  const overlayToggle = (key, title, sub) => `
    <label style="display:flex; align-items:flex-start; gap:9px; padding:8px 10px; background:rgba(0,0,0,0.42); border:1px solid ${mv[key] ? 'var(--ed-highlight)' : 'var(--ed-border)'}; cursor:pointer;">
      <input type="checkbox" ${mv[key] ? 'checked' : ''} onchange="setMapVisualsProp('${key}', this.checked, false)" style="margin-top:2px;">
      <div>
        <div style="font-family:monospace; font-size:11.5px; font-weight:bold; color:#fff;">${title}</div>
        <div style="font-size:10px; color:#8fa3bc; margin-top:2px;">${sub}</div>
      </div>
    </label>
  `;

  return `
    <div id="mapVisualsSettingsPanel" style="display:flex; flex-direction:column; gap:12px;">
      <!-- SECTION 1: ATMOSPHERE & LANDABLE CRESCENT -->
      <div style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div class="settings-section-label" style="margin-bottom:10px; color:var(--ed-highlight);">
          ATMOSPHERE &amp; LANDABLE CRESCENT (2D SYSTEM MAP &amp; 3D ORRERY)
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px;">
          <div style="padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
              <span style="font-family:monospace; font-size:10.5px; color:#c8d8eb;">ATMOSPHERE GLOW</span>
              <b id="mapAtmoIntVal" style="font-family:monospace; font-size:11.5px; color:var(--ed-orange);">${atmoPct}%</b>
            </div>
            <input type="range" min="0" max="2" step="0.05" value="${mv.atmoIntensity}"
              oninput="setMapVisualsProp('atmoIntensity', parseFloat(this.value), true)">
            <div style="font-size:9.5px; color:#7789a0; margin-top:3px;">0% = Off · 100% = Subtle Default</div>
          </div>

          <div style="padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
              <span style="font-family:monospace; font-size:10.5px; color:#c8d8eb;">RED-TONE DAMPENING</span>
              <b id="mapRedDampVal" style="font-family:monospace; font-size:11.5px; color:var(--ed-orange);">${redPct}%</b>
            </div>
            <input type="range" min="0.30" max="1.20" step="0.02" value="${mv.atmoRedDamp}"
              oninput="setMapVisualsProp('atmoRedDamp', parseFloat(this.value), true)">
            <div style="font-size:9.5px; color:#7789a0; margin-top:3px;">Softens Ammonia / Red-Pink Oxygen halos</div>
          </div>

          <div style="padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
              <span style="font-family:monospace; font-size:10.5px; color:#c8d8eb;">LANDABLE CLEARANCE</span>
              <b id="mapLandGapVal" style="font-family:monospace; font-size:11.5px; color:var(--ed-orange);">${gapPct}%</b>
            </div>
            <input type="range" min="0.50" max="2.00" step="0.05" value="${mv.landableGap}"
              oninput="setMapVisualsProp('landableGap', parseFloat(this.value), true)">
            <div style="font-size:9.5px; color:#7789a0; margin-top:3px;">Spacing of the blue landable crescent</div>
          </div>
        </div>
      </div>

      <!-- SECTION 2: BINARY BRACKETS -->
      <div style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div class="settings-section-label" style="margin-bottom:10px; color:var(--ed-highlight);">
          2D SYSTEM MAP BINARY BRACKETS
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; align-items:center;">
          <div style="padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
            <div style="font-family:monospace; font-size:10.5px; color:#c8d8eb; margin-bottom:6px;">BRACKET STYLE</div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${styleBtn('square', 'SQUARE (IN-GAME)')}
              ${styleBtn('dashed', 'SUBTLE DASHED')}
              ${styleBtn('off', 'HIDDEN')}
            </div>
          </div>
          <div style="padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
              <span style="font-family:monospace; font-size:10.5px; color:#c8d8eb;">BRACKET OPACITY</span>
              <b id="mapBracketOpVal" style="font-family:monospace; font-size:11.5px; color:var(--ed-orange);">${brPct}%</b>
            </div>
            <input type="range" min="0" max="1" step="0.05" value="${mv.bracketOpacity}"
              oninput="setMapVisualsProp('bracketOpacity', parseFloat(this.value), true)">
            <div style="font-size:9.5px; color:#7789a0; margin-top:3px;">Visibility of paired planetary U-brackets</div>
          </div>
        </div>
      </div>

      <!-- SECTION 3: STATIONS, SETTLEMENTS & FLEET CARRIERS (TODO-029) -->
      <div style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div class="settings-section-label" style="margin-bottom:10px; color:var(--ed-highlight);">
          2D SYSTEM MAP STATION &amp; CARRIER ICONS
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px;">
          ${overlayToggle('showStations', 'ORBITAL STATIONS & OUTPOSTS', 'Coriolis, Orbis, Ocellus, Outposts & Megaships (Archive + Live FSS)')}
          ${overlayToggle('showSurfacePorts', 'SURFACE PORTS & SETTLEMENTS', 'Planetary Ports & Odyssey Settlements on landable worlds')}
          ${overlayToggle('showCarriers', 'FLEET CARRIERS', 'Grouped carrier icons with count badge (FC ×N) per body/system')}
        </div>
      </div>

      <!-- FOOTER ACTIONS -->
      <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 4px;">
        <span style="font-family:monospace; font-size:10.5px; color:#8fa3bc;">
          ● All adjustments apply live to open 2D System Maps &amp; 3D Orreries
        </span>
        <button type="button" class="btn btn-outline btn-small" onclick="resetMapVisualsDefaults()">↺ RESET MAP DEFAULTS</button>
      </div>
    </div>
  `;
}

// =========================================================================
// CC-18: SILENT BACKGROUND COMMUNITY DATA UPLINK (EDDN / EDSM / INARA)
// =========================================================================

let _edUplinkConfig = {
  eddn: { enabled: true },
  edsm: { enabled: false, commanderName: '', apiKey: '' },
  inara: { enabled: false, commanderName: '', apiKey: '' },
  antiSnipe: { enabled: true, mode: 'undiscovered' },
  showTopbarDot: false
};
let _edUplinkStatus = null;
let _edUplinkLoaded = false;
let _edUplinkTestingCount = 0;
const _edUplinkReveal = { edsm: false, inara: false };
const _edUplinkTestFeedback = { eddn: null, edsm: null, inara: null };
let _edUplinkVaultFeedback = '';

function escapeUplinkHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openUplinkExternalUrl(url) {
  if (!url) return;
  try {
    if (window.edElectron && typeof window.edElectron.openExternal === 'function') {
      window.edElectron.openExternal(url);
      return;
    }
  } catch (_) {}
  window.open(url, '_blank', 'noopener,noreferrer');
}
window.openUplinkExternalUrl = openUplinkExternalUrl;

function isUserEditingUplinkInput() {
  const active = document.activeElement;
  if (!active || (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA')) return false;
  return !!active.closest('#uplinkSettingsPanel');
}


async function refreshUplinkStatus(forceRender = false) {
  try {
    const res = await fetch('/api/uplink/status', { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    if (!json || !json.ok) return;
    if (json.config) _edUplinkConfig = json.config;
    if (json.status) _edUplinkStatus = json.status;
    _edUplinkLoaded = true;

    const overlay = document.getElementById('settingsModalOverlay');
    const modalOpen = overlay && overlay.style.display !== 'none';
    if (forceRender && modalOpen && settingsActiveTab === 'uplink' && !isUserEditingUplinkInput() && _edUplinkTestingCount === 0) {
      renderSettingsModalBody();
    }
  } catch (_) {}
}
window.refreshUplinkStatus = refreshUplinkStatus;

async function saveUplinkConfigPatch(patch, renderAfter = true) {
  try {
    const res = await fetch('/api/uplink/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch || {})
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json && json.ok) {
      if (json.config) _edUplinkConfig = json.config;
      if (json.status) _edUplinkStatus = json.status;
      _edUplinkLoaded = true;
      if (renderAfter && settingsActiveTab === 'uplink') {
        renderSettingsModalBody();
      }
      return json;
    }
  } catch (_) {}
  return null;
}
window.saveUplinkConfigPatch = saveUplinkConfigPatch;

function toggleUplinkChannel(channel, checked) {
  const patch = {};
  if (channel === 'eddn') {
    patch.eddn = { enabled: !!checked };
  } else if (channel === 'edsm' || channel === 'inara') {
    const cmdrEl = document.getElementById(`uplink_${channel}_cmdr`);
    const keyEl = document.getElementById(`uplink_${channel}_key`);
    patch[channel] = {
      enabled: !!checked,
      commanderName: cmdrEl ? cmdrEl.value.trim() : (_edUplinkConfig[channel]?.commanderName || ''),
      apiKey: keyEl ? keyEl.value.trim() : (_edUplinkConfig[channel]?.apiKey || '')
    };
  }
  saveUplinkConfigPatch(patch, true);
}
window.toggleUplinkChannel = toggleUplinkChannel;

async function saveUplinkChannelCredentials(channel, silent = false) {
  if (channel !== 'edsm' && channel !== 'inara') return;
  const cmdrEl = document.getElementById(`uplink_${channel}_cmdr`);
  const keyEl = document.getElementById(`uplink_${channel}_key`);
  if (!cmdrEl || !keyEl) return;

  const patch = {
    [channel]: {
      commanderName: cmdrEl.value.trim(),
      apiKey: keyEl.value.trim()
    }
  };
  const res = await saveUplinkConfigPatch(patch, false);
  if (!silent && res && res.ok) {
    _edUplinkTestFeedback[channel] = { ok: true, msg: 'Credentials saved' };
    const fb = document.getElementById(`uplink_${channel}_feedback`);
    if (fb) {
      fb.style.color = 'var(--ed-green)';
      fb.innerText = '✓ Credentials saved';
    }
  }
}
window.saveUplinkChannelCredentials = saveUplinkChannelCredentials;

function toggleUplinkKeyReveal(channel) {
  if (channel !== 'edsm' && channel !== 'inara') return;
  const cmdrEl = document.getElementById(`uplink_${channel}_cmdr`);
  const keyEl = document.getElementById(`uplink_${channel}_key`);
  if (cmdrEl && _edUplinkConfig[channel]) _edUplinkConfig[channel].commanderName = cmdrEl.value;
  if (keyEl && _edUplinkConfig[channel]) _edUplinkConfig[channel].apiKey = keyEl.value;
  _edUplinkReveal[channel] = !_edUplinkReveal[channel];
  renderSettingsModalBody();
}
window.toggleUplinkKeyReveal = toggleUplinkKeyReveal;

async function testUplinkChannelConnection(channel) {
  const payload = { channel };
  if (channel === 'edsm' || channel === 'inara') {
    const cmdrEl = document.getElementById(`uplink_${channel}_cmdr`);
    const keyEl = document.getElementById(`uplink_${channel}_key`);
    const cmdr = cmdrEl ? cmdrEl.value.trim() : (_edUplinkConfig[channel]?.commanderName || '');
    const key = keyEl ? keyEl.value.trim() : (_edUplinkConfig[channel]?.apiKey || '');
    payload.commanderName = cmdr;
    payload.apiKey = key;
    if (_edUplinkConfig[channel]) {
      _edUplinkConfig[channel].commanderName = cmdr;
      _edUplinkConfig[channel].apiKey = key;
    }
  }

  _edUplinkTestingCount++;
  _edUplinkTestFeedback[channel] = { ok: null, msg: 'Testing connection...' };

  const fbEl = document.getElementById(`uplink_${channel}_feedback`);
  if (fbEl) {
    fbEl.style.color = 'var(--ed-highlight)';
    fbEl.innerText = '⟳ Testing connection...';
  }

  try {
    if (channel === 'edsm' || channel === 'inara') {
      await saveUplinkConfigPatch({
        [channel]: {
          commanderName: payload.commanderName,
          apiKey: payload.apiKey
        }
      }, false);
    }

    const res = await fetch('/api/uplink/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (json && json.status) _edUplinkStatus = json.status;
    _edUplinkTestFeedback[channel] = {
      ok: !!json?.ok,
      msg: json?.message || (json?.ok ? 'Connection verified' : 'Verification failed')
    };
  } catch (err) {
    _edUplinkTestFeedback[channel] = { ok: false, msg: err.message || 'Request failed' };
  } finally {
    _edUplinkTestingCount = Math.max(0, _edUplinkTestingCount - 1);
  }

  if (settingsActiveTab === 'uplink') {
    renderSettingsModalBody();
  }
}
window.testUplinkChannelConnection = testUplinkChannelConnection;

function setUplinkAntiSnipe(enabled, mode) {
  const patch = {
    antiSnipe: {
      enabled: enabled !== undefined ? !!enabled : !!_edUplinkConfig.antiSnipe?.enabled,
      mode: mode || _edUplinkConfig.antiSnipe?.mode || 'undiscovered'
    }
  };
  saveUplinkConfigPatch(patch, true);
}
window.setUplinkAntiSnipe = setUplinkAntiSnipe;


function confirmReleaseUplinkVault() {
  const vCount = Number(_edUplinkStatus?.vault?.eventCount || 0);
  const sCount = Number(_edUplinkStatus?.vault?.systemCount || 0);
  if (vCount <= 0) return;

  const doRelease = async () => {
    try {
      const res = await fetch('/api/uplink/release-vault', { method: 'POST' });
      const json = await res.json();
      if (json && json.ok) {
        if (json.status) _edUplinkStatus = json.status;
        _edUplinkVaultFeedback = `Released ${json.releasedSystems} system(s) (${json.releasedEvents} event(s)) to uplink queue.`;
        if (settingsActiveTab === 'uplink') renderSettingsModalBody();
      }
    } catch (_) {}
  };

  const msg = `Release ${sCount} held system(s) (${vCount} scan event(s)) immediately to your active uplink channels before selling at Universal Cartographics / Vista Genomics?`;
  if (typeof edConfirm === 'function') {
    edConfirm(msg, doRelease);
  } else if (window.confirm(msg)) {
    doRelease();
  }
}
window.confirmReleaseUplinkVault = confirmReleaseUplinkVault;

function openUplinkSettingsTab() {
  settingsActiveTab = 'uplink';
  openSettingsModal();
}
window.openUplinkSettingsTab = openUplinkSettingsTab;

function buildUplinkStatusBadge(chState) {
  const map = {
    off: { cls: 'info', label: 'OFF' },
    idle: { cls: 'ok', label: 'IDLE' },
    active: { cls: 'ok', label: 'ACTIVE' },
    queued: { cls: 'warn', label: 'QUEUED' },
    error: { cls: 'warn', label: 'RETRYING' },
    key_error: { cls: 'danger', label: 'KEY ERROR' }
  };
  const item = map[chState] || map.off;
  return `<span class="ed-badge ${item.cls}" style="font-size:9.5px; min-width:68px; text-align:center;">${item.label}</span>`;
}

function buildUplinkSettingsHtml() {
  const cfg = _edUplinkConfig || {};
  const st = _edUplinkStatus || {};
  const chs = st.channels || {};
  const detectedCmdr = st.commander || '';
  const guardReason = st.guardReason || '';
  const vault = st.vault || { systemCount: 0, eventCount: 0, organicCount: 0, systems: [] };
  const antiOn = cfg.antiSnipe?.enabled !== false;
  const antiMode = cfg.antiSnipe?.mode === 'all' ? 'all' : 'undiscovered';

  const renderFeedback = (ch) => {
    const fb = _edUplinkTestFeedback[ch];
    const rtErr = String(chs[ch]?.lastError || '').trim();
    const parts = [];

    if (fb && fb.msg) {
      const col = fb.ok === true ? 'var(--ed-green)' : (fb.ok === false ? 'var(--ed-red)' : 'var(--ed-highlight)');
      const icon = fb.ok === true ? '✓ ' : (fb.ok === false ? '✕ ' : '⟳ ');
      parts.push(`<div id="uplink_${ch}_feedback" style="font-family:monospace; font-size:10.5px; color:${col}; margin-top:5px;">${icon}${escapeUplinkHtml(fb.msg)}</div>`);
    } else {
      parts.push(`<div id="uplink_${ch}_feedback" style="font-family:monospace; font-size:10.5px; color:#7789a0; margin-top:5px;"></div>`);
    }

    if (rtErr && cfg[ch]?.enabled && (!fb || !fb.msg || !fb.msg.includes(rtErr))) {
      const isKeyErr = chs[ch]?.state === 'key_error';
      parts.push(`<div style="font-family:monospace; font-size:10.5px; color:${isKeyErr ? 'var(--ed-red)' : 'var(--ed-warning)'}; margin-top:3px;">⚠ Upload status: ${escapeUplinkHtml(rtErr)}</div>`);
    }

    return parts.join('');
  };

  const renderCredChannel = (ch, title, sub, keyPlaceholder, keyUrl, keyHint) => {
    const enabled = !!cfg[ch]?.enabled;
    const chInfo = chs[ch] || { state: 'off', sent: 0, queued: 0 };
    const cmdrVal = cfg[ch]?.commanderName || detectedCmdr || '';
    const keyVal = cfg[ch]?.apiKey || '';
    const revealed = !!_edUplinkReveal[ch];

    return `
      <div style="padding:10px 12px; background:rgba(0,0,0,0.42); border:1px solid ${enabled ? 'var(--ed-highlight)' : 'var(--ed-border)'};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
          <label style="display:flex; align-items:center; gap:9px; cursor:pointer;">
            <input type="checkbox" ${enabled ? 'checked' : ''} onchange="toggleUplinkChannel('${ch}', this.checked)">
            <div>
              <div style="font-family:monospace; font-size:12px; font-weight:bold; color:#fff; letter-spacing:0.8px;">${title}</div>
              <div style="font-size:10px; color:#8fa3bc;">${sub}</div>
            </div>
          </label>
          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
            <span style="font-family:monospace; font-size:10.5px; color:#9bb0c9;">Sent: <b style="color:#fff;">${Number(chInfo.sent || 0)}</b>${chInfo.queued > 0 ? ` · <span style="color:var(--ed-warning);">Queued: ${chInfo.queued}</span>` : ''}</span>
            ${buildUplinkStatusBadge(chInfo.state)}
            <button type="button" class="btn btn-outline btn-small" onclick="openUplinkExternalUrl('${keyUrl}')" title="${escapeUplinkHtml(keyHint)}">GET API KEY ↗</button>
            <button type="button" class="btn btn-outline btn-small" onclick="testUplinkChannelConnection('${ch}')">TEST</button>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1.6fr auto; gap:8px; align-items:center;">
          <input id="uplink_${ch}_cmdr" type="text" value="${escapeUplinkHtml(cmdrVal)}" placeholder="Commander Name"
            onblur="saveUplinkChannelCredentials('${ch}', true)"
            style="width:100%; box-sizing:border-box; padding:6px 8px; background:rgba(6,10,18,0.88); border:1px solid var(--ed-border); color:#eef6ff; font-family:monospace; font-size:11px;">
          <div style="display:flex; gap:5px; align-items:center;">
            <input id="uplink_${ch}_key" type="${revealed ? 'text' : 'password'}" value="${escapeUplinkHtml(keyVal)}" placeholder="${keyPlaceholder}"
              onblur="saveUplinkChannelCredentials('${ch}', true)"
              style="flex:1; min-width:0; box-sizing:border-box; padding:6px 8px; background:rgba(6,10,18,0.88); border:1px solid var(--ed-border); color:#eef6ff; font-family:monospace; font-size:11px;">
            <button type="button" class="btn btn-outline btn-small" onclick="toggleUplinkKeyReveal('${ch}')" title="${revealed ? 'Hide API Key' : 'Show API Key'}" style="padding:5px 8px;">${revealed ? 'HIDE' : 'SHOW'}</button>
          </div>
          <button type="button" class="btn btn-outline btn-small" onclick="saveUplinkChannelCredentials('${ch}', false)">SAVE</button>
        </div>
        <div style="font-family:monospace; font-size:9.5px; color:#7789a0; margin-top:4px;">${escapeUplinkHtml(keyHint)}</div>
        ${renderFeedback(ch)}
      </div>
    `;
  };

  const eddnInfo = chs.eddn || { state: 'off', sent: 0, queued: 0 };

  const modeBtn = (id, label, sub) => {
    const act = antiMode === id;
    return `
      <button type="button" onclick="setUplinkAntiSnipe(true, '${id}')" style="flex:1; min-width:170px; text-align:left; padding:8px 10px; font-family:monospace; cursor:pointer; background:${act ? 'color-mix(in srgb, var(--ed-orange) 18%, rgba(8,14,24,0.92))' : 'rgba(0,0,0,0.45)'}; border:1px solid ${act ? 'var(--ed-orange)' : 'var(--ed-border)'}; color:${act ? '#fff' : '#b7c4d4'}; opacity:${antiOn ? '1' : '0.55'};">
        <div style="font-size:11px; font-weight:bold; letter-spacing:0.8px; color:${act ? 'var(--ed-orange)' : '#eef4fc'};">${label}</div>
        <div style="font-size:10px; color:#8fa3bc; margin-top:2px;">${sub}</div>
      </button>
    `;
  };

  return `
    <div id="uplinkSettingsPanel" style="display:flex; flex-direction:column; gap:12px;">
      ${guardReason ? `
        <div style="padding:8px 12px; background:rgba(255,204,0,0.12); border:1px solid var(--ed-warning); font-family:monospace; font-size:11px; color:var(--ed-warning);">
          ⚠ UPLOAD GUARD ACTIVE: Detected <b>${escapeUplinkHtml(guardReason)}</b> session — live uploads are automatically suspended to protect community databases.
        </div>
      ` : ''}

      <!-- SECTION 1: SILENT BACKGROUND CHANNELS -->
      <div style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); display:flex; flex-direction:column; gap:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div class="settings-section-label" style="margin:0; color:var(--ed-highlight);">
            BACKGROUND DATA UPLINK CHANNELS (LIVE-ONLY)
          </div>
          <span style="font-family:monospace; font-size:10px; color:#8fa3bc;">
            ${detectedCmdr ? `Active CMDR: <b style="color:#eef6ff;">${escapeUplinkHtml(detectedCmdr)}</b>` : 'Waiting for live Journal...'}
          </span>
        </div>

        <!-- EDDN ROW -->
        <div style="padding:10px 12px; background:rgba(0,0,0,0.42); border:1px solid ${cfg.eddn?.enabled ? 'var(--ed-highlight)' : 'var(--ed-border)'};">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <label style="display:flex; align-items:center; gap:9px; cursor:pointer;">
              <input type="checkbox" ${cfg.eddn?.enabled ? 'checked' : ''} onchange="toggleUplinkChannel('eddn', this.checked)">
              <div>
                <div style="font-family:monospace; font-size:12px; font-weight:bold; color:#fff; letter-spacing:0.8px;">EDDN <span style="font-size:10px; color:var(--ed-green); font-weight:normal;">(RECOMMENDED · NO API KEY)</span></div>
                <div style="font-size:10px; color:#8fa3bc;">Enabled by default to contribute scans, signals, Codex, stations &amp; markets back to shared galactic archives (protected by Anti-Snipe below).</div>
              </div>
            </label>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-family:monospace; font-size:10.5px; color:#9bb0c9;">Sent: <b style="color:#fff;">${Number(eddnInfo.sent || 0)}</b>${eddnInfo.queued > 0 ? ` · <span style="color:var(--ed-warning);">Queued: ${eddnInfo.queued}</span>` : ''}</span>
              ${buildUplinkStatusBadge(eddnInfo.state)}
              <button type="button" class="btn btn-outline btn-small" onclick="testUplinkChannelConnection('eddn')">TEST</button>
            </div>
          </div>
          ${renderFeedback('eddn')}
        </div>

        ${renderCredChannel(
          'edsm',
          'EDSM',
          'Syncs flight logs, star map visits, exploration scans & commander progress.',
          'EDSM API Key',
          'https://www.edsm.net/en/settings/api',
          'Where to find: edsm.net → Top-right Account Menu → API Key'
        )}
        ${renderCredChannel(
          'inara',
          'INARA',
          'Batched every 60s: credits, ranks, reputation, PP2.0, materials, fleet & travel.',
          'Inara API Key',
          'https://inara.cz/elite/cmdr-settings-api/',
          'Where to find: inara.cz → COMMANDER → Settings → Inara API (note: requires Inara app approval for ED Command Center)'
        )}
      </div>

      <!-- SECTION 2: ANTI-SNIPE EXPLORATION PROTECTION -->
      <div style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
          <label style="display:flex; align-items:center; gap:9px; cursor:pointer;">
            <input type="checkbox" ${antiOn ? 'checked' : ''} onchange="setUplinkAntiSnipe(this.checked)">
            <div>
              <div class="settings-section-label" style="margin:0; color:var(--ed-orange);">HOLD EXPLORATION DATA UNTIL SOLD (ANTI-SNIPE VAULT)</div>
              <div style="font-size:10px; color:#8fa3bc; margin-top:2px;">Stores deep-space scans locally on disk and automatically transmits them once sold at Universal Cartographics or Vista Genomics.</div>
            </div>
          </label>
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
          ${modeBtn('undiscovered', 'UNDISCOVERED ONLY (DEFAULT)', 'Holds scans in unpopulated / newly discovered systems & exobiology until sold.')}
          ${modeBtn('all', 'ALL EXPLORATION', 'Holds all system, body, FSS, SAA, Codex & organic scans until sold.')}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 10px; background:rgba(0,0,0,0.38); border:1px solid rgba(140,172,208,0.18);">
          <div style="font-family:monospace; font-size:11px; color:#c8d8eb;">
            VAULT: <b style="color:${vault.eventCount > 0 ? 'var(--ed-warning)' : 'var(--ed-green)'};">${Number(vault.systemCount || 0)} SYSTEM(S) HELD (${Number(vault.eventCount || 0)} EVENTS)</b>
            ${vault.organicCount > 0 ? `<span style="color:#8fa3bc;"> · ${vault.organicCount} organic</span>` : ''}
          </div>
          <button type="button" class="btn btn-outline btn-small" ${vault.eventCount > 0 ? '' : 'disabled style="opacity:0.45; cursor:default;"'} onclick="confirmReleaseUplinkVault()">RELEASE ALL</button>
        </div>
        ${_edUplinkVaultFeedback ? `<div style="font-family:monospace; font-size:10px; color:var(--ed-green); margin-top:6px;">✓ ${escapeUplinkHtml(_edUplinkVaultFeedback)}</div>` : ''}
      </div>

      <!-- SECTION 3: PRIVACY NOTE -->
      <div style='padding:8px 12px; background:rgba(0,0,0,0.35); border:1px solid var(--ed-border); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; font-family:monospace; font-size:10px; color:#7789a0;'>
        <span>Runs silently in the background - no extra cockpit icons.</span>
        <span>Keys stay local &amp; are redacted in Debug Logs</span>
      </div>
    </div>
  `;
}

if (!window._edUplinkPollerStarted) {
  window._edUplinkPollerStarted = true;
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => refreshUplinkStatus(false), 1200);
    setInterval(() => refreshUplinkStatus(false), 15000);
  });
}

let edSettings = loadSettings();
let settingsActiveTab = 'themes';
let settingsThemeFilter = 'all';

function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem('ed_settings'));
    if (raw && typeof raw === 'object') {
      const validPattern = ED_BG_PATTERNS.some(p => p.id === raw.bgPattern)
        ? raw.bgPattern
        : DEFAULT_SETTINGS.bgPattern;
      const parsedBright = Number(raw.brightness);
      const validBright = (!Number.isNaN(parsedBright) && parsedBright >= 0.40 && parsedBright <= 1.0)
        ? parsedBright
        : DEFAULT_SETTINGS.brightness;
      const validShutdownMode = ['full', 'fast', 'off'].includes(raw.shutdownMode)
        ? raw.shutdownMode
        : DEFAULT_SETTINGS.shutdownMode;
      const validPpIconStyle = ['color', 'white'].includes(raw.ppIconStyle)
        ? raw.ppIconStyle
        : DEFAULT_SETTINGS.ppIconStyle;

      return {
        theme: ED_THEMES[raw.theme] ? raw.theme : DEFAULT_SETTINGS.theme,
        subtheme: raw.subtheme || DEFAULT_SETTINGS.subtheme,
        brightness: validBright,
        bgPattern: validPattern,
        ppIconStyle: validPpIconStyle,
        shutdownMode: validShutdownMode,
        shutdownSound: raw.shutdownSound !== undefined ? !!raw.shutdownSound : DEFAULT_SETTINGS.shutdownSound,
        shutdownCovas: raw.shutdownCovas !== undefined ? !!raw.shutdownCovas : DEFAULT_SETTINGS.shutdownCovas
      };
    }
  } catch (e) {}
  return { ...DEFAULT_SETTINGS };
}

function saveSettings() {
  try {
    localStorage.setItem('ed_settings', JSON.stringify(edSettings));
  } catch (e) {}
}

function getShutdownSequenceConfig() {
  return {
    mode: ['full', 'fast', 'off'].includes(edSettings.shutdownMode) ? edSettings.shutdownMode : 'full',
    sound: edSettings.shutdownSound !== false,
    covas: edSettings.shutdownCovas !== false
  };
}
window.getShutdownSequenceConfig = getShutdownSequenceConfig;

function setShutdownSettingProp(key, val) {
  if (key === 'shutdownMode') {
    edSettings.shutdownMode = ['full', 'fast', 'off'].includes(val) ? val : 'full';
  } else if (key === 'shutdownSound' || key === 'shutdownCovas') {
    edSettings[key] = !!val;
  } else {
    return;
  }
  saveSettings();
  renderSettingsModalBody();
}
window.setShutdownSettingProp = setShutdownSettingProp;

let _edSystemSetupInfoCache = null;

function refreshSystemSettingsSetupInfo() {
  fetch('/api/setup/status')
    .then(r => (r.ok ? r.json() : null))
    .then(json => {
      if (!json || !json.ok) return;
      _edSystemSetupInfoCache = json;
      const jEl = document.getElementById('sysSetupJournalDir');
      const dEl = document.getElementById('sysSetupDataDir');
      const sEl = document.getElementById('sysSetupJournalBadge');
      if (jEl) jEl.innerText = json.journalDir || '---';
      if (dEl) dEl.innerText = json.userDataDir || '---';
      if (sEl) {
        const st = json.journalStats || {};
        const cnt = Number(st.journalCount || 0);
        sEl.className = `ed-badge ${st.exists ? (cnt > 0 ? 'ok' : 'warn') : 'danger'}`;
        sEl.innerText = st.exists ? `${cnt.toLocaleString()} JOURNALS` : 'NOT FOUND';
      }
    })
    .catch(() => {});
}
window.refreshSystemSettingsSetupInfo = refreshSystemSettingsSetupInfo;

function buildSystemSettingsHtml() {
  const mode = edSettings.shutdownMode || 'full';
  const soundOn = edSettings.shutdownSound !== false;
  const covasOn = edSettings.shutdownCovas !== false;

  const modeBtn = (id, label, sub) => {
    const act = mode === id;
    return `
      <button type="button" onclick="setShutdownSettingProp('shutdownMode', '${id}')" style="flex:1; min-width:130px; text-align:left; padding:9px 11px; font-family:monospace; cursor:pointer; background:${act ? 'color-mix(in srgb, var(--ed-orange) 18%, rgba(8,14,24,0.92))' : 'rgba(0,0,0,0.45)'}; border:1px solid ${act ? 'var(--ed-orange)' : 'var(--ed-border)'}; color:${act ? '#fff' : '#b7c4d4'};">
        <div style="font-size:11.5px; font-weight:bold; letter-spacing:1px; color:${act ? 'var(--ed-orange)' : '#eef4fc'};">${label}</div>
        <div style="font-size:10px; color:#8fa3bc; margin-top:3px;">${sub}</div>
      </button>
    `;
  };

  return `
    <div id="systemSettingsPanel" style="display:flex; flex-direction:column; gap:12px;">
      <div style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
          <div class="settings-section-label" style="margin:0; color:var(--ed-highlight);">
            SETUP WIZARD &amp; TELEMETRY PATHS
          </div>
          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
            <span id="sysSetupJournalBadge" class="ed-badge ${_edSystemSetupInfoCache?.journalStats?.exists ? 'ok' : 'info'}" style="font-size:9.5px;">${_edSystemSetupInfoCache?.journalStats ? (_edSystemSetupInfoCache.journalStats.exists ? `${Number(_edSystemSetupInfoCache.journalStats.journalCount || 0).toLocaleString()} JOURNALS` : 'NOT FOUND') : 'CHECKING...'}</span>
            <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-orange); color:var(--ed-orange);" onclick="if(typeof openFirstRunSetupWizard === 'function') openFirstRunSetupWizard({ fromSettings: true });">⚙ OPEN SETUP WIZARD</button>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:125px 1fr; gap:5px 10px; font-family:monospace; font-size:11px; align-items:center;">
          <span style="color:#8fa3bc;">JOURNAL FOLDER:</span>
          <span id="sysSetupJournalDir" style="color:#eef6ff; word-break:break-all;">${_edSystemSetupInfoCache?.journalDir || 'Loading...'}</span>
          <span style="color:#8fa3bc;">USER DATA DIR:</span>
          <span id="sysSetupDataDir" style="color:#b8d4f0; word-break:break-all;">${_edSystemSetupInfoCache?.userDataDir || 'Loading...'}</span>
        </div>
      </div>
      ${typeof window.buildUpdaterSettingsCardHtml === 'function' ? window.buildUpdaterSettingsCardHtml() : ''}
      <div style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
          <div class="settings-section-label" style="margin:0; color:var(--ed-highlight);">
            DIAGNOSTICS &amp; BUG REPORTING
          </div>
          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
            <span id="sysDebugErrBadge" class="ed-badge ${(window._edClientDebugErrors && window._edClientDebugErrors.length > 0) ? 'warn' : 'ok'}" style="font-size:9.5px;">${(window._edClientDebugErrors && window._edClientDebugErrors.length > 0) ? `${window._edClientDebugErrors.length} CLIENT ERR` : '0 CLIENT ERR'}</span>
            <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="exportCommandCenterDebugLog(this)">↓ EXPORT DEBUG LOG</button>
          </div>
        </div>
        <div style="font-family:monospace; font-size:11px; color:#9bb0c9; line-height:1.45;">
          Downloads a privacy-sanitized diagnostic report (<b>.txt</b>) containing app version, updater state, cache counts, COVAS voice config, telemetry flags, and recent errors. Windows usernames, local file paths, Commander name, API keys, and personal bookmarks/notes are automatically excluded.
        </div>
      </div>
      <div style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
          <div class="settings-section-label" style="margin:0; color:var(--ed-highlight);">
            SHUTDOWN SEQUENCE (COLD &amp; DARK POWER-DOWN)
          </div>
          <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="if(typeof previewCockpitShutdownSequence === 'function') previewCockpitShutdownSequence();" title="Preview the shutdown cascade safely without closing Command Center">▶ PREVIEW SHUTDOWN</button>
        </div>

        <div style="font-size:11.5px; color:#9bb0c9; margin-bottom:10px; line-height:1.45; font-family:monospace;">
          Mirrors the Cockpit Startup Screen on exit: flushes your live telemetry state, monitor position &amp; layout preferences while cascading all subsystem pips from <span style="color:var(--ed-green); font-weight:bold;">ONLINE</span> → <span style="color:var(--ed-warning); font-weight:bold;">SAVING</span> → <span style="color:var(--ed-red); font-weight:bold;">OFFLINE</span>. Always skippable via <b>ESC</b> or <b>ENTER</b>.
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
          ${modeBtn('full', 'FULL (1.65s)', 'Complete subsystem cascade + optional COVAS farewell')}
          ${modeBtn('fast', 'FAST (0.75s)', 'Snappy power-down cascade without voice delay')}
          ${modeBtn('off', 'OFF (INSTANT)', 'Flush data and exit immediately without overlay')}
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <label style="display:flex; align-items:flex-start; gap:9px; padding:8px 10px; background:rgba(0,0,0,0.42); border:1px solid ${soundOn ? 'var(--ed-highlight)' : 'var(--ed-border)'}; cursor:pointer;">
            <input type="checkbox" ${soundOn ? 'checked' : ''} onchange="setShutdownSettingProp('shutdownSound', this.checked)" style="margin-top:2px;">
            <div>
              <div style="font-family:monospace; font-size:11.5px; font-weight:bold; color:#fff;">POWER-DOWN AUDIO CUE</div>
              <div style="font-size:10px; color:#8fa3bc; margin-top:2px;">Plays a subtle descending cockpit power-down synth tone on exit.</div>
            </div>
          </label>

          <label style="display:flex; align-items:flex-start; gap:9px; padding:8px 10px; background:rgba(0,0,0,0.42); border:1px solid ${covasOn ? 'var(--ed-highlight)' : 'var(--ed-border)'}; cursor:pointer; opacity:${mode === 'full' ? '1' : '0.6'};">
            <input type="checkbox" ${covasOn ? 'checked' : ''} onchange="setShutdownSettingProp('shutdownCovas', this.checked)" style="margin-top:2px;">
            <div>
              <div style="font-family:monospace; font-size:11.5px; font-weight:bold; color:#fff;">COVAS FAREWELL LINE</div>
              <div style="font-size:10px; color:#8fa3bc; margin-top:2px;">Speaks "Systems powering down. Fly safe." in Full mode (respects COVAS mute).</div>
            </div>
          </label>
        </div>
      </div>

      <div style="padding:10px 12px; background:rgba(0,0,0,0.38); border:1px solid var(--ed-border); font-family:monospace; font-size:11px; color:#8fa3bc; line-height:1.5;">
        <div style="color:var(--ed-orange); font-weight:bold; letter-spacing:1px; margin-bottom:4px;">DATA SAFETY ON EXIT</div>
        Monitor position, active Dashboard Flight Mode layout, and cached telemetry state are automatically flushed before the local server shuts down — even if you select <b>OFF (INSTANT)</b> or press <b>ESC</b> mid-sequence.
      </div>
    </div>
  `;
}

function applyBrightness(val, persist = true) {
  const num = Math.max(0.40, Math.min(1.0, Number(val) || 1));
  edSettings.brightness = num;
  document.documentElement.style.setProperty('--ed-brightness', String(num));
  if (persist) saveSettings();
}

function applyBackgroundPattern(patternId, persist = true) {
  const valid = ED_BG_PATTERNS.some(p => p.id === patternId) ? patternId : 'dots';
  edSettings.bgPattern = valid;
  if (document.body) {
    ED_BG_PATTERNS.forEach(p => document.body.classList.remove(`bg-pattern-${p.id}`));
    document.body.classList.add(`bg-pattern-${valid}`);
  }
  if (persist) saveSettings();
}

function selectBackgroundPattern(patternId) {
  applyBackgroundPattern(patternId, true);
  renderSettingsModalBody();
}

function applyPowerplayIconStyle(style, persist = true) {
  const valid = style === 'white' ? 'white' : 'color';
  edSettings.ppIconStyle = valid;
  if (document.body) {
    document.body.classList.toggle('pp-icons-white', valid === 'white');
  }
  if (persist) saveSettings();
}

function selectPowerplayIconStyle(style) {
  applyPowerplayIconStyle(style, true);
  renderSettingsModalBody();
}

function applyTheme(themeId, subthemeId, persist = true) {
  const theme = ED_THEMES[themeId] || ED_THEMES.pilots_federation;
  const validThemeId = ED_THEMES[themeId] ? themeId : 'pilots_federation';
  const sub = theme.subthemes.find(s => s.id === subthemeId) || theme.subthemes[0];

  edSettings.theme = validThemeId;
  edSettings.subtheme = sub.id;

  const root = document.documentElement;
  Object.entries(sub.vars).forEach(([key, val]) => {
    root.style.setProperty(key, val);
  });

  applyBrightness(edSettings.brightness, false);
  applyBackgroundPattern(edSettings.bgPattern, false);
  applyPowerplayIconStyle(edSettings.ppIconStyle, false);
  if (persist) saveSettings();
}

function selectTheme(themeId) {
  const theme = ED_THEMES[themeId];
  if (!theme) return;
  applyTheme(themeId, theme.subthemes[0].id, true);
  renderSettingsModalBody();
}

function selectSubtheme(subId) {
  applyTheme(edSettings.theme, subId, true);
  renderSettingsModalBody();
}

function setSettingsTab(tab) {
  window._edCommsSettingsTabActive = false;
  window._edImmersionTabActive = false;
  settingsActiveTab = tab;
  if (tab === 'uplink') {
    _edUplinkVaultFeedback = '';
  }
  renderSettingsModalBody();
  if (tab === 'uplink') {
    refreshUplinkStatus(true);
  }
}

function setThemeFilter(filter) {
  settingsThemeFilter = filter;
  renderSettingsModalBody();
}

function openSettingsModal() {
  let overlay = document.getElementById('settingsModalOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'settingsModalOverlay';
    overlay.className = 'holo-overlay';
    overlay.style.zIndex = '3500';
    overlay.style.pointerEvents = 'auto';
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeSettingsModal();
    });
    document.body.appendChild(overlay);
  }
  overlay.style.display = 'flex';
  renderSettingsModalBody();
  if (settingsActiveTab === 'uplink') {
    refreshUplinkStatus(true);
  }
}

function closeSettingsModal() {
  window._edCommsSettingsTabActive = false;
  window._edImmersionTabActive = false;
  const overlay = document.getElementById('settingsModalOverlay');
  if (overlay) overlay.style.display = 'none';
}

function renderSettingsModalBody() {
  const overlay = document.getElementById('settingsModalOverlay');
  if (!overlay) return;

  const activeThemeObj = ED_THEMES[edSettings.theme] || ED_THEMES.pilots_federation;
  let bodyHtml = '';

  if (settingsActiveTab === 'themes') {
    const filters = [
      { id: 'all', label: 'ALL (17)' },
      { id: 'standard', label: 'STANDARD' },
      { id: 'major', label: 'MAJOR POWERS' },
      { id: 'powerplay', label: 'POWERPLAY 2.0 (12)' }
    ];

    const filterPills = filters.map(f => `
      <button class="btn ${settingsThemeFilter === f.id ? '' : 'btn-outline'} btn-small"
              onclick="setThemeFilter('${f.id}')">${f.label}</button>
    `).join('');

    const themeCards = Object.entries(ED_THEMES)
      .filter(([, t]) => settingsThemeFilter === 'all' || t.category === settingsThemeFilter)
      .map(([id, t]) => {
        const isActive = id === edSettings.theme;
        const s0 = t.subthemes[0].vars;
        const s1 = t.subthemes[1].vars;
        const s2 = t.subthemes[2].vars;
        return `
          <div class="theme-card ${isActive ? 'active' : ''}" onclick="selectTheme('${id}')">
            <div class="theme-swatches">
              <span style="background:${s0['--ed-orange']};" title="${t.subthemes[0].name}"></span>
              <span style="background:${s0['--ed-highlight']};"></span>
              <span style="background:${s1['--ed-orange']};" title="${t.subthemes[1].name}"></span>
              <span style="background:${s2['--ed-orange']};" title="${t.subthemes[2].name}"></span>
            </div>
            <div class="theme-name">${t.name}</div>
            <div class="theme-subcount">${t.groupLabel} · ${t.subthemes.length} variants</div>
          </div>
        `;
      }).join('');

    const subthemePills = activeThemeObj.subthemes.map(sub => {
      const isAct = sub.id === edSettings.subtheme;
      return `
        <div class="subtheme-pill ${isAct ? 'active' : ''}" onclick="selectSubtheme('${sub.id}')">
          <div class="theme-swatches small" style="margin:0;">
            <span style="background:${sub.vars['--ed-orange']};"></span>
            <span style="background:${sub.vars['--ed-highlight']};"></span>
            <span style="background:${sub.vars['--ed-panel']}; border:1px solid ${sub.vars['--ed-border']};"></span>
          </div>
          <span>${sub.name}</span>
        </div>
      `;
    }).join('');

    const patternPills = ED_BG_PATTERNS.map(p => {
      const isAct = p.id === edSettings.bgPattern;
      return `<div class="pattern-pill ${isAct ? 'active' : ''}" onclick="selectBackgroundPattern('${p.id}')">${p.label}</div>`;
    }).join('');

    const brightPct = Math.round((edSettings.brightness ?? 1) * 100);

    bodyHtml = `
      <div style="margin-bottom:14px; padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div class="settings-section-label" style="margin-bottom:8px;">
          ACTIVE SUB-THEMES FOR: <span style="color:var(--ed-orange);">${activeThemeObj.name.toUpperCase()}</span>
        </div>
        <div class="subtheme-grid">${subthemePills}</div>
      </div>

      <div class="grid-2" style="margin-bottom:14px; gap:12px;">
        <div style="padding:10px 12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); display:flex; flex-direction:column; gap:10px; justify-content:space-between;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span class="settings-section-label" style="margin:0;">DISPLAY BRIGHTNESS</span>
              <span id="themeBrightVal" style="font-family:monospace; font-size:12px; font-weight:bold; color:var(--ed-orange);">${brightPct}%</span>
            </div>
            <input type="range" min="0.40" max="1.00" step="0.05" value="${edSettings.brightness ?? 1}"
                   oninput="applyBrightness(parseFloat(this.value)); document.getElementById('themeBrightVal').innerText = Math.round(parseFloat(this.value) * 100) + '%';">
          </div>

          <div style="border-top:1px dashed var(--ed-border); padding-top:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:7px; flex-wrap:wrap;">
              <span class="settings-section-label" style="margin:0;">EMBLEM ICONS (PP2.0 &amp; SUPERPOWERS)</span>
              <div style="display:flex; gap:5px;">
                <button class="btn ${(edSettings.ppIconStyle || 'color') === 'color' ? '' : 'btn-outline'} btn-small" onclick="selectPowerplayIconStyle('color')">COLOR</button>
                <button class="btn ${edSettings.ppIconStyle === 'white' ? '' : 'btn-outline'} btn-small" onclick="selectPowerplayIconStyle('white')">WHITE</button>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:5px; padding:6px 8px; background:rgba(0,0,0,0.38); border:1px solid rgba(140,172,208,0.16);">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="font-size:9px; color:#7f94ae; font-family:monospace; min-width:56px; letter-spacing:0.6px;">POWERS</span>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex:1; flex-wrap:wrap;">
                  ${typeof window.edPowerplayIcon === 'function' && window.ED_POWERPLAY_ICONS
                    ? Object.values(window.ED_POWERPLAY_ICONS).map(p => window.edPowerplayIcon(p.label, 16)).join('')
                    : '<span style="font-size:10px; color:#8ea3bc; font-family:monospace;">Loading...</span>'}
                </div>
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; border-top:1px dashed rgba(140,172,208,0.14); padding-top:4px;">
                <span style="font-size:9px; color:#7f94ae; font-family:monospace; min-width:56px; letter-spacing:0.6px;">SUPER</span>
                <div style="display:flex; align-items:center; gap:10px; flex:1; flex-wrap:wrap;">
                  ${typeof window.edSuperpowerIcon === 'function' && window.ED_SUPERPOWER_ICONS
                    ? Object.values(window.ED_SUPERPOWER_ICONS).map(sp => `<span style="display:inline-flex; align-items:center; gap:4px; font-family:monospace; font-size:9.5px; color:${sp.color};" title="${sp.label}">${window.edSuperpowerIcon(sp.label, 15)}<span>${sp.label.slice(0,3).toUpperCase()}</span></span>`).join('')
                    : ''}
                </div>
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; border-top:1px dashed rgba(140,172,208,0.14); padding-top:4px;">
                <span style="font-size:9px; color:#7f94ae; font-family:monospace; min-width:56px; letter-spacing:0.6px;">STATES</span>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex:1; flex-wrap:wrap;">
                  ${typeof window.edPowerplayStateIcon === 'function' && window.ED_POWERPLAY_STATE_ICONS
                    ? Object.values(window.ED_POWERPLAY_STATE_ICONS).map(s => window.edPowerplayStateIcon(s.label, 15)).join('')
                    : ''}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style="padding:10px 12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
          <div class="settings-section-label" style="margin-bottom:8px;">BACKGROUND PATTERN (10)</div>
          <div class="pattern-grid">${patternPills}</div>
        </div>
      </div>

      <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">
        ${filterPills}
      </div>

      <div class="theme-grid" style="max-height:310px; overflow-y:auto; padding-right:4px;">
        ${themeCards}
      </div>
    `;
  } else if (settingsActiveTab === 'map') {
    bodyHtml = buildMapVisualsSettingsHtml();
  } else if (settingsActiveTab === 'uplink') {
    bodyHtml = buildUplinkSettingsHtml();
  } else if (settingsActiveTab === 'system') {
    bodyHtml = buildSystemSettingsHtml();
    setTimeout(refreshSystemSettingsSetupInfo, 20);
    if (typeof window.refreshSystemSettingsUpdaterInfo === 'function') setTimeout(window.refreshSystemSettingsUpdaterInfo, 30);
  } else if (typeof buildCovasV2SettingsHtml === 'function') {
    bodyHtml = buildCovasV2SettingsHtml();
  } else {
    bodyHtml = `<div style="padding:20px; text-align:center; color:#8fa3bc; font-family:monospace;">COVAS 4.0 Voice Module loading...</div>`;
  }

  overlay.innerHTML = `
    <div class="card settings-window" style="margin:0; max-height:90vh; display:flex; flex-direction:column;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-orange); padding-bottom:10px; margin-bottom:14px; flex-shrink:0; gap:10px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
          <h2 style="margin:0; color:var(--ed-orange); font-size:16px; letter-spacing:2px;">⚙ COMMAND CENTER SETTINGS</h2>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn ${settingsActiveTab === 'themes' ? '' : 'btn-outline'} btn-small" data-settings-tab="themes" onclick="setSettingsTab('themes')">THEMES</button>
            <button class="btn ${settingsActiveTab === 'map' ? '' : 'btn-outline'} btn-small" data-settings-tab="map" onclick="setSettingsTab('map')">MAP VISUALS</button>
            <button class="btn ${settingsActiveTab === 'covas' ? '' : 'btn-outline'} btn-small" data-settings-tab="covas" onclick="setSettingsTab('covas')">COVAS VOICE</button>
            <button class="btn ${settingsActiveTab === 'uplink' ? '' : 'btn-outline'} btn-small" data-settings-tab="uplink" onclick="setSettingsTab('uplink')">UPLINK</button>
            <button class="btn ${settingsActiveTab === 'system' ? '' : 'btn-outline'} btn-small" data-settings-tab="system" onclick="setSettingsTab('system')">SYSTEM</button>
          </div>
        </div>
        <button class="btn btn-danger btn-small" onclick="closeSettingsModal()">X</button>
      </div>
      <div style="overflow-y:auto; flex:1; padding-right:4px;">
        ${bodyHtml}
      </div>
    </div>
  `;
}

// CC-16: Privacy-Safe Client Error Collector & Debug Log Export
window._edClientDebugErrors = window._edClientDebugErrors || [];

function edSanitizeDebugText(raw) {
  let s = String(raw ?? '');
  s = s.replace(/[A-Za-z]:[\\/]Users[\\/][^\\/\s"']+/gi, '<USERPROFILE>');
  s = s.replace(/file:\/\/\/[^\s"')]+/gi, '<LOCAL_FILE>');
  return s;
}

if (!window._edClientDebugHooked) {
  window._edClientDebugHooked = true;
  const recordClientErr = (kind, msg, src) => {
    try {
      window._edClientDebugErrors.push({
        ts: new Date().toISOString(),
        kind,
        message: edSanitizeDebugText(msg).slice(0, 500),
        source: edSanitizeDebugText(src || '').slice(0, 180)
      });
      if (window._edClientDebugErrors.length > 40) window._edClientDebugErrors.shift();
      const badge = document.getElementById('sysDebugErrBadge');
      if (badge) {
        const n = window._edClientDebugErrors.length;
        badge.className = `ed-badge ${n > 0 ? 'warn' : 'ok'}`;
        badge.innerText = `${n} CLIENT ERR`;
      }
    } catch (e) {}
  };
  window.addEventListener('error', (ev) => {
    const loc = ev && ev.filename ? `${ev.filename}:${ev.lineno || 0}:${ev.colno || 0}` : '';
    recordClientErr('ERROR', ev && ev.message ? ev.message : 'Script error', loc);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev ? ev.reason : '';
    const msg = r instanceof Error ? (r.stack || r.message) : String(r || 'Unhandled promise rejection');
    recordClientErr('PROMISE', msg, '');
  });
}

async function exportCommandCenterDebugLog(btnEl) {
  const origText = btnEl ? btnEl.innerText : '';
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerText = '⟳ GENERATING...';
  }
  try {
    let backendReport = { ok: false, error: 'Backend report unavailable' };
    try {
      const res = await fetch('/api/debug/report', { cache: 'no-store' });
      if (res.ok) backendReport = await res.json();
      else backendReport = { ok: false, httpStatus: res.status };
    } catch (fetchErr) {
      backendReport = { ok: false, error: edSanitizeDebugText(fetchErr && fetchErr.message ? fetchErr.message : String(fetchErr)) };
    }

    const storageSummary = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !/^ed_/i.test(k)) continue;
        const v = localStorage.getItem(k) || '';
        storageSummary[k] = `${v.length} chars`;
      }
    } catch (e) {}

    let covasInfo = null;
    try {
      const rawC = JSON.parse(localStorage.getItem('ed_covas_v2') || 'null');
      if (rawC && typeof rawC === 'object') {
        const evObj = rawC.events || {};
        covasInfo = {
          enabled: rawC.enabled !== false,
          voiceName: rawC.voiceName || '(default)',
          rate: rawC.rate ?? 1.02,
          pitch: rawC.pitch ?? 1.0,
          volume: rawC.volume ?? 0.9,
          activeProfile: rawC.activeProfile || 'default',
          includeCodexLore: rawC.includeCodexLore !== false,
          armedTriggers: Object.values(evObj).filter(Boolean).length,
          totalTriggers: Object.keys(evObj).length
        };
      }
    } catch (e) {}

    const clientReport = {
      exportedAt: new Date().toISOString(),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      screen: window.screen ? `${window.screen.width}x${window.screen.height}` : 'unknown',
      devicePixelRatio: Number(window.devicePixelRatio || 1),
      activeView: window.currentActiveView || 'unknown',
      explorerMode: window.explorerMainMode || 'live',
      activeFlightMode: (() => { try { return localStorage.getItem('ed_dash_active_flight_mode') || 'default'; } catch (e) { return 'default'; } })(),
      theme: `${edSettings.theme}/${edSettings.subtheme}`,
      bgPattern: edSettings.bgPattern,
      shutdownMode: edSettings.shutdownMode,
      covas: covasInfo,
      localStorageKeys: storageSummary,
      clientErrors: (window._edClientDebugErrors || []).slice(-40)
    };

    const lines = [
      '============================================================',
      ' ELITE DANGEROUS COMMAND CENTER — SANITIZED DEBUG REPORT',
      '============================================================',
      `Generated: ${new Date().toISOString()}`,
      `App Version: ${backendReport?.app?.version || 'unknown'} (${backendReport?.app?.mode || 'unknown'})`,
      'Privacy: Windows usernames, local paths, CMDR name, API keys & notes omitted.',
      '',
      '--- BACKEND & TELEMETRY DIAGNOSTICS ---',
      JSON.stringify(backendReport, null, 2),
      '',
      '--- FRONTEND & CLIENT DIAGNOSTICS ---',
      JSON.stringify(clientReport, null, 2),
      ''
    ];

    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
    const fileName = `EDCC-Debug-Log-${stamp}.txt`;
    const blob = new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    if (btnEl) {
      btnEl.innerText = '✓ EXPORTED';
      setTimeout(() => { btnEl.disabled = false; btnEl.innerText = origText; }, 2200);
    }
  } catch (err) {
    console.error('[DEBUG EXPORT] Failed:', err);
    if (btnEl) {
      btnEl.innerText = '✕ EXPORT FAILED';
      setTimeout(() => { btnEl.disabled = false; btnEl.innerText = origText; }, 2200);
    }
  }
}
window.exportCommandCenterDebugLog = exportCommandCenterDebugLog;

// Apply theme, brightness & background pattern immediately on load (no redundant storage POSTs)
applyTheme(edSettings.theme, edSettings.subtheme, false);