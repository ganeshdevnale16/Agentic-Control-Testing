// Test of design on one walkthrough sample per control. Reads the evidence
// lines, ties each to an RCM test procedure (by "TP n" sections or by
// keyword overlap), concludes Pass / Partial / Deficiency / Not tested and
// writes annotations, observations and the narrative. Pure JS.
import { clean } from "./rcmParser";
import { stepLabel } from "./rcmAnalysis";

const STOP = new Set("a an and are as at be been by can for from has have in is it of on or that the this to was were whether which with verify review check ensure determine any all its their there these those into when while if not does doesn't oracle application system sample respective period basis time per".split(" "));
const stem = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6);
export const tokens = (s) => [...new Set(clean(s).split(/[\s/,.()"“”:;-]+/).filter((w) => w.length > 2 && !STOP.has(w.toLowerCase())).map(stem).filter((w) => w.length > 2))];
const quoted = (s) => [...String(s).matchAll(/["“]([^"”]{3,60})["”]/g)].map((m) => m[1].toLowerCase());

const SECTION_RE = /^\s*(?:test\s+procedure|test\s+attribute|attribute|test\s+step|step|TP|A)\s?(\d{1,2})\s*[-–:.)]/i;
const NEG_RE =
  /\b(?:exceptions? (?:noted|identified|found)|deviations?|not (?:been )?(?:refreshed|updated|reflected|reviewed|approved|end[\s-]?dated|restricted|signed|evidenced|performed|retained|blocked|deactivated|removed|authori[sz]ed)|no evidence|no (?:sign[\s-]?off|approval|review)\b|(?:remains?|still) active|overdue|outdated|unapproved|without an? (?:approved|access|approval)|ad[\s-]?hoc basis only|is not performed)\b/i;
const PARTIAL_RE = /\b(?:partial(?:ly)?|only for|for only|not all|does not include all)\b/i;
const POS_RE = /system message|error|blocked|prevented|agreed|approved|restricted|configured|unique|0 (?:purchase|duplicate|receipt|pos)|matches|within the limit|attached|signed|retained|reviewed/i;

const stripQuotes = (s) => s.replace(/'[^']{3,}'|"[^"]{3,}"|“[^”]{3,}”/g, " ");
const sentenceAt = (text, idx) => {
  const p = text.lastIndexOf(". ", idx);
  const start = p < 0 ? 0 : p + 2;
  let end = text.indexOf(". ", idx);
  if (end < 0) end = text.length - 1;
  return clean(text.slice(start, end + 1));
};
const snippet = (s, n = 110) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// docs: [{ name, code, lines: [{ text, loc }] }] → sections per attribute
function sectionise(doc) {
  const out = { general: [], byAttr: {} };
  let cur = null;
  doc.lines.forEach((l) => {
    const m = l.text.match(SECTION_RE);
    if (m) {
      cur = +m[1];
      (out.byAttr[cur] = out.byAttr[cur] || []).push({ ...l, heading: true, doc });
      return;
    }
    const line = { ...l, doc };
    if (cur) out.byAttr[cur].push(line);
    else out.general.push(line);
  });
  return out;
}

export function sampleFromEvidence(docs) {
  for (const d of docs)
    for (const l of d.lines.slice(0, 30)) {
      const m = l.text.match(/(?:walkthrough\s+)?sample\s*(?:selected|id|ref)?\s*:\s*(.+)$/i);
      if (m) return clean(m[1]);
    }
  return null;
}

const RECO = [
  [/authori[sz]ation|delegation|doa/i, "Refresh the DoA / authorisation matrix for the current organisation structure, obtain approval and update the system approval hierarchy; trigger a refresh on every change in roles or limits and at least annually."],
  [/access|responsibilit/i, "Remove the access from users outside the authorised team, grant future access only through an approved access request and review users holding the function at least quarterly."],
  [/end dated|inactive|duplicate vendor|duplicate/i, "End date or block the flagged vendors and define a timeline for actioning items identified in the vendor review; retain evidence of the follow-up."],
  [/contract|agreement|statement of work|sow/i, "Extend the monitoring to all contracts, agreements and statements of work (domestic and overseas) and evidence the monthly management review."],
  [/tolerance/i, "Align the configured tolerance with the policy and restrict who can change it."],
  [/review|logged|monitor/i, "Perform and evidence the review at the frequency stated in the RCM – reviewer, date, comments on every item and follow-up of exceptions – and align the RCM frequency with practice."],
];
const recoFor = (text) => RECO.find(([re]) => re.test(text))?.[1] || "Update the control design so that the test procedure is met and retain evidence of performance.";

export function testControl({ control, sample, docs, index = 0 }) {
  const short = control.id.replace(/\s+/g, "");
  const sections = docs.map(sectionise);
  const results = control.steps.map((step, i) => {
    const n = i + 1;
    const label = control.stepLabels?.[i] || stepLabel(step);
    const attr = { id: `TP${n}`, label, criterion: step, attributes: control.stepAttrs?.[i] || "", procedure: `For walkthrough sample ${sample}, ${step.charAt(0).toLowerCase()}${step.slice(1)}` };
    const st = tokens(step);
    const qs = quoted(step);
    let lines = sections.flatMap((s) => s.byAttr[n] || []);
    let via = "section";
    if (!lines.length) {
      via = "keywords";
      const all = sections.flatMap((s) => [...s.general, ...Object.values(s.byAttr).flat()]).filter((l) => !l.heading);
      lines = all
        .map((l) => {
          const lt = new Set(tokens(l.text));
          const score = st.filter((t) => lt.has(t)).length + (qs.some((q) => l.text.toLowerCase().includes(q)) ? 3 : 0);
          return { l, score };
        })
        .filter((x) => x.score >= 3)
        .sort((a, b) => b.score - a.score)
        .slice(0, 6)
        .map((x) => x.l);
    }
    const body = lines.filter((l) => !l.heading);
    if (!body.length)
      return { attr, status: "Not tested", tick: "–", observation: "No evidence provided that addresses this test procedure.", annotations: [], via: "none", evidenceUsed: [] };

    const joined = body.map((l) => l.text).join(" ");
    const stripped = stripQuotes(joined.replace(/system message:?[^.]*\./gi, " "));
    const neg = stripped.match(NEG_RE);
    const part = !neg && stripped.match(PARTIAL_RE);
    const lt = new Set(tokens(joined));
    const coverage = st.length ? st.filter((t) => lt.has(t)).length / st.length : 1;
    const status = neg ? "Deficiency" : part ? "Partial" : via === "section" || coverage >= 0.35 ? "Pass" : "Partial";
    const hitText = neg?.[0] || part?.[0];
    let hitLine = null;
    let hitIdx = -1;
    if (hitText) {
      const h = hitText.toLowerCase();
      const first = new RegExp(`\\b${h.split(" ")[0].replace(/[^a-z0-9]/g, "")}`, "i");
      hitIdx = body.findIndex((l) => stripQuotes(l.text).toLowerCase().includes(h));
      if (hitIdx < 0) hitIdx = body.findIndex((l) => first.test(stripQuotes(l.text)));
      if (hitIdx < 0) hitIdx = body.findIndex((l) => /walkthrough note|note:/i.test(l.text));
      // a wrapped line: walk back to where the sentence starts
      while (hitIdx > 0 && /^[a-z(]/.test(body[hitIdx].text) && !/[.:]\s*$/.test(body[hitIdx - 1].text)) hitIdx--;
      hitLine = body[hitIdx] || null;
    }
    // annotations: the line carrying the finding first, then supporting lines
    const support = body
      .filter((l) => l !== hitLine)
      .map((l) => ({
        l,
        s:
          (POS_RE.test(l.text) ? 2 : 0) +
          tokens(l.text).filter((t) => st.includes(t)).length +
          (/system message/i.test(l.text) ? 2 : 0) +
          (/\.\s*$|\.\s/.test(l.text) && l.text.length > 50 ? 3 : 0) -
          (!/\d/.test(l.text) && !/[.:]/.test(l.text) ? 4 : 0),
      }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.l);
    const pick = [hitLine, ...support].filter(Boolean).slice(0, status === "Pass" ? 2 : 3);
    const annotations = pick.map((l, k) => ({
      ref: `${short}-TP${n}.${k + 1}`,
      attr: attr.id,
      control: control.id,
      code: l.doc.code,
      file: l.doc.name,
      location: l.loc,
      highlight: snippet(clean(l.text), 90),
      result: l === hitLine ? status : "Pass",
      note:
        l === hitLine
          ? status === "Deficiency"
            ? `Exception – ${label.toLowerCase()} not met`
            : `Partially meets – ${label.toLowerCase()}`
          : /system message/i.test(l.text)
            ? "System control observed on the sample"
            : `Agreed – supports "${label}"`,
    }));
    let observation;
    if (status === "Deficiency" || status === "Partial") {
      const seg = hitIdx >= 0 ? body.slice(hitIdx, hitIdx + 4).map((l) => l.text).join(" ") : joined;
      const at = seg.toLowerCase().indexOf(hitText.toLowerCase());
      observation = sentenceAt(seg, Math.max(at, 0)).replace(/^walkthrough note:\s*/i, "");
      observation = observation.charAt(0).toUpperCase() + observation.slice(1);
    } else {
      const best = support[0] || body[0];
      let j = body.indexOf(best) + 1;
      let txt = clean(best.text);
      while (!/[.)'"]\s*$/.test(txt) && j < body.length && /^[a-z(]/.test(body[j].text)) txt += ` ${clean(body[j++].text)}`;
      observation = `Agreed to ${[...new Set(body.map((l) => l.doc.code))].join(", ")}: ${snippet(txt, 260)}`;
    }
    return { attr, status, tick: status === "Pass" ? "✓" : status === "Partial" ? "◐" : "✗", observation, annotations, via, coverage, evidenceUsed: [...new Set(body.map((l) => l.doc.name))] };
  });

  // observations / exceptions
  const keyish = control.isKey || /^y/i.test(control.fraud) || /high/i.test(control.inherentRisk);
  const exceptions = results
    .filter((r) => r.status === "Deficiency" || r.status === "Partial")
    .map((r, k) => {
      const id = `${short}-OBS-${k + 1}`;
      r.exceptionId = id;
      const severity = r.status === "Deficiency" ? (keyish ? "High" : "Medium") : keyish ? "Medium" : "Low";
      return {
        id,
        control: control.id,
        attrIds: [r.attr.id],
        attrText: r.attr.id,
        title: `${r.attr.label} – ${r.status === "Deficiency" ? "design gap" : "partially designed"}`,
        severity,
        condition: r.observation,
        criteria: `${r.attr.criterion} (RCM ${control.id}: ${snippet(control.description, 160)})`,
        cause: `Annotation refs: ${r.annotations.map((a) => a.ref).join(", ") || "–"}`,
        effect: control.risk || "The control may not prevent or detect the risk it is designed to address.",
        recommendation: recoFor(`${r.attr.criterion} ${r.observation}`),
        owner: control.owner || control.processOwner || "Control owner",
      };
    });

  results.forEach((r) => {
    r.narrative = {
      procedure: r.attr.procedure,
      observation: r.observation,
      conclusion: r.status === "Pass" ? "Designed appropriately." : r.status === "Partial" ? `Partially meets the criterion – see ${r.exceptionId}.` : r.status === "Deficiency" ? `Design deficiency – see ${r.exceptionId}.` : "Not tested – evidence not provided.",
    };
  });

  const ids = (s) => results.filter((r) => r.status === s).map((r) => r.attr.id);
  const def = ids("Deficiency"), part = ids("Partial"), pass = ids("Pass"), nt = ids("Not tested");
  const designEffective = def.length === 0 && nt.length === 0;
  const severity = def.length ? (keyish ? (def.length > 1 ? "Material weakness" : "Significant deficiency") : "Control deficiency") : part.length ? "Observation" : "None";
  const designConclusion = def.length ? "NOT EFFECTIVELY DESIGNED" : nt.length ? "NOT CONCLUDED – EVIDENCE PENDING" : part.length ? "EFFECTIVELY DESIGNED – WITH OBSERVATIONS" : "EFFECTIVELY DESIGNED";
  const summary = {
    designEffective,
    designConclusion,
    conclusion: def.length ? "Not effectively designed" : nt.length ? "Not concluded" : part.length ? "Effective with observations" : "Effectively designed",
    headline: `${def.length} of ${results.length} test procedures deficient${def.length ? ` (${def.join(", ")})` : ""}; ${part.length ? `${part.join(", ")} partial; ` : ""}${pass.length ? `${pass.join(", ")} pass` : "none pass"}${nt.length ? `; ${nt.join(", ")} not tested` : ""}.`,
    deficiency: def.length ? `Proposed severity: ${severity} (for human reviewer confirmation).` : "",
    severity,
    passed: pass.length,
    deficiencies: def.length,
    partial: part.length,
    notTested: nt.length,
    exceptions: exceptions.length,
  };
  const summaryIntro = `On review of the design of control ${control.id} using walkthrough sample ${sample}, we noted the following exceptions`;
  const summaryPoints = exceptions.map((e) => `${e.attrText} ${results.find((r) => r.exceptionId === e.id).attr.label}: ${e.condition}`);

  return {
    control,
    sample,
    results,
    annotations: results.flatMap((r) => r.annotations),
    exceptions,
    observations: exceptions,
    summary,
    summaryIntro,
    summaryPoints,
    evidence: docs.map((d) => ({ code: d.code, name: d.name, kind: d.kindLabel || d.kind })),
    meta: { reference: `WP-${short}-TOD`, sample, testedAt: new Date(), index },
  };
}

export function buildTestProcedures(runs) {
  const st = (s) => (s === "Pass" ? "pass" : s === "Deficiency" ? "exception" : "info");
  return runs.flatMap((r) => [
    {
      id: `t-${r.control.id}-read`,
      label: `${r.control.id} · Read the evidence for sample ${r.sample}`,
      detail: `${r.evidence.length} file(s)`,
      subChecks: r.evidence.length
        ? r.evidence.map((e) => ({ text: `${e.code} ${e.name}`, status: "pass", log: [`[READ] ${r.control.id} ${e.code} ${e.name}`] }))
        : [{ text: "No evidence received for this control", status: "info" }],
    },
    {
      id: `t-${r.control.id}-test`,
      label: `${r.control.id} · Test of design – ${r.results.length} test procedure(s)`,
      detail: r.control.objective || r.control.description,
      subChecks: r.results.map((x) => ({
        text: `${x.attr.id} ${x.attr.label} – ${x.status}${x.annotations[0] ? ` (${x.annotations[0].ref} ${x.annotations[0].code}, ${x.annotations[0].location})` : ""}`,
        status: st(x.status),
        log: [`[TEST] ${r.control.id} ${x.attr.id} ${x.status}`, ...x.annotations.map((a) => `[ANNOTATE] ${a.ref} ${a.code} ${a.location} – “${a.highlight}”`)],
      })),
      points: r.results.filter((x) => x.status !== "Pass").map((x) => `${x.attr.id} ${x.status}: ${x.observation}`),
    },
    {
      id: `t-${r.control.id}-conclude`,
      label: `${r.control.id} · Conclude on design`,
      detail: r.summary.designConclusion,
      subChecks: r.exceptions.length
        ? r.exceptions.map((e) => ({ text: `${e.id} (${e.attrText}) ${e.title} – ${e.severity}`, status: "exception", log: [`[OBSERVATION] ${e.id} ${e.title}`] }))
        : [{ text: `${r.summary.designConclusion}`, status: r.summary.notTested ? "info" : "pass" }],
    },
  ]);
}

export function overallSummary(runs) {
  const n = (fn) => runs.filter(fn).length;
  return {
    controls: runs.length,
    effective: n((r) => r.summary.designConclusion === "EFFECTIVELY DESIGNED"),
    withObs: n((r) => r.summary.designConclusion.includes("WITH OBSERVATIONS")),
    notEffective: n((r) => r.summary.deficiencies > 0),
    pending: n((r) => r.summary.notTested > 0 && !r.summary.deficiencies),
    attributes: runs.reduce((s, r) => s + r.results.length, 0),
    deficiencies: runs.reduce((s, r) => s + r.summary.deficiencies, 0),
    partial: runs.reduce((s, r) => s + r.summary.partial, 0),
    passed: runs.reduce((s, r) => s + r.summary.passed, 0),
    exceptions: runs.reduce((s, r) => s + r.exceptions.length, 0),
  };
}
