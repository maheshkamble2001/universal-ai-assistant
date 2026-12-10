function getStorage(type) {
  return type === "session" ? window.sessionStorage : window.localStorage;
}

export function readStorage(key, fallback = null, type = "local") {
  try {
    const value = getStorage(type).getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value, type = "local") {
  try {
    getStorage(type).setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key, type = "local") {
  try { getStorage(type).removeItem(key); return true; } catch { return false; }
}
