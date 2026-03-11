import { useState, useEffect } from "react";

/**
 * Read a value from localStorage, returning `fallback` on any error or absence.
 */
export function loadState(key, fallback) {
  try {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : fallback;
  } catch { return fallback; }
}

/**
 * useState initialised from localStorage, with a useEffect that keeps
 * localStorage in sync whenever the value changes.
 * Returns [value, setValue] exactly like useState.
 */
export function usePersisted(key, fallback) {
  const [value, setValue] = useState(() => loadState(key, fallback));
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }, [key, value]);
  return [value, setValue];
}
