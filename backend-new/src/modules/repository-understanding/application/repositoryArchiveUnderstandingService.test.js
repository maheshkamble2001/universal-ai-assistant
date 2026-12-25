import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createRepositoryArchiveUnderstandingService } from "./repositoryArchiveUnderstandingService.js";

function createHarness({ readError = null } = {}) {
  const calls = [];
  const extraction = {
    extractionId: "123e4567-e89b-12d3-a456-426614174000",
    extractionPath: "/tmp/aether-extracted-project",
    fileCount: 7,
    totalExtractedBytes: 4096,
    async cleanup() { calls.push("cleanup"); },
  };
  const service = createRepositoryArchiveUnderstandingService({
    zipExtractionUtility: {
      async extract(args) {
        calls.push({ type: "extract", args });
        return extraction;
      },
    },
    contentReader: {
      async read(args) {
        calls.push({ type: "read", args });
        if (readError) throw readError;
        return {
          summary: { includedFiles: 2 },
          fileTree: ["package.json", "src/index.js"],
          files: [{ path: "src/index.js", text: "export default 1;" }],
          skipped: [],
          text: "PROJECT CONTENT",
        };
      },
    },
  });
  return { service, calls };
}

test("extracts an archive, reads repository content and cleans extraction", async () => {
  const { service, calls } = createHarness();
  const result = await service.understand({
    archivePath: "/uploads/project.zip",
    extractionId: "123e4567-e89b-12d3-a456-426614174000",
  });

  assert.deepEqual(calls, [
    {
      type: "extract",
      args: {
        archivePath: "/uploads/project.zip",
        extractionId: "123e4567-e89b-12d3-a456-426614174000",
      },
    },
    {
      type: "read",
      args: { extractionPath: "/tmp/aether-extracted-project" },
    },
    "cleanup",
  ]);
  assert.equal(result.archive.fileCount, 7);
  assert.equal(result.repository.summary.includedFiles, 2);
  assert.equal(result.repository.text, "PROJECT CONTENT");
  assert.equal(Object.hasOwn(result, "extractionPath"), false);
});

test("cleans extracted files when repository parsing fails", async () => {
  const failure = new Error("reader failed");
  const { service, calls } = createHarness({ readError: failure });

  await assert.rejects(
    service.understand({ archivePath: "/uploads/project.zip" }),
    (error) => error === failure,
  );
  assert.equal(calls.at(-1), "cleanup");
});

test("requires a ZIP archive path", async () => {
  const { service } = createHarness();
  await assert.rejects(service.understand(), /ZIP archive path is required/);
});

test("requires extraction cleanup support", async () => {
  const service = createRepositoryArchiveUnderstandingService({
    zipExtractionUtility: {
      async extract() {
        return { extractionPath: "/tmp/project" };
      },
    },
    contentReader: { async read() { return {}; } },
  });
  await assert.rejects(
    service.understand({ archivePath: "/uploads/project.zip" }),
    /extractionPath and cleanup/,
  );
});

test("accepts an in-memory ZIP upload and removes its temporary archive", async () => {
  let capturedPath = null;
  const service = createRepositoryArchiveUnderstandingService({
    zipExtractionUtility: {
      async extract({ archivePath }) {
        capturedPath = archivePath;
        const stat = await fs.stat(archivePath);
        assert.equal(stat.isFile(), true);
        assert.deepEqual(await fs.readFile(archivePath), Buffer.from("ZIP-DATA"));
        return {
          extractionPath: "/tmp/aether-test-extraction",
          fileCount: 1,
          totalExtractedBytes: 12,
          async cleanup() {},
        };
      },
    },
    contentReader: {
      async read() {
        return { summary: { includedFiles: 1 }, fileTree: ["src/index.js"], files: [], skipped: [], text: "source" };
      },
    },
  });

  const result = await service.understandBuffer({
    bytes: Buffer.from("ZIP-DATA"),
    fileName: "sample.zip",
  });

  assert.equal(result.repository.text, "source");
  await assert.rejects(fs.stat(capturedPath), { code: "ENOENT" });
});

test("removes the temporary ZIP upload when extraction fails", async () => {
  let capturedPath = null;
  const failure = new Error("extraction failed");
  const service = createRepositoryArchiveUnderstandingService({
    zipExtractionUtility: {
      async extract({ archivePath }) {
        capturedPath = archivePath;
        throw failure;
      },
    },
    contentReader: { async read() { return {}; } },
  });

  await assert.rejects(
    service.understandBuffer({ bytes: Buffer.from("ZIP-DATA") }),
    (error) => error === failure,
  );
  await assert.rejects(fs.stat(capturedPath), { code: "ENOENT" });
});

test("rejects empty or non-Buffer archive uploads", async () => {
  const { service } = createHarness();
  await assert.rejects(service.understandBuffer({ bytes: "not-a-buffer" }), /non-empty ZIP Buffer/);
  await assert.rejects(service.understandBuffer({ bytes: Buffer.alloc(0) }), /non-empty ZIP Buffer/);
});
