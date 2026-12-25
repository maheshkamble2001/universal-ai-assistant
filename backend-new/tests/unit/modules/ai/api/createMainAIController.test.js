import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { createMainAIController } from "../../../../../src/modules/ai/api/createMainAIController.js";
import { createStorageFileReference } from "../../../../../src/modules/storage/application/storageFileReference.js";

function testCrc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createStoredZip(entries) {
  const localParts = [], centralParts = [];
  let localOffset = 0;
  for (const [name, content] of entries) {
    const nameBytes = Buffer.from(name), data = Buffer.from(content);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6); local.writeUInt16LE(0, 8);
    local.writeUInt32LE(testCrc32(data), 14); local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBytes.length, 26);
    localParts.push(local, nameBytes, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6); central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10); central.writeUInt32LE(testCrc32(data), 16);
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28); central.writeUInt32LE(localOffset, 42);
    centralParts.push(central, nameBytes);
    localOffset += local.length + nameBytes.length + data.length;
  }
  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function createTar(entries) {
  const blocks = [];
  for (const [name, content, entryType = "0"] of entries) {
    const data = Buffer.from(content), header = Buffer.alloc(512);
    header.write(name, 0, 100, "utf8");
    header.write("0000644\0", 100, 8, "ascii");
    header.write("0000000\0", 108, 8, "ascii");
    header.write("0000000\0", 116, 8, "ascii");
    header.write(data.length.toString(8).padStart(11, "0") + "\0", 124, 12, "ascii");
    header.write("00000000000\0", 136, 12, "ascii");
    header.fill(32, 148, 156);
    header[156] = entryType.charCodeAt(0);
    header.write("ustar\0", 257, 6, "ascii");
    header.write("00", 263, 2, "ascii");
    let checksum = 0;
    for (const byte of header) checksum += byte;
    header.write(checksum.toString(8).padStart(6, "0") + "\0 ", 148, 8, "ascii");
    blocks.push(header, data);
    const padding = (512 - (data.length % 512)) % 512;
    if (padding) blocks.push(Buffer.alloc(padding));
  }
  blocks.push(Buffer.alloc(1024));
  return Buffer.concat(blocks);
}

function responseRecorder() {
  return { statusCode: null, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; }, once() { return this; } };
}

test("returns Main AI status without secret fields", async () => {
  const controller = createMainAIController({ mainAIService: { getStatus: () => ({ provider: "Anthropic Claude", model: "claude-haiku-5-5", configured: true }), generate: async () => ({}) } });
  const res = responseRecorder();
  await controller.status({}, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.configured, true);
});

test("transcribes voice input using the requested language preference without generating a chat reply", async () => {
  let transcriptionInput;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async () => { throw new Error("Voice dictation must not invoke chat generation."); },
      transcribeAudio: async (input) => {
        transcriptionInput = input;
        return { transcript: "नमस्कार, कसे आहात?", provider: "Groq", model: "whisper-large-v3" };
      },
    },
  });
  const wav = Buffer.alloc(12);
  wav.write("RIFF", 0, "ascii");
  wav.write("WAVE", 8, "ascii");
  const res = responseRecorder();

  await controller.transcribeAudio({
    auth: { userId: 42 },
    requestId: "req-voice-dictation",
    body: {
      audio: { fileName: "voice-input.wav", dataUrl: `data:audio/wav;base64,${wav.toString("base64")}` },
      responseLanguage: "auto",
    },
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.transcript, "नमस्कार, कसे आहात?");
  assert.equal(transcriptionInput.responseLanguage, "auto");
  assert.equal(transcriptionInput.mimeType, "audio/wav");
  assert.equal(transcriptionInput.fileName, "voice-input.wav");
});

test("rejects unsupported voice transcription language preferences", async () => {
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}), transcribeAudio: async () => ({ transcript: "ignored" }) },
  });
  const res = responseRecorder();
  await controller.transcribeAudio({ body: { responseLanguage: "fr" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "CHAT_LANGUAGE_INVALID");
});

test("returns generated chat response", async () => {
  const controller = createMainAIController({ mainAIService: { getStatus: () => ({}), generate: async (input) => ({ provider: "Anthropic Claude", reply: `Echo: ${input.message}` }) } });
  const res = responseRecorder();
  await controller.chat({ body: { message: "Hello", responseLanguage: "en" }, requestId: "req-1" }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.reply, "Echo: Hello");
});

test("resolves provider-backed Chat attachment references before AI processing", async () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8WQAAAAASUVORK5CYII=", "base64");
  const fileId = createStorageFileReference("supabase-storage", "users/42/images/original/pixel.png");
  let generatedInput;
  const controller = createMainAIController({
    providerManager: {
      getFile: async ({ key }, providerId) => {
        assert.equal(providerId, "supabase-storage");
        assert.equal(key, "users/42/images/original/pixel.png");
        return { body: png, contentType: "image/png" };
      },
    },
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { generatedInput = input; return { reply: "Image received" }; },
    },
  });
  const res = responseRecorder();
  await controller.chat({
    auth: { userId: 42, roleId: 2 },
    body: {
      message: "Describe this image",
      storageAttachments: [{ id: fileId, fileName: "pixel.png", inputField: "images", inputIndex: 0 }],
    },
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.reply, "Image received");
  assert.equal(generatedInput.images.length, 1);
  assert.equal(generatedInput.images[0].mimeType, "image/png");
  assert.equal(generatedInput.images[0].data, png.toString("base64"));
});

test("returns safe provider failure details", async () => {
  const controller = createMainAIController({ mainAIService: { getStatus: () => ({}), generate: async () => { throw Object.assign(new Error("Provider access denied."), { code: "AI_PROVIDER_ACCESS_DENIED", statusCode: 502 }); } } });
  const res = responseRecorder();
  await controller.chat({ body: { message: "Hello" }, requestId: "req-2" }, res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.code, "AI_PROVIDER_ACCESS_DENIED");
  assert.equal(res.body.requestId, "req-2");
});


test("forwards Main AI routing mode, output token budget, and thinking level", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { providerId: "deepseek", reply: "Routed response" }; },
    },
  });
  const res = responseRecorder();
  await controller.chat({ body: {
    message: "Debug this code",
    responseLanguage: "en",
    mode: "auto",
    maxOutputTokens: 900,
    thinkingLevel: "high",
  } }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(received.mode, "auto");
  assert.equal(received.maxOutputTokens, 900);
  assert.equal(received.thinkingLevel, "high");
});


test("routes authenticated chat requests through Chat AI utility service when configured", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async () => { throw new Error("Legacy Main AI path should not be used."); },
    },
    chatAIUtilityService: {
      execute: async (input) => {
        received = input;
        return {
          utility: { key: "intent-understanding", scope: "CHAT" },
          result: { reply: "Dynamic Chat AI response", provider: "Anthropic Claude", model: "claude-haiku-5-5" },
        };
      },
    },
  });
  const res = responseRecorder();
  await controller.chat({
    auth: { userId: 42, roleId: 2 },
    body: {
      message: "Hello",
      responseLanguage: "mr",
      conversationMessages: [{ role: "user", content: "Previous context" }],
    },
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.reply, "Dynamic Chat AI response");
  assert.equal(received.utilityKey, "intent-understanding");
  assert.equal(received.actor.userId, 42);
  assert.equal(received.input, "Hello");
  assert.equal(received.responseLanguage, "mr");
  assert.deepEqual(received.conversationMessages, [{ role: "user", content: "Previous context" }]);
});


test("applies the authenticated AI Profile and persists the completed chat turn", async () => {
  let utilityInput;
  let persisted;
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}) },
    chatAIUtilityService: {
      execute: async (input) => {
        utilityInput = input;
        return { result: { reply: "Profile response", provider: "Anthropic", model: "claude-haiku" } };
      },
    },
    chatDataService: {
      beginTurn: async () => ({ id: 101 }),
      getConversation: async () => ({ conversation: { profile_id: 4 }, messages: [] }),
      getProfile: async (userId, profileId) => ({
        id: profileId, provider_slug: "anthropic", model: "claude-haiku",
        system_instructions: "Be concise.",
      }),
      completeTurn: async (input) => { persisted = input; },
    },
  });
  const res = responseRecorder();
  await controller.chat({
    auth: { userId: 7, roleId: 2 },
    body: { message: "Hello", profileId: 4, conversationId: 9, conversationMessages: [] },
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(utilityInput.profileInstructions, "Be concise.");
  assert.equal(utilityInput.preferredProviderId, "anthropic");
  assert.equal(utilityInput.preferredModelKey, "claude-haiku");
  assert.equal(persisted.userId, 7);
  assert.equal(persisted.conversationId, 9);
  assert.equal(persisted.assistant.reply, "Profile response");
});

test("extracts additional Markdown text and RTF documents without changing existing document handling", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { reply: "Documents analyzed" }; },
    },
  });
  const markdown = Buffer.from("# Release Notes\nNew input support").toString("base64");
  const yaml = Buffer.from("name: Assistant\nversion: 1").toString("base64");
  const sql = Buffer.from("SELECT id, name FROM users;").toString("base64");
  const latex = Buffer.from("\\section{Overview}\nChat input support").toString("base64");
  const rtf = Buffer.from("{\\rtf1\\ansi Hello\\par World}", "latin1").toString("base64");
  const res = responseRecorder();

  await controller.chat({
    body: {
      message: "Summarize these files",
      documents: [
        { fileName: "README.md", dataUrl: `data:text/markdown;base64,${markdown}` },
        { fileName: "config.yaml", dataUrl: `data:application/yaml;base64,${yaml}` },
        { fileName: "query.sql", dataUrl: `data:application/x-sql;base64,${sql}` },
        { fileName: "overview.tex", dataUrl: `data:application/octet-stream;base64,${latex}` },
        { fileName: "notes.rtf", dataUrl: `data:application/rtf;base64,${rtf}` },
      ],
    },
    requestId: "req-document-expansion",
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(received.documents.length, 5);
  assert.match(received.documents[0].text, /Release Notes/);
  assert.match(received.documents.find((item) => item.fileName === "config.yaml").text, /name: Assistant/);
  assert.match(received.documents.find((item) => item.fileName === "query.sql").text, /SELECT id, name FROM users/);
  assert.match(received.documents.find((item) => item.fileName === "overview.tex").text, /\\section\{Overview\}/);
  assert.match(received.documents.find((item) => item.fileName === "notes.rtf").text, /Hello\s+World/);
});
test("extracts LOG files sent with the browser text MIME type", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { reply: "Log analyzed" }; },
    },
  });
  const log = Buffer.from("Server started successfully").toString("base64");
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Analyze this log",
      documents: [{ fileName: "server.log", dataUrl: `data:text/x-log;base64,${log}` }],
    },
    requestId: "req-log-document",
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.match(received.documents[0].text, /Server started successfully/);
});

test("extracts OpenDocument text and spreadsheet content", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { reply: "OpenDocument files analyzed" }; },
    },
  });
  const odt = createStoredZip([
    ["mimetype", "application/vnd.oasis.opendocument.text"],
    ["content.xml", '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:text><text:h>Document heading</text:h><text:p>ODT paragraph</text:p></office:text></office:body></office:document-content>'],
  ]);
  const ods = createStoredZip([
    ["mimetype", "application/vnd.oasis.opendocument.spreadsheet"],
    ["content.xml", '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:spreadsheet><table:table><table:table-row><table:table-cell><text:p>Name</text:p></table:table-cell><table:table-cell><text:p>Role</text:p></table:table-cell></table:table-row><table:table-row><table:table-cell><text:p>Mahesh</text:p></table:table-cell><table:table-cell><text:p>Developer</text:p></table:table-cell></table:table-row></table:table></office:spreadsheet></office:body></office:document-content>'],
  ]);
  const res = responseRecorder();

  await controller.chat({
    body: {
      message: "Read these OpenDocument files",
      documents: [{ fileName: "notes.odt", dataUrl: `data:application/vnd.oasis.opendocument.text;base64,${odt.toString("base64")}` }],
      spreadsheets: [{ fileName: "people.ods", dataUrl: `data:application/vnd.oasis.opendocument.spreadsheet;base64,${ods.toString("base64")}` }],
    },
    requestId: "req-opendocument",
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.match(received.documents.find((item) => item.fileName === "notes.odt").text, /Document heading/);
  assert.match(received.documents.find((item) => item.fileName === "people.ods").text, /Mahesh\s+Developer/);
});
test("preserves relative paths for source files uploaded from a project folder", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { reply: "Folder analyzed" }; },
    },
  });
  const source = Buffer.from("export const total = (a, b) => a + b;").toString("base64");
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Review this folder",
      developerFiles: [{
        fileName: "math.js",
        relativePath: "src/utils/math.js",
        dataUrl: `data:application/octet-stream;base64,${source}`,
      }],
    },
    requestId: "req-developer-folder",
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const file = received.documents.find((item) => item.inputType === "developer_file");
  assert.equal(file.fileName, "src/utils/math.js");
  assert.match(file.text, /total = \(a, b\)/);
});

test("extracts safe ZIP developer project archives and excludes secrets", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { reply: "ZIP analyzed" }; },
    },
  });
  const zip = createStoredZip([
    ["project/src/index.js", "export const answer = 42;"],
    ["project/.env", "SECRET=do-not-send"],
    ["project/node_modules/pkg/index.js", "ignored dependency"],
  ]);
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Analyze this ZIP project",
      developerProjects: [{ fileName: "project.zip", dataUrl: `data:application/zip;base64,${zip.toString("base64")}` }],
    },
    requestId: "req-project-zip",
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const archive = received.documents.find((item) => item.fileName === "project.zip");
  assert.match(archive.text, /project\/src\/index\.js/);
  assert.match(archive.text, /export const answer = 42/);
  assert.doesNotMatch(archive.text, /SECRET=do-not-send|ignored dependency/);
});

test("rejects ZIP entries with an invalid CRC32 checksum", async () => {
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async () => ({ reply: "Should not reach the model" }),
    },
  });
  const zip = createStoredZip([["project/src/index.js", "export const answer = 42;"]]);
  const centralOffset = zip.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  assert.notEqual(centralOffset, -1);
  zip.writeUInt32LE((zip.readUInt32LE(centralOffset + 16) ^ 1) >>> 0, centralOffset + 16);
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Analyze this ZIP project",
      developerProjects: [{ fileName: "project.zip", dataUrl: `data:application/zip;base64,${zip.toString("base64")}` }],
    },
    requestId: "req-project-zip-crc-invalid",
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "CHAT_DEVELOPER_ZIP_CHECKSUM_INVALID");
});

test("rejects ZIP archives whose local and central file names disagree", async () => {
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async () => ({ reply: "Should not reach the model" }),
    },
  });
  const zip = createStoredZip([["project/src/index.js", "export const answer = 42;"]]);
  zip[30] = "x".charCodeAt(0);
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Analyze this ZIP project",
      developerProjects: [{ fileName: "project.zip", dataUrl: `data:application/zip;base64,${zip.toString("base64")}` }],
    },
    requestId: "req-project-zip-header-mismatch",
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "CHAT_DEVELOPER_ZIP_HEADER_MISMATCH");
});

test("rejects TAR archives with invalid header checksums", async () => {
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async () => ({ reply: "Should not reach the model" }),
    },
  });
  const tar = createTar([["project/src/index.js", "export const answer = 42;"]]);
  tar[0] ^= 1;
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Analyze this TAR project",
      developerProjects: [{ fileName: "project.tar", dataUrl: `data:application/x-tar;base64,${tar.toString("base64")}` }],
    },
    requestId: "req-project-tar-checksum-invalid",
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "CHAT_DEVELOPER_TAR_CHECKSUM_INVALID");
});

test("excludes TAR symbolic links from extracted developer project files", async () => {
  let generatedInput;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { generatedInput = input; return { reply: "Analyzed" }; },
    },
  });
  const tar = createTar([
    ["src/index.js", "export const safe = true;"],
    ["src/secret-link.js", "../.env", "2"],
    ["src/secret-hardlink.js", "../.env", "1"],
  ]);
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Analyze this TAR project",
      developerProjects: [{ fileName: "project.tar", dataUrl: `data:application/x-tar;base64,${tar.toString("base64")}` }],
    },
    requestId: "req-project-tar-symlink",
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.match(JSON.stringify(generatedInput), /export const safe = true/);
  assert.doesNotMatch(JSON.stringify(generatedInput), /secret-(?:link|hardlink)\.js|\.env/);
});

test("rejects TAR archives containing Windows drive-qualified paths", async () => {
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async () => ({ reply: "Should not reach the model" }),
    },
  });
  const tar = createTar([["C:\\outside.js", "export const unsafe = true;"]]);
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Analyze this TAR project",
      developerProjects: [{ fileName: "project.tar", dataUrl: `data:application/x-tar;base64,${tar.toString("base64")}` }],
    },
    requestId: "req-project-tar-windows-path",
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "CHAT_DEVELOPER_TAR_PATH_INVALID");
});

test("rejects TAR project archives containing parent-directory traversal paths", async () => {
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async () => ({ reply: "Should not reach the model" }),
    },
  });
  const tar = createTar([["../outside.js", "export const unsafe = true;"]]);
  const res = responseRecorder();
  await controller.chat({
    body: {
      message: "Analyze this TAR project",
      developerProjects: [{ fileName: "project.tar", dataUrl: `data:application/x-tar;base64,${tar.toString("base64")}` }],
    },
    requestId: "req-project-tar-traversal",
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "CHAT_DEVELOPER_TAR_PATH_INVALID");
});

test("extracts safe TAR and TAR.GZ developer project archives", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { reply: "Archive analyzed" }; },
    },
  });
  const tar = createTar([
    ["project/src/index.js", "export const answer = 42;"],
    ["project/.env", "SECRET=do-not-send"],
    ["project/node_modules/pkg/index.js", "ignored dependency"],
  ]);
  const res = responseRecorder();

  await controller.chat({
    body: {
      message: "Analyze this project archive",
      developerProjects: [{ fileName: "project.tar.gz", dataUrl: `data:application/gzip;base64,${gzipSync(tar).toString("base64")}` }],
    },
    requestId: "req-project-tar",
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const archive = received.documents.find((item) => item.fileName === "project.tar.gz");
  assert.match(archive.text, /project\/src\/index\.js/);
  assert.match(archive.text, /export const answer = 42/);
  assert.doesNotMatch(archive.text, /SECRET=do-not-send|ignored dependency/);
});

test("extracts HTML documents and records parser-provided title metadata", async () => {
  let generatedInput;
  const auditEvents = [];
  const controller = createMainAIController({
    activityService: { record: async (event) => { auditEvents.push(event); } },
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { generatedInput = input; return { reply: "HTML analyzed" }; },
    },
  });
  const html = '<!doctype html><html><head><title>Project Overview</title><meta name="description" content="A short project summary"></head><body><main><p>Visible page content.</p></main></body></html>';
  const res = responseRecorder();

  await controller.chat({
    body: {
      message: "Summarize this page",
      htmlDocuments: [{
        fileName: "project-overview.html",
        dataUrl: "data:text/html;base64," + Buffer.from(html).toString("base64"),
      }],
    },
    requestId: "req-html-parser-metadata",
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.reply, "HTML analyzed");
  const document = generatedInput.documents.find((item) => item.fileName === "project-overview.html");
  assert.match(document.text, /Title: Project Overview/);
  assert.match(document.text, /Description: A short project summary/);
  assert.match(document.text, /Visible page content/);
  const extractedEvent = auditEvents.find((event) => event.action === "ai.chat.html_document.extracted");
  assert.equal(extractedEvent.details.titlePresent, true);
  assert.equal(extractedEvent.details.descriptionPresent, true);
});

test("analyzes an inline video before passing its text report to Main AI", async () => {
  const videoBytes = Buffer.from("0000ftypisom0000video-payload");
  const videoData = videoBytes.toString("base64");
  let analyzedVideo;
  let generatedInput;
  const auditEvents = [];
  const controller = createMainAIController({
    activityService: { record: async (event) => { auditEvents.push(event); } },
    mainAIService: {
      getStatus: () => ({}),
      analyzeVideo: async (input) => {
        analyzedVideo = input;
        return { analysis: "00:00 — A person enters the room.", provider: "Google Gemini", model: "gemini-2.5-flash" };
      },
      generate: async (input) => { generatedInput = input; return { reply: "The video shows a person entering the room." }; },
    },
  });
  const res = responseRecorder();

  await controller.chat({
    body: {
      message: "Summarize this video",
      responseLanguage: "en",
      video: { fileName: "scene.mp4", dataUrl: `data:video/mp4;base64,${videoData}` },
    },
    requestId: "req-inline-video",
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.deepEqual(analyzedVideo, { data: videoData, mimeType: "video/mp4", responseLanguage: "en" });
  const videoDocument = generatedInput.documents.find((item) => item.inputType === "video_analysis");
  assert.equal(videoDocument.fileName, "scene.mp4");
  assert.equal(videoDocument.text, "00:00 — A person enters the room.");
  assert.equal(auditEvents.some((event) => event.action === "ai.chat.video.analysis_extracted" && event.details.model === "gemini-2.5-flash"), true);
});

test("resolves a Storage-backed video reference before Gemini video analysis", async () => {
  const videoBytes = Buffer.from("0000ftypisom0000stored-video");
  const fileId = createStorageFileReference("supabase-storage", "users/42/videos/original/scene.mp4");
  let analyzedVideo;
  const controller = createMainAIController({
    providerManager: {
      getFile: async ({ key }, providerId) => {
        assert.equal(providerId, "supabase-storage");
        assert.equal(key, "users/42/videos/original/scene.mp4");
        return { body: videoBytes, contentType: "video/mp4" };
      },
    },
    mainAIService: {
      getStatus: () => ({}),
      analyzeVideo: async (input) => {
        analyzedVideo = input;
        return { analysis: "A vehicle moves along the road.", provider: "Google Gemini", model: "gemini-2.5-flash" };
      },
      generate: async () => ({ reply: "A vehicle moves along the road." }),
    },
  });
  const res = responseRecorder();

  await controller.chat({
    auth: { userId: 42, roleId: 2 },
    body: {
      message: "Describe this stored video",
      storageAttachments: [{ id: fileId, fileName: "scene.mp4", inputField: "video" }],
    },
    requestId: "req-storage-video",
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.deepEqual(analyzedVideo, {
    data: videoBytes.toString("base64"),
    mimeType: "video/mp4",
    responseLanguage: "auto",
  });
});

test("routes ZIP chat uploads through the repository understanding service", async () => {
  let generatedInput;
  let understood;
  const controller = createMainAIController({
    repositoryArchiveUnderstandingService: {
      understandBuffer: async ({ bytes, fileName }) => {
        understood = { bytes, fileName };
        return {
          archive: { totalExtractedBytes: 128 },
          repository: {
            text: "PROJECT FILE TREE\\nsrc/index.js\\npackage.json\\n\\nPROJECT CONTENT\\nexport const answer = 42;",
            fileTree: ["src/index.js", "package.json"],
            summary: { includedFiles: 2, skippedFiles: 1, discoveredFiles: 3 },
          },
        };
      },
    },
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { generatedInput = input; return { reply: "Repository understood" }; },
    },
  });
  const zip = createStoredZip([["project/src/index.js", "export const answer = 42;"]]);
  const res = responseRecorder();

  await controller.chat({
    body: {
      message: "Explain this repository",
      developerProjects: [{ fileName: "project.zip", dataUrl: `data:application/zip;base64,${zip.toString("base64")}` }],
    },
    requestId: "req-repository-understanding",
  }, res);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(understood.fileName, "project.zip");
  assert.deepEqual(understood.bytes, zip);
  const archive = generatedInput.documents.find((item) => item.fileName === "project.zip");
  assert.match(archive.text, /export const answer = 42/);
  assert.deepEqual(archive.fileTree, ["src/index.js", "package.json"]);
  assert.equal(archive.repositorySummary.includedFiles, 2);
});


test("lists branches for an explicitly selected GitHub repository", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}) },
    githubRepositoryRuntime: {
      enabled: true,
      listBranches: async (input) => {
        received = input;
        return {
          branches: [{ name: "main", commitSha: "main-sha", protected: true }, { name: "feature/reader", commitSha: "feature-sha", protected: false }],
          page: input.page,
          perPage: input.perPage,
          hasNextPage: false,
        };
      },
    },
  });
  const res = responseRecorder();
  await controller.listGitHubRepositoryBranches({
    auth: { userId: 42 },
    requestId: "github-branches-1",
    query: { owner: "acme", repo: "widget", page: "2", perPage: "50" },
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.deepEqual(received, { owner: "acme", repo: "widget", page: 2, perPage: 50 });
  assert.deepEqual(res.body.data.branches.map((branch) => branch.name), ["main", "feature/reader"]);
  assert.equal(res.body.data.page, 2);
  assert.equal(res.body.data.perPage, 50);
  assert.equal(res.body.data.hasNextPage, false);
});

test("reads an explicitly selected GitHub repository through the injected read-only runtime", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}) },
    githubRepositoryRuntime: {
      enabled: true,
      readRepository: async (input) => {
        received = input;
        return {
          repository: { full_name: "acme/widget" },
          ref: "main",
          summary: { includedFiles: 1, skippedFiles: 2 },
          files: [{ path: "README.md", text: "Project overview" }],
          text: "GITHUB REPOSITORY: acme/widget",
        };
      },
    },
  });
  const res = responseRecorder();
  await controller.readGitHubRepository({
    auth: { userId: 42 },
    requestId: "github-read-1",
    body: { owner: "acme", repo: "widget", ref: "main", path: "src" },
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(received.owner, "acme");
  assert.equal(received.repo, "widget");
  assert.equal(received.ref, "main");
  assert.equal(received.path, "src");
  assert.equal(res.body.data.repository.full_name, "acme/widget");
});

test("does not expose GitHub repository reading when the runtime is disabled", async () => {
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}) },
  });
  const res = responseRecorder();
  await controller.readGitHubRepository({ body: {} }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, "GITHUB_REPOSITORY_UNAVAILABLE");
});

test("requires a repository owner and name before invoking GitHub runtime", async () => {
  let called = false;
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}) },
    githubRepositoryRuntime: { enabled: true, readRepository: async () => { called = true; return {}; } },
  });
  const res = responseRecorder();
  await controller.readGitHubRepository({ body: { owner: "acme" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "GITHUB_REPOSITORY_SELECTOR_REQUIRED");
  assert.equal(called, false);
});

test("lists repositories available to configured GitHub App installations", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}) },
    githubRepositoryRuntime: {
      enabled: true,
      listRepositories: async (input) => {
        received = input;
        return {
          repositories: [{ id: 1, fullName: "acme/widget", owner: "acme", name: "widget", defaultBranch: "main" }],
          page: input.page, perPage: input.perPage, hasNextPage: false,
        };
      },
    },
  });
  const res = responseRecorder();
  await controller.listGitHubRepositories({
    auth: { userId: 42 }, requestId: "github-repositories-1",
    query: { page: "2", perPage: "25" },
  }, res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.deepEqual(received, { page: 2, perPage: 25 });
  assert.equal(res.body.data.repositories[0].fullName, "acme/widget");
  assert.equal(res.body.data.hasNextPage, false);
});

test("validates repository listing pagination before invoking GitHub runtime", async () => {
  let called = false;
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}) },
    githubRepositoryRuntime: { enabled: true, listRepositories: async () => { called = true; return {}; } },
  });
  const res = responseRecorder();
  await controller.listGitHubRepositories({ query: { page: "0" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "GITHUB_REPOSITORY_PAGINATION_INVALID");
  assert.equal(called, false);
});
