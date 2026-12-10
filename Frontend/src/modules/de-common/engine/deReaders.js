// Browser readers for the DE modules: RCM workbooks and evidence files.
// Evidence keeps a location for every line (page/line or sheet/row) so each
// annotation can point at the exact place in the source.
import * as XLSX from "xlsx";
import { clean } from "./rcmParser";

export const isSheet = (n) => /\.(xlsx|xlsm|xls|csv)$/i.test(n);
export const isText = (n) => /\.(pdf|docx|txt|md)$/i.test(n);
export const isImage = (n) => /\.(png|jpe?g|gif|bmp|webp)$/i.test(n);

export async function readSheets(file) {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  return wb.SheetNames.map((s) => ({ name: s, aoa: XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: "", raw: false }) }));
}

async function pdfPages(file) {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    let lastY = null;
    let line = "";
    const lines = [];
    content.items.forEach((it) => {
      const y = Math.round(it.transform[5]);
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        lines.push(line);
        line = "";
      }
      line += it.str;
      lastY = y;
    });
    lines.push(line);
    pages.push(lines);
  }
  return pages;
}

// → { name, kind, kindLabel, lines: [{ text, loc }], text }
export async function readEvidence(file) {
  const name = file.name;
  const lines = [];
  let kind = "other";
  if (/\.pdf$/i.test(name)) {
    kind = "pdf";
    (await pdfPages(file)).forEach((pg, p) => pg.forEach((t, i) => clean(t) && lines.push({ text: clean(t), loc: `p.${p + 1} l.${i + 1}` })));
  } else if (/\.docx$/i.test(name)) {
    kind = "word";
    const mammoth = await import("mammoth/mammoth.browser.js");
    const lib = mammoth.default || mammoth;
    const { value } = await lib.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    value.split("\n").forEach((t, i) => clean(t) && lines.push({ text: clean(t), loc: `para ${i + 1}` }));
  } else if (isSheet(name)) {
    kind = "sheet";
    (await readSheets(file)).forEach((s) => s.aoa.forEach((r, i) => {
      const t = r.map(clean).filter(Boolean).join(" ");
      if (t) lines.push({ text: t, loc: `${s.name}!row ${i + 1}` });
    }));
  } else if (/\.(txt|md|eml|msg)$/i.test(name)) {
    kind = "text";
    (await file.text()).split("\n").forEach((t, i) => clean(t) && lines.push({ text: clean(t), loc: `line ${i + 1}` }));
  } else if (isImage(name)) {
    kind = "image";
  }
  const KIND = { pdf: "PDF document", word: "Word document", sheet: "Excel / CSV extract", text: "Text / e-mail", image: "Screenshot (not machine-readable – reviewer to inspect)", other: "Unsupported file type" };
  return { name, kind, kindLabel: KIND[kind], lines, text: lines.map((l) => l.text).join("\n") };
}

const key = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
// Which selected control does this evidence belong to? File name first, then content.
export function matchControls(doc, controls) {
  const fname = key(doc.name);
  const byName = controls.filter((c) => {
    const k = key(c.id);
    return k.length > 2 && new RegExp(`${k}(?!\\d)`).test(fname);
  });
  if (byName.length) return byName.map((c) => c.id);
  const head = key(doc.lines.slice(0, 40).map((l) => l.text).join(" "));
  return controls.filter((c) => key(c.id).length > 2 && new RegExp(`${key(c.id)}(?!\\d)`).test(head)).map((c) => c.id);
}
