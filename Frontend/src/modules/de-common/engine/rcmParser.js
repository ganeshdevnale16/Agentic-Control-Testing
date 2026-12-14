// Reads a risk and control matrix from any workbook layout. Columns are found
// from their header text, so the order and the exact wording can vary.
// Pure JS (no browser APIs) so it can be unit-tested in Node.

export const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const keepLines = (s) =>
  String(s ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

export const ASSERTIONS = ["Existence", "Completeness", "Accuracy", "Validity", "Cut off", "Valuation and Allocation", "Rights and Obligations", "Presentation & Disclosures"];

// field → header tests, most specific first
const FIELDS = [
  ["id", [/^control\s*(number|no\.?|id|ref)/i, /control.*\bid\b/i, /^ctrl\s*id/i, /^control\s*#/i]],
  ["process", [/^process\s*name$/i, /^process$/i, /^(business )?process\b(?!.*owner)/i]],
  ["subProcess", [/sub[\s-]*process/i]],
  ["cot", [/class of transaction/i, /^cot$/i]],
  ["objective", [/control objective/i, /^objective/i]],
  ["risk", [/^risk(\s*description)?$/i, /^risk\b(?!.*(rating|classification|id|ref))/i, /what could go wrong|wcgw/i]],
  ["riskId", [/^risk\s*(id|ref|no)/i]],
  ["inherentRisk", [/inherent risk/i, /risk (rating|classification|level)/i]],
  ["fraud", [/fraud/i]],
  ["key", [/key\s*\/\s*non[\s-]*key/i, /^key( control)?\??$/i, /key control/i]],
  ["description", [/control description/i, /control activity$/i, /^description/i]],
  ["systems", [/it system|application|system/i]],
  ["type", [/preventive|detective/i, /control (activity )?type/i]],
  ["nature", [/manual\s*\/\s*automated|automated|control nature/i]],
  ["itNature", [/it[\s-]*(dependent|nature)/i]],
  ["frequency", [/frequency/i]],
  ["owner", [/control owner/i, /^owner$/i, /performer|performed by/i]],
  ["processOwner", [/process owner/i]],
  ["testAttributes", [/test procedure|test attribute|test steps?|testing procedure|test of design/i]],
  ["attributes", [/^attributes?$/i, /attributes? (ref|no|mapping)/i]],
  ["evidence", [/key evidence|evidence|key report/i]],
];

const ASSERTION_TESTS = ASSERTIONS.map((a) => [a, new RegExp(`^${a.replace(/ /g, "\\s*").replace("&", "&|and")}$`, "i")]);

function findHeaderRow(aoa) {
  let best = { row: -1, score: 0 };
  aoa.slice(0, 25).forEach((r, i) => {
    const cells = r.map(clean);
    const score =
      (cells.some((c) => /control/i.test(c)) ? 2 : 0) +
      (cells.some((c) => /\brisk\b/i.test(c)) ? 2 : 0) +
      (cells.some((c) => /frequency/i.test(c)) ? 1 : 0) +
      (cells.some((c) => /description/i.test(c)) ? 1 : 0) +
      (cells.some((c) => /owner/i.test(c)) ? 1 : 0);
    if (score > best.score) best = { row: i, score };
  });
  return best.score >= 4 ? best.row : -1;
}

function mapColumns(headers) {
  const taken = new Set();
  const map = {};
  // assertion columns first (they would otherwise be eaten by looser tests)
  const assertionCols = {};
  headers.forEach((h, i) => {
    const hit = ASSERTION_TESTS.find(([, re]) => re.test(h));
    if (hit) {
      assertionCols[hit[0]] = i;
      taken.add(i);
    }
  });
  for (const [field, tests] of FIELDS) {
    for (const re of tests) {
      const i = headers.findIndex((h, idx) => h && !taken.has(idx) && re.test(h));
      if (i >= 0) {
        map[field] = i;
        taken.add(i);
        break;
      }
    }
  }
  return { map, assertionCols };
}

// "TP1. Verify ... TP2. Review ..." (or "1. Verify ... 2. Review ...") → ["Verify ...", "Review ..."]
const STEP_START = /(?:^|\n|\s)(?=(?:TP\s?\d{1,2}\s*[.):\-–]|\(?\d{1,2}[.)])\s*)/i;
const STEP_PREFIX = /^(?:TP\s?\d{1,2}\s*[.):\-–]|\(?\d{1,2}[.)])\s*/i;
export function splitSteps(text) {
  const t = keepLines(text);
  if (!t) return [];
  const parts = t.split(STEP_START).map((p) => p.trim()).filter(Boolean);
  const steps = parts
    .map((p) => p.replace(STEP_PREFIX, "").replace(/\s*\n\s*/g, " ").replace(/\s*\.\s*\.$/, ".").trim())
    .filter((p) => p.length > 8);
  return steps.length ? steps : [clean(t)];
}

// Attributes column: "TP1-1, 2  TP2-2,3  TP4-1,2,3,4,5" → ["1, 2", "2, 3", "", "1, 2, 3, 4, 5"].
// Without TP tags, one value per line (or one value for a single test procedure).
const fmtList = (s) => s.split(/[,\s/]+/).filter(Boolean).join(", ");
export function splitAttributes(text, n) {
  const t = keepLines(text);
  const out = Array.from({ length: n }, () => "");
  if (!t) return out;
  const tagged = [...t.matchAll(/TP\s?(\d{1,2})\s*[-–:=]\s*([\d,\s/]+?)(?=\s*TP\s?\d|\s*$)/gi)];
  if (tagged.length) {
    tagged.forEach((m) => {
      const i = +m[1] - 1;
      if (i >= 0 && i < n) out[i] = out[i] ? `${out[i]}, ${fmtList(m[2])}` : fmtList(m[2]);
    });
    return out;
  }
  const lines = t.split(/\n|;/).map((l) => l.replace(/^\(?\d{1,2}[.)]\s+/, "").trim()).filter(Boolean);
  if (lines.length === n) return lines.map(fmtList);
  if (n === 1) return [fmtList(t)];
  return out.map((_, i) => (lines[i] ? fmtList(lines[i]) : ""));
}

const yes = (v) => /^(y|yes|p|x|✓|true|1)$/i.test(clean(v));

// sheets: [{ name, aoa }] → { controls, sheetName, headers, missingFields }
export function parseRcm(sheets) {
  let found = null;
  for (const s of sheets) {
    const row = findHeaderRow(s.aoa);
    if (row >= 0) {
      found = { sheet: s, row };
      break;
    }
  }
  if (!found) throw new Error("no RCM header row found – the sheet needs columns such as Control ID, Risk, Control description and Frequency");
  const { sheet, row } = found;
  const headers = sheet.aoa[row].map(clean);
  const { map, assertionCols } = mapColumns(headers);
  const get = (r, f) => (map[f] === undefined ? "" : r[map[f]]);
  // test attributes may spill over into the unlabeled columns to the right
  const taEnd = map.testAttributes === undefined ? -1 : (() => {
    let e = map.testAttributes + 1;
    while (e < headers.length && !headers[e]) e++;
    return e;
  })();

  const controls = [];
  sheet.aoa.slice(row + 1).forEach((r, k) => {
    const id = clean(get(r, "id"));
    const desc = keepLines(get(r, "description"));
    if (!id && !desc) return;
    const taText = map.testAttributes === undefined ? "" : r.slice(map.testAttributes, taEnd).map(keepLines).filter(Boolean).join("\n");
    const assertions = Object.entries(assertionCols).filter(([, i]) => yes(r[i])).map(([a]) => a);
    controls.push({
      id: id || `C-${String(controls.length + 1).padStart(2, "0")}`,
      row: row + k + 2,
      process: clean(get(r, "process")),
      subProcess: clean(get(r, "subProcess")),
      cot: clean(get(r, "cot")),
      objective: keepLines(get(r, "objective")),
      risk: keepLines(get(r, "risk")),
      riskId: clean(get(r, "riskId")),
      inherentRisk: clean(get(r, "inherentRisk")),
      fraud: clean(get(r, "fraud")),
      key: clean(get(r, "key")),
      isKey: /^key/i.test(clean(get(r, "key"))) || yes(get(r, "key")),
      assertions,
      description: desc,
      systems: clean(get(r, "systems")),
      type: clean(get(r, "type")),
      nature: clean(get(r, "nature")),
      itNature: clean(get(r, "itNature")),
      frequency: clean(get(r, "frequency")),
      owner: clean(get(r, "owner")),
      processOwner: clean(get(r, "processOwner")),
      evidence: clean(get(r, "evidence")),
      testAttributesText: taText,
      steps: splitSteps(taText),
      attributesText: keepLines(get(r, "attributes")),
    });
    const c = controls[controls.length - 1];
    c.stepAttrs = splitAttributes(c.attributesText, c.steps.length);
  });
  const missingFields = ["id", "risk", "description", "type", "nature", "frequency", "owner", "testAttributes"].filter((f) => map[f] === undefined);
  return { controls, sheetName: sheet.name, headerRow: row + 1, headers, columns: map, assertionCols, missingFields };
}
