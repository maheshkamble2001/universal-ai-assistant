import test from "node:test";
import assert from "node:assert/strict";
import { processChatDeveloperProjects } from "../../../../../src/modules/ai/application/processChatDeveloperProjects.js";

const validInput = (overrides = {}) => ({
  typeValid: true, fileName: "project.zip", archiveType: "zip", mimeType: "application/zip",
  bytes: Buffer.from("archive"), isBase64Valid: true, signatureValid: true, ...overrides,
});
const extracted = { text: "PROJECT SOURCE", includedFiles: 2, skippedEntries: 1, expandedBytes: 40 };

test("extracts a ZIP project and preserves metadata, limits and lifecycle events", async () => {
  const events = [];
  const result = await processChatDeveloperProjects({
    rawDeveloperProjects: [{}], developerProjectsProvided: true, totalExtractedChars: 3,
    parseInput: () => validInput(), extractZip: () => extracted,
    recordEvent: async (...args) => events.push(args),
  });
  assert.equal(result.totalDeveloperProjectBytes, 7);
  assert.equal(result.totalExtractedChars, 17);
  assert.deepEqual(result.developerProjects[0], {
    fileName: "project.zip", mimeType: "application/zip", text: "PROJECT SOURCE",
    sizeBytes: 7, includedFiles: 2, skippedEntries: 1, expandedBytes: 40,
    inputType: "developer_project", archiveType: "zip",
  });
  assert.deepEqual(events.map(([action]) => action), [
    "ai.chat.developer_project.received", "ai.chat.developer_project.validated",
    "ai.chat.developer_project.extraction_started", "ai.chat.developer_project.extracted",
  ]);
});

test("routes TAR and TAR.GZ archives to the existing TAR extractor", async () => {
  const calls = [];
  const result = await processChatDeveloperProjects({
    rawDeveloperProjects: [{}],
    parseInput: () => validInput({ archiveType: "tar.gz", mimeType: "application/gzip" }),
    extractTar: (...args) => { calls.push(args); return extracted; },
  });
  assert.equal(result.developerProjects[0].archiveType, "tar.gz");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1], true);
});

test("rejects invalid count, unsupported archive types and signature mismatches", async () => {
  await assert.rejects(
    processChatDeveloperProjects({ rawDeveloperProjects: [], developerProjectsProvided: true }),
    (error) => error.code === "CHAT_DEVELOPER_PROJECT_COUNT_INVALID" && error.statusCode === 400,
  );
  await assert.rejects(
    processChatDeveloperProjects({ rawDeveloperProjects: [{}], parseInput: () => validInput({ typeValid: false }) }),
    (error) => error.code === "CHAT_DEVELOPER_PROJECT_TYPE_INVALID" && error.statusCode === 400,
  );
  await assert.rejects(
    processChatDeveloperProjects({ rawDeveloperProjects: [{}], parseInput: () => validInput({ signatureValid: false }) }),
    (error) => error.code === "CHAT_DEVELOPER_PROJECT_SIGNATURE_INVALID" && error.statusCode === 400,
  );
});

test("rejects malformed and oversized archive payloads with the existing size error", async () => {
  await assert.rejects(
    processChatDeveloperProjects({ rawDeveloperProjects: [{}], parseInput: () => validInput({ isBase64Valid: false }) }),
    (error) => error.code === "CHAT_DEVELOPER_PROJECT_TOO_LARGE" && error.statusCode === 413,
  );
  await assert.rejects(
    processChatDeveloperProjects({ rawDeveloperProjects: [{}], parseInput: () => validInput({ bytes: Buffer.alloc(15 * 1024 * 1024 + 1) }) }),
    (error) => error.code === "CHAT_DEVELOPER_PROJECT_TOO_LARGE" && error.statusCode === 413,
  );
});

test("enforces the shared extracted-character limit", async () => {
  await assert.rejects(
    processChatDeveloperProjects({
      rawDeveloperProjects: [{}], totalExtractedChars: 99_995,
      parseInput: () => validInput(), extractZip: () => ({ ...extracted, text: "123456" }),
    }),
    (error) => error.code === "CHAT_DEVELOPER_PROJECT_TEXT_TOO_LARGE" && error.statusCode === 413,
  );
});

test("preserves extractor failures and keeps audit failures best-effort", async () => {
  await assert.rejects(
    processChatDeveloperProjects({
      rawDeveloperProjects: [{}], parseInput: () => validInput(),
      extractZip: () => { throw Object.assign(new Error("ZIP checksum invalid"), { code: "CHAT_DEVELOPER_ZIP_CHECKSUM_INVALID" }); },
      recordEvent: async () => { throw new Error("audit unavailable"); },
    }),
    (error) => error.code === "CHAT_DEVELOPER_ZIP_CHECKSUM_INVALID" && error.message === "ZIP checksum invalid",
  );
});

test("uses the repository understanding service for ZIP files when configured", async () => {
  const calls = [];
  const result = await processChatDeveloperProjects({
    rawDeveloperProjects: [{}],
    developerProjectsProvided: true,
    parseInput: () => validInput(),
    extractZip: () => { throw new Error("Legacy ZIP parser must not be used."); },
    repositoryArchiveUnderstandingService: {
      understandBuffer: async ({ bytes, fileName }) => {
        calls.push({ bytes, fileName });
        return {
          archive: { totalExtractedBytes: 512 },
          repository: {
            text: "PROJECT FILE TREE\nsrc/index.js\n\nPROJECT CONTENT\nexport const ready = true;",
            fileTree: ["src/index.js", "package.json"],
            summary: { includedFiles: 2, skippedFiles: 1, discoveredFiles: 3 },
          },
        };
      },
    },
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].fileName, "project.zip");
  assert.equal(calls[0].bytes.toString(), "archive");
  assert.match(result.developerProjects[0].text, /export const ready = true/);
  assert.deepEqual(result.developerProjects[0].fileTree, ["src/index.js", "package.json"]);
  assert.equal(result.developerProjects[0].repositorySummary.includedFiles, 2);
  assert.equal(result.developerProjects[0].expandedBytes, 512);
});

test("keeps TAR and TAR.GZ on the existing TAR parser when repository ZIP service is configured", async () => {
  let tarCalls = 0;
  const result = await processChatDeveloperProjects({
    rawDeveloperProjects: [{}],
    parseInput: () => validInput({ archiveType: "tar", mimeType: "application/x-tar" }),
    extractTar: () => { tarCalls += 1; return extracted; },
    repositoryArchiveUnderstandingService: {
      understandBuffer: async () => { throw new Error("ZIP service must not handle TAR."); },
    },
  });
  assert.equal(tarCalls, 1);
  assert.equal(result.developerProjects[0].archiveType, "tar");
});
