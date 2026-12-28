# Techwitpro Design Publisher Chrome Extension (MV3)

Plain TypeScript Manifest V3 extension that auto-fills **Dribbble** (flexible ordered block posts) and **Pinterest** upload pages from approved drafts in the Techwitpro dashboard.

> **No auto-publishing.** The designer always reviews the filled fields and clicks **Publish** herself.

## Permissions & Security

- **Permissions**: `storage`, `tabs`
- **Host permissions**: `dribbble.com`, `pinterest.com`, `www.pinterest.com`, `http://localhost:3000`, and `https://publisher.techwitpro.com` (update this placeholder to your production dashboard origin before shipping).
- **Origin validation**: `dashboard.ts` and `background.ts` only accept messages from origins in `ALLOWED_DASHBOARD_ORIGINS` (`extension/src/shared.ts`).
- **Draft TTL**: Pending drafts expire after **30 minutes** and are cleared immediately after an autofill attempt completes.

### Updating your production dashboard origin

Replace `https://publisher.techwitpro.com` in both:

1. `extension/manifest.json` (`host_permissions` and `content_scripts[0].matches`)
2. `extension/src/shared.ts` (`ALLOWED_DASHBOARD_ORIGINS`)

Then recompile and reload the extension in Chrome.

## Build

From the repository root (`post-dashboard/`):

```powershell
.\node_modules\.bin\tsc.cmd -p extension/tsconfig.json
```

Compiled classic JS files are emitted to `extension/dist/`.

## Load Unpacked Install Steps (Chrome)

1. Compile the TypeScript sources using the command above.
2. Open Chrome and navigate to `chrome://extensions`.
3. Toggle **Developer mode** ON (top-right corner).
4. Click **Load unpacked**.
5. Select the `extension/` folder inside this repository (`f:\Post Automation\post-dashboard\extension`).
6. Confirm **Techwitpro Design Publisher Helper** appears and is enabled.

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
