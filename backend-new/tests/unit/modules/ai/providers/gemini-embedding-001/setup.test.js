import test from "node:test";
import assert from "node:assert/strict";
import {
  createGeminiEmbedding001Setup,
  GEMINI_EMBEDDING_001_MODEL_ID,
  GEMINI_EMBEDDING_001_DEFAULT_DIMENSIONS,
} from "../../../../../../src/modules/ai/providers/gemini-embedding-001/setup.js";

test("Gemini Embedding 001 has its own model-specific setup defaults", () => {
  assert.equal(GEMINI_EMBEDDING_001_MODEL_ID, "gemini-embedding-001");
  assert.equal(GEMINI_EMBEDDING_001_DEFAULT_DIMENSIONS, 3072);
  const setup = createGeminiEmbedding001Setup({ env: { GEMINI_API_KEY: "test-key" } });
  assert.deepEqual(setup.getStatus(), {
    provider: "Google Gemini",
    providerId: "google-gemini",
    model: "gemini-embedding-001",
    configured: true,
    outputDimensionality: 3072,
  });
});

test("model-specific setup respects explicit dimensions and model override", () => {
  const setup = createGeminiEmbedding001Setup({
    env: {
      GEMINI_API_KEY: "test-key",
      GEMINI_EMBEDDING_MODEL: "gemini-embedding-001",
      GEMINI_EMBEDDING_DIMENSIONS: "768",
    },
  });
  const status = setup.getStatus();
  assert.equal(status.model, "gemini-embedding-001");
  assert.equal(status.outputDimensionality, 768);
});

test("model-specific setup generates a retrieval vector", async () => {
  const setup = createGeminiEmbedding001Setup({
    env: { GEMINI_API_KEY: "test-key" },
    generateEmbedding: async ({ model, taskType, outputDimensionality }) => {
      assert.equal(model, "gemini-embedding-001");
      assert.equal(taskType, "RETRIEVAL_DOCUMENT");
      assert.equal(outputDimensionality, 3072);
      return { values: Array(3072).fill(0.01), dimensions: 3072 };
    },
  });
  const result = await setup.embedText({ text: "Universal AI Assistant knowledge content" });
  assert.equal(result.model, "gemini-embedding-001");
  assert.equal(result.dimensions, 3072);
  assert.equal(result.embedding.length, 3072);
});

test("model-specific setup uses the retrieval query task", async () => {
  let receivedTask;
  const setup = createGeminiEmbedding001Setup({
    env: { GEMINI_API_KEY: "test-key", GEMINI_EMBEDDING_DIMENSIONS: "3" },
    generateEmbedding: async ({ taskType }) => {
      receivedTask = taskType;
      return { values: [0.1, 0.2, 0.3], dimensions: 3 };
    },
  });
  await setup.embedText({ text: "find similar content", taskType: "RETRIEVAL_QUERY" });
  assert.equal(receivedTask, "RETRIEVAL_QUERY");
});
