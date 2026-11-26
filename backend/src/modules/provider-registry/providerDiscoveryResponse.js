const MAX_DISCOVERY_RESPONSE_CHARS = 20000;
const MAX_DISCOVERY_CANDIDATES = 30;

function extractJsonText(response) {
  const text = String(response || "").trim();
  if (!text || text.length > MAX_DISCOVERY_RESPONSE_CHARS) return null;

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();

  if (text.startsWith("{") && text.endsWith("}")) return text;

  // Find the first complete top-level JSON object without being confused by
  // braces inside quoted strings or escaped quote characters.
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }
  return null;
}

export function parseProviderDiscoveryResponse(response) {
  const jsonText = extractJsonText(response);
  if (!jsonText) return { success: false, reason: "JSON_OBJECT_NOT_FOUND" };

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { success: false, reason: "MALFORMED_JSON" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { success: false, reason: "INVALID_ROOT" };
  }
  if (!Array.isArray(parsed.candidates)) {
    return { success: false, reason: "CANDIDATES_ARRAY_REQUIRED" };
  }
  if (parsed.candidates.length > MAX_DISCOVERY_CANDIDATES) {
    return { success: false, reason: "TOO_MANY_CANDIDATES" };
  }
  const names = [];
  const seen = new Set();
  for (const candidate of parsed.candidates) {
    const rawName = typeof candidate === "string" ? candidate : candidate?.name;
    if (typeof rawName !== "string") {
      return { success: false, reason: "PROVIDER_NAME_REQUIRED" };
    }
    const name = rawName.trim();
    if (!name || name.length > 120) {
      return { success: false, reason: "INVALID_PROVIDER_NAME" };
    }
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    // Keep only the name; discard any extra AI-generated fields.
    names.push({ name });
  }

  return { success: true, data: { candidates: names } };
}


const MAX_VERSION_DISCOVERY_CANDIDATES = 30;

export function parseProviderVersionsResponse(response) {
  const jsonText = extractJsonText(response);
  if (!jsonText) return { success: false, reason: "JSON_OBJECT_NOT_FOUND" };
  let parsed;
  try { parsed = JSON.parse(jsonText); }
  catch { return { success: false, reason: "MALFORMED_JSON" }; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !Array.isArray(parsed.versions)) {
    return { success: false, reason: "VERSIONS_ARRAY_REQUIRED" };
  }
  if (parsed.versions.length > MAX_VERSION_DISCOVERY_CANDIDATES) {
    return { success: false, reason: "TOO_MANY_VERSIONS" };
  }
  const versions = [];
  const seen = new Set();
  for (const item of parsed.versions) {
    const versionKey = typeof item?.version === "string" ? item.version.trim() : "";
    const displayName = typeof item?.name === "string" ? item.name.trim() : "";
    const availabilityStatus = String(item?.availability || "UNKNOWN").trim().toUpperCase();
    const pricingType = String(item?.pricing || "UNKNOWN").trim().toUpperCase().replace(/[ +]/g, "_");
    if (!versionKey || versionKey.length > 160 || !displayName || displayName.length > 160) {
      return { success: false, reason: "INVALID_VERSION_FIELDS" };
    }
    if (!["AVAILABLE", "UNAVAILABLE", "UNKNOWN"].includes(availabilityStatus)) {
      return { success: false, reason: "INVALID_AVAILABILITY" };
    }
    if (!["FREE", "PAID", "FREE_AND_PAID", "UNKNOWN"].includes(pricingType)) {
      return { success: false, reason: "INVALID_PRICING" };
    }
    const key = versionKey.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    versions.push({ versionKey, displayName, availabilityStatus, pricingType });
  }
  return { success: true, data: { versions } };
}
