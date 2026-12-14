// Analyses a parsed RCM: profile of the controls, RCM quality checks and a
// preliminary design read per control. Pure JS – unit-testable in Node.
import { ASSERTIONS, clean } from "./rcmParser";

const norm = (s) => clean(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : /s$/.test(w) ? "es" : "s"}`;
const isAuto = (c) => /automat/i.test(c.nature) && !/manual/i.test(c.nature);
const isManual = (c) => /manual/i.test(c.nature);
const isHigh = (c) => /high/i.test(c.inherentRisk);
const isFraud = (c) => /^y/i.test(c.fraud);
const periodic = (f) => /daily|weekly|monthly|quarter|annual|year/i.test(f);

// Short, human label for an RCM test step
const LABELS = [
  [/(authori[sz]ation (list|matrix)|delegation of authority)/i, /refresh|timely|updated/i, "Authorisation matrix kept current"],
  [/approval report|approved by the respective/i, null, "Approval per authorisation matrix"],
  [/cannot be processed without|without obtaining the approval/i, null, "System blocks unapproved items"],
  [/approved as per the authori[sz]ation|approved as per the (doa|delegation)/i, null, "Approval agrees to DoA in system"],
  [/validation checks|mandatory/i, /sample|create a sample|attempt/i, "Mandatory fields enforced on sample"],
  [/validation checks|mandatory/i, null, "Mandatory-field validation configured"],
  [/tolerance/i, /sample/i, "Tolerance enforced on sample"],
  [/tolerance/i, null, "Tolerance configured per policy"],
  [/unique|sequential/i, null, "Unique sequential numbering"],
  [/access/i, /restricted|approved/i, "Access restricted and approved"],
  [/access|responsibilit|individuals having/i, null, "Access levels understood"],
  [/end dated|inactive/i, /sample/i, "Inactive vendors blocked on sample"],
  [/end dated|inactive/i, null, "Inactive / duplicate vendors end dated"],
  [/duplicate/i, /attempt|prevents/i, "System prevents duplicates"],
  [/duplicate/i, null, "Duplicate check of report"],
  [/unauthori[sz]ed|fictious|fictitious/i, /sample/i, "Unauthorised supplier blocked"],
  [/unauthori[sz]ed|fictious|fictitious/i, null, "No POs to unauthorised suppliers"],
  [/recording date|modify the date|current date/i, null, "System date cannot be changed"],
  [/corrections?/i, /report/i, "No corrections in report"],
  [/corrections?/i, null, "Corrections after approval blocked"],
  [/error message/i, null, "System error on invalid entry"],
  [/contract|agreement|statement of work|sow/i, /understand|procedures followed/i, "Contract monitoring procedure in place"],
  [/contract|agreement|statement of work|sow/i, /expir/i, "Expiring contracts reported monthly"],
  [/contract|agreement|statement of work|sow/i, null, "Terms agree to contract"],
  [/registration|srf/i, /sample|form/i, "SRF completed and approved"],
  [/registration|srf/i, null, "Supplier registration process exists"],
  [/approvals? from|documents are attached/i, null, "Approvals and documents attached"],
  [/pr to po|approved purchase/i, /sample|doesn't allow|does not allow/i, "System blocks PO without approved PR"],
  [/pr to po|approved purchase/i, null, "POs only from approved PRs"],
  [/review|reviewed/i, null, "Periodic review performed"],
  [/authori[sz]ed by|authori[sz]ed individuals/i, null, "Changes authorised"],
  [/logged/i, null, "Changes logged and reviewed"],
];
export function stepLabel(step) {
  for (const [a, b, label] of LABELS) if (a.test(step) && (!b || b.test(step))) return label;
  const words = clean(step).replace(/^(verify|review|check|ensure|for a sample [^,]*,)\s+(whether|if|that)?\s*/i, "").split(" ");
  const s = words.slice(0, 7).join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1) + (words.length > 7 ? "…" : "");
}

// Preliminary design read of one control → flags
export function controlFlags(c, ctx = {}) {
  const f = [];
  const add = (area, severity, text) => f.push({ area, severity, text });
  if (!c.description) add("Description", "High", "Control description is blank.");
  if (!c.owner) add("Ownership", "Medium", "Control owner is not named.");
  else if (ctx.placeholderOwner) add("Ownership", "Low", `Control owner "${c.owner}" looks like a placeholder – name the role/person who performs the control.`);
  if (!c.frequency) add("Frequency", "Medium", "Frequency is not stated.");
  if (!c.steps.length || !c.testAttributesText) add("Test procedures", "Medium", "No test procedures – the test of design cannot be planned from the RCM.");
  else if (c.stepAttrs && c.stepAttrs.some((a) => !a)) add("Attributes", "Low", `No attributes for ${c.stepAttrs.map((a, i) => (a ? null : `TP${i + 1}`)).filter(Boolean).join(", ")}.`);
  if (!c.assertions.length) add("Assertions", "Low", "No financial statement assertion mapped.");
  if (isAuto(c) && periodic(c.frequency)) add("Nature vs frequency", "Low", `Automated control with a periodic frequency (${c.frequency}) – the periodic part is a manual review; consider splitting it into a separate manual control.`);
  if (isAuto(c) && /review|reviewed|approved by|approvals? from|obtained|monitored/i.test(c.description))
    add("Nature", "Medium", "Described as automated, but the description includes a manual approval or review step – classify as IT-dependent manual / hybrid and test both parts.");
  if (isAuto(c) && /non[\s-]*it/i.test(c.itNature)) add("IT dependency", "Medium", "Automated control marked 'Non-IT Dependent' – an automated control always relies on IT general controls.");
  if (/ad[\s-]?hoc|required basis|as required|when required/i.test(c.description) && periodic(c.frequency))
    add("Frequency", "Medium", `Description says the review is performed ${c.description.match(/ad[\s-]?hoc|(on a )?required basis|as required|when required/i)[0]}, but the RCM frequency is ${c.frequency} – the precision and timing of the review are not defined.`);
  if ((isHigh(c) || isFraud(c)) && !c.isKey) add("Key control", "Medium", `${isFraud(c) ? "Fraud risk" : "High inherent risk"} addressed by a non-key control – confirm another key control covers this risk.`);
  if (isManual(c) && /detective/i.test(c.type) && !/threshold|%|variance|exception|investigat|follow/i.test(c.description))
    add("Precision", "Low", "Manual detective review without a defined threshold or follow-up of exceptions – define what the reviewer looks for and how items are resolved.");
  if (/fictious/i.test(c.description) || /fictious/i.test(c.testAttributesText)) add("Wording", "Low", "Spelling: 'fictious' should read 'fictitious'.");
  return f;
}

export function designStatus(flags) {
  if (flags.some((x) => x.severity === "High")) return "Gap";
  if (flags.some((x) => x.severity === "Medium")) return "Noted";
  return "Adequate";
}

export function analyseRcm(parsed) {
  const { controls } = parsed;
  const owners = new Set(controls.map((c) => c.owner).filter(Boolean));
  const placeholderOwner = controls.some((c) => /^(mr|ms|mrs|dr)\.?\s*[a-z]\.?$/i.test(c.owner)) || (owners.size === 1 && controls.length > 5);
  controls.forEach((c) => {
    c.flags = controlFlags(c, { placeholderOwner });
    c.design = designStatus(c.flags);
    c.stepLabels = c.steps.map(stepLabel);
  });

  const count = (fn) => controls.filter(fn).length;
  const kpis = {
    total: controls.length,
    key: count((c) => c.isKey),
    nonKey: count((c) => !c.isKey),
    automated: count(isAuto),
    manual: count((c) => !isAuto(c)),
    preventive: count((c) => /prevent/i.test(c.type)),
    detective: count((c) => /detect/i.test(c.type)),
    high: count(isHigh),
    fraud: count(isFraud),
    itDependent: count((c) => /it[\s-]*dependent/i.test(c.itNature) && !/non/i.test(c.itNature)),
    steps: controls.reduce((s, c) => s + c.steps.length, 0),
    gaps: count((c) => c.design === "Gap"),
    noted: count((c) => c.design === "Noted"),
  };

  const groups = {};
  controls.forEach((c) => {
    const k = c.subProcess || c.process || "Unassigned";
    (groups[k] = groups[k] || []).push(c);
  });
  const bySubProcess = Object.entries(groups).map(([name, cs]) => ({
    name,
    controls: cs.length,
    ids: `${cs[0].id} – ${cs[cs.length - 1].id}`,
    key: cs.filter((c) => c.isKey).length,
    automated: cs.filter(isAuto).length,
    manual: cs.filter((c) => !isAuto(c)).length,
    high: cs.filter(isHigh).length,
    flagged: cs.filter((c) => c.design !== "Adequate").length,
  }));

  const assertionCoverage = ASSERTIONS.map((a) => ({ assertion: a, controls: count((c) => c.assertions.includes(a)), key: count((c) => c.isKey && c.assertions.includes(a)) })).map((r) => ({
    ...r,
    result: r.controls === 0 ? "Not covered" : r.key === 0 ? "No key control" : "Covered",
  }));

  // ── RCM quality checks ──────────────────────────────────────────────────
  const checks = [];
  const chk = (check, ok, detail, ids = [], warn = false) => checks.push({ check, result: ok ? "Pass" : warn ? "Noted" : "Gap", detail, ids });
  chk("Mandatory RCM columns present", !parsed.missingFields.length, parsed.missingFields.length ? `Missing: ${parsed.missingFields.join(", ")}` : `All key columns found on sheet '${parsed.sheetName}' (header row ${parsed.headerRow}).`);
  const dup = controls.map((c) => c.id).filter((id, i, a) => a.indexOf(id) !== i);
  chk("Control IDs unique", !dup.length, dup.length ? `Duplicate IDs: ${[...new Set(dup)].join(", ")}` : `${plural(controls.length, "control")}, all IDs unique.`, dup);
  const incomplete = controls.filter((c) => !c.description || !c.risk || !c.frequency || !c.type || !c.nature || !c.owner);
  chk("Mandatory fields filled for every control", !incomplete.length, incomplete.length ? `${plural(incomplete.length, "control")} with blanks: ${incomplete.map((c) => c.id).join(", ")}` : "Risk, description, type, nature, frequency and owner filled for all controls.", incomplete.map((c) => c.id));
  const noSteps = controls.filter((c) => !c.testAttributesText);
  chk("Test procedures defined", !noSteps.length, noSteps.length ? `No test procedures: ${noSteps.map((c) => c.id).join(", ")}` : `${kpis.steps} test procedures across ${plural(controls.length, "control")} (${(kpis.steps / Math.max(controls.length, 1)).toFixed(1)} per control).`, noSteps.map((c) => c.id));
  const noAttr = controls.filter((c) => c.steps.length && c.stepAttrs?.some((a) => !a));
  chk("Attributes mapped to test procedures", !noAttr.length && (parsed.columns.attributes !== undefined || parsed.attributesSource === "standard"), parsed.attributesSource === "standard" && !noAttr.length ? `Attributes for all ${kpis.steps} test procedures${parsed.columns.attributes === undefined ? " – the RCM has no Attributes column, so the standard P2P attributes were applied" : " (blank ones completed from the standard P2P attributes)"}.` : parsed.columns.attributes === undefined ? "No Attributes column in the RCM – attributes per test procedure (e.g. TP1-1, 2) not defined." : noAttr.length ? `Test procedures without attributes: ${noAttr.map((c) => c.id).join(", ")}.` : `Attributes defined for all ${kpis.steps} test procedures.`, noAttr.map((c) => c.id), true);
  const variants = {};
  controls.forEach((c) => c.frequency && (variants[norm(c.frequency)] = variants[norm(c.frequency)] || new Set()).add(c.frequency));
  const inconsistent = Object.values(variants).filter((s) => s.size > 1).map((s) => [...s]);
  chk("Frequency values standardised", !inconsistent.length, inconsistent.length ? `Same frequency written in different ways: ${inconsistent.map((v) => v.map((x) => `"${x}"`).join(" / ")).join("; ")}.` : "Frequency values are consistent.", [], true);
  const hybrid = controls.filter((c) => c.flags.some((f) => f.area === "Nature" || f.area === "Nature vs frequency" || f.area === "IT dependency"));
  chk("Nature, frequency and IT dependency consistent", !hybrid.length, hybrid.length ? `${plural(hybrid.length, "control")} described as automated but with a manual review/approval or periodic frequency: ${hybrid.map((c) => c.id).join(", ")}.` : "Consistent.", hybrid.map((c) => c.id));
  const keyGap = controls.filter((c) => (isHigh(c) || isFraud(c)) && !c.isKey);
  chk("High / fraud risks covered by key controls", !keyGap.length, keyGap.length ? `High or fraud risk on non-key controls: ${keyGap.map((c) => c.id).join(", ")}.` : "All high and fraud risks have key controls.", keyGap.map((c) => c.id), true);
  const freqMismatch = controls.filter((c) => c.flags.some((f) => f.area === "Frequency"));
  chk("Description agrees with stated frequency", !freqMismatch.length, freqMismatch.length ? `Description and frequency disagree: ${freqMismatch.map((c) => c.id).join(", ")}.` : "Agrees.", freqMismatch.map((c) => c.id));
  chk("Control owners named", !placeholderOwner, placeholderOwner ? `Owner field holds a placeholder or a single name for every control (${[...owners].join(", ")}).` : `${plural(owners.size, "owner")} named.`, [], true);
  const noAssert = controls.filter((c) => !c.assertions.length);
  const missingAssert = assertionCoverage.filter((a) => a.controls === 0 && Object.keys(parsed.assertionCols).includes(a.assertion));
  chk("Assertions mapped", !noAssert.length, noAssert.length ? `No assertion mapped: ${noAssert.map((c) => c.id).join(", ")}` : `All controls mapped${missingAssert.length ? `; not addressed by any control: ${missingAssert.map((a) => a.assertion).join(", ")}` : ""}.`, noAssert.map((c) => c.id), true);

  const procedures = [
    {
      id: "r-read",
      label: "Read the workbook and locate the RCM",
      detail: `Sheet '${parsed.sheetName}', header row ${parsed.headerRow}`,
      subChecks: [
        { text: `Header row found on '${parsed.sheetName}' (row ${parsed.headerRow}) – ${parsed.headers.filter(Boolean).length} columns`, status: "pass", log: [`[READ] RCM sheet '${parsed.sheetName}' header row ${parsed.headerRow}`] },
        { text: `${Object.keys(parsed.columns).length} RCM fields mapped (${Object.keys(parsed.columns).slice(0, 8).join(", ")}…)`, status: parsed.missingFields.length ? "info" : "pass", log: [`[MAP] ${Object.entries(parsed.columns).map(([k, v]) => `${k}=col${v + 1}`).join(" ")}`] },
        { text: `${Object.keys(parsed.assertionCols).length} assertion columns mapped`, status: "pass", log: [`[MAP] assertions: ${Object.keys(parsed.assertionCols).join(", ")}`] },
      ],
    },
    {
      id: "r-controls",
      label: "Extract controls, test procedures and attributes",
      detail: `${plural(controls.length, "control")} · ${plural(kpis.steps, "test procedure")}`,
      subChecks: bySubProcess.map((g) => ({ text: `${g.name}: ${plural(g.controls, "control")} (${g.ids}) · ${g.key} key`, status: "pass", log: [`[EXTRACT] ${g.name} → ${g.controls} controls`] })),
    },
    {
      id: "r-quality",
      label: "RCM quality checks",
      detail: "Completeness, consistency and classification of the matrix",
      subChecks: checks.map((c) => ({ text: `${c.check} – ${c.detail}`, status: c.result === "Pass" ? "pass" : c.result === "Gap" ? "exception" : "info", log: [`[CHECK] ${c.check}: ${c.result}`] })),
    },
    {
      id: "r-design",
      label: "Preliminary design read per control",
      detail: `${kpis.gaps} gap · ${kpis.noted} noted · ${kpis.total - kpis.gaps - kpis.noted} adequate`,
      subChecks: bySubProcess.map((g) => {
        const cs = groups[g.name];
        const flagged = cs.filter((c) => c.design !== "Adequate");
        return {
          text: flagged.length ? `${g.name}: ${flagged.map((c) => `${c.id} (${c.flags.map((f) => f.area).join(", ")})`).join("; ")}` : `${g.name}: no design points`,
          status: cs.some((c) => c.design === "Gap") ? "exception" : flagged.length ? "info" : "pass",
          log: cs.map((c) => `[DESIGN] ${c.id} ${c.design}${c.flags.length ? ` – ${c.flags.map((f) => f.area).join(", ")}` : ""}`),
        };
      }),
    },
  ];

  return { ...parsed, kpis, bySubProcess, assertionCoverage, checks, procedures };
}
