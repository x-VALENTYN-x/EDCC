// js/comms_settings.js
// Modular Comms Settings Tab (SETTINGS -> COMMS) & Live Comms Feed Filter/Formatter
// v12: Visibility-aware Settings modal check, mutual IMMERSION tab reset & closeSettingsModal flag cleanup.

const COMMS_SETTINGS_DEFAULTS = {
  showTimestamps: true,
  timeFormat: '24h', // '24h' (HH:MM:SS) | 'short' (HH:MM)
  showTags: true,
  compactMode: false,
  maxEntries: 60, // 30 | 60 | 100
  filters: {
    comms: true, // ReceiveText
    nav: true, // FSDJump, Docked, Undocked
    combat: true, // Bounty, FactionKillBond, ShieldState, HeatWarning, Interdicted, FighterDestroyed
    exploration: true, // SAAScanComplete, ScanOrganic
    law: true, // CommitCrime, RedeemVoucher
    covas: true // Spoken COVAS entries
  }
};

function loadCommsSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem('ed_comms_settings'));
    if (raw && typeof raw === 'object') {
      return {
        ...COMMS_SETTINGS_DEFAULTS,
        ...raw,
        filters: { ...COMMS_SETTINGS_DEFAULTS.filters, ...(raw.filters || {}) }
      };
    }
  } catch (e) {}
  return {
    ...COMMS_SETTINGS_DEFAULTS,
    filters: { ...COMMS_SETTINGS_DEFAULTS.filters }
  };
}

let commsSettings = loadCommsSettings();
window._edCommsSettingsTabActive = false;

function saveCommsSettings() {
  try {
    localStorage.setItem('ed_comms_settings', JSON.stringify(commsSettings));
  } catch (e) {}
}

function setCommsSetting(key, value) {
  commsSettings[key] = value;
  saveCommsSettings();
  if (typeof window.renderLiveComms === 'function') window.renderLiveComms();
  refreshCommsSettingsUI();
}

function setCommsFilter(cat, checked) {
  commsSettings.filters[cat] = !!checked;
  saveCommsSettings();
  if (typeof window.renderLiveComms === 'function') window.renderLiveComms();
  refreshCommsSettingsUI();
}

function applyCommsPreset(preset) {
  if (preset === 'all') {
    Object.keys(COMMS_SETTINGS_DEFAULTS.filters).forEach(k => { commsSettings.filters[k] = true; });
  } else if (preset === 'explorer') {
    commsSettings.filters = { comms: false, nav: true, combat: false, exploration: true, law: false, covas: true };
  } else if (preset === 'combat') {
    commsSettings.filters = { comms: true, nav: false, combat: true, exploration: false, law: true, covas: true };
  } else if (preset === 'minimal') {
    commsSettings.filters = { comms: false, nav: true, combat: true, exploration: false, law: true, covas: true };
  } else {
    commsSettings = {
      ...COMMS_SETTINGS_DEFAULTS,
      filters: { ...COMMS_SETTINGS_DEFAULTS.filters }
    };
  }
  saveCommsSettings();
  if (typeof window.renderLiveComms === 'function') window.renderLiveComms();
  refreshCommsSettingsUI();
}

// =========================================================================
// ENHANCED LIVE COMMS RENDERER (RESPECTS TIMESTAMPS, TAGS, FILTERS & LIMIT)
// =========================================================================
function commsEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getJournalEventCategory(evType) {
  if (evType === 'ReceiveText') return 'comms';
  if (evType === 'FSDJump' || evType === 'Docked' || evType === 'Undocked') return 'nav';
  if (evType === 'SAAScanComplete' || evType === 'ScanOrganic') return 'exploration';
  if (evType === 'CommitCrime' || evType === 'RedeemVoucher') return 'law';
  if (
    evType === 'Bounty' || evType === 'FactionKillBond' || evType === 'ShieldState' ||
    evType === 'HeatWarning' || evType === 'Interdicted' || evType === 'FighterDestroyed'
  ) return 'combat';
  return 'nav';
}

function formatCommsTimestamp(tsMs, fallbackStr) {
  if (!commsSettings.showTimestamps) return '';
  let str = fallbackStr || '--:--:--';
  if (tsMs) {
    const d = new Date(tsMs);
    if (!Number.isNaN(d.getTime())) {
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      const ss = String(d.getSeconds()).padStart(2, '0');
      str = commsSettings.timeFormat === 'short' ? `${hh}:${mm}` : `${hh}:${mm}:${ss}`;
    }
  } else if (commsSettings.timeFormat === 'short' && str.length >= 5) {
    str = str.slice(0, 5);
  }
  return `<span style="color:#7789a0;">[${str}]</span> `;
}

function buildFilteredJournalRow(ev) {
  const cat = getJournalEventCategory(ev.event);
  if (!commsSettings.filters[cat]) return null;

  const tsMs = ev.timestamp ? Date.parse(ev.timestamp) : 0;
  const tsHtml = formatCommsTimestamp(tsMs, '');
  const tag = (lbl, col) => commsSettings.showTags ? `<span style="color:${col};">[${lbl}]</span> ` : '';
  const pad = commsSettings.compactMode ? '2px 4px' : '3px 4px';

  let body = '';
  let color = '#aaa';

  if (ev.event === 'ReceiveText') {
    body = `${tag('COMMS', 'var(--ed-orange)')}${commsEsc(ev.From_Localised || ev.From || 'SYS')}: ${commsEsc(ev.Message_Localised || ev.Message)}`;
    color = 'var(--ed-text)';
  } else if (ev.event === 'FSDJump') {
    body = `${tag('NAV', 'var(--ed-highlight)')}Jumped to: ${commsEsc(ev.StarSystem)}`;
    color = 'var(--ed-highlight)';
  } else if (ev.event === 'Docked') {
    body = `${tag('NAV', 'var(--ed-green)')}Docked at ${commsEsc(ev.StationName)}`;
  } else if (ev.event === 'Undocked') {
    body = `${tag('NAV', 'var(--ed-highlight)')}Departed ${commsEsc(ev.StationName)}`;
  } else if (ev.event === 'Bounty') {
    body = `${tag('BOUNTY', 'var(--ed-green)')}+${Number(ev.TotalReward || 0).toLocaleString()} CR`;
  } else if (ev.event === 'FactionKillBond') {
    body = `${tag('BOND', 'var(--ed-orange)')}+${Number(ev.Reward || 0).toLocaleString()} CR`;
  } else if (ev.event === 'CommitCrime') {
    body = `${tag('CRIME', 'var(--ed-red)')}${commsEsc(ev.CrimeType)}`;
  } else if (ev.event === 'ShieldState') {
    body = `${tag('SHIELD', ev.ShieldsUp ? 'var(--ed-green)' : 'var(--ed-red)')}Shields ${ev.ShieldsUp ? 'Online' : 'OFFLINE!'}`;
  } else if (ev.event === 'HeatWarning') {
    body = `${tag('ALERT', 'var(--ed-red)')}Thermal overload warning!`;
  } else if (ev.event === 'Interdicted') {
    body = `${tag('ALERT', 'var(--ed-red)')}Interdicted by ${commsEsc(ev.Interdictor || 'Unknown')}`;
  } else if (ev.event === 'FighterDestroyed') {
    body = `${tag('SLF', 'var(--ed-red)')}Fighter destroyed!`;
  } else if (ev.event === 'SAAScanComplete') {
    body = `${tag('DSS', 'var(--ed-highlight)')}Mapped ${commsEsc(ev.BodyName)}`;
  } else if (ev.event === 'ScanOrganic') {
    body = `${tag('EXOBIO', 'var(--ed-green)')}${commsEsc(ev.ScanType)}: ${commsEsc(ev.Species_Localised || ev.Species)}`;
  } else if (ev.event === 'RedeemVoucher') {
    body = `${tag('VOUCHER', 'var(--ed-green)')}Redeemed ${Number(ev.Amount || 0).toLocaleString()} CR`;
  } else {
    body = `${tag('SYS', '#666')}${commsEsc(ev.event)}`;
    color = '#777';
  }

  return {
    tsMs,
    html: `<div style="padding:${pad}; border-bottom:1px dashed rgba(255,255,255,0.08); color:${color};">${tsHtml}${body}</div>`
  };
}

function buildFilteredCovasRow(item) {
  if (!commsSettings.filters.covas) return null;
  const accent = item.level === 'danger'
    ? 'var(--ed-red)'
    : (item.level === 'warn' ? 'var(--ed-warning)' : 'var(--ed-highlight)');
  const tsHtml = formatCommsTimestamp(item.tsMs, item.time);
  const tagHtml = commsSettings.showTags ? `<span style="color:${accent}; font-weight:bold;">[COVAS]</span> ` : '';
  const pad = commsSettings.compactMode ? '2px 6px' : '4px 6px';

  return {
    tsMs: item.tsMs || 0,
    html: `<div style="padding:${pad}; margin:2px 0; border-left:2px solid ${accent}; background:rgba(255,255,255,0.035); border-bottom:1px dashed rgba(255,255,255,0.08); color:#eef6ff;">${tsHtml}${tagHtml}<span>${commsEsc(item.text)}</span></div>`
  };
}

function renderLiveCommsWithSettings() {
  const box = document.getElementById('liveComms');
  if (!box) return;

  const tab = window.activeCommsTab || 'all';
  const rows = [];

  if (tab === 'logs' || tab === 'all') {
    const comms = (typeof cachedJournalState !== 'undefined' && Array.isArray(cachedJournalState.recentComms))
      ? cachedJournalState.recentComms
      : [];
    comms.forEach(ev => {
      const row = buildFilteredJournalRow(ev);
      if (row) rows.push(row);
    });
  }

  if (tab === 'covas' || tab === 'all') {
    const covasLog = Array.isArray(window._covasRecentLog) ? window._covasRecentLog : [];
    covasLog.forEach(item => {
      const row = buildFilteredCovasRow(item);
      if (row) rows.push(row);
    });
  }

  rows.sort((a, b) => (b.tsMs || 0) - (a.tsMs || 0));

  if (rows.length === 0) {
    const emptyMsg = tab === 'covas'
      ? 'No COVAS announcements yet this session (or COVAS filter disabled).'
      : 'No recent events matching your Comms filter settings.';
    box.innerHTML = `<div style="color:#666; padding:12px 4px; font-style:italic;">${emptyMsg}</div>`;
    return;
  }

  const limit = Math.max(10, Math.min(200, Number(commsSettings.maxEntries || 60)));
  box.innerHTML = rows.slice(0, limit).map(r => r.html).join('');
}

window.renderLiveComms = renderLiveCommsWithSettings;

// =========================================================================
// SETTINGS -> COMMS TAB INJECTION
// =========================================================================
function buildCommsSettingsHtml() {
  const c = commsSettings;
  const f = c.filters || {};

  const mkToggle = (cat, label, desc) => `
    <label class="covas-toggle-row" style="padding:5px 8px; font-size:11px;">
      <input type="checkbox" ${f[cat] ? 'checked' : ''} onchange="setCommsFilter('${cat}', this.checked)">
      <span><b>${label}</b> <span style="color:#7789a0; font-size:10px;">— ${desc}</span></span>
    </label>
  `;

  const mkPill = (active, label, onclick) =>
    `<button type="button" class="visual-pill ${active ? 'active' : ''}" onclick="${onclick}">${label}</button>`;

  return `
    <div id="commsSettingsPanel" style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:8px 12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span style="font-size:11px; color:var(--ed-highlight); font-weight:bold; letter-spacing:1.2px;">COMMS FEED PRESETS:</span>
          <div class="visual-pill-row">
            ${mkPill(false, 'ALL', "applyCommsPreset('all')")}
            ${mkPill(false, 'EXPLORER', "applyCommsPreset('explorer')")}
            ${mkPill(false, 'COMBAT', "applyCommsPreset('combat')")}
            ${mkPill(false, 'MINIMAL', "applyCommsPreset('minimal')")}
          </div>
        </div>
        <button type="button" class="btn btn-outline btn-small" onclick="applyCommsPreset('default')">RESET DEFAULTS</button>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1.25fr; gap:10px;">
        <div class="visual-control-card" style="padding:10px; display:flex; flex-direction:column; gap:10px;">
          <div class="settings-section-label" style="margin:0;">DISPLAY &amp; FORMATTING</div>

          <label class="covas-toggle-row" style="padding:5px 8px; font-size:11px;">
            <input type="checkbox" ${c.showTimestamps ? 'checked' : ''} onchange="setCommsSetting('showTimestamps', this.checked)">
            <span><b>Show Timestamps</b> <span style="color:#7789a0; font-size:10px;">— display time before each log line</span></span>
          </label>

          <div style="padding-left:4px;">
            <div class="visual-control-head" style="margin-bottom:4px;"><span>TIMESTAMP FORMAT</span></div>
            <div class="visual-pill-row">
              ${mkPill(c.timeFormat === '24h', 'HH:MM:SS', "setCommsSetting('timeFormat', '24h')")}
              ${mkPill(c.timeFormat === 'short', 'HH:MM', "setCommsSetting('timeFormat', 'short')")}
            </div>
          </div>

          <label class="covas-toggle-row" style="padding:5px 8px; font-size:11px;">
            <input type="checkbox" ${c.showTags ? 'checked' : ''} onchange="setCommsSetting('showTags', this.checked)">
            <span><b>Show Event Tags</b> <span style="color:#7789a0; font-size:10px;">— [NAV], [BOUNTY], [COVAS], etc.</span></span>
          </label>

          <label class="covas-toggle-row" style="padding:5px 8px; font-size:11px;">
            <input type="checkbox" ${c.compactMode ? 'checked' : ''} onchange="setCommsSetting('compactMode', this.checked)">
            <span><b>Compact Row Spacing</b> <span style="color:#7789a0; font-size:10px;">— tighter vertical padding</span></span>
          </label>

          <div style="padding-left:4px;">
            <div class="visual-control-head" style="margin-bottom:4px;"><span>MAX VISIBLE ENTRIES</span></div>
            <div class="visual-pill-row">
              ${mkPill(Number(c.maxEntries) === 30, '30 LINES', "setCommsSetting('maxEntries', 30)")}
              ${mkPill(Number(c.maxEntries) === 60, '60 LINES', "setCommsSetting('maxEntries', 60)")}
              ${mkPill(Number(c.maxEntries) === 100, '100 LINES', "setCommsSetting('maxEntries', 100)")}
            </div>
          </div>
        </div>

        <div class="visual-control-card" style="padding:10px; display:flex; flex-direction:column; gap:5px;">
          <div class="settings-section-label" style="margin:0 0 4px 0;">EVENT CATEGORY FILTERS</div>
          ${mkToggle('comms', 'Comms Messages', 'NPC & Commander transmissions')}
          ${mkToggle('nav', 'Navigation & Docking', 'FSD jumps, docked & departed')}
          ${mkToggle('combat', 'Combat & Ship Alerts', 'Bounties, bonds, shields, heat, interdictions, SLF')}
          ${mkToggle('exploration', 'Exploration & Exobiology', 'DSS mapped bodies & organic scans')}
          ${mkToggle('law', 'Law & Vouchers', 'Crimes committed & redeemed vouchers')}
          ${mkToggle('covas', 'COVAS Voice Transcripts', 'Spoken COVAS messages in Comms feed')}
        </div>
      </div>
    </div>
  `;
}

function refreshCommsSettingsUI() {
  const panel = document.getElementById('commsSettingsPanel');
  if (panel && panel.parentElement) {
    panel.parentElement.innerHTML = buildCommsSettingsHtml();
  }
}

function findCommsSettingsBody(win) {
  if (!win) return null;
  if (typeof findSettingsContentBody === 'function') return findSettingsContentBody(win);
  let container = win;
  while (container && container.children.length === 1) {
    container = container.children[0];
  }
  const kids = Array.from(container.children);
  const headerIdx = kids.findIndex(el => /COMMAND CENTER SETTINGS/i.test(el.textContent || ''));
  return (headerIdx >= 0 && kids[headerIdx + 1]) ? kids[headerIdx + 1] : null;
}

function getVisibleSettingsWindowForComms() {
  const overlay = document.getElementById('settingsModalOverlay');
  if (overlay && overlay.style.display === 'none') return null;
  const win = overlay ? overlay.querySelector('.settings-window') : document.querySelector('.settings-window');
  if (!win) return null;
  if (overlay && getComputedStyle(overlay).display === 'none') return null;
  return win;
}

function activateCommsSettingsTab() {
  const win = getVisibleSettingsWindowForComms();
  if (!win) return;
  window._edCommsSettingsTabActive = true;
  window._edImmersionTabActive = false;

  const tabBarBtn = win.querySelector('#btnSettingsTabComms');
  if (tabBarBtn && tabBarBtn.parentElement) {
    Array.from(tabBarBtn.parentElement.querySelectorAll('button')).forEach(b => {
      b.classList.toggle('btn-outline', b.id !== 'btnSettingsTabComms');
    });
  }

  const body = findCommsSettingsBody(win);
  if (body) {
    body.style.maxHeight = 'none';
    body.style.overflow = 'visible';
    body.innerHTML = buildCommsSettingsHtml();
  }
}

function injectCommsTabIntoSettingsModal() {
  const win = getVisibleSettingsWindowForComms();
  if (!win) {
    window._edCommsSettingsTabActive = false;
    return;
  }

  const covasBtn = Array.from(win.querySelectorAll('button')).find(b => /COVAS/i.test(b.textContent || ''));
  if (!covasBtn || !covasBtn.parentElement) return;

  if (!win.querySelector('#btnSettingsTabComms')) {
    const btn = document.createElement('button');
    btn.id = 'btnSettingsTabComms';
    btn.type = 'button';
    btn.className = `btn ${window._edCommsSettingsTabActive ? '' : 'btn-outline'} btn-small`;
    btn.innerText = 'COMMS';
    btn.addEventListener('click', activateCommsSettingsTab);
    covasBtn.insertAdjacentElement('afterend', btn);
  }

  Array.from(covasBtn.parentElement.querySelectorAll('button')).forEach(other => {
    if (other.id === 'btnSettingsTabComms' || other.dataset.commsResetBound) return;
    other.dataset.commsResetBound = '1';
    other.addEventListener('click', () => {
      window._edCommsSettingsTabActive = false;
      const cBtn = win.querySelector('#btnSettingsTabComms');
      if (cBtn) cBtn.classList.add('btn-outline');
    });
  });

  if (window._edCommsSettingsTabActive && !win.querySelector('#commsSettingsPanel')) {
    activateCommsSettingsTab();
  }
}

(function initCommsSettingsObserver() {
  if (window._edCommsSettingsInit) return;
  window._edCommsSettingsInit = true;

  if (typeof window.closeSettingsModal === 'function' && !window._edCommsCloseHooked) {
    window._edCommsCloseHooked = true;
    const origClose = window.closeSettingsModal;
    window.closeSettingsModal = function () {
      window._edCommsSettingsTabActive = false;
      window._edImmersionTabActive = false;
      return origClose.apply(this, arguments);
    };
  }

  let scheduled = false;
  const obs = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      injectCommsTabIntoSettingsModal();
    });
  });

  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
    injectCommsTabIntoSettingsModal();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      obs.observe(document.body, { childList: true, subtree: true });
      injectCommsTabIntoSettingsModal();
    });
  }
})();
