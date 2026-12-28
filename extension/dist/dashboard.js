"use strict";
(function initDashboardBridge() {
    if (!TechwitproExt.isAllowedDashboardOrigin(window.location.origin)) {
        return;
    }
    // Expose a presence flag the dashboard page can detect reliably.
    document.documentElement.dataset.techwitproExtension = "connected";
    window.dispatchEvent(new CustomEvent("techwitpro-extension-ready"));
    void chrome.storage.local.set({
        [TechwitproExt.STORAGE_KEYS.connectedOrigin]: window.location.origin,
        [TechwitproExt.STORAGE_KEYS.lastConnectedAt]: Date.now(),
    });
    window.addEventListener("message", (event) => {
        if (event.source !== window)
            return;
        if (!TechwitproExt.isAllowedDashboardOrigin(event.origin))
            return;
        const data = event.data;
        if (!data || data.source !== "techwitpro-dashboard")
            return;
        if (data.type === "TECHWITPRO_EXT_PING") {
            window.postMessage({
                source: "techwitpro-extension",
                type: "TECHWITPRO_EXT_PONG",
            }, window.location.origin);
            return;
        }
        if (data.type !== "TECHWITPRO_SEND_DRAFT")
            return;
        const target = data.target;
        const draft = data.draft;
        if ((target !== "dribbble" && target !== "pinterest") ||
            !draft ||
            typeof draft.postId !== "string" ||
            typeof draft.imageUrl !== "string") {
            window.postMessage({
                source: "techwitpro-extension",
                type: "TECHWITPRO_DRAFT_ERROR",
                error: "Invalid draft payload received by extension.",
            }, window.location.origin);
            return;
        }
        const now = Date.now();
        const storedDraft = {
            target,
            draft: {
                postId: draft.postId,
                title: String(draft.title || ""),
                description: String(draft.description || ""),
                tags: Array.isArray(draft.tags)
                    ? draft.tags.map((t) => String(t).trim()).filter(Boolean)
                    : [],
                imageUrl: String(draft.imageUrl || ""),
                blocks: Array.isArray(draft.blocks) ? draft.blocks : undefined,
                pinterestTitle: draft.pinterestTitle
                    ? String(draft.pinterestTitle)
                    : undefined,
                pinterestDescription: draft.pinterestDescription
                    ? String(draft.pinterestDescription)
                    : undefined,
                pinterestBoard: draft.pinterestBoard
                    ? String(draft.pinterestBoard)
                    : undefined,
                pinterestAltText: draft.pinterestAltText
                    ? String(draft.pinterestAltText)
                    : undefined,
            },
            createdAt: now,
            expiresAt: now + TechwitproExt.DRAFT_TTL_MS,
        };
        const summaryTitle = target === "pinterest"
            ? storedDraft.draft.pinterestTitle || storedDraft.draft.title
            : storedDraft.draft.title;
        const lastDraftSummary = {
            postId: storedDraft.draft.postId,
            target,
            title: summaryTitle,
            receivedAt: now,
        };
        chrome.storage.local
            .set({
            [TechwitproExt.STORAGE_KEYS.pendingDraft]: storedDraft,
            [TechwitproExt.STORAGE_KEYS.lastDraft]: lastDraftSummary,
            [TechwitproExt.STORAGE_KEYS.connectedOrigin]: window.location.origin,
            [TechwitproExt.STORAGE_KEYS.lastConnectedAt]: now,
        })
            .then(() => chrome.runtime.sendMessage({
            type: "OPEN_TARGET_TAB",
            target,
        }))
            .then((response) => {
            const result = response;
            if (!result?.ok) {
                throw new Error(result?.error || "Could not open upload tab.");
            }
            window.postMessage({
                source: "techwitpro-extension",
                type: "TECHWITPRO_DRAFT_STORED",
                target,
            }, window.location.origin);
        })
            .catch((err) => {
            window.postMessage({
                source: "techwitpro-extension",
                type: "TECHWITPRO_DRAFT_ERROR",
                error: err instanceof Error
                    ? err.message
                    : "Failed to save draft in extension.",
            }, window.location.origin);
        });
    });
})();
