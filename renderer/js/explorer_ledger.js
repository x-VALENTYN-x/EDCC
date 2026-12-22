// js/explorer_ledger.js
// Full-Career Cartographic Ledger View
// - CC-12: Inline Archive Cleanup Edit Mode directly inside SYSTEMS ARCHIVE (replaces blocking popup modal)
// - Apostrophe-safe ledgerEncAttr, request-token race guard, uniform COVAS+COPY headers & scroll preservation

window.explorerLedgerTab = window.explorerLedgerTab || 'all'; // 'all' | 'unsold' | 'sold' | 'lost' | 'ignored'
window.explorerLedgerSort = window.explorerLedgerSort || { col: 'totalExplorationValue', dir: 'desc' };
window.explorerLedgerSearch = window.explorerLedgerSearch || '';
window.explorerLedgerQuickFilter = window.explorerLedgerQuickFilter || 'all'; // 'all' | 'exobio' | 'high'
window.explorerLedgerLimit = window.explorerLedgerLimit || 250;
window.explorerLedgerBodySort = window.explorerLedgerBodySort || { col: 'bodyId', dir: 'asc' };

window.explorerLedgerCache = window.explorerLedgerCache || null;
window.explorerLedgerLoadedVersion = window.explorerLedgerLoadedVersion || 0;
window.explorerLedgerLoading = false;

window.explorerSelectedLedgerSysName = window.explorerSelectedLedgerSysName || null;
window.explorerSelectedLedgerSysDetail = window.explorerSelectedLedgerSysDetail || null;
window.explorerSelectedLedgerBodyKey = window.explorerSelectedLedgerBodyKey || null;
window._explorerSysDetailCache = window._explorerSysDetailCache || {};

// Inline Archive Cleanup mode state (CC-12)
window.ledgerCleanupActive = !!window.ledgerCleanupActive;
window._ledgerCleanupKeepSet = window._ledgerCleanupKeepSet || new Set();
window._ledgerCleanupPrevTab = window._ledgerCleanupPrevTab || null;
window._ledgerCleanupPrevSort = window._ledgerCleanupPrevSort || null;

function ledgerIco(name, title = '', extraStyle = '') {
  if (typeof window.edHudIcon === 'function') {
    return window.edHudIcon(name, title, extraStyle);
  }
  return '';
}

function ledgerEncAttr(str) {
  if (typeof window.expEncAttr === 'function') return window.expEncAttr(str);
  return encodeURIComponent(String(str ?? '')).replace(/'/g, '%27');
}

function ledgerCovasStyle() {
  return window.ED_HDR_COVAS_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-orange); color:var(--ed-orange); background:rgba(255,113,0,0.12); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
}

function ledgerCopyStyle() {
  return window.ED_HDR_COPY_BTN_STYLE || 'padding:2px 8px; font-size:10px; border-color:var(--ed-highlight); color:var(--ed-highlight); background:rgba(0,209,255,0.08); display:inline-flex; align-items:center; gap:4px; font-weight:bold; flex-shrink:0;';
}

function syncLedgerGridForOrreryVisibility() {
  const grid = document.getElementById('explorerLedgerGrid');
  const sysPanel = document.getElementById('ledgerPanelSystems');
  const orrPanel = document.getElementById('ledgerPanelOrrery');
  if (!grid || !sysPanel || !orrPanel) return;
  if (grid.classList.contains('custom-layout')) return;
  const orrHidden = orrPanel.classList.contains('widget-hidden');
  sysPanel.style.gridRow = orrHidden ? '1 / 3' : '1';
}

async function fetchExplorerLedger(force = false) {
  if (window.explorerLedgerLoading) return;
  const liveVer = window.latestExplorerData ? Number(window.latestExplorerData.ledgerVersion || 0) : 0;
  if (!force && window.explorerLedgerCache && window.explorerLedgerLoadedVersion === liveVer && liveVer > 0) {
    return;
  }

  window.explorerLedgerLoading = true;
  try {
    const res = await fetch('/api/explorer/ledger');
    if (!res.ok) return;
    const json = await res.json();
    if (json && json.ok) {
      window.explorerLedgerCache = json;
      window.explorerLedgerLoadedVersion = Number(json.ledgerVersion || liveVer || 1);
      if (window.ledgerCleanupActive && getAllUnsoldArchiveSystems().length === 0) {
        window.ledgerCleanupActive = false;
      }
      if (window.explorerMainMode === 'ledger' && document.getElementById('explorerLedgerGrid')) {
        renderLedgerViewData();
      }
    }
  } catch (e) {
    console.error('[EXPLORER] Ledger fetch failed:', e);
  } finally {
    window.explorerLedgerLoading = false;
  }
}

async function selectLedgerSystem(encodedName) {
  const sysName = decodeURIComponent(encodedName || '');
  if (!sysName) return;
  const reqSeq = (window._ledgerSysReqSeq = (window._ledgerSysReqSeq || 0) + 1);
  window.explorerSelectedLedgerSysName = sysName;
  window.explorerSelectedLedgerBodyKey = null;
  window.explorerSelectedLedgerBelt = null;

  renderLedgerSystemsTable();
  updateLedgerLinksBar();

  const cacheKey = `${window.explorerLedgerLoadedVersion}|${sysName}`;
  if (window._explorerSysDetailCache[cacheKey]) {
    window.explorerSelectedLedgerSysDetail = window._explorerSysDetailCache[cacheKey];
    renderLedgerSystemBodies();
    return;
  }

  const tbody = document.getElementById('ledgerBodiesTbody');
  if (tbody) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--ed-highlight);">Loading system telemetry for ${expEsc(sysName)}...</td></tr>`;
  }

  try {
    const res = await fetch(`/api/explorer/system?name=${encodeURIComponent(sysName)}`);
    if (!res.ok || reqSeq !== window._ledgerSysReqSeq) return;
    const json = await res.json();
    if (reqSeq !== window._ledgerSysReqSeq) return;
    if (json && json.ok && json.system) {
      window._explorerSysDetailCache[cacheKey] = json.system;
      if (window.explorerSelectedLedgerSysName === sysName) {
        window.explorerSelectedLedgerSysDetail = json.system;
        renderLedgerSystemBodies();
      }
    }
  } catch (e) {
    console.error('[EXPLORER] Failed loading system detail:', e);
  }
}

function setExplorerLedgerTab(tab) {
  if (window.ledgerCleanupActive && tab !== 'unsold') {
    window.ledgerCleanupActive = false;
    if (window._ledgerCleanupPrevSort) {
      window.explorerLedgerSort = window._ledgerCleanupPrevSort;
      window._ledgerCleanupPrevSort = null;
    }
    window._ledgerCleanupPrevTab = null;
  }
  window.explorerLedgerTab = tab || 'all';
  window.explorerLedgerLimit = 250;
  document.querySelectorAll('.exp-ledger-subtab').forEach(btn => {
    btn.classList.toggle('btn-outline', btn.dataset.tab !== window.explorerLedgerTab);
  });
  renderLedgerViewData();
}

function setExplorerLedgerSort(col) {
  const cur = window.explorerLedgerSort || { col: 'totalExplorationValue', dir: 'desc' };
  if (cur.col === col) cur.dir = cur.dir === 'asc' ? 'desc' : 'asc';
  else {
    cur.col = col;
    cur.dir = col === 'systemName' ? 'asc' : 'desc';
  }
  window.explorerLedgerSort = cur;
  renderLedgerSystemsTable();
}

function setExplorerLedgerSearch(val) {
  window.explorerLedgerSearch = val || '';
  window.explorerLedgerLimit = 250;
  renderLedgerSystemsTable();
}

function setExplorerLedgerQuickFilter(qf) {
  window.explorerLedgerQuickFilter = qf || 'all';
  window.explorerLedgerLimit = 250;
  document.querySelectorAll('.exp-ledger-qf').forEach(btn => {
    btn.classList.toggle('btn-outline', btn.dataset.qf !== window.explorerLedgerQuickFilter);
  });
  renderLedgerSystemsTable();
}

function expandLedgerLimit() {
  window.explorerLedgerLimit = 999999;
  renderLedgerSystemsTable();
}

function setLedgerBodySort(col) {
  const cur = window.explorerLedgerBodySort || { col: 'bodyId', dir: 'asc' };
  if (cur.col === col) cur.dir = cur.dir === 'asc' ? 'desc' : 'asc';
  else {
    cur.col = col;
    cur.dir = ['totalWorth', 'estValue', 'estBioValue', 'distanceLS'].includes(col) ? 'desc' : 'asc';
  }
  window.explorerLedgerBodySort = cur;
  renderLedgerSystemBodies();
}

function selectLedgerBelt(belt) {
  if (!belt) return;
  window.explorerSelectedLedgerBelt = belt;
  const sys = window.explorerSelectedLedgerSysDetail;
  const bodies = (sys && Array.isArray(sys.bodies)) ? sys.bodies : [];
  if (typeof renderBeltInfoInto === 'function') {
    renderBeltInfoInto('ledgerBodyInfoContent', 'ledgerBodyInfoBadge', belt, sys ? sys.systemName : '', bodies, 'ledger');
  }
}

function selectLedgerBody(encodedKey) {
  const key = decodeURIComponent(encodedKey);
  window.explorerSelectedLedgerBodyKey = key;
  window.explorerSelectedLedgerBelt = null;
  if (typeof window.selectOrreryBody === 'function') {
    window.selectOrreryBody('ledgerOrreryMount', key);
  }
  renderLedgerSystemBodies();
}

function renderExplorerLedgerHtml(modeBarHtml) {
  const lt = window.explorerLedgerTab || 'all';
  const qf = window.explorerLedgerQuickFilter || 'all';
  const inClean = !!window.ledgerCleanupActive;

  return `
    <div id="explorerViewRoot" style="display:flex; flex-direction:column; gap:10px; flex:1; min-height:0;">
      ${modeBarHtml}

      <div class="card" style="margin:0; padding:8px 14px; flex-shrink:0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div class="ledger-subtabs">
          <button id="ledgerTabAll" class="btn ${lt === 'all' ? '' : 'btn-outline'} btn-small exp-ledger-subtab" data-tab="all" onclick="setExplorerLedgerTab('all')">ALL</button>
          <button id="ledgerTabUnsold" class="btn ${lt === 'unsold' ? '' : 'btn-outline'} btn-small exp-ledger-subtab" data-tab="unsold" onclick="setExplorerLedgerTab('unsold')">UNSOLD</button>
          <button id="ledgerTabSold" class="btn ${lt === 'sold' ? '' : 'btn-outline'} btn-small exp-ledger-subtab" data-tab="sold" onclick="setExplorerLedgerTab('sold')">SOLD</button>
          <button id="ledgerTabLost" class="btn ${lt === 'lost' ? '' : 'btn-outline'} btn-small exp-ledger-subtab" data-tab="lost" onclick="setExplorerLedgerTab('lost')">LOST</button>
          <button id="ledgerTabIgnored" class="btn ${lt === 'ignored' ? '' : 'btn-outline'} btn-small exp-ledger-subtab" data-tab="ignored" onclick="setExplorerLedgerTab('ignored')">IGNORED</button>
          <button id="ledgerBtnCleanupUnsold" class="btn ${inClean ? '' : 'btn-outline'} btn-small" style="${inClean ? 'border-color:var(--ed-green); background:rgba(0,255,102,0.18); color:#fff;' : 'border-color:var(--ed-highlight); color:var(--ed-highlight);'} margin-left:6px;" onclick="toggleLedgerInlineCleanup()" title="Toggle inline Archive Cleanup mode directly inside Systems Archive">✓ CLEANUP UNSOLD</button>
        </div>
        <div id="ledgerGlobalTotals" style="display:flex; gap:14px; flex-wrap:wrap; font-family:monospace; font-size:11px;">
          <span>UNSOLD CARTO: <b style="color:var(--ed-warning);">0 CR</b></span>
          <span>SOLD CARTO: <b style="color:var(--ed-green);">0 CR</b></span>
          <span>UNSOLD EXO: <b style="color:var(--ed-highlight);">0 CR</b></span>
        </div>
      </div>

      <div id="explorerLedgerGrid" class="editable-layout-root" data-layout-key="ed_layout_explorer_ledger_v2" style="display:grid; grid-template-columns: 1.15fr 1.15fr; grid-template-rows: 1.05fr 0.95fr; gap:12px; flex:1; min-height:0;">

        <div class="hud-panel card layout-panel" id="ledgerPanelSystems" style="grid-row: 1; grid-column: 1; padding:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:8px; min-width:0;">
              <h3 class="hud-title layout-drag-handle" style="margin:0;">SYSTEMS ARCHIVE</h3>
              <span id="ledgerCleanupModeBadge" class="ed-badge ok" style="display:${inClean ? 'inline-block' : 'none'}; font-size:9.5px; padding:1px 6px;">INLINE CLEANUP</span>
            </div>
            <span id="ledgerArchiveHint" style="font-size:10px; color:#7789a0; font-family:monospace;">Click column headers to sort</span>
          </div>

          <div id="ledgerCleanupInlineBar" style="display:${inClean ? 'flex' : 'none'}; flex-direction:column; gap:6px; padding:7px 9px; margin-bottom:8px; background:rgba(0,209,255,0.07); border:1px solid rgba(0,209,255,0.38); border-left:3px solid var(--ed-green); flex-shrink:0; font-family:monospace;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; font-size:10.5px; color:#cfe0f2;">
              <span>Check systems still onboard (<b style="color:var(--ed-green);">KEEP</b>). Click any row to inspect bodies &amp; map before clearing.</span>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 7px; font-size:9.5px;" onclick="exitLedgerInlineCleanup()">✕ EXIT</button>
            </div>
            <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center;">
              <span style="font-size:9.5px; color:#8fa3bc; letter-spacing:0.8px; margin-right:2px;">QUICK KEEP:</span>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="applyCleanupQuickKeep('live')">LIVE SYSTEM</button>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="applyCleanupQuickKeep('24h')">LAST 24H</button>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="applyCleanupQuickKeep('7d')">LAST 7D</button>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="applyCleanupQuickKeep('high')">&gt; 1M CR</button>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px; border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="applyCleanupQuickKeep('visible')" title="Keep all systems matching your current search & filter">KEEP VISIBLE</button>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="applyCleanupQuickKeep('all')">KEEP ALL</button>
              <button type="button" class="btn btn-outline btn-small" style="padding:1px 6px; font-size:9.5px;" onclick="applyCleanupQuickKeep('none')">CLEAR ALL</button>
            </div>
          </div>

          <div class="ledger-toolbar" style="margin-bottom:8px;">
            <input type="text" id="ledgerSearchInput" value="${expEsc(window.explorerLedgerSearch)}" placeholder="Search system name..." oninput="setExplorerLedgerSearch(this.value)">
            <button class="btn ${qf === 'all' ? '' : 'btn-outline'} btn-small exp-ledger-qf" data-qf="all" onclick="setExplorerLedgerQuickFilter('all')">ALL</button>
            <button class="btn ${qf === 'exobio' ? '' : 'btn-outline'} btn-small exp-ledger-qf" data-qf="exobio" onclick="setExplorerLedgerQuickFilter('exobio')">EXOBIOLOGY</button>
            <button class="btn ${qf === 'high' ? '' : 'btn-outline'} btn-small exp-ledger-qf" data-qf="high" onclick="setExplorerLedgerQuickFilter('high')">&gt; 1M CR</button>
          </div>

          <div id="ledgerSystemsTableWrap" class="exp-table-wrap">
            <table class="exp-table">
              <thead id="ledgerSystemsHead"></thead>
              <tbody id="ledgerSystemsTbody">
                <tr><td colspan="7" style="text-align:center; padding:28px; color:var(--ed-highlight);">Loading full journal history...</td></tr>
              </tbody>
            </table>
          </div>

          <div class="ledger-footer">
            <div id="ledgerFilteredTotals" style="display:${inClean ? 'none' : 'flex'}; gap:12px; flex-wrap:wrap;">
              <span>Systems: <b style="color:#fff;">0</b></span>
              <span>Carto: <b style="color:var(--ed-orange);">0 CR</b></span>
              <span>Exo: <b style="color:var(--ed-green);">0 CR</b></span>
              <span>Combined: <b style="color:var(--ed-highlight);">0 CR</b></span>
            </div>
            <div id="ledgerCleanupFooterBar" style="display:${inClean ? 'flex' : 'none'}; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; width:100%;">
              <div id="cleanupSummaryStats" style="font-family:monospace; font-size:11px; display:flex; gap:12px; flex-wrap:wrap;"></div>
              <div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
                <button type="button" class="btn btn-outline btn-small" onclick="exitLedgerInlineCleanup()">CANCEL</button>
                <button type="button" id="cleanupConfirmBtn" class="btn btn-small" onclick="executeLedgerBulkCleanup()">MARK AS SOLD</button>
              </div>
            </div>
          </div>
          <div class="panel-resize-handle"></div>
        </div>

        <div class="hud-panel card layout-panel" id="ledgerPanelOrrery" style="grid-row: 2; grid-column: 1; padding:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-shrink:0;">
            <div style="display:flex; align-items:center; gap:8px; min-width:0;">
              <h3 class="hud-title layout-drag-handle" style="margin:0; white-space:nowrap;">SYSTEM MAP</h3>
              <span id="ledgerOrreryBadge" style="font-family:monospace; font-size:11.5px; color:var(--ed-highlight); font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">SELECT SYSTEM</span>
            </div>
            <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
              <button type="button" class="btn btn-outline btn-small" style="${ledgerCovasStyle()}" onclick="expSpeakSystem('ledger')" title="COVAS briefing for selected system">${ledgerIco('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
              <button id="ledgerOrreryCopyBtn" type="button" class="btn btn-outline btn-small" style="${ledgerCopyStyle()}" onclick="" title="Copy selected system name">${ledgerIco('copy', '', 'margin-right:0;')}<span>COPY</span></button>
            </div>
          </div>
          <div id="ledgerOrreryMount" style="flex:1; min-height:0; width:100%; position:relative;"></div>
          <div class="panel-resize-handle"></div>
        </div>

        <div class="hud-panel card layout-panel" id="ledgerPanelBodies" style="grid-row: 1; grid-column: 2; padding:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
            <h3 class="hud-title layout-drag-handle" style="margin:0;">BODIES <span id="ledgerBodiesSysTitle" style="color:#fff; font-weight:normal;"></span></h3>
            <div id="ledgerSysActionBar" style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;"></div>
          </div>

          <div id="ledgerBodiesTableWrap" class="exp-table-wrap">
            <table class="exp-table">
              <thead id="ledgerBodiesHead"></thead>
              <tbody id="ledgerBodiesTbody">
                <tr><td colspan="8" style="text-align:center; padding:24px; color:#666; font-style:italic;">Select a system on the left to inspect all scanned bodies.</td></tr>
              </tbody>
            </table>
          </div>
          <div class="panel-resize-handle"></div>
        </div>

        <div class="hud-panel card layout-panel" id="ledgerPanelBodyInfo" style="grid-row: 2; grid-column: 2; padding:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-shrink:0; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:7px; min-width:0;">
              <h3 class="hud-title layout-drag-handle" style="margin:0;">BODY INFO</h3>
              <span id="ledgerBodyInfoBadge" class="ed-badge info">SELECT A BODY</span>
            </div>
            <div style="display:flex; gap:5px; align-items:center; flex-shrink:0;">
              <button type="button" class="btn btn-outline btn-small" style="${ledgerCovasStyle()}" onclick="expSpeakSelectedBody('ledger')" title="COVAS briefing for selected body">${ledgerIco('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
              <button id="ledgerBodyInfoCopyBtn" type="button" class="btn btn-outline btn-small" style="${ledgerCopyStyle()}" onclick="" title="Copy selected system name">${ledgerIco('copy', '', 'margin-right:0;')}<span>COPY</span></button>
            </div>
          </div>
          <div id="ledgerBodyInfoContent" style="flex:1; overflow-y:auto; padding-right:4px;">
            <div style="color:#666; text-align:center; padding:24px 10px; font-style:italic; font-size:12px;">
              Select a star or planet above to view physical telemetry, value breakdown, surface signals and logged exobiology.
            </div>
          </div>
          <div class="panel-resize-handle"></div>
        </div>

      </div>
    </div>
  `;
}

function syncLedgerInlineCleanupChrome() {
  const inClean = !!window.ledgerCleanupActive;
  const sysPanel = document.getElementById('ledgerPanelSystems');
  const bar = document.getElementById('ledgerCleanupInlineBar');
  const badge = document.getElementById('ledgerCleanupModeBadge');
  const hint = document.getElementById('ledgerArchiveHint');
  const normFoot = document.getElementById('ledgerFilteredTotals');
  const cleanFoot = document.getElementById('ledgerCleanupFooterBar');
  const cleanBtn = document.getElementById('ledgerBtnCleanupUnsold');

  if (sysPanel) {
    sysPanel.style.borderColor = inClean ? 'var(--ed-highlight)' : '';
  }
  if (bar) bar.style.display = inClean ? 'flex' : 'none';
  if (badge) badge.style.display = inClean ? 'inline-block' : 'none';
  if (hint) hint.innerText = inClean ? 'Checkbox toggles KEEP · Row inspects' : 'Click column headers to sort';
  if (normFoot) normFoot.style.display = inClean ? 'none' : 'flex';
  if (cleanFoot) cleanFoot.style.display = inClean ? 'flex' : 'none';

  const t = (window.explorerLedgerCache && window.explorerLedgerCache.totals) || {};
  const unsoldCnt = Number(t.unsoldSystems || 0);
  if (cleanBtn) {
    cleanBtn.classList.toggle('btn-outline', !inClean);
    if (inClean) {
      cleanBtn.style.borderColor = 'var(--ed-green)';
      cleanBtn.style.background = 'rgba(0,255,102,0.18)';
      cleanBtn.style.color = '#fff';
      cleanBtn.innerText = '✓ CLEANUP ACTIVE (EXIT)';
      cleanBtn.disabled = false;
      cleanBtn.style.opacity = '1';
    } else {
      cleanBtn.style.borderColor = 'var(--ed-highlight)';
      cleanBtn.style.background = '';
      cleanBtn.style.color = 'var(--ed-highlight)';
      cleanBtn.innerText = unsoldCnt > 0 ? `✓ CLEANUP UNSOLD (${unsoldCnt.toLocaleString()})` : '✓ CLEANUP UNSOLD';
      cleanBtn.disabled = unsoldCnt === 0;
      cleanBtn.style.opacity = unsoldCnt === 0 ? '0.45' : '1';
    }
  }

  document.querySelectorAll('.exp-ledger-subtab').forEach(btn => {
    btn.classList.toggle('btn-outline', btn.dataset.tab !== window.explorerLedgerTab);
  });
}

function renderLedgerViewData() {
  const cache = window.explorerLedgerCache;
  if (!cache) return;
  const t = cache.totals || {};

  syncLedgerGridForOrreryVisibility();

  const setTxt = (id, text) => { const el = document.getElementById(id); if (el) el.innerText = text; };
  setTxt('ledgerTabAll', `ALL (${Number(t.totalSystems || 0).toLocaleString()})`);
  setTxt('ledgerTabUnsold', `UNSOLD (${Number(t.unsoldSystems || 0).toLocaleString()})`);
  setTxt('ledgerTabSold', `SOLD (${Number(t.soldSystems || 0).toLocaleString()})`);
  setTxt('ledgerTabLost', `LOST (${Number(t.lostSystems || 0).toLocaleString()})`);
  setTxt('ledgerTabIgnored', `IGNORED (${Number(t.ignoredSystems || 0).toLocaleString()})`);

  syncLedgerInlineCleanupChrome();

  const globEl = document.getElementById('ledgerGlobalTotals');
  if (globEl) {
    globEl.innerHTML = `
      <span>UNSOLD CARTO: <b style="color:var(--ed-warning);">${expFmtCRFull(t.unsoldCarto || 0)}</b></span>
      <span>SOLD CARTO: <b style="color:var(--ed-green);">${expFmtCRFull(t.soldCarto || 0)}</b></span>
      <span>UNSOLD EXO: <b style="color:var(--ed-highlight);">${expFmtCRFull(t.unsoldExoEffective || 0)}</b></span>
      <span>SOLD EXO: <b style="color:var(--ed-green);">${expFmtCRFull(t.soldExoEffective || 0)}</b></span>
    `;
  }

  const histEl = document.getElementById('expHistoryMeta');
  if (histEl && cache.historyStats) {
    histEl.innerText = `Indexed: ${Number(cache.historyStats.totalSystems || 0).toLocaleString()} systems (${Number(cache.historyStats.totalFiles || 0)} journals)`;
  }

  renderLedgerSystemsTable();
  updateLedgerLinksBar();
}

function getFilteredSortedLedgerSystems() {
  const cache = window.explorerLedgerCache;
  if (!cache || !Array.isArray(cache.loggedSystems)) return [];

  const inClean = !!window.ledgerCleanupActive;
  const tab = inClean ? 'unsold' : (window.explorerLedgerTab || 'all');
  const q = (window.explorerLedgerSearch || '').trim().toLowerCase();
  const qf = window.explorerLedgerQuickFilter || 'all';
  const sort = window.explorerLedgerSort || { col: 'totalExplorationValue', dir: 'desc' };
  const keepSet = window._ledgerCleanupKeepSet || new Set();

  const filtered = cache.loggedSystems.filter(s => {
    const st = expGetStatusLabel(s);
    if (tab !== 'all' && st !== tab) return false;
    if (q && !String(s.systemName || '').toLowerCase().includes(q)) return false;
    if (qf === 'exobio' && !(Number(s.exoLoggedEffective || 0) > 0 || Number(s.bioSignalCount || 0) > 0)) return false;
    if (qf === 'high' && Number(s.totalExplorationValue || 0) < 1000000) return false;
    return true;
  });

  const dir = sort.dir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    switch (sort.col) {
      case 'keep': {
        const ka = keepSet.has(a.systemName) ? 1 : 0;
        const kb = keepSet.has(b.systemName) ? 1 : 0;
        if (ka !== kb) return (ka - kb) * dir;
        return String(b.lastVisited || '').localeCompare(String(a.lastVisited || ''));
      }
      case 'systemName': return String(a.systemName || '').localeCompare(String(b.systemName || '')) * dir;
      case 'discoveredCount': return ((a.discoveredCount || 0) - (b.discoveredCount || 0)) * dir;
      case 'cartoValue': return ((a.cartoValue || 0) - (b.cartoValue || 0)) * dir;
      case 'exoLoggedEffective': return ((a.exoLoggedEffective || 0) - (b.exoLoggedEffective || 0)) * dir;
      case 'totalExplorationValue': return ((a.totalExplorationValue || 0) - (b.totalExplorationValue || 0)) * dir;
      case 'lastVisited': return String(a.lastVisited || '').localeCompare(String(b.lastVisited || '')) * dir;
      default: return 0;
    }
  });

  return filtered;
}

function updateInlineCleanupFooterStats() {
  const statsEl = document.getElementById('cleanupSummaryStats');
  const confirmBtn = document.getElementById('cleanupConfirmBtn');
  if (!statsEl && !confirmBtn) return;

  const allUnsold = getAllUnsoldArchiveSystems();
  const keepSet = window._ledgerCleanupKeepSet || new Set();
  let keptCount = 0;
  let keptCarto = 0;
  let clearCount = 0;
  let clearCarto = 0;

  allUnsold.forEach(s => {
    if (keepSet.has(s.systemName)) {
      keptCount++;
      keptCarto += Number(s.cartoValue || 0);
    } else {
      clearCount++;
      clearCarto += Number(s.cartoValue || 0);
    }
  });

  if (statsEl) {
    statsEl.innerHTML = `
      <span>KEEP: <b style="color:var(--ed-green);">${keptCount.toLocaleString()}</b> <span style="color:#8fa3bc;">(${expFmtCR(keptCarto)} CR)</span></span>
      <span>→ SOLD: <b style="color:var(--ed-orange);">${clearCount.toLocaleString()}</b> <span style="color:#8fa3bc;">(${expFmtCR(clearCarto)} CR)</span></span>
    `;
  }

  if (confirmBtn) {
    confirmBtn.disabled = clearCount === 0;
    confirmBtn.style.opacity = clearCount === 0 ? '0.45' : '1';
    confirmBtn.innerText = clearCount > 0
      ? `MARK ${clearCount.toLocaleString()} AS SOLD`
      : 'NOTHING TO CLEAR';
  }
}

function renderLedgerSystemsTable() {
  const thead = document.getElementById('ledgerSystemsHead');
  const tbody = document.getElementById('ledgerSystemsTbody');
  const wrap = document.getElementById('ledgerSystemsTableWrap');
  if (!thead || !tbody) return;

  const prevScroll = wrap ? wrap.scrollTop : 0;
  const sort = window.explorerLedgerSort || { col: 'totalExplorationValue', dir: 'desc' };
  const inClean = !!window.ledgerCleanupActive;
  const keepSet = window._ledgerCleanupKeepSet || new Set();

  const cols = inClean
    ? [
        { key: 'keep', label: 'KEEP', num: false, center: true, width: '56px' },
        { key: 'systemName', label: 'SYSTEM NAME', num: false },
        { key: 'discoveredCount', label: 'BODIES', num: true },
        { key: 'cartoValue', label: 'CARTO', num: true },
        { key: 'exoLoggedEffective', label: 'EXO', num: true },
        { key: 'totalExplorationValue', label: '+/- VAL', num: true },
        { key: 'lastVisited', label: 'VISITED', num: true }
      ]
    : [
        { key: 'systemName', label: 'SYSTEM NAME', num: false },
        { key: 'discoveredCount', label: 'BODIES', num: true },
        { key: 'cartoValue', label: 'CARTO', num: true },
        { key: 'exoLoggedEffective', label: 'EXO', num: true },
        { key: 'totalExplorationValue', label: '+/- VAL', num: true },
        { key: 'lastVisited', label: 'VISITED', num: true }
      ];

  thead.innerHTML = `<tr>${cols.map(c => {
    const isSorted = sort.col === c.key;
    const arrow = isSorted ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
    const extraStyle = c.width ? ` style="width:${c.width}; text-align:center;"` : '';
    return `<th class="${c.num ? 'num' : ''} ${isSorted ? 'sorted' : ''}"${extraStyle} onclick="setExplorerLedgerSort('${c.key}')">${c.label}${arrow}</th>`;
  }).join('')}</tr>`;

  const list = getFilteredSortedLedgerSystems();
  const colSpan = cols.length;

  if (inClean) {
    updateInlineCleanupFooterStats();
  } else {
    let sumCarto = 0;
    let sumExo = 0;
    for (let i = 0; i < list.length; i++) {
      sumCarto += Number(list[i].cartoValue || 0);
      sumExo += Number(list[i].exoLoggedEffective || 0);
    }
    const footEl = document.getElementById('ledgerFilteredTotals');
    if (footEl) {
      footEl.innerHTML = `
        <span>Systems: <b style="color:#fff;">${list.length.toLocaleString()}</b></span>
        <span>Carto: <b style="color:var(--ed-orange);">${expFmtCRFull(sumCarto)}</b></span>
        <span>Exo: <b style="color:var(--ed-green);">${expFmtCRFull(sumExo)}</b></span>
        <span>Combined: <b style="color:var(--ed-highlight);">${expFmtCRFull(sumCarto + sumExo)}</b></span>
      `;
    }
  }

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${colSpan}" style="text-align:center; padding:26px; color:#666; font-style:italic;">No systems found for this filter.</td></tr>`;
    return;
  }

  if (!window.explorerSelectedLedgerSysName || !list.some(s => s.systemName === window.explorerSelectedLedgerSysName)) {
    selectLedgerSystem(ledgerEncAttr(list[0].systemName));
    return;
  }

  const limit = window.explorerLedgerLimit || 250;
  const slice = list.slice(0, limit);
  const liveName = window.latestExplorerData ? window.latestExplorerData.systemName : '';

  let rowsHtml = slice.map(s => {
    const isSel = s.systemName === window.explorerSelectedLedgerSysName;
    const isLive = s.systemName === liveName;
    const encName = ledgerEncAttr(s.systemName);
    const st = expGetStatusLabel(s);
    const exoVal = Number(s.exoLoggedEffective || 0);
    const isKept = inClean && keepSet.has(s.systemName);

    const keepCellHtml = inClean
      ? `<td style="text-align:center; cursor:pointer;" onclick="event.stopPropagation(); toggleCleanupKeepSystem('${encName}', ${!isKept})" title="${isKept ? 'Checked: stays UNSOLD (click to mark SOLD)' : 'Unchecked: will be marked SOLD (click to KEEP)'}">
           <input type="checkbox" ${isKept ? 'checked' : ''} style="width:14px; height:14px; accent-color:var(--ed-green); cursor:pointer; vertical-align:middle;" onclick="event.stopPropagation(); toggleCleanupKeepSystem('${encName}', this.checked)">
         </td>`
      : '';

    const cleanPill = inClean
      ? (isKept
          ? `<span class="ed-badge ok" style="font-size:8px; padding:1px 4px; margin-left:4px; cursor:pointer;" onclick="event.stopPropagation(); toggleCleanupKeepSystem('${encName}', false)" title="Click to uncheck (mark SOLD)">KEEP</span>`
          : `<span style="font-size:8px; font-family:monospace; font-weight:bold; padding:1px 4px; margin-left:4px; border:1px solid rgba(255,148,34,0.45); color:var(--ed-orange); background:rgba(255,148,34,0.08); cursor:pointer;" onclick="event.stopPropagation(); toggleCleanupKeepSystem('${encName}', true)" title="Will be marked SOLD — click to KEEP">→ SOLD</span>`)
      : '';

    const rowStyle = inClean
      ? (isKept
          ? 'background:rgba(0,255,102,0.08); box-shadow:inset 3px 0 0 var(--ed-green);'
          : (isSel ? '' : 'opacity:0.84;'))
      : '';

    return `
      <tr class="exp-row ${isSel ? 'selected' : ''}" style="${rowStyle}" onclick="selectLedgerSystem('${encName}')">
        ${keepCellHtml}
        <td style="color:#fff; font-weight:bold;">
          ${s.starClass ? expRenderStarSquare(s.starClass) : ''}${expEsc(s.systemName)}
          ${isLive ? `<span class="ed-badge ok" style="font-size:8px; padding:1px 4px; margin-left:4px;">LIVE</span>` : ''}
          ${!inClean && window.explorerLedgerTab === 'all' ? `<span class="status-pill ${st}" style="font-size:8px; padding:1px 4px; margin-left:4px;">${st}</span>` : ''}
          ${cleanPill}
        </td>
        <td class="num" style="color:${s.allBodiesFound ? 'var(--ed-green)' : '#ccc'};">${s.discoveredCount}${s.bodyCount > 0 ? `/${s.bodyCount}` : ''}</td>
        <td class="num" style="color:var(--ed-orange);">${expFmtCR(s.cartoValue)}</td>
        <td class="num" style="color:${exoVal > 0 ? 'var(--ed-green)' : '#555'};">${exoVal > 0 ? expFmtCR(exoVal) : '—'}</td>
        <td class="num" style="color:var(--ed-highlight); font-weight:bold;">${expFmtCR(s.totalExplorationValue)}</td>
        <td class="num" style="color:#7789a0;">${expFmtDateShort(s.lastVisited)}</td>
      </tr>
    `;
  }).join('');

  if (list.length > limit) {
    rowsHtml += `
      <tr>
        <td colspan="${colSpan}" style="text-align:center; padding:10px; background:rgba(0,0,0,0.4);">
          <span style="color:#8fa3bc; margin-right:10px;">Showing ${limit} of ${list.length.toLocaleString()} systems</span>
          <button class="btn btn-outline btn-small" onclick="expandLedgerLimit()">SHOW ALL ${list.length.toLocaleString()}</button>
        </td>
      </tr>
    `;
  }

  tbody.innerHTML = rowsHtml;
  if (wrap) wrap.scrollTop = prevScroll;
}

function updateLedgerLinksBar() {
  // Removed redundant footer COVAS & COPY buttons from SYSTEMS ARCHIVE (already present in SYSTEM MAP, BODIES & BODY INFO headers)
}

function renderLedgerSystemBodies() {
  const sys = window.explorerSelectedLedgerSysDetail;
  const thead = document.getElementById('ledgerBodiesHead');
  const tbody = document.getElementById('ledgerBodiesTbody');
  const bodiesWrap = document.getElementById('ledgerBodiesTableWrap');
  const titleEl = document.getElementById('ledgerBodiesSysTitle');
  const actEl = document.getElementById('ledgerSysActionBar');
  const orrBadge = document.getElementById('ledgerOrreryBadge');
  if (!thead || !tbody) return;

  const prevBodiesScroll = (bodiesWrap && bodiesWrap.dataset.lastSysName === (sys ? sys.systemName : '')) ? bodiesWrap.scrollTop : 0;
  if (bodiesWrap) bodiesWrap.dataset.lastSysName = sys ? sys.systemName : '';

  syncLedgerGridForOrreryVisibility();

  if (!sys) {
    if (titleEl) titleEl.innerText = '';
    if (actEl) actEl.innerHTML = '';
    if (orrBadge) orrBadge.innerText = 'SELECT SYSTEM';
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:24px; color:#666; font-style:italic;">Select a system on the left.</td></tr>`;
    return;
  }

  const encName = ledgerEncAttr(sys.systemName);
  const st = expGetStatusLabel(sys);
  const sysPopulated = !!sys.isPopulated;

  if (titleEl) titleEl.innerText = `— ${sys.systemName.toUpperCase()}`;
  if (orrBadge) orrBadge.innerText = `— ${sys.systemName.toUpperCase()}`;
  const orrCopy = document.getElementById('ledgerOrreryCopyBtn');
  if (orrCopy) orrCopy.setAttribute('onclick', `expCopySystemName('${encName}', this)`);
  const bodyCopy = document.getElementById('ledgerBodyInfoCopyBtn');
  if (bodyCopy) bodyCopy.setAttribute('onclick', `expCopySystemName('${encName}', this)`);
  if (actEl) {
    actEl.innerHTML = `
      <span class="status-pill ${st}">${st.toUpperCase()}</span>
      <button type="button" class="btn btn-outline btn-small" style="${ledgerCovasStyle()}" onclick="expSpeakSystem('ledger')" title="COVAS briefing for selected system">${ledgerIco('audio', '', 'margin-right:0;')}<span>COVAS</span></button>
      <button type="button" class="btn btn-outline btn-small" style="${ledgerCopyStyle()}" onclick="expCopySystemName('${encName}', this)" title="Copy selected system name">${ledgerIco('copy', '', 'margin-right:0;')}<span>COPY</span></button>
      <button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px;" onclick="toggleSystemIgnored('${encName}', ${!sys.ignored})">${sys.ignored ? 'RESTORE' : 'IGNORE'}</button>
      ${!sys.ignored && st === 'unsold' ? `<button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px;" onclick="setSystemCartoStatus('${encName}', 'sold')">MARK SOLD</button>` : ''}
      ${!sys.ignored && st !== 'unsold' ? `<button type="button" class="btn btn-outline btn-small" style="padding:2px 7px; font-size:10px;" onclick="setSystemCartoStatus('${encName}', 'unsold')">MARK UNSOLD</button>` : ''}
    `;
  }

  const sort = window.explorerLedgerBodySort || { col: 'bodyId', dir: 'asc' };
  const cols = [
    { key: 'bodyId', label: 'ID', num: true },
    { key: 'name', label: 'BODY', num: false },
    { key: 'type', label: 'TYPE', num: false },
    { key: 'scanStage', label: 'STAGE', num: false },
    { key: 'distanceLS', label: 'LS', num: true },
    { key: 'estValue', label: 'CARTO', num: true },
    { key: 'estBioValue', label: 'BIO', num: true },
    { key: 'totalWorth', label: '+/- VAL', num: true }
  ];

  thead.innerHTML = `<tr>${cols.map(c => {
    const isSorted = sort.col === c.key;
    const arrow = isSorted ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
    return `<th class="${c.num ? 'num' : ''} ${isSorted ? 'sorted' : ''}" onclick="setLedgerBodySort('${c.key}')">${c.label}${arrow}</th>`;
  }).join('')}</tr>`;

  const bodies = Array.isArray(sys.bodies) ? sys.bodies : [];
  const sorted = sortBodyArray(bodies, sort);

  if (sorted.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:24px; color:#666; font-style:italic;">No scanned bodies recorded for this system (pass-through jump).</td></tr>`;
    renderBodyInfoInto('ledgerBodyInfoContent', 'ledgerBodyInfoBadge', [], null, sys.organics || [], sys.systemName);
    if (typeof window.updateOrreryMount === 'function' && document.getElementById('ledgerOrreryMount')) {
      window.updateOrreryMount('ledgerOrreryMount', sys.systemName, [], { selectedKey: null });
    }
    return;
  }

  if (!window.explorerSelectedLedgerBodyKey || !bodies.some(b => expBodyKey(b) === window.explorerSelectedLedgerBodyKey)) {
    window.explorerSelectedLedgerBodyKey = expBodyKey(sorted[0]);
  }

  tbody.innerHTML = sorted.map(b => {
    const key = expBodyKey(b);
    const isSel = key === window.explorerSelectedLedgerBodyKey;
    const isStar = b.bodyType === 'Star';
    const highVal = expIsHighValueBody(b);
    const mapped = !!b.mappedByCmdr;
    const stageText = mapped ? '✓DSS' : (b.scanStage || 'FSS');
    const fullType = isStar ? `${b.starType || '?'} CLASS STAR` : String(b.planetClass || 'PLANET').toUpperCase();
    const shortType = isStar ? `Class ${b.starType || '?'} Star` : expShortPlanetClass(b.planetClass);
    const starPrefix = isStar ? expRenderStarSquare(b.starType, b.starCategory) : '';
    const bioVal = Number(b.estBioValue || 0);
    const bodyLabel = typeof expFormatBodyLabel === 'function'
      ? expFormatBodyLabel(b, sys.systemName)
      : (b.shortName || b.name);

    return `
      <tr class="exp-row ${isSel ? 'selected' : ''}" onclick="selectLedgerBody('${ledgerEncAttr(key)}')">
        <td class="num" style="color:#7789a0;">${b.bodyId ?? '—'}</td>
        <td style="color:#fff; font-weight:bold;" title="${expEsc(b.name || bodyLabel)}">${starPrefix}${expEsc(bodyLabel)}</td>
        <td title="${expEsc(fullType)}" style="color:${highVal ? 'var(--ed-orange)' : '#c2d0e0'}; max-width:132px; overflow:hidden; text-overflow:ellipsis;">${expEsc(shortType)}</td>
        <td>
          <span style="color:${mapped ? 'var(--ed-green)' : '#8fa3bc'}; font-weight:${mapped ? 'bold' : 'normal'};">${stageText}</span>
          <span style="margin-left:3px;">${expGetBodyRegTag(b, sysPopulated)}</span>
        </td>
        <td class="num" style="color:#a9b7c6;">${Number(b.distanceLS || 0).toLocaleString()}</td>
        <td class="num" style="color:${highVal ? 'var(--ed-orange)' : '#ccc'};">${expFmtCR(b.estValue)}</td>
        <td class="num" style="color:${bioVal > 0 ? 'var(--ed-green)' : '#555'};">${bioVal > 0 ? expFmtCR(bioVal) : '—'}</td>
        <td class="num" style="color:var(--ed-highlight); font-weight:bold;">${expFmtCR(b.totalWorth || b.estValue)}</td>
      </tr>
    `;
  }).join('');

  if (bodiesWrap) bodiesWrap.scrollTop = prevBodiesScroll;

  renderBodyInfoInto('ledgerBodyInfoContent', 'ledgerBodyInfoBadge', bodies, window.explorerSelectedLedgerBodyKey, sys.organics || [], sys.systemName);

  // Mount / sync System Map / 3D Orrery for selected Archive system
  if (typeof window.updateOrreryMount === 'function' && document.getElementById('ledgerOrreryMount')) {
    window.updateOrreryMount('ledgerOrreryMount', sys.systemName, bodies, {
      selectedKey: window.explorerSelectedLedgerBodyKey,
      onSelectBody: (key) => selectLedgerBody(ledgerEncAttr(key)),
      onSelectBelt: (belt) => selectLedgerBelt(belt)
    });
  }
}

// Re-sync grid collapse whenever user toggles Ledger panels via WINDOWS modal
if (typeof window.applyActivePageWidgetVisibility === 'function' && !window._edLedgerOrreryVisHooked) {
  const _origLedgerVis = window.applyActivePageWidgetVisibility;
  window.applyActivePageWidgetVisibility = function(options) {
    _origLedgerVis(options);
    syncLedgerGridForOrreryVisibility();
  };
  window._edLedgerOrreryVisHooked = true;
}

// =========================================================================
// CC-12: INLINE SYSTEM ARCHIVE CLEANUP MODE ("KEEP & CLEAR" — NO POPUP MODAL)
// =========================================================================
function getAllUnsoldArchiveSystems() {
  const cache = window.explorerLedgerCache;
  if (!cache || !Array.isArray(cache.loggedSystems)) return [];
  return cache.loggedSystems.filter(s => !s.ignored && (s.cartoStatus || 'unsold') === 'unsold');
}

async function enterLedgerInlineCleanup() {
  if (!window.explorerLedgerCache) {
    await fetchExplorerLedger(true);
  }

  const unsold = getAllUnsoldArchiveSystems();
  if (unsold.length === 0) {
    if (typeof edAlert === 'function') {
      edAlert('There are currently no UNSOLD systems in your Cartographic Archive.', 'ARCHIVE CLEAN');
    }
    return;
  }

  if (!window.ledgerCleanupActive) {
    window._ledgerCleanupPrevTab = window.explorerLedgerTab || 'all';
    window._ledgerCleanupPrevSort = { ...(window.explorerLedgerSort || { col: 'totalExplorationValue', dir: 'desc' }) };
  }

  window.ledgerCleanupActive = true;
  window.explorerLedgerTab = 'unsold';
  window.explorerLedgerSort = { col: 'lastVisited', dir: 'desc' };
  window._ledgerCleanupKeepSet = new Set();

  // Safely pre-check the current live system if it is UNSOLD
  const liveSys = window.latestExplorerData ? String(window.latestExplorerData.systemName || '').trim() : '';
  if (liveSys) {
    const match = unsold.find(s => s.systemName.toLowerCase() === liveSys.toLowerCase());
    if (match) window._ledgerCleanupKeepSet.add(match.systemName);
  }

  // Ensure the SYSTEMS ARCHIVE panel is visible if user had hidden it
  const sysPanel = document.getElementById('ledgerPanelSystems');
  if (sysPanel && sysPanel.classList.contains('widget-hidden')) {
    sysPanel.classList.remove('widget-hidden');
  }

  renderLedgerViewData();
}

function exitLedgerInlineCleanup() {
  if (!window.ledgerCleanupActive) return;
  window.ledgerCleanupActive = false;

  if (window._ledgerCleanupPrevTab) {
    window.explorerLedgerTab = window._ledgerCleanupPrevTab;
    window._ledgerCleanupPrevTab = null;
  }
  if (window._ledgerCleanupPrevSort) {
    window.explorerLedgerSort = window._ledgerCleanupPrevSort;
    window._ledgerCleanupPrevSort = null;
  }

  renderLedgerViewData();
}

function toggleLedgerInlineCleanup() {
  if (window.ledgerCleanupActive) {
    exitLedgerInlineCleanup();
  } else {
    enterLedgerInlineCleanup();
  }
}

// Backward-compatible aliases so any existing callers work seamlessly without opening a popup
function openLedgerCleanupModal() {
  toggleLedgerInlineCleanup();
}

function closeLedgerCleanupModal() {
  exitLedgerInlineCleanup();
}

if (!window._edLedgerCleanupEscBound) {
  window._edLedgerCleanupEscBound = true;
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !window.ledgerCleanupActive) return;
    const openOverlays = ['edModalOverlay', 'dashWindowsOverlay', 'settingsModalOverlay'];
    const anyModalOpen = openOverlays.some(id => {
      const el = document.getElementById(id);
      return el && el.style.display && el.style.display !== 'none';
    });
    if (!anyModalOpen) exitLedgerInlineCleanup();
  });
}

function toggleCleanupKeepSystem(encodedName, checked) {
  const sysName = decodeURIComponent(encodedName || '');
  if (!sysName) return;
  if (checked) window._ledgerCleanupKeepSet.add(sysName);
  else window._ledgerCleanupKeepSet.delete(sysName);
  renderLedgerSystemsTable();
}

function applyCleanupQuickKeep(mode) {
  const unsold = getAllUnsoldArchiveSystems();
  const keepSet = window._ledgerCleanupKeepSet;
  const nowMs = Date.now();
  const liveSys = window.latestExplorerData ? String(window.latestExplorerData.systemName || '').trim().toLowerCase() : '';

  if (mode === 'none') {
    keepSet.clear();
  } else if (mode === 'all') {
    unsold.forEach(s => keepSet.add(s.systemName));
  } else if (mode === 'visible') {
    const visible = getFilteredSortedLedgerSystems();
    visible.forEach(s => keepSet.add(s.systemName));
  } else if (mode === 'live') {
    unsold.forEach(s => {
      if (liveSys && s.systemName.toLowerCase() === liveSys) keepSet.add(s.systemName);
    });
  } else if (mode === '24h') {
    const cutoff = nowMs - (24 * 3600 * 1000);
    unsold.forEach(s => {
      const t = s.lastVisited ? Date.parse(s.lastVisited) : 0;
      if (t >= cutoff) keepSet.add(s.systemName);
    });
  } else if (mode === '7d') {
    const cutoff = nowMs - (7 * 24 * 3600 * 1000);
    unsold.forEach(s => {
      const t = s.lastVisited ? Date.parse(s.lastVisited) : 0;
      if (t >= cutoff) keepSet.add(s.systemName);
    });
  } else if (mode === 'high') {
    unsold.forEach(s => {
      if (Number(s.cartoValue || 0) >= 1000000) keepSet.add(s.systemName);
    });
  }

  renderLedgerSystemsTable();
}

async function executeLedgerBulkCleanup() {
  const allUnsold = getAllUnsoldArchiveSystems();
  const keepList = Array.from(window._ledgerCleanupKeepSet || []);
  const keepLookup = new Set(keepList.map(n => n.toLowerCase()));
  const toClearCount = allUnsold.filter(s => !keepLookup.has(s.systemName.toLowerCase())).length;

  if (toClearCount <= 0) return;

  const msg = `Mark ${toClearCount.toLocaleString()} unchecked UNSOLD system${toClearCount === 1 ? '' : 's'} as SOLD?\n\n${keepList.length.toLocaleString()} checked system${keepList.length === 1 ? '' : 's'} (KEEP) will remain UNSOLD.`;

  const runCleanup = async () => {
    const btn = document.getElementById('cleanupConfirmBtn');
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'PROCESSING...';
    }
    try {
      const res = await fetch('/api/explorer/bulk-cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keepSystems: keepList })
      });
      const data = await res.json();
      if (!res.ok || !data || !data.ok) {
        throw new Error((data && data.error) || 'Bulk cleanup failed');
      }

      window.ledgerCleanupActive = false;
      window._ledgerCleanupPrevTab = null;
      if (window._ledgerCleanupPrevSort) {
        window.explorerLedgerSort = window._ledgerCleanupPrevSort;
        window._ledgerCleanupPrevSort = null;
      }
      window._explorerSysDetailCache = {};
      window.explorerLedgerLoadedVersion = 0;
      window.explorerSelectedLedgerSysName = null;
      window.explorerSelectedLedgerSysDetail = null;
      await fetchExplorerLedger(true);
      if (typeof pollCockpitData === 'function') await pollCockpitData();

      if (typeof edAlert === 'function') {
        edAlert(
          `Archive cleanup complete.\n\nMarked SOLD: ${Number(data.markedSoldCount || 0).toLocaleString()} systems\nKept UNSOLD: ${Number(data.keptCount || 0).toLocaleString()} systems`,
          'CARTOGRAPHIC ARCHIVE UPDATED'
        );
      }
    } catch (err) {
      console.error('[LEDGER CLEANUP] Error:', err);
      if (typeof edAlert === 'function') {
        edAlert(`Bulk cleanup failed: ${err.message}`, 'CLEANUP ERROR');
      }
      if (btn) {
        btn.disabled = false;
        updateInlineCleanupFooterStats();
      }
    }
  };

  if (typeof edConfirm === 'function') {
    edConfirm(msg, runCleanup, 'CONFIRM ARCHIVE CLEANUP');
  } else {
    runCleanup();
  }
}

window.enterLedgerInlineCleanup = enterLedgerInlineCleanup;
window.exitLedgerInlineCleanup = exitLedgerInlineCleanup;
window.toggleLedgerInlineCleanup = toggleLedgerInlineCleanup;
window.openLedgerCleanupModal = openLedgerCleanupModal;
window.closeLedgerCleanupModal = closeLedgerCleanupModal;
window.toggleCleanupKeepSystem = toggleCleanupKeepSystem;
window.applyCleanupQuickKeep = applyCleanupQuickKeep;
window.executeLedgerBulkCleanup = executeLedgerBulkCleanup;
