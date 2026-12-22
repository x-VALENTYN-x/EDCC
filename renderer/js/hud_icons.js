// js/hud_icons.js
// Monochrome Technical HUD SVG + Colored Emoji Icon Kit, Unified 4-Way Signal Display Mode Controller,
// High-Resolution Vector System Map Icon Library (20+ Custom ED Wireframe SVG Icons for DOM & Canvas)
// + CC-07: Official Superpower (4) & Powerplay 2.0 Ascendancy (12) Custom Vector SVG Emblem Library

(function initHudIcons() {
  const SVG_OPEN = '<svg class="ed-hud-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  const SVG24_OPEN = '<svg class="ed-hud-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

  // =========================================================================
  // 20 HIGH-DETAIL CUSTOM VECTOR WIREFRAME ICONS (24x24 VIEWBOX)
  // Used directly on the 2D System Map / 3D Orrery Canvas, Tooltips & Left Overlay Bar
  // =========================================================================
  const ED_MAP_ICON_BODIES = {
    // 1. CORIOLIS STARPORT — Classic faceted cuboctahedron + center mailslot
    coriolis: `
      <polygon points="12,2.2 19.6,6.4 19.6,17.6 12,21.8 4.4,17.6 4.4,6.4" fill="currentColor" fill-opacity="0.14"/>
      <polygon points="12,4.5 17.5,12 12,19.5 6.5,12" stroke-width="1.35"/>
      <path d="M4.4 6.4L12 4.5L19.6 6.4M4.4 17.6L12 19.5L19.6 17.6M4.4 6.4L6.5 12L4.4 17.6M19.6 6.4L17.5 12L19.6 17.6" stroke-width="1.05" stroke-opacity="0.72"/>
      <rect x="9.4" y="10.9" width="5.2" height="2.2" rx="0.5" fill="currentColor" fill-opacity="0.35"/>
      <line x1="10.3" y1="12" x2="13.7" y2="12" stroke-width="1.4"/>
    `,

    // 2. ORBIS STARPORT — Double habitat ring + 3 radial spokes + central docking hub
    orbis: `
      <circle cx="12" cy="12" r="9.4" fill="currentColor" fill-opacity="0.10" stroke-width="1.55"/>
      <circle cx="12" cy="12" r="6.9" stroke-width="1.15" stroke-opacity="0.82"/>
      <circle cx="12" cy="12" r="3.1" fill="currentColor" fill-opacity="0.22" stroke-width="1.4"/>
      <line x1="12" y1="5.1" x2="12" y2="8.9" stroke-width="1.35"/>
      <line x1="6.1" y1="15.4" x2="9.3" y2="13.5" stroke-width="1.35"/>
      <line x1="17.9" y1="15.4" x2="14.7" y2="13.5" stroke-width="1.35"/>
      <line x1="10.6" y1="12" x2="13.4" y2="12" stroke-width="1.45"/>
    `,

    // 3. OCELLUS STARPORT — Spherical habitat dome + concentric docking ring + mailslot
    ocellus: `
      <circle cx="12" cy="12" r="9.3" fill="currentColor" fill-opacity="0.12" stroke-width="1.55"/>
      <circle cx="12" cy="12" r="6.2" stroke-width="1.2"/>
      <circle cx="12" cy="12" r="3.4" fill="currentColor" fill-opacity="0.24" stroke-width="1.35"/>
      <path d="M12 2.7v3.1M12 18.2v3.1M2.7 12h3.1M18.2 12h3.1" stroke-width="1.15" stroke-opacity="0.78"/>
      <line x1="10.2" y1="12" x2="13.8" y2="12" stroke-width="1.6"/>
    `,

    // 4. DODEC STARPORT — Iconic pentagonal dodecahedron + recessed mailslot
    dodec: `
      <polygon points="12,2.1 19.2,5.3 21.4,12.8 16.5,19.8 7.5,19.8 2.6,12.8 4.8,5.3" fill="currentColor" fill-opacity="0.14" stroke-width="1.5"/>
      <polygon points="12,5.8 17.1,9.5 15.2,15.6 8.8,15.6 6.9,9.5" stroke-width="1.35"/>
      <path d="M12 2.1v3.7M19.2 5.3L17.1 9.5M16.5 19.8L15.2 15.6M7.5 19.8L8.8 15.6M4.8 5.3L6.9 9.5" stroke-width="1.05" stroke-opacity="0.72"/>
      <line x1="9.8" y1="11.6" x2="14.2" y2="11.6" stroke-width="1.7"/>
    `,

    // 5. ASTEROID BASE — Craggy organic rock body + recessed illuminated mailslot + craters
    asteroid_base: `
      <path d="M7.2 3.4L12.6 2.3L18.2 4.6L21.3 9.4L20.1 15.8L15.8 20.6L9.2 21.2L4.2 17.6L2.7 11.4L4.4 6.2Z" fill="currentColor" fill-opacity="0.16" stroke-width="1.5"/>
      <polygon points="8.6,9.2 15.4,9.2 16.6,12 15.4,14.8 8.6,14.8 7.4,12" fill="currentColor" fill-opacity="0.22" stroke-width="1.3"/>
      <line x1="9.8" y1="12" x2="14.2" y2="12" stroke-width="1.6"/>
      <circle cx="7.4" cy="6.6" r="1.0" stroke-width="1.0" stroke-opacity="0.72"/>
      <circle cx="16.4" cy="17.2" r="1.15" stroke-width="1.0" stroke-opacity="0.72"/>
      <circle cx="17.3" cy="7.4" r="0.85" stroke-width="1.0" stroke-opacity="0.72"/>
    `,

    // 6. ORBITAL OUTPOST — Modular landing pads + central hub + comms mast
    outpost: `
      <rect x="9.1" y="9.1" width="5.8" height="5.8" rx="0.8" fill="currentColor" fill-opacity="0.24" stroke-width="1.45"/>
      <rect x="2.6" y="10.2" width="4.4" height="3.6" rx="0.5" fill="currentColor" fill-opacity="0.14" stroke-width="1.3"/>
      <rect x="17" y="10.2" width="4.4" height="3.6" rx="0.5" fill="currentColor" fill-opacity="0.14" stroke-width="1.3"/>
      <line x1="7" y1="12" x2="9.1" y2="12" stroke-width="1.35"/>
      <line x1="14.9" y1="12" x2="17" y2="12" stroke-width="1.35"/>
      <path d="M12 9.1V3.4M9.8 5.2h4.4M12 14.9v5.2M9.2 18.6h5.6" stroke-width="1.35"/>
      <circle cx="12" cy="3.2" r="0.9" fill="currentColor"/>
    `,

    // 7. FLEET CARRIER — Drake-class arrowhead hull + bridge + dorsal landing pads
    fleet_carrier: `
      <path d="M12 2.2L15.6 9.8L19.6 13.8V19.6L15.4 18.2L14.2 21H9.8L8.6 18.2L4.4 19.6V13.8L8.4 9.8Z" fill="currentColor" fill-opacity="0.18" stroke-width="1.45"/>
      <line x1="12" y1="5.2" x2="12" y2="17.8" stroke-width="1.15" stroke-opacity="0.82"/>
      <rect x="10.4" y="8.6" width="3.2" height="2.2" fill="currentColor" fill-opacity="0.35" stroke-width="1.0"/>
      <rect x="10.4" y="12.6" width="3.2" height="2.6" fill="currentColor" fill-opacity="0.35" stroke-width="1.0"/>
      <path d="M7.2 14.5v3.1M16.8 14.5v3.1" stroke-width="1.1" stroke-opacity="0.8"/>
    `,

    // 8. DECOMMISSIONED FLEET CARRIER — Carrier hull crossed out
    fleet_carrier_decom: `
      <path d="M12 3L15.2 10L18.8 13.6V18.8L15 17.6L14 20.2H10L9 17.6L5.2 18.8V13.6L8.8 10Z" fill="currentColor" fill-opacity="0.10" stroke-width="1.25" stroke-opacity="0.72"/>
      <line x1="3.4" y1="3.4" x2="20.6" y2="20.6" stroke-width="2.1"/>
      <line x1="20.6" y1="3.4" x2="3.4" y2="20.6" stroke-width="2.1"/>
    `,

    // 9. SQUADRON CARRIER — Reinforced wide-wing carrier + triple squadron chevron insignia
    squadron_carrier: `
      <path d="M12 2.2L16.2 9.4L20.8 13.6V19.8L16 18.2L14.4 21.2H9.6L8 18.2L3.2 19.8V13.6L7.8 9.4Z" fill="currentColor" fill-opacity="0.18" stroke-width="1.5"/>
      <path d="M9.4 10.6L12 8.4L14.6 10.6" stroke-width="1.55"/>
      <path d="M9.4 13.8L12 11.6L14.6 13.8" stroke-width="1.55"/>
      <path d="M9.4 17.0L12 14.8L14.6 17.0" stroke-width="1.55"/>
    `,

    // 9b. POWERPLAY 2.0 STRONGHOLD CARRIER — Armored hexagonal bastion shield + carrier wings + power core
    stronghold_carrier: `
      <polygon points="12,1.9 20.4,5.8 18.8,15.6 12,22.1 5.2,15.6 3.6,5.8" fill="currentColor" fill-opacity="0.18" stroke-width="1.55"/>
      <polygon points="12,4.8 17.2,7.4 16.0,14.2 12,18.4 8.0,14.2 6.8,7.4" fill="currentColor" fill-opacity="0.14" stroke-width="1.2"/>
      <path d="M12 7.2L14.4 11.4L12 15.2L9.6 11.4Z" fill="currentColor" fill-opacity="0.48" stroke-width="1.2"/>
      <path d="M3.6 9.6h3.2M17.2 9.6h3.2" stroke-width="1.4"/>
    `,

    // 10. DOCKABLE MEGASHIP / GENERATION SHIP — Triangular superstructure + mailslot
    megaship_dockable: `
      <polygon points="3.2,5.0 20.8,5.0 15.8,19.8 8.2,19.8" fill="currentColor" fill-opacity="0.15" stroke-width="1.5"/>
      <polygon points="6.6,7.4 17.4,7.4 14.2,16.8 9.8,16.8" stroke-width="1.15" stroke-opacity="0.78"/>
      <rect x="9.6" y="10.2" width="4.8" height="2.4" rx="0.5" fill="currentColor" fill-opacity="0.35" stroke-width="1.2"/>
      <line x1="12" y1="12.6" x2="12" y2="19.8" stroke-width="1.2"/>
    `,

    // 11. NON-DOCKABLE MEGASHIP — Industrial truss + cargo tanks + no-docking badge
    megaship_nondockable: `
      <line x1="3.4" y1="16.4" x2="17.2" y2="2.8" stroke-width="1.65"/>
      <rect x="4.5" y="9.2" width="3.2" height="4.8" rx="0.6" transform="rotate(-45 6.1 11.6)" fill="currentColor" fill-opacity="0.22" stroke-width="1.2"/>
      <rect x="9.1" y="4.6" width="3.2" height="4.8" rx="0.6" transform="rotate(-45 10.7 7.0)" fill="currentColor" fill-opacity="0.22" stroke-width="1.2"/>
      <path d="M13.6 3.4l3.8 3.8M5.8 11.2l3.8 3.8" stroke-width="1.15" stroke-opacity="0.78"/>
      <circle cx="17.2" cy="17.2" r="4.1" fill="#060c16" stroke-width="1.5"/>
      <line x1="14.5" y1="19.9" x2="19.9" y2="14.5" stroke-width="1.5"/>
    `,

    // 12. SPACE INSTALLATION — Official ED System Map diagonal X-cross + central ring + 4 corner node pods
    installation: `
      <line x1="5.2" y1="5.2" x2="18.8" y2="18.8" stroke-width="1.75"/>
      <line x1="18.8" y1="5.2" x2="5.2" y2="18.8" stroke-width="1.75"/>
      <circle cx="12" cy="12" r="2.8" fill="#060c16" stroke-width="1.6"/>
      <circle cx="12" cy="12" r="1.0" fill="currentColor"/>
      <rect x="3.2" y="3.2" width="3.4" height="3.4" rx="0.5" fill="currentColor" fill-opacity="0.28" stroke-width="1.35"/>
      <rect x="17.4" y="3.2" width="3.4" height="3.4" rx="0.5" fill="currentColor" fill-opacity="0.28" stroke-width="1.35"/>
      <rect x="3.2" y="17.4" width="3.4" height="3.4" rx="0.5" fill="currentColor" fill-opacity="0.28" stroke-width="1.35"/>
      <rect x="17.4" y="17.4" width="3.4" height="3.4" rx="0.5" fill="currentColor" fill-opacity="0.28" stroke-width="1.35"/>
    `,

    // 12b. DREDGER CLAN MEGASHIP — Circular grinder maw + heavy industrial frame
    dredger: `
      <circle cx="12" cy="12" r="7.4" fill="currentColor" fill-opacity="0.14" stroke-width="1.5"/>
      <circle cx="12" cy="12" r="3.6" fill="#060c16" stroke-width="1.45"/>
      <path d="M12 2.4v3.2M12 18.4v3.2M2.4 12h3.2M18.4 12h3.2M5.2 5.2l2.3 2.3M16.5 16.5l2.3 2.3M18.8 5.2l-2.3 2.3M7.5 16.5l-2.3 2.3" stroke-width="1.55"/>
    `,

    // 13. ENGINEER BASE — Precision mechanical gear ring + workshop chevron core
    engineer_base: `
      <path d="M10.4 2.4h3.2l.6 2.2 1.8.8 2-1.1 2.2 2.2-1.1 2 .8 1.8 2.2.6v3.2l-2.2.6-.8 1.8 1.1 2-2.2 2.2-2-1.1-1.8.8-.6 2.2h-3.2l-.6-2.2-1.8-.8-2 1.1-2.2-2.2 1.1-2-.8-1.8-2.2-.6v-3.2l2.2-.6.8-1.8-1.1-2 2.2-2.2 2 1.1 1.8-.8z" fill="currentColor" fill-opacity="0.14" stroke-width="1.35"/>
      <circle cx="12" cy="12" r="4.6" fill="currentColor" fill-opacity="0.16" stroke-width="1.3"/>
      <path d="M9.6 13.5L12 10.3L14.4 13.5" stroke-width="1.65"/>
      <line x1="9.6" y1="15.2" x2="14.4" y2="15.2" stroke-width="1.3"/>
    `,

    // 14. PLANETARY SURFACE PORT — Circular planetary citadel ring + twin control spires
    surface_port: `
      <ellipse cx="12" cy="16.2" rx="9.2" ry="4.1" fill="currentColor" fill-opacity="0.16" stroke-width="1.45"/>
      <ellipse cx="12" cy="16.2" rx="4.4" ry="1.8" stroke-width="1.15"/>
      <path d="M7.2 14.4V7.2h2.2v7.2" fill="currentColor" fill-opacity="0.22" stroke-width="1.3"/>
      <path d="M14.8 14.4V5.2h2.4v9.2" fill="currentColor" fill-opacity="0.26" stroke-width="1.3"/>
      <line x1="13.8" y1="5.2" x2="18.2" y2="5.2" stroke-width="1.4"/>
      <line x1="8.3" y1="7.2" x2="8.3" y2="4.4" stroke-width="1.25"/>
    `,

    // 15. ODYSSEY SETTLEMENT — Habitat dome + compact facility block + comms spire
    settlement: `
      <line x1="2.4" y1="19.2" x2="21.6" y2="19.2" stroke-width="1.45"/>
      <path d="M3.8 19.2a4.6 4.6 0 0 1 9.2 0" fill="currentColor" fill-opacity="0.24" stroke-width="1.45"/>
      <rect x="13.4" y="13.4" width="6.4" height="5.8" rx="0.6" fill="currentColor" fill-opacity="0.16" stroke-width="1.4"/>
      <path d="M16.6 13.4V7.6M14.4 9.6h4.4" stroke-width="1.35"/>
      <circle cx="16.6" cy="6.6" r="1.0" fill="currentColor"/>
    `,

    // 16. TOURIST BEACON — Lattice radio tower + concentric broadcast waves
    tourist_beacon: `
      <path d="M8.6 20.8L12 10.4L15.4 20.8M9.7 17.6h4.6M10.6 14.4h2.8" stroke-width="1.45"/>
      <circle cx="12" cy="8.4" r="1.8" fill="currentColor" fill-opacity="0.4" stroke-width="1.4"/>
      <path d="M8.4 5.4a5.2 5.2 0 0 0 0 6.0M15.6 5.4a5.2 5.2 0 0 1 0 6.0" stroke-width="1.35"/>
      <path d="M5.8 3.2a8.2 8.2 0 0 0 0 10.4M18.2 3.2a8.2 8.2 0 0 1 0 10.4" stroke-width="1.2" stroke-opacity="0.78"/>
    `,

    // 17. EXOBIOLOGY DNA DOUBLE HELIX — Uniform crisp DNA icon
    dna: `
      <path d="M7.0 2.6c0 4.6 10.0 4.6 10.0 9.4s-10.0 4.8-10.0 9.4" stroke-width="1.9"/>
      <path d="M17.0 2.6c0 4.6-10.0 4.6-10.0 9.4s10.0 4.8 10.0 9.4" stroke-width="1.9"/>
      <line x1="8.4" y1="6.0" x2="15.6" y2="6.0" stroke-width="1.45"/>
      <line x1="9.2" y1="9.2" x2="14.8" y2="9.2" stroke-width="1.25" stroke-opacity="0.8"/>
      <line x1="9.2" y1="14.8" x2="14.8" y2="14.8" stroke-width="1.25" stroke-opacity="0.8"/>
      <line x1="8.4" y1="18.0" x2="15.6" y2="18.0" stroke-width="1.45"/>
    `,

    // 18. PLANETARY DSS SCAN GLOBE — Grid globe + targeting ticks
    scan: `
      <circle cx="12" cy="12" r="7.4" fill="currentColor" fill-opacity="0.14" stroke-width="1.5"/>
      <ellipse cx="12" cy="12" rx="3.4" ry="7.4" stroke-width="1.15"/>
      <line x1="4.8" y1="12" x2="19.2" y2="12" stroke-width="1.15"/>
      <path d="M6.0 8.5h12.0M6.0 15.5h12.0" stroke-width="1.0" stroke-opacity="0.75"/>
      <path d="M12 2.2v2.2M12 19.6v2.2M2.2 12h2.2M19.6 12h2.2" stroke-width="1.55"/>
    `,

    // 19. MINING HOTSPOT — Uniform classic HUD pickaxe (matches Cartography & Geo-Mining tables)
    mining: `
      <path d="M3.9 20.1L15.4 8.6" stroke-width="2.2"/>
      <path d="M7.8 3.6c3.9.15 7.2 1.8 9.45 4.05 2.25 2.25 3.9 5.55 4.05 9.45l-3.0-1.65c-.6-2.1-1.65-3.9-3.3-5.55-1.65-1.65-3.45-2.7-5.55-3.3L7.8 3.6z" fill="currentColor" fill-opacity="0.32" stroke-width="1.6"/>
    `,

    // 20. COMMANDER (YOU) — Ship delta inside corner brackets
    you: `
      <polygon points="12,5.0 17.6,17.2 12,14.5 6.4,17.2" fill="currentColor" fill-opacity="0.32" stroke-width="1.5"/>
      <path d="M3.2 7.2V3.6h3.6M17.2 3.6h3.6v3.6M20.8 16.8v3.6h-3.6M6.8 20.4H3.2v-3.6" stroke-width="1.5"/>
    `
  };

  // =========================================================================
  // CC-07: SUPERPOWER VECTOR EMBLEMS (24x24 VIEWBOX)
  // =========================================================================
  const ED_SUPERPOWER_ICONS = {
    empire: {
      key: 'empire',
      label: 'Empire',
      color: '#38bdf8',
      probeKey: 'sp_empire',
      webp: 'assets/superpowers/empire.webp',
      // Imperial Eagle Winged Crest — swept twin pinions + crowned central spire
      body: `
        <path d="M12 2.4L14.2 6.8L12 21.4L9.8 6.8Z" fill="currentColor" fill-opacity="0.34" stroke-width="1.35"/>
        <path d="M10.2 8.2L2.2 5.4L4.2 9.4L9.6 11.4M13.8 8.2L21.8 5.4L19.8 9.4L14.4 11.4" fill="currentColor" fill-opacity="0.18" stroke-width="1.4"/>
        <path d="M9.6 12.2L3.6 11.6L5.6 15.0L10.2 15.2M14.4 12.2L20.4 11.6L18.4 15.0L13.8 15.2" fill="currentColor" fill-opacity="0.14" stroke-width="1.3"/>
        <path d="M8.6 4.4L12 2.4L15.4 4.4" stroke-width="1.35"/>
      `
    },
    federation: {
      key: 'federation',
      label: 'Federation',
      color: '#ef4444',
      probeKey: 'sp_federation',
      webp: 'assets/superpowers/federation.webp',
      // Federal Starburst Ring — bold split orbital arcs + central 5-point star & radial beams
      body: `
        <circle cx="12" cy="12" r="9.4" fill="currentColor" fill-opacity="0.10" stroke-width="1.55" stroke-dasharray="10 3.2"/>
        <circle cx="12" cy="12" r="6.4" stroke-width="1.25" stroke-opacity="0.88"/>
        <polygon points="12,6.6 13.4,10.2 17.2,10.4 14.2,12.7 15.2,16.4 12,14.2 8.8,16.4 9.8,12.7 6.8,10.4 10.6,10.2" fill="currentColor" fill-opacity="0.38" stroke-width="1.25"/>
        <path d="M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4" stroke-width="1.45"/>
      `
    },
    alliance: {
      key: 'alliance',
      label: 'Alliance',
      color: '#22c55e',
      probeKey: 'sp_alliance',
      webp: 'assets/superpowers/alliance.webp',
      // Alliance Tri-Wing Crest — triple interlocking symmetrical wings around central unity core
      body: `
        <path d="M12 2.4L15.8 8.8L12 11.2L8.2 8.8Z" fill="currentColor" fill-opacity="0.28" stroke-width="1.4"/>
        <path d="M21.2 17.6L14.2 18.0L12.6 13.6L18.4 12.2Z" fill="currentColor" fill-opacity="0.24" stroke-width="1.4"/>
        <path d="M2.8 17.6L9.8 18.0L11.4 13.6L5.6 12.2Z" fill="currentColor" fill-opacity="0.24" stroke-width="1.4"/>
        <circle cx="12" cy="13.2" r="2.2" fill="currentColor" fill-opacity="0.45" stroke-width="1.35"/>
        <circle cx="12" cy="12.6" r="8.8" stroke-width="1.05" stroke-opacity="0.45"/>
      `
    },
    independent: {
      key: 'independent',
      label: 'Independent',
      color: '#eab308',
      probeKey: 'sp_independent',
      webp: 'assets/superpowers/independent.webp',
      // Independent Hex Compass Star — sovereign 6-sided frame + crisp 4-point beacon star
      body: `
        <polygon points="12,2.2 20.4,7.1 20.4,16.9 12,21.8 3.6,16.9 3.6,7.1" fill="currentColor" fill-opacity="0.12" stroke-width="1.45"/>
        <polygon points="12,5.0 13.8,10.2 19.0,12 13.8,13.8 12,19.0 10.2,13.8 5.0,12 10.2,10.2" fill="currentColor" fill-opacity="0.34" stroke-width="1.3"/>
        <circle cx="12" cy="12" r="1.4" fill="currentColor"/>
      `
    }
  };

  // =========================================================================
  // v15: POWERPLAY 2.0 SYSTEM STATE EMBLEMS (6 STATES + GENERAL SYMBOL)
  // =========================================================================
  const ED_POWERPLAY_STATE_ICONS = {
    unoccupied: {
      key: 'unoccupied',
      probeKey: 'st_unoccupied',
      label: 'Unoccupied',
      badgeCls: 'info',
      color: '#9bb0c9',
      webp: 'assets/pp_states/unoccupied.webp',
      body: `
        <circle cx="12" cy="12" r="8.2" stroke-width="1.8"/>
      `
    },
    expansion: {
      key: 'expansion',
      probeKey: 'st_expansion',
      label: 'Expansion',
      badgeCls: 'warn',
      color: '#f59e0b',
      webp: 'assets/pp_states/expansion.webp',
      body: `
        <circle cx="12" cy="12" r="8.2" stroke-width="1.7" stroke-dasharray="4 2.4"/>
        <circle cx="12" cy="12" r="3.4" fill="currentColor" fill-opacity="0.35"/>
      `
    },
    contested: {
      key: 'contested',
      probeKey: 'st_contested',
      label: 'Contested',
      badgeCls: 'warn',
      color: '#ffcc00',
      webp: 'assets/pp_states/contested.webp',
      body: `
        <circle cx="12" cy="7.5" r="3.4" stroke-width="1.6"/>
        <circle cx="12" cy="16.5" r="3.4" stroke-width="1.6"/>
        <path d="M9.6 10.2l4.8 3.6M14.4 10.2l-4.8 3.6" stroke-width="1.5"/>
      `
    },
    exploited: {
      key: 'exploited',
      probeKey: 'st_exploited',
      label: 'Exploited',
      badgeCls: 'info',
      color: '#38bdf8',
      webp: 'assets/pp_states/exploited.webp',
      body: `
        <polygon points="4.5,6.5 19.5,6.5 12,19.2" fill="currentColor" fill-opacity="0.45" stroke-width="1.4"/>
      `
    },
    fortified: {
      key: 'fortified',
      probeKey: 'st_fortified',
      label: 'Fortified',
      badgeCls: 'info',
      color: '#00d1ff',
      webp: 'assets/pp_states/fortified.webp',
      body: `
        <polygon points="5.2,6.2 18.8,6.2 12,17.8" fill="currentColor" fill-opacity="0.45" stroke-width="1.35"/>
        <path d="M4.8 11.4L12 21.0L19.2 11.4" stroke-width="1.45"/>
      `
    },
    stronghold: {
      key: 'stronghold',
      probeKey: 'st_stronghold',
      label: 'Stronghold',
      badgeCls: 'ok',
      color: '#00ff66',
      webp: 'assets/pp_states/stronghold.webp',
      body: `
        <polygon points="12,2.4 14.8,9.2 21.6,12 14.8,14.8 12,21.6 9.2,14.8 2.4,12 9.2,9.2" fill="currentColor" fill-opacity="0.42" stroke-width="1.4"/>
      `
    },
    powerplay: {
      key: 'powerplay',
      probeKey: 'st_powerplay',
      label: 'Powerplay',
      badgeCls: 'info',
      color: '#ff7100',
      webp: 'assets/pp_states/powerplay.webp',
      body: `
        <polygon points="12,2.5 20.5,12 12,21.5 3.5,12" fill="currentColor" fill-opacity="0.22" stroke-width="1.5"/>
        <polygon points="12,7.2 16.4,12 12,16.8 7.6,12" fill="currentColor" fill-opacity="0.5"/>
      `
    }
  };

  // =========================================================================
  // CC-07: POWERPLAY 2.0 (ASCENDANCY) — ALL 12 POWERS VECTOR EMBLEMS (24x24)
  // =========================================================================
  const ED_POWERPLAY_ICONS = {
    // --- THE EMPIRE (4) ---
    aisling_duval: {
      key: 'aisling_duval',
      label: 'Aisling Duval',
      short: 'AISLING',
      superpower: 'empire',
      color: '#14a8ff',
      webp: 'assets/powerplay/Aisling_Duval_vector.webp',
      // Imperial Princess Crown-Lotus over radiant halo crescent
      body: `
        <path d="M4.2 14.8L6.2 7.2L10.0 10.8L12 4.2L14.0 10.8L17.8 7.2L19.8 14.8Z" fill="currentColor" fill-opacity="0.26" stroke-width="1.45"/>
        <path d="M5.0 17.8c2.2 1.8 4.6 2.6 7.0 2.6s4.8-.8 7.0-2.6" stroke-width="1.5"/>
        <circle cx="12" cy="3.2" r="1.1" fill="currentColor"/>
        <line x1="6.2" y1="14.8" x2="17.8" y2="14.8" stroke-width="1.35"/>
      `
    },
    arissa_lavigny_duval: {
      key: 'arissa_lavigny_duval',
      label: 'Arissa Lavigny-Duval',
      short: 'ALD',
      superpower: 'empire',
      color: '#8b5cf6',
      webp: 'assets/powerplay/A_Lavigny_Duval_vector.webp',
      // Imperial Emperor's Justice Blade & Scales Crest
      body: `
        <path d="M12 2.2v19.2M9.2 18.4h5.6" stroke-width="1.6"/>
        <path d="M4.4 7.6h15.2" stroke-width="1.45"/>
        <path d="M4.8 7.6L2.8 13.0h4.8L5.6 7.6M19.2 7.6l-2.0 5.4h4.8l-2.0-5.4" fill="currentColor" fill-opacity="0.22" stroke-width="1.25"/>
        <polygon points="12,3.0 14.8,6.2 12,11.6 9.2,6.2" fill="currentColor" fill-opacity="0.34" stroke-width="1.3"/>
      `
    },
    denton_patreus: {
      key: 'denton_patreus',
      label: 'Denton Patreus',
      short: 'PATREUS',
      superpower: 'empire',
      color: '#00bcd4',
      webp: 'assets/powerplay/Denton_Patreus_vector.webp',
      // Imperial Naval Shield + Twin Crossed Lances
      body: `
        <path d="M12 2.4L19.4 5.4V12.2c0 4.6-3.2 7.8-7.4 9.4c-4.2-1.6-7.4-4.8-7.4-9.4V5.4Z" fill="currentColor" fill-opacity="0.16" stroke-width="1.45"/>
        <line x1="6.8" y1="16.4" x2="17.2" y2="6.0" stroke-width="1.5"/>
        <line x1="17.2" y1="16.4" x2="6.8" y2="6.0" stroke-width="1.5"/>
        <polygon points="12,8.4 14.4,11.6 12,14.8 9.6,11.6" fill="currentColor" fill-opacity="0.42" stroke-width="1.2"/>
      `
    },
    zemina_torval: {
      key: 'zemina_torval',
      label: 'Zemina Torval',
      short: 'TORVAL',
      superpower: 'empire',
      color: '#2979ff',
      webp: 'assets/powerplay/Zemina_Torval_vector.webp',
      // Mastopolos Mining Faceted Crystal Prism inside Industrial Chevron Frame
      body: `
        <polygon points="12,2.2 18.6,8.2 16.4,20.4 7.6,20.4 5.4,8.2" fill="currentColor" fill-opacity="0.16" stroke-width="1.45"/>
        <polygon points="12,5.4 15.6,9.4 14.2,17.2 9.8,17.2 8.4,9.4" fill="currentColor" fill-opacity="0.28" stroke-width="1.25"/>
        <line x1="12" y1="2.2" x2="12" y2="20.4" stroke-width="1.1" stroke-opacity="0.78"/>
        <line x1="5.4" y1="8.2" x2="18.6" y2="8.2" stroke-width="1.1" stroke-opacity="0.78"/>
      `
    },

    // --- THE FEDERATION (2) ---
    jerome_archer: {
      key: 'jerome_archer',
      label: 'Jerome Archer',
      short: 'ARCHER',
      superpower: 'federation',
      color: '#d926c9',
      webp: 'assets/powerplay/Zachary_Hudson_vector.webp',
      // Federal Tactical Aegis Shield + Crosshair Precision Arrowhead
      body: `
        <polygon points="12,2.0 20.0,6.0 18.4,16.4 12,21.8 5.6,16.4 4.0,6.0" fill="currentColor" fill-opacity="0.16" stroke-width="1.5"/>
        <polygon points="12,5.6 16.4,14.8 12,12.4 7.6,14.8" fill="currentColor" fill-opacity="0.42" stroke-width="1.35"/>
        <path d="M12 2.0v3.6M4.2 11.4h3.2M16.6 11.4h3.2M12 16.2v5.2" stroke-width="1.3"/>
      `
    },
    felicia_winters: {
      key: 'felicia_winters',
      label: 'Felicia Winters',
      short: 'WINTERS',
      superpower: 'federation',
      color: '#e69d00',
      webp: 'assets/powerplay/Felicia_Winters_vector.webp',
      // Liberal Federal Dawn Sunburst + Swept Wings
      body: `
        <path d="M3.2 16.2h17.6" stroke-width="1.5"/>
        <path d="M7.0 16.2a5.0 5.0 0 0 1 10.0 0" fill="currentColor" fill-opacity="0.34" stroke-width="1.45"/>
        <path d="M12 3.2v4.6M6.2 5.8l2.6 3.0M17.8 5.8l-2.6 3.0M3.2 10.8l3.4 1.6M20.8 10.8l-3.4 1.6" stroke-width="1.4"/>
        <path d="M5.6 19.4h12.8M8.6 21.6h6.8" stroke-width="1.3" stroke-opacity="0.82"/>
      `
    },

    // --- THE ALLIANCE (2) ---
    edmund_mahon: {
      key: 'edmund_mahon',
      label: 'Edmund Mahon',
      short: 'MAHON',
      superpower: 'alliance',
      color: '#1fb538',
      webp: 'assets/powerplay/Edmund_Mahon_vector.webp',
      // Alliance Prime Minister Trade Globe cradled by Laurel Arcs
      body: `
        <circle cx="12" cy="11.2" r="5.6" fill="currentColor" fill-opacity="0.22" stroke-width="1.45"/>
        <ellipse cx="12" cy="11.2" rx="2.5" ry="5.6" stroke-width="1.15"/>
        <line x1="6.6" y1="11.2" x2="17.4" y2="11.2" stroke-width="1.15"/>
        <path d="M4.2 8.2c-1.8 4.4 0.6 9.8 5.4 12.2M19.8 8.2c1.8 4.4-0.6 9.8-5.4 12.2" stroke-width="1.55"/>
        <path d="M9.6 20.4L12 21.8L14.4 20.4" stroke-width="1.4"/>
      `
    },
    nakato_kaine: {
      key: 'nakato_kaine',
      label: 'Nakato Kaine',
      short: 'KAINE',
      superpower: 'alliance',
      color: '#7cd900',
      webp: 'assets/powerplay/Nakato_Kaine_vector.webp',
      // Alliance Reformist Twin Ascending Chevron Blades in Sovereign Hex
      body: `
        <polygon points="12,2.2 20.2,6.8 20.2,17.2 12,21.8 3.8,17.2 3.8,6.8" fill="currentColor" fill-opacity="0.12" stroke-width="1.4"/>
        <path d="M6.8 15.2L12 7.2L17.2 15.2L12 12.4Z" fill="currentColor" fill-opacity="0.34" stroke-width="1.45"/>
        <path d="M8.4 18.2L12 15.2L15.6 18.2" stroke-width="1.5"/>
        <circle cx="12" cy="5.4" r="1.1" fill="currentColor"/>
      `
    },

    // --- INDEPENDENT (4) ---
    li_yong_rui: {
      key: 'li_yong_rui',
      label: 'Li Yong-Rui',
      short: 'LYR',
      superpower: 'independent',
      color: '#00c888',
      webp: 'assets/powerplay/Li_Yong_Rui_vector.webp',
      // Sirius Corp Binary Star — Radiant 8-Point Sirius A + Orbiting Sirius B Companion
      body: `
        <circle cx="12" cy="12" r="8.6" stroke-width="1.2" stroke-opacity="0.72" stroke-dasharray="14 3.5"/>
        <polygon points="12,4.2 13.7,9.6 19.2,12 13.7,14.4 12,19.8 10.3,14.4 4.8,12 10.3,9.6" fill="currentColor" fill-opacity="0.36" stroke-width="1.35"/>
        <path d="M7.4 7.4l2.1 2.1M16.6 16.6l-2.1-2.1M16.6 7.4l-2.1 2.1M7.4 16.6l2.1-2.1" stroke-width="1.25"/>
        <circle cx="18.6" cy="5.4" r="1.7" fill="currentColor" stroke-width="1.0"/>
      `
    },
    archon_delaine: {
      key: 'archon_delaine',
      label: 'Archon Delaine',
      short: 'DELAINE',
      superpower: 'independent',
      color: '#e61c24',
      webp: 'assets/powerplay/Archon_Delaine_vector.webp',
      // Kumo Crew Angular Syndicate Skull & Spiked Mandibles
      body: `
        <path d="M12 2.4L18.6 6.0L19.4 12.6L16.4 16.4L15.4 20.6H8.6L7.6 16.4L4.6 12.6L5.4 6.0Z" fill="currentColor" fill-opacity="0.18" stroke-width="1.45"/>
        <polygon points="7.8,10.2 10.8,11.2 8.8,13.2" fill="currentColor"/>
        <polygon points="16.2,10.2 13.2,11.2 15.2,13.2" fill="currentColor"/>
        <path d="M10.4 16.6v3.6M13.6 16.6v3.6M2.4 7.2l2.6 1.8M21.6 7.2l-2.6 1.8M2.8 15.8l2.6-1.4M21.2 15.8l-2.6-1.4" stroke-width="1.35"/>
      `
    },
    pranav_antal: {
      key: 'pranav_antal',
      label: 'Pranav Antal',
      short: 'ANTAL',
      superpower: 'independent',
      color: '#f5d800',
      webp: 'assets/powerplay/Pranav_Antal_vector.webp',
      // Utopia Sacred Geometry — Nested Hexagram / Eye of Enlightenment Mandala
      body: `
        <circle cx="12" cy="12" r="9.4" fill="currentColor" fill-opacity="0.10" stroke-width="1.35"/>
        <polygon points="12,3.4 19.4,16.4 4.6,16.4" fill="currentColor" fill-opacity="0.18" stroke-width="1.35"/>
        <polygon points="12,20.6 19.4,7.6 4.6,7.6" fill="currentColor" fill-opacity="0.12" stroke-width="1.2" stroke-opacity="0.82"/>
        <circle cx="12" cy="12" r="2.3" fill="currentColor" fill-opacity="0.52" stroke-width="1.25"/>
      `
    },
    yuri_grom: {
      key: 'yuri_grom',
      label: 'Yuri Grom',
      short: 'GROM',
      superpower: 'independent',
      color: '#ff7300',
      webp: 'assets/powerplay/GromLogo.webp',
      // EG Union Heavy Bastion Shield + Vanguard Double Chevron
      body: `
        <polygon points="12,2.0 20.2,5.6 20.2,13.6 12,22.0 3.8,13.6 3.8,5.6" fill="currentColor" fill-opacity="0.18" stroke-width="1.5"/>
        <path d="M7.6 10.6L12 7.0L16.4 10.6" stroke-width="1.75"/>
        <path d="M7.6 14.8L12 11.2L16.4 14.8" stroke-width="1.75"/>
        <line x1="12" y1="15.0" x2="12" y2="19.2" stroke-width="1.5"/>
      `
    }
  };

  function normalizePowerKey(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/['’.,\-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function edSuperpowerMeta(name) {
    const k = normalizePowerKey(name);
    if (!k || k === 'none' || k === 'unpledged' || k === 'unknown') return null;
    if (k.includes('empire') || k.includes('imperial')) return ED_SUPERPOWER_ICONS.empire;
    if (k.includes('federation') || k.includes('federal')) return ED_SUPERPOWER_ICONS.federation;
    if (k.includes('alliance')) return ED_SUPERPOWER_ICONS.alliance;
    if (k.includes('independent') || k.includes('pilots federation') || k.includes('pilotsfederation')) return ED_SUPERPOWER_ICONS.independent;
    return null;
  }

  function edPowerplayStateMeta(stateName) {
    const k = normalizePowerKey(stateName);
    if (!k || k === 'none' || k === 'unknown') return null;
    if (k.includes('stronghold')) return ED_POWERPLAY_STATE_ICONS.stronghold;
    if (k.includes('fortified') || k.includes('fortif')) return ED_POWERPLAY_STATE_ICONS.fortified;
    if (k.includes('exploited') || k.includes('exploit')) return ED_POWERPLAY_STATE_ICONS.exploited;
    if (k.includes('contested') || k.includes('conflict')) return ED_POWERPLAY_STATE_ICONS.contested;
    if (k.includes('expansion') || k.includes('acquisition') || k.includes('preparing')) return ED_POWERPLAY_STATE_ICONS.expansion;
    if (k.includes('unoccupied') || k.includes('uncontrolled')) return ED_POWERPLAY_STATE_ICONS.unoccupied;
    return ED_POWERPLAY_STATE_ICONS.powerplay;
  }

  function edPowerplayMeta(powerName) {
    const k = normalizePowerKey(powerName);
    if (!k || k === 'none' || k === 'unpledged' || k === 'unknown' || k.includes('unoccupied') || k.includes('contested')) return null;
    if (k.includes('aisling')) return ED_POWERPLAY_ICONS.aisling_duval;
    if (k.includes('lavigny') || k.includes('arissa') || k === 'ald') return ED_POWERPLAY_ICONS.arissa_lavigny_duval;
    if (k.includes('patreus') || k.includes('denton')) return ED_POWERPLAY_ICONS.denton_patreus;
    if (k.includes('torval') || k.includes('zemina')) return ED_POWERPLAY_ICONS.zemina_torval;
    if (k.includes('archer') || k.includes('jerome') || k.includes('hudson')) return ED_POWERPLAY_ICONS.jerome_archer;
    if (k.includes('winters') || k.includes('felicia')) return ED_POWERPLAY_ICONS.felicia_winters;
    if (k.includes('mahon') || k.includes('edmund')) return ED_POWERPLAY_ICONS.edmund_mahon;
    if (k.includes('kaine') || k.includes('nakato')) return ED_POWERPLAY_ICONS.nakato_kaine;
    if (k.includes('yong rui') || k.includes('li yong') || k === 'lyr') return ED_POWERPLAY_ICONS.li_yong_rui;
    if (k.includes('delaine') || k.includes('archon') || k.includes('kumo')) return ED_POWERPLAY_ICONS.archon_delaine;
    if (k.includes('antal') || k.includes('pranav') || k.includes('utopia')) return ED_POWERPLAY_ICONS.pranav_antal;
    if (k.includes('grom') || k.includes('yuri')) return ED_POWERPLAY_ICONS.yuri_grom;
    return null;
  }

  // BUG-043 / v15: Unified .webp emblem auto-prober for 12 Powers + 4 Superpowers + 7 PP2.0 State icons
  const PP_WEBP_STATUS = {};
  const PP_PROBE_MAP = {};
  let ppWebpProbeStarted = false;

  function getEmblemProbeKey(meta) {
    return (meta && (meta.probeKey || meta.key)) || '';
  }

  function resolvePpWebpUrl(relPath) {
    const clean = String(relPath || '').trim();
    if (!clean) return '';
    if (/^(https?:|data:|file:|\/)/i.test(clean)) return clean;
    try {
      if (typeof document !== 'undefined' && document.baseURI) {
        return new URL(clean, document.baseURI).href;
      }
    } catch (e) {}
    return '/' + clean.replace(/^\/+/, '');
  }

  function registerAllWebpEmblems() {
    Object.values(ED_POWERPLAY_ICONS).forEach(m => { if (m && m.webp) PP_PROBE_MAP[getEmblemProbeKey(m)] = m; });
    Object.values(ED_SUPERPOWER_ICONS).forEach(m => { if (m && m.webp) PP_PROBE_MAP[getEmblemProbeKey(m)] = m; });
    Object.values(ED_POWERPLAY_STATE_ICONS).forEach(m => { if (m && m.webp) PP_PROBE_MAP[getEmblemProbeKey(m)] = m; });
  }

  function upgradePowerplayIconNode(el, meta, mode) {
    if (!el || !meta || !meta.webp) return;
    const pKey = getEmblemProbeKey(meta);
    const sz = Math.max(10, Number(el.getAttribute('data-pp-size') || 16));
    const col = el.getAttribute('data-pp-color') || meta.color;
    const lbl = meta.label || '';
    const webpUrl = resolvePpWebpUrl(meta.webp);

    if (mode === 'mask') {
      const span = document.createElement('span');
      span.className = 'ed-pp-ico ed-pp-mask';
      span.setAttribute('data-pp-key', pKey);
      span.setAttribute('data-pp-size', String(sz));
      span.setAttribute('data-pp-color', col);
      span.setAttribute('title', lbl);
      span.setAttribute('aria-hidden', 'true');
      span.style.width = `${sz}px`;
      span.style.height = `${sz}px`;
      span.style.setProperty('--pp-color', col);
      span.style.setProperty('--pp-mask', `url('${webpUrl}')`);
      el.replaceWith(span);
    } else if (mode === 'img' || mode === 'img-dark') {
      const img = document.createElement('img');
      img.className = mode === 'img-dark' ? 'ed-pp-ico ed-pp-img ed-pp-img-dark' : 'ed-pp-ico ed-pp-img';
      img.setAttribute('data-pp-key', pKey);
      img.setAttribute('data-pp-size', String(sz));
      img.setAttribute('data-pp-color', col);
      img.src = webpUrl;
      img.alt = lbl;
      img.title = lbl;
      img.width = sz;
      img.height = sz;
      img.style.width = `${sz}px`;
      img.style.height = `${sz}px`;
      el.replaceWith(img);
    }
  }

  function upgradePowerplayIconsInDom(pKey, mode) {
    if (typeof document === 'undefined' || !pKey || (mode !== 'mask' && mode !== 'img' && mode !== 'img-dark')) return;
    const meta = PP_PROBE_MAP[pKey];
    if (!meta) return;
    document.querySelectorAll(`.ed-pp-svg[data-pp-key="${pKey}"]`).forEach(el => {
      upgradePowerplayIconNode(el, meta, mode);
    });
  }

  function probePowerplayWebpAssets() {
    if (ppWebpProbeStarted || typeof Image === 'undefined') return;
    ppWebpProbeStarted = true;
    registerAllWebpEmblems();
    Object.entries(PP_PROBE_MAP).forEach(([pKey, meta]) => {
      PP_WEBP_STATUS[pKey] = 'loading';
      const img = new Image();
      img.onload = () => {
        let mode = 'mask';
        try {
          const S = 32;
          const c = document.createElement('canvas');
          c.width = S;
          c.height = S;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(img, 0, 0, S, S);
            const px = ctx.getImageData(0, 0, S, S).data;
            const borderPts = [
              [0, 0], [16, 0], [31, 0],
              [0, 16], [31, 16],
              [0, 31], [16, 31], [31, 31]
            ];
            let transparentBorders = 0;
            let lumSum = 0;
            let opaqueBorders = 0;
            for (const [x, y] of borderPts) {
              const off = (y * S + x) * 4;
              if (px[off + 3] < 128) {
                transparentBorders++;
              } else {
                opaqueBorders++;
                lumSum += 0.299 * px[off] + 0.587 * px[off + 1] + 0.114 * px[off + 2];
              }
            }
            let visibleInterior = 0;
            for (let y = 4; y < S - 4; y += 4) {
              for (let x = 4; x < S - 4; x += 4) {
                if (px[(y * S + x) * 4 + 3] > 64) visibleInterior++;
              }
            }
            if (transparentBorders >= 5 && visibleInterior > 2) {
              mode = 'mask';
            } else if (opaqueBorders > 0 && (lumSum / opaqueBorders) < 70) {
              mode = 'img-dark';
            } else {
              mode = 'img';
            }
          }
        } catch (e) {
          mode = 'mask';
        }
        PP_WEBP_STATUS[pKey] = mode;
        upgradePowerplayIconsInDom(pKey, mode);
      };
      img.onerror = () => {
        PP_WEBP_STATUS[pKey] = 'fallback';
      };
      img.src = resolvePpWebpUrl(meta.webp);
    });
  }

  function renderWebpEmblem(meta, sizePx = 16, colorOverride = '') {
    if (!meta) return '';
    if (!ppWebpProbeStarted) probePowerplayWebpAssets();
    const pKey = getEmblemProbeKey(meta);
    const sz = Math.max(10, Number(sizePx || 16));
    const col = colorOverride || meta.color;
    const mode = PP_WEBP_STATUS[pKey];
    const webpUrl = meta.webp ? resolvePpWebpUrl(meta.webp) : '';

    if (mode === 'mask' && webpUrl) {
      return `<span class="ed-pp-ico ed-pp-mask" data-pp-key="${escapeAttr(pKey)}" data-pp-size="${sz}" data-pp-color="${escapeAttr(col)}" title="${escapeAttr(meta.label)}" aria-hidden="true" style="width:${sz}px; height:${sz}px; --pp-color:${escapeAttr(col)}; --pp-mask:url('${escapeAttr(webpUrl)}');"></span>`;
    }
    if ((mode === 'img' || mode === 'img-dark') && webpUrl) {
      const cls = mode === 'img-dark' ? 'ed-pp-ico ed-pp-img ed-pp-img-dark' : 'ed-pp-ico ed-pp-img';
      return `<img class="${cls}" data-pp-key="${escapeAttr(pKey)}" data-pp-size="${sz}" data-pp-color="${escapeAttr(col)}" src="${escapeAttr(webpUrl)}" alt="${escapeAttr(meta.label)}" title="${escapeAttr(meta.label)}" width="${sz}" height="${sz}" style="width:${sz}px; height:${sz}px;">`;
    }
    return `<svg class="ed-pp-ico ed-pp-svg" data-pp-key="${escapeAttr(pKey)}" data-pp-size="${sz}" data-pp-color="${escapeAttr(col)}" viewBox="0 0 24 24" width="${sz}" height="${sz}" style="display:inline-block; vertical-align:middle; flex-shrink:0; --pp-color:${escapeAttr(col)}; color:var(--pp-color);" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><title>${escapeAttr(meta.label)}</title>${meta.body}</svg>`;
  }

  function edSuperpowerIcon(name, sizePx = 15, colorOverride = '') {
    return renderWebpEmblem(edSuperpowerMeta(name), sizePx, colorOverride);
  }

  function edPowerplayIcon(powerName, sizePx = 16, colorOverride = '') {
    return renderWebpEmblem(edPowerplayMeta(powerName), sizePx, colorOverride);
  }

  function edPowerplayStateIcon(stateName, sizePx = 14, colorOverride = '') {
    return renderWebpEmblem(edPowerplayStateMeta(stateName), sizePx, colorOverride);
  }

  function edPowerplaySymbolIcon(sizePx = 14, colorOverride = '') {
    return renderWebpEmblem(ED_POWERPLAY_STATE_ICONS.powerplay, sizePx, colorOverride);
  }

  if (typeof window !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', probePowerplayWebpAssets, { once: true });
    } else {
      probePowerplayWebpAssets();
    }
  }

  const ED_HUD_ICONS = {
    // First Footfall open — tactical boot
    boot: `${SVG_OPEN}<path d="M4.5 2.5h4v5.2l3.8 1.5c.8.3 1.2 1 1.2 1.8v1.5H3.5V9.2l1-1.5V2.5z" fill="currentColor" fill-opacity="0.22"/><path d="M3.5 13.5h10"/></svg>`,

    // Commander's own First Footfall — planted flag
    flag: `${SVG_OPEN}<path d="M4 2.2v11.6"/><path d="M4 2.8h8.5l-1.9 2.7 1.9 2.7H4z" fill="currentColor" fill-opacity="0.28"/><path d="M2.5 13.8h3.5"/></svg>`,

    // Possible Body of Interest — concentric HUD target reticle
    poi: `${SVG_OPEN}<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.2" fill="currentColor" fill-opacity="0.35"/><path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15"/></svg>`,

    // Earth-Like World — globe with latitude/meridian grid
    elw: `${SVG_OPEN}<circle cx="8" cy="8" r="6"/><ellipse cx="8" cy="8" rx="2.7" ry="6"/><path d="M2.2 8h11.6M3.4 4.8h9.2M3.4 11.2h9.2"/></svg>`,

    // Water World — crisp droplet
    ww: `${SVG_OPEN}<path d="M8 2.2C8 2.2 3.6 7.3 3.6 10.3a4.4 4.4 0 0 0 8.8 0C12.4 7.3 8 2.2 8 2.2z" fill="currentColor" fill-opacity="0.22"/><path d="M6.2 10.5a1.8 1.8 0 0 0 1.8 1.8"/></svg>`,

    // Ammonia World — triangular molecular bond
    aw: `${SVG_OPEN}<circle cx="8" cy="4" r="1.7" fill="currentColor" fill-opacity="0.35"/><circle cx="3.8" cy="11.8" r="1.7" fill="currentColor" fill-opacity="0.35"/><circle cx="12.2" cy="11.8" r="1.7" fill="currentColor" fill-opacity="0.35"/><path d="M7.1 5.5L4.7 10.2M8.9 5.5l2.4 4.7M5.6 11.8h4.8"/></svg>`,

    // Terraformable — geometric sprout/orbit horizon
    tfc: `${SVG_OPEN}<path d="M8 14V6.8"/><path d="M8 8.2C5.2 8.2 3.3 6.3 3.3 3.6c2.7 0 4.7 1.9 4.7 4.6z" fill="currentColor" fill-opacity="0.24"/><path d="M8 9.8c2.6 0 4.5-1.7 4.5-4.2-2.5 0-4.5 1.7-4.5 4.2z" fill="currentColor" fill-opacity="0.24"/><path d="M4.2 14h7.6"/></svg>`,

    // Landable — planetary descent chevron onto surface
    land: `${SVG_OPEN}<path d="M8 2.2v6.6M5.2 6.2L8 9l2.8-2.8"/><path d="M2.2 12.8c1.8-1 3.8-1.4 5.8-1.4s4 .4 5.8 1.4"/></svg>`,

    // Biological signal — crisp DNA double helix
    bio: `${SVG_OPEN}<path d="M4.2 2c0 3 7.6 3 7.6 6s-7.6 3-7.6 6"/><path d="M11.8 2c0 3-7.6 3-7.6 6s7.6 3 7.6 6"/><path d="M5.4 4.6h5.2M5.4 11.4h5.2"/></svg>`,

    // Geological signal — seismic vent/volcano cone
    geo: `${SVG_OPEN}<path d="M2 13.5l4.2-7h3.6l4.2 7H2z" fill="currentColor" fill-opacity="0.2"/><path d="M8 6.5V3M6 4.4L7.2 6M10 4.4L8.8 6"/></svg>`,

    // Planetary Mining — classic HUD pickaxe
    mining: `${SVG_OPEN}<path d="M2.6 13.4L10.3 5.7" stroke-width="1.65"/><path d="M5.2 2.4c2.6.1 4.8 1.2 6.3 2.7 1.5 1.5 2.6 3.7 2.7 6.3l-2-1.1c-.4-1.4-1.1-2.6-2.2-3.7-1.1-1.1-2.3-1.8-3.7-2.2L5.2 2.4z" fill="currentColor" fill-opacity="0.3"/></svg>`,

    // Rings — ringed body
    ring: `${SVG_OPEN}<circle cx="8" cy="8" r="3.4" fill="currentColor" fill-opacity="0.22"/><ellipse cx="8" cy="8" rx="6.8" ry="2.2" transform="rotate(-24 8 8)"/></svg>`,

    // Thargoid signal — 8-petal interceptor star
    thargoid: `${SVG_OPEN}<circle cx="8" cy="8" r="2.1" fill="currentColor" fill-opacity="0.35"/><path d="M8 1.6v3.2M8 11.2v3.2M1.6 8h3.2M11.2 8h3.2M3.4 3.4l2.3 2.3M10.3 10.3l2.3 2.3M12.6 3.4l-2.3 2.3M5.7 10.3l-2.3 2.3"/></svg>`,

    // Guardian signal — geometric diamond obelisk
    guardian: `${SVG_OPEN}<polygon points="8,1.5 13.5,8 8,14.5 2.5,8" fill="currentColor" fill-opacity="0.18"/><polygon points="8,4.6 10.6,8 8,11.4 5.4,8"/></svg>`,

    // FSS Scanner / Search reticle
    scan: `${SVG_OPEN}<circle cx="7.2" cy="7.2" r="4.5"/><path d="M10.6 10.6L14 14M7.2 5.2v4M5.2 7.2h4"/></svg>`,

    // Notable / High-Value Star
    star: `${SVG_OPEN}<polygon points="8,1.8 9.8,6.2 14.5,6.6 10.9,9.7 12,14.2 8,11.8 4,14.2 5.1,9.7 1.5,6.6 6.2,6.2" fill="currentColor" fill-opacity="0.28"/></svg>`,

    // Complete checkmark
    check: `${SVG_OPEN}<path d="M2.6 8.4l3.6 3.6L13.4 4.2" stroke-width="1.8"/></svg>`,

    // Location pin
    pin: `${SVG_OPEN}<path d="M8 14.2s4.5-4 4.5-7.7a4.5 4.5 0 1 0-9 0c0 3.7 4.5 7.7 4.5 7.7z" fill="currentColor" fill-opacity="0.2"/><circle cx="8" cy="6.5" r="1.5" fill="currentColor"/></svg>`,

    // Ship delta silhouette
    ship: `${SVG_OPEN}<polygon points="8,1.8 13.5,13 8,10.5 2.5,13" fill="currentColor" fill-opacity="0.22"/><path d="M8 2.2v8.3"/></svg>`,

    // Cargo canister cube
    cargo: `${SVG_OPEN}<polygon points="8,2 13.5,5 13.5,11 8,14 2.5,11 2.5,5" fill="currentColor" fill-opacity="0.18"/><path d="M2.5 5L8 8l5.5-3M8 8v6"/></svg>`,

    // Countdown timer dial
    clock: `${SVG_OPEN}<circle cx="8" cy="8.5" r="5.3"/><path d="M8 8.5V5.6M8 8.5l2.2 1.4M6.2 1.8h3.6"/></svg>`,

    // COVAS audio waves
    audio: `${SVG_OPEN}<path d="M2.5 6.2h2.8l3.2-2.7v9L5.3 9.8H2.5V6.2z" fill="currentColor" fill-opacity="0.24"/><path d="M11 5.6a3.4 3.4 0 0 1 0 4.8M12.9 3.8a6 6 0 0 1 0 8.4"/></svg>`,

    // Clipboard copy
    copy: `${SVG_OPEN}<rect x="5" y="4.5" width="8" height="9.5" rx="1" fill="currentColor" fill-opacity="0.16"/><path d="M11 4.5V3a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h1"/></svg>`,

    // Alert triangle
    alert: `${SVG_OPEN}<polygon points="8,2 14.5,13.5 1.5,13.5" fill="currentColor" fill-opacity="0.2"/><path d="M8 6.2v3.6M8 11.8v.4"/></svg>`
  };

  // Register all 20 custom map icons into ED_HUD_ICONS as well for universal DOM usage
  Object.keys(ED_MAP_ICON_BODIES).forEach(k => {
    if (!ED_HUD_ICONS[k]) {
      ED_HUD_ICONS[k] = `${SVG24_OPEN}${ED_MAP_ICON_BODIES[k]}</svg>`;
    }
  });

  // Aliases for legacy category keys
  const MAP_ICON_ALIAS = {
    starport: 'coriolis',
    stations: 'coriolis',
    stronghold: 'stronghold_carrier',
    strongholds: 'stronghold_carrier',
    surface: 'surface_port',
    carrier: 'fleet_carrier',
    carriers: 'fleet_carrier',
    megaship: 'megaship_dockable',
    megaships: 'megaship_dockable',
    installations: 'installation',
    beacon: 'tourist_beacon',
    beacons: 'tourist_beacon',
    engineer: 'engineer_base',
    engineers: 'engineer_base',
    bio: 'dna'
  };

  function resolveMapIconKey(kind) {
    const k = String(kind || '').toLowerCase().trim();
    if (ED_MAP_ICON_BODIES[k]) return k;
    if (MAP_ICON_ALIAS[k]) return MAP_ICON_ALIAS[k];
    return 'coriolis';
  }

  // Inline HTML SVG string for DOM buttons / tooltips / lists
  function edMapIconSvg(kind, color = 'currentColor', sizePx = 15) {
    const key = resolveMapIconKey(kind);
    const body = ED_MAP_ICON_BODIES[key] || ED_MAP_ICON_BODIES.coriolis;
    const s = Math.max(10, Number(sizePx || 15));
    return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" style="display:inline-block; vertical-align:middle; flex-shrink:0; color:${escapeAttr(color)};" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // Cached High-DPI SVG-to-Image sprite bank for Canvas rendering (2D System Map & 3D Orrery)
  const _canvasSpriteCache = new Map();

  function getCanvasMapIconImage(kind, color) {
    const key = resolveMapIconKey(kind);
    const cleanCol = String(color || '#ff7100').trim();
    const cacheKey = `${key}|${cleanCol}`;
    let rec = _canvasSpriteCache.get(cacheKey);
    if (rec) return rec;

    const body = (ED_MAP_ICON_BODIES[key] || ED_MAP_ICON_BODIES.coriolis)
      .replace(/currentColor/g, cleanCol);
    const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="${cleanCol}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    const img = new Image();
    rec = { img, ready: false };
    img.onload = () => { rec.ready = true; };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    _canvasSpriteCache.set(cacheKey, rec);
    return rec;
  }

  // Draws any of the 20 custom vector icons razor-sharp onto a 2D Canvas
  function drawEdMapIconOnCanvas(ctx, kind, cx, cy, sizePx, color, bgFill = null, borderColor = null) {
    const sz = Math.max(8, Number(sizePx || 16));
    const half = sz * 0.5;
    ctx.save();
    if (bgFill) {
      ctx.fillStyle = bgFill;
      ctx.beginPath();
      ctx.arc(cx, cy, half * 1.08, 0, Math.PI * 2);
      ctx.fill();
      if (borderColor) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }
    }
    const rec = getCanvasMapIconImage(kind, color);
    if (rec && rec.ready && rec.img.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(rec.img, cx - half, cy - half, sz, sz);
    } else {
      // Instant crisp fallback on the first 1-2ms while SVG data-URI decodes
      ctx.strokeStyle = color || '#ff7100';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, half * 0.65, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const ED_EMOJI_ICONS = {
    boot: '🥾',
    flag: '🚩',
    poi: '🎯',
    elw: '🌍',
    ww: '💧',
    aw: '🧪',
    tfc: '🌱',
    land: '🛬',
    bio: '🧬',
    geo: '🌋',
    mining: '⛏️',
    ring: '🪐',
    thargoid: '👾',
    guardian: '🔹',
    scan: '🔭',
    star: '⭐',
    check: '✅',
    pin: '📍',
    ship: '🚀',
    cargo: '📦',
    clock: '⏱️',
    audio: '🔊',
    copy: '📋',
    alert: '⚠️'
  };

  const ED_SIGNAL_DISPLAY_MODES = ['svg', 'svg_label', 'emoji', 'emoji_label'];

  const ED_SIGNAL_MODE_META = {
    svg: {
      short: 'HUD',
      btnText: 'HUD',
      desc: 'Monochrome HUD-SVG icons (compact)',
      title: 'Signal Display 1/4: Monochrome HUD-SVG icons — click for HUD-SVG + Labels'
    },
    svg_label: {
      short: 'HUD+TXT',
      btnText: 'HUD+TXT',
      desc: 'Monochrome HUD-SVG + text labels',
      title: 'Signal Display 2/4: Monochrome HUD-SVG + Labels — click for Colored Emojis'
    },
    emoji: {
      short: 'EMOJI',
      btnText: 'EMOJI',
      desc: 'Colored Emojis only (compact)',
      title: 'Signal Display 3/4: Colored Emojis — click for Colored Emojis + Labels'
    },
    emoji_label: {
      short: 'EMOJI+TXT',
      btnText: 'EMOJI+TXT',
      desc: 'Colored Emojis + text labels',
      title: 'Signal Display 4/4: Colored Emojis + Labels — click for Monochrome HUD-SVG'
    }
  };

  function escapeAttr(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function normalizeSignalDisplayMode(raw) {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'icons') return 'svg';
    if (val === 'buttons' || val === 'labels') return 'svg_label';
    if (ED_SIGNAL_DISPLAY_MODES.includes(val)) return val;
    return 'svg';
  }

  function getSignalDisplayMode() {
    let cur = window.explorerSignalDisplayMode;
    if (!cur) {
      try {
        cur = localStorage.getItem('ed_exp_signal_mode');
      } catch (e) {}
    }
    const norm = normalizeSignalDisplayMode(cur);
    window.explorerSignalDisplayMode = norm;
    return norm;
  }

  function setSignalDisplayMode(nextMode) {
    const norm = normalizeSignalDisplayMode(nextMode);
    window.explorerSignalDisplayMode = norm;
    try {
      localStorage.setItem('ed_exp_signal_mode', norm);
    } catch (e) {}
    syncAllSignalModeButtons();
    return norm;
  }

  function syncAllSignalModeButtons() {
    const mode = getSignalDisplayMode();
    const meta = ED_SIGNAL_MODE_META[mode] || ED_SIGNAL_MODE_META.svg;
    ['expSignalModeBtn', 'miniExpSignalModeBtn'].forEach(id => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.innerText = meta.btnText;
      btn.title = meta.title;
    });
  }

  function cycleSignalDisplayMode() {
    const cur = getSignalDisplayMode();
    const idx = ED_SIGNAL_DISPLAY_MODES.indexOf(cur);
    const next = ED_SIGNAL_DISPLAY_MODES[(idx + 1) % ED_SIGNAL_DISPLAY_MODES.length];
    setSignalDisplayMode(next);

    // Live refresh Explorer table + Scan Advice + Explorer Mini
    if (window.latestExplorerData) {
      const bodies = Array.isArray(window.latestExplorerData.bodies) ? window.latestExplorerData.bodies : [];
      if (typeof window.renderLiveBodiesTable === 'function' && document.getElementById('expBodiesTbody')) {
        window.renderLiveBodiesTable(bodies);
      }
      if (typeof window.renderScanAdviceBanner === 'function' && document.getElementById('expScanAdviceBar')) {
        window.renderScanAdviceBanner(bodies, window.latestExplorerData);
      }
      if (typeof window.renderSystemExobioChecklist === 'function' && document.getElementById('expExobioBox')) {
        window.renderSystemExobioChecklist(bodies, false, null);
      }
      if (typeof window.renderSystemGeoMiningPanel === 'function' && document.getElementById('expGeoMiningBox')) {
        window.renderSystemGeoMiningPanel(bodies, false, null);
      }
    }
    if (typeof window.updateDashboardMiniWidgets === 'function' && document.getElementById('liveDashboardGrid')) {
      const payload = (typeof latestTelemetryPayload !== 'undefined' && latestTelemetryPayload)
        ? latestTelemetryPayload
        : (window.latestExplorerData ? { explorer: window.latestExplorerData } : null);
      if (payload) window.updateDashboardMiniWidgets(payload);
    }
    return next;
  }

  function edHudIcon(name, title = '', extraStyle = '') {
    const svg = ED_HUD_ICONS[name] || ED_HUD_ICONS.poi;
    const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
    const styleAttr = extraStyle ? ` style="${escapeAttr(extraStyle)}"` : '';
    return `<span class="ed-hud-ico"${titleAttr}${styleAttr}>${svg}</span>`;
  }

  function edEmojiIcon(name, title = '', extraStyle = '') {
    const emoji = ED_EMOJI_ICONS[name] || ED_EMOJI_ICONS.poi;
    const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
    const baseStyle = 'display:inline-flex; align-items:center; justify-content:center; line-height:1; font-size:1.05em; font-style:normal; vertical-align:middle;';
    const fullStyle = extraStyle ? `${baseStyle} ${extraStyle}` : baseStyle;
    return `<span class="ed-emoji-ico"${titleAttr} style="${escapeAttr(fullStyle)}" aria-hidden="true">${emoji}</span>`;
  }

  function edSignalIcon(name, title = '', extraStyle = '', modeOverride = null) {
    const mode = modeOverride ? normalizeSignalDisplayMode(modeOverride) : getSignalDisplayMode();
    if (mode === 'emoji' || mode === 'emoji_label') {
      return edEmojiIcon(name, title, extraStyle);
    }
    return edHudIcon(name, title, extraStyle);
  }

  function edRenderSignalBadge(iconName, countText, labelText, color, title = '', modeOverride = null) {
    const mode = modeOverride ? normalizeSignalDisplayMode(modeOverride) : getSignalDisplayMode();
    const isEmoji = (mode === 'emoji' || mode === 'emoji_label');
    const showLabels = (mode === 'svg_label' || mode === 'emoji_label');
    const icoHtml = iconName ? (isEmoji ? edEmojiIcon(iconName) : edHudIcon(iconName)) : '';
    const safeTitle = escapeAttr(title);

    if (!showLabels) {
      const countPart = countText ? `<span class="sig-cnt">${escapeAttr(countText)}</span>` : '';
      return `<span class="exp-sig-icon" style="color:${color};" title="${safeTitle}">${icoHtml}${countPart}</span>`;
    }
    return `<span class="exp-sig-pill" style="color:${color};" title="${safeTitle}">${icoHtml}<span>${escapeAttr(labelText)}</span></span>`;
  }

  window.ED_HUD_ICONS = ED_HUD_ICONS;
  window.ED_MAP_ICON_BODIES = ED_MAP_ICON_BODIES;
  window.ED_SUPERPOWER_ICONS = ED_SUPERPOWER_ICONS;
  window.ED_POWERPLAY_ICONS = ED_POWERPLAY_ICONS;
  window.ED_EMOJI_ICONS = ED_EMOJI_ICONS;
  window.ED_SIGNAL_DISPLAY_MODES = ED_SIGNAL_DISPLAY_MODES;
  window.ED_SIGNAL_MODE_META = ED_SIGNAL_MODE_META;
  window.edHudIcon = edHudIcon;
  window.edMapIconSvg = edMapIconSvg;
  window.edSuperpowerMeta = edSuperpowerMeta;
  window.edSuperpowerIcon = edSuperpowerIcon;
  window.edPowerplayMeta = edPowerplayMeta;
  window.edPowerplayIcon = edPowerplayIcon;
  window.ED_POWERPLAY_STATE_ICONS = ED_POWERPLAY_STATE_ICONS;
  window.edPowerplayStateMeta = edPowerplayStateMeta;
  window.edPowerplayStateIcon = edPowerplayStateIcon;
  window.edPowerplaySymbolIcon = edPowerplaySymbolIcon;
  window.probePowerplayWebpAssets = probePowerplayWebpAssets;
  window.ED_PP_WEBP_STATUS = PP_WEBP_STATUS;
  window.drawEdMapIconOnCanvas = drawEdMapIconOnCanvas;
  window.edEmojiIcon = edEmojiIcon;
  window.edSignalIcon = edSignalIcon;
  window.edRenderSignalBadge = edRenderSignalBadge;
  window.getSignalDisplayMode = getSignalDisplayMode;
  window.setSignalDisplayMode = setSignalDisplayMode;
  window.cycleSignalDisplayMode = cycleSignalDisplayMode;
  window.syncAllSignalModeButtons = syncAllSignalModeButtons;
  window.normalizeSignalDisplayMode = normalizeSignalDisplayMode;

  document.addEventListener('DOMContentLoaded', () => syncAllSignalModeButtons());
})();
