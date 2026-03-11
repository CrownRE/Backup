/**
 * src/services/api.js
 *
 * Data portability utilities (export / import).
 * Replace with real API calls when a backend is added.
 */

const ALL_KEYS = [
  "alwan_cheques", "alwan_transfers", "alwan_properties", "alwan_units",
  "alwan_tenants", "alwan_contracts", "alwan_courts", "alwan_owners",
  "alwan_tasks", "alwan_maint", "alwan_notices", "alwan_vat",
  "alwan_expenses", "alwan_leads", "alwan_comms",
];

/**
 * Export all app data as a JSON backup file (triggers browser download).
 */
export function exportAllData() {
  const snapshot = {};
  ALL_KEYS.forEach((k) => {
    try {
      const raw = localStorage.getItem(k);
      snapshot[k] = raw ? JSON.parse(raw) : null;
    } catch {
      snapshot[k] = null;
    }
  });
  snapshot._exportedAt = new Date().toISOString();

  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `alwan-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Import data from a JSON backup file (File object from <input type="file">).
 * Returns a Promise resolving to { ok: true } or { ok: false, error: string }.
 * Caller is responsible for reloading the page after a successful import.
 */
export function importAllData(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        ALL_KEYS.forEach((k) => {
          if (data[k] !== undefined && data[k] !== null) {
            localStorage.setItem(k, JSON.stringify(data[k]));
          }
        });
        resolve({ ok: true });
      } catch (err) {
        resolve({ ok: false, error: err.message });
      }
    };
    reader.onerror = () => resolve({ ok: false, error: "File read failed" });
    reader.readAsText(file);
  });
}
