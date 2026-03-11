import { useEscapeKey } from "../../utils/hooks";

/**
 * Shared drawer shell used by all slide-in panels.
 * Handles overlay, header, escape-key close, and optional footer.
 */
export function Drawer({ title, onClose, children, footer, style, headerExtra }) {
  useEscapeKey(onClose);

  return (
    <>
      <div className="ovl" style={{ zIndex: 55 }} onClick={onClose} />
      <div className="drawer" style={style}>
        <div className="drw-hd">
          <div className="drw-t">{title}</div>
          <button className="drw-x" type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {headerExtra}
        <div className="drw-bd">{children}</div>
        {footer && <div className="drw-ft">{footer}</div>}
      </div>
    </>
  );
}
