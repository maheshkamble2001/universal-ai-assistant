import { useCallback, useEffect, useState } from "react";

export default function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored === null ? initialValue : JSON.parse(stored);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage may be unavailable or full; keep the in-memory value.
    }
  }, [key, value]);

  const remove = useCallback(() => {
    try { window.localStorage.removeItem(key); } catch { /* Ignore storage errors. */ }
    setValue(initialValue);
  }, [initialValue, key]);

  return [value, setValue, remove];
}
