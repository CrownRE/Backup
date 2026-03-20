import { useState } from "react";
import { EmptyState } from "../ui/Badge";
import { fmtDate } from "../../utils/format";
import { Drawer } from "../layout/Drawer";
import { PROPERTY_DOCUMENTS, DOCUMENT_TYPES } from "../../data/documents";

export function DocumentsTab({ property, dark }) {
  const [documents, setDocuments] = useState(
    PROPERTY_DOCUMENTS.filter((d) => d.propertyId === property.id)
  );
  const [showUpload, setShowUpload] = useState(false);
  const [newDoc, setNewDoc] = useState({
    name: "",
    type: DOCUMENT_TYPES[0],
    file: null,
  });

  const handleUpload = () => {
    if (!newDoc.name.trim()) return;

    const doc = {
      id: `doc-${Date.now()}`,
      propertyId: property.id,
      name: newDoc.name,
      type: newDoc.type,
      fileUrl: newDoc.file ? URL.createObjectURL(newDoc.file) : "#",
      uploadDate: new Date().toISOString().split("T")[0],
    };

    setDocuments([doc, ...documents]);
    setShowUpload(false);
    setNewDoc({ name: "", type: DOCUMENT_TYPES[0], file: null });
  };

  const getDocumentTypeIcon = (type) => {
    const icons = {
      "Map / Site Plan": "🗺️",
      "Title Deed": "📜",
      "Building Certificate": "🏗️",
      "Construction Documents": "📐",
      "Proposed Designs": "🎨",
      "Financial Study": "📊",
      "Financial Bills / Construction Costs": "💰",
      Other: "📄",
    };
    return icons[type] || "📄";
  };

  const getDocumentTypeColor = (type) => {
    const colors = {
      "Map / Site Plan": "#4A6CF7",
      "Title Deed": "#10B981",
      "Building Certificate": "#F59E0B",
      "Construction Documents": "#6366F1",
      "Proposed Designs": "#EC4899",
      "Financial Study": "#8B5CF6",
      "Financial Bills / Construction Costs": "#14B8A6",
      Other: "#6B7280",
    };
    return colors[type] || "#6B7280";
  };

  const handleView = (doc) => {
    // In a real app, this would open the file
    window.open(doc.fileUrl, "_blank");
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
          Documents ({documents.length})
        </div>
        <button className="btn btn-p" style={{ fontSize: 11 }} onClick={() => setShowUpload(true)}>
          + Upload Document
        </button>
      </div>

      {documents.length === 0 ? (
        <EmptyState message="No documents uploaded for this property" />
      ) : (
        <div className="tbl">
          <table>
            <thead>
              <tr>
                <th>Document Name</th>
                <th>Type</th>
                <th>Upload Date</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 16 }}>{getDocumentTypeIcon(doc.type)}</span>
                      <span style={{ fontWeight: 600 }}>{doc.name}</span>
                    </div>
                  </td>
                  <td>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: 10,
                        background: `${getDocumentTypeColor(doc.type)}20`,
                        color: getDocumentTypeColor(doc.type),
                      }}
                    >
                      {doc.type}
                    </span>
                  </td>
                  <td>{fmtDate(doc.uploadDate)}</td>
                  <td style={{ textAlign: "right" }}>
                    <button className="btn" style={{ fontSize: 11 }} onClick={() => handleView(doc)}>
                      View →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Upload Document Drawer */}
      {showUpload && (
        <Drawer title="Upload Document" onClose={() => setShowUpload(false)}>
          <div className="form-row">
            <label className="form-lb required">Document Name</label>
            <input
              type="text"
              className="form-in"
              placeholder="e.g., Site Plan 2024"
              value={newDoc.name}
              onChange={(e) => setNewDoc({ ...newDoc, name: e.target.value })}
            />
          </div>

          <div className="form-row">
            <label className="form-lb required">Document Type</label>
            <select
              className="form-in"
              value={newDoc.type}
              onChange={(e) => setNewDoc({ ...newDoc, type: e.target.value })}
            >
              {DOCUMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {getDocumentTypeIcon(type)} {type}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label className="form-lb">File</label>
            <div
              style={{
                border: "2px dashed var(--bd2)",
                borderRadius: 9,
                padding: 20,
                textAlign: "center",
                cursor: "pointer",
                background: "var(--sf2)",
              }}
              onClick={() => document.getElementById("file-upload").click()}
            >
              {newDoc.file ? (
                <div>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>📄</div>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{newDoc.file.name}</div>
                  <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 4 }}>
                    {(newDoc.file.size / 1024 / 1024).toFixed(2)} MB
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>📁</div>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>Click to select file</div>
                  <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 4 }}>
                    PDF, JPG, PNG up to 10MB
                  </div>
                </div>
              )}
              <input
                id="file-upload"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                style={{ display: "none" }}
                onChange={(e) => setNewDoc({ ...newDoc, file: e.target.files[0] })}
              />
            </div>
          </div>

          <div className="drw-ft">
            <button className="btn" onClick={() => setShowUpload(false)}>
              Cancel
            </button>
            <button
              className="btn btn-p"
              onClick={handleUpload}
              disabled={!newDoc.name.trim()}
            >
              Upload Document
            </button>
          </div>
        </Drawer>
      )}
    </div>
  );
}
