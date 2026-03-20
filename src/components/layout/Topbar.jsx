import { useState, useRef }              from "react";
import { useApp, useNav }                from "../../context/AppContext";
import { ROLES }                         from "../../constants/roles";
import { NAV_ITEMS }                     from "../../constants/navigation";
import { TODAY_DISPLAY }                 from "../../utils/dates";
import { exportAllData, importAllData }  from "../../services/api";
import { ExcelImportPanel }              from "../data/ExcelImportPanel";

function DataModal({ onClose }) {
  const fileRef  = useRef(null);
  const [tab,    setTab]    = useState("backup");
  const [msg,    setMsg]    = useState("");
  const [isErr,  setIsErr]  = useState(false);
  const [busy,   setBusy]   = useState(false);

  const handleExport = () => {
    exportAllData();
    setIsErr(false);
    setMsg("Backup downloaded.");
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg("");
    const result = await importAllData(file);
    if (result.ok) {
      setMsg("Import successful — reloading…");
      setIsErr(false);
      setTimeout(() => window.location.reload(), 1200);
    } else {
      setIsErr(true);
      setMsg(`Import failed: ${result.error}`);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="modal" style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 60, maxWidth: 520, width: "95vw" }}>
        <div className="modal-h">
          <div className="modal-t">Data Management</div>
          <button className="drw-x" onClick={onClose}>✕</button>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", borderBottom: "1px solid var(--bd)", padding: "0 18px" }}>
          {[["backup", "Backup / Restore"], ["excel", "Import from Excel"]].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setTab(v)}
              style={{
                padding: "9px 14px", fontSize: 12, fontWeight: 700, border: "none", background: "none",
                cursor: "pointer", color: tab === v ? "var(--ac)" : "var(--tx3)",
                borderBottom: tab === v ? "2px solid var(--ac)" : "2px solid transparent",
                marginBottom: -1, fontFamily: "inherit",
              }}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="modal-bd" style={{ maxHeight: "70vh", overflowY: "auto" }}>
          {tab === "backup" && (
            <>
              <p style={{ fontSize: 12.5, color: "var(--tx2)", marginBottom: 16, lineHeight: 1.5 }}>
                Export a full JSON backup of all app data, or restore from a previous backup.
                Importing overwrites all current data and reloads the page.
              </p>
              {msg && (
                <div className={`al ${isErr ? "al-r" : "al-s"}`} style={{ marginBottom: 14 }}>
                  {msg}
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <button className="btn btn-p" onClick={handleExport} disabled={busy}>
                  ⬇ Export Backup
                </button>
                <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
                  ⬆ Restore from Backup…
                </button>
                <input ref={fileRef} type="file" accept=".json" style={{ display: "none" }} onChange={handleImport} />
              </div>
            </>
          )}
          {tab === "excel" && <ExcelImportPanel />}
        </div>
      </div>
    </>
  );
}

export function Topbar() {
  const { role, setRole, dark, setDark, ownerName, setOwnerName, owners } = useApp();
  const { nav } = useNav();
  const r       = ROLES.find((x) => x.id === role);
  const navItem = (NAV_ITEMS[role] || []).find((n) => n.id === nav);

  const [showData, setShowData] = useState(false);
  const displayName = role === "owner" && ownerName ? ownerName : r?.user || "";

  return (
    <div className="tb">
      <div className="tb-l">
        <span className="tb-title">{navItem?.l || "Dashboard"}</span>
        <span className="tb-date">{TODAY_DISPLAY}</span>
      </div>
      <div className="tb-r">
        <div>
          <div className="tb-unm">{displayName}</div>
          <div className="tb-url">{r?.sub}</div>
        </div>
        {role === "owner" && owners && owners.length > 0 && (
          <select
            className="rl-sel"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            title="Select owner identity"
          >
            <option value="">— Select Owner —</option>
            {owners.filter((o) => !o.isCompany).map((o) => (
              <option key={o.id} value={o.name}>{o.name}</option>
            ))}
          </select>
        )}
        <select
          className="rl-sel"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          {ROLES.map((x) => (
            <option key={x.id} value={x.id}>{x.icon} {x.label}</option>
          ))}
        </select>
        {role === "admin" && (
          <button className="th-btn" title="Data Management" onClick={() => setShowData(true)}>
            💾
          </button>
        )}
        <button className="th-btn" onClick={() => setDark((d) => !d)}>
          {dark ? "☀️" : "🌙"}
        </button>
      </div>
      {showData && <DataModal onClose={() => setShowData(false)} />}
    </div>
  );
}
