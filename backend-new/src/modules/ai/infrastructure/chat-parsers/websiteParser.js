export function parsePublicWebsiteUrl(value) {
  let parsedUrl;
  try {
    parsedUrl = new URL(String(value ?? "").trim());
  } catch {
    parsedUrl = null;
  }

  const host = parsedUrl?.hostname?.toLowerCase() || "";
  const blockedHost = !host
    || !host.includes(".")
    || host === "localhost"
    || host.endsWith(".localhost")
    || host.endsWith(".local")
    || host.endsWith(".internal")
    || host.endsWith(".test")
    || host.endsWith(".invalid")
    || host.endsWith(".lan")
    || host.endsWith(".home.arpa")
    || host.endsWith(".onion")
    || host.endsWith(".corp")
    || /^\d+(?:\.\d+){3}$/.test(host)
    || host.includes(":");

  if (
    !parsedUrl
    || parsedUrl.protocol !== "https:"
    || parsedUrl.username
    || parsedUrl.password
    || parsedUrl.port
    || blockedHost
    || parsedUrl.toString().length > 2048
  ) {
    return { valid: false, host: host || null };
  }

  return {
    valid: true,
    url: parsedUrl.toString(),
    displayUrl: parsedUrl.origin + parsedUrl.pathname,
    host,
  };
}
