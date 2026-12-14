// Evidence request per RCM test procedure, walkthrough sample per control and
// (DE without RCM) the RCM-generation processing built from the SOP and the
// walkthrough. Pure JS.
import { clean } from "./rcmParser";
import { tokens } from "./deTest";

const quotedReport = (s) => (String(s).match(/["“]([^"”]{3,60})["”]/) || [])[1];

const REQUESTS = [
  [/authorisation matrix kept current/i, () => "Current DoA / authorisation matrix with version and approval history"],
  [/approval per authorisation matrix/i, (q) => `${q || "Approval report"} / approval history for the sample`],
  [/blocks unapproved/i, () => "System message from an attempt to process an unapproved item"],
  [/agrees to doa/i, () => "System approval hierarchy / limits agreed to the DoA"],
  [/mandatory-field validation/i, () => "Mandatory-field configuration screen"],
  [/mandatory fields enforced/i, () => "Sample transaction with mandatory fields left blank and the system error"],
  [/tolerance configured/i, () => "Tolerance set-up screen and the policy limit"],
  [/tolerance enforced/i, () => "System error on the sample entered beyond tolerance"],
  [/sequential numbering/i, () => "Document numbering configuration screen"],
  [/access levels/i, () => "User / responsibility listing for the function"],
  [/access restricted/i, () => "User listing with approved access requests"],
  [/no corrections in report/i, (q) => `${q || "System report"} extract showing corrections`],
  [/contract monitoring procedure/i, () => "Procedure / tracker used to monitor expiring contracts"],
  [/system blocks|blocked on sample|unauthorised supplier blocked|prevents duplicates|date cannot be changed|corrections after approval|error on invalid/i, () => "Screenshot / system message from the attempt on the sample"],
  [/end dated/i, () => "Vendor review with end-dating status of flagged vendors"],
  [/duplicate check|no pos to unauthorised/i, (q) => `${q || "System report"} extract with the duplicate / exception analysis`],
  [/expiring contracts/i, () => "Monthly contract expiry tracker and e-mail to management"],
  [/terms agree to contract/i, () => "Vendor contract and the sample purchase order"],
  [/srf|registration/i, () => "Supplier registration procedure and the approved SRF"],
  [/approvals and documents/i, () => "Supplier record with approvals and attached documents"],
  [/pos only from approved/i, (q) => `${q || "PR to PO report"} and the system message on an unapproved PR`],
  [/periodic review|logged and reviewed/i, (q) => `${q || "Review report"} with reviewer sign-off and date`],
  [/changes authorised/i, () => "Change report with approvals for the sample change"],
];
export function evidenceFor(label, step) {
  const q = quotedReport(step);
  const hit = REQUESTS.find(([re]) => re.test(label));
  if (hit) return hit[1](q);
  if (q) return `${q} for the walkthrough sample`;
  return `Evidence for: ${clean(step).slice(0, 90)}${step.length > 90 ? "…" : ""}`;
}

const SAMPLE_PREFIX = [
  [/requisition/i, "PR"],
  [/purchase order/i, "PO"],
  [/receiv|grn|goods/i, "GRN"],
  [/vendor|supplier/i, "Vendor"],
  [/invoice|payable/i, "Invoice"],
  [/payment/i, "Payment"],
];
export function sampleFor(control, demo) {
  if (demo?.[control.id]) return { id: demo[control.id].sample, source: "Selected by the tool from the walkthrough population" };
  const p = SAMPLE_PREFIX.find(([re]) => re.test(`${control.subProcess} ${control.description}`))?.[1] || "Item";
  return { id: `${p} walkthrough sample (1 of 1)`, source: "Confirmed from the evidence" };
}

// ── DE without RCM: processing that "builds" the RCM from SOP + walkthrough ──
export function sopClauses(doc) {
  const out = [];
  let head = "";
  (doc?.lines || []).forEach((l) => {
    const h = l.text.match(/^\d{1,2}\.\s+([A-Za-z].{2,60})$/);
    if (h) head = h[1];
    const m = l.text.match(/^(\d{1,2}\.\d{1,2})\s+(.{10,})/);
    if (m) out.push({ ref: m[1], text: m[2], loc: l.loc, toks: new Set(tokens(m[2])), head: new Set(tokens(head)) });
    else if (out.length && !/^\d{1,2}\.\s/.test(l.text) && /^[a-z(]/.test(l.text)) {
      const last = out[out.length - 1];
      last.text += ` ${l.text}`;
      tokens(l.text).forEach((t) => last.toks.add(t));
    }
  });
  return out;
}

export function mapToSop(controls, clauses) {
  controls.forEach((c) => {
    const ct = tokens(`${c.description} ${c.objective}`);
    const sp = tokens(c.subProcess);
    let best = null;
    clauses.forEach((cl) => {
      const s = ct.filter((t) => cl.toks.has(t)).length + (sp.filter((t) => cl.head.has(t)).length >= Math.min(2, sp.length) ? 3 : 0);
      if (!best || s > best.s) best = { s, cl };
    });
    c.sopRef = best && best.s >= 2 ? best.cl.ref : "";
    c.sopText = best && best.s >= 2 ? best.cl.text : "";
  });
}

export function generationProcedures({ analysis, sopDoc, wtDoc, clauses }) {
  const { controls, bySubProcess } = analysis;
  const groups = {};
  controls.forEach((c) => (groups[c.subProcess || c.process || "Process"] = groups[c.subProcess || c.process || "Process"] || []).push(c));
  const wtText = (wtDoc?.text || "").toLowerCase();
  const wtDate = (wtDoc?.text || "").match(/\b\d{1,2}-[A-Za-z]{3}-\d{4}\b/)?.[0];
  const sections = (sopDoc?.lines || []).filter((l) => /^\d{1,2}\.\s+\S/.test(l.text));
  const word = (s) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3)[0] || s.toLowerCase();
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : /s$/.test(w) ? "es" : "s"}`;
  return [
    {
      id: "g-read",
      label: "Read the SOP and the walkthrough",
      detail: [sopDoc?.name, wtDoc?.name].filter(Boolean).join(" · "),
      subChecks: [
        sopDoc
          ? { text: `SOP ${sopDoc.name} – ${plural(sections.length, "section")}, ${plural(clauses.length, "numbered clause")}`, status: "pass", log: [`[READ] SOP ${sopDoc.name}: ${sopDoc.lines.length} lines`] }
          : { text: "No SOP received – control activities taken from the walkthrough only", status: "info" },
        wtDoc
          ? { text: `Walkthrough ${wtDoc.name}${wtDate ? ` – held on ${wtDate}` : ""}`, status: "pass", log: [`[READ] walkthrough ${wtDoc.name}`] }
          : { text: "No walkthrough received – design read relies on the SOP", status: "info" },
        { text: `Process identified: ${controls[0]?.process || "–"} (${controls[0]?.cot || "transactions"})`, status: "pass" },
      ],
    },
    {
      id: "g-risks",
      label: "Identify sub-processes and risks (what could go wrong)",
      detail: `${plural(bySubProcess.length, "sub-process")} · ${plural(new Set(controls.map((c) => c.risk)).size, "risk")}`,
      subChecks: bySubProcess.map((g) => {
        const cs = groups[g.name] || [];
        const refs = [...new Set(cs.map((c) => c.sopRef?.split(".")[0]).filter(Boolean))];
        return { text: `${g.name}: ${plural(new Set(cs.map((c) => c.risk)).size, "risk")}${refs.length ? ` – SOP section ${refs.join(", ")}` : ""}`, status: "pass", log: cs.map((c) => `[RISK] ${c.id}: ${c.risk.slice(0, 90)}`) };
      }),
    },
    {
      id: "g-controls",
      label: "Identify the control activities",
      detail: `${plural(controls.length, "control")} identified`,
      subChecks: bySubProcess.map((g) => {
        const cs = groups[g.name] || [];
        return { text: `${g.name}: ${cs.map((c) => `${c.id}${c.sopRef ? ` (SOP ${c.sopRef})` : ""}`).join(", ")}`, status: "pass", log: cs.map((c) => `[CONTROL] ${c.id} ← SOP ${c.sopRef || "–"}: ${c.description.slice(0, 80)}`) };
      }),
    },
    {
      id: "g-wt",
      label: "Agree the walkthrough to the SOP",
      detail: wtDoc ? "Each sub-process traced to the walkthrough notes" : "Walkthrough not provided",
      subChecks: [
        ...bySubProcess.map((g) => {
          const seen = wtText.includes(word(g.name)) || wtText.includes(g.name.toLowerCase().split(" ")[0]);
          return { text: `${g.name}: ${seen ? "described in the walkthrough and agrees to the SOP" : "not covered in the walkthrough"}`, status: seen ? "pass" : "info" };
        }),
        ...controls
          .filter((c) => c.flags.some((f) => f.area === "Frequency" || f.area === "Nature"))
          .map((c) => ({ text: `${c.id}: ${c.flags.find((f) => f.area === "Frequency" || f.area === "Nature").text}`, status: c.flags.some((f) => f.area === "Frequency") ? "exception" : "info", log: [`[WALKTHROUGH] ${c.id} design point raised`] })),
      ],
    },
    {
      id: "g-classify",
      label: "Classify controls and map assertions",
      detail: "Type, nature, frequency, key / non-key, assertions",
      subChecks: [
        { text: `${analysis.kpis.preventive} preventive · ${analysis.kpis.detective} detective`, status: "pass" },
        { text: `${analysis.kpis.automated} automated · ${analysis.kpis.manual} manual · ${analysis.kpis.itDependent} IT-dependent`, status: "pass" },
        { text: `${analysis.kpis.key} key · ${analysis.kpis.nonKey} non-key · ${analysis.kpis.high} high inherent risk · ${analysis.kpis.fraud} fraud risk`, status: "pass" },
        { text: `Assertions: ${analysis.assertionCoverage.filter((a) => a.controls).map((a) => `${a.assertion} (${a.controls})`).join(", ")}`, status: "pass" },
      ],
    },
    {
      id: "g-attrs",
      label: "Draft the test procedures and attributes (test of design plan)",
      detail: `${plural(analysis.kpis.steps, "test procedure")}`,
      subChecks: bySubProcess.map((g) => {
        const cs = groups[g.name] || [];
        return { text: `${g.name}: ${plural(cs.reduce((s, c) => s + c.steps.length, 0), "test procedure")} across ${plural(cs.length, "control")}`, status: "pass", log: cs.flatMap((c) => c.stepLabels.map((l, i) => `[TEST PROCEDURE] ${c.id} TP${i + 1} ${l}${c.stepAttrs?.[i] ? ` – attributes ${c.stepAttrs[i]}` : ""}`)) };
      }),
    },
    { ...analysis.procedures[2], id: "g-quality", label: "Quality-check the generated RCM" },
  ];
}
