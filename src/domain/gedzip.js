const { zipSync, inflateSync } = require("fflate");
const { parseGedcom, GedcomError } = require("./gedcom");
const MB = 1024 * 1024;
function check(value, message = "Invalid or unsupported GEDZIP archive") {
  if (!value) throw new GedcomError(message);
}
function pathFor(value) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  let name;
  try {
    name = decodeURIComponent(value);
  } catch {
    throw new GedcomError("Invalid media path encoding");
  }
  safe(name);
  return name;
}
function safe(name) {
  check(
    !/[\\:\x00-\x1f]/.test(name) &&
      !name
        .split("/")
        .some((s) =>
          ["", ".", "..", "constructor", "prototype", "__proto__"].includes(s),
        ),
    "Unsafe GEDZIP file path",
  );
}
function mediaNames(source) {
  const names = new Set();
  function walk(node) {
    if (
      node.tag === "FILE" &&
      node.value &&
      node.children.some((c) => c.tag === "FORM")
    ) {
      const name = pathFor(node.value);
      if (name) {
        check(name !== "gedcom.ged", "Rename the attachment named gedcom.ged");
        names.add(name);
      }
    }
    node.children.forEach(walk);
  }
  const parsed = parseGedcom(source);
  check(parsed.version.startsWith('7.'), 'GEDZIP requires GEDCOM 7. Import older files directly as .ged.');
  parsed.records.forEach(walk);
  return names;
}
function base64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
}
const table = Uint32Array.from({ length: 256 }, (_, c) => {
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc(bytes) {
  let v = -1;
  for (const b of bytes) v = table[(v ^ b) & 255] ^ (v >>> 8);
  return (v ^ -1) >>> 0;
}
// Read bounded ZIP32 entries in memory. Never resolve paths on the host.
function unpack(bytes) {
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const u16 = (i) => view.getUint16(i, true),
    u32 = (i) => view.getUint32(i, true);
  let end = bytes.length - 22;
  while (end >= 0 && end >= bytes.length - 65557 && u32(end) !== 0x06054b50)
    end--;
  check(end >= 0 && u32(end) === 0x06054b50 && u16(end + 10) <= 2048);
  let offset = u32(end + 16),
    total = 0;
  const files = new Map();
  for (let n = 0; n < u16(end + 10); n++) {
    check(u32(offset) === 0x02014b50 && !(u16(offset + 8) & 1));
    const method = u16(offset + 10),
      size = u32(offset + 24),
      packed = u32(offset + 20),
      local = u32(offset + 42);
    const name = decoder.decode(
      bytes.subarray(offset + 46, offset + 46 + u16(offset + 28)),
    );
    const expected = u32(offset + 16);
    offset += 46 + u16(offset + 28) + u16(offset + 30) + u16(offset + 32);
    if (name.endsWith("/") && !size) continue;
    safe(name);
    check(
      !files.has(name) && [0, 8].includes(method) && u32(local) === 0x04034b50,
    );
    total += size;
    check(
      total <= 20 * MB && size <= (name === "gedcom.ged" ? 20 : 10) * MB,
      "GEDZIP exceeds 20 MB expanded or 10 MB per attachment",
    );
    const start = local + 30 + u16(local + 26) + u16(local + 28);
    check(start + packed <= end && packed <= 20 * MB);
    const payload = bytes.subarray(start, start + packed);
    const data =
      method === 0
        ? payload
        : inflateSync(payload, { out: new Uint8Array(size + 1) });
    check(
      data.length === size && crc(data) === expected,
      "GEDZIP data is incomplete or damaged",
    );
    files.set(name, data);
  }
  check(files.has("gedcom.ged"), "GEDZIP requires gedcom.ged at the top level");
  const source = decoder.decode(files.get("gedcom.ged")),
    media = [];
  for (const name of mediaNames(source)) {
    check(files.has(name), "Missing GEDZIP attachment " + name);
    media.push({ name, data: base64(files.get(name)) });
  }
  return { source, media };
}
function pack(source, media = []) {
  const files = Object.create(null),
    lookup = new Map();
  for (const f of media) {
    check(
      !lookup.has(f.name) || lookup.get(f.name) === f.data,
      "Conflicting attachment names. Use a native backup to retain both files.",
    );
    lookup.set(f.name, f.data);
  }
  files["gedcom.ged"] = new TextEncoder().encode(source);
  let size = files["gedcom.ged"].length;
  for (const name of mediaNames(source)) {
    check(
      lookup.has(name),
      "Missing attachment " +
        name +
        ". Download the .ged file to keep external references.",
    );
    const data = atob(lookup.get(name));
    size += data.length;
    check(
      size <= 20 * MB && data.length <= 10 * MB,
      "GEDZIP exceeds the size limit",
    );
    files[name] = Uint8Array.from(data, (c) => c.charCodeAt(0));
  }
  return zipSync(files, { level: 1 });
}
module.exports = { unpack, pack, pathFor };
