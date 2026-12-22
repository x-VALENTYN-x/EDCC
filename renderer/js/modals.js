// js/modals.js
// In-Universe Holo Modals: edAlert, edConfirm & showUtilityModal (Uplinks & Notes)
// Etappe 2A: Always enforces backdrop pointer-events & z-index (BUG-016)
// Ronde 2 Audit (BUG-042): Pending confirm Promise cleanup, Utility visibility preservation & global Escape modal cascade

(function initEdModals() {
    function getOrCreateModalOverlay() {
        let overlay = document.getElementById('edModalOverlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'edModalOverlay';
            overlay.className = 'holo-overlay';
            overlay.style.display = 'none';
            document.body.appendChild(overlay);
        }
        overlay.style.zIndex = '4500';
        overlay.style.pointerEvents = 'auto';
        return overlay;
    }

    function escHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function settlePendingConfirmAsCancelled() {
        const resolvePending = window._edModalPendingResolve;
        window._edModalPendingResolve = null;
        if (typeof resolvePending === 'function') {
            try { resolvePending(false); } catch (e) {}
        }
    }

    function closeEdModal() {
        settlePendingConfirmAsCancelled();
        const overlay = document.getElementById('edModalOverlay');
        if (overlay) {
            overlay.style.display = 'none';
            overlay.onclick = null;
            overlay.innerHTML = '';
        }
        window._edModalConfirmCb = null;
        window._edModalCancelCb = null;
    }

    function isOverlayOpen(id) {
        const el = document.getElementById(id);
        return !!(el && el.style.display === 'flex');
    }

    // Global Escape handler: closes the topmost visible Command Center modal in z-index order
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        // Let fullscreen 3D/2D map handle its own Escape first
        if (document.querySelector('.ed-orrery-shell.is-expanded')) return;

        if (isOverlayOpen('edModalOverlay')) {
            if (typeof window._edModalCancelCb === 'function') {
                const cb = window._edModalCancelCb;
                window._edModalCancelCb = null;
                cb();
            } else {
                closeEdModal();
            }
            return;
        }
        if (isOverlayOpen('hudCopyLayoutModalOverlay') && typeof window.closeCopyFlightModeModal === 'function') {
            window.closeCopyFlightModeModal();
            return;
        }
        if (isOverlayOpen('hudFlightModeModalOverlay') && typeof window.closeNewFlightModeModal === 'function') {
            window.closeNewFlightModeModal();
            return;
        }
        if (isOverlayOpen('settingsModalOverlay') && typeof window.closeSettingsModal === 'function') {
            window.closeSettingsModal();
            return;
        }
        if (isOverlayOpen('autoArrangeModalOverlay') && typeof window.closeAutoArrangeModal === 'function') {
            window.closeAutoArrangeModal();
            return;
        }
        if (isOverlayOpen('dashWindowsOverlay') && typeof window.closeDashboardWindowsModal === 'function') {
            window.closeDashboardWindowsModal();
            return;
        }
        if (isOverlayOpen('holoScreen') && typeof window.closeHoloScreen === 'function') {
            window.closeHoloScreen();
        }
    });

    function edAlert(message, title = 'SYSTEM NOTICE') {
        settlePendingConfirmAsCancelled();
        const overlay = getOrCreateModalOverlay();
        window._edModalConfirmCb = null;
        window._edModalCancelCb = null;

        overlay.onclick = (e) => {
            if (e.target === overlay) closeEdModal();
        };

        overlay.innerHTML = `
            <div class="card ed-modal-card" style="margin:0; width:90%; max-width:460px;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-orange); padding-bottom:10px; margin-bottom:14px;">
                    <h3 style="margin:0; color:var(--ed-orange); letter-spacing:2px; font-size:15px;">${escHtml(title)}</h3>
                    <button type="button" class="btn btn-danger btn-small" onclick="closeEdModal()">X</button>
                </div>
                <div style="color:#e2ebf5; font-size:13.5px; line-height:1.5; margin-bottom:18px; white-space:pre-wrap;">${escHtml(message)}</div>
                <div style="display:flex; justify-content:flex-end;">
                    <button type="button" id="edModalOkBtn" class="btn" onclick="closeEdModal()">ACKNOWLEDGE</button>
                </div>
            </div>
        `;
        overlay.style.display = 'flex';
        const okBtn = document.getElementById('edModalOkBtn');
        if (okBtn) okBtn.focus();
    }

    function edConfirm(message, onConfirm, title = 'CONFIRM ACTION') {
        settlePendingConfirmAsCancelled();
        const overlay = getOrCreateModalOverlay();

        return new Promise((resolve) => {
            window._edModalPendingResolve = resolve;

            const handleConfirm = () => {
                window._edModalPendingResolve = null;
                closeEdModal();
                if (typeof onConfirm === 'function') onConfirm();
                resolve(true);
            };
            const handleCancel = () => {
                window._edModalPendingResolve = null;
                closeEdModal();
                resolve(false);
            };

            window._edModalConfirmCb = handleConfirm;
            window._edModalCancelCb = handleCancel;

            overlay.onclick = (e) => {
                if (e.target === overlay) handleCancel();
            };

            overlay.innerHTML = `
                <div class="card ed-modal-card" style="margin:0; width:90%; max-width:460px; border-color:var(--ed-orange);">
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-orange); padding-bottom:10px; margin-bottom:14px;">
                        <h3 style="margin:0; color:var(--ed-orange); letter-spacing:2px; font-size:15px;">${escHtml(title)}</h3>
                        <button type="button" class="btn btn-danger btn-small" onclick="window._edModalCancelCb && window._edModalCancelCb()">X</button>
                    </div>
                    <div style="color:#e2ebf5; font-size:13.5px; line-height:1.5; margin-bottom:18px; white-space:pre-wrap;">${escHtml(message)}</div>
                    <div style="display:flex; justify-content:flex-end; gap:10px;">
                        <button type="button" class="btn btn-outline" onclick="window._edModalCancelCb && window._edModalCancelCb()">CANCEL</button>
                        <button type="button" id="edModalConfirmBtn" class="btn" onclick="window._edModalConfirmCb && window._edModalConfirmCb()">CONFIRM</button>
                    </div>
                </div>
            `;
            overlay.style.display = 'flex';
            const btn = document.getElementById('edModalConfirmBtn');
            if (btn) btn.focus();
        });
    }

    function showUtilityModal(type, editIndex = null) {
        settlePendingConfirmAsCancelled();
        const isUplink = type === 'uplink';
        const storageKey = isUplink ? 'ed_utility_links' : 'ed_utility_notes';
        let list = [];
        try {
            const parsed = JSON.parse(localStorage.getItem(storageKey));
            if (Array.isArray(parsed)) list = parsed;
        } catch (e) {}

        const isEdit = editIndex !== null && editIndex !== undefined && list[editIndex];
        const existing = isEdit ? list[editIndex] : {};
        const overlay = getOrCreateModalOverlay();

        window._edModalCancelCb = closeEdModal;
        overlay.onclick = (e) => {
            if (e.target === overlay) closeEdModal();
        };

        const modalTitle = isUplink
            ? (isEdit ? 'EDIT EXTERNAL UPLINK' : 'ADD EXTERNAL UPLINK')
            : (isEdit ? 'EDIT COMMANDER NOTE' : 'ADD COMMANDER NOTE');

        const fieldsHtml = isUplink ? `
            <div class="form-group">
                <label for="utilModalPrimary">UPLINK NAME</label>
                <input type="text" id="utilModalPrimary" value="${escHtml(existing.name || '')}" placeholder="e.g. Spansh Neutron Plotter">
            </div>
            <div class="form-group">
                <label for="utilModalSecondary">URL ADDRESS</label>
                <input type="url" id="utilModalSecondary" value="${escHtml(existing.url || 'https://')}" placeholder="https://...">
            </div>
        ` : `
            <div class="form-group">
                <label for="utilModalPrimary">NOTE TITLE</label>
                <input type="text" id="utilModalPrimary" value="${escHtml(existing.title || '')}" placeholder="e.g. Engineering Shopping List">
            </div>
            <div class="form-group">
                <label for="utilModalSecondary">LOG ENTRY</label>
                <textarea id="utilModalSecondary" rows="6" placeholder="Write your commander notes here...">${escHtml(existing.content || '')}</textarea>
            </div>
        `;

        overlay.innerHTML = `
            <div class="card ed-modal-card" style="margin:0; width:92%; max-width:520px;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--ed-highlight); padding-bottom:10px; margin-bottom:14px;">
                    <h3 style="margin:0; color:var(--ed-highlight); letter-spacing:2px; font-size:15px;">${modalTitle}</h3>
                    <button type="button" class="btn btn-danger btn-small" onclick="closeEdModal()">X</button>
                </div>
                <form id="edUtilityModalForm">
                    ${fieldsHtml}
                    <div id="utilModalErr" style="color:var(--ed-red); font-size:12px; margin-bottom:10px; display:none;"></div>
                    <div style="display:flex; justify-content:flex-end; gap:10px;">
                        <button type="button" class="btn btn-outline" onclick="closeEdModal()">CANCEL</button>
                        <button type="submit" class="btn">${isEdit ? 'SAVE CHANGES' : 'SAVE ENTRY'}</button>
                    </div>
                </form>
            </div>
        `;

        overlay.style.display = 'flex';
        const firstInput = document.getElementById('utilModalPrimary');
        if (firstInput) firstInput.focus();

        const form = document.getElementById('edUtilityModalForm');
        if (form) {
            form.onsubmit = (ev) => {
                ev.preventDefault();
                const primary = (document.getElementById('utilModalPrimary')?.value || '').trim();
                const secondary = (document.getElementById('utilModalSecondary')?.value || '').trim();
                const errEl = document.getElementById('utilModalErr');

                if (!primary) {
                    if (errEl) {
                        errEl.innerText = isUplink ? 'Please enter an uplink name.' : 'Please enter a note title.';
                        errEl.style.display = 'block';
                    }
                    return;
                }

                if (isUplink) {
                    let cleanUrl = secondary;
                    if (!cleanUrl || cleanUrl === 'https://') {
                        if (errEl) {
                            errEl.innerText = 'Please enter a valid URL.';
                            errEl.style.display = 'block';
                        }
                        return;
                    }
                    if (!/^https?:\/\//i.test(cleanUrl)) cleanUrl = `https://${cleanUrl}`;
                    const rec = { name: primary, url: cleanUrl };
                    if (isEdit) list[editIndex] = rec;
                    else list.push(rec);
                } else {
                    const rec = { title: primary, content: secondary, timestamp: Date.now() };
                    if (isEdit) list[editIndex] = rec;
                    else list.unshift(rec);
                }

                localStorage.setItem(storageKey, JSON.stringify(list));
                closeEdModal();
                if (window.currentActiveView === 'utility' && document.getElementById('utilityLayoutGrid') && typeof renderUtilityLinks === 'function') {
                    renderUtilityLinks(document.getElementById('contentArea'));
                    if (typeof applyActivePageWidgetVisibility === 'function') {
                        applyActivePageWidgetVisibility();
                    }
                }
            };
        }
    }

    window.closeEdModal = closeEdModal;
    window.edAlert = edAlert;
    window.edConfirm = edConfirm;
    window.showUtilityModal = showUtilityModal;
})();
