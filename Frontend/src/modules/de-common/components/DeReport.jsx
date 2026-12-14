import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, X } from "lucide-react";
import { Badge } from "../../../components/DataTablesBlock";

function Table({ head, rows, widths }) {
  return (
    <div className="rp-tb">
      <table>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} style={widths?.[i] ? { width: widths[i] } : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, k) => (
                <td key={k}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SEVERITY = [
  ["Pass", "Test procedure designed appropriately – agreed to the evidence without exception (✓)."],
  ["Partial", "Test procedure partly meets the design criterion (◐)."],
  ["Deficiency", "Design gap – the test procedure does not meet the design criterion (✗)."],
  ["Not tested", "No evidence received for the test procedure – design not concluded."],
  ["High", "Key, high-risk or fraud-risk control – the gap leaves the risk unaddressed. Remediate immediately."],
  ["Medium", "Weakens the control; other test procedures or controls partly mitigate it."],
  ["Low", "Documentation or hygiene point with limited standalone impact."],
];

export default function DeReport({ data, onClose, onDownloadExcel }) {
  const { runs, overall, analysis, meta, log } = data;
  const date = meta.testedAt.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  const ok = overall.notEffective === 0 && overall.pending === 0;
  const logo = `${import.meta.env.BASE_URL}DeloitteLogo.png`;
  const allEx = runs.flatMap((r) => r.exceptions);
  const allAnn = runs.flatMap((r) => r.annotations);

  useEffect(() => {
    const prev = document.title;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.title = prev;
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const print = () => {
    document.title = `${meta.reference} design effectiveness report`;
    window.print();
  };

  return createPortal(
    <div className="report-overlay" role="dialog" aria-label="Design effectiveness report">
      <div className="rp-sheet">
        <div className="rp-bar">
          <button className="rp-btn rp-pri" onClick={print}>
            <Printer size={14} /> Print / Save as PDF
          </button>
          <button className="rp-btn" onClick={onDownloadExcel}>
            <Download size={14} /> Download workpaper
          </button>
          <span style={{ flex: 1 }} />
          <button className="rp-btn" onClick={onClose} aria-label="Close report">
            <X size={14} /> Close
          </button>
        </div>

        <div className="rp">
          <div className="rp-head">
            <img src={logo} alt="Deloitte" />
            <span>
              Design effectiveness testing
              <br />
              {meta.mode}
            </span>
          </div>
          <h1>{meta.process} – design effectiveness report</h1>
          <div className="rp-sub">
            {meta.company ? `${meta.company} · ` : ""}
            {date}
          </div>

          <div className="rp-grid">
            {[
              ["Workpaper ref", meta.reference],
              ["Process", meta.process],
              ["RCM source", meta.rcmSource],
              ["Controls in RCM", analysis.kpis.total],
              ["Controls tested", runs.map((r) => r.control.id).join(", ")],
              ["Sample per control", "1 (walkthrough sample)"],
              ["Test date", date],
              ["Prepared by", "Agentic Controls Testing"],
              ["Human review", "Pending"],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                {v}
              </div>
            ))}
          </div>

          <h2>1. Executive summary</h2>
          <div className={`rp-cb ${ok ? "p" : "f"}`}>
            <b className="rp-cbh">
              {overall.effective + overall.withObs} of {overall.controls} control{overall.controls === 1 ? "" : "s"} effectively designed
              {overall.notEffective ? ` · ${overall.notEffective} not effectively designed` : ""}
              {overall.pending ? ` · ${overall.pending} pending evidence` : ""}
            </b>
            {overall.attributes} test procedures tested on one walkthrough sample per control: {overall.passed} pass, {overall.partial} partial, {overall.deficiencies} deficient.
            <div style={{ marginTop: 6 }}>
              <b>Scope:</b> design only. Operating effectiveness not tested.
            </div>
          </div>
          <div className="rp-kpis">
            <div>
              <b className="ok">{overall.effective + overall.withObs}</b>
              <span>Effectively designed</span>
            </div>
            <div>
              <b className={overall.notEffective ? "bad" : "ok"}>{overall.notEffective}</b>
              <span>Not effectively designed</span>
            </div>
            <div>
              <b className={overall.exceptions ? "bad" : "ok"}>{overall.exceptions}</b>
              <span>Observations</span>
            </div>
            <div>
              <b>{overall.attributes}</b>
              <span>Test procedures tested</span>
            </div>
          </div>
          <Table
            head={["Control", "Sub-process", "Sample", "Pass", "Partial", "Deficient", "Conclusion", "Severity"]}
            rows={runs.map((r) => [r.control.id, r.control.subProcess, r.sample, r.summary.passed, r.summary.partial, r.summary.deficiencies, <Badge key="c" value={r.summary.conclusion} />, r.summary.severity])}
          />

          <h2>2. RCM {meta.generated ? "generation" : "analysis"}</h2>
          {meta.generated && <p>The RCM was generated from {meta.rcmSource}. Each control is traced to the SOP clause it comes from.</p>}
          <p>
            {analysis.kpis.total} controls · {analysis.kpis.key} key · {analysis.kpis.automated} automated / {analysis.kpis.manual} manual · {analysis.kpis.preventive} preventive / {analysis.kpis.detective} detective · {analysis.kpis.high} high inherent risk ·{" "}
            {analysis.kpis.steps} test procedures.
          </p>
          <Table head={["Check", "Result", "Detail"]} widths={["210px", "80px"]} rows={analysis.checks.map((c) => [c.check, <Badge key="r" value={c.result} />, c.detail])} />

          <h2>3. Test of design by control</h2>
          {runs.map((r, n) => (
            <div key={r.control.id} style={{ marginBottom: 26 }}>
              <h3>
                3.{n + 1} {r.control.id} – {r.control.subProcess} <Badge value={r.summary.conclusion} />
              </h3>
              <Table
                head={["Field", "Detail"]}
                widths={["170px"]}
                rows={[
                  ["Control objective", r.control.objective],
                  ["Risk", r.control.risk],
                  ["Control description", r.control.description],
                  ["Type / nature / frequency", [r.control.type, r.control.nature, r.control.frequency].filter(Boolean).join(" · ")],
                  ["Key / inherent risk", `${r.control.key || (r.control.isKey ? "Key" : "Non-key")} · ${r.control.inherentRisk || "–"}${/^y/i.test(r.control.fraud) ? " · fraud risk" : ""}`],
                  ["Owner", [r.control.owner, r.control.processOwner].filter(Boolean).join(" / ")],
                  ["Assertions", r.control.assertions.join(", ") || "–"],
                  ...(r.control.sopRef ? [["SOP reference", `${r.control.sopRef} – ${r.control.sopText}`]] : []),
                  ["Walkthrough sample", r.sample],
                  ["Evidence", r.evidence.map((e) => `${e.code} ${e.name}`).join("; ") || "None received"],
                ]}
              />
              <Table head={["TP", "Test procedure", "Design criterion (RCM test procedure)", "Attributes", "Result", "Tick"]} widths={["40px", "150px", undefined, "80px"]} rows={r.results.map((x) => [x.attr.id, x.attr.label, x.attr.criterion, x.attr.attributes || "–", <Badge key="b" value={x.status} />, x.tick])} />
              {r.results.map((x) => (
                <div key={x.attr.id} className="rp-nar">
                  <div className="rp-nar-h">
                    <b>
                      {r.control.id} {x.attr.id} · {x.attr.label}
                    </b>
                    <Badge value={x.status} />
                  </div>
                  <p>
                    <b>Procedure.</b> {x.narrative.procedure}
                  </p>
                  <p>
                    <b>Observation.</b> {x.narrative.observation}
                  </p>
                  <p>
                    <b>Conclusion.</b> {x.narrative.conclusion}
                  </p>
                  {x.annotations.length > 0 && (
                    <Table head={["Ref", "Evidence", "Location", "Highlighted", "Annotation"]} widths={["90px", "50px", "100px"]} rows={x.annotations.map((a) => [a.ref, a.code, a.location, a.highlight, a.note])} />
                  )}
                </div>
              ))}
            </div>
          ))}

          <h2>4. Design observations (draft for management response)</h2>
          {allEx.length === 0 && <p>No design observations.</p>}
          {allEx.map((e) => (
            <div key={e.id} className={`rp-ex sev-${e.severity.toLowerCase()}`}>
              <div className="rp-nar-h">
                <b>
                  {e.id} · {e.control} · {e.title}
                </b>
                <Badge value={e.severity} />
              </div>
              <dl>
                <dt>Test procedure</dt>
                <dd>{e.attrIds.join(", ")}</dd>
                <dt>Condition</dt>
                <dd>{e.condition}</dd>
                <dt>Criteria</dt>
                <dd>{e.criteria}</dd>
                <dt>Annotation refs</dt>
                <dd>{e.cause.replace(/^Annotation refs:\s*/, "")}</dd>
                <dt>Effect / risk</dt>
                <dd>{e.effect}</dd>
                <dt>Recommendation</dt>
                <dd>{e.recommendation}</dd>
                <dt>Owner</dt>
                <dd>{e.owner}</dd>
                <dt>Management response</dt>
                <dd className="rp-blank">To be obtained</dd>
              </dl>
            </div>
          ))}

          <h2>5. Scope and limitations</h2>
          <ul style={{ paddingLeft: 18, listStyle: "disc" }}>
            <li>Design only – one walkthrough sample per control. Operating effectiveness not tested.</li>
            <li>Results are concluded by the agent from the evidence provided and must be reviewed and signed off by a qualified tester.</li>
            {runs.flatMap((r) => r.results.filter((x) => x.status === "Not tested").map((x) => <li key={`${r.control.id}${x.attr.id}`}>{`${r.control.id} ${x.attr.id} not tested – evidence not provided.`}</li>))}
          </ul>

          <h2>Appendix A. Result and severity definitions</h2>
          <Table head={["Rating", "Definition"]} widths={["110px"]} rows={SEVERITY.map(([k, v]) => [<Badge key="k" value={k} />, v])} />

          <h2>Appendix B. Evidence inputs</h2>
          <Table head={["Control", "Ref", "File", "Type"]} widths={["80px", "50px"]} rows={runs.flatMap((r) => r.evidence.map((e) => [r.control.id, e.code, e.name, e.kind]))} />

          <h2>Appendix C. Annotation index</h2>
          <Table head={["Ref", "Result", "Evidence", "Location", "Highlighted", "Annotation"]} widths={["90px", "70px", "50px", "90px"]} rows={allAnn.map((a) => [a.ref, a.result, a.code, a.location, a.highlight, a.note])} />

          <h2>Appendix D. Agent processing log</h2>
          <Table
            head={["Time", "Activity"]}
            widths={["90px"]}
            rows={log.map((l) => [
              l.time.toLocaleTimeString([], { hour12: false }),
              <span key="t" className="rp-mono" style={{ color: l.status === "exception" ? "#991b1b" : "#334155" }}>
                {l.text}
              </span>,
            ])}
          />

          <div className="rp-sign">
            <div>
              Prepared by: Agentic Controls Testing
              <br />
              {date}
            </div>
            <div>
              Reviewed by: ______________________
              <br />
              Date: ______________
            </div>
          </div>
          <div className="rp-foot">
            <span>{meta.reference} · demonstration environment</span>
            <span>Draft for management review</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
