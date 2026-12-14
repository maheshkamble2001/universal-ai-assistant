function safeKey(value) {
  if (typeof value !== "string" || !value.trim() || value.startsWith("/") || value.includes("\\0") ||
      value.replace(/\\\\/g, "/").split("/").some((part) => !part || part === "." || part === "..")) {
    throw Object.assign(new Error("Object storage key is invalid."), { code: "STORAGE_KEY_INVALID" });
  }
  return value.replace(/\\\\/g, "/");
}

/**
 * S3-compatible adapter for Amazon S3, Cloudflare R2, and MinIO.
 * Inject the official SDK client and command constructors so the core module
 * does not pin an SDK version or require provider credentials in application code.
 */
export function createS3CompatibleStorageAdapter({ id = "s3-compatible", client, bucket, commands } = {}) {
  if (!client || !bucket || !commands?.PutObjectCommand || !commands?.GetObjectCommand ||
      !commands?.DeleteObjectCommand || !commands?.ListObjectsV2Command) {
    throw new TypeError("An S3-compatible client, bucket, and SDK command constructors are required.");
  }
  async function send(Command, input) {
    return client.send(new Command({ Bucket: bucket, ...input }));
  }
  return Object.freeze({
    id,
    type: "cloud",
    capabilities: ["store", "fetch", "list", "delete"],
    async put({ key, body, contentType = "application/octet-stream", metadata = {} } = {}) {
      const safe = safeKey(key);
      const bytes = Buffer.isBuffer(body) ? body : Buffer.from(body);
      await send(commands.PutObjectCommand, { Key: safe, Body: bytes, ContentType: contentType, Metadata: metadata });
      return { key: safe, size: bytes.length, contentType };
    },
    async get({ key } = {}) {
      const safe = safeKey(key);
      const result = await send(commands.GetObjectCommand, { Key: safe });
      let body;
      if (result.Body?.transformToByteArray) body = Buffer.from(await result.Body.transformToByteArray());
      else if (result.Body && Symbol.asyncIterator in Object(result.Body)) {
        const chunks = [];
        for await (const chunk of result.Body) chunks.push(Buffer.from(chunk));
        body = Buffer.concat(chunks);
      } else body = Buffer.from(result.Body || []);
      return { key: safe, body, size: body.length, contentType: result.ContentType || "application/octet-stream", etag: result.ETag || null };
    },
    async list({ prefix = "", limit = 100, cursor = null } = {}) {
      const safePrefix = prefix ? safeKey(prefix) : "";
      const result = await send(commands.ListObjectsV2Command, { Prefix: safePrefix, MaxKeys: Math.min(1000, Math.max(1, Number(limit) || 100)), ContinuationToken: cursor || undefined });
      return { items: (result.Contents || []).map((item) => ({ key: item.Key, size: item.Size, modifiedAt: item.LastModified?.toISOString?.() || null })), nextCursor: result.NextContinuationToken || null };
    },
    async delete({ key } = {}) {
      const safe = safeKey(key);
      await send(commands.DeleteObjectCommand, { Key: safe });
      return true;
    },
    async health() {
      await send(commands.ListObjectsV2Command, { MaxKeys: 1 });
      return { available: true, details: { bucketConfigured: true } };
    },
  });
}
