import { Fragment, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, ChevronRight, Search } from "lucide-react";
import { Badge } from "../../../components/DataTablesBlock";
import ControlDetail, { Pill } from "./ControlDetail";

const btn = (on) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  background: on ? "#000" : "#fff",
  color: on ? "#fff" : "#475569",
  border: on ? "none" : "1px solid #e2e8f0",
  borderRadius: 8,
  padding: "6px 12px",
  fontSize: 12.5,
  fontWeight: 500,
  cursor: "pointer",
  fontFamily: "inherit",
});

// Checkbox list of the RCM controls; every row expands to the full control detail.
export default function ControlPicker({ controls, onProceed }) {
  const [selected, setSelected] = useState(() => new Set());
  const [open, setOpen] = useState(() => new Set());
  const [group, setGroup] = useState("");
  const [q, setQ] = useState("");
  const [locked, setLocked] = useState(false);

  const groups = useMemo(() => [...new Set(controls.map((c) => c.subProcess).filter(Boolean))], [controls]);
  const shown = controls.filter(
    (c) => (!group || c.subProcess === group) && (!q || `${c.id} ${c.objective} ${c.description} ${c.risk}`.toLowerCase().includes(q.toLowerCase()))
  );
  const toggle = (set, id) => {
    const n = new Set(set);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  };
  const allShown = shown.length > 0 && shown.every((c) => selected.has(c.id));

  const proceed = () => {
    if (!selected.size || locked) return;
    setLocked(true);
    setOpen(new Set());
    onProceed(controls.filter((c) => selected.has(c.id)).map((c) => c.id));
  };

  const rows = locked ? controls.filter((c) => selected.has(c.id)) : shown;

  return (
    <div>
      {!locked && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
          <span style={{ position: "relative", flex: "1 1 200px", maxWidth: 280 }}>
            <Search size={14} style={{ position: "absolute", left: 9, top: 9, color: "#94a3b8" }} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search controls…"
              aria-label="Search controls"
              style={{ width: "100%", boxSizing: "border-box", padding: "7px 10px 7px 28px", fontSize: 12.5, border: "1px solid #cbd5e1", borderRadius: 8, fontFamily: "inherit" }}
            />
          </span>
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            aria-label="Filter by sub-process"
            style={{ padding: "7px 10px", fontSize: 12.5, border: "1px solid #cbd5e1", borderRadius: 8, background: "#fff", fontFamily: "inherit", maxWidth: 260 }}
          >
            <option value="">All sub-processes</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <button style={btn(false)} onClick={() => setSelected(new Set([...selected, ...shown.filter((c) => c.isKey).map((c) => c.id)]))}>
            Select key controls
          </button>
          <button style={btn(false)} onClick={() => setSelected(new Set())}>
            Clear
          </button>
        </div>
      )}

      <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 8 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 760 }}>
          <thead>
            <tr style={{ background: "#f8fafc" }}>
              {[
                locked ? "" : (
                  <input
                    key="all"
                    type="checkbox"
                    aria-label="Select all shown controls"
                    checked={allShown}
                    onChange={() => setSelected(allShown ? new Set([...selected].filter((id) => !shown.some((c) => c.id === id))) : new Set([...selected, ...shown.map((c) => c.id)]))}
                  />
                ),
                "Control ID",
                "Sub-process",
                "Control objective",
                "Classification",
                "Frequency",
                "Design read",
                "",
              ].map((h, i) => (
                <th key={i} style={{ padding: "9px 10px", textAlign: "left", color: "#64748b", fontWeight: 600, borderBottom: "1px solid #e2e8f0", whiteSpace: "nowrap", fontSize: 11.5, width: i === 0 ? 34 : undefined }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => {
              const isOpen = open.has(c.id);
              const on = selected.has(c.id);
              return (
                <Fragment key={c.id}>
                  <tr style={{ background: on ? "#F1F8E6" : i % 2 ? "#fafbfc" : "#fff", verticalAlign: "top" }}>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9" }}>
                      {!locked && <input type="checkbox" aria-label={`Select ${c.id}`} checked={on} onChange={() => setSelected(toggle(selected, c.id))} />}
                    </td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", fontFamily: "monospace", whiteSpace: "nowrap", fontWeight: 600 }}>{c.id}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", minWidth: 130, color: "#475569" }}>{c.subProcess}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", minWidth: 260, color: "#1e293b" }}>{c.objective || c.description}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9" }}>
                      <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap", maxWidth: 210 }}>
                        {c.isKey ? <Pill bg="#E3F1CC" fg="#26890D">Key</Pill> : <Pill>Non-key</Pill>}
                        <Pill>{c.nature || "–"}</Pill>
                        {/high/i.test(c.inherentRisk) && <Pill bg="#fee2e2" fg="#991b1b">High risk</Pill>}
                      </span>
                    </td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9", minWidth: 110, color: "#475569" }}>{c.frequency}</td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #f1f5f9" }}>
                      <Badge value={c.design} />
                    </td>
                    <td style={{ padding: "6px 8px", borderBottom: "1px solid #f1f5f9" }}>
                      <button
                        onClick={() => setOpen(toggle(open, c.id))}
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? "Hide" : "Show"} details of ${c.id}`}
                        style={{ ...btn(false), padding: "4px 8px", whiteSpace: "nowrap" }}
                      >
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Details
                      </button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={8} style={{ padding: "10px 12px 14px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                        <ControlDetail c={c} compact />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={8} style={{ padding: 14, color: "#64748b" }}>
                  No controls match the filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
        <span style={{ fontSize: 13, color: "#475569" }}>
          {locked ? (
            <>
              <b>{selected.size}</b> control{selected.size === 1 ? "" : "s"} selected for design testing.
            </>
          ) : (
            <>
              <b>{selected.size}</b> of {controls.length} selected{group || q ? ` · ${shown.length} shown` : ""}
            </>
          )}
        </span>
        {!locked && (
          <button onClick={proceed} disabled={!selected.size} style={{ ...btn(true), padding: "9px 18px", fontSize: 13, opacity: selected.size ? 1 : 0.45, cursor: selected.size ? "pointer" : "default" }}>
            Proceed with {selected.size || ""} selected <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
