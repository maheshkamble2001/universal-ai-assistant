function encodeObjectPath(value) {
  return String(value).split("/").map((part) => encodeURIComponent(part)).join("/");
}

function safeKey(value) {
  if (typeof value !== "string" || !value.trim() || value.startsWith("/") || value.includes("\\0") ||
      value.replace(/\\\\/g, "/").split("/").some((part) => !part || part === "." || part === "..")) {
    throw Object.assign(new Error("Supabase Storage object key is invalid."), { code: "STORAGE_KEY_INVALID" });
  }
  return value.replace(/\\\\/g, "/");
}

/** Supabase Storage REST adapter. The service-role key must remain server-side. */
export function createSupabaseStorageAdapter({ id = "supabase-storage", url, bucket, serviceKey, fetchImpl = fetch } = {}) {
  if (!url || !bucket || !serviceKey) throw new TypeError("Supabase Storage URL, bucket, and service key are required.");
  const baseUrl = String(url).replace(/\\/$/, "");
  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  async function request(resource, options = {}) {
    const response = await fetchImpl(`${baseUrl}/storage/v1${resource}`, { ...options, headers: { ...headers, ...(options.headers || {}) } });
    if (!response.ok) {
      const error = new Error(`Supabase Storage request failed with status ${response.status}.`);
      error.code = "SUPABASE_STORAGE_REQUEST_FAILED";
      error.statusCode = response.status;
      throw error;
    }
    return response;
  }
  return Object.freeze({
    id,
    type: "cloud",
    capabilities: ["store", "fetch", "list", "delete"],
    async put({ key, body, contentType = "application/octet-stream", metadata = {} } = {}) {
      const safe = safeKey(key);
      const bytes = Buffer.isBuffer(body) ? body : Buffer.from(body);
      await request(`/object/${encodeURIComponent(bucket)}/${encodeObjectPath(safe)}`, {
        method: "POST",
        headers: { "Content-Type": contentType, "x-upsert": "false", "cache-control": "3600", "x-metadata": JSON.stringify(metadata) },
        body: bytes,
      });
      return { key: safe, size: bytes.length, contentType };
    },
    async get({ key } = {}) {
      const safe = safeKey(key);
      const response = await request(`/object/${encodeURIComponent(bucket)}/${encodeObjectPath(safe)}`);
      const body = Buffer.from(await response.arrayBuffer());
      return { key: safe, body, size: body.length, contentType: response.headers.get("content-type") || "application/octet-stream" };
    },
    async list({ prefix = "", limit = 100, cursor = null } = {}) {
      const safePrefix = prefix ? safeKey(prefix) : "";
      const response = await request(`/object/list/${encodeURIComponent(bucket)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefix: safePrefix, limit: Math.min(1000, Math.max(1, Number(limit) || 100)), offset: Number(cursor) || 0, sortBy: { column: "name", order: "asc" } }),
      });
      const items = await response.json();
      return items.map((item) => ({ key: safePrefix ? `${safePrefix}/${item.name}` : item.name, size: Number(item.metadata?.size) || null, modifiedAt: item.updated_at || item.created_at || null }));
    },
    async delete({ key } = {}) {
      const safe = safeKey(key);
      await request(`/object/${encodeURIComponent(bucket)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [safe] }),
      });
      return true;
    },
    async health() {
      await request(`/bucket/${encodeURIComponent(bucket)}`);
      return { available: true, details: { bucketConfigured: true } };
    },
  });
}
