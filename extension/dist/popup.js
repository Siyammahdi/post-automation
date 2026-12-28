"use strict";
(function initPopup() {
    function formatTime(timestamp) {
        try {
            return new Date(timestamp).toLocaleString();
        }
        catch {
            return "Unknown time";
        }
    }
    async function render() {
        const connectionBadge = document.getElementById("connection-badge");
        const connectionDetail = document.getElementById("connection-detail");
        const pendingBadge = document.getElementById("pending-badge");
        const lastDraftBox = document.getElementById("last-draft");
        if (!connectionBadge ||
            !connectionDetail ||
            !pendingBadge ||
            !lastDraftBox) {
            return;
        }
        await TechwitproExt.clearExpiredPendingDraft();
        const data = await chrome.storage.local.get([
            TechwitproExt.STORAGE_KEYS.connectedOrigin,
            TechwitproExt.STORAGE_KEYS.lastConnectedAt,
            TechwitproExt.STORAGE_KEYS.lastDraft,
            TechwitproExt.STORAGE_KEYS.pendingDraft,
        ]);
        const connectedOrigin = data[TechwitproExt.STORAGE_KEYS.connectedOrigin];
        const lastConnectedAt = data[TechwitproExt.STORAGE_KEYS.lastConnectedAt];
        const lastDraft = data[TechwitproExt.STORAGE_KEYS.lastDraft];
        const pendingDraft = data[TechwitproExt.STORAGE_KEYS.pendingDraft];
        if (connectedOrigin) {
            connectionBadge.textContent = "Connected";
            connectionBadge.className = "badge badge-ok";
            connectionDetail.textContent = lastConnectedAt
                ? `${connectedOrigin} · seen ${formatTime(lastConnectedAt)}`
                : connectedOrigin;
        }
        else {
            connectionBadge.textContent = "Not connected";
            connectionBadge.className = "badge badge-muted";
            connectionDetail.textContent =
                "Open http://localhost:3000 (or your dashboard domain) to connect.";
        }
        if (pendingDraft) {
            const remainingMin = Math.max(1, Math.ceil((pendingDraft.expiresAt - Date.now()) / 60000));
            pendingBadge.textContent = `Queued (${remainingMin}m left)`;
            pendingBadge.className = "badge badge-active";
        }
        else {
            pendingBadge.textContent = "Cleared";
            pendingBadge.className = "badge badge-muted";
        }
        lastDraftBox.innerHTML = "";
        if (!lastDraft) {
            lastDraftBox.textContent = "No drafts sent yet.";
            return;
        }
        const titleEl = document.createElement("div");
        titleEl.textContent = lastDraft.title || "(Untitled draft)";
        titleEl.style.fontWeight = "600";
        const metaEl = document.createElement("div");
        metaEl.className = "draft-meta";
        metaEl.textContent = `${lastDraft.target.toUpperCase()} · ${formatTime(lastDraft.receivedAt)}`;
        lastDraftBox.appendChild(titleEl);
        lastDraftBox.appendChild(metaEl);
    }
    void render();
})();
