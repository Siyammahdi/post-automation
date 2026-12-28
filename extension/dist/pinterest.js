"use strict";
(function initPinterestAutofill() {
    async function findFileInput() {
        const imageInput = document.querySelector('input[type="file"][accept*="image"]');
        if (imageInput)
            return imageInput;
        return document.querySelector('input[type="file"]');
    }
    function findTitleField() {
        return TechwitproExt.findFieldBySemantics({
            kind: "any-text",
            ariaPatterns: [/add a title/i, /enter a title/i, /\btitle\b/i],
            labelPatterns: [/\btitle\b/i],
            placeholderPatterns: [/add a title/i, /enter a title/i, /\btitle\b/i],
            namePatterns: [/title/i],
        });
    }
    function findDescriptionField(titleEl) {
        return TechwitproExt.findFieldBySemantics({
            kind: "any-text",
            ariaPatterns: [
                /tell everyone what your pin is about/i,
                /detailed description/i,
                /\bdescription\b/i,
            ],
            labelPatterns: [/\bdescription\b/i],
            placeholderPatterns: [
                /tell everyone what your pin is about/i,
                /add a detailed description/i,
                /\bdescription\b/i,
            ],
            namePatterns: [/description/i],
            exclude: (el) => el === titleEl,
        });
    }
    function findAltTextField(titleEl, descriptionEl) {
        return TechwitproExt.findFieldBySemantics({
            kind: "any-text",
            ariaPatterns: [
                /add alternative text/i,
                /alt\s*text/i,
                /alternative\s*text/i,
                /explain what people can see/i,
            ],
            labelPatterns: [/alt\s*text/i, /alternative\s*text/i],
            placeholderPatterns: [
                /explain what people can see/i,
                /describe (?:your|the) (?:pin|image)/i,
                /alt\s*text/i,
                /alternative\s*text/i,
            ],
            namePatterns: [/alt[-_]?text/i],
            exclude: (el) => el === titleEl || el === descriptionEl,
        });
    }
    function tryExpandAltTextSection() {
        const controls = Array.from(document.querySelectorAll('button, summary, [role="button"]'));
        for (const control of controls) {
            if (!TechwitproExt.isVisible(control))
                continue;
            const text = (control.textContent || "").trim();
            const aria = (control.getAttribute("aria-label") || "").trim();
            if (/^(add\s+)?alt\s*text$/i.test(text) ||
                /^more\s+options$/i.test(text) ||
                /^(add\s+)?alt\s*text$/i.test(aria)) {
                control.click();
                return true;
            }
        }
        return false;
    }
    function fillTextOrEditable(element, value) {
        if (element instanceof HTMLTextAreaElement ||
            element instanceof HTMLInputElement) {
            TechwitproExt.setNativeInputValue(element, value);
            return true;
        }
        return TechwitproExt.setRichTextValue(element, value);
    }
    async function waitForFields(timeoutMs) {
        const start = Date.now();
        let expandedAlt = false;
        while (Date.now() - start < timeoutMs) {
            const titleEl = findTitleField();
            const descriptionEl = findDescriptionField(titleEl);
            let altTextEl = findAltTextField(titleEl, descriptionEl);
            if (!altTextEl && (titleEl || descriptionEl) && !expandedAlt) {
                expandedAlt = tryExpandAltTextSection();
                if (expandedAlt) {
                    await TechwitproExt.sleep(350);
                    altTextEl = findAltTextField(titleEl, descriptionEl);
                }
            }
            if (titleEl || descriptionEl || altTextEl) {
                return { titleEl, descriptionEl, altTextEl };
            }
            await TechwitproExt.sleep(400);
        }
        const titleEl = findTitleField();
        const descriptionEl = findDescriptionField(titleEl);
        const altTextEl = findAltTextField(titleEl, descriptionEl);
        return { titleEl, descriptionEl, altTextEl };
    }
    async function run() {
        const stored = await TechwitproExt.getValidPendingDraft("pinterest");
        if (!stored) {
            return;
        }
        const { draft } = stored;
        const pinTitle = draft.pinterestTitle || draft.title;
        const pinDescription = draft.pinterestDescription || draft.description;
        const pinAltText = draft.pinterestAltText || "";
        const suggestedName = pinTitle || "techwitpro-pinterest-pin";
        let fileInput = await findFileInput();
        if (!fileInput) {
            await TechwitproExt.sleep(800);
            fileInput = await findFileInput();
        }
        const imageAttached = await TechwitproExt.tryAttachImageFromUrl(fileInput, draft.imageUrl, suggestedName);
        if (!imageAttached) {
            TechwitproExt.showImageFallbackOverlay({
                imageUrl: draft.imageUrl,
                suggestedName,
                title: "Drag the image here",
                message: "Could not attach the image automatically. Download it below and drag it onto Pinterest's upload area. Select your board manually.",
            });
        }
        const waitMs = imageAttached ? 15000 : 30000;
        const { titleEl, descriptionEl, altTextEl } = await waitForFields(waitMs);
        const filled = [];
        if (imageAttached)
            filled.push("image");
        if (titleEl && pinTitle) {
            if (fillTextOrEditable(titleEl, pinTitle)) {
                filled.push("title");
            }
        }
        if (descriptionEl && pinDescription) {
            if (fillTextOrEditable(descriptionEl, pinDescription)) {
                filled.push("description");
            }
        }
        if (altTextEl && pinAltText) {
            if (fillTextOrEditable(altTextEl, pinAltText)) {
                filled.push("alt text");
            }
        }
        // Always clear pending draft after fill attempt.
        await TechwitproExt.clearPendingDraft();
        if (filled.length > 0) {
            const boardHint = draft.pinterestBoard
                ? ` Choose board "${draft.pinterestBoard}" manually and click Publish.`
                : " Choose your board manually and click Publish.";
            TechwitproExt.showStatusToast(`Techwitpro filled: ${filled.join(", ")}.${boardHint}`, "success");
        }
        else {
            TechwitproExt.showStatusToast("Techwitpro could not locate Pinterest form fields yet. Please check the page layout.", "warning");
        }
    }
    void run();
})();
