// Direct-folder extension install via the File System Access API.
//
// The designer picks a folder (the picker starts in Downloads) and grants
// write permission; the dashboard then creates a `techwitpro-extension`
// folder inside it and writes the extension files there, so there is no
// zip to download and nothing to extract. Running it again overwrites the
// same files, which is also how updates work.
//
// Only that one folder is created/written. The structural handle types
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

/**
 * Writes every extension file into `<picked>/techwitpro-extension/`,
 * creating subfolders (e.g. dist/) and overwriting existing files.
 * If the picked folder is already named `techwitpro-extension`, files go
 * directly into it so the folder never nests inside itself.
 * Verifies manifest.json landed at the folder root before returning.
 */
export async function writeExtensionFolder(
  picked: DirectoryHandleLike,
  files: ExtensionFile[],
): Promise<{ location: string; written: number }> {
  const target =
    picked.name === EXTENSION_FOLDER_NAME
      ? picked
      : await picked.getDirectoryHandle(EXTENSION_FOLDER_NAME, {
          create: true,
        });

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

  // Verify the one file Load unpacked cannot do without.
  const manifestHandle = await target.getFileHandle("manifest.json");
  const manifest = await manifestHandle.getFile();
  const parsed: unknown = JSON.parse(await manifest.text());
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !("name" in parsed) ||
    manifest.size === 0
  ) {
    throw new Error("manifest.json verification failed");
  }

  return {
    location:
      picked.name === EXTENSION_FOLDER_NAME
        ? EXTENSION_FOLDER_NAME
        : `${picked.name} / ${EXTENSION_FOLDER_NAME}`,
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
  if (!files.some((f) => f.path === "manifest.json")) {
    throw new Error("manifest.json missing from file list");
  }
  return files;
}
