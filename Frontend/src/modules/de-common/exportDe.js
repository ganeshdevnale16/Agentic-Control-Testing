import ExcelJS from "exceljs";
import { saveAs } from "file-saver";

const BORDER = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
const FILL = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const COLORS = {
  pass: ["FFDCFCE7", "FF166534"],
  adequate: ["FFDCFCE7", "FF166534"],
  covered: ["FFDCFCE7", "FF166534"],
  "effectively designed": ["FFDCFCE7", "FF166534"],
  deficiency: ["FFFEE2E2", "FF991B1B"],
  gap: ["FFFEE2E2", "FF991B1B"],
  high: ["FFFEE2E2", "FF991B1B"],
  "not effectively designed": ["FFFEE2E2", "FF991B1B"],
  partial: ["FFFFEDD5", "FF9A3412"],
  medium: ["FFFFEDD5", "FF9A3412"],
  noted: ["FFFFEDD5", "FF9A3412"],
  "not tested": ["FFFFEDD5", "FF9A3412"],
  "not concluded": ["FFFFEDD5", "FF9A3412"],
  "no key control": ["FFFFEDD5", "FF9A3412"],
  "effective with observations": ["FFFEF9C3", "FF854D0E"],
  low: ["FFFEF9C3", "FF854D0E"],
};
const lines = (t, w) => String(t ?? "").split("\n").reduce((n, s) => n + Math.max(1, Math.ceil(s.length / Math.max(w - 2, 8))), 0);
const color = (cell) => {
  const c = COLORS[String(cell.value ?? "").toLowerCase()];
  if (!c) return;
  cell.fill = FILL(c[0]);
  cell.font = { bold: true, color: { argb: c[1] } };
};

function table(wb, name, cols, rows, colorKeys = []) {
  const ws = wb.addWorksheet(name);
  ws.columns = cols.map((c) => ({ header: c[1], key: c[0], width: c[2] }));
  (rows.length ? rows : [{ [cols[0][0]]: "None" }]).forEach((r) => ws.addRow(r));
  ws.eachRow((row, i) => {
    let max = 1;
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cell.alignment = { vertical: "top", wrapText: true };
      cell.border = BORDER;
      if (i === 1) {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = FILL("FF000000");
      }
      max = Math.max(max, lines(cell.value, ws.getColumn(col).width || 10));
    });
    row.height = Math.min(300, Math.max(20, max * 14));
  });
  colorKeys.forEach((k) => ws.getColumn(k).eachCell((c, i) => i > 1 && color(c)));
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return ws;
}

const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");
const ASSERT = (c) => c.assertions.join(", ");

function rcmSheet(wb, analysis, name = "RCM") {
  return table(
    wb,
    name,
    [
      ["id", "Control ID", 11],
      ["process", "Process", 14],
      ["subProcess", "Sub-process", 22],
      ["objective", "Control objective", 36],
      ["risk", "Risk", 40],
      ["inherentRisk", "Inherent risk", 10],
      ["fraud", "Fraud risk", 8],
      ["key", "Key / non-key", 10],
      ["assertions", "Assertions", 20],
      ["description", "Control description", 60],
      ...(analysis.controls.some((c) => c.sopRef) ? [["sopRef", "SOP ref", 8]] : []),
      ["systems", "IT system", 18],
      ["type", "Preventive / detective", 12],
      ["nature", "Manual / automated", 12],
      ["itNature", "IT nature", 14],
      ["frequency", "Frequency", 18],
      ["owner", "Control owner", 14],
      ["processOwner", "Process owner", 14],
      ["tests", "Test procedure", 70],
      ["attrs", "Attributes", 28],
      ["design", "Design read", 11],
      ["flags", "Design points", 60],
    ],
    analysis.controls.map((c) => ({
      ...c,
      assertions: ASSERT(c),
      tests: c.steps.map((s, i) => `TP${i + 1}. ${s}`).join("\n"),
      attrs: c.steps.map((_, i) => `TP${i + 1}-${c.stepAttrs?.[i] || "–"}`).join("\n"),
      flags: c.flags.map((f) => `[${f.severity}] ${f.area}: ${f.text}`).join("\n"),
    })),
    ["design"]
  );
}

function analysisSheets(wb, analysis) {
  table(wb, "RCM Quality Checks", [["check", "Check", 38], ["result", "Result", 10], ["detail", "Detail", 100]], analysis.checks, ["result"]);
  table(
    wb,
    "Sub-process Profile",
    [["name", "Sub-process", 40], ["ids", "Controls", 18], ["controls", "Count", 8], ["key", "Key", 8], ["automated", "Automated", 10], ["manual", "Manual", 10], ["high", "High risk", 10], ["flagged", "Design points", 12]],
    analysis.bySubProcess
  );
  table(wb, "Assertion Coverage", [["assertion", "Assertion", 28], ["controls", "Controls", 10], ["key", "Key controls", 12], ["result", "Coverage", 16]], analysis.assertionCoverage, ["result"]);
}

export async function downloadRcm(analysis, { generated, process = "RCM" } = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Agentic Controls Testing";
  rcmSheet(wb, analysis, generated ? "RCM (generated)" : "RCM");
  analysisSheets(wb, analysis);
  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf]), `${process.replace(/[^A-Za-z0-9]+/g, "_")}_${generated ? "Generated_RCM" : "RCM_Analysis"}_${stamp()}.xlsx`);
}

export async function downloadWorkpaper({ runs, overall, analysis, meta, log }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Agentic Controls Testing";
  const ws = wb.addWorksheet("Summary");
  ws.columns = [{ width: 30 }, { width: 90 }];
  [
    ["Design effectiveness testing workpaper", ""],
    ["Workpaper ref", meta.reference],
    ["Process", meta.process],
    ["Company", meta.company || "–"],
    ["Module", meta.mode],
    ["RCM source", meta.rcmSource],
    ["Controls tested", runs.map((r) => r.control.id).join(", ")],
    ["Sample per control", "1 (walkthrough sample)"],
    ["Test date", meta.testedAt.toLocaleString()],
    ["Effectively designed", overall.effective + overall.withObs],
    ["Not effectively designed", overall.notEffective],
    ["Pending evidence", overall.pending],
    ["Test procedures tested", `${overall.attributes} (${overall.passed} pass, ${overall.partial} partial, ${overall.deficiencies} deficient)`],
    ["Observations", overall.exceptions],
    ["Prepared by", "Agentic Controls Testing"],
    ["Reviewed by", ""],
  ].forEach((r) => ws.addRow(r));
  ws.getRow(1).font = { bold: true, size: 14 };
  ws.eachRow((row, i) => i > 1 && row.eachCell((c, k) => {
    c.border = BORDER;
    c.alignment = { vertical: "top", wrapText: true };
    if (k === 1) c.font = { bold: true };
  }));

  table(
    wb,
    "Control Conclusions",
    [["id", "Control", 10], ["subProcess", "Sub-process", 24], ["sample", "Walkthrough sample", 26], ["attrs", "Test procedures", 12], ["passed", "Pass", 7], ["partial", "Partial", 8], ["def", "Deficient", 9], ["conclusion", "Conclusion", 26], ["severity", "Proposed severity", 22], ["headline", "Summary", 70]],
    runs.map((r) => ({ id: r.control.id, subProcess: r.control.subProcess, sample: r.sample, attrs: r.results.length, passed: r.summary.passed, partial: r.summary.partial, def: r.summary.deficiencies, conclusion: r.summary.conclusion, severity: r.summary.severity, headline: r.summary.headline })),
    ["conclusion"]
  );
  table(
    wb,
    "Test of Design",
    [["control", "Control", 10], ["id", "TP", 6], ["label", "Test procedure", 30], ["criterion", "Design criterion (RCM test procedure)", 60], ["attributes", "Attributes", 14], ["procedure", "Procedure", 60], ["status", "Result", 11], ["tick", "Tick", 5], ["observation", "Observation", 70], ["refs", "Annotation refs", 22], ["conclusion", "Conclusion", 30]],
    runs.flatMap((r) =>
      r.results.map((x) => ({ control: r.control.id, id: x.attr.id, label: x.attr.label, criterion: x.attr.criterion, attributes: x.attr.attributes || "–", procedure: x.narrative.procedure, status: x.status, tick: x.tick, observation: x.observation, refs: x.annotations.map((a) => a.ref).join(", "), conclusion: x.narrative.conclusion }))
    ),
    ["status"]
  );
  table(
    wb,
    "Observations",
    [["id", "Ref", 14], ["control", "Control", 10], ["attrText", "TP", 6], ["title", "Title", 36], ["severity", "Severity", 10], ["condition", "Condition", 60], ["criteria", "Criteria", 50], ["effect", "Effect / risk", 40], ["recommendation", "Recommendation", 55], ["owner", "Owner", 14], ["response", "Management response", 30]],
    runs.flatMap((r) => r.exceptions.map((e) => ({ ...e, response: "" }))),
    ["severity"]
  );
  table(
    wb,
    "Annotations",
    [["ref", "Ref", 14], ["control", "Control", 10], ["attr", "TP", 6], ["result", "Result", 11], ["code", "Evidence", 9], ["file", "File", 34], ["location", "Location", 14], ["highlight", "Highlighted text", 60], ["note", "Annotation", 44]],
    runs.flatMap((r) => r.annotations),
    ["result"]
  );
  table(wb, "Evidence Inputs", [["control", "Control", 10], ["code", "Ref", 6], ["name", "File", 44], ["kind", "Type", 30]], runs.flatMap((r) => r.evidence.map((e) => ({ control: r.control.id, ...e }))));
  rcmSheet(wb, { controls: runs.map((r) => r.control) }, "Selected Controls");
  rcmSheet(wb, analysis, "Full RCM");
  analysisSheets(wb, analysis);
  table(wb, "Processing Log", [["time", "Time", 12], ["text", "Activity", 120]], log.map((l) => ({ time: l.time.toLocaleTimeString([], { hour12: false }), text: l.text })));

  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf]), `${meta.reference}_${stamp()}.xlsx`);
}
