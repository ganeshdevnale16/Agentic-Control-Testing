import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Download, FileText } from "lucide-react";
import { Badge } from "../../../components/DataTablesBlock";

const tone = (r) => (r.summary.deficiencies ? "bad" : r.summary.notTested ? "warn" : r.summary.partial ? "obs" : "ok");
const TONES = {
  ok: { bg: "#f0fdf4", bd: "#bbf7d0", fg: "#166534" },
  obs: { bg: "#fefce8", bd: "#fde68a", fg: "#854d0e" },
  warn: { bg: "#fff7ed", bd: "#fed7aa", fg: "#9a3412" },
  bad: { bg: "#fef2f2", bd: "#fecaca", fg: "#991b1b" },
};

// Final result: overall banner, one row per control (expands to the exception
// summary and test procedure results), report and workpaper buttons.
export default function DeResults({ runs, overall, onOpenReport, onDownloadExcel }) {
  const [open, setOpen] = useState(() => new Set(runs.filter((r) => r.exceptions.length).slice(0, 1).map((r) => r.control.id)));
  const bad = overall.notEffective > 0;
  const t = TONES[bad ? "bad" : overall.pending ? "warn" : overall.withObs ? "obs" : "ok"];
  const toggle = (id) => setOpen((s) => {
    const n = new Set(s);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  return (
    <div>
      <div style={{ borderRadius: 10, padding: "12px 16px", background: t.bg, border: `1px solid ${t.bd}`, marginBottom: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: t.fg }}>
          Design effectiveness: {overall.effective + overall.withObs} of {overall.controls} control{overall.controls === 1 ? "" : "s"} effectively designed
          {overall.notEffective ? ` · ${overall.notEffective} not effectively designed` : ""}
          {overall.pending ? ` · ${overall.pending} pending evidence` : ""}
        </div>
        <div style={{ fontSize: 13, color: "#334155", marginTop: 4 }}>
          {overall.attributes} test procedures tested · {overall.passed} pass · {overall.partial} partial · {overall.deficiencies} deficient · {overall.exceptions} observation{overall.exceptions === 1 ? "" : "s"}
        </div>
        <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>Test of design · 1 walkthrough sample per control</div>
      </div>

      <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 8, marginBottom: 12 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 720 }}>
          <thead>
            <tr style={{ background: "#f8fafc" }}>
              {["", "Control", "Sample", "Test procedures", "Pass", "Partial", "Deficient", "Conclusion"].map((h, i) => (
                <th key={i} style={{ padding: "9px 10px", textAlign: i > 2 && i < 7 ? "right" : "left", color: "#64748b", fontWeight: 600, borderBottom: "1px solid #e2e8f0", fontSize: 11.5, whiteSpace: "nowrap" }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => {
              const isOpen = open.has(r.control.id);
              const c = TONES[tone(r)];
              return (
                <Fragment key={r.control.id}>
                  <tr onClick={() => toggle(r.control.id)} style={{ cursor: "pointer", background: isOpen ? "#f8fafc" : "#fff" }}>
                    <td style={{ padding: "8px 6px 8px 10px", borderBottom: "1px solid #f1f5f9", width: 18 }}>{isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", minWidth: 220 }}>
                      <b style={{ fontFamily: "monospace" }}>{r.control.id}</b> <span style={{ color: "#64748b" }}>{r.control.subProcess}</span>
                    </td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", color: "#475569", minWidth: 140 }}>{r.sample}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", textAlign: "right" }}>{r.results.length}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", textAlign: "right", color: "#166534" }}>{r.summary.passed}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", textAlign: "right", color: r.summary.partial ? "#9a3412" : undefined }}>{r.summary.partial}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", textAlign: "right", color: r.summary.deficiencies ? "#991b1b" : undefined, fontWeight: r.summary.deficiencies ? 700 : 400 }}>{r.summary.deficiencies}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", whiteSpace: "nowrap" }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: c.fg, background: c.bg, border: `1px solid ${c.bd}`, borderRadius: 99, padding: "2px 9px" }}>{r.summary.conclusion}</span>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={8} style={{ padding: "10px 14px 14px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                        {r.summaryPoints.length > 0 ? (
                          <div style={{ background: "#fff", border: "1px solid #fecaca", borderRadius: 8, padding: "10px 14px", marginBottom: 10 }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#991b1b", marginBottom: 4 }}>Exception summary{r.summary.deficiency ? ` · ${r.summary.severity} (proposed)` : ""}</div>
                            <div style={{ fontSize: 12.5, color: "#334155", marginBottom: 4 }}>{r.summaryIntro}:</div>
                            <ul style={{ margin: 0, paddingLeft: 18, listStyle: "disc", fontSize: 12.5, color: "#334155", lineHeight: 1.65 }}>
                              {r.summaryPoints.map((p, i) => (
                                <li key={i}>{p}</li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <div style={{ fontSize: 12.5, color: "#166534", marginBottom: 10 }}>No exceptions – every test procedure agreed to the evidence for sample {r.sample}.</div>
                        )}
                        <div style={{ display: "grid", gap: 6 }}>
                          {r.results.map((x) => (
                            <div key={x.attr.id} style={{ display: "flex", gap: 10, alignItems: "baseline", fontSize: 12.5, color: "#334155" }}>
                              <span style={{ fontWeight: 700, color: "#26890D", minWidth: 32 }}>{x.attr.id}</span>
                              <span style={{ minWidth: 90 }}>
                                <Badge value={x.status} />
                              </span>
                              <span>
                                <b>{x.attr.label}.</b>
                                {x.attr.attributes && <span style={{ color: "#64748b" }}> (Attributes {x.attr.attributes})</span>} {x.observation}
                                {x.annotations.length > 0 && <span style={{ color: "#94a3b8" }}> [{x.annotations.map((a) => `${a.ref} ${a.code} ${a.location}`).join("; ")}]</span>}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button onClick={onDownloadExcel} style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#1e293b", color: "#fff", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
          <Download size={15} /> Download workpaper
        </button>
        <button onClick={onOpenReport} style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#fff", color: "#475569", border: "1px solid #e2e8f0", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
          <FileText size={15} /> View full report
        </button>
      </div>
    </div>
  );
}
