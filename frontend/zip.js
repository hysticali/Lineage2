import gedzip from "../src/domain/gedzip";
export async function readExchange(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.gdz$/i.test(file.name)) return gedzip.unpack(bytes);
  try {
    return {
      source: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        bytes,
      ),
    };
  } catch {
    throw new Error("GEDCOM must be valid UTF-8 text.");
  }
}
export function saveZip(result, setError) {
  try {
    const blob = new Blob([gedzip.pack(result.source, result.media)], {
      type: "application/zip",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "rootline-family.gdz";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch (e) {
    setError(e.message);
  }
}
