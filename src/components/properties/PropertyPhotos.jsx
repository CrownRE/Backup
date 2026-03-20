import { useState, useRef } from "react";
import { Drawer } from "../layout/Drawer";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_PHOTOS = 10;

export function PropertyPhotos({ property, onPhotosChange, onClose }) {
  const [photos, setPhotos] = useState(property.photos || []);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(null);
  const fileInputRef = useRef(null);

  const validateFile = (file) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return "Invalid file type. Allowed: jpg, jpeg, png, webp";
    }
    if (file.size > MAX_FILE_SIZE) {
      return `File too large. Max size: 5MB`;
    }
    return null;
  };

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files);
    setError("");

    if (files.length === 0) return;

    // Check total photos limit
    if (photos.length + files.length > MAX_PHOTOS) {
      setError(`Maximum ${MAX_PHOTOS} photos allowed. You can add ${MAX_PHOTOS - photos.length} more.`);
      return;
    }

    // Validate all files
    for (const file of files) {
      const validationError = validateFile(file);
      if (validationError) {
        setError(`${file.name}: ${validationError}`);
        return;
      }
    }

    setUploading(true);

    try {
      const newPhotos = await Promise.all(
        files.map((file) => {
          return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
              resolve({
                id: `ph_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                url: e.target.result,
                name: file.name,
                size: file.size,
                isPrimary: photos.length === 0, // First photo is primary by default
              });
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
        })
      );

      const updatedPhotos = [...photos, ...newPhotos];
      setPhotos(updatedPhotos);
      onPhotosChange(updatedPhotos);
    } catch (err) {
      setError("Failed to process images. Please try again.");
    } finally {
      setUploading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDelete = (photoId) => {
    const photo = photos.find((p) => p.id === photoId);
    const wasPrimary = photo?.isPrimary;

    const updatedPhotos = photos.filter((p) => p.id !== photoId);

    // If we deleted the primary photo, set the first remaining as primary
    if (wasPrimary && updatedPhotos.length > 0) {
      updatedPhotos[0].isPrimary = true;
    }

    setPhotos(updatedPhotos);
    onPhotosChange(updatedPhotos);
  };

  const handleSetPrimary = (photoId) => {
    const updatedPhotos = photos.map((p) => ({
      ...p,
      isPrimary: p.id === photoId,
    }));
    setPhotos(updatedPhotos);
    onPhotosChange(updatedPhotos);
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const openViewer = (index) => setViewerIndex(index);
  const closeViewer = () => setViewerIndex(null);
  const nextPhoto = () => setViewerIndex((prev) => (prev + 1) % photos.length);
  const prevPhoto = () =>
    setViewerIndex((prev) => (prev - 1 + photos.length) % photos.length);

  return (
    <>
      <Drawer
        title={`Photos — ${property.name}`}
        onClose={onClose}
        style={{ maxWidth: 600 }}
        footer={
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              width: "100%",
            }}
          >
            <span style={{ fontSize: 11, color: "var(--tx3)" }}>
              {photos.length} / {MAX_PHOTOS} photos
            </span>
            <button className="btn" onClick={onClose}>
              Close
            </button>
          </div>
        }
      >
        {error && (
          <div className="al al-r" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}

        {/* Upload Section */}
        <div
          style={{
            padding: 16,
            border: "2px dashed var(--bd)",
            borderRadius: 8,
            textAlign: "center",
            marginBottom: 16,
            background: "var(--sf2)",
            opacity: uploading || photos.length >= MAX_PHOTOS ? 0.6 : 1,
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            multiple
            onChange={handleFileSelect}
            disabled={uploading || photos.length >= MAX_PHOTOS}
            style={{ display: "none" }}
            id="photo-upload"
          />
          <label
            htmlFor="photo-upload"
            style={{
              cursor:
                uploading || photos.length >= MAX_PHOTOS ? "not-allowed" : "pointer",
              display: "block",
            }}
          >
            <div style={{ fontSize: 24, marginBottom: 8 }}>📷</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--tx)" }}>
              {uploading ? "Uploading..." : "Click to Upload Photos"}
            </div>
            <div style={{ fontSize: 11, color: "var(--tx3)", marginTop: 4 }}>
              JPG, PNG, Webp · Max 5MB each · Max {MAX_PHOTOS} photos
            </div>
          </label>
        </div>

        {/* Photos Grid */}
        {photos.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "40px 20px",
              color: "var(--tx3)",
            }}
          >
            <div style={{ fontSize: 48, marginBottom: 12 }}>🖼️</div>
            <div style={{ fontSize: 14 }}>No photos yet</div>
            <div style={{ fontSize: 12, marginTop: 4 }}>
              Upload photos to showcase this property
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
              gap: 12,
            }}
          >
            {photos.map((photo, index) => (
              <div
                key={photo.id}
                style={{
                  position: "relative",
                  borderRadius: 8,
                  overflow: "hidden",
                  border: photo.isPrimary
                    ? "2px solid var(--ac)"
                    : "1px solid var(--bd)",
                  background: "var(--sf)",
                }}
              >
                {/* Primary Badge */}
                {photo.isPrimary && (
                  <div
                    style={{
                      position: "absolute",
                      top: 4,
                      left: 4,
                      background: "var(--ac)",
                      color: "#fff",
                      fontSize: 9,
                      fontWeight: 700,
                      padding: "2px 6px",
                      borderRadius: 4,
                      zIndex: 2,
                    }}
                  >
                    ★ PRIMARY
                  </div>
                )}

                {/* Photo */}
                <img
                  src={photo.url}
                  alt={photo.name || `Photo ${index + 1}`}
                  onClick={() => openViewer(index)}
                  style={{
                    width: "100%",
                    height: 120,
                    objectFit: "cover",
                    cursor: "pointer",
                    display: "block",
                  }}
                />

                {/* Actions */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: 6,
                    background: "var(--sf2)",
                    borderTop: "1px solid var(--bd)",
                  }}
                >
                  <button
                    onClick={() => handleSetPrimary(photo.id)}
                    disabled={photo.isPrimary}
                    style={{
                      fontSize: 11,
                      padding: "4px 8px",
                      border: "none",
                      borderRadius: 4,
                      cursor: photo.isPrimary ? "default" : "pointer",
                      background: photo.isPrimary ? "var(--ac)" : "transparent",
                      color: photo.isPrimary ? "#fff" : "var(--tx)",
                      opacity: photo.isPrimary ? 1 : 0.7,
                    }}
                    title={photo.isPrimary ? "Primary photo" : "Set as primary"}
                  >
                    {photo.isPrimary ? "★" : "☆"}
                  </button>
                  <button
                    onClick={() => handleDelete(photo.id)}
                    style={{
                      fontSize: 11,
                      padding: "4px 8px",
                      border: "none",
                      borderRadius: 4,
                      cursor: "pointer",
                      background: "transparent",
                      color: "#DC2626",
                    }}
                    title="Delete photo"
                  >
                    🗑️
                  </button>
                </div>

                {/* File size info */}
                {photo.size && (
                  <div
                    style={{
                      fontSize: 9,
                      color: "var(--tx3)",
                      padding: "2px 6px 4px",
                      textAlign: "center",
                      background: "var(--sf2)",
                    }}
                  >
                    {formatSize(photo.size)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {/* Photo Viewer Modal */}
      {viewerIndex !== null && photos[viewerIndex] && (
        <PhotoViewer
          photo={photos[viewerIndex]}
          currentIndex={viewerIndex}
          total={photos.length}
          onClose={closeViewer}
          onNext={nextPhoto}
          onPrev={prevPhoto}
        />
      )}
    </>
  );
}

// Simple Photo Viewer Component
function PhotoViewer({ photo, currentIndex, total, onClose, onNext, onPrev }) {
  // Handle keyboard navigation
  const handleKeyDown = (e) => {
    if (e.key === "Escape") onClose();
    if (e.key === "ArrowRight") onNext();
    if (e.key === "ArrowLeft") onPrev();
  };

  // Add keyboard listener
  useState(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  return (
    <>
      <div
        className="ovl"
        style={{ zIndex: 100, background: "rgba(0,0,0,0.9)" }}
        onClick={onClose}
      />
      <div
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 101,
          maxWidth: "90vw",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: -40,
            right: 0,
            background: "rgba(255,255,255,0.2)",
            border: "none",
            borderRadius: "50%",
            width: 32,
            height: 32,
            color: "#fff",
            fontSize: 18,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ✕
        </button>

        {/* Image */}
        <img
          src={photo.url}
          alt={photo.name || "Property photo"}
          style={{
            maxWidth: "90vw",
            maxHeight: "80vh",
            objectFit: "contain",
            borderRadius: 8,
          }}
        />

        {/* Navigation */}
        {total > 1 && (
          <>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              style={{
                position: "absolute",
                left: -50,
                top: "50%",
                transform: "translateY(-50%)",
                background: "rgba(255,255,255,0.2)",
                border: "none",
                borderRadius: "50%",
                width: 40,
                height: 40,
                color: "#fff",
                fontSize: 20,
                cursor: "pointer",
              }}
            >
              ‹
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              style={{
                position: "absolute",
                right: -50,
                top: "50%",
                transform: "translateY(-50%)",
                background: "rgba(255,255,255,0.2)",
                border: "none",
                borderRadius: "50%",
                width: 40,
                height: 40,
                color: "#fff",
                fontSize: 20,
                cursor: "pointer",
              }}
            >
              ›
            </button>
          </>
        )}

        {/* Counter */}
        <div
          style={{
            color: "#fff",
            fontSize: 13,
            marginTop: 12,
            opacity: 0.8,
          }}
        >
          {currentIndex + 1} / {total}
          {photo.isPrimary && " · ★ Primary"}
        </div>

        {/* Filename */}
        {photo.name && (
          <div
            style={{
              color: "#fff",
              fontSize: 12,
              marginTop: 4,
              opacity: 0.6,
              maxWidth: "80vw",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {photo.name}
          </div>
        )}
      </div>
    </>
  );
}
