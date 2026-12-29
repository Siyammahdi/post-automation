// Direct-folder extension install via the File System Access API.
//
// Chrome refuses to pick Downloads/Desktop/Documents themselves
// ("contains system files") — only folders inside them can be picked.
// So the designer creates a NEW folder inside Downloads (named
// techwitpro-extension, copied to her clipboard), selects it, and the
// dashboard writes the extension files directly into that folder.
// The folder she creates is exactly the folder she later loads with
// Load unpacked: no parent/inner distinction ever. Re-running with
// the same folder overwrites it, which is also how updates work.
// No zip, no extract.
//
// The structural handle types below mirror the File System Access API
// (Chrome/Edge desktop) without depending on DOM lib declarations
// that may not include them yet.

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
  values(): AsyncIterable<{ kind: string; name: string }>;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<DirectoryHandleLike>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<FileHandleLike>;
  queryPermission?(options: { mode: "readwrite" }): Promise<string>;
  requestPermission?(options: { mode: "readwrite" }): Promise<string>;
}

type ShowDirectoryPicker = (options?: {
  id?: string;
  mode?: "read" | "readwrite";
  startIn?: string;
}) => Promise<DirectoryHandleLike>;

/**
 * Thrown when the picked folder already has unrelated files in it
 * (not empty, and no manifest of ours). Nothing is written.
 */
export class NotEmptyFolderError extends Error {
  constructor(pickedName: string) {
    super(`Picked folder is not empty: ${pickedName}`);
    this.name = "NotEmptyFolderError";
  }
}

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
 * The designer creates a new folder inside Downloads and selects it;
 * Chrome itself refuses Downloads/Desktop/Documents with AbortError
 * ("contains system files"), which the dialog turns into a teaching
 * message. Throws AbortError when cancelled/refused, NotAllowedError
 * when permission is refused.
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

/**
 * Writes every extension file directly into the picked folder (the new
 * folder the designer created inside Downloads), creating subfolders
 * (e.g. dist/) and overwriting existing files. The picked folder is
 * accepted only when it is empty (any name, even a typo) or already
 * contains our manifest (update/retry). A non-empty unrelated folder
 * throws NotEmptyFolderError and nothing is written, so files are
 * never scattered into someone else's folder. Validates the manifest
 * before writing anything, then verifies the written manifest at the
 * folder root before returning the folder's actual name.
 */
export async function writeExtensionFolder(
  picked: DirectoryHandleLike,
  files: ExtensionFile[],
): Promise<{ written: number; folderName: string }> {
  // Integrity first: never write a bad manifest, never mind succeed.
  const manifestFile = files.find((f) => f.path === "manifest.json");
  if (!manifestFile) throw new Error("manifest.json missing from file list");
  const ourManifest = validateManifest(await manifestFile.data.text());
  for (const file of files) {
    if (file.data.size === 0) throw new Error(`${file.path} is empty`);
    if (file.path.split("/").some((part) => part === ".." || part === "")) {
      throw new Error(`Unsafe file path: ${file.path}`);
    }
  }

  // Accept only an empty folder or our own previous install.
  const iterator = picked.values()[Symbol.asyncIterator]();
  const firstEntry = await iterator.next();
  const entryCount = firstEntry.done ? 0 : 1;
  await iterator.return?.();
  if (entryCount > 0) {
    let isOurs = false;
    try {
      const existing = await picked.getFileHandle("manifest.json");
      const existingManifest = validateManifest(
        await (await existing.getFile()).text(),
      );
      isOurs = existingManifest.name === ourManifest.name;
    } catch {
      isOurs = false;
    }
    if (!isOurs) throw new NotEmptyFolderError(picked.name);
  }

  const target = picked;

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
  // the picked folder itself.
  const manifestHandle = await target.getFileHandle("manifest.json");
  const manifest = await manifestHandle.getFile();
  if (manifest.size === 0) throw new Error("manifest.json verification failed");
  validateManifest(await manifest.text());

  return { written: files.length, folderName: picked.name };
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
