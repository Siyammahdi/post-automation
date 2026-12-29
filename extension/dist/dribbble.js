"use strict";
(function initDribbbleAutofill() {
    const MAX_TAGS = 19;
    const MAX_TITLE_CHARS = 80;
    const STATE2_TIMEOUT_MS = 60000;
    const TIPTAP_SELECTOR = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
    let tagsFilled = false;
    let tagsFillInProgress = false;
    let menuCapturedOnce = false;
    function normalizeText(raw) {
        return (raw || "").replace(/\s+/g, " ").trim().toLowerCase();
    }
    function isInsideExtensionOverlay(el) {
        return Boolean(el?.closest("#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast"));
    }
    function simulateUserClick(el) {
        try {
            el.scrollIntoView({ block: "center", behavior: "instant" });
        }
        catch {
            // ignore
        }
        const r = el.getBoundingClientRect();
        const clientX = Math.round(r.left + r.width / 2);
        const clientY = Math.round(r.top + r.height / 2);
        const init = {
            bubbles: true,
            cancelable: true,
            view: window,
            clientX,
            clientY,
            button: 0,
        };
        if (typeof PointerEvent === "function") {
            el.dispatchEvent(new PointerEvent("pointerdown", init));
            el.dispatchEvent(new MouseEvent("mousedown", init));
            el.dispatchEvent(new PointerEvent("pointerup", init));
            el.dispatchEvent(new MouseEvent("mouseup", init));
        }
        el.click();
        return {
            rect: `(${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)})`,
            x: clientX,
            y: clientY,
            tag: el.tagName.toLowerCase(),
            text: normalizeText(el.textContent).slice(0, 40),
        };
    }
    function snapshotAllFileInputs() {
        return Array.from(document.querySelectorAll('input[type="file"]')).map((input, index) => {
            const style = window.getComputedStyle(input);
            const hidden = style.display === "none" ||
                style.visibility === "hidden" ||
                input.hidden;
            return {
                index,
                accept: input.getAttribute("accept") || "(any)",
                multiple: input.hasAttribute("multiple"),
                hidden,
            };
        });
    }
    /**
     * Climbs from a matching inner label node to the OUTER menu item row div
     * (typically ~256x40) rather than clicking an inner text wrapper.
     */
    function resolveOuterMenuItem(el, keyword) {
        let best = el;
        let current = el;
        for (let depth = 0; depth < 5 && current; depth++) {
            if (current === document.body || current === document.documentElement) {
                break;
            }
            const r = current.getBoundingClientRect();
            const text = normalizeText(current.textContent);
            // Stop if this ancestor grew into the whole menu container (contains multiple options or >80px tall).
            if (r.height > 80 || !text.includes(keyword) || text.length > 60) {
                break;
            }
            const role = current.getAttribute("role") || "";
            const cursor = window.getComputedStyle(current).cursor;
            const isRowLike = role === "menuitem" ||
                role === "option" ||
                current.tagName === "BUTTON" ||
                current.tagName === "LI" ||
                (cursor === "pointer" && r.width >= 100 && r.height >= 28 && r.height <= 72);
            if (isRowLike) {
                best = current;
            }
            current = current.parentElement;
        }
        return best;
    }
    async function armChooserInterceptor() {
        try {
            await chrome.runtime.sendMessage({ type: "ARM_CHOOSER_INTERCEPTOR" });
        }
        catch {
            // ignore
        }
    }
    async function readChooserInterceptor() {
        try {
            const res = (await chrome.runtime.sendMessage({
                type: "READ_CHOOSER_INTERCEPTOR",
            }));
            return res || { triggered: false, inputIndex: -1, accept: "" };
        }
        catch {
            return { triggered: false, inputIndex: -1, accept: "" };
        }
    }
    function formatTs(date = new Date()) {
        return date.toISOString().slice(11, 23);
    }
    function formatContentBlockSnapshot(items) {
        if (items.length === 0)
            return "(no visible blocks found)";
        return items
            .map((b, i) => `${i + 1}:${b.kind}("${b.label.slice(0, 28)}" @y=${b.y})`)
            .join(" | ");
    }
    async function readContentBlockOrder() {
        try {
            const res = (await chrome.runtime.sendMessage({
                type: "READ_CONTENT_BLOCK_ORDER",
            }));
            return Array.isArray(res) ? res : [];
        }
        catch {
            return [];
        }
    }
    async function reorderContentBlocksWithControls(expectedBlocks) {
        try {
            const res = (await chrome.runtime.sendMessage({
                type: "REORDER_CONTENT_BLOCKS_WITH_CONTROLS",
                expectedBlocks,
            }));
            return (res || {
                ok: false,
                movedCount: 0,
                steps: [],
                blockClassHints: [],
                reason: "No response.",
            });
        }
        catch (err) {
            return {
                ok: false,
                movedCount: 0,
                steps: [],
                blockClassHints: [],
                reason: err instanceof Error ? err.message : String(err),
            };
        }
    }
    /**
     * Builds expected top-level block order 1-to-1 with execution slots
     * (skipping optional dividers) so separate text blocks such as
     * Greeting+Description, Work Inquiries, and Open+Profiles stay distinct.
     */
    function buildExpectedBlockSpecs(blocks) {
        const expected = [];
        blocks.forEach((block, i) => {
            const slot = i + 1;
            const k = blockKindOf(block.type);
            if (k === "divider")
                return;
            if (k === "video" || k === "image") {
                expected.push({
                    slot,
                    kind: k,
                    label: block.label || block.mediaName || k,
                    needle: (block.mediaName || "").toLowerCase(),
                });
            }
            else {
                const rawText = block.heading || block.content || block.body || block.label || "";
                const needle = TechwitproExt.stripMarkdownBold(rawText)
                    .replace(/\s+/g, " ")
                    .trim()
                    .slice(0, 20)
                    .toLowerCase();
                expected.push({
                    slot,
                    kind: "text",
                    label: block.label || block.type,
                    needle,
                });
            }
        });
        return expected;
    }
    function compareContentBlocksWithDraft(expected, actual) {
        const draftSummary = expected.map((e, idx) => `${idx + 1}. #${e.slot} ${e.kind} — ${e.label}`);
        const domSummary = actual.map((d, idx) => `${idx + 1}. ${d.kind} — ${d.label} [@y=${d.y}]`);
        const mismatches = [];
        const maxLen = Math.max(expected.length, actual.length);
        for (let i = 0; i < maxLen; i++) {
            const exp = expected[i];
            const act = actual[i];
            if (!exp && act) {
                mismatches.push(`Position ${i + 1}: unexpected extra ${act.kind} ("${act.label}")`);
            }
            else if (exp && !act) {
                mismatches.push(`Position ${i + 1}: missing #${exp.slot} ${exp.kind} (${exp.label})`);
            }
            else if (exp && act && exp.kind !== act.kind) {
                mismatches.push(`Position ${i + 1}: expected #${exp.slot} ${exp.kind} (${exp.label}), got ${act.kind} ("${act.label}")`);
            }
        }
        return {
            ok: mismatches.length === 0,
            draftSummary,
            domSummary,
            mismatches,
        };
    }
    function findTitleField() {
        const exact = document.querySelector("textarea#title");
        if (exact && TechwitproExt.isVisible(exact))
            return exact;
        return (Array.from(document.querySelectorAll("textarea, input")).find((el) => {
            if (isInsideExtensionOverlay(el) || !TechwitproExt.isVisible(el)) {
                return false;
            }
            return normalizeText(el.getAttribute("placeholder")) === "give me a name";
        }) || null);
    }
    function findInsertBlockButtons() {
        return Array.from(document.querySelectorAll('button, [role="button"]'))
            .filter((el) => {
            if (isInsideExtensionOverlay(el) || !TechwitproExt.isVisible(el)) {
                return false;
            }
            const text = normalizeText(el.textContent);
            const aria = normalizeText(el.getAttribute("aria-label"));
            return text === "insert block" || aria === "insert block";
        })
            .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    }
    function findInsertBlockButton() {
        const buttons = findInsertBlockButtons();
        return buttons[buttons.length - 1] || null;
    }
    function getAllProseMirrorEditors() {
        return Array.from(document.querySelectorAll(TIPTAP_SELECTOR)).filter((el) => !isInsideExtensionOverlay(el));
    }
    function getAllEditableCount() {
        return Array.from(document.querySelectorAll('[contenteditable="true"], [contenteditable=""]')).filter((el) => !isInsideExtensionOverlay(el) && el.id !== "title").length;
    }
    function blurActiveProseMirrorEditor() {
        const active = document.activeElement;
        if (active && active.closest(TIPTAP_SELECTOR)) {
            try {
                active.blur();
            }
            catch {
                // ignore
            }
        }
    }
    async function waitForNewProseMirrorEditor(seenSet, timeoutMs) {
        const start = Date.now();
        while (Date.now() - start <= timeoutMs) {
            const current = getAllProseMirrorEditors();
            const newIdx = current.findIndex((el) => !seenSet.has(el));
            if (newIdx !== -1) {
                return {
                    editor: current[newIdx],
                    index: newIdx,
                    total: current.length,
                };
            }
            await TechwitproExt.sleep(150);
        }
        const finalEditors = getAllProseMirrorEditors();
        return {
            editor: null,
            index: -1,
            total: finalEditors.length,
        };
    }
    function detectPageState() {
        return findTitleField() && findInsertBlockButton() ? 2 : 1;
    }
    function findTagsField() {
        return TechwitproExt.findFieldBySemantics({
            kind: "input",
            ariaPatterns: [/\btags?\b/i],
            labelPatterns: [/\btags?\b/i],
            placeholderPatterns: [/\btags?\b/i, /add up to/i, /search tags/i],
            namePatterns: [/\btags?\b/i],
            exclude: (el) => el.id === "title",
        });
    }
    function getFileInputs() {
        return Array.from(document.querySelectorAll('input[type="file"]'));
    }
    /**
     * Captures ALL visible clickable elements across the page
     * (button, a, li, [role=button], [role=menuitem], [role=option], div with cursor:pointer)
     * with text and bounding box, regardless of whether they existed before.
     */
    function captureAllVisibleClickables() {
        const baseSelector = 'button, a, li, [role="button"], [role="menuitem"], [role="option"]';
        const seen = new Set();
        const results = [];
        const pushIfValid = (el) => {
            if (seen.has(el))
                return;
            if (isInsideExtensionOverlay(el))
                return;
            if (!TechwitproExt.isVisible(el))
                return;
            seen.add(el);
            const r = el.getBoundingClientRect();
            const text = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
            const role = el.getAttribute("role") || "";
            results.push({
                el,
                tag: el.tagName.toLowerCase(),
                role,
                text,
                rect: `(${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)})`,
            });
        };
        for (const el of Array.from(document.querySelectorAll(baseSelector))) {
            pushIfValid(el);
        }
        // Also include <div> elements styled with cursor:pointer.
        for (const div of Array.from(document.querySelectorAll("div"))) {
            if (seen.has(div) || isInsideExtensionOverlay(div))
                continue;
            if (!TechwitproExt.isVisible(div))
                continue;
            if (window.getComputedStyle(div).cursor === "pointer") {
                pushIfValid(div);
            }
        }
        return results;
    }
    function formatClickableLines(entries) {
        if (entries.length === 0)
            return ["(No visible clickable elements found)"];
        return entries.map((e) => `<${e.tag}${e.role ? ` role="${e.role}"` : ""}> ${e.rect} ${e.text || "(empty)"}`);
    }
    function pickMenuItemFromClickables(entries, keyword, insertBtn) {
        const scored = [];
        for (const entry of entries) {
            if (entry.el === insertBtn)
                continue;
            if (entry.el.closest(TIPTAP_SELECTOR))
                continue;
            const lower = normalizeText(entry.text);
            if (!lower || lower.length > 48)
                continue;
            if (lower === "insert block")
                continue;
            if (/\bpublish\b|\bsubmit\b|\bshare\b|save as draft|save draft/i.test(lower)) {
                continue;
            }
            if (!lower.includes(keyword))
                continue;
            const roleBoost = entry.role === "menuitem" || entry.role === "option"
                ? 0
                : entry.tag === "button" || entry.tag === "li"
                    ? 10
                    : entry.role === "button" || entry.tag === "a"
                        ? 20
                        : 30;
            const exactBonus = lower === keyword ? -15 : 0;
            const r = entry.el.getBoundingClientRect();
            // Prefer outer menu row sizing (~256x40) over tiny inner label nodes.
            const rowSizeBonus = r.width >= 150 && r.height >= 28 && r.height <= 64 ? -20 : 0;
            scored.push({
                el: entry.el,
                score: roleBoost + exactBonus + rowSizeBonus + lower.length,
            });
        }
        scored.sort((a, b) => a.score - b.score);
        const chosen = scored[0]?.el || null;
        return chosen ? resolveOuterMenuItem(chosen, keyword) : null;
    }
    function waitForState2(timeoutMs, onTick) {
        return new Promise((resolve) => {
            if (detectPageState() === 2) {
                resolve(true);
                return;
            }
            const start = Date.now();
            let done = false;
            const finish = (ready) => {
                if (done)
                    return;
                done = true;
                observer.disconnect();
                window.clearInterval(interval);
                window.clearTimeout(timer);
                resolve(ready);
            };
            const check = () => {
                if (detectPageState() === 2)
                    finish(true);
            };
            const observer = new MutationObserver(check);
            observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ["class", "style", "hidden", "aria-hidden", "disabled"],
            });
            const interval = window.setInterval(() => {
                check();
                if (!done && onTick)
                    onTick(Math.round((Date.now() - start) / 1000));
            }, 1000);
            const timer = window.setTimeout(() => finish(false), timeoutMs);
        });
    }
    function formatBlockHtml(block, isHeading) {
        if (block.type === "fixed-greeting") {
            const clean = TechwitproExt.stripMarkdownBold(block.heading || "");
            return {
                plainText: clean,
                html: `<h2>${TechwitproExt.escapeHtml(clean)}</h2>`,
                expectHeading: true,
                expectStrong: false,
                expectLink: false,
            };
        }
        if (block.type === "fixed-open-for-projects") {
            const clean = TechwitproExt.stripMarkdownBold(block.heading || "");
            return {
                plainText: clean,
                html: `<h2 style="text-align:center">${TechwitproExt.escapeHtml(clean)}</h2>`,
                expectHeading: true,
                expectStrong: false,
                expectLink: false,
            };
        }
        if (block.type === "fixed-work-inquiries") {
            const h = TechwitproExt.stripMarkdownBold(block.heading || "Work Inquiries ↓");
            const rawBody = block.body || "";
            const bodySegments = rawBody
                .split(/\r?\n[ \t]*-{3,}[ \t]*\r?\n/)
                .map((seg) => seg.trim())
                .filter(Boolean);
            const bodyHtml = bodySegments
                .map((seg) => TechwitproExt.markdownToHtml(seg, false))
                // Dribbble's TipTap editor strips <hr>; underscore rule matches Techwitpro's LittleCare shot.
                .join("<p>_______________________________</p>");
            const bodyPlain = bodySegments
                .map((seg) => TechwitproExt.stripMarkdownBold(seg))
                .join("\n_______________________________\n");
            return {
                plainText: [h, "", bodyPlain].join("\n").trim(),
                html: `<h2>${TechwitproExt.escapeHtml(h)}</h2>${bodyHtml}`,
                expectHeading: true,
                expectStrong: /\*\*[^*]+\*\*/.test(rawBody),
                expectLink: false,
            };
        }
        if (block.type === "fixed-profile-links") {
            const h = TechwitproExt.stripMarkdownBold(block.heading || "Let's Check Our Other Dribbble Profiles");
            const links = Array.isArray(block.links) ? block.links : [];
            const linkLabels = links.map((l) => TechwitproExt.stripMarkdownBold(l.label));
            const plainText = [h, linkLabels.join(" || ")].filter(Boolean).join("\n");
            const linksHtml = links
                .map((l) => `<a href="${TechwitproExt.escapeHtml(l.url)}">${TechwitproExt.escapeHtml(TechwitproExt.stripMarkdownBold(l.label))}</a>`)
                .join(" || ");
            return {
                plainText,
                html: `<h2 style="text-align:center">${TechwitproExt.escapeHtml(h)}</h2><p style="text-align:center">${linksHtml}</p>`,
                expectHeading: true,
                expectStrong: false,
                expectLink: links.length > 0,
            };
        }
        const raw = block.content || "";
        const expectStrong = !isHeading && /\*\*[^*]+\*\*/.test(raw);
        const plain = TechwitproExt.stripMarkdownBold(raw);
        const html = isHeading
            ? `<h2>${TechwitproExt.escapeHtml(plain)}</h2>`
            : TechwitproExt.markdownToHtml(raw, false);
        return {
            plainText: plain,
            html,
            expectHeading: isHeading,
            expectStrong,
            expectLink: false,
        };
    }
    async function pasteHtmlInMainWorld(editorIndex, html, plainText, expectHeading, expectStrong, expectLink, replacePlaceholder = false) {
        try {
            const res = (await chrome.runtime.sendMessage({
                type: "PASTE_HTML_MAIN_WORLD",
                editorIndex,
                html,
                plainText,
                expectHeading,
                expectStrong,
                expectLink,
                replacePlaceholder,
            }));
            return res || { ok: false, error: "No response from PASTE_HTML_MAIN_WORLD." };
        }
        catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    }
    async function attachMediaInMainWorld(mediaUrl, fileName, mimeType, kind, usedInputIndexes, preferredInputIndex, strictPreferredOnly, tryProseMirrorDrop) {
        try {
            const res = (await chrome.runtime.sendMessage({
                type: "ATTACH_MEDIA_MAIN_WORLD",
                mediaUrl,
                fileName,
                mimeType,
                kind,
                usedInputIndexes,
                preferredInputIndex,
                strictPreferredOnly,
                tryProseMirrorDrop,
            }));
            return (res || {
                ok: false,
                fileName,
                error: "No response from ATTACH_MEDIA_MAIN_WORLD.",
            });
        }
        catch (err) {
            return {
                ok: false,
                fileName,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    }
    async function fillTagsSequentially(tagsInput, tags, progress) {
        if (tagsFilled || tagsFillInProgress)
            return;
        tagsFillInProgress = true;
        const limited = tags.slice(0, MAX_TAGS);
        progress.setTagsState("working", `0/${limited.length} added…`);
        let added = 0;
        for (const rawTag of limited) {
            const tag = rawTag.trim().toLowerCase();
            if (!tag)
                continue;
            TechwitproExt.setNativeInputValue(tagsInput, tag);
            await TechwitproExt.sleep(80);
            TechwitproExt.dispatchEnterKey(tagsInput);
            added += 1;
            progress.setTagsState("working", `${added}/${limited.length} added…`);
            await TechwitproExt.sleep(150);
        }
        tagsFilled = added > 0;
        tagsFillInProgress = false;
        progress.setTagsState(added > 0 ? "done" : "failed", added > 0 ? `${added}/${limited.length} added` : "No tags entered");
    }
    function startTagsObserver(tags, progress) {
        if (!tags || tags.length === 0) {
            progress.setTagsState("done", "No tags");
            return;
        }
        const check = () => {
            if (tagsFilled || tagsFillInProgress)
                return;
            const input = findTagsField();
            if (input)
                void fillTagsSequentially(input, tags, progress);
        };
        check();
        if (tagsFilled || tagsFillInProgress)
            return;
        const observer = new MutationObserver(() => {
            if (tagsFilled) {
                observer.disconnect();
                return;
            }
            check();
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["class", "style", "hidden", "aria-hidden"],
        });
        window.setTimeout(() => observer.disconnect(), 15 * 60 * 1000);
    }
    function blockKindOf(type) {
        if (type === "fixed-promo-video" || type === "video")
            return "video";
        if (type === "image")
            return "image";
        if (type === "divider")
            return "divider";
        if (type === "heading" ||
            type === "fixed-greeting" ||
            type === "fixed-open-for-projects") {
            return "heading";
        }
        return "text";
    }
    function buildDiagnosticsSnapshot(reason) {
        return JSON.stringify({
            reason,
            state: detectPageState(),
            url: window.location.href,
            clickables: formatClickableLines(captureAllVisibleClickables()),
        }, null, 2);
    }
    async function armNetworkLogger() {
        try {
            await chrome.runtime.sendMessage({ type: "ARM_NETWORK_LOGGER" });
        }
        catch {
            // ignore
        }
    }
    async function readNetworkLogs() {
        try {
            const res = (await chrome.runtime.sendMessage({
                type: "READ_NETWORK_LOGS",
            }));
            return Array.isArray(res) ? res : [];
        }
        catch {
            return [];
        }
    }
    async function debuggerClickAt(x, y) {
        try {
            const res = (await chrome.runtime.sendMessage({
                type: "DEBUGGER_CLICK_AT",
                clickX: x,
                clickY: y,
            }));
            return res || { ok: false, error: "No response from DEBUGGER_CLICK_AT." };
        }
        catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    }
    function inspectMenuItemState(el) {
        const st = window.getComputedStyle(el);
        const ariaDisabled = el.getAttribute("aria-disabled") || "-";
        const disabled = el.hasAttribute("disabled") ? "true" : "-";
        const cls = typeof el.className === "string" ? el.className.slice(0, 60) : "";
        return `ariaDisabled=${ariaDisabled} disabled=${disabled} opacity=${st.opacity} pe=${st.pointerEvents} cursor=${st.cursor} class="${cls}"`;
    }
    async function debuggerInsertText(plainText, clearBeforeInsert = false, debuggerMode = "insert", editorIndex = -1) {
        try {
            const res = (await chrome.runtime.sendMessage({
                type: "DEBUGGER_INSERT_TEXT",
                plainText,
                clearBeforeInsert,
                debuggerMode,
                editorIndex,
            }));
            return res || { ok: false, error: "No response from DEBUGGER_INSERT_TEXT." };
        }
        catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    }
    /**
     * Groups blocks so each visual section lands in its OWN Dribbble block
     * matching the LittleCare shot structure:
     *  - `fixed-greeting` + immediately following `text` -> ONE block
     *  - `fixed-work-inquiries` -> ALWAYS its OWN separate block
     *  - `fixed-open-for-projects` + immediately following `fixed-profile-links`
     *    -> ONE separate centered closing block
     *  - All media/divider/standalone blocks stay separate.
     */
    function mergeConsecutiveTextBlocks(rawBlocks) {
        const out = [];
        const combineGroup = (group) => {
            if (group.length === 1)
                return group[0];
            const parts = group.map((b) => formatBlockHtml(b, blockKindOf(b.type) === "heading"));
            const labels = group.map((b) => b.label || b.type);
            return {
                id: `merged-${group.map((b) => b.id).join("-")}`,
                type: "merged-text",
                label: labels.join(" + "),
                heading: group[0].heading,
                content: parts.map((p) => p.plainText).join("\n\n"),
                _mergedHtml: parts.map((p) => p.html).join(""),
                _mergedPlain: parts.map((p) => p.plainText).join("\n\n"),
                _expectHeading: parts.some((p) => p.expectHeading),
                _expectStrong: parts.some((p) => p.expectStrong),
                _expectLink: parts.some((p) => p.expectLink),
            };
        };
        for (let i = 0; i < rawBlocks.length; i++) {
            const current = rawBlocks[i];
            // Greeting + immediately following description text block(s) stay together.
            if (current.type === "fixed-greeting") {
                const group = [current];
                while (i + 1 < rawBlocks.length &&
                    rawBlocks[i + 1].type === "text") {
                    i += 1;
                    group.push(rawBlocks[i]);
                }
                out.push(combineGroup(group));
                continue;
            }
            // Open for Projects + immediately following Profile Links share one centered block.
            if (current.type === "fixed-open-for-projects" &&
                i + 1 < rawBlocks.length &&
                rawBlocks[i + 1].type === "fixed-profile-links") {
                out.push(combineGroup([current, rawBlocks[i + 1]]));
                i += 1;
                continue;
            }
            // Work Inquiries and every other block remain strictly separate.
            out.push(current);
        }
        return out;
    }
    async function runStateMachine(draft, blocks) {
        const usedInputIndexes = [];
        let attachedFirstMediaIndex = -1;
        const procLog = [];
        const perBlockOrderLog = [];
        const processedSlots = [];
        const commitWarnings = [];
        const commitMethodLog = [];
        const networkLogLines = [];
        const textMenuDebugLines = [];
        const recordProc = (slotNumber, type, phase, extra = "") => {
            const line = `[PROC] ${phase.padEnd(5)} slot=#${slotNumber} type=${type} at ${formatTs()}${extra ? ` ${extra}` : ""}`;
            procLog.push(line);
            console.log(`[Techwitpro]${line}`);
        };
        const recordBlocksAfter = async (slotNumber, blockType) => {
            const snap = await readContentBlockOrder();
            const summary = formatContentBlockSnapshot(snap);
            const line = `[BLOCKS after #${slotNumber} ${blockType} count=${snap.length}] ${summary}`;
            perBlockOrderLog.push(line);
            console.log(`[Techwitpro]${line}`);
            return snap;
        };
        const progress = TechwitproExt.createProgressDrawer({
            title: TechwitproExt.stripMarkdownBold((draft.title || "").trim()),
            tags: draft.tags || [],
            items: blocks.map((b, i) => ({
                slotNumber: i + 1,
                label: b.label || b.type,
                kind: blockKindOf(b.type),
                state: "pending",
            })),
            getDiagnosticsText: () => buildDiagnosticsSnapshot("progress drawer"),
        });
        startTagsObserver(draft.tags || [], progress);
        await TechwitproExt.sleep(700);
        let currentState = detectPageState();
        // STATE 1: Initial empty upload screen
        if (currentState === 1) {
            progress.setStateLabel("STATE 1 — Initial Media Upload", "state1");
            const firstMediaIndex = blocks.findIndex((b) => {
                const k = blockKindOf(b.type);
                return k === "image" || k === "video";
            });
            if (firstMediaIndex !== -1) {
                const firstBlock = blocks[firstMediaIndex];
                const firstSlot = firstMediaIndex + 1;
                const firstKind = blockKindOf(firstBlock.type);
                const fileName = firstBlock.mediaName ||
                    (firstKind === "video"
                        ? `video-${firstSlot}.mp4`
                        : `image-${firstSlot}.png`);
                progress.updateBlock(firstSlot, {
                    state: "working",
                    detail: `STATE 1: Attaching ${fileName}…`,
                });
                const t0 = Date.now();
                recordProc(firstSlot, firstBlock.type, "START", `(STATE 1 ${fileName})`);
                const waitStart = Date.now();
                while (getFileInputs().length === 0 && Date.now() - waitStart < 5000) {
                    await TechwitproExt.sleep(250);
                }
                const attachRes = await attachMediaInMainWorld(firstBlock.mediaUrl || "", fileName, firstBlock.mimeType ||
                    (firstKind === "video" ? "video/mp4" : "image/png"), firstKind, usedInputIndexes, -1, false, true);
                if (attachRes.ok) {
                    attachedFirstMediaIndex = firstMediaIndex;
                    processedSlots.push(firstSlot);
                    if (typeof attachRes.inputIndex === "number") {
                        usedInputIndexes.push(attachRes.inputIndex);
                    }
                    recordProc(firstSlot, firstBlock.type, "END", `status=done (+${Date.now() - t0}ms method=${attachRes.method})`);
                    const sizeLabel = typeof attachRes.sizeBytes === "number"
                        ? ` · ${(attachRes.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
                        : "";
                    progress.updateBlock(firstSlot, {
                        state: "done",
                        detail: `STATE 1 ${attachRes.method} · ${attachRes.fileName}${sizeLabel}${attachRes.mediaNodeInEditor ? " (node in editor)" : ""}`,
                    });
                }
                else {
                    recordProc(firstSlot, firstBlock.type, "END", `status=failed (+${Date.now() - t0}ms err=${attachRes.error || "unknown"})`);
                    progress.updateBlock(firstSlot, {
                        state: "failed",
                        detail: "STATE 1: Drag manually to enter STATE 2",
                        error: attachRes.error || `Failed to attach ${fileName}`,
                        mediaUrl: firstBlock.mediaUrl || undefined,
                        fileName: attachRes.fileName || fileName,
                    });
                }
            }
            progress.setStateLabel("STATE 1 → 2 — Waiting for editor…", "waiting");
            const enteredState2 = await waitForState2(STATE2_TIMEOUT_MS, (sec) => {
                progress.setStateLabel(`STATE 1 → 2 — Waiting (${sec}s/${STATE2_TIMEOUT_MS / 1000}s)`, "waiting");
            });
            if (!enteredState2) {
                progress.setStateLabel("STATE 1 — Timed out waiting for STATE 2", "error");
                return;
            }
            currentState = 2;
        }
        // STATE 2: Block editor ready
        progress.setStateLabel("STATE 2 — Block Editor Ready", "state2");
        if (attachedFirstMediaIndex !== -1) {
            await recordBlocksAfter(attachedFirstMediaIndex + 1, `${blocks[attachedFirstMediaIndex].type}(STATE1)`);
        }
        const titleEl = findTitleField();
        const cleanTitle = TechwitproExt.stripMarkdownBold((draft.title || "").trim());
        if (!titleEl) {
            progress.setTitleState("failed", "textarea#title not found");
        }
        else if (cleanTitle.length > MAX_TITLE_CHARS) {
            progress.setTitleState("failed", `Blocked: ${cleanTitle.length} > ${MAX_TITLE_CHARS}`);
        }
        else {
            TechwitproExt.setNativeInputValue(titleEl, cleanTitle);
            progress.setTitleState("done", `"${cleanTitle}"`);
        }
        for (let i = 0; i < blocks.length; i++) {
            if (i === attachedFirstMediaIndex)
                continue;
            const block = blocks[i];
            const slotNumber = i + 1;
            const kind = blockKindOf(block.type);
            const slotStartMs = Date.now();
            recordProc(slotNumber, block.type, "START", `label="${block.label || kind}"`);
            progress.updateBlock(slotNumber, {
                state: "working",
                detail: 'STATE 2: Clicking "Insert Block"…',
            });
            if (kind === "divider") {
                recordProc(slotNumber, block.type, "END", `status=skipped (+${Date.now() - slotStartMs}ms)`);
                await recordBlocksAfter(slotNumber, `${block.type}(skipped)`);
                progress.updateBlock(slotNumber, {
                    state: "failed",
                    detail: "Divider manual",
                    error: "Divider is optional — add manually if needed.",
                });
                continue;
            }
            let insertBtn = findInsertBlockButton();
            if (!insertBtn) {
                await waitForState2(5000);
                insertBtn = findInsertBlockButton();
            }
            if (!insertBtn) {
                recordProc(slotNumber, block.type, "END", `status=failed (+${Date.now() - slotStartMs}ms no-insert-btn)`);
                await recordBlocksAfter(slotNumber, `${block.type}(failed)`);
                progress.updateBlock(slotNumber, {
                    state: "failed",
                    detail: '"Insert Block" missing',
                    error: 'Could not find button matching normalized "insert block".',
                    mediaUrl: kind === "image" || kind === "video" ? block.mediaUrl : undefined,
                    fileName: block.mediaName,
                });
                continue;
            }
            // Snapshot top-level block count by y-position BEFORE clicking Insert Block.
            const beforeBlocks = await readContentBlockOrder();
            const beforeBlockCount = beforeBlocks.length;
            // Blur any active ProseMirror editor so Insert Block creates a separate block
            // instead of appending inside the previous text block.
            blurActiveProseMirrorEditor();
            const allInsertBtns = findInsertBlockButtons();
            if (allInsertBtns.length > 1) {
                console.log(`[Techwitpro] Slot #${slotNumber}: Found ${allInsertBtns.length} "Insert Block" buttons at y=[${allInsertBtns.map((b) => Math.round(b.getBoundingClientRect().top)).join(", ")}] — clicking bottom-most.`);
            }
            simulateUserClick(insertBtn);
            await TechwitproExt.sleep(350);
            // Capture ALL visible clickable elements across the entire page (no diffing).
            const allClickables = captureAllVisibleClickables();
            const clickableLines = formatClickableLines(allClickables);
            if (!menuCapturedOnce) {
                menuCapturedOnce = true;
                console.log("[Techwitpro] ALL visible clickables after Insert Block:", clickableLines);
                progress.showMenuDiagnostics(`All Visible Clickables After Insert Block (${clickableLines.length})`, clickableLines);
            }
            // MEDIA BLOCKS: click OUTER menu row (~256x40) with real coords, snapshot ALL inputs
            // before/after (including hidden), intercept native file chooser, reuse matching input!
            if (kind === "image" || kind === "video") {
                const fileName = block.mediaName ||
                    (kind === "video"
                        ? `video-${slotNumber}.mp4`
                        : `image-${slotNumber}.png`);
                const inputsBefore = snapshotAllFileInputs();
                console.log(`[Techwitpro] Slot #${slotNumber} (${kind}) file inputs BEFORE menu click:`, JSON.stringify(inputsBefore));
                const mediaItem = pickMenuItemFromClickables(allClickables, kind, insertBtn);
                let preferredIdx = -1;
                let chooserInfo = { triggered: false, inputIndex: -1, accept: "" };
                if (mediaItem) {
                    await armChooserInterceptor();
                    const clickMeta = simulateUserClick(mediaItem);
                    await TechwitproExt.sleep(450);
                    chooserInfo = await readChooserInterceptor();
                    const inputsAfter = snapshotAllFileInputs();
                    console.log(`[Techwitpro] Slot #${slotNumber} (${kind}) clicked OUTER menu item: <${clickMeta.tag}> "${clickMeta.text}" rect=${clickMeta.rect} at (${clickMeta.x},${clickMeta.y})`);
                    console.log(`[Techwitpro] Slot #${slotNumber} (${kind}) chooserIntercepted=${chooserInfo.triggered} (index=${chooserInfo.inputIndex}, accept="${chooserInfo.accept}")`);
                    console.log(`[Techwitpro] Slot #${slotNumber} (${kind}) file inputs AFTER menu click:`, JSON.stringify(inputsAfter));
                    if (chooserInfo.triggered && chooserInfo.inputIndex >= 0) {
                        preferredIdx = chooserInfo.inputIndex;
                    }
                    else {
                        // Do NOT require a NEW input — check newly added, accept-mutated, or any unused matching input!
                        const newIdx = inputsAfter.findIndex((after) => after.index >= inputsBefore.length &&
                            (after.accept.toLowerCase().includes(kind) ||
                                after.accept === "(any)"));
                        const changedIdx = inputsAfter.findIndex((after) => {
                            const before = inputsBefore[after.index];
                            return (before &&
                                before.accept !== after.accept &&
                                (after.accept.toLowerCase().includes(kind) ||
                                    after.accept === "(any)"));
                        });
                        const anyMatchIdx = inputsAfter.findIndex((after) => !usedInputIndexes.includes(after.index) &&
                            (after.accept.toLowerCase().includes(kind) ||
                                after.accept === "(any)"));
                        preferredIdx =
                            newIdx !== -1
                                ? newIdx
                                : changedIdx !== -1
                                    ? changedIdx
                                    : anyMatchIdx;
                    }
                    progress.showMenuDiagnostics(`Slot #${slotNumber} ${kind}: clicked <${clickMeta.tag}> ${clickMeta.rect}`, [
                        `Target: <${clickMeta.tag}> "${clickMeta.text}" @ (${clickMeta.x},${clickMeta.y})`,
                        `Chooser intercepted: ${chooserInfo.triggered} (idx=${chooserInfo.inputIndex}, accept=${chooserInfo.accept || "-"})`,
                        `Inputs BEFORE: ${JSON.stringify(inputsBefore)}`,
                        `Inputs AFTER:  ${JSON.stringify(inputsAfter)}`,
                        `Chosen input index: ${preferredIdx}`,
                    ]);
                }
                else {
                    progress.showMenuDiagnostics(`No "${kind}" menu item — all visible clickables (${clickableLines.length})`, clickableLines);
                }
                progress.updateBlock(slotNumber, {
                    detail: `STATE 2: Attaching ${fileName} (input #${preferredIdx}, chooser=${chooserInfo.triggered})…`,
                });
                let attachRes = await attachMediaInMainWorld(block.mediaUrl || "", fileName, block.mimeType || (kind === "video" ? "video/mp4" : "image/png"), kind, usedInputIndexes, preferredIdx, false, true);
                // Retry ONCE IN PLACE (never defer failed media to the end of the post!).
                if (!attachRes.ok) {
                    console.warn(`[Techwitpro] Slot #${slotNumber} (${kind}) first attempt failed (${attachRes.error}). Retrying ONCE in place to preserve block order…`);
                    progress.updateBlock(slotNumber, {
                        detail: `STATE 2: Retrying ${fileName} in place…`,
                    });
                    await TechwitproExt.sleep(600);
                    attachRes = await attachMediaInMainWorld(block.mediaUrl || "", fileName, block.mimeType || (kind === "video" ? "video/mp4" : "image/png"), kind, usedInputIndexes, preferredIdx, false, true);
                }
                if (attachRes.ok) {
                    await TechwitproExt.sleep(250);
                    const afterBlocks = await readContentBlockOrder();
                    const countNote = `blocks ${beforeBlockCount}→${afterBlocks.length}`;
                    processedSlots.push(slotNumber);
                    if (typeof attachRes.inputIndex === "number") {
                        usedInputIndexes.push(attachRes.inputIndex);
                    }
                    const sizeLabel = typeof attachRes.sizeBytes === "number"
                        ? ` · ${(attachRes.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
                        : "";
                    recordProc(slotNumber, block.type, "END", `status=done (+${Date.now() - slotStartMs}ms method=${attachRes.method} ${countNote})`);
                    console.log(`[Techwitpro] Slot #${slotNumber} (${kind}) DONE via ${attachRes.method} | ${countNote} | chooserIntercepted=${chooserInfo.triggered}`);
                    progress.updateBlock(slotNumber, {
                        state: "done",
                        detail: `STATE 2 ${attachRes.method} · ${countNote} · ${attachRes.fileName}${sizeLabel}`,
                    });
                    await recordBlocksAfter(slotNumber, block.type);
                }
                else {
                    recordProc(slotNumber, block.type, "END", `status=failed (+${Date.now() - slotStartMs}ms err=${attachRes.error || "unknown"})`);
                    await recordBlocksAfter(slotNumber, `${block.type}(failed)`);
                    // Stop cleanly instead of continuing out of order!
                    progress.updateBlock(slotNumber, {
                        state: "failed",
                        detail: "Stopped to preserve order",
                        error: `${attachRes.error || `Failed to attach ${fileName}`} — stopped here so later blocks don't land out of order.`,
                        mediaUrl: block.mediaUrl || undefined,
                        fileName: attachRes.fileName || fileName,
                    });
                    progress.setStateLabel(`STOPPED at slot #${slotNumber} (order preserved)`, "error");
                    console.error(`[Techwitpro] Stopping at slot #${slotNumber} (${kind}) to prevent out-of-order insertion.`);
                    break;
                }
                continue;
            }
            // COMBINED TEXT / HEADING SLOT: Greeting + Description (+ following text blocks) merged into ONE insertion!
            const merged = block;
            const isHeading = kind === "heading";
            const formatted = merged._mergedHtml
                ? {
                    plainText: merged._mergedPlain || merged.content || "",
                    html: merged._mergedHtml,
                    expectHeading: Boolean(merged._expectHeading),
                    expectStrong: Boolean(merged._expectStrong),
                    expectLink: Boolean(merged._expectLink),
                }
                : formatBlockHtml(block, isHeading);
            const { plainText, html, expectHeading, expectStrong, expectLink } = formatted;
            // Arm MAIN-world fetch/XHR network logger BEFORE text insertion.
            await armNetworkLogger();
            const getContentBlockElements = () => Array.from(document.querySelectorAll(".content-block-element, .editable-shot-content-block, .editable-content-block")).filter((el) => !isInsideExtensionOverlay(el));
            const editorsBefore = getAllProseMirrorEditors();
            const editableBefore = getAllEditableCount();
            const cbeBeforeList = getContentBlockElements();
            const cbeBeforeSet = new Set(cbeBeforeList);
            const cbeBefore = cbeBeforeList.length;
            const seenEditors = new Set(editorsBefore);
            let targetEditorIndex = -1;
            let createdSeparateEditor = false;
            let shouldSkipSilentMerge = false;
            let textClickMeta = "(not clicked)";
            const clickAttempts = [];
            const existingEmptyIdx = editorsBefore.findIndex((ed) => (ed.innerText || ed.textContent || "").trim().length === 0);
            // Helper to climb from inner label to outer Text Style card/row in the second drawer.
            const resolveOuterStyleOption = (el) => {
                let best = el;
                let cur = el;
                for (let d = 0; d < 5 && cur && cur !== document.body; d++) {
                    const r = cur.getBoundingClientRect();
                    if (r.height > 180 || r.width > 420)
                        break;
                    const t = normalizeText(cur.textContent);
                    if (t.length > 90)
                        break;
                    const role = cur.getAttribute("role") || "";
                    const cursor = window.getComputedStyle(cur).cursor;
                    if (cur.tagName === "BUTTON" ||
                        cur.tagName === "LI" ||
                        role === "button" ||
                        role === "menuitem" ||
                        role === "option" ||
                        (typeof cur.className === "string" && /sidebar-list-item|style|card|option/i.test(cur.className)) ||
                        (cursor === "pointer" && r.width >= 100 && r.height >= 28 && r.height <= 160)) {
                        best = cur;
                    }
                    cur = cur.parentElement;
                }
                return best;
            };
            const checkNewOrLazyEditor = async (waitMs) => {
                let res = await waitForNewProseMirrorEditor(seenEditors, waitMs);
                if (!res.editor) {
                    const cbeNew = getContentBlockElements().filter((el) => !cbeBeforeSet.has(el));
                    if (cbeNew.length > 0) {
                        const targetBlock = cbeNew[cbeNew.length - 1];
                        clickAttempts.push(`lazy-cbe-click(${cbeNew.length})`);
                        simulateUserClick(targetBlock);
                        res = await waitForNewProseMirrorEditor(seenEditors, 1200);
                    }
                }
                return res;
            };
            const wantHeadingAndBody = expectHeading &&
                (block.type === "merged-text" ||
                    block.type === "fixed-work-inquiries" ||
                    block.type === "fixed-profile-links");
            const wantHeadingOnly = expectHeading && !wantHeadingAndBody;
            const pickStyleOption = (candidates) => {
                const filtered = candidates.filter((entry) => {
                    if (entry.el.closest(TIPTAP_SELECTOR))
                        return false;
                    const lower = normalizeText(entry.text);
                    if (!lower || lower.length > 80)
                        return false;
                    if (lower === "text" ||
                        lower === "image" ||
                        lower === "video" ||
                        lower === "gallery" ||
                        lower === "insert block" ||
                        /\bpublish\b|\bsubmit\b|save as draft|save draft|\bcontinue\b|\bcancel\b/i.test(lower)) {
                        return false;
                    }
                    return true;
                });
                const scored = [];
                for (const entry of filtered) {
                    const lower = normalizeText(entry.text);
                    const hasHeading = /\bheading\b|\btitle\b|\bheader\b/i.test(lower);
                    const hasBody = /\bbody\b|\bparagraph\b|\bcopy\b|\bdescription\b|\btext\b/i.test(lower);
                    const hasBoth = (hasHeading && hasBody) ||
                        /heading\s*(with|&|\+|and)\s*(body|text|paragraph)|title\s*(with|&|\+|and)\s*(body|text|paragraph)/i.test(lower);
                    const isOnlyBody = /\bonly\s*body\b|\bbody\s*only\b/i.test(lower) || (hasBody && !hasHeading);
                    const isOnlyHeading = /\bonly\s*heading\b|\bheading\s*only\b/i.test(lower) || (hasHeading && !hasBody);
                    let score = 999;
                    if (wantHeadingAndBody) {
                        if (hasBoth)
                            score = 0;
                        else if (isOnlyBody)
                            score = 20;
                        else if (isOnlyHeading)
                            score = 30;
                    }
                    else if (wantHeadingOnly) {
                        if (isOnlyHeading)
                            score = 0;
                        else if (hasBoth)
                            score = 20;
                        else if (isOnlyBody)
                            score = 30;
                    }
                    else {
                        if (isOnlyBody)
                            score = 0;
                        else if (hasBoth)
                            score = 20;
                        else if (isOnlyHeading)
                            score = 30;
                    }
                    if (score < 999) {
                        const r = entry.el.getBoundingClientRect();
                        const isRightSide = r.left >= window.innerWidth * 0.5 ? -5 : 0;
                        const roleBonus = entry.role === "menuitem" || entry.role === "option" || entry.tag === "button" ? -3 : 0;
                        scored.push({
                            el: resolveOuterStyleOption(entry.el),
                            score: score + isRightSide + roleBonus + lower.length * 0.05,
                            label: entry.text,
                        });
                    }
                }
                scored.sort((a, b) => a.score - b.score);
                return scored[0]
                    ? { el: scored[0].el, matchedLabel: scored[0].label }
                    : { el: null, matchedLabel: "" };
            };
            // If Dribbble already has an empty built-in ProseMirror editor (e.g. slot #3), use it directly
            // so we don't leave a blank empty text block behind!
            if (existingEmptyIdx !== -1) {
                targetEditorIndex = existingEmptyIdx;
                clickAttempts.push(`reuse-empty-editor#${existingEmptyIdx}`);
                textMenuDebugLines.push(`slot=#${slotNumber} (${block.type}): reused built-in EMPTY editor #${existingEmptyIdx} (no extra drawer needed)`);
                console.log(`[Techwitpro] Slot #${slotNumber} (${block.type}): Reusing built-in EMPTY editor #${existingEmptyIdx}`);
            }
            else {
                const textItem = pickMenuItemFromClickables(allClickables, "text", insertBtn);
                if (textItem) {
                    const itemState = inspectMenuItemState(textItem);
                    const beforeElSet = new Set(allClickables.map((e) => e.el));
                    // Click "Text" to open the second Text Style drawer (Heading / Heading with body / Only body).
                    const cmText = simulateUserClick(textItem);
                    textClickMeta = `<${cmText.tag}> "${cmText.text}" rect=${cmText.rect}`;
                    clickAttempts.push(`1:open-text-style-drawer ${cmText.rect}`);
                    console.log(`[Techwitpro] Slot #${slotNumber} (${block.type}): Opening Text Style drawer via ${textClickMeta} | ${itemState}`);
                    await TechwitproExt.sleep(450);
                    // Wait briefly in case the style drawer animates in.
                    let styleClickables = captureAllVisibleClickables();
                    let newlyVisible = styleClickables.filter((e) => !beforeElSet.has(e.el));
                    if (newlyVisible.length === 0) {
                        await TechwitproExt.sleep(400);
                        styleClickables = captureAllVisibleClickables();
                        newlyVisible = styleClickables.filter((e) => !beforeElSet.has(e.el));
                    }
                    let stylePick = pickStyleOption(newlyVisible);
                    if (!stylePick.el) {
                        // Secondary pool: right-half elements in case Dribbble reused DOM nodes.
                        const rightSidePool = styleClickables.filter((e) => e.el.getBoundingClientRect().left >= window.innerWidth * 0.5);
                        stylePick = pickStyleOption(rightSidePool);
                    }
                    const styleCandidatesSummary = (newlyVisible.length > 0 ? newlyVisible : styleClickables)
                        .filter((e) => {
                        const t = normalizeText(e.text);
                        return (t.length > 0 &&
                            t.length <= 60 &&
                            /heading|title|body|paragraph|copy|subhead|text/i.test(t));
                    })
                        .slice(0, 14)
                        .map((e) => `<${e.tag}${e.role ? ` role="${e.role}"` : ""}> ${e.rect} "${e.text}"`);
                    let waitEd = {
                        editor: null,
                        index: -1,
                        total: editorsBefore.length,
                    };
                    if (stylePick.el) {
                        const cmStyle = simulateUserClick(stylePick.el);
                        clickAttempts.push(`2:style-click "${stylePick.matchedLabel.slice(0, 32)}" ${cmStyle.rect}`);
                        console.log(`[Techwitpro] Slot #${slotNumber} (${block.type}): Clicked Text Style option <${cmStyle.tag}> "${cmStyle.text}" ${cmStyle.rect}`);
                        waitEd = await checkNewOrLazyEditor(1200);
                        // If synthetic click didn't mount a new editor, try ONE trusted chrome.debugger click on the style option.
                        if (!waitEd.editor && stylePick.el.isConnected && TechwitproExt.isVisible(stylePick.el)) {
                            const sr = stylePick.el.getBoundingClientRect();
                            const sx = Math.round(sr.left + sr.width / 2);
                            const sy = Math.round(sr.top + sr.height / 2);
                            const dbgStyle = await debuggerClickAt(sx, sy);
                            clickAttempts.push(`3:style-dbg-click(${sx},${sy}) ok=${dbgStyle.ok}`);
                            console.log(`[Techwitpro] Slot #${slotNumber} (${block.type}): Trusted click on Text Style (${sx},${sy}) ok=${dbgStyle.ok}`);
                            if (dbgStyle.ok) {
                                waitEd = await checkNewOrLazyEditor(1800);
                            }
                        }
                    }
                    else {
                        clickAttempts.push(`2:no-style-option-matched (new=${newlyVisible.length})`);
                        console.warn(`[Techwitpro] Slot #${slotNumber} (${block.type}): Text Style drawer opened but no style option matched! new=${newlyVisible.length}`);
                    }
                    if (waitEd.editor) {
                        targetEditorIndex = waitEd.index;
                        createdSeparateEditor = true;
                        textMenuDebugLines.push(`slot=#${slotNumber} (${block.type}): NEW editor (${editorsBefore.length}→${waitEd.total}, targetIdx=${targetEditorIndex}) attempts=[${clickAttempts.join(" | ")}]`);
                        console.log(`[Techwitpro] Slot #${slotNumber} (${block.type}): NEW ProseMirror editor created (${editorsBefore.length}→${waitEd.total}, targetIndex=${targetEditorIndex})`);
                    }
                    else {
                        const editorsNow = getAllProseMirrorEditors();
                        const editableAfter = getAllEditableCount();
                        const cbeAfterList = getContentBlockElements();
                        const cbeAfter = cbeAfterList.length;
                        const emptyIdxNow = editorsNow.findIndex((ed) => (ed.innerText || ed.textContent || "").trim().length === 0);
                        if (emptyIdxNow !== -1) {
                            targetEditorIndex = emptyIdxNow;
                            textMenuDebugLines.push(`slot=#${slotNumber} (${block.type}): used EMPTY editor #${emptyIdxNow} after style drawer (editors ${editorsBefore.length}→${editorsNow.length}, cbe ${cbeBefore}→${cbeAfter}) attempts=[${clickAttempts.join(" | ")}]`);
                        }
                        else {
                            shouldSkipSilentMerge = true;
                            textMenuDebugLines.push(`slot=#${slotNumber} (${block.type}): NO NEW EDITOR after Text Style drawer!`, `  wantMode: ${wantHeadingAndBody ? "heading+body" : wantHeadingOnly ? "heading-only" : "body-only"}`, `  textBtnState: ${itemState}`, `  attempts: ${clickAttempts.join(" | ")}`, `  editors: ${editorsBefore.length}→${editorsNow.length} | contentBlocks: ${cbeBefore}→${cbeAfter} | editables: ${editableBefore}→${editableAfter}`, `  styleCandidates(${newlyVisible.length} new): ${styleCandidatesSummary.join(" | ") || "(none)"}`);
                        }
                    }
                }
                else {
                    shouldSkipSilentMerge = editorsBefore.length > 0;
                    textMenuDebugLines.push(`slot=#${slotNumber} (${block.type}): NO "text" menu item found!`);
                }
            }
            if (shouldSkipSilentMerge) {
                recordProc(slotNumber, block.type, "END", `status=failed (+${Date.now() - slotStartMs}ms reason=no-new-editor)`);
                await recordBlocksAfter(slotNumber, `${block.type}(no-new-editor)`);
                progress.updateBlock(slotNumber, {
                    state: "failed",
                    detail: "No new Text block created",
                    error: "Dribbble did not mount a separate Text editor (editors count stayed the same). Prevented merging into the previous block — use Copy Bold below or add a new block manually.",
                    plainText,
                    htmlContent: html,
                });
                continue;
            }
            const pasteRes = await pasteHtmlInMainWorld(targetEditorIndex, html, plainText, expectHeading, expectStrong, expectLink, createdSeparateEditor);
            if (pasteRes.attemptLog && pasteRes.attemptLog.length > 0) {
                pasteRes.attemptLog.forEach((a) => commitMethodLog.push(`slot=#${slotNumber} (${block.type}): ${a}`));
            }
            // Check dribbble.com fetch/XHR requests briefly (Dribbble saves on Continue/Save draft,
            // not per keystroke, so avoid wasting 4s + debugger nudge when paste already committed!).
            await TechwitproExt.sleep(250);
            let netLogs = await readNetworkLogs();
            let saveReqs = netLogs.filter((r) => /^(POST|PUT|PATCH)$/i.test(r.method));
            if (netLogs.length === 0) {
                networkLogLines.push(`slot=#${slotNumber}: NO dribbble.com fetch/XHR requests fired (normal — Dribbble saves on Continue/Save as draft).`);
            }
            else {
                netLogs.forEach((r) => networkLogLines.push(`slot=#${slotNumber}: ${r.method} ${r.path} (status=${r.status})`));
            }
            let finalOk = pasteRes.ok;
            let finalMethod = pasteRes.method || "execCommand-insertHTML";
            let htmlLenNote = `htmlLen ${pasteRes.beforeHtmlLen ?? 0}→${pasteRes.afterHtmlLen ?? 0}→${pasteRes.afterBlurHtmlLen ?? 0}`;
            // Only invoke chrome.debugger Input.insertText when execCommand/beforeinput actually FAILED to commit.
            if (!pasteRes.ok) {
                const reason = "commit failed/dropped";
                console.warn(`[Techwitpro][DEBUGGER] slot=#${slotNumber}: ${reason} — running trusted chrome.debugger Input.insertText…`);
                progress.updateBlock(slotNumber, {
                    state: "working",
                    detail: `Trusted Input.insertText (${reason})…`,
                });
                await armNetworkLogger();
                const dbgRes = await debuggerInsertText(plainText, false, "insert", targetEditorIndex);
                await TechwitproExt.sleep(800);
                netLogs = await readNetworkLogs();
                saveReqs = netLogs.filter((r) => /^(POST|PUT|PATCH)$/i.test(r.method));
                if (dbgRes.ok) {
                    finalOk = true;
                    finalMethod = "chrome.debugger-Input.insertText";
                    htmlLenNote = `htmlLen ${dbgRes.beforeHtmlLen ?? 0}→${dbgRes.afterHtmlLen ?? 0}→${dbgRes.afterBlurHtmlLen ?? 0}`;
                    commitMethodLog.push(`slot=#${slotNumber} (${block.type}): ${finalMethod}: COMMITTED (${htmlLenNote}, paragraphs=${dbgRes.paragraphsSent ?? 0})`);
                }
                else {
                    commitMethodLog.push(`slot=#${slotNumber} (${block.type}): chrome.debugger-Input.insertText FAILED: ${dbgRes.error || "unknown"}`);
                }
            }
            if (finalOk) {
                processedSlots.push(slotNumber);
                recordProc(slotNumber, block.type, "END", `status=done (+${Date.now() - slotStartMs}ms method=${finalMethod} ${htmlLenNote} saves=${saveReqs.length})`);
                console.log(`[Techwitpro] Slot #${slotNumber} (${block.type}) COMMITTED | method=${finalMethod} | ${htmlLenNote} | saveReqs=${saveReqs.length}`);
                const blockBadge = createdSeparateEditor
                    ? "new block"
                    : editorsBefore.length > 0
                        ? "shared editor"
                        : "editor";
                progress.updateBlock(slotNumber, {
                    state: "done",
                    detail: `STATE 2 ${finalMethod} · ${blockBadge} (${htmlLenNote}, saves=${saveReqs.length})`,
                });
                await recordBlocksAfter(slotNumber, block.type);
            }
            else {
                if (pasteRes.droppedAfterBlur) {
                    commitWarnings.push(`WARNING: Slot #${slotNumber} (${block.label || block.type}) text DROPPED after blur (${htmlLenNote}).`);
                }
                recordProc(slotNumber, block.type, "END", `status=failed (+${Date.now() - slotStartMs}ms ${htmlLenNote} saves=${saveReqs.length})`);
                await recordBlocksAfter(slotNumber, `${block.type}(failed)`);
                console.error(`[Techwitpro] Slot #${slotNumber} (${block.type}) FAILED: ${pasteRes.error} | ${htmlLenNote}`);
                progress.updateBlock(slotNumber, {
                    state: "failed",
                    detail: `Text commit failed (${htmlLenNote})`,
                    error: pasteRes.error || "Text did not commit after debugger fallback.",
                    plainText,
                    htmlContent: html,
                });
            }
            await TechwitproExt.sleep(150);
        }
        // Read top-level block order by y-position (ignoring sidebar previews).
        const expectedSpecs = buildExpectedBlockSpecs(blocks);
        let finalBlocks = await readContentBlockOrder();
        let orderCheck = compareContentBlocksWithDraft(expectedSpecs, finalBlocks);
        let reorderReportLines = [];
        const blockClassHints = Array.from(new Set(finalBlocks.flatMap((b) => b.blockClasses || [])));
        // Reorder top-level blocks using Move up / Move down controls (max 10 moves) if mismatched.
        if (!orderCheck.ok && finalBlocks.length > 1) {
            progress.setStateLabel("STATE 2 — Reordering with Move controls…", "waiting");
            console.warn(`[Techwitpro] Order mismatch (${orderCheck.mismatches.length}). Running Move up / Move down reorder (max 10 moves)…`);
            const reorderRes = await reorderContentBlocksWithControls(expectedSpecs);
            reorderReportLines = [
                "",
                `REORDER CONTROLS: ok=${reorderRes.ok} moved=${reorderRes.movedCount}${reorderRes.reason ? ` reason=${reorderRes.reason}` : ""}`,
                ...reorderRes.steps.map((s) => `  - ${s}`),
            ];
            finalBlocks = await readContentBlockOrder();
            orderCheck = compareContentBlocksWithDraft(expectedSpecs, finalBlocks);
        }
        const ascendingOk = processedSlots.every((slot, idx) => idx === 0 || slot > processedSlots[idx - 1]);
        const reportLines = [
            `Order Match: ${orderCheck.ok ? "EXACT MATCH" : `MISMATCH (${orderCheck.mismatches.length})`}`,
            `Processing Sequence: [${processedSlots.map((s) => `#${s}`).join(" -> ")}] (${ascendingOk ? "ASCENDING" : "OUT-OF-ORDER"})`,
            `BLOCK CLASS HINTS (ancestors containing "block"): ${blockClassHints.length > 0 ? blockClassHints.join(", ") : "(none found)"}`,
            ...(textMenuDebugLines.length > 0
                ? ["", "TEXT BLOCK CREATION DIAGNOSTICS:", ...textMenuDebugLines]
                : []),
            ...(commitWarnings.length > 0
                ? ["", "COMMIT WARNINGS (DO NOT AUTO-SAVE):", ...commitWarnings]
                : []),
            ...(commitMethodLog.length > 0
                ? ["", "TEXT COMMIT VERIFICATION (htmlLen before→after→afterBlur):", ...commitMethodLog]
                : []),
            ...(networkLogLines.length > 0
                ? ["", "NETWORK LOG (dribbble.com fetch/XHR):", ...networkLogLines]
                : []),
            "",
            "TIMESTAMPED PROCESSING LOG:",
            ...procLog,
            "",
            "PER-BLOCK ORDER LOG (by y-position):",
            ...perBlockOrderLog,
            ...reorderReportLines,
            "",
            "TARGET TOP-LEVEL ORDER:",
            ...orderCheck.draftSummary,
            "",
            "FINAL TOP-LEVEL ORDER (sidebar previews ignored):",
            ...(orderCheck.domSummary.length > 0
                ? orderCheck.domSummary
                : ["(No visible blocks found)"]),
            ...(orderCheck.mismatches.length > 0
                ? ["", "MISMATCHES:", ...orderCheck.mismatches]
                : []),
        ];
        if (attachedFirstMediaIndex > 0) {
            reportLines.push("", `NOTE: Slot #${attachedFirstMediaIndex + 1} was uploaded first because Dribbble STATE 1 requires a media file before "Insert Block" appears. Any text/heading blocks listed before it were added in STATE 2.`);
        }
        console.log("[Techwitpro] Order verification:\n" + reportLines.join("\n"));
        progress.showMenuDiagnostics(commitWarnings.length > 0
            ? `WARNING: Text Dropped After Blur (${commitWarnings.length})`
            : orderCheck.ok
                ? "Order Verified: Exact Match"
                : `Order Mismatch (${orderCheck.mismatches.length})`, reportLines);
        progress.setStateLabel(commitWarnings.length > 0
            ? "STATE 2 — WARNING: Text Dropped After Blur"
            : orderCheck.ok
                ? "STATE 2 — Complete (Order Verified)"
                : "STATE 2 — Complete (Check Order)", commitWarnings.length > 0 ? "error" : orderCheck.ok ? "state2" : "waiting");
        await TechwitproExt.clearPendingDraft();
    }
    async function run() {
        const stored = await TechwitproExt.getValidPendingDraft("dribbble");
        if (!stored)
            return;
        const { draft } = stored;
        const rawBlocks = Array.isArray(draft.blocks) && draft.blocks.length > 0
            ? draft.blocks
            : [
                {
                    id: "legacy-img",
                    type: "image",
                    label: "Cover Image",
                    mediaUrl: draft.imageUrl,
                    mediaName: `${draft.title || "cover-image"}.png`,
                    mimeType: "image/png",
                },
                {
                    id: "legacy-desc",
                    type: "text",
                    label: "Project Description",
                    content: draft.description,
                },
            ];
        const mergedBlocks = mergeConsecutiveTextBlocks(rawBlocks);
        console.log(`[Techwitpro] Merged ${rawBlocks.length} draft blocks into ${mergedBlocks.length} execution slots:`, mergedBlocks.map((b, i) => `#${i + 1}:${b.type}("${b.label || b.type}")`).join(" | "));
        await runStateMachine(draft, mergedBlocks);
    }
    void run();
})();
