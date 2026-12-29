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

The install dialog in the dashboard walks the designer through it.
One folder, no choices. Chrome refuses to pick Downloads itself
("contains system files"), so she creates a new folder inside
Downloads and selects it; that folder is exactly the folder she
later loads.
Primary flow (Chrome/Edge desktop): the dashboard uses the File System
Access API to write the extension files directly into that folder,
no zip or extract:

1. Click **Folder ready koro** (the name `techwitpro-extension` is
   copied to the clipboard). In the picker, which opens in Downloads,
   click **New folder**, press **Ctrl+V**, **Enter**, select the new
   `techwitpro-extension` folder, click **Select Folder**, then
   **Allow**. The dashboard writes all extension files directly into
   it. An empty folder of any name is accepted (the dialog remembers
   the actual name for the Load unpacked step); a non-empty unrelated
   folder is rejected and nothing is written. Re-running with the
   same folder overwrites it, so this is also how updates work.
2. Chrome **⋮ menu → Extensions → Manage extensions**.
3. Toggle **Developer mode** ON (top-right corner).
4. Click **Load unpacked** and select `Downloads/techwitpro-extension`.
5. The dashboard detects the extension and shows **Extension connected**.

Fallback: browsers without `showDirectoryPicker` automatically get
the ready-made zip at `/techwitpro-extension.zip` to download and
extract in Downloads, landing on the same
`Downloads/techwitpro-extension` path, then steps 2-5 are identical.
There is no visible mode choice. Both the zip and the loose files under
`/techwitpro-extension-files/` (plus `files.json`) are generated during
`npm run build` (not committed to git), so they always match the
deployed extension code.

### Rebuilding the zip after extension changes

```powershell
.\node_modules\.bin\tsc.cmd -p extension/tsconfig.json
npm run package:extension
```

This regenerates `public/techwitpro-extension.zip` and the loose
`public/techwitpro-extension-files/` copy (pure Node, no extra
dependencies; both are gitignored and also rebuilt on every deploy).
Files sit at the zip root (`manifest.json`, `popup.html`, `dist/*.js`) with
no wrapping folder: Windows Extract All creates the `techwitpro-extension`
folder itself, so wrapping would nest folders and Load unpacked would fail
with "Manifest file is missing".
Bump `version` in `extension/manifest.json` when the extension changes.
Designers update by re-running the folder step (files overwrite in
place) and clicking reload on the Manage extensions page.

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
