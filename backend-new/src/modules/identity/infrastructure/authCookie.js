import { randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE_PATH = "/";
const COOKIE_SAME_SITE = "Lax";

export function getAuthCookieName(isProduction = false) {
  return isProduction ? "__Host-aether_session" : "aether_session";
}

export function getCsrfCookieName(isProduction = false) {
  return isProduction ? "__Host-aether_csrf" : "aether_csrf";
}

function appendCookie(res, value, { isProduction = false, httpOnly = true } = {}) {
  if (!res || typeof res.append !== "function") {
    throw new TypeError("An Express response is required.");
  }

  const attributes = [
    `Path=${COOKIE_PATH}`,
    `SameSite=${COOKIE_SAME_SITE}`,
  ];
  if (httpOnly) attributes.push("HttpOnly");
  if (isProduction) attributes.push("Secure");
  res.append("Set-Cookie", [value, ...attributes].join("; "));
}

function readCookie(req, name) {
  const header = req?.headers?.cookie;
  if (typeof header !== "string" || !header) return null;
  for (const item of header.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0 || item.slice(0, separator).trim() !== name) continue;
    try {
      const value = decodeURIComponent(item.slice(separator + 1).trim());
      return value || null;
    } catch {
      return null;
    }
  }
  return null;
}

export function setAuthCookie(
  res,
  token,
  { isProduction = false, maxAgeSeconds = 86400 } = {},
) {
  if (typeof token !== "string" || !token.trim()) {
    throw new TypeError("A valid authentication token is required.");
  }
  if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds < 60) {
    throw new TypeError("Cookie max age must be an integer of at least 60 seconds.");
  }
  appendCookie(
    res,
    `${getAuthCookieName(isProduction)}=${encodeURIComponent(token)}; Max-Age=${maxAgeSeconds}`,
    { isProduction, httpOnly: true },
  );
}

export function clearAuthCookie(res, { isProduction = false } = {}) {
  appendCookie(
    res,
    `${getAuthCookieName(isProduction)}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    { isProduction, httpOnly: true },
  );
}

export function setCsrfCookie(res, { isProduction = false, maxAgeSeconds = 86400 } = {}) {
  if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds < 60) {
    throw new TypeError("CSRF cookie max age must be an integer of at least 60 seconds.");
  }
  const token = randomBytes(32).toString("base64url");
  appendCookie(
    res,
    `${getCsrfCookieName(isProduction)}=${token}; Max-Age=${maxAgeSeconds}`,
    { isProduction, httpOnly: false },
  );
  return token;
}

export function clearCsrfCookie(res, { isProduction = false } = {}) {
  appendCookie(
    res,
    `${getCsrfCookieName(isProduction)}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    { isProduction, httpOnly: false },
  );
}

export function readAuthCookie(req, { isProduction = false } = {}) {
  return readCookie(req, getAuthCookieName(isProduction));
}

export function readCsrfCookie(req, { isProduction = false } = {}) {
  return readCookie(req, getCsrfCookieName(isProduction));
}

export function hasValidCsrfToken(req, { isProduction = false } = {}) {
  const cookieToken = readCsrfCookie(req, { isProduction });
  const headerToken = req?.headers?.["x-csrf-token"];
  if (typeof cookieToken !== "string" || typeof headerToken !== "string") return false;
  const cookieBuffer = Buffer.from(cookieToken, "utf8");
  const headerBuffer = Buffer.from(headerToken, "utf8");
  return cookieBuffer.length === headerBuffer.length && timingSafeEqual(cookieBuffer, headerBuffer);
}
