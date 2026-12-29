// Packages the compiled Chrome extension into public/techwitpro-extension.zip
// so the dashboard can offer a one-click "Download Extension" button.
// Pure Node (zlib deflate + manual ZIP records): no extra dependencies and
// no system `zip` binary needed, so it runs anywhere, including Vercel.
//
// Zip layout: files at the zip ROOT, no wrapping folder:
//   manifest.json
//   popup.html, popup.css
//   dist/*.js
// Windows "Extract All" on techwitpro-extension.zip already creates a
// techwitpro-extension/ folder, so a wrapping folder inside the zip would
// nest (techwitpro-extension/techwitpro-extension/manifest.json) and
// Load unpacked on the outer folder fails with "Manifest file is missing".
//
// The same files are also emitted loose under
// public/techwitpro-extension-files/ (with a files.json list) so the
// dashboard's direct-folder install can fetch and write them into a
// folder the designer picks, with no zip download or extract step.
//
// Run after compiling:  node_modules/.bin/tsc -p extension/tsconfig.json
// Then:                 npm run package:extension
import { deflateRawSync } from "node:zlib";
import {
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const extDir = join(root, "extension");

const files = ["manifest.json", "popup.html", "popup.css"];
for (const name of readdirSync(join(extDir, "dist")).sort()) {
  if (name.endsWith(".js")) files.push(join("dist", name));
}

// CRC-32 (IEEE) table
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const chunks = [];
const central = [];
let offset = 0;

for (const rel of files) {
  const data = readFileSync(join(extDir, rel));
  const name = Buffer.from(rel.split("\\").join("/"), "utf8");
  const compressed = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); // local file header
  local.writeUInt16LE(20, 4); // version needed (deflate)
  local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
  local.writeUInt16LE(8, 8); // deflate
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  chunks.push(local, name, compressed);

  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0); // central directory
  entry.writeUInt16LE(20, 4); // version made by
  entry.writeUInt16LE(20, 6); // version needed
  entry.writeUInt16LE(0x0800, 8);
  entry.writeUInt16LE(8, 10);
  entry.writeUInt32LE(crc, 16);
  entry.writeUInt32LE(compressed.length, 20);
  entry.writeUInt32LE(data.length, 24);
  entry.writeUInt16LE(name.length, 28);
  entry.writeUInt32LE(offset, 42);
  central.push(entry, name);

  offset += local.length + name.length + compressed.length;
}

const centralBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); // end of central directory
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralBuf.length, 12);
end.writeUInt32LE(offset, 16);

const out = join(root, "public", "techwitpro-extension.zip");
mkdirSync(dirname(out), { recursive: true });
const zip = Buffer.concat([...chunks, centralBuf, end]);
writeFileSync(out, zip);
console.log(
  `Wrote ${out} (${zip.length} bytes, ${files.length} files, manifest.json at zip root)`,
);

// Loose copy of the same files for the direct-folder install flow.
const filesDir = join(root, "public", "techwitpro-extension-files");
rmSync(filesDir, { recursive: true, force: true });
const relPaths = files.map((rel) => rel.split("\\").join("/"));
for (const rel of relPaths) {
  const dest = join(filesDir, rel);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, readFileSync(join(extDir, rel)));
}
writeFileSync(
  join(filesDir, "files.json"),
  JSON.stringify({ files: relPaths }, null, 2) + "\n",
);
console.log(`Wrote ${filesDir} (${relPaths.length} files + files.json)`);
