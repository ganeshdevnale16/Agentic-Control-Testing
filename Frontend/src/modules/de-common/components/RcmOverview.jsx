import DataTablesBlock from "../../../components/DataTablesBlock";

function Kpi({ value, label, tone }) {
  const color = tone === "bad" ? "#991b1b" : tone === "warn" ? "#9a3412" : "#000000";
  return (
    <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 14px", background: "#fff", minWidth: 0 }}>
      <div style={{ fontSize: 22, fontWeight: 700, color, lineHeight: 1.2 }}>{value}</div>
      <div style={{ fontSize: 12, color: "#64748b" }}>{label}</div>
    </div>
  );
}

// KPI tiles + sub-process profile + RCM quality checks + assertion coverage
export default function RcmOverview({ analysis, intro, generated }) {
  const k = analysis.kpis;
  const checkGaps = analysis.checks.filter((c) => c.result !== "Pass").length;
  return (
    <div>
      {intro && <p style={{ fontSize: 14, color: "#000", marginTop: 0, marginBottom: 12 }}>{intro}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, marginBottom: 18 }}>
        <Kpi value={k.total} label="Controls" />
        <Kpi value={k.key} label={`Key (${k.nonKey} non-key)`} />
        <Kpi value={`${k.automated} / ${k.manual}`} label="Automated / manual" />
        <Kpi value={`${k.preventive} / ${k.detective}`} label="Preventive / detective" />
        <Kpi value={k.high} label={`High inherent risk · ${k.fraud} fraud`} tone={k.high ? "warn" : undefined} />
        <Kpi value={k.steps} label="Test procedures" />
        <Kpi value={checkGaps} label="RCM points raised" tone={checkGaps ? "bad" : undefined} />
      </div>
      <DataTablesBlock
        tables={[
          ...(generated
            ? [
                {
                  title: "Risk and control matrix (generated)",
                  note: "Built from the SOP and the walkthrough; each control is traced to the SOP clause it comes from.",
                  columns: [
                    { key: "id", label: "Control ID", mono: true },
                    { key: "subProcess", label: "Sub-process", minWidth: 150 },
                    { key: "risk", label: "Risk", minWidth: 220 },
                    { key: "description", label: "Control description", minWidth: 320 },
                    { key: "sopRef", label: "SOP ref" },
                    { key: "key", label: "Key" },
                    { key: "type", label: "Type" },
                    { key: "nature", label: "Nature" },
                    { key: "frequency", label: "Frequency", minWidth: 150 },
                    { key: "owner", label: "Owner" },
                    { key: "procs", label: "Test procedure", minWidth: 380 },
                    { key: "attributesText", label: "Attributes", minWidth: 170 },
                  ],
                  rows: analysis.controls.map((c) => ({ ...c, procs: c.steps.map((s, i) => `TP${i + 1}. ${s}`).join("  "), attributesText: c.steps.map((_, i) => `TP${i + 1}-${c.stepAttrs?.[i] || "–"}`).join("  ") })),
                },
              ]
            : []),
          {
            title: "Controls by sub-process",
            columns: [
              { key: "name", label: "Sub-process", minWidth: 220 },
              { key: "ids", label: "Controls", mono: true },
              { key: "controls", label: "Count", align: "right" },
              { key: "key", label: "Key", align: "right" },
              { key: "automated", label: "Automated", align: "right" },
              { key: "manual", label: "Manual", align: "right" },
              { key: "high", label: "High risk", align: "right" },
              { key: "flagged", label: "Design points", align: "right" },
            ],
            rows: analysis.bySubProcess,
          },
          {
            title: "RCM quality checks",
            columns: [
              { key: "check", label: "Check", minWidth: 220 },
              { key: "result", label: "Result", type: "badge" },
              { key: "detail", label: "Detail", minWidth: 380 },
            ],
            rows: analysis.checks,
          },
          {
            title: "Assertion coverage",
            columns: [
              { key: "assertion", label: "Assertion", minWidth: 180 },
              { key: "controls", label: "Controls", align: "right" },
              { key: "key", label: "Key controls", align: "right" },
              { key: "result", label: "Coverage", type: "badge" },
            ],
            rows: analysis.assertionCoverage,
          },
        ]}
      />
    </div>
  );
}
