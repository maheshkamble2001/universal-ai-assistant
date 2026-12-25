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

  return Object.freeze({ understand });
}
