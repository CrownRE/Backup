import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useEscapeKey } from "../../utils/hooks";

/**
 * Shared drawer shell used by all slide-in panels.
 * Opens at current scroll position within the content area.
 * Uses a portal to render outside the normal DOM hierarchy.
 * 
 * Features:
 * - Drawer opens at the current scroll position (not at top of page)
 * - Overlay only covers the left content area (not the drawer)
 * - User can continue scrolling while drawer is open
 * - Drawer moves with the page when scrolling (scrolls naturally)
 * 
 * Props:
 * - title: Optional header title
 * - onClose: Callback when drawer closes
 * - children: Drawer content
 * - footer: Optional footer content
 * - headerExtra: Optional extra content below header (e.g., tabs)
 * - width: Drawer width in pixels (default: 420)
 * - style: Additional styles for the drawer panel
 */
export function Drawer({ title, onClose, children, footer, headerExtra, width = 420, style }) {
  useEscapeKey(onClose);
  const [isVisible, setIsVisible] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);

  useEffect(() => {
    // Capture the content container's current scroll position once when drawer opens
    const ct = document.querySelector('.ct');
    const currentScroll = ct ? ct.scrollTop : 0;
    setScrollTop(currentScroll);
    
    // Trigger animation after a brief delay
    const timer = setTimeout(() => setIsVisible(true), 10);
    return () => clearTimeout(timer);
  }, []);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(onClose, 200);
  };

  const drawerContent = (
    <>
      {/* Overlay - covers left content area, positioned at current scroll position */}
      <div 
        style={{
          position: "absolute",
          top: scrollTop,
          left: 0,
          right: `${width}px`,
          height: "100vh",
          background: "rgba(0,0,0,0.2)",
          opacity: isVisible ? 1 : 0,
          transition: "opacity 0.2s ease",
          zIndex: 40,
          pointerEvents: isVisible ? "auto" : "none"
        }} 
        onClick={handleClose}
      />
      
      {/* Drawer panel - positioned at current scroll Y, scrolls naturally with content */}
      <div 
        className="drawer-panel"
        style={{
          position: "absolute",
          top: scrollTop,
          right: 0,
          width: `${width}px`,
          maxWidth: "100%",
          minHeight: "100vh",
          background: "var(--sf)",
          borderLeft: "1px solid var(--bd)",
          boxShadow: "-4px 0 20px rgba(0,0,0,0.1)",
          display: "flex",
          flexDirection: "column",
          zIndex: 45,
          transform: isVisible ? "translateX(0)" : "translateX(100%)",
          transition: "transform 0.22s ease",
          ...style
        }}
      >
        {/* Optional header with title */}
        {title && (
          <div className="drw-hd">
            <div className="drw-t">{title}</div>
            <button className="drw-x" type="button" onClick={handleClose} aria-label="Close">✕</button>
          </div>
        )}
        
        {/* Optional extra header content (e.g., tabs) */}
        {headerExtra}
        
        {/* Main content body */}
        <div className="drw-bd" style={{ flex: 1, overflowY: "auto" }}>
          {children}
        </div>
        
        {/* Optional footer */}
        {footer && <div className="drw-ft">{footer}</div>}
      </div>
    </>
  );

  // Portal target - attach to the .ct container so positioning is relative to it
  const ctElement = typeof document !== 'undefined' ? document.querySelector('.ct') : null;
  
  if (!ctElement) {
    return null;
  }

  return createPortal(drawerContent, ctElement);
}
