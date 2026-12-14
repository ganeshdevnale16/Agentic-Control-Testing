import { useState } from "react";
import { Badge } from "../../../components/DataTablesBlock";

const Field = ({ label, children, wide }) => (
  <div style={{ gridColumn: wide ? "1 / -1" : undefined, minWidth: 0 }}>
    <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: "#94a3b8", marginBottom: 2 }}>{label}</div>
    <div style={{ fontSize: 12.5, color: "#1e293b", lineHeight: 1.55, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{children || "–"}</div>
  </div>
);

export const Pill = ({ children, bg = "#f1f5f9", fg = "#334155" }) => (
  <span style={{ display: "inline-block", fontSize: 11, fontWeight: 600, color: fg, background: bg, borderRadius: 99, padding: "2px 9px", whiteSpace: "nowrap" }}>{children}</span>
);

export function ControlTags({ c }) {
  return (
    <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
      {c.isKey ? <Pill bg="#E3F1CC" fg="#26890D">Key</Pill> : <Pill>Non-key</Pill>}
      {c.type && <Pill>{c.type}</Pill>}
      {c.nature && <Pill>{c.nature}</Pill>}
      {c.inherentRisk && <Pill bg={/high/i.test(c.inherentRisk) ? "#fee2e2" : "#f1f5f9"} fg={/high/i.test(c.inherentRisk) ? "#991b1b" : "#334155"}>{c.inherentRisk} risk</Pill>}
      {/^y/i.test(c.fraud) && <Pill bg="#fee2e2" fg="#991b1b">Fraud risk</Pill>}
    </span>
  );
}

const th = { padding: "8px 12px", textAlign: "left", fontSize: 11.5, fontWeight: 700, color: "#ffffff", background: "#000000", whiteSpace: "nowrap" };
const td = { padding: "8px 12px", fontSize: 12.5, color: "#1e293b", lineHeight: 1.5, borderTop: "1px solid #e2e8f0", verticalAlign: "top" };

// RCM test procedures (TP1, TP2 …) with the attributes mapped to each
export function TestProcedureTable({ c }) {
  if (!c.steps.length) return <div style={{ fontSize: 12.5, color: "#64748b" }}>No test procedures in the RCM.</div>;
  return (
    <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 8 }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 520 }}>
        <thead>
          <tr>
            <th style={th}>Test procedure</th>
            <th style={{ ...th, width: 150 }}>Attributes</th>
          </tr>
        </thead>
        <tbody>
          {c.steps.map((s, i) => (
            <tr key={i} style={{ background: i % 2 ? "#fafbfc" : "#ffffff" }}>
              <td style={td}>
                <b>
                  TP{i + 1}
                  {c.stepLabels?.[i] ? `-${c.stepLabels[i]}` : ""}
                </b>{" "}
                – {s}
              </td>
              <td style={{ ...td, whiteSpace: "nowrap", fontWeight: 600 }}>{c.stepAttrs?.[i] || "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Full detail of one RCM control
export default function ControlDetail({ c, compact }) {
  return (
    <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, background: "#ffffff", padding: compact ? "12px 14px" : "14px 18px" }}>
      {!compact && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#000" }}>{c.id}</span>
          <span style={{ fontSize: 12.5, color: "#64748b" }}>
            {c.process}
            {c.subProcess ? ` › ${c.subProcess}` : ""}
          </span>
          <ControlTags c={c} />
          {c.design && <Badge value={`Design read: ${c.design}`} />}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px 18px" }}>
        <Field label="Control objective" wide>{c.objective}</Field>
        <Field label="Risk" wide>{c.risk}</Field>
        <Field label="Control description" wide>{c.description}</Field>
        <Field label="Frequency">{c.frequency}</Field>
        <Field label="IT system">{c.systems}</Field>
        <Field label="IT nature">{c.itNature}</Field>
        <Field label="Control owner / process owner">{[c.owner, c.processOwner].filter(Boolean).join(" / ")}</Field>
        <Field label="Assertions">{c.assertions.join(", ")}</Field>
        {c.sopRef && <Field label="SOP reference">{`${c.sopRef} – ${c.sopText}`}</Field>}
      </div>
      <div style={{ marginTop: 12 }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: "#94a3b8", marginBottom: 6 }}>Test procedures and attributes (test of design)</div>
        <TestProcedureTable c={c} />
      </div>
      {c.flags?.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: "#94a3b8", marginBottom: 4 }}>Preliminary design read</div>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 4 }}>
            {c.flags.map((f, i) => (
              <li key={i} style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12.5, color: "#334155" }}>
                <Badge value={f.severity} />
                <span>
                  <b>{f.area}:</b> {f.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// Dropdown to look at any control's details
export function ControlBrowser({ controls }) {
  const [id, setId] = useState(controls[0]?.id);
  const c = controls.find((x) => x.id === id) || controls[0];
  if (!c) return null;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <label htmlFor="de-control-browser" style={{ fontSize: 13.5, fontWeight: 700, color: "#000" }}>
          Control details
        </label>
        <select
          id="de-control-browser"
          value={c.id}
          onChange={(e) => setId(e.target.value)}
          style={{ flex: "1 1 320px", maxWidth: 640, fontSize: 13, padding: "7px 10px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", color: "#000", fontFamily: "inherit" }}
        >
          {controls.map((x) => (
            <option key={x.id} value={x.id}>
              {x.id} · {x.subProcess} · {(x.objective || x.description).slice(0, 80)}
            </option>
          ))}
        </select>
      </div>
      <ControlDetail c={c} />
    </div>
  );
}
