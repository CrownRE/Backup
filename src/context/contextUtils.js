import { useState, useEffect } from "react";

/**
 * Schema version for persisted data.
 * Increment this when making breaking changes to the data structure.
 */
const SCHEMA_VERSION = "1.1";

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
 * Migrate legacy data to versioned key if needed.
 * Returns the value (either from versioned key or migrated legacy value).
 */
function migrateLegacyData(key, versionedKey, fallback) {
  // First check for versioned data
  const versioned = localStorage.getItem(versionedKey);
  if (versioned !== null) {
    return loadState(versionedKey, fallback);
  }

  // Check for legacy (unversioned) data
  const legacy = localStorage.getItem(key);
  if (legacy !== null) {
    const value = loadState(key, fallback);
    // Migrate to versioned key
    try {
      localStorage.setItem(versionedKey, JSON.stringify(value));
      localStorage.removeItem(key); // Clear legacy key after migration
    } catch {}
    return value;
  }

  return fallback;
}

/**
 * useState initialised from localStorage, with a useEffect that keeps
 * localStorage in sync whenever the value changes.
 * Returns [value, setValue] exactly like useState.
 * 
 * @param {string} key - The storage key
 * @param {*} fallback - Default value if no data found
 * @param {string} version - Schema version (defaults to SCHEMA_VERSION)
 */
export function usePersisted(key, fallback, version = SCHEMA_VERSION) {
  const versionedKey = `${key}_v${version}`;
  
  const [value, setValue] = useState(() => 
    migrateLegacyData(key, versionedKey, fallback)
  );
  
  useEffect(() => {
    try { localStorage.setItem(versionedKey, JSON.stringify(value)); } catch {}
  }, [versionedKey, value]);
  
  return [value, setValue];
}

/**
 * Clear all Alwan-related localStorage keys (useful for logout/reset).
 */
export function clearAllPersisted() {
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("alwan_")) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch {}
}
