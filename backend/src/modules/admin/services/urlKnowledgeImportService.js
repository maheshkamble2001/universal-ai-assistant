import { lookup as dnsLookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 50000;
const MAX_EXTRACTED_BYTES = 45 * 1024;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;

function fail(message, statusCode = 400) {
  throw Object.assign(new Error(message), { statusCode });
}

function parseSourceUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    fail("Enter a valid public website URL.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    fail("Only public HTTP or HTTPS URLs without credentials are supported.");
  }
  if (url.port) fail("Custom ports are not allowed. Use the website's standard HTTP or HTTPS port.");
  if (!url.hostname || url.hostname.endsWith(".") && url.hostname.length < 2) {
    fail("A valid website hostname is required.");
  }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (["localhost", "localhost.localdomain"].includes(hostname)
    || /\.(localhost|local|internal|lan|home|test|invalid|onion)$/.test(hostname)) {
    fail("Local and private network hostnames cannot be imported.");
  }
  url.hash = "";
  return url;
}

function isPublicIpv4(address) {
  if (isIP(address) !== 4) return false;
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b, c] = octets;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || b === 0 || b === 88 && c === 99 || b === 52 && c === 193 || b === 175 && c === 48)) return false;
  if (a === 198 && (b === 18 || b === 19 || b === 51 && c === 100)) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}

async function resolvePublicAddress(hostname) {
  if (isIP(hostname) === 4) {
    if (!isPublicIpv4(hostname)) fail("The website resolves to a private or reserved IP address.");
    return hostname;
  }
  if (isIP(hostname) === 6) fail("IPv6 website addresses are not supported by the secure importer.");
  let records;
  try {
    records = await dnsLookup(hostname, { all: true, family: 4, verbatim: true });
  } catch {
    fail("The website hostname could not be resolved.", 502);
  }
  if (!records.length || records.some((record) => !isPublicIpv4(record.address))) {
    fail("The website resolves to a private or reserved IP address.");
  }
  return records[0].address;
}

function requestWithPinnedAddress(url, address, { timeoutMs, maxBytes }) {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? https : http;
    const pinnedLookup = (_hostname, options, callback) => {
      const record = { address, family: 4 };
      if (options?.all) callback(null, [record]);
      else callback(null, record.address, record.family);
    };
    const request = transport.request({
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port || undefined,
      path: url.pathname + url.search,
      method: "GET",
      headers: {
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9",
        "Accept-Encoding": "identity",
        "User-Agent": "UniversalAIKnowledgeImporter/1.0",
        Connection: "close",
      },
      lookup: pinnedLookup,
    }, (response) => {
      const chunks = [];
      let total = 0;
      const declaredLength = Number(response.headers["content-length"]);
      if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
        response.destroy();
        reject(Object.assign(new Error("The website response exceeds the 2 MB download limit."), { statusCode: 413 }));
        return;
      }
      response.on("data", (chunk) => {
        total += chunk.length;
        if (total > maxBytes) {
          response.destroy();
          reject(Object.assign(new Error("The website response exceeds the 2 MB download limit."), { statusCode: 413 }));
          return;
        }
        chunks.push(chunk);
      });
      response.on("end", () => resolve({
        statusCode: response.statusCode || 0,
        headers: response.headers,
        body: Buffer.concat(chunks),
      }));
      response.on("error", reject);
    });
    request.setTimeout(timeoutMs, () => request.destroy(new Error("The website request timed out.")));
    request.on("error", reject);
    request.end();
  });
}

function decodeHtmlEntities(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, token) => {
    const normalized = token.toLowerCase();
    if (normalized === "amp") return "&";
    if (normalized === "lt") return "<";
    if (normalized === "gt") return ">";
    if (normalized === "quot") return '"';
    if (normalized === "apos" || normalized === "#39") return "'";
    if (normalized === "nbsp") return " ";
    const point = normalized.startsWith("#x")
      ? Number.parseInt(normalized.slice(2), 16)
      : Number.parseInt(normalized.slice(1), 10);
    return Number.isInteger(point) && point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
      ? String.fromCodePoint(point)
      : entity;
  });
}

function extractPage(contentType, body) {
  let source;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    fail("The website response is not valid UTF-8 text.", 422);
  }
  let title = "";
  let content;
  if (contentType.includes("text/plain")) {
    content = source;
  } else {
    const titleMatch = source.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
    if (titleMatch) title = decodeHtmlEntities(titleMatch[1].replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 160);
    content = source
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|template|iframe|object|embed|svg|canvas|form)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<(br|hr|p|div|section|article|header|footer|h[1-6]|li|tr|td|th|main|aside)\b[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, " ");
    content = decodeHtmlEntities(content).replace(/[\t\f\v ]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  if (!content) fail("No readable text was found on this website.", 422);
  if (content.length > MAX_EXTRACTED_CHARACTERS) {
    content = content.slice(0, MAX_EXTRACTED_CHARACTERS).trim();
  }
  if (Buffer.byteLength(content, "utf8") > MAX_EXTRACTED_BYTES) {
    let output = "";
    let byteCount = 0;
    for (const character of content) {
      const characterBytes = Buffer.byteLength(character, "utf8");
      if (byteCount + characterBytes > MAX_EXTRACTED_BYTES) break;
      output += character;
      byteCount += characterBytes;
    }
    content = output.trim();
  }
  if (!content) fail("No readable text was found on this website.", 422);
  return { title, content };
}

export async function fetchUrlKnowledgeSource(inputUrl, dependencies = {}) {
  const resolveAddress = dependencies.resolveAddress || resolvePublicAddress;
  const requestOnce = dependencies.requestOnce || requestWithPinnedAddress;
  let url = parseSourceUrl(inputUrl);
  let redirectCount = 0;
  let response;

  while (true) {
    if (isIP(url.hostname) === 4 && !isPublicIpv4(url.hostname)) {
      fail("The website resolves to a private or reserved IP address.");
    }
    if (isIP(url.hostname) === 6) {
      fail("IPv6 website addresses are not supported by the secure importer.");
    }
    const address = await resolveAddress(url.hostname);
    if (!isPublicIpv4(address)) fail("The website resolves to a private or reserved IP address.");
    response = await requestOnce(url, address, {
      timeoutMs: REQUEST_TIMEOUT_MS,
      maxBytes: MAX_RESPONSE_BYTES,
    });
    if (![301, 302, 303, 307, 308].includes(response.statusCode)) break;
    const location = response.headers?.location;
    if (!location || redirectCount >= MAX_REDIRECTS) {
      fail("The website redirected too many times or returned an invalid redirect.", 502);
    }
    try {
      url = parseSourceUrl(new URL(location, url).toString());
    } catch (error) {
      if (error.statusCode) throw error;
      fail("The website returned an invalid redirect URL.", 502);
    }
    redirectCount += 1;
  }

  if (response.statusCode < 200 || response.statusCode >= 300) {
    fail("The website returned HTTP " + response.statusCode + ".", 502);
  }
  const contentType = String(response.headers?.["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (!["text/html", "application/xhtml+xml", "text/plain"].includes(contentType)) {
    fail("Only HTML, XHTML and plain-text website pages can be imported.", 415);
  }
  const contentEncoding = String(response.headers?.["content-encoding"] || "identity").toLowerCase();
  if (contentEncoding !== "identity") fail("Compressed website responses are not supported.", 415);
  const body = Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body || "");
  if (body.length > MAX_RESPONSE_BYTES) fail("The website response exceeds the 2 MB download limit.", 413);
  const extracted = extractPage(contentType, body);
  return {
    ...extracted,
    sourceUrl: url.toString(),
    sourceName: url.hostname,
    contentType,
    bytesRead: body.length,
    redirectCount,
  };
}
