import { useState, useMemo }        from "react";
import { useApp }                   from "../context/AppContext";
import { PriBadge, Badge, EmptyState } from "../components/ui/Badge";
import { fmtDate }                  from "../utils/format";
import { useEscapeKey }             from "../utils/hooks";

const PRIORITIES = ["Urgent", "High", "Medium", "Low"];
const STATUSES   = ["Open", "In Progress", "Resolved"];

export function MaintenancePage() {
  const { maintenanceLogs, properties, addMaintenanceLog, updateMaintenanceLog } = useApp();

  const [propFilter,   setPropFilter]   = useState("all");
  const [statusFilter, setStatusFilter] = useState("Open");
  const [showForm,     setShowForm]     = useState(false);
  const [editLog,      setEditLog]      = useState(null);
  const [form,         setForm]         = useState({ title: "", priority: "Medium", propId: "", notes: "", status: "Open" });
  const [editForm,     setEditForm]     = useState(null);

  useEscapeKey(() => { setShowForm(false); setEditLog(null); });

  const allLogs = useMemo(() => {
    const entries = [];
    Object.entries(maintenanceLogs).forEach(([propId, logs]) => {
      (logs || []).forEach((log) => entries.push({ ...log, propId }));
    });
    return entries
      .filter((l) => propFilter === "all" || l.propId === propFilter)
      .filter((l) => statusFilter === "All"  || l.status === statusFilter)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [maintenanceLogs, propFilter, statusFilter]);

  const openEdit = (log) => {
    setEditLog(log);
    setEditForm({
      status:   log.status   || "Open",
      priority: log.priority || "Medium",
      notes:    log.notes    || "",
      vendor:   log.vendor   || "",
      cost:     log.cost != null ? String(log.cost) : "",
    });
  };

  const handleSaveEdit = () => {
    if (!editLog || !editForm) return;
    updateMaintenanceLog(editLog.propId, {
      ...editLog,
      status:   editForm.status,
      priority: editForm.priority,
      notes:    editForm.notes,
      vendor:   editForm.vendor,
      cost:     editForm.cost !== "" ? Number(editForm.cost) : undefined,
    });
    setEditLog(null);
    setEditForm(null);
  };

  return (
    <>
      <div className="ph">
        <div className="ph-t">Maintenance</div>
        <div className="ph-s">Track open issues and repairs. Click a row to update status, vendor, or cost.</div>
      </div>

      <div className="tb">
        <select className="form-in" style={{ width: "auto" }} value={propFilter} onChange={(e) => setPropFilter(e.target.value)}>
          <option value="all">All Properties</option>
          {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="form-in" style={{ width: "auto" }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
          <option value="All">All</option>
        </select>
        <button className="btn btn-p" onClick={() => setShowForm(true)}>+ Log Issue</button>
      </div>

      <div className="card">
        <div className="tbl">
          <table>
            <thead>
              <tr>
                <th>Issue</th>
                <th>Property</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Logged</th>
              </tr>
            </thead>
            <tbody>
              {allLogs.map((log) => (
                <tr key={log.id} onClick={() => openEdit(log)} style={{ cursor: "pointer" }}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{log.title}</div>
                    {log.vendor && (
                      <div style={{ fontSize: 11, color: "var(--tx3)" }}>
                        {log.vendor}{log.cost != null ? ` · AED ${Number(log.cost).toLocaleString()}` : ""}
                      </div>
                    )}
                    {log.notes && <div style={{ fontSize: 11, color: "var(--tx3)" }}>{log.notes}</div>}
                  </td>
                  <td style={{ fontSize: 12 }}>{properties.find((p) => p.id === log.propId)?.name ?? log.propId}</td>
                  <td><PriBadge p={log.priority} /></td>
                  <td><Badge s={log.status || "Open"} /></td>
                  <td style={{ fontSize: 11, color: "var(--tx3)" }}>
                    {log.createdAt ? fmtDate(new Date(log.createdAt).toISOString().split("T")[0]) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {allLogs.length === 0 && (
            <EmptyState icon="🔧" message="No maintenance issues"
              sub={statusFilter === "Open" ? "No open issues. Use '+ Log Issue' to report a problem." : "Nothing matches this filter."} />
          )}
        </div>
      </div>

      {/* Log Issue Drawer */}
      {showForm && (
        <>
          <div className="ovl" style={{ zIndex: 55 }} onClick={() => setShowForm(false)} />
          <div className="drawer">
            <div className="drw-hd">
              <div className="drw-t">Log Maintenance Issue</div>
              <button className="drw-x" type="button" onClick={() => setShowForm(false)} aria-label="Close">✕</button>
            </div>
            <div className="drw-bd">
              <div className="form-row">
                <div className="form-lb">Property</div>
                <select className="form-in" value={form.propId} onChange={(e) => setForm((f) => ({ ...f, propId: e.target.value }))}>
                  <option value="">Select property…</option>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="form-row">
                <div className="form-lb">Issue Title</div>
                <input className="form-in" placeholder="e.g. AC unit not cooling in Unit 3" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="form-row">
                <div className="form-lb">Priority</div>
                <select className="form-in" value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
                  {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div className="form-row">
                <div className="form-lb">Notes</div>
                <textarea className="form-in" rows={3} style={{ resize: "vertical" }} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
              </div>
            </div>
            <div className="drw-ft">
              <button
                className="btn btn-p"
                disabled={!form.propId || !form.title.trim()}
                onClick={() => {
                  addMaintenanceLog({ ...form, id: `ml_${crypto.randomUUID()}`, createdAt: Date.now() });
                  setShowForm(false);
                  setForm({ title: "", priority: "Medium", propId: "", notes: "", status: "Open" });
                }}
              >
                Save Issue
              </button>
              <button className="btn" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </div>
        </>
      )}

      {/* Edit Issue Drawer */}
      {editLog && editForm && (
        <>
          <div className="ovl" style={{ zIndex: 55 }} onClick={() => setEditLog(null)} />
          <div className="drawer">
            <div className="drw-hd">
              <div className="drw-t">Update Issue</div>
              <button className="drw-x" type="button" onClick={() => setEditLog(null)} aria-label="Close">✕</button>
            </div>
            <div className="drw-bd">
              <div className="info-row"><span className="info-lb">Issue</span><span className="info-vl">{editLog.title}</span></div>
              <div className="info-row"><span className="info-lb">Property</span><span className="info-vl">{properties.find((p) => p.id === editLog.propId)?.name}</span></div>
              <div style={{ marginTop: 14 }} className="sect-hd">Update Details</div>
              <div className="form-row">
                <div className="form-lb">Status</div>
                <select className="form-in" value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="form-row">
                <div className="form-lb">Priority</div>
                <select className="form-in" value={editForm.priority} onChange={(e) => setEditForm((f) => ({ ...f, priority: e.target.value }))}>
                  {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div className="form-row">
                <div className="form-lb">Vendor / Contractor</div>
                <input className="form-in" placeholder="e.g. Al Hamra HVAC" value={editForm.vendor} onChange={(e) => setEditForm((f) => ({ ...f, vendor: e.target.value }))} />
              </div>
              <div className="form-row">
                <div className="form-lb">Cost (AED)</div>
                <input className="form-in" type="number" min="0" placeholder="0" value={editForm.cost} onChange={(e) => setEditForm((f) => ({ ...f, cost: e.target.value }))} />
              </div>
              <div className="form-row">
                <div className="form-lb">Notes</div>
                <textarea className="form-in" rows={3} style={{ resize: "vertical" }} value={editForm.notes} onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))} />
              </div>
            </div>
            <div className="drw-ft">
              <button className="btn btn-p" onClick={handleSaveEdit}>Save Changes</button>
              <button className="btn" onClick={() => setEditLog(null)}>Cancel</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
