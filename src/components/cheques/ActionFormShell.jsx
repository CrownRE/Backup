import { useEscapeKey } from "../../utils/hooks";

/**
 * Shared container for all cheque action forms.
 * Handles escape-key back navigation, error display, and button row.
 * Pass the save/confirm button via `saveButton` prop.
 */
export function ActionFormShell({ title, error, onBack, saveButton, children }) {
  useEscapeKey(onBack);

  return (
    <div style={{ marginTop: 14, padding: 12, background: "var(--sf2)", borderRadius: 8, border: "1px solid var(--bd)" }}>
      <div className="sect-hd">{title}</div>
      {error && <div className="al al-r" style={{ marginBottom: 8 }}>{error}</div>}
      {children}
      <div style={{ display: "flex", gap: 6 }}>
        {saveButton}
        <button className="btn" onClick={onBack}>Cancel</button>
      </div>
    </div>
  );
}
