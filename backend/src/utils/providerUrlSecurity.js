
import dns from "node:dns/promises";
import net from "node:net";

function isPrivateIPv4(address) {
  if (net.isIP(address) !== 4) return false;

  const [a, b, c] = address.split(".").map(Number);

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  );
}

function isPrivateOrLocalIP(address) {
  const version = net.isIP(address);

  if (version === 4) return isPrivateIPv4(address);
  if (version !== 6) return false;

  const ip = address.toLowerCase();

  return (
    ip === "::" ||
    ip === "::1" ||
    ip.startsWith("fc") ||
    ip.startsWith("fd") ||
    /^fe[89ab]/.test(ip) ||
    ip.startsWith("::ffff:")
  );
}

export async function validateProviderUrl(rawUrl, providerType) {
  let url;

  try {
    if (typeof rawUrl !== "string" || !rawUrl.trim()) {
      throw new Error();
    }

    url = new URL(rawUrl);
  } catch {
    throw new Error("Invalid AI provider URL.");
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("AI provider URL contains unsupported components.");
  }

  if (!["external", "local"].includes(providerType)) {
    throw new Error("Invalid AI provider type.");
  }

  const hostname = url.hostname.toLowerCase();
  const normalizedHostname = hostname.replace(/^\[|\]$/g, "");

  if (providerType === "external") {
    if (url.protocol !== "https:") {
      throw new Error("External providers must use HTTPS.");
    }

    if (
      normalizedHostname === "localhost" ||
      normalizedHostname.endsWith(".localhost") ||
      normalizedHostname.endsWith(".local")
    ) {
      throw new Error("Local destinations are not allowed for external providers.");
    }

    if (net.isIP(normalizedHostname)) {
      if (isPrivateOrLocalIP(normalizedHostname)) {
        throw new Error("Private IP destinations are not allowed.");
      }
    } else {
      let addresses;

      try {
        addresses = await dns.lookup(normalizedHostname, {
          all: true,
          verbatim: true,
        });
      } catch {
        throw new Error("AI provider hostname could not be resolved.");
      }

      if (
        addresses.length === 0 ||
        addresses.some(({ address }) => isPrivateOrLocalIP(address))
      ) {
        throw new Error("AI provider hostname resolves to a restricted IP.");
      }
    }

    return url.toString().replace(/\/+$/, "");
  }

  // Local providers are intentionally restricted to loopback.
  const isLoopback =
    normalizedHostname === "localhost" ||
    normalizedHostname === "localhost." ||
    normalizedHostname === "127.0.0.1" ||
    normalizedHostname === "::1";

  if (!isLoopback) {
    throw new Error("Local providers must use a loopback address.");
  }

  return url.toString().replace(/\/+$/, "");
}
