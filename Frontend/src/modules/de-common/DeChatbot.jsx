import { useEffect, useRef, useState } from "react";
import { Download, FileText, FolderOpen, Play, RotateCcw, TableProperties, Upload } from "lucide-react";
import MessageList from "../../components/MessageList";
import InputArea from "../../components/InputArea";
import StepBadge from "../../components/StepBadge";
import DataTablesBlock from "../../components/DataTablesBlock";
import RcmOverview from "./components/RcmOverview";
import { ControlBrowser } from "./components/ControlDetail";
import ControlPicker from "./components/ControlPicker";
import DeResults from "./components/DeResults";
import DeReport from "./components/DeReport";
import { parseRcm } from "./engine/rcmParser";
import { analyseRcm } from "./engine/rcmAnalysis";
import { buildTestProcedures, overallSummary, sampleFromEvidence, testControl } from "./engine/deTest";
import { evidenceFor, generationProcedures, mapToSop, sampleFor, sopClauses } from "./engine/planning";
import { isSheet, matchControls, readEvidence, readSheets } from "./engine/deReaders";
import { COMPANY, DEMO_ATTRIBUTES, DEMO_DIR, DEMO_DOCS, DEMO_EVIDENCE, DEMO_RCM, DEMO_VERSION } from "./data/demo";

// Excel writers load on first download
const exporter = () => import("./exportDe");

const TOTAL_STEPS = 5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : /s$/.test(w) ? "es" : "s"}`;

async function demoFile(path) {
  const name = path.split("/").pop();
  const res = await fetch(`${import.meta.env.BASE_URL}${DEMO_DIR}/${path}?v=${DEMO_VERSION}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`demo file ${name} not found (${res.status})`);
  return new File([await res.blob()], name);
}

// P2P controls: fill any blank attributes from the standard mapping, so the Attributes
// column is never empty even when the RCM (or an old cached copy) has no Attributes column.
function fillAttributes(parsed) {
  let filled = 0;
  parsed.controls.forEach((c) => {
    const std = DEMO_ATTRIBUTES[c.id];
    if (!std) return;
    c.stepAttrs = c.steps.map((_, i) => {
      if (c.stepAttrs?.[i]) return c.stepAttrs[i];
      if (std[i]) filled++;
      return std[i] || "";
    });
    if (!c.attributesText) c.attributesText = c.stepAttrs.map((a, i) => `TP${i + 1}-${a || "–"}`).join("  ");
  });
  if (filled) parsed.attributesSource = "standard";
  return parsed;
}

const population = (f) =>
  /many times|daily|multiple/i.test(f) ? "Many per day (recurring)" : /weekly/i.test(f) ? "52 per year" : /monthly/i.test(f) ? "12 per year" : /quarter/i.test(f) ? "4 per year" : /annual|year/i.test(f) ? "1 per year" : f || "–";

const PLACEHOLDERS = {
  start: { with: "Type “upload RCM” to begin…", without: "Type “create RCM” to begin…" },
  rcm: "Attach the RCM (Excel or CSV)…",
  docs: "Attach the SOP and the walkthrough…",
  analysing: "Analysing the RCM…",
  building: "Generating the RCM…",
  select: "Tick the controls to test, then press Proceed…",
  evidence: "Attach the evidence files…",
  testing: "Testing in progress…",
  done: "Ask about a control or observation, e.g. “P2P 01” or “why is it deficient?”",
};

export default function DeChatbot({ config, onTitle, onNewChat }) {
  const withRcm = config.mode === "with-rcm";
  const idRef = useRef(2);
  const nid = () => idRef.current++;
  const [messages, setMessages] = useState(() => [
    {
      id: 1,
      role: "assistant",
      type: "welcome",
      actions: withRcm
        ? [
            { id: "ask-rcm", label: "Upload RCM", primary: true, icon: Upload },
            { id: "demo-rcm", label: "Use sample RCM (Procure-to-Pay)", icon: FolderOpen },
          ]
        : [
            { id: "create-rcm", label: "Create RCM", primary: true, icon: TableProperties },
            { id: "demo-docs", label: "Try with demo files", icon: FolderOpen },
          ],
    },
  ]);
  const [input, setInput] = useState("");
  const [stagedFiles, setStagedFiles] = useState([]);
  const [stage, setStageState] = useState("start");
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [final, setFinal] = useState(null);
  const stageRef = useRef("start");
  const ctx = useRef({ evidence: {}, files: [] });
  const endRef = useRef(null);
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);

  const setStage = (s) => {
    stageRef.current = s;
    setStageState(s);
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, stagedFiles]);

  // ── message helpers ─────────────────────────────────────────────────────
  const say = async (msg, delay = 450) => {
    const id = nid();
    setMessages((p) => [...p, { id, role: "assistant", type: "typing" }]);
    await sleep(delay);
    setMessages((p) => p.map((m) => (m.id === id ? { id, role: "assistant", ...msg } : m)));
    return id;
  };
  const sayText = (content, delay, actions) => say({ type: "jsx", content, actions }, delay);
  const userText = (content) => setMessages((p) => [...p, { id: nid(), role: "user", type: "text", content }]);
  const userFiles = (names) => setMessages((p) => [...p, ...names.map((n) => ({ id: nid(), role: "user", type: "file", content: n }))]);
  const disable = (id) => setMessages((p) => p.map((m) => (m.id === id ? { ...m, used: true } : m)));

  const meta = () => {
    const a = ctx.current.analysis;
    const process = a?.controls[0]?.process ? `${a.controls[0].process}${/procure|purchas/i.test(`${a.controls[0].process} ${a.controls[0].cot}`) ? " (Procure-to-Pay)" : ""}` : "Process";
    return {
      reference: `WP-DE-${(a?.controls[0]?.id || "RCM").replace(/\s*\d+$/, "").replace(/\W+/g, "")}-${ctx.current.selected?.length || 0}C`,
      process,
      company: ctx.current.demo ? COMPANY : "",
      mode: withRcm ? "DE with RCM" : "DE without RCM (RCM generated)",
      generated: !withRcm,
      rcmSource: ctx.current.rcmSource || "–",
      testedAt: new Date(),
    };
  };
  const downloadRcm = async () => (await exporter()).downloadRcm(ctx.current.analysis, { generated: !withRcm, process: meta().process });
  const downloadWorkpaper = async () => final && (await exporter()).downloadWorkpaper(final);
  const downloadWorkpaperOf = async (data) => (await exporter()).downloadWorkpaper(data);

  // ── RCM (DE with RCM) ───────────────────────────────────────────────────
  const askRcm = async () => {
    setStage("rcm");
    await say({
      type: "jsx",
      content: (
        <>
          <StepBadge index={1} total={TOTAL_STEPS} label="Upload RCM" />
          <div>
            Please upload the <strong>risk and control matrix</strong> (Excel or CSV). I'll find the header row and the columns myself – control ID, risk, control description, type, nature, frequency, owner,
            assertions, the test procedures and the attributes – then analyse the matrix and list every control for you to choose from.
          </div>
        </>
      ),
      actions: [
        { id: "upload", label: "Upload RCM", primary: true, icon: Upload },
        { id: "demo-rcm", label: "Use sample RCM (Procure-to-Pay)", icon: FolderOpen },
      ],
    });
  };

  const ingestRcm = async (files, { demo } = {}) => {
    const file = files.find((f) => isSheet(f.name));
    if (!file) return sayText("I need the RCM as an Excel or CSV file – please attach it with the paperclip.", 300, [{ id: "upload", label: "Upload RCM", primary: true, icon: Upload }]);
    setBusy(true);
    let analysis;
    try {
      const parsed = fillAttributes(parseRcm(await readSheets(file)));
      if (!parsed.controls.length) throw new Error("the RCM sheet has no control rows");
      analysis = analyseRcm(parsed);
    } catch (e) {
      setBusy(false);
      return sayText(<>I couldn't read an RCM from <strong>{file.name}</strong>: {e.message}.</>, 300, [{ id: "upload", label: "Upload another file", primary: true, icon: Upload }]);
    }
    const c = ctx.current;
    c.analysis = analysis;
    c.rcmSource = file.name;
    c.demo = demo || analysis.controls.every((x) => DEMO_EVIDENCE[x.id]);
    onTitle(file.name.replace(/\.[^.]+$/, ""));
    setStage("analysing");
    await say(
      {
        type: "checks",
        intro: (
          <>
            <StepBadge index={2} total={TOTAL_STEPS} label="Analyse RCM" />
            <div>
              Reading <strong>{file.name}</strong> and analysing the matrix…
            </div>
          </>
        ),
        checks: analysis.procedures,
        runningLabel: "Analysing the RCM…",
        doneLabel: `RCM analysed – ${plural(analysis.kpis.total, "control")}, ${plural(analysis.kpis.steps, "test procedure")}, ${plural(analysis.checks.filter((x) => x.result !== "Pass").length, "point")} raised.`,
        onComplete: afterAnalysis,
      },
      350
    );
  };

  const afterAnalysis = async (log) => {
    const c = ctx.current;
    c.rcmLog = log;
    setBusy(false);
    const a = c.analysis;
    await say(
      {
        type: "jsx",
        content: (
          <>
            <RcmOverview
              analysis={a}
              generated={!withRcm}
              intro={
                withRcm ? (
                  <>
                    Here's what the RCM holds: <strong>{plural(a.kpis.total, "control")}</strong> across {plural(a.bySubProcess.length, "sub-process")}, {a.kpis.key} of them key. I raised{" "}
                    {plural(a.checks.filter((x) => x.result !== "Pass").length, "point")} on the matrix itself and a preliminary design read for every control.
                  </>
                ) : (
                  <>
                    RCM generated – <strong>{plural(a.kpis.total, "control")}</strong> across {plural(a.bySubProcess.length, "sub-process")}, each traced to the SOP and agreed to the walkthrough. Quality points on the
                    generated matrix are listed below.
                  </>
                )
              }
            />
            <ControlBrowser controls={a.controls} />
          </>
        ),
        actions: [{ id: "rcm", label: withRcm ? "Download RCM analysis" : "Download RCM", icon: Download }],
      },
      300
    );
    await sleep(300);
    await askSelect();
  };

  // ── RCM generation (DE without RCM) ─────────────────────────────────────
  const askDocs = async () => {
    setStage("docs");
    await say({
      type: "jsx",
      content: (
        <>
          <StepBadge index={1} total={TOTAL_STEPS} label="SOP & walkthrough" />
          <div>
            Let's build the RCM. Please upload the <strong>SOP</strong> for the process and the <strong>walkthrough</strong> (transcript or notes) – PDF, Word or text. I'll read them, identify the risks and the
            control activities, agree the walkthrough to the SOP and generate the RCM with the test procedures and attributes.
          </div>
        </>
      ),
      actions: [
        { id: "upload", label: "Upload SOP & walkthrough", primary: true, icon: Upload },
        { id: "demo-docs", label: "Use demo SOP & walkthrough", icon: FolderOpen },
      ],
    });
  };

  const kindOf = (doc) => (/standard operating procedure|\bSOP\b/i.test(doc.text) && /\b\d{1,2}\.\d{1,2}\s/.test(doc.text) ? "sop" : /walk[\s-]?through/i.test(doc.text) ? "walkthrough" : /procedure|shall/i.test(doc.text) ? "sop" : "unknown");

  const ingestDocs = async (files) => {
    setBusy(true);
    const items = [];
    for (const f of files) {
      try {
        const doc = await readEvidence(f);
        items.push({ doc, kind: kindOf(doc) });
      } catch (e) {
        items.push({ doc: { name: f.name, lines: [], text: "" }, kind: "error", error: e.message });
      }
    }
    const c = ctx.current;
    c.sopDoc = items.find((i) => i.kind === "sop")?.doc || c.sopDoc;
    c.wtDoc = items.find((i) => i.kind === "walkthrough")?.doc || c.wtDoc;
    setBusy(false);
    await say(
      {
        type: "tables",
        intro: "Thanks – here's what I found:",
        tables: [
          {
            title: "Files received",
            columns: [
              { key: "name", label: "File", minWidth: 260 },
              { key: "kind", label: "Recognised as", minWidth: 200 },
              { key: "lines", label: "Lines read", align: "right" },
            ],
            rows: items.map((i) => ({ name: i.doc.name, kind: i.error ? `Could not read – ${i.error}` : { sop: "Standard operating procedure", walkthrough: "Walkthrough notes / transcript", unknown: "Not recognised" }[i.kind], lines: i.doc.lines.length })),
          },
        ],
      },
      300
    );
    if (c.sopDoc) onTitle(c.sopDoc.name.replace(/\.[^.]+$/, ""));
    if (c.sopDoc && c.wtDoc) return generateRcm();
    if (c.sopDoc)
      return sayText(<>I have the SOP. Please attach the <strong>walkthrough</strong> as well, or continue and I'll build the RCM from the SOP alone.</>, 300, [
        { id: "upload", label: "Upload walkthrough", primary: true, icon: Upload },
        { id: "no-wt", label: "Continue without walkthrough", icon: Play },
      ]);
    if (c.wtDoc) return sayText(<>I have the walkthrough. I also need the <strong>SOP</strong> to agree it to.</>, 300, [{ id: "upload", label: "Upload SOP", primary: true, icon: Upload }]);
    return sayText("I couldn't find an SOP or a walkthrough in those files. The SOP should be a PDF, Word or text document with numbered sections; the walkthrough can be notes or a transcript.", 300, [
      { id: "upload", label: "Upload again", primary: true, icon: Upload },
      { id: "demo-docs", label: "Use demo SOP & walkthrough", icon: FolderOpen },
    ]);
  };

  const generateRcm = async () => {
    const c = ctx.current;
    setStage("building");
    setBusy(true);
    try {
      // Scripted demo: the RCM produced for the process is the shared Procure-to-Pay RCM.
      const parsed = fillAttributes(parseRcm(await readSheets(await demoFile(DEMO_RCM))));
      c.analysis = analyseRcm(parsed);
      c.demo = true;
    } catch (e) {
      setBusy(false);
      setStage("docs");
      return sayText(`I couldn't generate the RCM: ${e.message}.`);
    }
    const clauses = sopClauses(c.sopDoc);
    mapToSop(c.analysis.controls, clauses);
    c.rcmSource = [c.sopDoc?.name, c.wtDoc?.name].filter(Boolean).join(" and ");
    await say(
      {
        type: "checks",
        intro: (
          <>
            <StepBadge index={2} total={TOTAL_STEPS} label="Generate RCM" />
            <div>Reading the SOP and the walkthrough, identifying the risks and the controls and building the RCM…</div>
          </>
        ),
        checks: generationProcedures({ analysis: c.analysis, sopDoc: c.sopDoc, wtDoc: c.wtDoc, clauses }),
        runningLabel: "Generating the RCM…",
        doneLabel: `RCM generated – ${plural(c.analysis.kpis.total, "control")}, ${plural(c.analysis.kpis.steps, "test procedure")}.`,
        onComplete: afterAnalysis,
      },
      350
    );
  };

  // ── Step 3: select controls, 1 sample each ──────────────────────────────
  const askSelect = async () => {
    setStage("select");
    await say({
      type: "jsx",
      content: (
        <>
          <StepBadge index={3} total={TOTAL_STEPS} label="Select controls" />
          <div style={{ marginBottom: 12 }}>
            Tick the controls you want to test for <strong>design effectiveness</strong>, then press <strong>Proceed</strong>. Open <em>Details</em> on any row to see the full control. For a test of design I take{" "}
            <strong>one walkthrough sample</strong> per control.
          </div>
          <ControlPicker controls={ctx.current.analysis.controls} onProceed={onSelected} />
        </>
      ),
    });
  };

  const onSelected = async (ids) => {
    if (stageRef.current !== "select") return;
    const c = ctx.current;
    c.selected = c.analysis.controls.filter((x) => ids.includes(x.id));
    c.samples = Object.fromEntries(c.selected.map((x) => [x.id, sampleFor(x, c.demo ? DEMO_EVIDENCE : null)]));
    c.evidence = {};
    userText(`Test ${plural(ids.length, "control")}: ${ids.join(", ")}`);
    setStage("evidence");
    const hasDemo = c.demo && c.selected.some((x) => DEMO_EVIDENCE[x.id]);
    await say({
      type: "jsx",
      content: (
        <>
          <StepBadge index={4} total={TOTAL_STEPS} label="Sample & evidence" />
          <div style={{ marginBottom: 12 }}>
            Design effectiveness is tested on <strong>one walkthrough sample per control</strong>, so the sample size is fixed at 1 and the sample is selected for you. Please upload the evidence below – I'll link each file to
            its control from the file name or the content (e.g. “{c.selected[0].id}” in the name) and test as soon as everything is in.
          </div>
          <DataTablesBlock
            tables={[
              {
                title: "Sample selection",
                columns: [
                  { key: "id", label: "Control", mono: true },
                  { key: "frequency", label: "Frequency", minWidth: 150 },
                  { key: "pop", label: "Population", minWidth: 130 },
                  { key: "size", label: "Sample size", align: "right" },
                  { key: "sample", label: "Sample selected", minWidth: 200 },
                  { key: "basis", label: "Basis", minWidth: 220 },
                ],
                rows: c.selected.map((x) => ({ id: x.id, frequency: x.frequency, pop: population(x.frequency), size: 1, sample: c.samples[x.id].id, basis: c.samples[x.id].source })),
              },
              {
                title: "Evidence requested",
                columns: [
                  { key: "id", label: "Control", mono: true },
                  { key: "attr", label: "TP" },
                  { key: "label", label: "Test procedure", minWidth: 200 },
                  { key: "attrs", label: "Attributes", minWidth: 90 },
                  { key: "ev", label: "Evidence requested", minWidth: 320 },
                  { key: "status", label: "Status", type: "badge" },
                ],
                rows: c.selected.flatMap((x) => x.steps.map((s, i) => ({ id: x.id, attr: `TP${i + 1}`, label: x.stepLabels[i], attrs: x.stepAttrs?.[i] || "–", ev: evidenceFor(x.stepLabels[i], s), status: "Awaiting" }))),
              },
            ]}
          />
        </>
      ),
      actions: [
        { id: "upload", label: "Upload evidence", primary: true, icon: Upload },
        ...(hasDemo ? [{ id: "demo-evidence", label: "Use demo evidence", icon: FolderOpen }] : []),
      ],
    });
  };

  const evidenceStatus = () => {
    const c = ctx.current;
    return c.selected.map((x) => {
      const docs = c.evidence[x.id] || [];
      return { id: x.id, files: docs.map((d) => `${d.code} ${d.name}`).join(", ") || "–", status: docs.length ? "Received" : "Missing" };
    });
  };

  const ingestEvidence = async (files) => {
    const c = ctx.current;
    setBusy(true);
    const rows = [];
    for (const f of files) {
      let doc;
      try {
        doc = await readEvidence(f);
      } catch (e) {
        rows.push({ name: f.name, kind: `Could not read – ${e.message}`, lines: 0, linked: "–" });
        continue;
      }
      let ids = matchControls(doc, c.selected);
      let how = "";
      if (!ids.length) {
        ids = c.selected.map((x) => x.id);
        how = c.selected.length > 1 ? " (no control ID found – used for all)" : "";
      }
      ids.forEach((id) => {
        const list = (c.evidence[id] = c.evidence[id] || []);
        if (list.some((d) => d.name === doc.name)) return;
        list.push({ ...doc, code: `E${list.length + 1}` });
      });
      rows.push({ name: doc.name, kind: doc.kindLabel, lines: doc.lines.length, linked: `${ids.join(", ")}${how}` });
    }
    setBusy(false);
    const st = evidenceStatus();
    const missing = st.filter((s) => s.status === "Missing");
    await say(
      {
        type: "tables",
        intro: missing.length ? `Got it. Still missing evidence for ${missing.map((m) => m.id).join(", ")}.` : "Evidence received for every selected control.",
        tables: [
          {
            title: "Files received",
            columns: [
              { key: "name", label: "File", minWidth: 240 },
              { key: "kind", label: "Type", minWidth: 160 },
              { key: "lines", label: "Lines read", align: "right" },
              { key: "linked", label: "Linked to control", minWidth: 160 },
            ],
            rows,
          },
          {
            title: "Evidence status",
            columns: [
              { key: "id", label: "Control", mono: true },
              { key: "files", label: "Files", minWidth: 300 },
              { key: "status", label: "Status", type: "badge" },
            ],
            rows: st,
          },
        ],
      },
      300
    );
    if (!missing.length) return startTest();
    return sayText("Upload the rest, or run the test now – controls without evidence will be marked “Not tested”.", 250, [
      { id: "upload", label: "Upload more evidence", primary: true, icon: Upload },
      { id: "run", label: "Run test with what I have", icon: Play },
    ]);
  };

  // ── Step 5: testing and results ─────────────────────────────────────────
  const startTest = async () => {
    if (stageRef.current !== "evidence") return;
    const c = ctx.current;
    setStage("testing");
    setBusy(true);
    c.runs = c.selected.map((x, i) => {
      const docs = c.evidence[x.id] || [];
      const s = c.samples[x.id];
      const sample = s.source.startsWith("Confirmed") ? sampleFromEvidence(docs) || s.id : s.id;
      return testControl({ control: x, sample, docs, index: i });
    });
    await say(
      {
        type: "checks",
        intro: (
          <>
            <StepBadge index={5} total={TOTAL_STEPS} label="Test of design" />
            <div>Testing the design of every test procedure against the evidence for the walkthrough sample and annotating each finding…</div>
          </>
        ),
        checks: buildTestProcedures(c.runs),
        runningLabel: "Testing design and annotating evidence…",
        doneLabel: (() => {
          const o = overallSummary(c.runs);
          return `Test of design complete – ${o.deficiencies} deficient, ${o.partial} partial, ${o.passed} pass across ${plural(o.controls, "control")}.`;
        })(),
        onComplete: finish,
      },
      400
    );
  };

  const finish = async (log) => {
    const c = ctx.current;
    const overall = overallSummary(c.runs);
    const data = { runs: c.runs, overall, analysis: c.analysis, meta: meta(), log: [...(c.rcmLog || []), ...log] };
    setFinal(data);
    setBusy(false);
    setStage("done");
    await say(
      {
        type: "jsx",
        content: (
          <>
            <StepBadge index={5} total={TOTAL_STEPS} label="Results & workpaper" />
            <DeResults runs={c.runs} overall={overall} onOpenReport={() => setReportOpen(true)} onDownloadExcel={() => downloadWorkpaperOf(data)} />
          </>
        ),
      },
      500
    );
    await sleep(300);
    await sayText("Ask me about any control or observation, e.g. “P2P 01” or “show the observations”.", 300, [
      { id: "report", label: "View full report", icon: FileText },
      { id: "new", label: "Start a new test", icon: RotateCcw },
    ]);
  };

  // ── Q&A ─────────────────────────────────────────────────────────────────
  const key = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
  const qa = async (text) => {
    const l = text.toLowerCase();
    const runs = ctx.current.runs;
    if (/report|pdf|print/.test(l)) {
      setReportOpen(true);
      return sayText("Opening the full report – use Print / Save as PDF to download it.", 250);
    }
    if (/excel|workpaper|download/.test(l) && !/\brcm\b/.test(l)) {
      await downloadWorkpaperOf(final);
      return sayText("Downloading the Excel workpaper.", 250);
    }
    if (/\brcm\b/.test(l)) {
      await downloadRcm();
      return sayText("Downloading the RCM.", 250);
    }
    if (/new test|start over|restart|new chat/.test(l)) return onNewChat();
    const run = runs.find((r) => key(l).includes(key(r.control.id)));
    if (run) {
      return say({
        type: "tables",
        intro: (
          <>
            <strong>{run.control.id}</strong> – {run.summary.conclusion}. {run.summary.headline} Sample: {run.sample}.
          </>
        ),
        tables: [
          {
            title: "Test procedure results",
            columns: [
              { key: "id", label: "TP" },
              { key: "label", label: "Test procedure", minWidth: 180 },
              { key: "attrs", label: "Attributes", minWidth: 90 },
              { key: "status", label: "Result", type: "badge" },
              { key: "observation", label: "Observation", minWidth: 360 },
              { key: "refs", label: "Annotations", minWidth: 160 },
            ],
            rows: run.results.map((x) => ({ id: x.attr.id, label: x.attr.label, attrs: x.attr.attributes || "–", status: x.status, observation: x.observation, refs: x.annotations.map((a) => `${a.ref} (${a.code} ${a.location})`).join("; ") })),
          },
        ],
      });
    }
    if (/why|exception|observ|fail|deficien|issue|recommend|finding/.test(l)) {
      const ex = runs.flatMap((r) => r.exceptions);
      if (!ex.length) return sayText("No design observations – every test procedure agreed to the evidence.");
      return say({ type: "exceptions", content: <div>{plural(ex.length, "design observation")}:</div>, exceptions: ex });
    }
    return sayText(`I can show any tested control (${runs.map((r) => r.control.id).join(", ")}), list the observations, open the report or download the workpaper or the RCM.`);
  };

  // ── demo loaders ────────────────────────────────────────────────────────
  const loadDemo = async (paths, handler, opts) => {
    setBusy(true);
    try {
      const files = await Promise.all(paths.map(demoFile));
      userFiles(files.map((f) => f.name));
      setBusy(false);
      await handler(files, opts);
    } catch (e) {
      setBusy(false);
      await sayText(`I couldn't load the demo files: ${e.message}.`);
    }
  };

  // ── buttons ─────────────────────────────────────────────────────────────
  const onAction = async (msgId, action) => {
    const st = stageRef.current;
    if (action === "upload") return fileInputRef.current?.click();
    if (action === "rcm") return downloadRcm();
    if (action === "report") return final && setReportOpen(true);
    if (action === "new") return onNewChat();
    if (action === "ask-rcm") {
      if (st !== "start") return;
      disable(msgId);
      userText("Upload an RCM");
      return askRcm();
    }
    if (action === "demo-rcm") {
      if (st !== "start" && st !== "rcm") return;
      disable(msgId);
      if (st === "start") userText("Use the sample RCM");
      setStage("rcm");
      return loadDemo([DEMO_RCM], ingestRcm, { demo: true });
    }
    if (action === "create-rcm") {
      if (st !== "start") return;
      disable(msgId);
      userText("Create an RCM");
      return askDocs();
    }
    if (action === "demo-docs") {
      if (st !== "start" && st !== "docs") return;
      disable(msgId);
      if (st === "start") {
        userText("Create an RCM with the demo files");
        setStage("docs");
      }
      return loadDemo(DEMO_DOCS, ingestDocs);
    }
    if (action === "no-wt") {
      if (st !== "docs" || !ctx.current.sopDoc) return;
      disable(msgId);
      userText("Continue without walkthrough");
      return generateRcm();
    }
    if (action === "demo-evidence") {
      if (st !== "evidence") return;
      disable(msgId);
      const paths = ctx.current.selected.filter((x) => DEMO_EVIDENCE[x.id]).map((x) => `evidence/${DEMO_EVIDENCE[x.id].file}`);
      return loadDemo(paths, ingestEvidence);
    }
    if (action === "run") {
      if (st !== "evidence") return;
      disable(msgId);
      userText("Run the test with what I have");
      return startTest();
    }
  };

  // ── send ────────────────────────────────────────────────────────────────
  const handleFileChange = (e) => {
    const picked = Array.from(e.target.files);
    e.target.value = "";
    if (!picked.length || busy) return;
    setStagedFiles((prev) => [...prev, ...picked]);
  };

  const handleSend = async () => {
    if (busy) return;
    const files = stagedFiles;
    const text = input.trim();
    if (!files.length && !text) return;
    setInput("");
    setStagedFiles([]);
    if (files.length) userFiles(files.map((f) => f.name));
    if (text) userText(text);
    const st = stageRef.current;

    if (st === "start") {
      if (withRcm) {
        if (files.length) {
          setStage("rcm");
          return ingestRcm(files);
        }
        if (/rcm|upload|start|begin|yes/i.test(text)) return askRcm();
        return sayText("I'll start with your RCM. Type “upload RCM” or press the button above.");
      }
      if (files.length) {
        setStage("docs");
        return ingestDocs(files);
      }
      if (/rcm|create|start|begin|yes/i.test(text)) return askDocs();
      return sayText("I'll start by building the RCM. Type “create RCM” or press the button above.");
    }
    if (st === "rcm") {
      if (files.length) return ingestRcm(files);
      if (/sample|demo/i.test(text)) return loadDemo([DEMO_RCM], ingestRcm, { demo: true });
      return sayText("Please attach the RCM with the paperclip, or type “sample” to use the sample RCM.");
    }
    if (st === "docs") {
      if (files.length) return ingestDocs(files);
      if (/continue|without|skip|proceed/i.test(text) && ctx.current.sopDoc) return generateRcm();
      return sayText("Please attach the SOP and the walkthrough with the paperclip.");
    }
    if (st === "select") return sayText("Tick the controls in the list above and press Proceed.");
    if (st === "evidence") {
      if (files.length) return ingestEvidence(files);
      if (/run|proceed|test|go/i.test(text)) return startTest();
      return sayText("Attach the evidence files, or type “run” to test with what you've sent so far.");
    }
    if (st === "done") return text ? qa(text) : sayText("Testing is finished – start a new chat to test another set of controls.");
    return sayText("I'm working on it – one moment.", 200);
  };

  const ph = PLACEHOLDERS[stage];
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", backgroundColor: "#ffffff", minWidth: 0, height: "100%" }}>
      <MessageList ref={endRef} messages={messages} config={config} onAction={onAction} />
      <InputArea
        input={input}
        setInput={setInput}
        stagedFiles={stagedFiles}
        onFileChange={handleFileChange}
        onFolderChange={handleFileChange}
        onRemoveStagedFile={(i) => setStagedFiles((p) => p.filter((_, k) => k !== i))}
        onClearStagedFiles={() => setStagedFiles([])}
        onSend={handleSend}
        processing={busy}
        fileInputRef={fileInputRef}
        folderInputRef={folderInputRef}
        placeholder={typeof ph === "object" ? ph[withRcm ? "with" : "without"] : ph}
        accept=".pdf,.docx,.txt,.md,.xlsx,.xls,.xlsm,.csv,.png,.jpg,.jpeg"
        footnote="Demo with dummy client data · AI-assisted results should be reviewed by a qualified tester"
      />
      {reportOpen && final && <DeReport data={final} onClose={() => setReportOpen(false)} onDownloadExcel={downloadWorkpaper} />}
    </div>
  );
}
