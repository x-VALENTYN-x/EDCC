// js/guide.js
// CC-05: In-App Command Guide & Operations Manual (accessible via [?] button in global topbar)
// v12: Updated Settings overview with IMMERSION effects & SYSTEM tab (Data Folder, Cache, Backup & Export).

window.commandGuideActiveSection = window.commandGuideActiveSection || 'overview';
window.commandGuideSearchQuery = window.commandGuideSearchQuery || '';

function guideEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function guideIcon(kind, color, size = 16) {
  if (typeof window.edMapIconSvg === 'function') {
    return window.edMapIconSvg(kind, color, size);
  }
  return '';
}

function guideHudIco(name, color = '') {
  if (typeof window.edHudIcon === 'function') {
    return window.edHudIcon(name, '', color ? `color:${color};` : '');
  }
  return '';
}

function openCommandGuideView() {
  if (window.currentActiveView === 'guide') {
    returnFromCommandGuide();
    return;
  }
  if (typeof showView === 'function') {
    showView('guide', null);
  }
}
window.openCommandGuideView = openCommandGuideView;

function returnFromCommandGuide() {
  const prev = window._lastNonGuideView || { view: 'dashboard', btnId: 'navDash' };
  const targetView = prev.view && prev.view !== 'guide' ? prev.view : 'dashboard';
  const targetBtn = document.getElementById(prev.btnId || 'navDash') || document.getElementById('navDash');
  if (typeof showView === 'function') {
    showView(targetView, targetBtn);
  }
}
window.returnFromCommandGuide = returnFromCommandGuide;

function selectCommandGuideSection(secId) {
  window.commandGuideActiveSection = secId || 'overview';
  window.commandGuideSearchQuery = '';
  const inp = document.getElementById('guideSearchInput');
  if (inp) inp.value = '';
  refreshCommandGuideBody();
}
window.selectCommandGuideSection = selectCommandGuideSection;

function setCommandGuideSearch(val) {
  window.commandGuideSearchQuery = String(val || '');
  refreshCommandGuideBody();
}
window.setCommandGuideSearch = setCommandGuideSearch;

function buildCommandGuideSections() {
  const starSq = (col, lbl) => `<span style="display:inline-block; width:11px; height:11px; background:${col}; vertical-align:middle; margin-right:6px;"></span><b>${lbl}</b>`;

  return [
    {
      id: 'overview',
      navLabel: 'OVERVIEW & LAYOUTS',
      kicker: 'SECTION 01 · COCKPIT ARCHITECTURE',
      title: 'Command Center Overview, Flight Modes & Layouts',
      summary: 'Command Center connects directly to your live Elite Dangerous journal telemetry with modular windows, multi-monitor pop-outs, custom Flight Modes, and zero manual data entry.',
      blocks: [
        {
          heading: 'Topbar & 3-Bar Navigation',
          items: [
            ['LIVE / OFFLINE Toggle', 'Displays cockpit telemetry link status. Click at any time to pause or resume live journal polling.'],
            ['EDIT LAYOUT / LOCK & SAVE', 'Unlocks drag-and-drop and corner resizing on every page (10px snap grid). Click LOCK & SAVE to persist exact coordinates automatically across restarts and monitor resolutions.'],
            ['⊞ WINDOWS', 'Context-aware panel manager. Shows or hides individual windows on whichever page or Explorer sub-tab is currently active.'],
            ['⚙ SETTINGS', 'Configure HUD Themes, Subthemes, Fonts, Density, Background Patterns, Map Visuals, COVAS 5.1 Voice Core, Comms Feed filters, Immersion visual alerts (EMP/Shields/Heat/Hull/FSD), and SYSTEM tools (Data Folder, Journal Path, Cache & Backup).'],
            ['⧉ NEW WINDOW ▾', 'Pop out any page (Dashboard, Explorer, System Ledger, Records, Cosmic Events, Fleet, Galaxy Plotter, CMDR Profile, Utility) onto a second or third monitor. Pop-out windows mute COVAS automatically to avoid echo.']
          ]
        },
        {
          heading: 'Dashboard HUD Flight Modes & Ship Auto-Switch',
          items: [
            ['Role Tabs (Bar 3)', 'Switch between GENERAL, EXPLORATION, COMBAT, HAULING, PASSENGERS, MINING, and MISSIONS in 1 click — each remembers its own open windows, positions, and active sub-tabs.'],
            ['+ New Tab / ✎ Edit Tabs / ⧉ Copy Layout', 'Create custom role tabs, rename or reorder existing tabs, or copy your window arrangement across multiple Flight Modes at once.'],
            ['Automatic Ship-Role Switching', "Assign a HUD Role to any ship on the FLEET page (or inside its Holo-Screen). Boarding or swapping ships in-game automatically switches your Dashboard to that vessel's Flight Mode."]
          ]
        }
      ]
    },
    {
      id: 'dashboard',
      navLabel: 'DASHBOARD MODULES',
      kicker: 'SECTION 02 · MODULAR COCKPIT PANELS',
      title: 'All 16 Dashboard Cockpit Windows',
      summary: 'Every Dashboard panel can be toggled under ⊞ WINDOWS, resized freely, and saved per Flight Mode.',
      table: {
        headers: ['MODULE', 'CATEGORY', 'PRIMARY FUNCTION'],
        rows: [
          ['Ship & Telemetry', 'Flight', 'Active vessel name/ID, main/SRV fuel bar with live Fuel Scooping ETA, SYS/ENG/WEP pips, and flight status switches.'],
          ['Variometer', 'Flight', 'Activates automatically on planetary approach. Gravity-aware vertical descent speed gauge, altitude, ground speed, heading, Lat/Lon, and Target Coordinate Bearing helper.'],
          ['Navigation', 'Navigation', 'Current system security, economy, faction, Powerplay 2.0 intel, plus tabbed ACTIVE ROUTE (in-game) and GALAXY PLOTTER (Spansh) lists with vertical fuel gauges.'],
          ['System Map', 'Navigation', 'Interactive 2D System Map and 1:1 3D Keplerian Orrery, 2-way linked with the Cartography body table.'],
          ['Cartography', 'Navigation', 'Compact full-system body table with ALL / ★ TO SCAN / HIGH VAL / BIO tabs, 4-way HUD icons, System Worth, and Unsold Carto/Exo KPIs.'],
          ['Exobiology', 'Navigation', 'Rotating Head-Up Bio-Radar compass with 500m/diversity sample rings, SRV/On-Foot surface telemetry strip, and auto-expanding 3-pip species accordions.'],
          ['Target & SLF', 'Combat', 'Locked target vessel, pilot rank, legal status, shields/hull bars, targeted subsystem health, and Ship-Launched Fighter status.'],
          ['Missions & Massacre', 'Combat', 'Active Mission Log with destination copy buttons, live countdown timers, CR payouts, and parallel Massacre Stack tracking per unique issuing faction.'],
          ['Jurisdiction Status', 'Combat', "Elite 4.5.0.0 5-pip Crime Tiers (Local Authority, Power, Pilots' Federation), 4-pip Ship Notoriety with flame indicator, illegal cargo/pax icons, Mercenary Coins & session bounties."],
          ['Space Signals & FSS', 'Combat', 'Pure live FSS space signals monitor (HGE, Encoded, Degraded, Mission Targets, AX/Thargoid NHSS, Combat Zones, Guardian Beacons & NSPs — excludes starports/stations).'],
          ['Inventory', 'Industry', 'Tabbed Cargo, Engineering Materials (with live max-cap bars), Encoded Data, and Odyssey Locker with search and quantity/category sorting.'],
          ['Mining Ops', 'Industry', 'Live Prospector Limpet scanner (mineral %, Core motherlode alerts), Refinery bins, Limpet counter with low warning, T/hr, ore cargo value, and system Ring Hotspots.'],
          ['Hauling & Trade', 'Industry', 'Cargo Hold capacity gauge, Break-Even purchase prices, live profit/ton & net profit, recent market trades, and active Delivery contracts.'],
          ['Passenger Manifest', 'Industry', 'Fitted cabin seat overview, onboard passenger groups, VIP / Wanted / Secretive scan alerts, destination copy buttons, countdown timers, and charter payouts.'],
          ['Comms', 'Comms', 'Unified live journal event feed and spoken COVAS transcript log with ALL / LOGS / COVAS tabs.'],
          ['Session Ledger', 'Comms', 'Compact session earnings overview: Bounties, Combat Bonds, Unsold Cartography, Unsold Exobiology, Systems on board, and Powerplay Merits.']
        ]
      }
    },
    {
      id: 'map',
      navLabel: 'SYSTEM MAP & 3D ORRERY',
      kicker: 'SECTION 03 · STELLAR CARTOGRAPHY',
      title: '2D System Map & 3D Keplerian Orrery',
      summary: 'Switch seamlessly between the classic horizontal Universal Cartographics schematic and a true 3D orbital simulator with procedural 3D planets.',
      blocks: [
        {
          heading: '2D System Map Features',
          items: [
            ['Orbital Facilities Bar', 'Displays 1 clean grouped button per present orbital category (STRONGHOLDS, STARPORTS, STATIONS/OUTPOSTS, MEGASHIPS, INSTALLATIONS, BEACONS, CARRIERS) with zero clutter or scrollbars. Click any button to inspect the full scrollable dossier and play COVAS briefings.'],
            ['Left Overlay Dock', 'Toggle CLEAR MAP / SHOW ALL, ORB (orbital bar), SITES (planetary surface ports & engineer bases — OFF by default), SCAN (DSS badges), BIO (DNA badges), MINE (ring hotspots), and YOU (live ship/SRV/foot locator pin).'],
            ['Binary & Circumbinary Geometry', 'Multi-star systems render stepped dendrogram brackets on the left; circumbinary planet rows display the Universal Cartographics X barycenter marker and segmented binary pair axes.'],
            ['Right-Docked Dossier Popup', 'Click any star, planet, moon, asteroid belt, or facility icon to open its full telemetry dossier without obscuring the map. Click ◎ to center or COVAS for a spoken briefing.']
          ]
        },
        {
          heading: '3D Keplerian Orrery & Planet Rendering',
          items: [
            ['COMPACT vs 1:1 SCALE', 'Opens in COMPACT mode by default for an uncluttered overview; switch to 1:1 SCALE anytime for true physical orbital proportions with a dynamic distance scale bar.'],
            ['Live Time Warp', 'Use LIVE (1×), ⏸ Pause, or the time-warp slider (up to 1 week/sec) to watch real Keplerian orbits, axial tilts, retrograde spins, and planetary ring shadows evolve.'],
            ['Data-Driven Planetary Surfaces', 'Procedural 3D spheres reflect Journal composition, temperature, volcanism, rings, Sudarsky Gas Giant classes, and Odyssey rare atmosphere thresholds (Golden Ammonia ≤ 161K, Blue Argon/Neon with Volcanism, Red-Pink Oxygen ≥ 0.087 atm).']
          ]
        }
      ]
    },
    {
      id: 'explorer',
      navLabel: 'EXPLORER & RECORDS',
      kicker: 'SECTION 04 · DEEP-SPACE DISCOVERY',
      title: 'Explorer, System Ledger, Records & Cosmic Events',
      summary: 'Dedicated exploration suite under the EXPLORER tab covering live scanning, permanent system history, 34 career records, and orbital conjunction tracking.',
      blocks: [
        {
          heading: 'Live System & Exobiology Intelligence',
          items: [
            ['Scan Advice & DSS Tracking', 'Automatically flags Earth-Like, Water, Ammonia, and Terraformable worlds plus high-value Exobiology targets. Populated core systems and manually ignored systems stay quiet.'],
            ['Unregistered & First Footfall Rules', "Strictly enforces Pilots' Federation eligibility: populated systems, non-landable bodies, gravity ≥ 2.7G, and temperatures > 800K are excluded from First Footfall / Unregistered alerts."],
            ['Probable Exobiology Estimator', 'Before DSS surface scanning, predicts likely species with probability percentages sorted highest-to-lowest, plus live 5× First Logged payout projections.'],
            ['4-Way Signal Icon Toggle', 'Cycle between HUD, HUD+TXT, EMOJI, and EMOJI+TXT icon styles — synchronized between Explorer and Dashboard Cartography.']
          ]
        },
        {
          heading: 'System Ledger, Codex Extremes & Cosmic Events',
          items: [
            ['System Ledger', 'Permanent searchable archive of every visited system with Cartography/Exobiology sold status, full 2D/3D System Map replay, and bulk cleanup tools.'],
            ['Records (34 Codex Extremes)', 'Tracks planetary, stellar, and system career extremes alongside galactic milestones and Top 10 / 25 leaderboards. Breaking a record triggers a live COVAS announcement.'],
            ['Cosmic Events', 'Computes 3D Keplerian Minimum Orbit Intersection Distances (MOID) across your visited systems to detect colliding moons and ring-grazing orbits, complete with live countdown clocks and a ★ PEAK jump button in 3D Orrery.']
          ]
        }
      ]
    },
    {
      id: 'plotter',
      navLabel: 'GALAXY PLOTTER',
      kicker: 'SECTION 05 · DEEP-SPACE ASTROGATION',
      title: 'Spansh Neutron Highway & Exact Galaxy Plotter',
      summary: 'Plan long-range Neutron Jet Boost highways or exact jump-by-jump fuel-simulated trajectories directly inside Command Center.',
      blocks: [
        {
          heading: 'Routing Modes & Ship Sync',
          items: [
            ['Neutron Plotter', 'Fast Jet Boost routing supporting 4× Standard Neutron, 6× Caspian Explorer Mk II (auto-detected), and 1.5× White Dwarf supercharges with adjustable efficiency.'],
            ['Exact Galaxy Plotter', 'Full jump-by-jump fuel mass simulation including tank capacity, cargo weight, Guardian FSD Booster range, mandatory scoop stops, and FSD injections.'],
            ['Live Ship Auto-Sync', "Automatically reads your active ship's Loadout (FSD engineering, tank size, unladen mass, booster, cargo) and current system."]
          ]
        },
        {
          heading: 'Hands-Free Cockpit Workflow',
          items: [
            ['Instant HUD Activation', 'As soon as a route finishes calculating, it activates automatically on your Dashboard NAVIGATION panel under the GALAXY PLOTTER tab.'],
            ['Background AUTO-COPY', 'Copies the next waypoint directly to the Windows clipboard — even while Elite Dangerous is in the foreground. Just press Ctrl+V in the Galaxy Map. Toggle AUTO-COPY / MANUAL COPY anytime.'],
            ['Auto-Advance & Fuel Gauges', 'Every FSDJump automatically advances the route, copies the next waypoint, updates vertical tank gauges (green → orange → red / gold REFUEL), and queues a COVAS waypoint callout cleanly behind your normal arrival briefing.']
          ]
        }
      ]
    },
    {
      id: 'covas',
      navLabel: 'COVAS 5.1 VOICE CORE',
      kicker: 'SECTION 06 · ONBOARD VOICE ASSISTANT',
      title: 'COVAS 5.1 Voice Engine & Briefings',
      summary: 'In-universe speech synthesis with 51 configurable triggers across 7 categories, role profiles, natural briefings, and instant audio stop.',
      blocks: [
        {
          heading: 'Voice Controls & Profiles',
          items: [
            ['7 Collapsible Trigger Categories', 'Fine-tune Exploration & Scanning, Exobiology & Surface, Navigation & Fuel, Farming & Mining, Flight Ops & Docking, Combat & Tactical, and Standing / Law / On-Foot inside ⚙ SETTINGS → COVAS VOICE.'],
            ['Role Profiles & ▶ Previews', 'Switch instantly between DEFAULT, EXPLORER, EXOBIO, COMBAT, MINING & FARM, MINIMAL, ALL, or NONE. Click ▶ next to any trigger to preview its voice line.'],
            ['Startup Briefing', 'Greets you upon clicking CONNECT TO COCKPIT with your current location (station/concourse/body), active ship, open mission count, and optional unsold exploration data advisory.'],
            ['Global Waveform Pill & Instant Stop', 'Whenever COVAS speaks, an animated waveform pill appears in the top bar (and on the active COVAS button). Click it to silence COVAS immediately.']
          ]
        }
      ]
    },
    {
      id: 'legend',
      navLabel: 'ICONS & MAP LEGEND',
      kicker: 'SECTION 07 · VISUAL SYMBOLOGY',
      title: 'HUD Icons, Facilities & Star Classification Legend',
      summary: 'Live reference of the vector symbols used across the 2D System Map, 3D Orrery, Explorer, and Dashboard.',
      legendGrid: [
        { icon: guideIcon('coriolis', '#ff9838', 18), label: 'Starport (Coriolis / Orbis / Ocellus)', desc: 'Major dockable orbital starports (Large pads).' },
        { icon: guideIcon('outpost', '#f0b86e', 18), label: 'Orbital Outpost', desc: 'Small & Medium landing pad orbital outpost.' },
        { icon: guideIcon('stronghold_carrier', '#ff6e4a', 18), label: 'Stronghold Carrier', desc: 'Powerplay 2.0 Stronghold Carrier.' },
        { icon: guideIcon('fleet_carrier', '#c89eff', 18), label: 'Fleet / Squadron Carrier', desc: 'Commander-owned mobile carrier.' },
        { icon: guideIcon('megaship_dockable', '#ffca57', 18), label: 'Megaship / Dredger', desc: 'Dockable or non-dockable capital megaship.' },
        { icon: guideIcon('installation', '#7de8ff', 18), label: 'Space Installation', desc: 'Orbital facility or non-dockable point of interest.' },
        { icon: guideIcon('tourist_beacon', '#5cb8ff', 18), label: 'Tourist Beacon', desc: 'Orbital lore or sightseeing beacon.' },
        { icon: guideIcon('engineer_base', '#ffd166', 18), label: 'Engineer Base', desc: 'Planetary Engineer workshop (shown when SITES is ON).' },
        { icon: guideIcon('surface_port', '#38d9ff', 18), label: 'Surface Port / Settlement', desc: 'Planetary starport or Odyssey settlement.' },
        { icon: guideIcon('dna', '#00ff66', 18), label: 'Exobiology Signals', desc: 'Confirmed or FSS biological signals on planet.' },
        { icon: guideIcon('mining', '#ffd166', 18), label: 'Mining / Ring Hotspots', desc: 'DSS ring hotspots or high-value reserves.' },
        { icon: guideIcon('you', '#00d1ff', 18), label: 'Live YOU Locator', desc: 'Current Ship, SRV, or On-Foot position.' },
        { icon: guideHudIco('boot', '#ff7100'), label: 'First Footfall Open', desc: 'Eligible world with no prior Commander footfall (5× Exobio bonus).' },
        { icon: guideHudIco('flag', '#00ff66'), label: 'First Footfall Claimed', desc: 'You hold First Footfall on this body.' }
      ],
      starLegend: [
        starSq('#00ff66', 'SCOOPABLE (KGBFOAM)') + ' — O, B, A, F, G, K, M main-sequence fuel stars.',
        starSq('#00d1ff', 'FSD BOOST STAR') + ' — Neutron Star (4× / 6×) or White Dwarf (1.5×).',
        starSq('#ff3333', 'NON-SCOOPABLE') + ' — Brown Dwarfs (L, T, Y), T-Tauri, Black Holes & exotic stars.'
      ]
    },
    {
      id: 'hotkeys',
      navLabel: 'HOTKEYS & CONTROLS',
      kicker: 'SECTION 08 · COCKPIT INPUT REFERENCE',
      title: 'Keyboard Shortcuts & Map Controls',
      summary: 'Quick reference for navigating Command Center, the 2D System Map, and the 3D Keplerian Orrery.',
      table: {
        headers: ['INPUT / KEY', 'CONTEXT', 'ACTION'],
        rows: [
          ['ENTER / SPACE', 'Startup Screen', 'Trigger CONNECT TO COCKPIT and unlock COVAS audio'],
          ['F11 or ⛶', 'Global', 'Toggle fullscreen mode'],
          ['ESC', 'Global', 'Close active popup, modal, or exit fullscreen System Map'],
          ['Left-Drag', '2D System Map', 'Pan camera smoothly across the system'],
          ['Left-Drag', '3D Orrery', 'Orbit 3D camera (yaw & pitch)'],
          ['Right-Drag / Shift+Drag', '3D Orrery', 'Pan 3D camera across the ecliptic plane'],
          ['Mouse Wheel / Z · X', '2D Map & 3D Orrery', 'Zoom in / out smoothly (cursor-anchored in 2D)'],
          ['W / A / S / D', 'Hovering Map / Orrery', 'Smooth camera pan (hold SHIFT for 2× speed)'],
          ['Q / E / R / F', '3D Orrery', 'Smooth keyboard yaw (Q/E) and pitch (R/F)'],
          ['SPACE', '3D Orrery', 'Pause / resume orbital simulation time'],
          ['H', '2D Map & 3D Orrery', 'Home — snap camera cleanly back to Primary Star'],
          ['Double-Click Body', '2D Map & 3D Orrery', 'Center / lock camera focus on selected body'],
          ['Click Corner Gizmo', '2D Map & 3D Orrery', 'Center on Primary Star (2D) or reset to ISO angle (3D)']
        ]
      }
    }
  ];
}

function renderSectionCardHtml(sec) {
  let bodyHtml = '';

  if (Array.isArray(sec.blocks)) {
    bodyHtml += sec.blocks.map(bl => `
      <div style="margin-top:12px; padding:10px 12px; background:rgba(0,0,0,0.44); border:1px solid var(--ed-border);">
        <div style="font-family:monospace; font-size:11.5px; font-weight:bold; letter-spacing:1.2px; color:var(--ed-orange); margin-bottom:8px; text-transform:uppercase;">${guideEsc(bl.heading)}</div>
        <div style="display:flex; flex-direction:column; gap:7px;">
          ${bl.items.map(([k, v]) => `
            <div style="display:grid; grid-template-columns: minmax(160px, 230px) 1fr; gap:10px; padding:5px 0; border-bottom:1px dashed rgba(255,255,255,0.06); font-size:12.5px; line-height:1.45;">
              <div style="color:#ffffff; font-weight:bold; font-family:monospace; font-size:11.5px;">${guideEsc(k)}</div>
              <div style="color:#c2d2e4;">${guideEsc(v)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');
  }

  if (sec.table) {
    bodyHtml += `
      <div style="margin-top:12px; border:1px solid var(--ed-border); background:rgba(0,0,0,0.44); overflow-x:auto;">
        <table style="width:100%; border-collapse:collapse; font-family:monospace; font-size:11.5px;">
          <thead>
            <tr style="background:rgba(0,209,255,0.08); border-bottom:1px solid var(--ed-border); color:var(--ed-highlight); text-align:left; font-size:10.5px;">
              ${sec.table.headers.map(h => `<th style="padding:7px 10px; letter-spacing:1px;">${guideEsc(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${sec.table.rows.map(row => `
              <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                <td style="padding:6px 10px; color:#ffffff; font-weight:bold; white-space:nowrap;">${guideEsc(row[0])}</td>
                <td style="padding:6px 10px; color:var(--ed-orange); white-space:nowrap;">${guideEsc(row[1])}</td>
                <td style="padding:6px 10px; color:#c2d2e4; font-family:var(--ed-font-main); font-size:12.5px; line-height:1.4;">${guideEsc(row[2])}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  if (Array.isArray(sec.legendGrid)) {
    bodyHtml += `
      <div style="margin-top:12px; display:grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap:8px;">
        ${sec.legendGrid.map(it => `
          <div style="display:flex; align-items:flex-start; gap:10px; padding:8px 10px; background:rgba(0,0,0,0.46); border:1px solid var(--ed-border);">
            <div style="width:26px; height:26px; display:flex; align-items:center; justify-content:center; background:rgba(255,255,255,0.04); border:1px solid rgba(140,172,208,0.22); flex-shrink:0;">
              ${it.icon || '●'}
            </div>
            <div style="min-width:0;">
              <div style="font-family:monospace; font-size:11.5px; font-weight:bold; color:#fff;">${guideEsc(it.label)}</div>
              <div style="font-size:11.5px; color:#9bb0c9; margin-top:2px; line-height:1.35;">${guideEsc(it.desc)}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  if (Array.isArray(sec.starLegend)) {
    bodyHtml += `
      <div style="margin-top:12px; padding:10px 12px; background:rgba(0,0,0,0.46); border:1px solid var(--ed-border); display:flex; flex-direction:column; gap:6px; font-family:monospace; font-size:11.5px; color:#d2e0ef;">
        <div style="font-size:10.5px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1.2px; margin-bottom:2px;">STAR FUEL CLASSIFICATION SQUARES</div>
        ${sec.starLegend.map(line => `<div>${line}</div>`).join('')}
      </div>
    `;
  }

  return `
    <div style="padding:16px 18px; background:rgba(10, 16, 26, 0.86); border:1px solid var(--ed-border); border-left:3px solid var(--ed-highlight); margin-bottom:14px;">
      <div style="font-family:monospace; font-size:10px; color:var(--ed-highlight); letter-spacing:1.6px; font-weight:bold; margin-bottom:4px;">${guideEsc(sec.kicker)}</div>
      <h2 style="margin:0 0 6px 0; font-size:18px; color:#ffffff; letter-spacing:1px;">${guideEsc(sec.title)}</h2>
      <div style="font-size:13px; color:#9bb0c9; line-height:1.45;">${guideEsc(sec.summary)}</div>
      ${bodyHtml}
    </div>
  `;
}

function refreshCommandGuideBody() {
  const navBox = document.getElementById('guideSidebarNav');
  const mainBox = document.getElementById('guideMainPane');
  if (!mainBox) return;

  const sections = buildCommandGuideSections();
  const q = (window.commandGuideSearchQuery || '').trim().toLowerCase();
  const activeId = window.commandGuideActiveSection || 'overview';

  if (navBox) {
    navBox.innerHTML = sections.map((sec, idx) => {
      const isAct = !q && sec.id === activeId;
      return `
        <button type="button" onclick="selectCommandGuideSection('${sec.id}')" style="display:flex; align-items:center; gap:8px; width:100%; text-align:left; padding:8px 10px; background:${isAct ? 'rgba(0,209,255,0.14)' : 'rgba(0,0,0,0.40)'}; border:1px solid ${isAct ? 'var(--ed-highlight)' : 'rgba(140,172,208,0.18)'}; border-left:3px solid ${isAct ? 'var(--ed-orange)' : 'transparent'}; color:${isAct ? '#ffffff' : '#9bb0c9'}; font-family:monospace; font-size:11px; font-weight:bold; letter-spacing:0.8px; cursor:pointer;">
          <span style="color:${isAct ? 'var(--ed-orange)' : '#5d738d'}; font-size:10px;">0${idx + 1}</span>
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${guideEsc(sec.navLabel)}</span>
        </button>
      `;
    }).join('');
  }

  if (q) {
    const matched = sections.filter(sec => JSON.stringify(sec).toLowerCase().includes(q));
    if (matched.length === 0) {
      mainBox.innerHTML = `
        <div style="padding:36px; text-align:center; font-family:monospace; color:#7789a0; border:1px dashed var(--ed-border);">
          No guide entries matched "<b style="color:#fff;">${guideEsc(q)}</b>". Try searching for <i>COVAS</i>, <i>Orrery</i>, <i>Plotter</i>, <i>Exobiology</i>, or <i>Hotkeys</i>.
        </div>
      `;
      return;
    }
    mainBox.innerHTML = `
      <div style="font-family:monospace; font-size:11px; color:var(--ed-highlight); margin-bottom:10px;">
        SEARCH RESULTS FOR "${guideEsc(q.toUpperCase())}" — ${matched.length} SECTION${matched.length === 1 ? '' : 'S'} MATCHED
      </div>
      ${matched.map(renderSectionCardHtml).join('')}
    `;
    mainBox.scrollTop = 0;
    return;
  }

  const activeSec = sections.find(s => s.id === activeId) || sections[0];
  const curIdx = sections.indexOf(activeSec);
  const prevSec = curIdx > 0 ? sections[curIdx - 1] : null;
  const nextSec = curIdx < sections.length - 1 ? sections[curIdx + 1] : null;

  const pagerHtml = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:4px; padding-top:10px; border-top:1px dashed var(--ed-border);">
      <div>${prevSec ? `<button type="button" class="btn btn-outline btn-small" onclick="selectCommandGuideSection('${prevSec.id}')">← ${guideEsc(prevSec.navLabel)}</button>` : ''}</div>
      <div>${nextSec ? `<button type="button" class="btn btn-outline btn-small" onclick="selectCommandGuideSection('${nextSec.id}')">${guideEsc(nextSec.navLabel)} →</button>` : ''}</div>
    </div>
  `;

  mainBox.innerHTML = renderSectionCardHtml(activeSec) + pagerHtml;
  mainBox.scrollTop = 0;
}

function renderCommandGuideView(content) {
  if (!content) return;

  if (typeof setSubNavPageActions === 'function') {
    setSubNavPageActions(`
      <div class="subnav-actions-group">
        <span class="subnav-meta-text">COMMAND CENTER OPERATIONS MANUAL · FIELD GUIDE &amp; REFERENCE</span>
      </div>
      <div class="subnav-actions-group">
        <input id="guideSearchInput" type="text" value="${guideEsc(window.commandGuideSearchQuery)}" placeholder="Search features, icons, shortcuts..." oninput="setCommandGuideSearch(this.value)" style="width:240px; padding:3px 8px; font-family:monospace; font-size:11px;">
        <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="if(typeof exportCommandCenterDebugLog==='function') exportCommandCenterDebugLog(this)" title="Download a privacy-sanitized diagnostic report (.txt) for bug reports">↓ EXPORT DEBUG LOG</button>
        <button type="button" class="btn btn-outline btn-small" onclick="returnFromCommandGuide()">← RETURN</button>
      </div>
    `);
  }

  content.innerHTML = `
    <div id="commandGuideRoot" style="flex:1; min-height:0; display:grid; grid-template-columns: 240px 1fr; gap:14px; align-items:stretch; overflow:hidden;">
      <aside class="hud-panel card" style="margin:0; padding:12px; display:flex; flex-direction:column; min-height:0;">
        <div style="font-family:monospace; font-size:11px; font-weight:bold; letter-spacing:1.4px; color:var(--ed-orange); border-bottom:1px solid var(--ed-border); padding-bottom:7px; margin-bottom:8px; flex-shrink:0;">
          GUIDE CHAPTERS
        </div>
        <div id="guideSidebarNav" style="flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:5px; padding-right:2px;"></div>
        <div style="margin-top:10px; padding-top:8px; border-top:1px dashed var(--ed-border); font-family:monospace; font-size:10px; color:#7789a0; line-height:1.4;">
          Tip: Click <b>?</b> in the top bar anytime to toggle between the Command Guide and your active view.
        </div>
      </aside>

      <main id="guideMainPane" class="hud-panel card" style="margin:0; padding:14px; flex:1; min-height:0; overflow-y:auto;"></main>
    </div>
  `;

  refreshCommandGuideBody();
}
window.renderCommandGuideView = renderCommandGuideView;
