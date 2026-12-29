interface TechwitproResolvedBlock {
  id: string;
  type: string;
  label?: string;
  content?: string;
  heading?: string;
  body?: string;
  links?: { label: string; url: string }[];
  mediaUrl?: string;
  mediaName?: string;
  mimeType?: string;
}

interface TechwitproDraftPayload {
  postId: string;
  title: string;
  description: string;
  tags: string[];
  imageUrl: string;
  blocks?: TechwitproResolvedBlock[];
  pinterestTitle?: string;
  pinterestDescription?: string;
  pinterestBoard?: string;
  pinterestAltText?: string;
}

type TechwitproTarget = "dribbble" | "pinterest";

interface TechwitproStoredDraft {
  target: TechwitproTarget;
  draft: TechwitproDraftPayload;
  createdAt: number;
  expiresAt: number;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
interface TechwitproLastDraftSummary {
  postId: string;
  target: TechwitproTarget;
  title: string;
  receivedAt: number;
}

type TechwitproBlockProgressState = "pending" | "working" | "done" | "failed";

interface TechwitproProgressItem {
  slotNumber: number;
  label: string;
  kind: "heading" | "text" | "image" | "video" | "divider";
  state: TechwitproBlockProgressState;
  detail?: string;
  error?: string;
  plainText?: string;
  htmlContent?: string;
  mediaUrl?: string;
  fileName?: string;
  onFillActive?: () => boolean;
}

interface TechwitproProgressController {
  setStateLabel(label: string, tone?: "state1" | "waiting" | "state2" | "error"): void;
  setTitleState(state: TechwitproBlockProgressState, detail?: string): void;
  setTagsState(state: TechwitproBlockProgressState, detail?: string): void;
  updateBlock(slotNumber: number, patch: Partial<TechwitproProgressItem>): void;
  showMenuDiagnostics(heading: string, lines: string[]): void;
}

interface TechwitproAttachResult {
  ok: boolean;
  method?: "input" | "prosemirror-drop" | "dropzone";
  inputIndex?: number;
  previewConfirmed?: boolean;
  mediaNodeInEditor?: boolean;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  status?: number;
  error?: string;
}

interface TechwitproExtAPI {
  ALLOWED_DASHBOARD_ORIGINS: readonly string[];
  STORAGE_KEYS: {
    pendingDraft: string;
    lastDraft: string;
    connectedOrigin: string;
    lastConnectedAt: string;
  };
  TARGET_URLS: Record<TechwitproTarget, string>;
  DRAFT_TTL_MS: number;
  isAllowedDashboardOrigin(origin: string): boolean;
  getValidPendingDraft(
    expectedTarget?: TechwitproTarget
  ): Promise<TechwitproStoredDraft | null>;
  clearPendingDraft(): Promise<void>;
  clearExpiredPendingDraft(): Promise<void>;
  describeElement(el: Element | null): string;
  stripMarkdownBold(text: string): string;
  escapeHtml(text: string): string;
  markdownToHtml(markdownText: string, asHeading?: boolean): string;
  copyRichText(plainText: string, htmlContent?: string): Promise<boolean>;
  setNativeInputValue(
    element: HTMLInputElement | HTMLTextAreaElement,
    value: string
  ): void;
  setRichTextValue(element: HTMLElement, text: string): boolean;
  setFormattedRichTextValue(
    element: HTMLElement,
    markdownText: string,
    customHtml?: string
  ): boolean;
  findFieldBySemantics(options: {
    kind: "input" | "textarea" | "editable" | "any-text";
    labelPatterns?: RegExp[];
    placeholderPatterns?: RegExp[];
    ariaPatterns?: RegExp[];
    namePatterns?: RegExp[];
    exclude?: (el: HTMLElement) => boolean;
  }): HTMLElement | null;
  isVisible(el: HTMLElement): boolean;
  dispatchEnterKey(element: HTMLElement): void;
  tryAttachImageFromUrl(
    fileInput: HTMLInputElement | null,
    mediaUrl: string,
    suggestedName: string,
    expectedMime?: string
  ): Promise<boolean>;
  tryAttachMediaDetailed(
    fileInput: HTMLInputElement | null,
    mediaUrl: string,
    suggestedName: string,
    kind: "image" | "video",
    expectedMime?: string
  ): Promise<TechwitproAttachResult>;
  showImageFallbackOverlay(options: {
    imageUrl: string;
    suggestedName: string;
    title?: string;
    message?: string;
  }): void;
  createProgressDrawer(options: {
    title: string;
    tags: string[];
    items: TechwitproProgressItem[];
    getDiagnosticsText: () => string;
  }): TechwitproProgressController;
  showStatusToast(
    message: string,
    variant?: "info" | "success" | "warning"
  ): void;
  sleep(ms: number): Promise<void>;
}

// eslint-disable-next-line no-var, @typescript-eslint/no-unused-vars
declare var TechwitproExt: TechwitproExtAPI;

(function initTechwitproExt() {
  const ALLOWED_DASHBOARD_ORIGINS = [
    "http://localhost:3000",
    "https://publisher.techwitpro.com",
    "https://twp-publisher.vercel.app",
  ] as const;

  const STORAGE_KEYS = {
    pendingDraft: "techwitpro_pending_draft",
    lastDraft: "techwitpro_last_draft",
    connectedOrigin: "techwitpro_connected_origin",
    lastConnectedAt: "techwitpro_last_connected_at",
  } as const;

  const TARGET_URLS: Record<TechwitproTarget, string> = {
    dribbble: "https://dribbble.com/uploads/new",
    pinterest: "https://www.pinterest.com/pin-creation-tool/",
  };

  const DRAFT_TTL_MS = 30 * 60 * 1000; // 30 minutes

  function isAllowedDashboardOrigin(origin: string): boolean {
    return (ALLOWED_DASHBOARD_ORIGINS as readonly string[]).includes(origin);
  }

  function isStoredDraftExpired(record: TechwitproStoredDraft): boolean {
    return (
      typeof record.expiresAt !== "number" || Date.now() >= record.expiresAt
    );
  }

  async function clearPendingDraft(): Promise<void> {
    await chrome.storage.local.remove(STORAGE_KEYS.pendingDraft);
  }

  async function clearExpiredPendingDraft(): Promise<void> {
    const result = await chrome.storage.local.get(STORAGE_KEYS.pendingDraft);
    const stored = result[STORAGE_KEYS.pendingDraft] as
      | TechwitproStoredDraft
      | undefined;
    if (stored && isStoredDraftExpired(stored)) {
      await clearPendingDraft();
    }
  }

  async function getValidPendingDraft(
    expectedTarget?: TechwitproTarget
  ): Promise<TechwitproStoredDraft | null> {
    const result = await chrome.storage.local.get(STORAGE_KEYS.pendingDraft);
    const stored = result[STORAGE_KEYS.pendingDraft] as
      | TechwitproStoredDraft
      | undefined;

    if (!stored || !stored.draft) return null;
    if (isStoredDraftExpired(stored)) {
      await clearPendingDraft();
      return null;
    }
    if (expectedTarget && stored.target !== expectedTarget) return null;
    return stored;
  }

  function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function stripMarkdownBold(text: string): string {
    return text
      .replace(/\*\*/g, "")
      .replace(/__/g, "")
      .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
      .replace(/##/g, "")
      .replace(/`/g, "");
  }

  function escapeHtml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function markdownToHtml(markdownText: string, asHeading = false): string {
    const paragraphs = markdownText.split(/\n{2,}/);
    const tag = asHeading ? "h2" : "p";

    return paragraphs
      .map((block) => {
        const lines = block.split("\n");
        const renderedLines = lines.map((line) => {
          const tokens = line.split(/(\*\*[^*]+\*\*)/g);
          return tokens
            .map((token) => {
              if (
                token.startsWith("**") &&
                token.endsWith("**") &&
                token.length > 4
              ) {
                return `<strong>${escapeHtml(stripMarkdownBold(token.slice(2, -2)))}</strong>`;
              }
              return escapeHtml(stripMarkdownBold(token));
            })
            .join("");
        });
        return `<${tag}>${renderedLines.join("<br>")}</${tag}>`;
      })
      .join("");
  }

  async function copyRichText(
    plainText: string,
    htmlContent?: string
  ): Promise<boolean> {
    const cleanPlain = stripMarkdownBold(plainText);
    try {
      if (
        htmlContent &&
        typeof ClipboardItem === "function" &&
        navigator.clipboard &&
        typeof navigator.clipboard.write === "function"
      ) {
        const item = new ClipboardItem({
          "text/plain": new Blob([cleanPlain], { type: "text/plain" }),
          "text/html": new Blob([htmlContent], { type: "text/html" }),
        });
        await navigator.clipboard.write([item]);
        return true;
      }
      await navigator.clipboard.writeText(cleanPlain);
      return true;
    } catch {
      try {
        await navigator.clipboard.writeText(cleanPlain);
        return true;
      } catch {
        return false;
      }
    }
  }

  function describeElement(el: Element | null): string {
    if (!el) return "(none)";
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    const aria = el.getAttribute("aria-label")
      ? ` aria-label="${el.getAttribute("aria-label")}"`
      : "";
    const ph =
      el.getAttribute("placeholder") || el.getAttribute("data-placeholder");
    const phAttr = ph ? ` placeholder="${ph}"` : "";
    const name = el.getAttribute("name")
      ? ` name="${el.getAttribute("name")}"`
      : "";
    const ce = el.getAttribute("contenteditable")
      ? ` contenteditable="${el.getAttribute("contenteditable")}"`
      : "";
    const accept = el.getAttribute("accept")
      ? ` accept="${el.getAttribute("accept")}"`
      : "";
    return `<${tag}${id}${name}${phAttr}${aria}${ce}${accept}>`;
  }

  function isVisible(el: HTMLElement): boolean {
    if (!el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.opacity === "0"
    ) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function setNativeInputValue(
    element: HTMLInputElement | HTMLTextAreaElement,
    value: string
  ): void {
    element.focus();
    const prototype =
      element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");

    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(element, value);
    } else {
      element.value = value;
    }

    element.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: value,
      })
    );
    element.dispatchEvent(
      new Event("change", { bubbles: true, cancelable: true })
    );
  }

  function emitRichTextEvents(element: HTMLElement, dataText: string): void {
    element.dispatchEvent(
      new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: dataText,
      })
    );
    element.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: dataText,
      })
    );
    element.dispatchEvent(
      new Event("change", { bubbles: true, cancelable: true })
    );
    element.dispatchEvent(
      new KeyboardEvent("keyup", { bubbles: true, key: "Unidentified" })
    );
  }

  function trySyntheticPaste(
    element: HTMLElement,
    plainText: string,
    htmlContent: string
  ): boolean {
    try {
      const dt = new DataTransfer();
      dt.setData("text/plain", plainText);
      dt.setData("text/html", htmlContent);

      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      });

      const before = (element.innerText || element.textContent || "").trim();
      element.dispatchEvent(pasteEvent);
      const after = (element.innerText || element.textContent || "").trim();

      if (after.length > before.length && !after.includes("**")) {
        emitRichTextEvents(element, plainText);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  function setRichTextValue(element: HTMLElement, text: string): boolean {
    const cleanText = stripMarkdownBold(text);
    element.focus();

    // 1. execCommand("insertText") so ProseMirror/TipTap/Draft/Slate registers real input.
    try {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(element);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      const inserted = document.execCommand("insertText", false, cleanText);
      const currentText = (element.innerText || element.textContent || "").trim();
      if (inserted && currentText.length > 0 && !currentText.includes("**")) {
        emitRichTextEvents(element, cleanText);
        return true;
      }
    } catch {
      // Fall through
    }

    // 2. Synthetic ClipboardEvent paste.
    if (
      trySyntheticPaste(
        element,
        cleanText,
        `<p>${escapeHtml(cleanText).replace(/\n/g, "<br>")}</p>`
      )
    ) {
      return true;
    }

    // 3. Fallback paragraph DOM + beforeinput/input/change.
    try {
      element.innerHTML = "";
      const paragraphs = cleanText.split(/\n{2,}/);
      for (const block of paragraphs) {
        const p = document.createElement("p");
        const lines = block.split("\n");
        lines.forEach((line, index) => {
          if (index > 0) p.appendChild(document.createElement("br"));
          p.appendChild(document.createTextNode(line));
        });
        element.appendChild(p);
      }
      emitRichTextEvents(element, cleanText);
      return (element.innerText || element.textContent || "").trim().length > 0;
    } catch {
      return false;
    }
  }

  function setFormattedRichTextValue(
    element: HTMLElement,
    markdownText: string,
    customHtml?: string
  ): boolean {
    const plain = stripMarkdownBold(markdownText);
    const html = customHtml || markdownToHtml(markdownText, false);
    element.focus();

    try {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(element);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    } catch {
      // Ignore selection error
    }

    // 1. Synthetic HTML paste (real <strong> bold & clickable <a> links!).
    if (trySyntheticPaste(element, plain, html)) {
      return true;
    }

    // 2. execCommand insertHTML.
    try {
      const ok = document.execCommand("insertHTML", false, html);
      const currentText = (element.innerText || element.textContent || "").trim();
      if (ok && currentText.length > 0 && !currentText.includes("**")) {
        emitRichTextEvents(element, plain);
        return true;
      }
    } catch {
      // Fall through
    }

    // 3. execCommand bold + insertText token by token.
    try {
      document.execCommand("selectAll", false);
      document.execCommand("delete", false);
      let anyInserted = false;
      const paragraphs = markdownText.split(/\n{2,}/);
      paragraphs.forEach((block, pIdx) => {
        if (pIdx > 0) document.execCommand("insertParagraph", false);
        const lines = block.split("\n");
        lines.forEach((line, lIdx) => {
          if (lIdx > 0) document.execCommand("insertLineBreak", false);
          for (const token of line.split(/(\*\*[^*]+\*\*)/g)) {
            if (!token) continue;
            if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
              document.execCommand("bold", false);
              if (
                document.execCommand(
                  "insertText",
                  false,
                  stripMarkdownBold(token.slice(2, -2))
                )
              ) {
                anyInserted = true;
              }
              document.execCommand("bold", false);
            } else if (
              document.execCommand("insertText", false, stripMarkdownBold(token))
            ) {
              anyInserted = true;
            }
          }
        });
      });
      const currentText = (element.innerText || element.textContent || "").trim();
      if (anyInserted && currentText.length > 0 && !currentText.includes("**")) {
        emitRichTextEvents(element, plain);
        return true;
      }
    } catch {
      // Fall through
    }

    // 4. Direct DOM <strong> nodes (never raw **).
    try {
      element.innerHTML = "";
      const paragraphs = markdownText.split(/\n{2,}/);
      for (const block of paragraphs) {
        const p = document.createElement("p");
        const lines = block.split("\n");
        lines.forEach((line, lineIndex) => {
          if (lineIndex > 0) p.appendChild(document.createElement("br"));
          for (const part of line.split(/(\*\*[^*]+\*\*)/g)) {
            if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
              const strong = document.createElement("strong");
              strong.textContent = stripMarkdownBold(part.slice(2, -2));
              p.appendChild(strong);
            } else if (part.length > 0) {
              p.appendChild(document.createTextNode(stripMarkdownBold(part)));
            }
          }
        });
        element.appendChild(p);
      }
      emitRichTextEvents(element, plain);
      const currentText = (element.innerText || element.textContent || "").trim();
      if (currentText.length > 0 && !currentText.includes("**")) {
        return true;
      }
    } catch {
      // Fall through
    }

    return setRichTextValue(element, plain);
  }

  function dispatchEnterKey(element: HTMLElement): void {
    const init: KeyboardEventInit = {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
    };
    element.dispatchEvent(new KeyboardEvent("keydown", init));
    element.dispatchEvent(new KeyboardEvent("keypress", init));
    element.dispatchEvent(new KeyboardEvent("keyup", init));
  }

  function matchesAny(text: string, patterns?: RegExp[]): boolean {
    if (!patterns || patterns.length === 0 || !text) return false;
    return patterns.some((pattern) => pattern.test(text));
  }

  function getLabelText(el: HTMLElement): string {
    const parts: string[] = [];
    if (el.id) {
      const escapedId =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(el.id)
          : el.id;
      const label = document.querySelector(`label[for="${escapedId}"]`);
      if (label?.textContent) parts.push(label.textContent.trim());
    }
    const parentLabel = el.closest("label");
    if (parentLabel?.textContent) parts.push(parentLabel.textContent.trim());
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      for (const refId of labelledBy.split(/\s+/)) {
        const refEl = document.getElementById(refId);
        if (refEl?.textContent) parts.push(refEl.textContent.trim());
      }
    }
    return parts.join(" ").trim();
  }

  function getPlaceholderText(el: HTMLElement): string {
    return (
      el.getAttribute("placeholder") ||
      el.getAttribute("data-placeholder") ||
      el.getAttribute("data-slate-placeholder") ||
      ""
    ).trim();
  }

  function queryCandidates(
    kind: "input" | "textarea" | "editable" | "any-text"
  ): HTMLElement[] {
    let selector = "";
    if (kind === "input") {
      selector =
        'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="password"])';
    } else if (kind === "textarea") {
      selector = "textarea";
    } else if (kind === "editable") {
      selector =
        '[contenteditable="true"], [contenteditable=""], [role="textbox"]';
    } else {
      selector =
        'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="password"]), textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]';
    }

    return Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
      (el) => !el.hasAttribute("disabled") && isVisible(el)
    );
  }

  function findFieldBySemantics(options: {
    kind: "input" | "textarea" | "editable" | "any-text";
    labelPatterns?: RegExp[];
    placeholderPatterns?: RegExp[];
    ariaPatterns?: RegExp[];
    namePatterns?: RegExp[];
    exclude?: (el: HTMLElement) => boolean;
  }): HTMLElement | null {
    const candidates = queryCandidates(options.kind).filter((el) =>
      options.exclude ? !options.exclude(el) : true
    );

    for (const el of candidates) {
      const aria = (el.getAttribute("aria-label") || "").trim();
      if (matchesAny(aria, options.ariaPatterns)) return el;
    }
    for (const el of candidates) {
      if (matchesAny(getLabelText(el), options.labelPatterns)) return el;
    }
    for (const el of candidates) {
      if (matchesAny(getPlaceholderText(el), options.placeholderPatterns)) {
        return el;
      }
    }
    for (const el of candidates) {
      const nameOrId = `${el.getAttribute("name") || ""} ${el.id || ""}`.trim();
      if (matchesAny(nameOrId, options.namePatterns)) return el;
    }
    return null;
  }

  function extensionFromMime(mimeType: string): string {
    const map: Record<string, string> = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
      "image/gif": "gif",
      "video/mp4": "mp4",
      "video/webm": "webm",
      "video/quicktime": "mov",
    };
    return map[mimeType.toLowerCase()] || "bin";
  }

  function sanitizeFilename(raw: string, fallbackExt: string): string {
    if (/\.[a-z0-9]{2,4}$/i.test(raw)) {
      return raw.replace(/[^a-zA-Z0-9._-]+/g, "-");
    }
    const cleaned = raw
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50);
    return `${cleaned || "techwitpro-asset"}.${fallbackExt}`;
  }

  async function tryAttachMediaDetailed(
    fileInput: HTMLInputElement | null,
    mediaUrl: string,
    suggestedName: string,
    kind: "image" | "video",
    expectedMime?: string
  ): Promise<TechwitproAttachResult> {
    const fileName = sanitizeFilename(
      suggestedName,
      kind === "video" ? "mp4" : "png"
    );
    if (!mediaUrl || !/^https?:\/\//i.test(mediaUrl)) {
      return { ok: false, fileName, error: `Invalid ${kind} URL.` };
    }
    if (!fileInput) {
      return {
        ok: false,
        fileName,
        error: `No matching ${kind} file input found.`,
      };
    }
    try {
      const res = await fetch(mediaUrl, { mode: "cors" });
      if (!res.ok) {
        return {
          ok: false,
          fileName,
          status: res.status,
          error: `HTTP ${res.status} fetching ${fileName}`,
        };
      }
      const blob = await res.blob();
      const mimeType =
        (blob.type && blob.type !== "application/octet-stream"
          ? blob.type
          : expectedMime) || (kind === "video" ? "video/mp4" : "image/png");
      const file = new File([blob], fileName, { type: mimeType });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      fileInput.files = transfer.files;
      fileInput.dispatchEvent(new Event("input", { bubbles: true }));
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      return {
        ok: Boolean(fileInput.files && fileInput.files.length > 0),
        method: "input",
        fileName,
        mimeType,
        sizeBytes: blob.size,
        status: res.status,
      };
    } catch (err) {
      return {
        ok: false,
        fileName,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async function tryAttachImageFromUrl(
    fileInput: HTMLInputElement | null,
    mediaUrl: string,
    suggestedName: string,
    expectedMime?: string
  ): Promise<boolean> {
    const result = await tryAttachMediaDetailed(
      fileInput,
      mediaUrl,
      suggestedName,
      "image",
      expectedMime
    );
    return result.ok;
  }

  async function triggerDownload(url: string, filename: string): Promise<boolean> {
    try {
      const res = await fetch(url, { mode: "cors" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = sanitizeFilename(
        filename,
        extensionFromMime(blob.type || "png")
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
      return true;
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
      return false;
    }
  }

  function removeExistingElement(id: string): void {
    const existing = document.getElementById(id);
    if (existing) existing.remove();
  }

  function showImageFallbackOverlay(options: {
    imageUrl: string;
    suggestedName: string;
    title?: string;
    message?: string;
  }): void {
    const overlayId = "techwitpro-image-overlay";
    removeExistingElement(overlayId);

    const container = document.createElement("div");
    container.id = overlayId;
    container.style.cssText = [
      "position: fixed",
      "right: 20px",
      "bottom: 20px",
      "z-index: 2147483647",
      "width: 280px",
      "border-radius: 14px",
      "border: 1px solid #d4d4d8",
      "background: #ffffff",
      "color: #18181b",
      "box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16)",
      "padding: 14px",
      "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      "font-size: 13px",
      "line-height: 1.4",
    ].join(";");

    const header = document.createElement("div");
    header.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;";
    const title = document.createElement("strong");
    title.textContent = options.title || "Drag the image here";
    title.style.cssText = "font-size:13px;font-weight:600;";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "×";
    closeBtn.style.cssText =
      "border:none;background:transparent;color:#71717a;font-size:18px;line-height:1;cursor:pointer;";
    closeBtn.addEventListener("click", () => container.remove());
    header.appendChild(title);
    header.appendChild(closeBtn);

    const desc = document.createElement("p");
    desc.textContent =
      options.message ||
      "Automatic file attach failed. Download the image and drag it onto the upload area.";
    desc.style.cssText = "margin:0 0 10px 0;color:#52525b;font-size:12px;";

    const downloadBtn = document.createElement("button");
    downloadBtn.type = "button";
    downloadBtn.textContent = "Download image";
    downloadBtn.style.cssText =
      "width:100%;border:none;border-radius:10px;background:#18181b;color:#ffffff;font-size:12px;font-weight:600;padding:8px 12px;cursor:pointer;";
    downloadBtn.addEventListener("click", () => {
      void triggerDownload(options.imageUrl, options.suggestedName);
    });

    container.appendChild(header);
    container.appendChild(desc);
    container.appendChild(downloadBtn);
    document.body.appendChild(container);
  }

  function stateBadgeStyle(state: TechwitproBlockProgressState): {
    label: string;
    bg: string;
    color: string;
    border: string;
    cardBg: string;
  } {
    if (state === "done") {
      return {
        label: "Done",
        bg: "#d1fae5",
        color: "#065f46",
        border: "#a7f3d0",
        cardBg: "#ecfdf5",
      };
    }
    if (state === "working") {
      return {
        label: "Working…",
        bg: "#dbeafe",
        color: "#1e40af",
        border: "#93c5fd",
        cardBg: "#eff6ff",
      };
    }
    if (state === "failed") {
      return {
        label: "Failed",
        bg: "#fee2e2",
        color: "#991b1b",
        border: "#fca5a5",
        cardBg: "#fef2f2",
      };
    }
    return {
      label: "Pending",
      bg: "#f4f4f5",
      color: "#52525b",
      border: "#e4e4e7",
      cardBg: "#fafafa",
    };
  }

  /**
   * Live progress drawer showing each block transitioning
   * pending -> working -> done / failed in real time.
   * Copy / Fill Active / Download appear ONLY as fallback when a block fails.
   */
  function createProgressDrawer(options: {
    title: string;
    tags: string[];
    items: TechwitproProgressItem[];
    getDiagnosticsText: () => string;
  }): TechwitproProgressController {
    const overlayId = "techwitpro-helper-drawer";
    removeExistingElement(overlayId);

    const container = document.createElement("div");
    container.id = overlayId;
    container.style.cssText = [
      "position: fixed",
      "right: 16px",
      "bottom: 16px",
      "z-index: 2147483647",
      "width: 360px",
      "max-height: 82vh",
      "display: flex",
      "flex-direction: column",
      "border-radius: 14px",
      "border: 1px solid #d4d4d8",
      "background: #ffffff",
      "color: #18181b",
      "box-shadow: 0 16px 40px rgba(0, 0, 0, 0.2)",
      "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      "font-size: 12px",
      "line-height: 1.4",
      "overflow: hidden",
    ].join(";");

    const header = document.createElement("div");
    header.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-bottom:1px solid #e4e4e7;background:#fafafa;";
    const titleWrap = document.createElement("div");
    titleWrap.style.cssText = "display:flex;flex-direction:column;gap:2px;";
    const headTitle = document.createElement("strong");
    headTitle.textContent = "Techwitpro Automation Progress";
    headTitle.style.cssText = "font-size:13px;font-weight:600;";
    const statePill = document.createElement("span");
    statePill.id = "techwitpro-state-pill";
    statePill.textContent = "Detecting page state…";
    statePill.style.cssText =
      "display:inline-flex;align-self:flex-start;font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;background:#f4f4f5;color:#52525b;border:1px solid #e4e4e7;";
    titleWrap.appendChild(headTitle);
    titleWrap.appendChild(statePill);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Close progress");
    closeBtn.style.cssText =
      "border:none;background:transparent;color:#71717a;font-size:18px;line-height:1;cursor:pointer;";
    closeBtn.addEventListener("click", () => container.remove());
    header.appendChild(titleWrap);
    header.appendChild(closeBtn);
    container.appendChild(header);

    const scrollBody = document.createElement("div");
    scrollBody.style.cssText = "padding:10px 12px;overflow-y:auto;flex:1;";

    // Meta card (Title + Tags)
    const metaCard = document.createElement("div");
    metaCard.style.cssText =
      "border:1px solid #e4e4e7;border-radius:10px;padding:8px 10px;margin-bottom:8px;background:#f8fafc;";

    const titleRow = document.createElement("div");
    titleRow.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px;";
    const titleInfo = document.createElement("span");
    titleInfo.textContent = "Title: Pending";
    titleInfo.style.cssText = "font-size:11px;font-weight:600;color:#52525b;";
    const titleBadge = document.createElement("span");
    titleBadge.textContent = "Pending";
    titleBadge.style.cssText =
      "font-size:10px;font-weight:600;padding:1px 6px;border-radius:999px;background:#f4f4f5;color:#52525b;";
    titleRow.appendChild(titleInfo);
    titleRow.appendChild(titleBadge);
    metaCard.appendChild(titleRow);

    const tagsRow = document.createElement("div");
    tagsRow.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;gap:6px;";
    const tagsInfo = document.createElement("span");
    tagsInfo.textContent = `Tags (${options.tags.length}): Watching Publish drawer…`;
    tagsInfo.style.cssText = "font-size:11px;font-weight:600;color:#52525b;";
    const tagsBadge = document.createElement("span");
    tagsBadge.textContent = "Waiting";
    tagsBadge.style.cssText =
      "font-size:10px;font-weight:600;padding:1px 6px;border-radius:999px;background:#f4f4f5;color:#52525b;";
    tagsRow.appendChild(tagsInfo);
    tagsRow.appendChild(tagsBadge);
    metaCard.appendChild(tagsRow);

    scrollBody.appendChild(metaCard);

    const diagBox = document.createElement("div");
    diagBox.id = "techwitpro-menu-diagnostics";
    diagBox.style.cssText = "display:none;margin-bottom:8px;border:1px solid #f59e0b;border-radius:10px;background:#fffbeb;padding:8px;";
    scrollBody.appendChild(diagBox);

    const blockCards = new Map<
      number,
      {
        card: HTMLDivElement;
        badge: HTMLSpanElement;
        detailEl: HTMLDivElement;
        fallbackEl: HTMLDivElement;
        item: TechwitproProgressItem;
      }
    >();

    const renderFallbackActions = (
      holder: HTMLDivElement,
      item: TechwitproProgressItem
    ) => {
      holder.innerHTML = "";
      if (item.state !== "failed") return;

      if (item.error) {
        const err = document.createElement("div");
        err.textContent = item.error;
        err.style.cssText =
          "font-size:10px;color:#991b1b;background:#ffffff;border:1px solid #fecaca;border-radius:6px;padding:4px 6px;margin-top:5px;word-break:break-word;";
        holder.appendChild(err);
      }

      if (item.mediaUrl) {
        const dlBtn = document.createElement("button");
        dlBtn.type = "button";
        dlBtn.textContent = `Download ${item.kind} (${item.fileName || "file"})`;
        dlBtn.style.cssText =
          "width:100%;margin-top:5px;border:none;border-radius:6px;background:#18181b;color:#ffffff;font-size:11px;font-weight:600;padding:5px 8px;cursor:pointer;";
        dlBtn.addEventListener("click", async () => {
          dlBtn.disabled = true;
          dlBtn.textContent = "Downloading…";
          const ok = await triggerDownload(
            item.mediaUrl!,
            item.fileName || `${item.kind}.${item.kind === "video" ? "mp4" : "png"}`
          );
          dlBtn.textContent = ok ? "Downloaded — drag to slot" : "Opened file";
          dlBtn.disabled = false;
        });
        holder.appendChild(dlBtn);
      } else if (item.plainText || item.htmlContent) {
        const row = document.createElement("div");
        row.style.cssText = "display:flex;gap:6px;margin-top:5px;";
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.textContent = item.htmlContent ? "Copy Bold" : "Copy";
        copyBtn.style.cssText =
          "flex:1;border:1px solid #d4d4d8;border-radius:6px;background:#ffffff;color:#18181b;font-size:11px;font-weight:600;padding:4px 8px;cursor:pointer;";
        copyBtn.addEventListener("click", async () => {
          const ok = await copyRichText(item.plainText || "", item.htmlContent);
          copyBtn.textContent = ok ? "Copied!" : "Failed";
          window.setTimeout(
            () => (copyBtn.textContent = item.htmlContent ? "Copy Bold" : "Copy"),
            1500
          );
        });
        row.appendChild(copyBtn);

        if (item.onFillActive) {
          const fillBtn = document.createElement("button");
          fillBtn.type = "button";
          fillBtn.textContent = "Fill Active";
          fillBtn.style.cssText =
            "flex:1;border:none;border-radius:6px;background:#18181b;color:#ffffff;font-size:11px;font-weight:600;padding:4px 8px;cursor:pointer;";
          fillBtn.addEventListener("click", () => {
            if (item.onFillActive?.()) {
              updateBlock(item.slotNumber, {
                state: "done",
                detail: "Filled active editor",
                error: undefined,
              });
            } else {
              fillBtn.textContent = "Click block first";
              window.setTimeout(() => (fillBtn.textContent = "Fill Active"), 1600);
            }
          });
          row.appendChild(fillBtn);
        }
        holder.appendChild(row);
      }
    };

    for (const rawItem of options.items) {
      const item = { ...rawItem };
      const st = stateBadgeStyle(item.state);

      const card = document.createElement("div");
      card.style.cssText = `border:1px solid ${st.border};border-radius:10px;padding:7px 9px;margin-bottom:6px;background:${st.cardBg};`;

      const row = document.createElement("div");
      row.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;gap:6px;";
      const nameEl = document.createElement("span");
      nameEl.textContent = `#${item.slotNumber} ${item.label}`;
      nameEl.style.cssText = "font-weight:600;color:#18181b;font-size:11px;";
      const badge = document.createElement("span");
      badge.textContent = st.label;
      badge.style.cssText = `font-size:10px;font-weight:600;padding:1px 6px;border-radius:999px;background:${st.bg};color:${st.color};`;
      row.appendChild(nameEl);
      row.appendChild(badge);
      card.appendChild(row);

      const detailEl = document.createElement("div");
      detailEl.textContent = item.detail || "";
      detailEl.style.cssText =
        "font-size:10px;color:#52525b;margin-top:2px;";
      card.appendChild(detailEl);

      const fallbackEl = document.createElement("div");
      renderFallbackActions(fallbackEl, item);
      card.appendChild(fallbackEl);

      blockCards.set(item.slotNumber, {
        card,
        badge,
        detailEl,
        fallbackEl,
        item,
      });
      scrollBody.appendChild(card);
    }

    container.appendChild(scrollBody);

    const footer = document.createElement("div");
    footer.style.cssText =
      "padding:7px 12px;border-top:1px solid #e4e4e7;background:#fafafa;";
    const diagBtn = document.createElement("button");
    diagBtn.type = "button";
    diagBtn.textContent = "Copy DOM diagnostics";
    diagBtn.style.cssText =
      "width:100%;border:1px dashed #a1a1aa;border-radius:6px;background:#ffffff;color:#52525b;font-size:11px;font-weight:600;padding:4px 8px;cursor:pointer;";
    diagBtn.addEventListener("click", async () => {
      const ok = await copyRichText(options.getDiagnosticsText());
      diagBtn.textContent = ok ? "Diagnostics copied!" : "Copy failed";
      window.setTimeout(() => (diagBtn.textContent = "Copy DOM diagnostics"), 1800);
    });
    footer.appendChild(diagBtn);
    container.appendChild(footer);

    document.body.appendChild(container);

    const updateBlock = (
      slotNumber: number,
      patch: Partial<TechwitproProgressItem>
    ) => {
      const entry = blockCards.get(slotNumber);
      if (!entry) return;
      Object.assign(entry.item, patch);
      const st = stateBadgeStyle(entry.item.state);
      entry.card.style.borderColor = st.border;
      entry.card.style.background = st.cardBg;
      entry.badge.textContent = st.label;
      entry.badge.style.background = st.bg;
      entry.badge.style.color = st.color;
      entry.detailEl.textContent = entry.item.detail || "";
      renderFallbackActions(entry.fallbackEl, entry.item);
    };

    return {
      setStateLabel(label, tone = "state1") {
        statePill.textContent = label;
        if (tone === "state2") {
          statePill.style.background = "#d1fae5";
          statePill.style.color = "#065f46";
          statePill.style.borderColor = "#6ee7b7";
        } else if (tone === "waiting") {
          statePill.style.background = "#fef3c7";
          statePill.style.color = "#92400e";
          statePill.style.borderColor = "#fcd34d";
        } else if (tone === "error") {
          statePill.style.background = "#fee2e2";
          statePill.style.color = "#991b1b";
          statePill.style.borderColor = "#fca5a5";
        } else {
          statePill.style.background = "#dbeafe";
          statePill.style.color = "#1e40af";
          statePill.style.borderColor = "#93c5fd";
        }
      },
      setTitleState(state, detail) {
        const st = stateBadgeStyle(state);
        titleInfo.textContent = `Title: ${detail || st.label}`;
        titleBadge.textContent = st.label;
        titleBadge.style.background = st.bg;
        titleBadge.style.color = st.color;
      },
      setTagsState(state, detail) {
        const st = stateBadgeStyle(state);
        tagsInfo.textContent = `Tags (${options.tags.length}): ${detail || st.label}`;
        tagsBadge.textContent = st.label;
        tagsBadge.style.background = st.bg;
        tagsBadge.style.color = st.color;
      },
      updateBlock,
      showMenuDiagnostics(headingText, lines) {
        diagBox.style.display = "block";
        diagBox.innerHTML = "";
        const h = document.createElement("strong");
        h.textContent = headingText;
        h.style.cssText =
          "display:block;font-size:11px;color:#92400e;margin-bottom:4px;";
        diagBox.appendChild(h);

        const pre = document.createElement("pre");
        pre.textContent = lines.join("\n");
        pre.style.cssText =
          "margin:0;max-height:140px;overflow:auto;font-size:10px;line-height:1.35;color:#451a03;background:#ffffff;border:1px solid #fde68a;border-radius:6px;padding:6px;white-space:pre-wrap;word-break:break-word;";
        diagBox.appendChild(pre);
      },
    };
  }

  function showStatusToast(
    message: string,
    variant: "info" | "success" | "warning" = "info"
  ): void {
    const toastId = "techwitpro-status-toast";
    removeExistingElement(toastId);

    const palette =
      variant === "success"
        ? { bg: "#ecfdf5", border: "#a7f3d0", text: "#065f46" }
        : variant === "warning"
          ? { bg: "#fffbeb", border: "#fde68a", text: "#92400e" }
          : { bg: "#f4f4f5", border: "#d4d4d8", text: "#18181b" };

    const toast = document.createElement("div");
    toast.id = toastId;
    toast.textContent = message;
    toast.style.cssText = [
      "position: fixed",
      "left: 50%",
      "bottom: 20px",
      "transform: translateX(-50%)",
      "z-index: 2147483647",
      `background: ${palette.bg}`,
      `border: 1px solid ${palette.border}`,
      `color: ${palette.text}`,
      "border-radius: 999px",
      "padding: 8px 16px",
      "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      "font-size: 12px",
      "font-weight: 600",
      "box-shadow: 0 8px 24px rgba(0,0,0,0.12)",
      "max-width: calc(100vw - 32px)",
      "text-align: center",
    ].join(";");

    document.body.appendChild(toast);
    window.setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, 6000);
  }

  globalThis.TechwitproExt = {
    ALLOWED_DASHBOARD_ORIGINS,
    STORAGE_KEYS,
    TARGET_URLS,
    DRAFT_TTL_MS,
    isAllowedDashboardOrigin,
    getValidPendingDraft,
    clearPendingDraft,
    clearExpiredPendingDraft,
    describeElement,
    stripMarkdownBold,
    escapeHtml,
    markdownToHtml,
    copyRichText,
    setNativeInputValue,
    setRichTextValue,
    setFormattedRichTextValue,
    findFieldBySemantics,
    isVisible,
    dispatchEnterKey,
    tryAttachImageFromUrl,
    tryAttachMediaDetailed,
    showImageFallbackOverlay,
    createProgressDrawer,
    showStatusToast,
    sleep,
  };
})();
