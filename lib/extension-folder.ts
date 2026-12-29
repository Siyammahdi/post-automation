// Direct-folder extension install via the File System Access API.
//
// The designer picks a folder (the picker starts in Downloads) and grants
// write permission; the dashboard writes the extension files there, so
// there is no zip to download and nothing to extract. Running it again
// overwrites the same files, which is also how updates work.
//
// Target selection avoids the outer/inner folder confusion that caused
// "Manifest file is missing" when someone picked e.g. Documents\extension
// and then selected that outer folder in Load unpacked:
//   - picked folder is `techwitpro-extension`      -> write into it
//   - picked folder already holds our manifest     -> write into it (update)
//   - picked folder is empty (a dedicated folder)  -> write into it, so
//     the folder they picked IS the folder to load
//   - well-known parent (Downloads/Documents/Desktop) or any other
//     non-empty folder -> create `techwitpro-extension` inside it, never
//     scatter files into an unrelated folder
// The returned pathParts describe exactly which folder to select.
//
// The structural handle types
// below mirror the File System Access API (Chrome/Edge desktop) without
// depending on DOM lib declarations that may not include them yet.

export const EXTENSION_FOLDER_NAME = "techwitpro-extension";

export interface ExtensionFile {
  /** Path relative to the extension folder root, e.g. "dist/popup.js". */
  path: string;
  data: Blob;
}

interface WritableStreamLike {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
}

interface FileHandleLike {
  createWritable(): Promise<WritableStreamLike>;
  getFile(): Promise<{ size: number; text(): Promise<string> }>;
}

export interface DirectoryHandleLike {
  name: string;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<DirectoryHandleLike>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<FileHandleLike>;
  values?(): AsyncIterable<{ kind: string; name: string }>;
  queryPermission?(options: { mode: "readwrite" }): Promise<string>;
  requestPermission?(options: { mode: "readwrite" }): Promise<string>;
}

type ShowDirectoryPicker = (options?: {
  id?: string;
  mode?: "read" | "readwrite";
  startIn?: string;
}) => Promise<DirectoryHandleLike>;

/** True when this browser can write the extension folder directly. */
export function supportsDirectFolderInstall(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
      "function"
  );
}

/**
 * Opens the native folder picker (starting in Downloads) and makes sure
 * write permission is granted. Must be called from a user gesture.
 * Throws the picker's own error: AbortError when cancelled,
 * NotAllowedError when permission is refused.
 */
export async function pickInstallFolder(): Promise<DirectoryHandleLike> {
  const picker = (
    window as unknown as { showDirectoryPicker: ShowDirectoryPicker }
  ).showDirectoryPicker;
  const handle = await picker({
    id: EXTENSION_FOLDER_NAME,
    mode: "readwrite",
    startIn: "downloads",
  });
  if (handle.requestPermission) {
    const state = await handle.requestPermission({ mode: "readwrite" });
    if (state !== "granted") {
      throw new DOMException("Folder permission not granted", "NotAllowedError");
    }
  }
  return handle;
}

const WELL_KNOWN_PARENTS = new Set(["downloads", "documents", "desktop"]);

/**
 * Parses and validates manifest.json content. Throws on anything that is
 * not our extension manifest (e.g. an HTML error page served with 200),
 * so invalid content can never be written or reported as success.
 */
export function validateManifest(text: string): { name: string; version: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("manifest.json is not valid JSON");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("manifest.json is not an object");
  }
  const m = parsed as Record<string, unknown>;
  if (
    m.manifest_version !== 3 ||
    typeof m.name !== "string" ||
    m.name.trim() === "" ||
    typeof m.version !== "string" ||
    m.version.trim() === ""
  ) {
    throw new Error("manifest.json is missing manifest_version/name/version");
  }
  return { name: m.name, version: m.version };
}

async function pickedFolderIsEmpty(picked: DirectoryHandleLike): Promise<boolean> {
  if (!picked.values) return false;
  for await (const _entry of picked.values()) {
    return false;
  }
  return true;
}

async function pickedFolderHasOurManifest(
  picked: DirectoryHandleLike,
): Promise<boolean> {
  try {
    const handle = await picked.getFileHandle("manifest.json");
    const { name } = validateManifest(await (await handle.getFile()).text());
    return name.toLowerCase().includes("techwitpro");
  } catch {
    return false;
  }
}

export interface WriteResult {
  /** Human-readable location, e.g. "Downloads / techwitpro-extension". */
  location: string;
  /** Folder names from the picked folder down to the loadable folder. */
  pathParts: string[];
  /** True when a techwitpro-extension subfolder was created inside. */
  nested: boolean;
  written: number;
}

/**
 * Writes every extension file into the loadable extension folder,
 * creating subfolders (e.g. dist/) and overwriting existing files.
 * Validates the manifest before writing anything, then verifies the
 * written manifest at the target folder root before returning.
 */
export async function writeExtensionFolder(
  picked: DirectoryHandleLike,
  files: ExtensionFile[],
): Promise<WriteResult> {
  // Integrity first: never write a bad manifest, never mind succeed.
  const manifestFile = files.find((f) => f.path === "manifest.json");
  if (!manifestFile) throw new Error("manifest.json missing from file list");
  validateManifest(await manifestFile.data.text());
  for (const file of files) {
    if (file.data.size === 0) throw new Error(`${file.path} is empty`);
    if (file.path.split("/").some((part) => part === ".." || part === "")) {
      throw new Error(`Unsafe file path: ${file.path}`);
    }
  }

  const direct =
    picked.name === EXTENSION_FOLDER_NAME ||
    (!WELL_KNOWN_PARENTS.has(picked.name.toLowerCase()) &&
      ((await pickedFolderHasOurManifest(picked)) ||
        (await pickedFolderIsEmpty(picked))));
  const target = direct
    ? picked
    : await picked.getDirectoryHandle(EXTENSION_FOLDER_NAME, { create: true });

  for (const file of files) {
    const parts = file.path.split("/").filter(Boolean);
    const fileName = parts.pop();
    if (!fileName) continue;
    let dir = target;
    for (const part of parts) {
      dir = await dir.getDirectoryHandle(part, { create: true });
    }
    const fileHandle = await dir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(file.data);
    await writable.close();
  }

  // Verify the one file Load unpacked cannot do without, at the root of
  // the exact folder the designer will be told to select.
  const manifestHandle = await target.getFileHandle("manifest.json");
  const manifest = await manifestHandle.getFile();
  if (manifest.size === 0) throw new Error("manifest.json verification failed");
  validateManifest(await manifest.text());

  const pathParts = direct
    ? [picked.name]
    : [picked.name, EXTENSION_FOLDER_NAME];
  return {
    location: pathParts.join(" / "),
    pathParts,
    nested: !direct,
    written: files.length,
  };
}

/**
 * Fetches the extension files the build emitted under
 * /techwitpro-extension-files/ (see scripts/package-extension.mjs).
 */
export async function fetchExtensionFiles(): Promise<ExtensionFile[]> {
  const listRes = await fetch("/techwitpro-extension-files/files.json", {
    cache: "no-store",
  });
  if (!listRes.ok) throw new Error(`files.json ${listRes.status}`);
  const list = (await listRes.json()) as { files?: unknown };
  if (!Array.isArray(list.files) || list.files.length === 0) {
    throw new Error("files.json is empty");
  }
  const files: ExtensionFile[] = [];
  for (const path of list.files) {
    if (typeof path !== "string") continue;
    const res = await fetch(
      `/techwitpro-extension-files/${path.split("/").map(encodeURIComponent).join("/")}`,
      { cache: "no-store" },
    );
    if (!res.ok) throw new Error(`${path} ${res.status}`);
    files.push({ path, data: await res.blob() });
  }
  const manifest = files.find((f) => f.path === "manifest.json");
  if (!manifest) {
    throw new Error("manifest.json missing from file list");
  }
  // A 200 HTML error page must fail here, before anything is written.
  validateManifest(await manifest.data.text());
  for (const file of files) {
    if (file.data.size === 0) throw new Error(`${file.path} is empty`);
  }
  return files;
}
