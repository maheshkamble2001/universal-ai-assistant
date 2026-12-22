const COOKIE_PATH = "/";
const COOKIE_SAME_SITE = "Lax";

export function getAuthCookieName(isProduction = false) {
  return isProduction ? "__Host-aether_session" : "aether_session";
}

function appendCookie(res, value, { isProduction = false } = {}) {
  if (!res || typeof res.append !== "function") {
    throw new TypeError("An Express response is required.");
  }

  const attributes = [
    `Path=${COOKIE_PATH}`,
    "HttpOnly",
    `SameSite=${COOKIE_SAME_SITE}`,
  ];

  // The __Host- prefix is valid only with Secure, Path=/, and no Domain.
  if (isProduction) attributes.push("Secure");

  res.append("Set-Cookie", [value, ...attributes].join("; "));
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

  const name = getAuthCookieName(isProduction);
  appendCookie(
    res,
    `${name}=${encodeURIComponent(token)}; Max-Age=${maxAgeSeconds}`,
    { isProduction },
  );
}

export function clearAuthCookie(res, { isProduction = false } = {}) {
  const name = getAuthCookieName(isProduction);
  appendCookie(
    res,
    `${name}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    { isProduction },
  );
}

export function readAuthCookie(req, { isProduction = false } = {}) {
  const name = getAuthCookieName(isProduction);
  const header = req?.headers?.cookie;
  if (typeof header !== "string" || !header) return null;

  for (const item of header.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;

    if (item.slice(0, separator).trim() !== name) continue;

    try {
      const value = decodeURIComponent(item.slice(separator + 1).trim());
      return value || null;
    } catch {
      return null;
    }
  }

  return null;
}
