// js/updater.js
// CC-15: In-App Update Notifier ("↑ UPDATE AVAILABLE" topbar pill), Release Notes / Download Modal,
// and Settings -> SYSTEM -> SOFTWARE UPDATES card.

(function initEdUpdaterUi() {
  const isPopout = new URLSearchParams(window.location.search).get('popout') === '1';

  let updaterState = {
    status: 'idle',
    currentVersion: '0.9.0-beta.3',
    latestVersion: '',
    releaseName: '',
    releaseNotes: '',
    releaseUrl: '',
    downloadUrl: '',
    publishedAt: '',
    progress: null,
    error: '',
    lastCheckedAt: '',
    canAutoInstall: false,
    mode: 'github-api',
    repo: '',
    autoCheck: true,
    allowPrerelease: true
  };

  let modalOpen = false;
  let pollTimer = null;

  function updEsc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatSpeed(bps) {
    const n = Number(bps || 0);
    if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB/s`;
    if (n >= 1024) return `${Math.round(n / 1024)} KB/s`;
    return `${Math.round(n)} B/s`;
  }

  function formatBytesMb(bytes) {
    const n = Number(bytes || 0);
    if (n <= 0) return '0 MB';
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatReleaseNotesHtml(rawNotes) {
    const raw = String(rawNotes || '').trim();
    if (!raw) {
      return '<p style="color:#8fa3bc; font-style:italic; margin:0;">No release notes published for this build.</p>';
    }
  
    const isHtml = /<(?:h[1-6]|p|ul|ol|li|br|div|strong|b|em|i|code|pre|a|hr)\b[^>]*>/i.test(raw);
    if (isHtml && typeof DOMParser === 'function') {
      try {
        const doc = new DOMParser().parseFromString(raw, 'text/html');
        const walk = (node) => {
          if (!node) return '';
          if (node.nodeType === 3) return updEsc(node.nodeValue || '');
          if (node.nodeType !== 1) return '';
          const tag = String(node.tagName || '').toUpperCase();
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') return '';
          if (tag === 'BR') return '<br>';
          if (tag === 'HR') return '<hr>';
  
          const inner = Array.from(node.childNodes).map(walk).join('');
          if (/^H[1-6]$/.test(tag)) return inner.trim() ? `<h3>${inner}</h3>` : '';
          if (tag === 'P' || tag === 'DIV') return inner.trim() ? `<p>${inner}</p>` : '';
          if (tag === 'UL') return inner.trim() ? `<ul>${inner}</ul>` : '';
          if (tag === 'OL') return inner.trim() ? `<ol>${inner}</ol>` : '';
          if (tag === 'LI') return inner.trim() ? `<li>${inner}</li>` : '';
          if (tag === 'STRONG' || tag === 'B') return `<strong>${inner}</strong>`;
          if (tag === 'EM' || tag === 'I') return `<em>${inner}</em>`;
          if (tag === 'CODE') return `<code>${inner}</code>`;
          if (tag === 'PRE') return `<pre>${inner}</pre>`;
          if (tag === 'A') {
            const href = String(node.getAttribute('href') || '').trim();
            if (/^https?:\/\//i.test(href)) {
              return `<a href="#" onclick="event.preventDefault(); window.openEdExternalUrl('${updEsc(href)}')">${inner || updEsc(href)}</a>`;
            }
            return inner;
          }
          return inner;
        };
        const out = Array.from(doc.body.childNodes).map(walk).join('').trim();
        if (out) return out;
      } catch (e) {}
    }
  
    // Markdown fallback (GitHub Releases API body)
    const fmtInline = (txt) => {
      let s = updEsc(txt);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
      s = s.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="#" onclick="event.preventDefault(); window.openEdExternalUrl(\'$2\')">$1</a>');
      return s;
    };
  
    const lines = raw.split(/\r?\n/);
    const parts = [];
    let listType = '';
    const closeList = () => {
      if (listType) {
        parts.push(`</${listType}>`);
        listType = '';
      }
    };
  
    lines.forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) {
        closeList();
        return;
      }
      const hMatch = line.match(/^#{1,6}\s+(.+)$/);
      if (hMatch) {
        closeList();
        parts.push(`<h3>${fmtInline(hMatch[1])}</h3>`);
        return;
      }
      if (/^([-*_])\1{2,}$/.test(line)) {
        closeList();
        parts.push('<hr>');
        return;
      }
      const ulMatch = line.match(/^[-*•]\s+(.+)$/);
      if (ulMatch) {
        if (listType !== 'ul') {
          closeList();
          listType = 'ul';
          parts.push('<ul>');
        }
        parts.push(`<li>${fmtInline(ulMatch[1])}</li>`);
        return;
      }
      const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
      if (olMatch) {
        if (listType !== 'ol') {
          closeList();
          listType = 'ol';
          parts.push('<ol>');
        }
        parts.push(`<li>${fmtInline(olMatch[1])}</li>`);
        return;
      }
      closeList();
      parts.push(`<p>${fmtInline(line)}</p>`);
    });
    closeList();
  
    return parts.join('') || `<p>${updEsc(raw)}</p>`;
  }

  function injectUpdaterStyles() {
    if (document.getElementById('edUpdaterStyles')) return;
    const st = document.createElement('style');
    st.id = 'edUpdaterStyles';
    st.textContent = `
      .ed-update-topbar-btn {
        display: none;
        align-items: center;
        gap: 5px;
        border: 1px solid var(--ed-green, #00ff66) !important;
        background: rgba(0, 255, 102, 0.14) !important;
        color: var(--ed-green, #00ff66) !important;
        font-weight: bold !important;
        letter-spacing: 0.9px;
        animation: edUpdatePulse 2.4s ease-in-out infinite;
      }
      .ed-update-topbar-btn:hover {
        background: rgba(0, 255, 102, 0.28) !important;
        color: #ffffff !important;
      }
      .ed-update-topbar-btn.is-ready {
        border-color: var(--ed-highlight, #00d1ff) !important;
        background: rgba(0, 209, 255, 0.20) !important;
        color: #ffffff !important;
      }
      @keyframes edUpdatePulse {
        0%, 100% { box-shadow: 0 0 0 rgba(0, 255, 102, 0); }
        50% { box-shadow: 0 0 10px rgba(0, 255, 102, 0.45); }
      }
      .ed-upd-notes {
        max-height: 280px;
        overflow-y: auto;
        padding: 11px 14px;
        background: rgba(0, 0, 0, 0.54);
        border: 1px solid rgba(140, 172, 208, 0.24);
        font-family: monospace;
        font-size: 11.5px;
        line-height: 1.55;
        color: #cfe0f2;
        word-break: break-word;
      }
      .ed-upd-notes h3 {
        margin: 10px 0 5px 0;
        padding-bottom: 3px;
        border-bottom: 1px dashed rgba(0, 209, 255, 0.28);
        color: var(--ed-orange, #ff7100);
        font-size: 12px;
        letter-spacing: 1px;
        text-transform: uppercase;
      }
      .ed-upd-notes h3:first-child { margin-top: 0; }
      .ed-upd-notes p { margin: 0 0 7px 0; }
      .ed-upd-notes p:last-child { margin-bottom: 0; }
      .ed-upd-notes ul, .ed-upd-notes ol {
        margin: 3px 0 9px 0;
        padding-left: 18px;
      }
      .ed-upd-notes li { margin-bottom: 4px; }
      .ed-upd-notes li::marker { color: var(--ed-highlight, #00d1ff); }
      .ed-upd-notes strong { color: #ffffff; }
      .ed-upd-notes code {
        padding: 1px 4px;
        background: rgba(0, 209, 255, 0.12);
        border: 1px solid rgba(0, 209, 255, 0.28);
        color: var(--ed-highlight, #00d1ff);
        font-size: 10.5px;
      }
      .ed-upd-notes hr {
        border: 0;
        border-top: 1px dashed rgba(140, 172, 208, 0.25);
        margin: 9px 0;
      }
      .ed-upd-notes a {
        color: var(--ed-highlight, #00d1ff);
        text-decoration: underline;
      }
    `;
    document.head.appendChild(st);
  }

  function renderTopbarUpdateButton() {
    if (isPopout) return;
    injectUpdaterStyles();
    const btn = document.getElementById('btnUpdateAvailable');
    if (!btn) return;

    const st = updaterState.status;
    if (st === 'available') {
      btn.style.display = 'inline-flex';
      btn.classList.remove('is-ready');
      btn.innerText = `↑ UPDATE v${updaterState.latestVersion || ''}`;
      btn.title = `Command Center v${updaterState.latestVersion} is available — click to review & install`;
    } else if (st === 'downloading') {
      const pct = Math.round(Number(updaterState.progress?.percent || 0));
      btn.style.display = 'inline-flex';
      btn.classList.remove('is-ready');
      btn.innerText = `↓ UPDATING ${pct}%`;
      btn.title = `Downloading Command Center v${updaterState.latestVersion} (${pct}%)`;
    } else if (st === 'downloaded') {
      btn.style.display = 'inline-flex';
      btn.classList.add('is-ready');
      btn.innerText = '↻ RESTART TO UPDATE';
      btn.title = `Command Center v${updaterState.latestVersion} downloaded — click to restart and install`;
    } else {
      btn.style.display = 'none';
      btn.classList.remove('is-ready');
    }
  }

  function applyUpdaterState(next) {
    if (!next || typeof next !== 'object') return;
    updaterState = { ...updaterState, ...next };
    renderTopbarUpdateButton();
    if (modalOpen) renderUpdaterModal();
    updateSystemSettingsCardDom();
  }

  async function fetchUpdaterStatus() {
    try {
      if (window.edElectron && window.edElectron.updater && typeof window.edElectron.updater.getState === 'function') {
        const st = await window.edElectron.updater.getState();
        applyUpdaterState(st);
        return st;
      }
      const res = await fetch('/api/updater/status');
      if (res.ok) {
        const st = await res.json();
        applyUpdaterState(st);
        return st;
      }
    } catch (e) {}
    return updaterState;
  }

  async function triggerUpdateCheck(openModalIfAvailable = false) {
    applyUpdaterState({ status: 'checking', error: '' });
    try {
      let st = null;
      if (window.edElectron && window.edElectron.updater && typeof window.edElectron.updater.check === 'function') {
        st = await window.edElectron.updater.check();
      } else {
        const res = await fetch('/api/updater/check', { method: 'POST' });
        if (res.ok) st = await res.json();
      }
      if (st) applyUpdaterState(st);
      if (openModalIfAvailable && st && (st.status === 'available' || st.status === 'downloaded')) {
        openUpdaterModal();
      }
    } catch (err) {
      applyUpdaterState({ status: 'error', error: err.message });
    }
  }

  async function triggerUpdateDownload() {
    if (!updaterState.canAutoInstall) {
      const targetUrl = updaterState.downloadUrl || updaterState.releaseUrl;
      if (targetUrl) {
        if (window.edElectron && typeof window.edElectron.openExternal === 'function') {
          window.edElectron.openExternal(targetUrl).catch(() => {});
        } else {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
      }
      return;
    }

    try {
      if (window.edElectron && window.edElectron.updater && typeof window.edElectron.updater.download === 'function') {
        const r = await window.edElectron.updater.download();
        if (r && r.state) applyUpdaterState(r.state);
      } else {
        const res = await fetch('/api/updater/download', { method: 'POST' });
        const r = await res.json();
        if (r && r.state) applyUpdaterState(r.state);
      }
    } catch (err) {
      applyUpdaterState({ status: 'error', error: err.message });
    }
  }

  async function triggerUpdateInstall() {
    try {
      if (typeof window.saveCurrentMonitorPreference === 'function') {
        window.saveCurrentMonitorPreference(true);
      }
      if (window.edElectron && window.edElectron.updater && typeof window.edElectron.updater.install === 'function') {
        await window.edElectron.updater.install();
        return;
      }
      await fetch('/api/updater/install', { method: 'POST' });
    } catch (err) {
      applyUpdaterState({ status: 'error', error: err.message });
    }
  }

  async function saveUpdaterSettings(payload) {
    try {
      let resObj = null;
      if (window.edElectron && window.edElectron.updater && typeof window.edElectron.updater.saveConfig === 'function') {
        resObj = await window.edElectron.updater.saveConfig(payload);
      } else {
        const res = await fetch('/api/updater/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload || {})
        });
        resObj = await res.json();
      }
      if (resObj && resObj.ok && resObj.state) {
        applyUpdaterState(resObj.state);
        return { ok: true };
      }
      return { ok: false, error: (resObj && resObj.error) || 'Failed to save updater settings.' };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  function closeUpdaterModal() {
    modalOpen = false;
    const ov = document.getElementById('edUpdaterModalOverlay');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    window.removeEventListener('keydown', onUpdaterEsc);
  }

  function onUpdaterEsc(e) {
    if (e.key === 'Escape' && modalOpen) {
      e.preventDefault();
      closeUpdaterModal();
    }
  }

  function renderUpdaterModal() {
    if (!modalOpen) return;
    let ov = document.getElementById('edUpdaterModalOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'edUpdaterModalOverlay';
      ov.className = 'holo-overlay';
      ov.style.zIndex = '4600';
      ov.style.pointerEvents = 'auto';
      ov.addEventListener('click', (e) => {
        if (e.target === ov) closeUpdaterModal();
      });
      document.body.appendChild(ov);
    }
    ov.style.display = 'flex';

    const st = updaterState;
    const pubDate = st.publishedAt ? new Date(st.publishedAt).toLocaleDateString() : '';
    const notesText = st.releaseNotes || 'No release notes published for this build.';

    let statusBadge = '<span class="ed-badge info">IDLE</span>';
    if (st.status === 'checking') statusBadge = '<span class="ed-badge info">CHECKING...</span>';
    else if (st.status === 'available') statusBadge = '<span class="ed-badge ok">UPDATE AVAILABLE</span>';
    else if (st.status === 'downloading') statusBadge = '<span class="ed-badge warn">DOWNLOADING</span>';
    else if (st.status === 'downloaded') statusBadge = '<span class="ed-badge ok">READY TO INSTALL</span>';
    else if (st.status === 'up-to-date') statusBadge = '<span class="ed-badge ok">UP TO DATE</span>';
    else if (st.status === 'error') statusBadge = '<span class="ed-badge danger">ERROR</span>';
    else if (st.status === 'unconfigured') statusBadge = '<span class="ed-badge warn">REPO NOT SET</span>';

    let progressHtml = '';
    if (st.status === 'downloading' && st.progress) {
      const pct = Math.max(0, Math.min(100, Number(st.progress.percent || 0)));
      progressHtml = `
        <div style="margin:10px 0; padding:9px 11px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); font-family:monospace;">
          <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:5px;">
            <span style="color:var(--ed-highlight);">DOWNLOADING INSTALLER...</span>
            <span style="color:#fff; font-weight:bold;">${pct.toFixed(0)}% · ${formatBytesMb(st.progress.transferred)} / ${formatBytesMb(st.progress.total)} (${formatSpeed(st.progress.bytesPerSecond)})</span>
          </div>
          <div class="ed-bar-track"><div class="ed-bar-fill" style="width:${pct.toFixed(1)}%; background:var(--ed-green);"></div></div>
        </div>
      `;
    }

    let primaryBtn = '';
    if (st.status === 'downloaded' && st.canAutoInstall) {
      primaryBtn = `<button type="button" class="btn btn-small" onclick="window.triggerEdUpdateInstall()">↻ RESTART &amp; INSTALL v${updEsc(st.latestVersion)}</button>`;
    } else if (st.status === 'available') {
      if (st.canAutoInstall) {
        primaryBtn = `<button type="button" class="btn btn-small" onclick="window.triggerEdUpdateDownload()">↓ DOWNLOAD UPDATE</button>`;
      } else {
        primaryBtn = `<button type="button" class="btn btn-small" onclick="window.triggerEdUpdateDownload()">↗ DOWNLOAD INSTALLER (GITHUB)</button>`;
      }
    } else if (st.status !== 'downloading') {
      primaryBtn = `<button type="button" class="btn btn-outline btn-small" onclick="window.triggerEdUpdateCheck(false)">↺ CHECK AGAIN</button>`;
    }

    const releaseLinkBtn = st.releaseUrl
      ? `<button type="button" class="btn btn-outline btn-small" onclick="window.openEdExternalUrl('${updEsc(st.releaseUrl)}')">VIEW RELEASE PAGE</button>`
      : '';

    ov.innerHTML = `
      <div class="card" style="width:min(610px, 92vw); margin:0; background:rgba(9,14,24,0.97); border:1px solid var(--ed-orange); pointer-events:auto; font-family:monospace;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; border-bottom:1px solid var(--ed-orange); padding-bottom:10px; margin-bottom:12px;">
          <div style="display:flex; align-items:center; gap:9px; flex-wrap:wrap;">
            <h2 style="margin:0; font-size:15px; letter-spacing:2px; color:var(--ed-orange);">↑ COMMAND CENTER UPDATE</h2>
            ${statusBadge}
          </div>
          <button type="button" class="btn btn-danger btn-small" onclick="window.closeEdUpdaterModal()">X</button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px; font-size:11.5px;">
          <div style="padding:8px 10px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
            <div style="font-size:9.5px; color:#8fa3bc; letter-spacing:1px;">INSTALLED VERSION</div>
            <div style="color:#fff; font-weight:bold; font-size:13px; margin-top:2px;">v${updEsc(st.currentVersion)}</div>
          </div>
          <div style="padding:8px 10px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border);">
            <div style="font-size:9.5px; color:#8fa3bc; letter-spacing:1px;">LATEST RELEASE ${pubDate ? `(${updEsc(pubDate)})` : ''}</div>
            <div style="color:${st.status === 'available' || st.status === 'downloaded' ? 'var(--ed-green)' : 'var(--ed-highlight)'}; font-weight:bold; font-size:13px; margin-top:2px;">
              ${st.latestVersion ? `v${updEsc(st.latestVersion)}` : '---'}
            </div>
          </div>
        </div>

        ${st.error ? `<div style="margin-bottom:10px; padding:8px 10px; border-left:3px solid var(--ed-red); background:rgba(255,59,59,0.10); color:#ffb3b3; font-size:11px;">${updEsc(st.error)}</div>` : ''}
        ${progressHtml}

        ${st.latestVersion ? `
          <div style="margin-bottom:12px;">
            <div style="font-size:10px; color:var(--ed-highlight); letter-spacing:1.2px; font-weight:bold; margin-bottom:5px;">
              RELEASE NOTES — ${updEsc(st.releaseName || ('v' + st.latestVersion))}
            </div>
            <div class="ed-upd-notes">${formatReleaseNotesHtml(notesText)}</div>
          </div>
        ` : ''}

        <div style="font-size:10px; color:#8fa3bc; margin-bottom:12px;">
          ${st.canAutoInstall
            ? '● Native Windows Installer updater active — your %APPDATA% layouts, System Ledger &amp; settings remain preserved.'
            : '● Running in standalone / portable mode — download the latest ED-Command-Center-Setup.exe from GitHub Releases to upgrade.'}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; border-top:1px dashed var(--ed-border); padding-top:10px;">
          <div style="display:flex; gap:7px; flex-wrap:wrap;">${releaseLinkBtn}</div>
          <div style="display:flex; gap:7px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-small" onclick="window.closeEdUpdaterModal()">CLOSE</button>
            ${primaryBtn}
          </div>
        </div>
      </div>
    `;
  }

  function openUpdaterModal() {
    modalOpen = true;
    window.addEventListener('keydown', onUpdaterEsc);
    renderUpdaterModal();
    fetchUpdaterStatus();
  }

  function openExternalUrl(url) {
    if (!url) return;
    if (window.edElectron && typeof window.edElectron.openExternal === 'function') {
      window.edElectron.openExternal(url).catch(() => {});
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  function formatStatusSummary(st) {
    if (st.status === 'checking') return { cls: 'info', text: 'CHECKING...' };
    if (st.status === 'available') return { cls: 'ok', text: `UPDATE v${st.latestVersion} READY` };
    if (st.status === 'downloading') return { cls: 'warn', text: `DOWNLOADING ${Math.round(st.progress?.percent || 0)}%` };
    if (st.status === 'downloaded') return { cls: 'ok', text: `v${st.latestVersion} DOWNLOADED` };
    if (st.status === 'up-to-date') return { cls: 'ok', text: 'UP TO DATE' };
    if (st.status === 'error') return { cls: 'danger', text: 'CHECK FAILED' };
    if (st.status === 'unconfigured') return { cls: 'warn', text: 'REPO NOT CONFIGURED' };
    return { cls: 'info', text: `v${st.currentVersion}` };
  }

  function buildUpdaterSettingsCardHtml() {
    const st = updaterState;
    const sum = formatStatusSummary(st);
    const lastChk = st.lastCheckedAt ? new Date(st.lastCheckedAt).toLocaleString() : 'Not checked yet';

    return `
      <div id="sysUpdaterCard" style="padding:12px; background:rgba(0,0,0,0.45); border:1px solid var(--ed-border); font-family:monospace;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
          <div class="settings-section-label" style="margin:0; color:var(--ed-highlight);">
            SOFTWARE UPDATES (GITHUB RELEASES · v${updEsc(st.currentVersion)})
          </div>
          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
            <span id="sysUpdStatusBadge" class="ed-badge ${sum.cls}" style="font-size:9.5px;">${updEsc(sum.text)}</span>
            <button type="button" class="btn btn-outline btn-small" style="border-color:var(--ed-highlight); color:var(--ed-highlight);" onclick="window.triggerEdUpdateCheck(true)">↺ CHECK FOR UPDATES</button>
          </div>
        </div>

        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:9px;">
          <span style="font-size:10.5px; color:#8fa3bc; min-width:115px;">GITHUB REPO:</span>
          <input id="sysUpdRepoInput" type="text" value="${updEsc(st.repo || '')}" placeholder="owner/ed-command-center"
                 style="flex:1; min-width:190px; padding:5px 8px; background:rgba(4,8,16,0.9); border:1px solid rgba(140,172,208,0.34); color:#eef6ff; font-family:monospace; font-size:11px;">
          <button type="button" class="btn btn-outline btn-small" onclick="window.saveEdUpdaterRepoFromSettings()">SAVE REPO</button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
          <label style="display:flex; align-items:center; gap:8px; padding:6px 9px; background:rgba(0,0,0,0.38); border:1px solid ${st.autoCheck ? 'var(--ed-highlight)' : 'var(--ed-border)'}; cursor:pointer; font-size:10.5px; color:#d4e2f0;">
            <input type="checkbox" ${st.autoCheck ? 'checked' : ''} onchange="window.toggleEdUpdaterOption('autoCheck', this.checked)">
            <span>Auto-check silently on startup</span>
          </label>
          <label style="display:flex; align-items:center; gap:8px; padding:6px 9px; background:rgba(0,0,0,0.38); border:1px solid ${st.allowPrerelease ? 'var(--ed-highlight)' : 'var(--ed-border)'}; cursor:pointer; font-size:10.5px; color:#d4e2f0;">
            <input type="checkbox" ${st.allowPrerelease ? 'checked' : ''} onchange="window.toggleEdUpdaterOption('allowPrerelease', this.checked)">
            <span>Include Alpha / Beta pre-releases</span>
          </label>
        </div>

        <div id="sysUpdMetaRow" style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; font-size:10px; color:#8fa3bc;">
          <span>MODE: <b style="color:#cfe0f2;">${st.canAutoInstall ? 'ELECTRON NSIS AUTO-UPDATER' : 'GITHUB RELEASES CHECKER'}</b> · LAST CHECK: ${updEsc(lastChk)}</span>
          ${(st.status === 'available' || st.status === 'downloaded')
            ? `<button type="button" class="btn btn-small" onclick="window.openEdUpdaterModal()">↑ OPEN UPDATE v${updEsc(st.latestVersion)}</button>`
            : ''}
        </div>
        <div id="sysUpdErrorNote" style="margin-top:6px; font-size:10.5px; color:${st.error ? 'var(--ed-warning)' : '#8fa3bc'}; display:${st.error ? 'block' : 'none'};">${updEsc(st.error || '')}</div>
      </div>
    `;
  }

  function updateSystemSettingsCardDom() {
    const card = document.getElementById('sysUpdaterCard');
    if (!card) return;
    const sum = formatStatusSummary(updaterState);
    const badge = document.getElementById('sysUpdStatusBadge');
    if (badge) {
      badge.className = `ed-badge ${sum.cls}`;
      badge.innerText = sum.text;
    }
    const errEl = document.getElementById('sysUpdErrorNote');
    if (errEl) {
      errEl.style.display = updaterState.error ? 'block' : 'none';
      errEl.innerText = updaterState.error || '';
    }
    const repoInput = document.getElementById('sysUpdRepoInput');
    if (repoInput && document.activeElement !== repoInput && updaterState.repo && !repoInput.value) {
      repoInput.value = updaterState.repo;
    }
  }

  async function saveRepoFromSettings() {
    const inp = document.getElementById('sysUpdRepoInput');
    const errEl = document.getElementById('sysUpdErrorNote');
    const val = inp ? inp.value.trim() : '';
    const r = await saveUpdaterSettings({ repo: val });
    if (!r.ok && errEl) {
      errEl.style.display = 'block';
      errEl.style.color = 'var(--ed-red)';
      errEl.innerText = r.error || 'Invalid repository slug.';
      return;
    }
    if (errEl) {
      errEl.style.display = 'block';
      errEl.style.color = 'var(--ed-green)';
      errEl.innerText = val ? `Saved repository: ${val}. Click CHECK FOR UPDATES to verify.` : 'Repository cleared.';
    }
  }

  async function toggleOption(key, val) {
    await saveUpdaterSettings({ [key]: !!val });
    if (typeof window.renderSettingsModalBody === 'function') {
      window.renderSettingsModalBody();
    }
  }

  // Subscribe to real-time Electron updater IPC broadcasts when available, plus lightweight initial sync
  function initUpdaterListeners() {
    if (window.edElectron && window.edElectron.updater && typeof window.edElectron.updater.onStateChange === 'function') {
      window.edElectron.updater.onStateChange((st) => applyUpdaterState(st));
    }
    fetchUpdaterStatus();
    if (!isPopout && !pollTimer) {
      pollTimer = setInterval(() => {
        if (updaterState.status === 'checking' || updaterState.status === 'downloading') {
          fetchUpdaterStatus();
        }
      }, 2500);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUpdaterListeners, { once: true });
  } else {
    initUpdaterListeners();
  }

  window.openEdUpdaterModal = openUpdaterModal;
  window.closeEdUpdaterModal = closeUpdaterModal;
  window.triggerEdUpdateCheck = triggerUpdateCheck;
  window.triggerEdUpdateDownload = triggerUpdateDownload;
  window.triggerEdUpdateInstall = triggerUpdateInstall;
  window.openEdExternalUrl = openExternalUrl;
  window.buildUpdaterSettingsCardHtml = buildUpdaterSettingsCardHtml;
  window.refreshSystemSettingsUpdaterInfo = fetchUpdaterStatus;
  window.saveEdUpdaterRepoFromSettings = saveRepoFromSettings;
  window.toggleEdUpdaterOption = toggleOption;
})();
