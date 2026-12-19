import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export async function lesson(name, encoded) {
  const demo = ["dev-en", "dev-ja"].includes(name) && !encoded;
  const bytes = demo
    ? await readFile(new URL("../fixtures/" + name + ".pdf", import.meta.url))
    : Buffer.from(encoded || "", "base64");
  check(
    bytes.length <= 3000000 && bytes.subarray(0, 5).toString() === "%PDF-",
    "Select a text PDF up to 3 MB",
  );
  const base = fileURLToPath(
    new URL("../node_modules/pdfjs-dist/", import.meta.url),
  );
  const hash = createHash("sha256").update(bytes).digest("hex");
  const task = getDocument({
    data: new Uint8Array(bytes),
    isEvalSupported: false,
    cMapUrl: base + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: base + "standard_fonts/",
  });
  const pages = [];
  try {
    const doc = await task.promise;
    check(doc.numPages <= 30, "Maximum 30 pages");
    for (let page = 1; page <= doc.numPages; page++) {
      const text = (await (await doc.getPage(page)).getTextContent()).items
        .map((i) => i.str)
        .join("\n")
        .normalize("NFKC")
        .trim();
      check(text.length <= 20000, "Page too long");
      pages.push(text);
    }
  } catch (err) {
    check(
      false,
      err.status
        ? err.message
        : "Cannot read PDF. Remove encryption or repair the file.",
    );
  } finally {
    await task.destroy();
  }
  check(pages.some(Boolean), "No text found. OCR scanned pages first.");
  return {
    demo,
    hash,
    name: demo ? name + ".pdf" : String(name || "upload.pdf").slice(0, 100),
    pages,
  };
}
export function cloze(doc) {
  const lines = doc.pages
    .flatMap((p, i) =>
      p
        .split(/\n|(?<=[。.!?])\s*/u)
        .map((s) => ({ page: i + 1, quote: s.trim() })),
    )
    .filter((l) => l.quote.length >= 9 && l.quote.length < 440)
    .slice(0, 100);
  const candidates = lines
    .map((l) => {
      const ja = /[ぁ-龯]/.test(l.quote);
      const terms = ja
        ? l.quote.match(/[一-龯ァ-ヺー]{1,12}/gu)
        : l.quote.match(/[\p{L}\d-]{3,}/gu);
      const term = terms?.find(
        (t) =>
          ![
            "the",
            "this",
            "and",
            "are",
            "with",
            "for",
            "from",
            "that",
            "which",
          ].includes(t.toLowerCase()) && l.quote.split(t).length === 2,
      );
      return { ...l, term, ja };
    })
    .filter((l) => l.term);
  return candidates
    .map(({ page, quote, term, ja }, i) => {
      const other = [
        ...new Set(candidates.filter((l) => l.ja === ja).map((l) => l.term)),
      ]
        .filter((t) => !quote.toLowerCase().includes(t.toLowerCase()))
        .slice(0, 3);
      if (!other.length) return null;
      const correctIndex =
        parseInt(
          createHash("sha256").update(quote).digest("hex").slice(0, 6),
          16,
        ) %
        (other.length + 1);
      other.splice(correctIndex, 0, term);
      return {
        question:
          (ja ? "空欄を補ってください。" : "Complete the sentence. ") +
          quote.replace(term, "____"),
        options: other,
        correctIndex,
        page,
        quote,
        explanation: quote,
      };
    })
    .filter(Boolean)
    .slice(0, 8);
}
