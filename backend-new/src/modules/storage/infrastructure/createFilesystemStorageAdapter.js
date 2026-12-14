import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === "" || (!relative.startsWith(".." + path.sep) && relative !== ".." && !path.isAbsolute(relative));
}

function normalizeKey(value) {
  if (typeof value !== "string" || !value.trim() || value.includes("\0")) throw new TypeError("A safe storage key is required.");
  const normalized = value.replace(/\\/g, "/");
  if (normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized) || normalized.split("/").some((part) => !part || part === "." || part === "..")) {
    throw Object.assign(new Error("Storage key must be a safe relative path."), { code: "STORAGE_KEY_INVALID" });
  }
  return normalized;
}

/** Filesystem adapter for a dedicated server directory or an OS-mounted NAS share. */
export function createFilesystemStorageAdapter({ id = "server-filesystem", rootPath, fileSystem = fs, createRootIfMissing = true } = {}) {
  if (typeof rootPath !== "string" || !rootPath.trim()) throw new TypeError("A dedicated filesystem storage root is required.");
  const root = path.resolve(rootPath);
  async function resolveRoot(create = false) {
    if (create && createRootIfMissing) await fileSystem.mkdir(root, { recursive: true });
    const realRoot = await fileSystem.realpath(root);
    const stat = await fileSystem.stat(realRoot);
    if (!stat.isDirectory()) throw new Error("Configured storage root is not a directory.");
    return realRoot;
  }
  async function resolveKey(key, { createParent = false } = {}) {
    const safeKey = normalizeKey(key);
    const realRoot = await resolveRoot(createParent);
    const candidate = path.resolve(realRoot, ...safeKey.split("/"));
    if (!isInside(realRoot, candidate) || candidate === realRoot) throw Object.assign(new Error("Storage key escapes the configured root."), { code: "STORAGE_PATH_ESCAPE" });
    if (createParent) await fileSystem.mkdir(path.dirname(candidate), { recursive: true });
    const realParent = await fileSystem.realpath(path.dirname(candidate));
    if (!isInside(realRoot, realParent)) throw Object.assign(new Error("Storage parent resolves outside the configured root."), { code: "STORAGE_PATH_ESCAPE" });
    return { safeKey, realRoot, candidate };
  }
  return Object.freeze({
    id,
    type: id === "nas-mounted" ? "nas" : "filesystem",
    capabilities: ["store", "fetch", "list", "delete", "range-read"],
    async put({ key, body, contentType = "application/octet-stream", metadata = {} } = {}) {
      if (!(Buffer.isBuffer(body) || body instanceof Uint8Array || typeof body === "string")) throw new TypeError("Storage body must be a Buffer, Uint8Array, or string.");
      const resolved = await resolveKey(key, { createParent: true });
      await fileSystem.writeFile(resolved.candidate, body, { flag: "wx", mode: 0o600 });
      const stat = await fileSystem.stat(resolved.candidate);
      return { key: resolved.safeKey, size: stat.size, contentType, metadata, etag: createHash("sha256").update(await fileSystem.readFile(resolved.candidate)).digest("hex") };
    },
    async get({ key } = {}) {
      const resolved = await resolveKey(key);
      const realFile = await fileSystem.realpath(resolved.candidate);
      if (!isInside(resolved.realRoot, realFile)) throw Object.assign(new Error("Storage file resolves outside the configured root."), { code: "STORAGE_PATH_ESCAPE" });
      const stat = await fileSystem.stat(realFile);
      if (!stat.isFile()) throw Object.assign(new Error("Storage object was not found."), { code: "STORAGE_FILE_NOT_FOUND", statusCode: 404 });
      return { key: resolved.safeKey, body: await fileSystem.readFile(realFile), size: stat.size, modifiedAt: stat.mtime.toISOString() };
    },
    async list({ prefix = "", limit = 100 } = {}) {
      const safePrefix = prefix ? normalizeKey(prefix.replace(/\/$/, "")) : "";
      const realRoot = await resolveRoot(createRootIfMissing);
      const results = [];
      async function walk(directory, relative = "") {
        const entries = await fileSystem.readdir(directory, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isSymbolicLink()) continue;
          const absolute = path.join(directory, entry.name);
          const key = relative ? relative + "/" + entry.name : entry.name;
          if (entry.isDirectory()) await walk(absolute, key);
          else if (entry.isFile() && key.startsWith(safePrefix)) {
            const stat = await fileSystem.stat(absolute);
            results.push({ key, size: stat.size, modifiedAt: stat.mtime.toISOString() });
            if (results.length >= Math.min(1000, Math.max(1, Number(limit) || 100))) return;
          }
        }
      }
      await walk(realRoot);
      return results;
    },
    async delete({ key } = {}) {
      const resolved = await resolveKey(key);
      let realFile;
      try { realFile = await fileSystem.realpath(resolved.candidate); }
      catch (error) { if (error?.code === "ENOENT") return false; throw error; }
      if (!isInside(resolved.realRoot, realFile)) throw Object.assign(new Error("Storage file resolves outside the configured root."), { code: "STORAGE_PATH_ESCAPE" });
      const stat = await fileSystem.stat(realFile);
      if (!stat.isFile()) return false;
      await fileSystem.unlink(realFile);
      return true;
    },
    async health() {
      const realRoot = await resolveRoot(createRootIfMissing);
      await fileSystem.access(realRoot);
      return { available: true, details: { rootConfigured: true } };
    },
  });
}
