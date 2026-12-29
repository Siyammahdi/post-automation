# Techwitpro Design Publisher Chrome Extension (MV3)

Plain TypeScript Manifest V3 extension that auto-fills **Dribbble** (flexible ordered block posts) and **Pinterest** upload pages from approved drafts in the Techwitpro dashboard.

> **No auto-publishing.** The designer always reviews the filled fields and clicks **Publish** herself.

## Permissions & Security

- **Permissions**: `storage`, `tabs`
- **Host permissions**: `dribbble.com`, `pinterest.com`, `www.pinterest.com`, `http://localhost:3000`, `https://publisher.techwitpro.com`, and `https://twp-publisher.vercel.app`.
- **Origin validation**: `dashboard.ts` and `background.ts` only accept messages from origins in `ALLOWED_DASHBOARD_ORIGINS` (`extension/src/shared.ts`).
- **Draft TTL**: Pending drafts expire after **30 minutes** and are cleared immediately after an autofill attempt completes.

### Updating your production dashboard origin

Add/replace the dashboard origin in both:

1. `extension/manifest.json` (`host_permissions` and `content_scripts[0].matches`)
2. `extension/src/shared.ts` (`ALLOWED_DASHBOARD_ORIGINS`)

Then recompile and reload the extension in Chrome.

## Build

From the repository root (`post-dashboard/`):

```powershell
.\node_modules\.bin\tsc.cmd -p extension/tsconfig.json
```

Compiled classic JS files are emitted to `extension/dist/`.

## Install Steps for the Designer (no terminal)

The install dialog in the dashboard walks the designer through it,
one step at a time, in Bangla (English toggle available). It is a
plain zip download flow, zero choices:

1. Click **Zip download koro**. The zip downloads to Downloads.
2. Click Chrome's download icon, then the folder icon beside
   `techwitpro-extension.zip` (Explorer opens in Downloads with the
   zip selected). Right-click the zip (do not double-click), click
   **Extract All**, then **Extract**. This creates
   `Downloads/techwitpro-extension` with `manifest.json` at its root.
3. Click **Copy** in the dialog to copy `chrome://extensions`, then
   press **Ctrl+T**, **Ctrl+V**, **Enter**.
4. Toggle **Developer mode** ON (top-right corner).
5. Click **Load unpacked** and select the
   `Downloads/techwitpro-extension` folder (the folder, not the zip).
6. The dashboard detects the extension and shows
   **Extension connected**.

The zip is generated during `npm run build` (not committed to git),
so it always matches the deployed extension code. Files sit at the
zip root (`manifest.json`, `popup.html`, `dist/*.js`) with no wrapping
folder: Windows Extract All creates the `techwitpro-extension` folder
itself, so wrapping would nest folders and Load unpacked would fail
with "Manifest file is missing".

Updates: download the new zip, extract it in Downloads replacing the
old folder's files (**Replace / Replace all** if asked), copy
`chrome://extensions` again (**Ctrl+T**, **Ctrl+V**, **Enter**), then
click the reload ⟳ icon on the Techwitpro card.

### Rebuilding the zip after extension changes

```powershell
.
ode_modules\.bin	sc.cmd -p extension/tsconfig.json
npm run package:extension
```

This regenerates `public/techwitpro-extension.zip` (pure Node, no
extra dependencies; gitignored and also rebuilt on every deploy).
Bump `version` in `extension/manifest.json` when the extension changes.

## How to Test

### 1. Dribbble Flexible Block Fill

1. Open an **approved** draft at `/posts/[id]` (with any block order, 1 image or 3+ images/videos).
2. Click **Open Dribbble Upload**.
3. The extension sends the ordered enabled `blocks`, `title`, and up to **19 tags** to `https://dribbble.com/uploads/new`.
4. Verify:
   - **Title** and up to **19 tags** (Enter-to-add) are filled.
   - Enabled blocks are processed in exact draft order (`heading`/`text` filled, `**Bold**` converted to `<strong>` inside rich-text editors).
   - If a block type (e.g., heading/text/divider) cannot be added programmatically, a pause overlay appears with **Copy text** and **Continue** so the designer can insert it and resume filling remaining blocks.
   - Any media block (cover image, extra images, videos, promo video) that cannot attach automatically appears in the **Manual Media Slots** overlay in exact order with its own **Download** button.
   - **Publish** is never clicked.

### 2. Pinterest Auto-Fill

1. On an **approved** draft in `/posts/[id]`, click **Open Pinterest Create**.
2. Verify **Title**, **Description**, and **Alt text** fill, **Board selection stays manual**, and **Publish** is never clicked.

## Semantic Selectors Used

No fragile CSS class names are used; fields are matched by `aria-label`, `<label>` / `aria-labelledby`, `placeholder` / `data-placeholder`, and `name` / `id`.

### Dribbble (`extension/src/dribbble.ts`)

- **Title**: `input` matching `title`, `shot name`, `give me a name`, `what's it called`, `name your shot`
- **Tags** (max 19): `input` matching `tag`/`tags`, `add up to`, `search tags` (Enter-to-add)
- **Block inserter buttons** (excludes any `publish`/`submit`/`share`/`save draft` button):
  - Heading: `add heading`, `heading`
  - Text: `add text`, `text`, `paragraph`
  - Image/Video: `add image`, `image`, `add video`, `video`
  - Divider: `divider`, `separator`, `horizontal rule`
- **Editable text targets**: unused visible `[contenteditable="true"]`, `[role="textbox"]`, `textarea`
- **Media inputs**: unused `input[type="file"]` matching `accept*="image"` or `accept*="video"` (fallback to any unused file input)

### Pinterest (`extension/src/pinterest.ts`)

- **Title**: `add a title`, `enter a title`, `title`
- **Description**: `tell everyone what your pin is about`, `detailed description`, `description`
- **Alt text**: expands `Alt text` / `Add alt text` / `More options` disclosure if collapsed, then matches `alt text`, `alternative text`, `explain what people can see`, `describe your/the pin/image`, `alt_text`/`alt-text`
- **Board**: intentionally left manual
