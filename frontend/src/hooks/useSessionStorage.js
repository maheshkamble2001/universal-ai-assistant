import { useCallback, useEffect, useState } from "react";

export default function useSessionStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = window.sessionStorage.getItem(key);
      return stored === null ? initialValue : JSON.parse(stored);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try { window.sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* Keep in-memory state. */ }
  }, [key, value]);

  const remove = useCallback(() => {
    try { window.sessionStorage.removeItem(key); } catch { /* Ignore storage errors. */ }
    setValue(initialValue);
  }, [initialValue, key]);

  return [value, setValue, remove];
}
