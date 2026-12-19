import assert from "node:assert/strict";
import test from "node:test";
import { GOOGLE_GEMINI_TASK_UTILITIES, buildGoogleGeminiTaskRequest, createGoogleGeminiTaskUtilityService, listGoogleGeminiTaskUtilities } from "./googleGeminiTaskUtilities.js";
const verifiedModels = ["gemini-robotics-er-2-preview","gemini-3-6-flash","gemini-3-1-flash-lite","gemini-3-1-flash-tts","gemma-4-26b","gemma-4-31b","gemini-3-flash","gemini-2-5-flash-tts","gemini-embedding-2"];
test("registers utilities only for the nine probe-passed models", () => {
  assert.deepEqual(Object.keys(GOOGLE_GEMINI_TASK_UTILITIES).sort(), [...verifiedModels].sort());
  for (const key of verifiedModels) assert.ok(listGoogleGeminiTaskUtilities(key).length > 0);
  for (const key of ["gemini-2-5-flash-lite","gemini-4-live","lyria-realtime"]) assert.equal(listGoogleGeminiTaskUtilities(key).length, 0);
});
test("generation models expose common tasks with model-specific metadata", () => {
  for (const key of ["gemini-3-6-flash","gemini-3-1-flash-lite","gemini-3-flash","gemma-4-26b","gemma-4-31b"]) {
    const tasks = listGoogleGeminiTaskUtilities(key);
    assert.ok(tasks.some((task) => task.id === "summarize"));
    assert.ok(tasks.some((task) => task.id === "code_generate"));
    assert.ok(tasks.every((task) => task.modelKey === key && task.providerId === "google-gemini"));
  }
});
test("robotics model includes robotics-specific tasks", () => {
  const tasks = listGoogleGeminiTaskUtilities("gemini-robotics-er-2-preview");
  assert.ok(tasks.some((task) => task.id === "spatial_reasoning"));
  assert.ok(tasks.some((task) => task.id === "robotics_task_plan"));
});
test("TTS and embedding models expose only matching utility families", () => {
  assert.deepEqual(listGoogleGeminiTaskUtilities("gemini-3-1-flash-tts").map((task) => task.id), ["text_to_speech","spoken_content"]);
  assert.deepEqual(listGoogleGeminiTaskUtilities("gemini-2-5-flash-tts").map((task) => task.id), ["text_to_speech","spoken_content"]);
  assert.deepEqual(listGoogleGeminiTaskUtilities("gemini-embedding-2").map((task) => task.id), ["text_embedding","multimodal_embedding","embedding_batch"]);
});
test("builds generation request with task instruction and caller contents", () => {
  const request = buildGoogleGeminiTaskRequest({ modelKey: "gemini-3-6-flash", taskId: "summarize", input: "Long report", generationConfig: { maxOutputTokens: 300 } });
  assert.equal(request.contents[0].parts[0].text, "Summarize supplied content while preserving key facts and caveats.");
  assert.equal(request.contents[0].parts[1].text, "Long report");
  assert.equal(request.generationConfig.maxOutputTokens, 300);
});
test("preserves caller-provided multimodal parts without asserting file parsing", () => {
  const parts = [{ text: "Describe this image" }, { inlineData: { mimeType: "image/png", data: "aGVsbG8=" } }];
  const request = buildGoogleGeminiTaskRequest({ modelKey: "gemini-3-6-flash", taskId: "answer", contents: parts });
  assert.deepEqual(request.contents[0].parts.slice(1), parts);
});
test("builds TTS and text or multimodal embedding requests for dedicated capabilities", () => {
  assert.equal(buildGoogleGeminiTaskRequest({ modelKey: "gemini-3-1-flash-tts", taskId: "text_to_speech", input: "Hello" }).input, "Hello");
  assert.equal(buildGoogleGeminiTaskRequest({ modelKey: "gemini-embedding-2", taskId: "text_embedding", input: "Aether" }).capability, "embeddings");
  const parts = [{ text: "Describe this image" }, { inlineData: { mimeType: "image/png", data: "aGVsbG8=" } }];
  assert.deepEqual(buildGoogleGeminiTaskRequest({ modelKey: "gemini-embedding-2", taskId: "multimodal_embedding", contents: parts }).contents, parts);
});
test("rejects unknown models, task IDs and invalid payload combinations", () => {
  assert.throws(() => buildGoogleGeminiTaskRequest({ modelKey: "gemini-4-live", taskId: "answer", input: "x" }), /Unknown Google Gemini task utility/);
  assert.throws(() => buildGoogleGeminiTaskRequest({ modelKey: "gemini-3-6-flash", taskId: "answer", input: "" }), /must not be empty/);
  assert.throws(() => buildGoogleGeminiTaskRequest({ modelKey: "gemini-3-6-flash", taskId: "answer", input: "x", contents: [] }), /either input or contents/);
  assert.throws(() => buildGoogleGeminiTaskRequest({ modelKey: "gemini-3-1-flash-tts", taskId: "text_to_speech", input: " " }), /non-empty string/);
});
test("executes generation, TTS and embedding through matching setup methods", async () => {
  let called;
  const generation = createGoogleGeminiTaskUtilityService({ modelKey: "gemini-3-6-flash", modelSetup: { generateContent: async (request) => { called = ["generateContent", request]; return { text: "summary" }; } } });
  const result = await generation.execute({ taskId: "summarize", input: "Report" });
  assert.equal(called[0], "generateContent");
  assert.equal(result.text, "summary");
  const tts = createGoogleGeminiTaskUtilityService({ modelKey: "gemini-3-1-flash-tts", modelSetup: { generateSpeech: async (request) => { called = ["generateSpeech", request]; return { candidates: [] }; } } });
  await tts.execute({ taskId: "text_to_speech", input: "Hello", voiceName: "Kore" });
  assert.equal(called[0], "generateSpeech");
  assert.equal(called[1].voiceName, "Kore");
  const embedding = createGoogleGeminiTaskUtilityService({ modelKey: "gemini-embedding-2", modelSetup: { embedContent: async (request) => { called = ["embedContent", request]; return { embeddings: [{ values: [0.1,0.2] }] }; } } });
  const embedded = await embedding.execute({ taskId: "text_embedding", input: "Aether" });
  assert.equal(called[0], "embedContent");
  assert.deepEqual(embedded.embeddings, [{ values: [0.1,0.2] }]);
});
test("requires the matching model setup method", () => {
  assert.throws(() => createGoogleGeminiTaskUtilityService({ modelKey: "gemini-3-6-flash", modelSetup: {} }), /generateContent/);
  assert.throws(() => createGoogleGeminiTaskUtilityService({ modelKey: "gemini-3-1-flash-tts", modelSetup: {} }), /generateSpeech/);
  assert.throws(() => createGoogleGeminiTaskUtilityService({ modelKey: "gemini-embedding-2", modelSetup: {} }), /embedContent/);
});
