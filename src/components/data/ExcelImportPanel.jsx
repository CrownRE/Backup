import { useState, useRef }               from "react";
import { parseWorkbook, commitImport, downloadTemplate, downloadCurrentData } from "../../utils/excelImport";

const SHEET_LABELS = {
  owners:     "Owners",
  properties: "Properties",
  units:      "Units",
  tenants:    "Tenants",
  contracts:  "Contracts",
  cheques:    "Cheques",
};

function PreviewTable({ label, rows }) {
  if (!rows || rows.length === 0) return null;
  const cols = Object.keys(rows[0]).filter((k) =>
    !["id", "propId", "tenantId", "unitId", "contractId", "activeContractId"].includes(k)
  ).slice(0, 6); // show first 6 meaningful columns only

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx2)", marginBottom: 4, textTransform: "uppercase", letterSpacing: ".05em" }}>
        {label} — {rows.length} row{rows.length !== 1 ? "s" : ""}
      </div>
      <div style={{ overflowX: "auto", borderRadius: 6, border: "1px solid var(--bd)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
          <thead>
            <tr style={{ background: "var(--sf2)" }}>
              {cols.map((c) => (
                <th key={c} style={{ padding: "5px 8px", textAlign: "left", fontWeight: 700, color: "var(--tx3)", whiteSpace: "nowrap", borderBottom: "1px solid var(--bd)" }}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 3).map((row, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td key={c} style={{ padding: "4px 8px", borderTop: "1px solid var(--bd)", color: "var(--tx2)", whiteSpace: "nowrap", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis" }}>
                    {String(row[c] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length > 3 && (
              <tr>
                <td colSpan={cols.length} style={{ padding: "4px 8px", color: "var(--tx3)", fontStyle: "italic", fontSize: 10, borderTop: "1px solid var(--bd)" }}>
                  … and {rows.length - 3} more rows
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExcelImportPanel() {
  const fileRef  = useRef(null);
  const [state,    setState]    = useState("idle"); // idle | parsing | preview | importing | done | error
  const [parsed,   setParsed]   = useState(null);
  const [errors,   setErrors]   = useState([]);
  const [warnings, setWarnings] = useState([]);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so the same file can be re-selected
    e.target.value = "";
    setState("parsing");
    setErrors([]);
    setWarnings([]);
    setParsed(null);

    try {
      const result = await parseWorkbook(file);
      setParsed(result);
      setErrors(result.errors);
      setWarnings(result.warnings ?? []);
      setState(result.errors.length > 0 ? "error" : "preview");
    } catch (err) {
      setErrors([`Failed to read file: ${err.message}`]);
      setState("error");
    }
  };

  const handleImport = () => {
    if (!parsed || errors.length > 0) return;
    setState("importing");
    try {
      commitImport(parsed);
      setState("done");
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      setErrors([`Import failed: ${err.message}`]);
      setState("error");
    }
  };

  const reset = () => { setState("idle"); setParsed(null); setErrors([]); setWarnings([]); };

  return (
    <div>
      {/* Template / data export downloads */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <button className="btn" style={{ fontSize: 11, flex: 1 }} onClick={downloadTemplate}>
          ⬇ Blank Template (.xlsx)
        </button>
        <button className="btn" style={{ fontSize: 11, flex: 1 }} onClick={downloadCurrentData}>
          ⬇ Export Current Data (.xlsx)
        </button>
      </div>

      <div style={{ fontSize: 11.5, color: "var(--tx2)", marginBottom: 14, lineHeight: 1.6 }}>
        Fill in the template with your data, then upload it below. Sheets required:{" "}
        <strong>Owners, Properties, Units, Tenants, Contracts, Cheques</strong>.
      </div>

      {/* Upload button */}
      {(state === "idle" || state === "error") && (
        <>
          <button
            className="btn btn-p"
            style={{ width: "100%", marginBottom: 10 }}
            onClick={() => fileRef.current?.click()}
          >
            ⬆ Choose Excel File (.xlsx)
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" style={{ display: "none" }} onChange={handleFile} />
        </>
      )}

      {state === "parsing" && (
        <div style={{ textAlign: "center", padding: "20px 0", color: "var(--tx3)", fontSize: 12 }}>
          Parsing file…
        </div>
      )}

      {/* Errors */}
      {errors.length > 0 && (
        <div className="al al-r" style={{ marginBottom: 12, maxHeight: 180, overflowY: "auto" }}>
          <div>
            <strong>{errors.length} error{errors.length !== 1 ? "s" : ""} found — fix and re-upload:</strong>
            <ul style={{ margin: "6px 0 0 0", paddingLeft: 16, fontSize: 11.5 }}>
              {errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        </div>
      )}

      {/* Preview */}
      {state === "preview" && parsed && (
        <>
          {warnings.length === 0 ? (
            <div className="al al-s" style={{ marginBottom: 12 }}>
              File parsed successfully — review the data below, then click Import.
            </div>
          ) : (
            <div style={{ background: "#FFFBEB", border: "1px solid #FCD34D", borderRadius: 6, padding: "10px 12px", marginBottom: 12, maxHeight: 150, overflowY: "auto" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#92400E", marginBottom: 4 }}>
                {warnings.length} warning{warnings.length !== 1 ? "s" : ""} — data imported with substitutions:
              </div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: "#78350F" }}>
                {warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          )}
          {Object.entries(SHEET_LABELS).map(([key, label]) => (
            <PreviewTable key={key} label={label} rows={parsed[key]} />
          ))}
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button className="btn btn-p" style={{ flex: 1 }} onClick={handleImport}>
              Import All Data
            </button>
            <button className="btn" onClick={reset}>
              Cancel
            </button>
          </div>
          <div style={{ fontSize: 10.5, color: "var(--tx3)", marginTop: 8 }}>
            ⚠ This will replace all existing properties, units, tenants, contracts, and cheques.
          </div>
        </>
      )}

      {state === "importing" && (
        <div style={{ textAlign: "center", padding: "20px 0", color: "var(--tx3)", fontSize: 12 }}>
          Importing… reloading shortly.
        </div>
      )}

      {state === "done" && (
        <div className="al al-s">Import complete — reloading…</div>
      )}
    </div>
  );
}
