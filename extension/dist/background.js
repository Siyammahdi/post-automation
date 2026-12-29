"use strict";
importScripts("shared.js");
/**
 * Executed in Dribbble's MAIN world on the single TipTap ProseMirror editor.
 * Append mode — synthetic ClipboardEvent("paste") REMOVED!
 *   1. Focus editor, place cursor at end -> document.execCommand('insertHTML', false, html)
 *      -> dispatch input event -> blur editor -> wait 1s -> re-focus & verify innerHTML length unchanged.
 *   2. If insertHTML fails or drops after blur -> insert via beforeinput events
 *      (inputType: insertText / insertParagraph) paragraph by paragraph, applying bold with execCommand('bold').
 *   3. Never adds/invokes chrome.debugger automatically — reports needsDebuggerFallback=true so user approves banner first.
 * Never clicks "Save as draft" or Continue/Publish.
 */
async function pasteStructuredHtmlInMainWorld(editorIndex, html, plainText, expectHeading, expectStrong, expectLink, replacePlaceholder = false) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
    const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
    const stripMarkers = (s) => s
        .replace(/\*\*/g, "")
        .replace(/__/g, "")
        .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
        .replace(/##/g, "")
        .replace(/`/g, "");
    const cleanPlain = stripMarkers(plainText);
    const cleanHtml = html.replace(/##/g, "").replace(/\*\*/g, "");
    const attemptLog = [];
    const editors = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((el) => !el.closest(EXT_SEL));
    const editor = editorIndex >= 0 && editorIndex < editors.length
        ? editors[editorIndex]
        : editors[editors.length - 1] || editors[0];
    if (!editor) {
        return {
            ok: false,
            error: "No div.tiptap.ProseMirror[contenteditable] editor found on page.",
        };
    }
    const getLen = () => (editor.innerText || editor.textContent || "").trim().length;
    const getHtmlLen = () => (editor.innerHTML || "").length;
    const countHeadings = () => editor.querySelectorAll("h1, h2, h3, h4").length;
    const countStrong = () => editor.querySelectorAll("strong, b").length;
    const countLinks = () => editor.querySelectorAll("a[href]").length;
    const moveCursorToEnd = () => {
        editor.focus();
        const sel = window.getSelection();
        if (!sel)
            return;
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
    };
    const selectAllEditorContents = () => {
        editor.focus();
        const sel = window.getSelection();
        if (!sel)
            return;
        const range = document.createRange();
        range.selectNodeContents(editor);
        sel.removeAllRanges();
        sel.addRange(range);
    };
    const isStarterPlaceholder = (text) => {
        const norm = text.replace(/\s+/g, " ").trim().toLowerCase();
        if (!norm || norm.length > 80)
            return false;
        return /^(heading|title|body|text|paragraph|add your text|add text|write something|lorem ipsum)(\s+(body|text|paragraph|content|goes here|here))?\.?$/.test(norm);
    };
    const shouldReplaceStarter = replacePlaceholder &&
        isStarterPlaceholder(editor.innerText || editor.textContent || "");
    const dispatchInputEvent = (inputType, data) => {
        if (typeof InputEvent === "function") {
            editor.dispatchEvent(new InputEvent("input", {
                bubbles: true,
                cancelable: true,
                inputType,
                ...(typeof data === "string" ? { data } : {}),
            }));
        }
        else {
            editor.dispatchEvent(new Event("input", { bubbles: true }));
        }
    };
    const dispatchBeforeInput = (inputType, data) => {
        if (typeof InputEvent === "function") {
            return editor.dispatchEvent(new InputEvent("beforeinput", {
                bubbles: true,
                cancelable: true,
                inputType,
                ...(typeof data === "string" ? { data } : {}),
            }));
        }
        return true;
    };
    const dispatchEnterKey = () => {
        const keyInit = {
            key: "Enter",
            code: "Enter",
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true,
        };
        editor.dispatchEvent(new KeyboardEvent("keydown", keyInit));
        dispatchBeforeInput("insertParagraph");
        editor.dispatchEvent(new KeyboardEvent("keyup", keyInit));
    };
    const insertParagraphBreakIfNeeded = () => {
        if (getLen() === 0)
            return;
        moveCursorToEnd();
        dispatchEnterKey();
    };
    const commitAndVerifyAfterBlur = async () => {
        // 1. Dispatch input + keyup so TipTap/React flushes editor state.
        dispatchInputEvent("insertText");
        editor.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
        // 2. Blur editor (focus title if present) and wait 1s for autosave.
        const titleEl = document.querySelector("textarea#title");
        try {
            editor.blur?.();
        }
        catch {
            // ignore
        }
        if (titleEl && typeof titleEl.focus === "function") {
            try {
                titleEl.focus();
            }
            catch {
                // ignore
            }
        }
        editor.dispatchEvent(new Event("blur", { bubbles: false }));
        editor.dispatchEvent(new Event("focusout", { bubbles: true }));
        await sleep(1000);
        // 3. Measure post-blur innerHTML / text length WITHOUT leaving editor focused
        //    (leaving focus inside editor[0] makes the next "Insert Block -> Text"
        //    append straight into editor[0] instead of mounting a separate block).
        return { afterBlurLen: getLen(), afterBlurHtmlLen: getHtmlLen() };
    };
    try {
        editor.scrollIntoView({ block: "center" });
    }
    catch {
        // ignore
    }
    const beforeLen = getLen();
    const beforeHtmlLen = getHtmlLen();
    const baselineLen = shouldReplaceStarter ? 0 : beforeLen;
    const baselineHtmlLen = shouldReplaceStarter ? 0 : beforeHtmlLen;
    const beforeHeadings = shouldReplaceStarter ? 0 : countHeadings();
    const beforeStrong = shouldReplaceStarter ? 0 : countStrong();
    const beforeLinks = shouldReplaceStarter ? 0 : countLinks();
    let usedMethod = "execCommand-insertHTML";
    let afterLen = beforeLen;
    let afterHtmlLen = beforeHtmlLen;
    let afterBlurLen = beforeLen;
    let afterBlurHtmlLen = beforeHtmlLen;
    let survivedBlur = false;
    let anyDroppedAfterBlur = false;
    const verifyCommit = async (methodName) => {
        afterLen = getLen();
        afterHtmlLen = getHtmlLen();
        if (afterLen <= baselineLen) {
            attemptLog.push(`${methodName}: no text inserted (htmlLen ${beforeHtmlLen}->${afterHtmlLen})`);
            return false;
        }
        const postBlur = await commitAndVerifyAfterBlur();
        afterBlurLen = postBlur.afterBlurLen;
        afterBlurHtmlLen = postBlur.afterBlurHtmlLen;
        const unchanged = afterBlurLen > baselineLen &&
            afterBlurHtmlLen > baselineHtmlLen &&
            afterBlurHtmlLen >= afterHtmlLen;
        if (!unchanged) {
            anyDroppedAfterBlur = true;
            attemptLog.push(`${methodName}: DROPPED after blur (htmlLen ${beforeHtmlLen}->${afterHtmlLen}->${afterBlurHtmlLen})`);
            return false;
        }
        usedMethod = methodName;
        survivedBlur = true;
        attemptLog.push(`${methodName}: COMMITTED (htmlLen ${beforeHtmlLen}->${afterHtmlLen}->${afterBlurHtmlLen})`);
        return true;
    };
    // Method 1A: toolbar heading button + execCommand('insertHTML') (when heading expected)
    if (expectHeading && typeof document.execCommand === "function") {
        const toolbarBtns = Array.from(document.querySelectorAll('button, [role="button"]')).filter((btn) => {
            if (btn.closest(EXT_SEL))
                return false;
            const rect = btn.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0)
                return false;
            const meta = `${btn.textContent || ""} ${btn.getAttribute("aria-label") || ""} ${btn.getAttribute("title") || ""}`
                .replace(/\s+/g, " ")
                .trim()
                .toLowerCase();
            return /^(h1|h2|h3|heading)$/.test(meta);
        });
        if (toolbarBtns[0]) {
            try {
                if (shouldReplaceStarter) {
                    selectAllEditorContents();
                }
                else {
                    insertParagraphBreakIfNeeded();
                    moveCursorToEnd();
                }
                toolbarBtns[0].click();
                await sleep(120);
                document.execCommand("insertHTML", false, cleanHtml);
                await sleep(120);
                if (getLen() > baselineLen && countHeadings() > beforeHeadings) {
                    await verifyCommit("toolbar-insertHTML");
                }
            }
            catch {
                // Fall through to execCommand('insertHTML')
            }
        }
    }
    // Method 1B: PRIMARY — focus editor, replace starter placeholder (or place cursor at end),
    // then document.execCommand('insertHTML', false, html)
    if (!survivedBlur && typeof document.execCommand === "function") {
        if (shouldReplaceStarter) {
            selectAllEditorContents();
        }
        else {
            insertParagraphBreakIfNeeded();
            moveCursorToEnd();
        }
        await sleep(60);
        try {
            document.execCommand("insertHTML", false, cleanHtml);
        }
        catch (err) {
            attemptLog.push(`execCommand-insertHTML threw: ${err instanceof Error ? err.message : String(err)}`);
        }
        await sleep(120);
        await verifyCommit("execCommand-insertHTML");
    }
    // Method 2: Fallback — beforeinput events (insertText / insertParagraph) paragraph-by-paragraph,
    // applying bold with execCommand('bold') on <strong>/<b> spans from cleanHtml.
    if (!survivedBlur) {
        if (shouldReplaceStarter) {
            selectAllEditorContents();
        }
        else {
            insertParagraphBreakIfNeeded();
            moveCursorToEnd();
        }
        await sleep(60);
        // Parse cleanHtml into paragraph segments preserving bold runs (without raw ** markers).
        const parseRunsFromParagraph = (pHtml) => {
            const runs = [];
            const regex = /<(strong|b)>([\s\S]*?)<\/\1>/gi;
            let lastIdx = 0;
            let m;
            while ((m = regex.exec(pHtml)) !== null) {
                if (m.index > lastIdx) {
                    const plainSeg = pHtml.slice(lastIdx, m.index).replace(/<[^>]+>/g, "");
                    if (plainSeg)
                        runs.push({ text: plainSeg, bold: false });
                }
                const boldSeg = m[2].replace(/<[^>]+>/g, "");
                if (boldSeg)
                    runs.push({ text: boldSeg, bold: true });
                lastIdx = m.index + m[0].length;
            }
            if (lastIdx < pHtml.length) {
                const tail = pHtml.slice(lastIdx).replace(/<[^>]+>/g, "");
                if (tail)
                    runs.push({ text: tail, bold: false });
            }
            return runs;
        };
        const paraMatches = cleanHtml.match(/<(h[1-6]|p|li)[^>]*>[\s\S]*?<\/\1>/gi);
        const paragraphs = paraMatches && paraMatches.length > 0
            ? paraMatches.map((p) => parseRunsFromParagraph(p)).filter((r) => r.length > 0)
            : cleanPlain
                .split(/\r?\n+/)
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line) => [{ text: line, bold: false }]);
        try {
            for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
                const runs = paragraphs[pIdx];
                for (const run of runs) {
                    const segLenBefore = getLen();
                    if (run.bold && typeof document.execCommand === "function") {
                        document.execCommand("bold", false);
                    }
                    dispatchBeforeInput("insertText", run.text);
                    dispatchInputEvent("insertText", run.text);
                    // If ProseMirror did not intercept synthetic beforeinput, also invoke execCommand('insertText').
                    if (getLen() === segLenBefore && typeof document.execCommand === "function") {
                        document.execCommand("insertText", false, run.text);
                    }
                    if (run.bold && typeof document.execCommand === "function") {
                        document.execCommand("bold", false);
                    }
                }
                if (pIdx < paragraphs.length - 1) {
                    dispatchEnterKey();
                }
            }
        }
        catch (err) {
            attemptLog.push(`beforeinput-insertText threw: ${err instanceof Error ? err.message : String(err)}`);
        }
        await sleep(150);
        await verifyCommit("beforeinput-insertText");
    }
    const fullText = (editor.innerText || editor.textContent || "").trim();
    const innerHtml = editor.innerHTML || "";
    const hasMarkdownMarkers = fullText.includes("##") || fullText.includes("**");
    const hasHeading = countHeadings() > beforeHeadings;
    const hasStrong = countStrong() > beforeStrong;
    const hasLink = countLinks() > beforeLinks;
    if (!survivedBlur) {
        return {
            ok: false,
            method: usedMethod,
            pasteMode: "append",
            beforeLen,
            afterLen,
            afterBlurLen,
            beforeHtmlLen,
            afterHtmlLen,
            afterBlurHtmlLen,
            commitVerified: false,
            droppedAfterBlur: anyDroppedAfterBlur,
            needsDebuggerFallback: true,
            hasHeading,
            hasStrong,
            hasLink,
            hasMarkdownMarkers,
            innerHtmlPreview: innerHtml.slice(-200),
            attemptLog,
            error: anyDroppedAfterBlur
                ? `Methods 1-2 DROPPED after blur (htmlLen ${beforeHtmlLen}→${afterHtmlLen}→${afterBlurHtmlLen}). Last resort: chrome.debugger Input.insertText (requires debugger permission banner — awaiting approval).`
                : `Methods 1-2 did not insert text (htmlLen ${beforeHtmlLen}→${afterHtmlLen}). Last resort: chrome.debugger Input.insertText (requires debugger permission banner — awaiting approval).`,
        };
    }
    if (hasMarkdownMarkers) {
        return {
            ok: false,
            method: usedMethod,
            pasteMode: "append",
            beforeLen,
            afterLen,
            afterBlurLen,
            beforeHtmlLen,
            afterHtmlLen,
            afterBlurHtmlLen,
            commitVerified: true,
            droppedAfterBlur: false,
            hasHeading,
            hasStrong,
            hasLink,
            hasMarkdownMarkers: true,
            innerHtmlPreview: innerHtml.slice(-200),
            attemptLog,
            error: "Markdown markers (## or **) appeared as literal text inside editor!",
        };
    }
    if (usedMethod !== "beforeinput-insertText") {
        const missingTags = [];
        if (expectHeading && !hasHeading) {
            missingTags.push("<h2>/heading tag");
        }
        if (expectStrong && !hasStrong) {
            missingTags.push("<strong> tag");
        }
        if (expectLink && !hasLink) {
            missingTags.push("<a href> tag");
        }
        if (missingTags.length > 0) {
            return {
                ok: false,
                method: usedMethod,
                pasteMode: "append",
                beforeLen,
                afterLen,
                afterBlurLen,
                beforeHtmlLen,
                afterHtmlLen,
                afterBlurHtmlLen,
                commitVerified: true,
                droppedAfterBlur: false,
                hasHeading,
                hasStrong,
                hasLink,
                hasMarkdownMarkers: false,
                innerHtmlPreview: innerHtml.slice(-200),
                attemptLog,
                error: `Editor innerHTML missing expected tag(s): ${missingTags.join(", ")}.`,
            };
        }
    }
    return {
        ok: true,
        method: usedMethod,
        pasteMode: "append",
        beforeLen,
        afterLen,
        afterBlurLen,
        beforeHtmlLen,
        afterHtmlLen,
        afterBlurHtmlLen,
        commitVerified: true,
        droppedAfterBlur: false,
        hasHeading,
        hasStrong,
        hasLink,
        hasMarkdownMarkers: false,
        innerHtmlPreview: innerHtml.slice(-200),
        attemptLog,
    };
}
/**
 * Executed in Dribbble's MAIN world.
 * Order:
 *  A) Set input.files on target input (strictly NEW input in STATE 2!)
 *  B) Simulate dragenter/dragover/drop directly onto div.tiptap.ProseMirror
 *     and report whether a media node appeared inside the editor.
 *  C) Dropzone container fallback (STATE 1 or attached input's parent).
 */
async function injectMediaInMainWorld(mediaUrl, fileName, expectedMime, kind, usedInputIndexes, preferredInputIndex, strictPreferredOnly, tryProseMirrorDrop, base64Override) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
    const countPagePreviews = () => {
        const imgs = document.querySelectorAll('img[src^="blob:"], img[src^="data:"], img[src*="cdn.dribbble.com"]').length;
        const vids = document.querySelectorAll("video").length;
        return imgs + vids;
    };
    const countEditorMediaNodes = (editor) => {
        if (!editor)
            return 0;
        return editor.querySelectorAll('img, video, figure, [data-type*="image" i], [data-type*="video" i]').length;
    };
    const isUploading = () => Boolean(document.querySelector('[aria-busy="true"], [role="progressbar"], .uploading, [data-uploading="true"]'));
    const waitForUploadFinish = async (beforePage, beforeEditorNodes, timeoutMs) => {
        const editors = Array.from(document.querySelectorAll(TIPTAP_SEL));
        const pmEditor = editors[editors.length - 1] || null;
        const start = Date.now();
        let sawPreview = false;
        let sawInEditor = false;
        while (Date.now() - start < timeoutMs) {
            if (pmEditor && countEditorMediaNodes(pmEditor) > beforeEditorNodes) {
                sawInEditor = true;
                sawPreview = true;
            }
            else if (countPagePreviews() > beforePage) {
                sawPreview = true;
            }
            if (sawPreview && !isUploading()) {
                await sleep(350);
                return { previewConfirmed: true, mediaNodeInEditor: sawInEditor };
            }
            await sleep(250);
        }
        return { previewConfirmed: sawPreview, mediaNodeInEditor: sawInEditor };
    };
    const findTargetInput = () => {
        const all = Array.from(document.querySelectorAll('input[type="file"]'));
        if (preferredInputIndex >= 0 && preferredInputIndex < all.length) {
            const candidate = all[preferredInputIndex];
            const accept = (candidate.getAttribute("accept") || "").toLowerCase().trim();
            if (accept === "" || accept.includes(kind)) {
                return { input: candidate, index: preferredInputIndex };
            }
        }
        if (strictPreferredOnly)
            return null;
        let exactIndex = -1;
        let genericIndex = -1;
        for (let i = all.length - 1; i >= 0; i--) {
            if (usedInputIndexes.includes(i))
                continue;
            const accept = (all[i].getAttribute("accept") || "").toLowerCase().trim();
            if (accept.includes(kind)) {
                exactIndex = i;
                break;
            }
            if (accept === "" && genericIndex === -1) {
                genericIndex = i;
            }
        }
        const idx = exactIndex !== -1 ? exactIndex : genericIndex;
        return idx !== -1 ? { input: all[idx], index: idx } : null;
    };
    const findDropzones = (fallbackInput) => {
        const zones = [];
        if (fallbackInput?.parentElement)
            zones.push(fallbackInput.parentElement);
        if (!strictPreferredOnly) {
            const selectors = [
                '[data-testid*="drop" i]',
                '[data-testid*="upload" i]',
                '[aria-label*="drop" i]',
                '[aria-label*="drag" i]',
                '[aria-label*="upload" i]',
                '[class*="dropzone" i]',
                '[class*="drop-zone" i]',
                '[class*="media-upload" i]',
                '[class*="upload-area" i]',
            ];
            for (const sel of selectors) {
                for (const n of Array.from(document.querySelectorAll(sel))) {
                    const rect = n.getBoundingClientRect();
                    if (rect.width > 40 && rect.height > 40 && !zones.includes(n)) {
                        zones.push(n);
                    }
                }
            }
        }
        return zones;
    };
    let blob;
    let status = 200;
    if (base64Override) {
        try {
            const bin = atob(base64Override);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++)
                bytes[i] = bin.charCodeAt(i);
            blob = new Blob([bytes], {
                type: expectedMime || (kind === "video" ? "video/mp4" : "image/png"),
            });
        }
        catch (err) {
            return {
                ok: false,
                fileName,
                error: `Base64 decode failed: ${err instanceof Error ? err.message : String(err)}`,
            };
        }
    }
    else {
        if (!mediaUrl || !/^https?:\/\//i.test(mediaUrl)) {
            return {
                ok: false,
                fileName,
                error: `Invalid absolute media URL: "${mediaUrl}"`,
            };
        }
        let response;
        try {
            response = await fetch(mediaUrl, { mode: "cors" });
        }
        catch (err) {
            return {
                ok: false,
                needsBgFetch: true,
                fileName,
                error: `MAIN world fetch failed: ${err instanceof Error ? err.message : String(err)}`,
            };
        }
        status = response.status;
        if (!response.ok) {
            return {
                ok: false,
                fileName,
                status,
                error: `HTTP ${response.status} ${response.statusText || "Error"} fetching ${fileName}`,
            };
        }
        blob = await response.blob();
    }
    if (!blob || blob.size === 0) {
        return {
            ok: false,
            fileName,
            status,
            sizeBytes: 0,
            error: `Fetched ${fileName} is empty (0 bytes).`,
        };
    }
    const mimeType = (blob.type && blob.type !== "application/octet-stream"
        ? blob.type
        : expectedMime) || (kind === "video" ? "video/mp4" : "image/png");
    const file = new File([blob], fileName, { type: mimeType });
    const dt = new DataTransfer();
    dt.items.add(file);
    const beforePage = countPagePreviews();
    const editorsNow = Array.from(document.querySelectorAll(TIPTAP_SEL));
    const beforeEditorNodes = countEditorMediaNodes(editorsNow[editorsNow.length - 1] || null);
    const match = findTargetInput();
    let inputErr = "";
    // Strategy A: Native setter on target file input
    if (match) {
        try {
            const filesSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files")?.set;
            if (filesSetter) {
                filesSetter.call(match.input, dt.files);
            }
            else {
                match.input.files = dt.files;
            }
            match.input.dispatchEvent(new Event("input", { bubbles: true }));
            match.input.dispatchEvent(new Event("change", { bubbles: true }));
            const waitRes = await waitForUploadFinish(beforePage, beforeEditorNodes, 8000);
            if (waitRes.previewConfirmed) {
                return {
                    ok: true,
                    method: "input",
                    inputIndex: match.index,
                    previewConfirmed: true,
                    mediaNodeInEditor: waitRes.mediaNodeInEditor,
                    fileName,
                    mimeType,
                    sizeBytes: blob.size,
                    status,
                };
            }
            inputErr = `input.files set on index #${match.index} but no media preview node appeared within 8s`;
        }
        catch (err) {
            inputErr = `input.files threw: ${err instanceof Error ? err.message : String(err)}`;
        }
    }
    else {
        inputErr = strictPreferredOnly
            ? `No matching ${kind} <input type="file"> available after clicking menu item.`
            : `No unused matching ${kind} <input type="file"> found`;
    }
    // Strategy B: Drop directly onto div.tiptap.ProseMirror editor (many TipTap editors accept media drop!)
    let pmErr = "";
    if (tryProseMirrorDrop) {
        const editors = Array.from(document.querySelectorAll(TIPTAP_SEL));
        const pmEditor = editors[editors.length - 1] || null;
        if (pmEditor) {
            try {
                const beforeNodes = countEditorMediaNodes(pmEditor);
                const dragInit = {
                    bubbles: true,
                    cancelable: true,
                    dataTransfer: dt,
                };
                pmEditor.focus();
                pmEditor.dispatchEvent(new DragEvent("dragenter", dragInit));
                pmEditor.dispatchEvent(new DragEvent("dragover", dragInit));
                pmEditor.dispatchEvent(new DragEvent("drop", dragInit));
                const start = Date.now();
                let nodeAppeared = false;
                let pagePreviewAppeared = false;
                while (Date.now() - start < 5000) {
                    if (countEditorMediaNodes(pmEditor) > beforeNodes) {
                        nodeAppeared = true;
                        break;
                    }
                    if (countPagePreviews() > beforePage) {
                        pagePreviewAppeared = true;
                        break;
                    }
                    await sleep(250);
                }
                if (nodeAppeared || pagePreviewAppeared) {
                    return {
                        ok: true,
                        method: "prosemirror-drop",
                        previewConfirmed: true,
                        mediaNodeInEditor: nodeAppeared,
                        fileName,
                        mimeType,
                        sizeBytes: blob.size,
                        status,
                    };
                }
                pmErr = "Dropped on ProseMirror editor, but no media node appeared within 5s";
            }
            catch (err) {
                pmErr = `ProseMirror drop threw: ${err instanceof Error ? err.message : String(err)}`;
            }
        }
        else {
            pmErr = "No TipTap ProseMirror editor present for direct drop";
        }
    }
    // Strategy C: Dropzone container fallback
    const dropzones = findDropzones(match?.input || null);
    let dropErr = "";
    for (const zone of dropzones) {
        try {
            const dragInit = {
                bubbles: true,
                cancelable: true,
                dataTransfer: dt,
            };
            zone.dispatchEvent(new DragEvent("dragenter", dragInit));
            zone.dispatchEvent(new DragEvent("dragover", dragInit));
            zone.dispatchEvent(new DragEvent("drop", dragInit));
            const waitDrop = await waitForUploadFinish(beforePage, beforeEditorNodes, 6000);
            if (waitDrop.previewConfirmed) {
                return {
                    ok: true,
                    method: "dropzone",
                    inputIndex: match?.index,
                    previewConfirmed: true,
                    mediaNodeInEditor: waitDrop.mediaNodeInEditor,
                    fileName,
                    mimeType,
                    sizeBytes: blob.size,
                    status,
                };
            }
            dropErr = "Simulated drop on dropzone did not produce a preview";
        }
        catch (err) {
            dropErr = `Dropzone DragEvent failed: ${err instanceof Error ? err.message : String(err)}`;
        }
    }
    if (dropzones.length === 0) {
        dropErr = "No dropzone container found for this slot";
    }
    return {
        ok: false,
        previewConfirmed: false,
        mediaNodeInEditor: false,
        fileName,
        mimeType,
        sizeBytes: blob.size,
        status,
        error: [inputErr, pmErr && `ProseMirror drop: ${pmErr}`, `Dropzone: ${dropErr}`]
            .filter(Boolean)
            .join("; "),
    };
}
/**
 * Arms a temporary native file-chooser interceptor in MAIN world so when
 * Dribbble's menu item triggers `fileInput.click()`, no OS dialog opens
 * and we capture the exact target input element & accept attribute.
 */
function armFileChooserInterceptorInMainWorld() {
    const win = window;
    const cleanup = () => {
        const st = win.__techwitproChooserState;
        if (!st)
            return;
        if (st.origClick) {
            HTMLInputElement.prototype.click = st.origClick;
        }
        if (st.handler) {
            document.removeEventListener("click", st.handler, true);
        }
        if (st.timer) {
            window.clearTimeout(st.timer);
        }
    };
    cleanup();
    const origClick = HTMLInputElement.prototype.click;
    const state = {
        triggered: false,
        inputIndex: -1,
        accept: "",
        at: 0,
        origClick,
        handler: (ev) => {
            const target = ev.target;
            if (target instanceof HTMLInputElement && target.type === "file") {
                ev.preventDefault();
                ev.stopPropagation();
                const all = Array.from(document.querySelectorAll('input[type="file"]'));
                state.triggered = true;
                state.inputIndex = all.indexOf(target);
                state.accept = target.getAttribute("accept") || "(any)";
                state.at = Date.now();
            }
        },
        timer: 0,
    };
    HTMLInputElement.prototype.click = function (...args) {
        if (this instanceof HTMLInputElement && this.type === "file") {
            const all = Array.from(document.querySelectorAll('input[type="file"]'));
            state.triggered = true;
            state.inputIndex = all.indexOf(this);
            state.accept = this.getAttribute("accept") || "(any)";
            state.at = Date.now();
            return; // Intercepted! Prevent native file chooser.
        }
        return origClick.apply(this, args);
    };
    document.addEventListener("click", state.handler, true);
    state.timer = window.setTimeout(cleanup, 10000);
    win.__techwitproChooserState = state;
    return { armed: true };
}
function readFileChooserInterceptorInMainWorld() {
    const win = window;
    const st = win.__techwitproChooserState;
    const out = {
        triggered: Boolean(st?.triggered),
        inputIndex: typeof st?.inputIndex === "number" ? st.inputIndex : -1,
        accept: st?.accept || "",
    };
    if (st) {
        if (st.origClick)
            HTMLInputElement.prototype.click = st.origClick;
        if (st.handler)
            document.removeEventListener("click", st.handler, true);
        if (st.timer)
            window.clearTimeout(st.timer);
        delete win.__techwitproChooserState;
    }
    return out;
}
function placeCursorAtEndInMainWorld(editorIndex) {
    const editors = Array.from(document.querySelectorAll('div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]')).filter((el) => !el.closest("#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast"));
    const editor = editorIndex >= 0 && editorIndex < editors.length
        ? editors[editorIndex]
        : editors[editors.length - 1];
    if (!editor) {
        return { ok: false, childCount: 0, editorCount: editors.length };
    }
    editor.focus();
    const sel = window.getSelection();
    if (sel) {
        const range = document.createRange();
        const lastChild = editor.lastChild;
        if (lastChild) {
            range.selectNodeContents(lastChild);
            range.collapse(false);
        }
        else {
            range.selectNodeContents(editor);
            range.collapse(false);
        }
        sel.removeAllRanges();
        sel.addRange(range);
    }
    return {
        ok: true,
        childCount: editor.children.length,
        editorCount: editors.length,
    };
}
function placeCursorAtTextInMainWorld(textNeedle) {
    const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
    const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
    const needle = (textNeedle || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!needle)
        return { ok: false, reason: "Empty text needle." };
    const editors = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((el) => !el.closest(EXT_SEL));
    for (const editor of editors) {
        const children = Array.from(editor.children);
        for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const text = (child.textContent || "").replace(/\s+/g, " ").trim();
            if (text.toLowerCase().includes(needle)) {
                editor.focus();
                const sel = window.getSelection();
                if (sel) {
                    const range = document.createRange();
                    range.selectNodeContents(child);
                    range.collapse(false);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
                return {
                    ok: true,
                    nodeTag: child.tagName.toLowerCase(),
                    nodeIndex: i,
                    snippet: text.slice(0, 30),
                };
            }
        }
    }
    return { ok: false, reason: `Node containing "${needle}" not found in ProseMirror.` };
}
function inspectMediaContainerAndControlsInMainWorld() {
    const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
    const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
    const shortCls = (el) => {
        const raw = typeof el?.className === "string" ? el.className : "";
        return raw.trim().split(/\s+/).filter(Boolean).slice(0, 3).join(".");
    };
    const describeNode = (el) => {
        const tag = el.tagName.toLowerCase();
        const id = el.id ? `#${el.id}` : "";
        const cls = shortCls(el);
        const role = el.getAttribute("role");
        const r = el.getBoundingClientRect();
        return `<${tag}${id}${cls ? `.${cls}` : ""}${role ? `[role=${role}]` : ""}>(kids=${el.children.length} ${Math.round(r.width)}x${Math.round(r.height)} @y=${Math.round(r.top)})`;
    };
    const getAncestors = (el, depth = 5) => {
        const chain = [];
        let cur = el.parentElement;
        for (let i = 0; i < depth && cur && cur !== document.body && cur !== document.documentElement; i++) {
            chain.push(cur);
            cur = cur.parentElement;
        }
        return chain;
    };
    const summaryLines = [];
    const editors = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((el) => !el.closest(EXT_SEL));
    summaryLines.push(`ProseMirror editors: ${editors.length}`);
    editors.forEach((ed, idx) => {
        const parentChain = getAncestors(ed, 3).map(describeNode).join(" <- ");
        summaryLines.push(`  Editor #${idx}: ${describeNode(ed)} | parents: ${parentChain || "body"}`);
    });
    const outsideMedia = Array.from(document.querySelectorAll("video, img")).filter((el) => {
        if (el.closest(EXT_SEL) || el.closest(TIPTAP_SEL))
            return false;
        if (el.closest("header, nav, footer"))
            return false;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0")
            return false;
        const r = el.getBoundingClientRect();
        return r.width >= 100 && r.height >= 60;
    });
    summaryLines.push(`Outside-ProseMirror media (>=100x60): ${outsideMedia.length}`);
    const firstEditorAncestors = editors[0] ? getAncestors(editors[0], 8) : [];
    outsideMedia.slice(0, 6).forEach((el, idx) => {
        const chain = getAncestors(el, 5);
        const shared = chain.find((anc) => firstEditorAncestors.includes(anc));
        const src = (el.getAttribute("src") || "").split("/").pop()?.slice(0, 28) || "(no-src)";
        summaryLines.push(`  Outside #${idx + 1} <${el.tagName.toLowerCase()}> ${src}: ${chain.map(describeNode).join(" <- ") || "body"}`);
        if (shared) {
            summaryLines.push(`    Shared ancestor with ProseMirror: ${describeNode(shared)}`);
        }
    });
    // Detect drag handles and move up/down controls on blocks/page (outside extension overlay).
    const dragSelectors = [
        '[draggable="true"]',
        "[data-drag-handle]",
        '[class*="drag-handle" i]',
        '[class*="draghandle" i]',
        '[class*="reorder" i]',
        '[class*="sortable" i]',
        '[aria-label*="drag" i]',
        '[aria-label*="reorder" i]',
        '[title*="drag" i]',
        '[title*="reorder" i]',
    ];
    const dragHits = Array.from(document.querySelectorAll(dragSelectors.join(","))).filter((el) => {
        if (el.closest(EXT_SEL))
            return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    });
    const moveBtns = Array.from(document.querySelectorAll('button, [role="button"]')).filter((el) => {
        if (el.closest(EXT_SEL))
            return false;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0)
            return false;
        const label = `${el.getAttribute("aria-label") || ""} ${el.getAttribute("title") || ""} ${el.textContent || ""}`
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
        return /\b(move up|move down|shift up|shift down|reorder|arrow up|arrow down)\b/.test(label);
    });
    summaryLines.push(`Drag handles found: ${dragHits.length}${dragHits.length > 0 ? " -> " + dragHits.slice(0, 4).map(describeNode).join(", ") : ""}`);
    summaryLines.push(`Move up/down controls found: ${moveBtns.length}${moveBtns.length > 0
        ? " -> " +
            moveBtns
                .slice(0, 4)
                .map((b) => `"${(b.getAttribute("aria-label") || b.getAttribute("title") || b.textContent || "").trim().slice(0, 24)}"`)
                .join(", ")
        : ""}`);
    return {
        editorCount: editors.length,
        outsideMediaCount: outsideMedia.length,
        summaryLines,
        hasDragHandles: dragHits.length > 0,
        hasMoveControls: moveBtns.length > 0,
    };
}
function readContentBlockOrderInMainWorld() {
    const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
    const IGNORE_ANCESTOR_SEL = 'header, nav, footer, [class*="uploader-preview" i], [class*="shot-preview" i]';
    const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
    const getBlockClassesOnAncestors = (el) => {
        const found = [];
        let cur = el;
        for (let d = 0; d < 7 && cur && cur !== document.body; d++) {
            const cls = typeof cur.className === "string" ? cur.className : "";
            for (const tok of cls.split(/\s+/)) {
                if (/block/i.test(tok) && !found.includes(tok)) {
                    found.push(tok);
                }
            }
            cur = cur.parentElement;
        }
        return found;
    };
    const isIgnored = (el) => Boolean(el.closest(EXT_SEL) || el.closest(IGNORE_ANCESTOR_SEL));
    const entries = [];
    let seq = 0;
    // 1. Identify text blocks by visible ProseMirror editors.
    // 1. Identify text blocks by visible ProseMirror editors (fallback to [contenteditable="true"]).
    let editors = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((ed) => !isIgnored(ed));
    if (editors.length === 0) {
        editors = Array.from(document.querySelectorAll('[contenteditable="true"]')).filter((ed) => !isIgnored(ed) && ed.id !== "title");
    }
    for (const ed of editors) {
        const style = window.getComputedStyle(ed);
        if (style.display === "none" || style.visibility === "hidden")
            continue;
        let r = ed.getBoundingClientRect();
        if (r.top === 0 && r.height === 0 && ed.parentElement) {
            r = ed.parentElement.getBoundingClientRect();
        }
        const text = (ed.textContent || "").replace(/\s+/g, " ").trim();
        entries.push({
            kind: "text",
            label: text.slice(0, 36) || "(empty text)",
            y: Math.round(r.top),
            seq: seq++,
            area: Math.round(r.width * r.height),
            srcKey: "",
            blockClasses: getBlockClassesOnAncestors(ed),
        });
    }
    // 2. Identify media blocks by visible content video/img (>=60x40 or naturalWidth>=100), ignoring sidebar previews.
    const mediaEls = Array.from(document.querySelectorAll("video, img"));
    const seenBySrc = new Map();
    for (const el of mediaEls) {
        if (isIgnored(el) || el.closest(TIPTAP_SEL))
            continue;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden")
            continue;
        let r = el.getBoundingClientRect();
        if (r.top === 0 && r.height === 0 && el.parentElement) {
            r = el.parentElement.getBoundingClientRect();
        }
        const isVideo = el.tagName.toLowerCase() === "video";
        const natW = isVideo ? 0 : el.naturalWidth || 0;
        if ((r.width < 60 || r.height < 40) && natW < 100)
            continue;
        const src = el.getAttribute("src") || el.getAttribute("data-src") || el.getAttribute("alt") || "";
        const area = Math.round(r.width * r.height);
        const label = src ? src.split("/").pop()?.slice(0, 32) || (isVideo ? "video" : "image") : isVideo ? "video" : "image";
        // Deduplicate identical media src keeping the larger rendered block (ignores thumbnail previews).
        if (src) {
            const key = `${isVideo ? "v" : "i"}:${src}`;
            const existingIdx = seenBySrc.get(key);
            if (typeof existingIdx === "number") {
                if (area > entries[existingIdx].area) {
                    entries[existingIdx] = {
                        kind: isVideo ? "video" : "image",
                        label,
                        y: Math.round(r.top),
                        seq: entries[existingIdx].seq,
                        area,
                        srcKey: key,
                        blockClasses: getBlockClassesOnAncestors(el),
                    };
                }
                continue;
            }
            seenBySrc.set(key, entries.length);
        }
        entries.push({
            kind: isVideo ? "video" : "image",
            label,
            y: Math.round(r.top),
            seq: seq++,
            area,
            srcKey: src,
            blockClasses: getBlockClassesOnAncestors(el),
        });
    }
    // Sort strictly by vertical y-position (tie-break by DOM order).
    entries.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.seq - b.seq));
    return entries.map((e, index) => ({
        index,
        kind: e.kind,
        label: e.label,
        y: e.y,
        blockClasses: e.blockClasses,
    }));
}
async function reorderContentBlocksInMainWorld(expectedBlocks) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const MAX_MOVES = 10;
    const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
    const IGNORE_ANCESTOR_SEL = 'header, nav, footer, [class*="uploader-preview" i], [class*="shot-preview" i]';
    const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
    const getBlockClasses = (el) => {
        const out = [];
        let cur = el;
        for (let d = 0; d < 7 && cur && cur !== document.body; d++) {
            const cls = typeof cur.className === "string" ? cur.className : "";
            for (const tok of cls.split(/\s+/)) {
                if (/block/i.test(tok) && !out.includes(tok))
                    out.push(tok);
            }
            cur = cur.parentElement;
        }
        return out;
    };
    const scanBlocks = () => {
        const isIgnored = (el) => Boolean(el.closest(EXT_SEL) || el.closest(IGNORE_ANCESTOR_SEL));
        const list = [];
        let seq = 0;
        let editors = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((ed) => !isIgnored(ed));
        if (editors.length === 0) {
            editors = Array.from(document.querySelectorAll('[contenteditable="true"]')).filter((ed) => !isIgnored(ed) && ed.id !== "title");
        }
        for (const ed of editors) {
            const st = window.getComputedStyle(ed);
            if (st.display === "none" || st.visibility === "hidden")
                continue;
            let r = ed.getBoundingClientRect();
            if (r.top === 0 && r.height === 0 && ed.parentElement) {
                r = ed.parentElement.getBoundingClientRect();
            }
            const text = (ed.textContent || "").replace(/\s+/g, " ").trim();
            list.push({
                el: ed,
                kind: "text",
                label: text.slice(0, 30) || "(text)",
                src: text.toLowerCase(),
                y: Math.round(r.top),
                seq: seq++,
                area: Math.round(r.width * r.height),
            });
        }
        const seenBySrc = new Map();
        for (const el of Array.from(document.querySelectorAll("video, img"))) {
            if (isIgnored(el) || el.closest(TIPTAP_SEL))
                continue;
            const st = window.getComputedStyle(el);
            if (st.display === "none" || st.visibility === "hidden" || st.opacity === "0")
                continue;
            const r = el.getBoundingClientRect();
            if (r.width < 100 || r.height < 60)
                continue;
            const isVideo = el.tagName.toLowerCase() === "video";
            const src = el.getAttribute("src") || el.getAttribute("data-src") || el.getAttribute("alt") || "";
            const area = Math.round(r.width * r.height);
            const label = src ? src.split("/").pop()?.slice(0, 28) || (isVideo ? "video" : "image") : isVideo ? "video" : "image";
            if (src) {
                const key = `${isVideo ? "v" : "i"}:${src}`;
                const prevIdx = seenBySrc.get(key);
                if (typeof prevIdx === "number") {
                    if (area > list[prevIdx].area) {
                        list[prevIdx] = {
                            el,
                            kind: isVideo ? "video" : "image",
                            label,
                            src: src.toLowerCase(),
                            y: Math.round(r.top),
                            seq: list[prevIdx].seq,
                            area,
                        };
                    }
                    continue;
                }
                seenBySrc.set(key, list.length);
            }
            list.push({
                el,
                kind: isVideo ? "video" : "image",
                label,
                src: src.toLowerCase(),
                y: Math.round(r.top),
                seq: seq++,
                area,
            });
        }
        list.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.seq - b.seq));
        return list;
    };
    const formatOrder = (items) => items.map((b, i) => `${i + 1}:${b.kind}(${b.label} @y=${b.y})`).join(" | ");
    const orderMatches = (items) => {
        const count = Math.min(items.length, expectedBlocks.length);
        for (let i = 0; i < count; i++) {
            if (items[i].kind !== expectedBlocks[i].kind)
                return false;
        }
        return items.length >= expectedBlocks.length;
    };
    const findMoveButtonNear = (contentEl, dir) => {
        const pattern = dir === "up"
            ? /\b(move up|shift up|up arrow|move block up)\b|^up$/i
            : /\b(move down|shift down|down arrow|move block down)\b|^down$/i;
        let cur = contentEl;
        for (let depth = 0; depth < 6 && cur && cur !== document.body; depth++) {
            // Stop if we climbed into a container holding multiple media+editor blocks.
            const nestedEditors = cur.querySelectorAll(TIPTAP_SEL).length;
            const nestedMedia = Array.from(cur.querySelectorAll("video, img")).filter((m) => {
                const r = m.getBoundingClientRect();
                return r.width >= 100 && r.height >= 60 && !m.closest(TIPTAP_SEL);
            }).length;
            if (depth > 0 && nestedEditors + nestedMedia > 1) {
                break;
            }
            const init = { bubbles: true, cancelable: true };
            cur.dispatchEvent(new MouseEvent("mouseenter", init));
            cur.dispatchEvent(new MouseEvent("mouseover", init));
            const btns = Array.from(cur.querySelectorAll('button, [role="button"]')).filter((b) => !b.closest(EXT_SEL) && !b.hasAttribute("disabled"));
            const hit = btns.find((b) => {
                const meta = `${b.getAttribute("aria-label") || ""} ${b.getAttribute("title") || ""} ${b.textContent || ""}`
                    .replace(/\s+/g, " ")
                    .trim();
                return pattern.test(meta);
            });
            if (hit)
                return hit;
            cur = cur.parentElement;
        }
        // Fallback: controls may live in a floating toolbar outside the
        // block's ancestors. Pick the matching button nearest in y to
        // the block (within 120px), ignoring the extension overlay.
        const blockRect = contentEl.getBoundingClientRect();
        const candidates = Array.from(document.querySelectorAll('button, [role="button"]')).filter((b) => {
            if (b.closest(EXT_SEL) || b.hasAttribute("disabled"))
                return false;
            const r = b.getBoundingClientRect();
            if (r.width === 0 || r.height === 0)
                return false;
            const meta = `${b.getAttribute("aria-label") || ""} ${b.getAttribute("title") || ""} ${b.textContent || ""}`
                .replace(/\s+/g, " ")
                .trim();
            return pattern.test(meta);
        });
        candidates.sort((a, b) => Math.abs(a.getBoundingClientRect().top - blockRect.top) -
            Math.abs(b.getBoundingClientRect().top - blockRect.top));
        const nearest = candidates[0];
        if (nearest &&
            Math.abs(nearest.getBoundingClientRect().top - blockRect.top) <= 120) {
            return nearest;
        }
        return null;
    };
    const revealControls = async (el) => {
        try {
            el.scrollIntoView({ block: "center", behavior: "instant" });
        }
        catch {
            // ignore
        }
        const init = { bubbles: true, cancelable: true };
        el.dispatchEvent(new MouseEvent("mouseenter", init));
        el.dispatchEvent(new MouseEvent("mouseover", init));
        el.click();
        await sleep(140);
    };
    const initialBlocks = scanBlocks();
    const blockClassHints = Array.from(new Set(initialBlocks.flatMap((b) => getBlockClasses(b.el))));
    const steps = [`Initial order: ${formatOrder(initialBlocks)}`];
    let movedCount = 0;
    if (orderMatches(initialBlocks)) {
        return { ok: true, movedCount: 0, steps, blockClassHints };
    }
    for (let targetIdx = 0; targetIdx < expectedBlocks.length && movedCount < MAX_MOVES; targetIdx++) {
        const spec = expectedBlocks[targetIdx];
        let current = scanBlocks();
        if (orderMatches(current))
            break;
        if (targetIdx >= current.length)
            break;
        if (current[targetIdx].kind === spec.kind) {
            const needle = (spec.needle || "").toLowerCase();
            // Dribbble replaces uploaded filenames with UUIDs, so only displace a
            // matching-kind block if a LATER block actually contains spec.needle.
            // Otherwise keep the existing block in place (prevents swapping Intro/Outro videos!).
            const hasLaterExactMatch = Boolean(needle) &&
                current
                    .slice(targetIdx + 1)
                    .some((b) => b.kind === spec.kind && b.src.includes(needle));
            if (!hasLaterExactMatch) {
                continue;
            }
        }
        // Find best matching block at index > targetIdx.
        let foundIdx = -1;
        const needle = (spec.needle || "").toLowerCase();
        if (needle) {
            for (let j = targetIdx + 1; j < current.length; j++) {
                if (current[j].kind === spec.kind && current[j].src.includes(needle)) {
                    foundIdx = j;
                    break;
                }
            }
        }
        if (foundIdx === -1) {
            for (let j = targetIdx + 1; j < current.length; j++) {
                if (current[j].kind === spec.kind) {
                    foundIdx = j;
                    break;
                }
            }
        }
        if (foundIdx === -1) {
            steps.push(`No matching block found for pos #${targetIdx + 1} (${spec.kind} "${spec.label}")`);
            continue;
        }
        while (foundIdx > targetIdx && movedCount < MAX_MOVES) {
            current = scanBlocks();
            const targetBlock = current[foundIdx];
            if (!targetBlock)
                break;
            await revealControls(targetBlock.el);
            let btn = findMoveButtonNear(targetBlock.el, "up");
            let moveDesc = `Move UP #${foundIdx + 1} (${targetBlock.kind} "${targetBlock.label}")`;
            if (!btn && foundIdx > 0) {
                const prevBlock = current[foundIdx - 1];
                await revealControls(prevBlock.el);
                btn = findMoveButtonNear(prevBlock.el, "down");
                moveDesc = `Move DOWN #${foundIdx} (${prevBlock.kind} "${prevBlock.label}")`;
            }
            if (!btn) {
                return {
                    ok: false,
                    movedCount,
                    steps,
                    blockClassHints,
                    reason: `No "Move up"/"Move down" button revealed near ${targetBlock.kind} "${targetBlock.label}".`,
                };
            }
            btn.click();
            movedCount++;
            await sleep(260);
            const afterMove = scanBlocks();
            steps.push(`Move #${movedCount}: ${moveDesc} -> ${formatOrder(afterMove)}`);
            if (orderMatches(afterMove)) {
                return { ok: true, movedCount, steps, blockClassHints };
            }
            foundIdx--;
        }
    }
    const finalCheck = scanBlocks();
    return {
        ok: orderMatches(finalCheck),
        movedCount,
        steps,
        blockClassHints,
        reason: orderMatches(finalCheck)
            ? undefined
            : `Order still mismatched after ${movedCount} move(s) (max=${MAX_MOVES}).`,
    };
}
function readEditorBlockOrderInMainWorld() {
    const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
    const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
    const editors = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((el) => !el.closest(EXT_SEL));
    const items = [];
    let seq = 0;
    editors.forEach((editor, editorIndex) => {
        const editorY = Math.round(editor.getBoundingClientRect().top || 0);
        for (const child of Array.from(editor.children)) {
            const tag = child.tagName.toLowerCase();
            const dataType = (child.getAttribute("data-type") || "").toLowerCase();
            const text = (child.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30);
            const rect = child.getBoundingClientRect();
            const y = Math.round(rect.height > 0 ? rect.top : editorY);
            if (tag === "video" ||
                dataType.includes("video") ||
                Boolean(child.querySelector("video"))) {
                items.push({ kind: "video", tag, snippet: text || "video", source: "prosemirror", y, seq: seq++, editorIndex });
            }
            else if (tag === "img" ||
                dataType.includes("image") ||
                Boolean(child.querySelector("img"))) {
                items.push({ kind: "image", tag, snippet: text || "image", source: "prosemirror", y, seq: seq++, editorIndex });
            }
            else if (/^h[1-6]$/.test(tag)) {
                items.push({ kind: "heading", tag, snippet: text, source: "prosemirror", y, seq: seq++, editorIndex });
            }
            else if (tag === "ul" || tag === "ol") {
                items.push({ kind: "list", tag, snippet: text, source: "prosemirror", y, seq: seq++, editorIndex });
            }
            else if (text.length > 0) {
                items.push({ kind: "text", tag, snippet: text, source: "prosemirror", y, seq: seq++, editorIndex });
            }
        }
    });
    // Also capture visible shot media rendered OUTSIDE ProseMirror (e.g. cover slot or separate blocks).
    const mediaEls = Array.from(document.querySelectorAll("video, img"));
    for (const el of mediaEls) {
        if (el.closest(EXT_SEL) || el.closest(TIPTAP_SEL))
            continue;
        if (el.closest("header, nav, footer"))
            continue;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
            continue;
        }
        const r = el.getBoundingClientRect();
        if (r.width < 100 || r.height < 60)
            continue;
        const isVideo = el.tagName.toLowerCase() === "video";
        const src = el.getAttribute("src") || el.getAttribute("alt") || "";
        const snippet = src ? src.split("/").pop()?.slice(0, 30) || (isVideo ? "video" : "image") : isVideo ? "video" : "image";
        items.push({
            kind: isVideo ? "video" : "image",
            tag: el.tagName.toLowerCase(),
            snippet,
            source: "outside",
            y: Math.round(r.top),
            seq: seq++,
        });
    }
    // Only sort by vertical position when mixing outside-ProseMirror media with ProseMirror nodes
    // AND the elements actually report non-zero vertical positions.
    // Within the same ProseMirror editor, ALWAYS preserve exact DOM child order (`seq`).
    const hasOutside = items.some((it) => it.source === "outside");
    const hasNonZeroY = items.some((it) => it.y > 0);
    if (hasOutside && hasNonZeroY) {
        items.sort((a, b) => {
            if (a.source === "prosemirror" && b.source === "prosemirror" && a.editorIndex === b.editorIndex) {
                return a.seq - b.seq;
            }
            return a.y !== b.y ? a.y - b.y : a.seq - b.seq;
        });
    }
    return items.map(({ kind, tag, snippet, source, y, editorIndex }) => ({
        kind,
        tag,
        snippet,
        source,
        y,
        ...(typeof editorIndex === "number" ? { editorIndex } : {}),
    }));
}
function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    let binary = "";
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
}
async function handleMainWorldMediaAttach(tabId, req) {
    const preferredIdx = typeof req.preferredInputIndex === "number" ? req.preferredInputIndex : -1;
    const strictPreferred = Boolean(req.strictPreferredOnly);
    const tryPmDrop = req.tryProseMirrorDrop !== false;
    const firstRun = await chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: injectMediaInMainWorld,
        args: [
            req.mediaUrl,
            req.fileName,
            req.mimeType,
            req.kind,
            req.usedInputIndexes || [],
            preferredIdx,
            strictPreferred,
            tryPmDrop,
            "",
        ],
    });
    const firstResult = firstRun?.[0]?.result;
    if (!firstResult) {
        return { ok: false, fileName: req.fileName, error: "executeScript returned no result." };
    }
    if (firstResult.ok || !firstResult.needsBgFetch) {
        return firstResult;
    }
    let bgResponse;
    try {
        bgResponse = await fetch(req.mediaUrl);
    }
    catch (err) {
        return {
            ok: false,
            fileName: req.fileName,
            error: `${firstResult.error} | Service worker fetch failed: ${err instanceof Error ? err.message : String(err)}`,
        };
    }
    if (!bgResponse.ok) {
        return {
            ok: false,
            fileName: req.fileName,
            status: bgResponse.status,
            error: `Service worker HTTP ${bgResponse.status} fetching ${req.fileName}`,
        };
    }
    const base64 = arrayBufferToBase64(await bgResponse.arrayBuffer());
    const bgMime = bgResponse.headers.get("content-type")?.split(";")[0]?.trim() ||
        req.mimeType;
    const secondRun = await chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: injectMediaInMainWorld,
        args: [
            req.mediaUrl,
            req.fileName,
            bgMime,
            req.kind,
            req.usedInputIndexes || [],
            preferredIdx,
            strictPreferred,
            tryPmDrop,
            base64,
        ],
    });
    return (secondRun?.[0]?.result || {
        ok: false,
        fileName: req.fileName,
        error: "Second MAIN-world executeScript returned no result.",
    });
}
function armNetworkLoggerInMainWorld() {
    const win = window;
    const record = (method, rawUrl, status) => {
        try {
            const u = new URL(rawUrl, window.location.origin);
            if (!/dribbble\.com$/i.test(u.hostname))
                return;
            win.__techwitproNetState?.logs.push({
                method: (method || "GET").toUpperCase(),
                path: `${u.pathname}${u.search ? u.search.slice(0, 40) : ""}`,
                status,
                at: Date.now(),
            });
        }
        catch {
            // ignore invalid URLs
        }
    };
    if (win.__techwitproNetState?.installed) {
        win.__techwitproNetState.logs = [];
        return { armed: true };
    }
    const state = {
        installed: true,
        logs: [],
    };
    win.__techwitproNetState = state;
    if (typeof window.fetch === "function") {
        const origFetch = window.fetch.bind(window);
        window.fetch = async (input, init) => {
            const urlStr = typeof input === "string"
                ? input
                : input instanceof URL
                    ? input.href
                    : input.url;
            const method = init?.method ||
                (typeof input === "object" && "method" in input && input.method
                    ? input.method
                    : "GET");
            try {
                const res = await origFetch(input, init);
                record(method, urlStr, res.status);
                return res;
            }
            catch (err) {
                record(method, urlStr, 0);
                throw err;
            }
        };
    }
    if (typeof XMLHttpRequest === "function") {
        const origOpen = XMLHttpRequest.prototype.open;
        const origSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
            this.__twpMethod = method;
            this.__twpUrl = String(url);
            return origOpen.apply(this, [method, url, ...rest]);
        };
        XMLHttpRequest.prototype.send = function (body) {
            this.addEventListener("loadend", () => {
                record(this.__twpMethod || "GET", this.__twpUrl || "", this.status || 0);
            });
            return origSend.call(this, body);
        };
    }
    return { armed: true };
}
function readNetworkLogsInMainWorld() {
    const win = window;
    return Array.isArray(win.__techwitproNetState?.logs)
        ? [...win.__techwitproNetState.logs]
        : [];
}
async function handleDebuggerClickAt(tabId, x, y) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const target = { tabId };
    let attached = false;
    try {
        await chrome.debugger.attach(target, "1.3");
        attached = true;
        await chrome.debugger.sendCommand(target, "Input.dispatchMouseEvent", {
            type: "mouseMoved",
            x,
            y,
            button: "none",
        });
        await sleep(40);
        await chrome.debugger.sendCommand(target, "Input.dispatchMouseEvent", {
            type: "mousePressed",
            x,
            y,
            button: "left",
            clickCount: 1,
        });
        await sleep(50);
        await chrome.debugger.sendCommand(target, "Input.dispatchMouseEvent", {
            type: "mouseReleased",
            x,
            y,
            button: "left",
            clickCount: 1,
        });
        return { ok: true };
    }
    catch (err) {
        return {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
        };
    }
    finally {
        if (attached) {
            try {
                await chrome.debugger.detach(target);
            }
            catch {
                // ignore
            }
        }
    }
}
async function handleDebuggerInsertText(tabId, plainText, clearBeforeInsert = false, mode = "insert", editorIndex = -1) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const clean = (plainText || "")
        .replace(/\*\*/g, "")
        .replace(/__/g, "")
        .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
        .replace(/##/g, "")
        .trim();
    if (!clean && mode !== "nudge") {
        return { ok: false, error: "Empty text for debugger Input.insertText." };
    }
    // Focus target editor and place cursor at end before typing via CDP.
    const prep = await chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: (targetIdx) => {
            const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
            const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
            const eds = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((el) => !el.closest(EXT_SEL));
            const ed = targetIdx >= 0 && targetIdx < eds.length
                ? eds[targetIdx]
                : eds[eds.length - 1] || eds[0];
            if (!ed)
                return { ok: false, htmlLen: 0 };
            ed.focus();
            const sel = window.getSelection();
            if (sel) {
                const range = document.createRange();
                range.selectNodeContents(ed);
                range.collapse(false);
                sel.removeAllRanges();
                sel.addRange(range);
            }
            return { ok: true, htmlLen: (ed.innerHTML || "").length };
        },
        args: [editorIndex],
    });
    const prepResult = prep?.[0]?.result;
    if (!prepResult?.ok) {
        return { ok: false, error: "No ProseMirror editor found for debugger input." };
    }
    const target = { tabId };
    let attached = false;
    try {
        await chrome.debugger.attach(target, "1.3");
        attached = true;
        if (mode === "nudge") {
            // Text already inserted with formatting; send one trusted
            // keystroke pair (space + backspace) so the editor fires a
            // real onUpdate/save transaction without touching content.
            for (const key of [" ", "Backspace"]) {
                await chrome.debugger.sendCommand(target, "Input.dispatchKeyEvent", {
                    type: "keyDown",
                    key,
                    code: key === " " ? "Space" : "Backspace",
                    windowsVirtualKeyCode: key === " " ? 32 : 8,
                    nativeVirtualKeyCode: key === " " ? 32 : 8,
                    ...(key === " " ? { text: " " } : {}),
                });
                await chrome.debugger.sendCommand(target, "Input.dispatchKeyEvent", {
                    type: "keyUp",
                    key,
                    code: key === " " ? "Space" : "Backspace",
                    windowsVirtualKeyCode: key === " " ? 32 : 8,
                    nativeVirtualKeyCode: key === " " ? 32 : 8,
                });
                await sleep(80);
            }
            await sleep(400);
            return {
                ok: true,
                beforeHtmlLen: prepResult.htmlLen,
                afterHtmlLen: prepResult.htmlLen,
                afterBlurHtmlLen: prepResult.htmlLen,
                paragraphsSent: 0,
            };
        }
        if (clearBeforeInsert) {
            await chrome.scripting.executeScript({
                target: { tabId },
                world: "MAIN",
                func: () => {
                    const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
                    const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
                    const eds = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((el) => !el.closest(EXT_SEL));
                    const ed = eds[eds.length - 1] || eds[0];
                    if (!ed)
                        return;
                    ed.focus();
                    const sel = window.getSelection();
                    if (sel) {
                        const range = document.createRange();
                        range.selectNodeContents(ed);
                        sel.removeAllRanges();
                        sel.addRange(range);
                    }
                    // Never set innerHTML directly: that desyncs ProseMirror's
                    // document model from the DOM and Dribbble then drops the
                    // whole text block on Continue. Selection + trusted
                    // Backspace below deletes through the editor itself.
                },
            });
            await chrome.debugger.sendCommand(target, "Input.dispatchKeyEvent", {
                type: "keyDown",
                key: "Backspace",
                code: "Backspace",
                windowsVirtualKeyCode: 8,
                nativeVirtualKeyCode: 8,
            });
            await chrome.debugger.sendCommand(target, "Input.dispatchKeyEvent", {
                type: "keyUp",
                key: "Backspace",
                code: "Backspace",
                windowsVirtualKeyCode: 8,
                nativeVirtualKeyCode: 8,
            });
            await sleep(50);
        }
        const paragraphs = clean
            .split(/\r?\n+/)
            .map((p) => p.trim())
            .filter(Boolean);
        for (let i = 0; i < paragraphs.length; i++) {
            await chrome.debugger.sendCommand(target, "Input.insertText", {
                text: paragraphs[i],
            });
            if (i < paragraphs.length - 1) {
                await chrome.debugger.sendCommand(target, "Input.dispatchKeyEvent", {
                    type: "keyDown",
                    key: "Enter",
                    code: "Enter",
                    windowsVirtualKeyCode: 13,
                    nativeVirtualKeyCode: 13,
                });
                await chrome.debugger.sendCommand(target, "Input.dispatchKeyEvent", {
                    type: "keyUp",
                    key: "Enter",
                    code: "Enter",
                    windowsVirtualKeyCode: 13,
                    nativeVirtualKeyCode: 13,
                });
            }
            await sleep(60);
        }
        await sleep(250);
        const post = await chrome.scripting.executeScript({
            target: { tabId },
            world: "MAIN",
            func: async (targetIdx) => {
                const EXT_SEL = "#techwitpro-helper-drawer, #techwitpro-image-overlay, #techwitpro-status-toast";
                const TIPTAP_SEL = 'div.tiptap.ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[contenteditable]';
                const eds = Array.from(document.querySelectorAll(TIPTAP_SEL)).filter((el) => !el.closest(EXT_SEL));
                const ed = targetIdx >= 0 && targetIdx < eds.length
                    ? eds[targetIdx]
                    : eds[eds.length - 1] || eds[0];
                const afterHtmlLen = ed ? (ed.innerHTML || "").length : 0;
                const titleEl = document.querySelector("textarea#title");
                ed?.blur?.();
                titleEl?.focus?.();
                await new Promise((r) => setTimeout(r, 1000));
                return {
                    afterHtmlLen,
                    afterBlurHtmlLen: ed ? (ed.innerHTML || "").length : 0,
                };
            },
            args: [editorIndex],
        });
        const postRes = post?.[0]?.result;
        const afterHtmlLen = postRes?.afterHtmlLen ?? prepResult.htmlLen;
        const afterBlurHtmlLen = postRes?.afterBlurHtmlLen ?? afterHtmlLen;
        return {
            ok: clearBeforeInsert
                ? afterBlurHtmlLen > 0
                : afterBlurHtmlLen > prepResult.htmlLen,
            beforeHtmlLen: clearBeforeInsert ? 0 : prepResult.htmlLen,
            afterHtmlLen,
            afterBlurHtmlLen,
            paragraphsSent: paragraphs.length,
        };
    }
    catch (err) {
        return {
            ok: false,
            beforeHtmlLen: prepResult.htmlLen,
            error: err instanceof Error ? err.message : String(err),
        };
    }
    finally {
        if (attached) {
            try {
                await chrome.debugger.detach(target);
            }
            catch {
                // ignore
            }
        }
    }
}
chrome.runtime.onInstalled.addListener(() => {
    void TechwitproExt.clearExpiredPendingDraft();
    // Content scripts only run on page load, so a dashboard tab that was
    // already open during install would not detect the extension until a
    // manual refresh. Inject the dashboard bridge into open dashboard tabs
    // so the install guide can auto-detect the connection.
    void (async () => {
        try {
            const tabs = await chrome.tabs.query({
                url: TechwitproExt.ALLOWED_DASHBOARD_ORIGINS.map((origin) => `${origin}/*`),
            });
            await Promise.all(tabs
                .filter((tab) => typeof tab.id === "number")
                .map((tab) => chrome.scripting
                .executeScript({
                target: { tabId: tab.id },
                files: ["dist/shared.js", "dist/dashboard.js"],
            })
                .catch(() => undefined)));
        }
        catch {
            // Dashboard auto-detect is best-effort; manual refresh still works.
        }
    })();
});
chrome.runtime.onStartup.addListener(() => {
    void TechwitproExt.clearExpiredPendingDraft();
});
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || typeof message !== "object")
        return;
    const msg = message;
    if (msg.type === "OPEN_TARGET_TAB") {
        const senderOrigin = sender.origin || "";
        if (!TechwitproExt.isAllowedDashboardOrigin(senderOrigin)) {
            sendResponse({ ok: false, error: "Blocked untrusted origin." });
            return;
        }
        const target = msg.target;
        if (target !== "dribbble" && target !== "pinterest") {
            sendResponse({ ok: false, error: "Unsupported target platform." });
            return;
        }
        chrome.tabs
            .create({ url: TechwitproExt.TARGET_URLS[target], active: true })
            .then(() => sendResponse({ ok: true }))
            .catch((err) => sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : "Failed to open tab.",
        }));
        return true;
    }
    if (msg.type === "ATTACH_MEDIA_MAIN_WORLD") {
        const senderUrl = sender.url || sender.tab?.url || "";
        const isTrustedPage = /^https:\/\/(www\.)?(dribbble|pinterest)\.com\//i.test(senderUrl);
        const tabId = sender.tab?.id;
        if (!isTrustedPage || typeof tabId !== "number") {
            sendResponse({
                ok: false,
                fileName: msg.fileName || "asset",
                error: "Blocked ATTACH_MEDIA_MAIN_WORLD from untrusted tab.",
            });
            return;
        }
        handleMainWorldMediaAttach(tabId, msg)
            .then((res) => sendResponse(res))
            .catch((err) => sendResponse({
            ok: false,
            fileName: msg.fileName || "asset",
            error: err instanceof Error ? err.message : String(err),
        }));
        return true;
    }
    if (msg.type === "PASTE_HTML_MAIN_WORLD") {
        const senderUrl = sender.url || sender.tab?.url || "";
        const isTrustedPage = /^https:\/\/(www\.)?dribbble\.com\//i.test(senderUrl);
        const tabId = sender.tab?.id;
        if (!isTrustedPage || typeof tabId !== "number") {
            sendResponse({
                ok: false,
                error: "Blocked PASTE_HTML_MAIN_WORLD from untrusted tab.",
            });
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: pasteStructuredHtmlInMainWorld,
            args: [
                typeof msg.editorIndex === "number" ? msg.editorIndex : 0,
                String(msg.html || ""),
                String(msg.plainText || ""),
                Boolean(msg.expectHeading),
                Boolean(msg.expectStrong),
                Boolean(msg.expectLink),
                Boolean(msg.replacePlaceholder),
            ],
        })
            .then((results) => {
            sendResponse(results?.[0]?.result || {
                ok: false,
                error: "executeScript paste returned no result.",
            });
        })
            .catch((err) => sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : String(err),
        }));
        return true;
    }
    if (msg.type === "ARM_CHOOSER_INTERCEPTOR") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse({ armed: false });
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: armFileChooserInterceptorInMainWorld,
        })
            .then((res) => sendResponse(res?.[0]?.result || { armed: false }))
            .catch(() => sendResponse({ armed: false }));
        return true;
    }
    if (msg.type === "READ_CHOOSER_INTERCEPTOR") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse({ triggered: false, inputIndex: -1, accept: "" });
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: readFileChooserInterceptorInMainWorld,
        })
            .then((res) => sendResponse(res?.[0]?.result || { triggered: false, inputIndex: -1, accept: "" }))
            .catch(() => sendResponse({ triggered: false, inputIndex: -1, accept: "" }));
        return true;
    }
    if (msg.type === "ARM_NETWORK_LOGGER") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse({ armed: false });
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: armNetworkLoggerInMainWorld,
        })
            .then((res) => sendResponse(res?.[0]?.result || { armed: false }))
            .catch(() => sendResponse({ armed: false }));
        return true;
    }
    if (msg.type === "READ_NETWORK_LOGS") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse([]);
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: readNetworkLogsInMainWorld,
        })
            .then((res) => sendResponse(res?.[0]?.result || []))
            .catch(() => sendResponse([]));
        return true;
    }
    if (msg.type === "DEBUGGER_CLICK_AT") {
        const senderUrl = sender.url || sender.tab?.url || "";
        const isTrustedPage = /^https:\/\/(www\.)?dribbble\.com\//i.test(senderUrl);
        const tabId = sender.tab?.id;
        if (!isTrustedPage || typeof tabId !== "number") {
            sendResponse({ ok: false, error: "Blocked DEBUGGER_CLICK_AT from untrusted tab." });
            return;
        }
        const x = typeof msg.clickX === "number" ? msg.clickX : -1;
        const y = typeof msg.clickY === "number" ? msg.clickY : -1;
        if (x < 0 || y < 0) {
            sendResponse({ ok: false, error: `Invalid click coordinates (${x}, ${y}).` });
            return;
        }
        handleDebuggerClickAt(tabId, x, y)
            .then((res) => sendResponse(res))
            .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }));
        return true;
    }
    if (msg.type === "DEBUGGER_INSERT_TEXT") {
        const senderUrl = sender.url || sender.tab?.url || "";
        const isTrustedPage = /^https:\/\/(www\.)?dribbble\.com\//i.test(senderUrl);
        const tabId = sender.tab?.id;
        if (!isTrustedPage || typeof tabId !== "number") {
            sendResponse({ ok: false, error: "Blocked DEBUGGER_INSERT_TEXT from untrusted tab." });
            return;
        }
        handleDebuggerInsertText(tabId, String(msg.plainText || ""), Boolean(msg.clearBeforeInsert), msg.debuggerMode === "nudge" ? "nudge" : "insert", typeof msg.editorIndex === "number" ? msg.editorIndex : -1)
            .then((res) => sendResponse(res))
            .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }));
        return true;
    }
    if (msg.type === "PLACE_CURSOR_AT_END") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse({ ok: false, childCount: 0 });
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: placeCursorAtEndInMainWorld,
            args: [typeof msg.editorIndex === "number" ? msg.editorIndex : -1],
        })
            .then((res) => sendResponse(res?.[0]?.result || { ok: false, childCount: 0, editorCount: 0 }))
            .catch(() => sendResponse({ ok: false, childCount: 0, editorCount: 0 }));
        return true;
    }
    if (msg.type === "PLACE_CURSOR_AT_TEXT") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse({ ok: false, reason: "Missing tabId." });
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: placeCursorAtTextInMainWorld,
            args: [String(msg.textNeedle || "")],
        })
            .then((res) => sendResponse(res?.[0]?.result || { ok: false, reason: "No result." }))
            .catch(() => sendResponse({ ok: false, reason: "executeScript failed." }));
        return true;
    }
    if (msg.type === "INSPECT_DOM_LAYOUT") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse({
                editorCount: 0,
                outsideMediaCount: 0,
                summaryLines: ["Missing tabId."],
                hasDragHandles: false,
                hasMoveControls: false,
            });
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: inspectMediaContainerAndControlsInMainWorld,
        })
            .then((res) => sendResponse(res?.[0]?.result || {
            editorCount: 0,
            outsideMediaCount: 0,
            summaryLines: ["No result."],
            hasDragHandles: false,
            hasMoveControls: false,
        }))
            .catch(() => sendResponse({
            editorCount: 0,
            outsideMediaCount: 0,
            summaryLines: ["executeScript failed."],
            hasDragHandles: false,
            hasMoveControls: false,
        }));
        return true;
    }
    if (msg.type === "READ_CONTENT_BLOCK_ORDER") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse([]);
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: readContentBlockOrderInMainWorld,
        })
            .then((res) => sendResponse(res?.[0]?.result || []))
            .catch(() => sendResponse([]));
        return true;
    }
    if (msg.type === "REORDER_CONTENT_BLOCKS_WITH_CONTROLS") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse({ ok: false, movedCount: 0, steps: [], reason: "Missing tabId." });
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: reorderContentBlocksInMainWorld,
            args: [Array.isArray(msg.expectedBlocks) ? msg.expectedBlocks : []],
        })
            .then((res) => sendResponse(res?.[0]?.result || { ok: false, movedCount: 0, steps: [], reason: "No result." }))
            .catch((err) => sendResponse({
            ok: false,
            movedCount: 0,
            steps: [],
            reason: err instanceof Error ? err.message : String(err),
        }));
        return true;
    }
    if (msg.type === "READ_EDITOR_BLOCK_ORDER") {
        const tabId = sender.tab?.id;
        if (typeof tabId !== "number") {
            sendResponse([]);
            return;
        }
        chrome.scripting
            .executeScript({
            target: { tabId },
            world: "MAIN",
            func: readEditorBlockOrderInMainWorld,
        })
            .then((res) => sendResponse(res?.[0]?.result || []))
            .catch(() => sendResponse([]));
        return true;
    }
    if (msg.type === "CLEAR_EXPIRED_DRAFT") {
        TechwitproExt.clearExpiredPendingDraft()
            .then(() => sendResponse({ ok: true }))
            .catch(() => sendResponse({ ok: false }));
        return true;
    }
});
