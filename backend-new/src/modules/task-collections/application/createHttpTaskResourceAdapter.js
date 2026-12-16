import { isIP } from "node:net";
const MAX_RESPONSE_BYTES = 100_000;
const PRIVATE_HOST = /^(localhost|.*\.localhost|.*\.local|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/i;

function adapterError(message, code) { throw Object.assign(new Error(message), { code }); }
function normalizeAllowedHosts(value) {
  const entries = Array.isArray(value) ? value : String(value || "").split(",");
  return new Set(entries.map((item) => String(item).trim().toLowerCase()).filter(Boolean));
}
function validateUrl(value, allowedHosts) {
  let url;
  try { url = new URL(String(value || "")); } catch { adapterError("A valid API URL is required.", "API_URL_INVALID"); }
  if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443") adapterError("Only HTTPS API URLs without credentials or custom ports are allowed.", "API_URL_NOT_ALLOWED");
  const host = url.hostname.toLowerCase();
  if (isIP(host.replace(/^\\[|\\]$/g, "")) || PRIVATE_HOST.test(host) || !allowedHosts.has(host)) adapterError("The API hostname is not in TASK_RESOURCE_API_ALLOWED_HOSTS.", "API_HOST_NOT_ALLOWED");
  return url;
}

/** Restricted HTTPS JSON GET adapter. Hosts must be explicitly allowlisted by the server operator. */
export function createHttpTaskResourceAdapter({ allowedHosts = process.env.TASK_RESOURCE_API_ALLOWED_HOSTS || "", fetchImpl = globalThis.fetch, timeoutMs = 10_000 } = {}) {
  if (typeof fetchImpl !== "function") throw new TypeError("A fetch implementation is required.");
  const hosts = normalizeAllowedHosts(allowedHosts);
  return Object.freeze({
    resourceKey: "http",
    capabilities: Object.freeze(["GET_JSON"]),
    async execute({ operation, input = {} } = {}) {
      if (String(operation || "").toUpperCase() !== "GET_JSON") adapterError("Only GET_JSON is supported by this API adapter.", "RESOURCE_OPERATION_NOT_ALLOWED");
      const url = validateUrl(input.url, hosts);
      if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30_000) adapterError("API timeout must be between 100 and 30000 milliseconds.", "API_TIMEOUT_INVALID");
      const response = await fetchImpl(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response?.ok) adapterError("The API request did not succeed.", "API_REQUEST_FAILED");
      const contentType = String(response.headers?.get?.("content-type") || "").toLowerCase();
      if (!contentType.includes("application/json")) adapterError("The API response must use application/json.", "API_RESPONSE_NOT_JSON");
      const text = await response.text();
      if (Buffer.byteLength(text, "utf8") > MAX_RESPONSE_BYTES) adapterError("The API response exceeded 100 KB.", "API_RESPONSE_TOO_LARGE");
      try { return JSON.parse(text); } catch { adapterError("The API returned invalid JSON.", "API_RESPONSE_INVALID_JSON"); }
    },
  });
}
