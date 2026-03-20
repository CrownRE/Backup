import { useEffect } from "react";

/**
 * Standalone Photo Viewer Modal
 * Can be used independently or as part of PropertyPhotos
 */
export function PhotoViewer({ photo, currentIndex, total, onClose, onNext, onPrev }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onNext?.();
      if (e.key === "ArrowLeft") onPrev?.();
    };

    window.addEventListener("keydown", handleKeyDown);
    // Prevent scrolling when viewer is open
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose, onNext, onPrev]);

  if (!photo) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0,0,0,0.92)",
          zIndex: 100,
        }}
        onClick={onClose}
      />

      {/* Viewer Container */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 101,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "20px",
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: 20,
            right: 20,
            background: "rgba(255,255,255,0.15)",
            border: "none",
            borderRadius: "50%",
            width: 40,
            height: 40,
            color: "#fff",
            fontSize: 20,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "background 0.2s",
            zIndex: 102,
          }}
          onMouseEnter={(e) => (e.target.style.background = "rgba(255,255,255,0.25)")}
          onMouseLeave={(e) => (e.target.style.background = "rgba(255,255,255,0.15)")}
        >
          ✕
        </button>

        {/* Navigation - Previous */}
        {total > 1 && onPrev && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            style={{
              position: "absolute",
              left: 20,
              top: "50%",
              transform: "translateY(-50%)",
              background: "rgba(255,255,255,0.15)",
              border: "none",
              borderRadius: "50%",
              width: 48,
              height: 48,
              color: "#fff",
              fontSize: 24,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "background 0.2s",
              zIndex: 102,
            }}
            onMouseEnter={(e) => (e.target.style.background = "rgba(255,255,255,0.25)")}
            onMouseLeave={(e) => (e.target.style.background = "rgba(255,255,255,0.15)")}
          >
            ‹
          </button>
        )}

        {/* Navigation - Next */}
        {total > 1 && onNext && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            style={{
              position: "absolute",
              right: 20,
              top: "50%",
              transform: "translateY(-50%)",
              background: "rgba(255,255,255,0.15)",
              border: "none",
              borderRadius: "50%",
              width: 48,
              height: 48,
              color: "#fff",
              fontSize: 24,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "background 0.2s",
              zIndex: 102,
            }}
            onMouseEnter={(e) => (e.target.style.background = "rgba(255,255,255,0.25)")}
            onMouseLeave={(e) => (e.target.style.background = "rgba(255,255,255,0.15)")}
          >
            ›
          </button>
        )}

        {/* Image */}
        <img
          src={photo.url}
          alt={photo.name || "Property photo"}
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: "calc(100vw - 120px)",
            maxHeight: "calc(100vh - 120px)",
            objectFit: "contain",
            borderRadius: 8,
            boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
          }}
        />

        {/* Info Footer */}
        <div
          style={{
            position: "absolute",
            bottom: 20,
            left: "50%",
            transform: "translateX(-50%)",
            textAlign: "center",
            color: "#fff",
          }}
        >
          {/* Counter */}
          {total > 1 && (
            <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 4 }}>
              {currentIndex + 1} / {total}
            </div>
          )}

          {/* Primary Badge */}
          {photo.isPrimary && (
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                background: "var(--ac)",
                color: "#fff",
                padding: "4px 12px",
                borderRadius: 12,
                display: "inline-block",
                marginBottom: 4,
              }}
            >
              ★ Primary Photo
            </div>
          )}

          {/* Filename */}
          {photo.name && (
            <div
              style={{
                fontSize: 12,
                opacity: 0.6,
                maxWidth: "60vw",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                marginTop: 4,
              }}
            >
              {photo.name}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
