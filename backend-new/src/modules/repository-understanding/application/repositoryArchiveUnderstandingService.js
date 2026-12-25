import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

export function createRepositoryArchiveUnderstandingService({
  zipExtractionUtility,
  contentReader,
} = {}) {
  if (!zipExtractionUtility || typeof zipExtractionUtility.extract !== "function") {
    throw new TypeError("A ZIP extraction utility with an extract method is required.");
  }
  if (!contentReader || typeof contentReader.read !== "function") {
    throw new TypeError("A repository content reader with a read method is required.");
  }

  async function understand({ archivePath, extractionId } = {}) {
    if (typeof archivePath !== "string" || !archivePath.trim()) {
      throw new TypeError("A ZIP archive path is required.");
    }

    const extraction = await zipExtractionUtility.extract({
      archivePath,
      ...(extractionId ? { extractionId } : {}),
    });
    if (!extraction || typeof extraction.extractionPath !== "string" ||
        typeof extraction.cleanup !== "function") {
      throw new TypeError("ZIP extraction must return extractionPath and cleanup().");
    }

    try {
      const repository = await contentReader.read({
        extractionPath: extraction.extractionPath,
      });

      return Object.freeze({
        archive: Object.freeze({
          extractionId: extraction.extractionId ?? null,
          fileCount: extraction.fileCount ?? null,
          totalExtractedBytes: extraction.totalExtractedBytes ?? null,
        }),
        repository,
      });
    } finally {
      await extraction.cleanup();
    }
  }

  async function understandBuffer({ bytes, fileName = "project.zip", extractionId = randomUUID() } = {}) {
    if (!Buffer.isBuffer(bytes) || bytes.length < 1) {
      throw new TypeError("A non-empty ZIP Buffer is required.");
    }
    if (typeof fileName !== "string" || !fileName.trim()) {
      throw new TypeError("A ZIP file name is required.");
    }

    const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "aether-project-upload-"));
    const archivePath = path.join(temporaryDirectory, "upload.zip");
    try {
      await fs.writeFile(archivePath, bytes, { flag: "wx", mode: 0o600 });
      return await understand({ archivePath, extractionId });
    } finally {
      await fs.rm(temporaryDirectory, { recursive: true, force: true });
    }
  }

  return Object.freeze({ understand, understandBuffer });
}
