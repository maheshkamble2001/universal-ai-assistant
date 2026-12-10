import test from "node:test";
import assert from "node:assert/strict";
import {
  createGeminiDecision1Setup,
  GEMINI_DECISION_1_MODEL_ID,
  GEMINI_DECISION_1_MAX_QUESTIONS,
} from "./setup.js";

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return payload;
    },
  };
}

const questions = {
  is_urgent: {
    type: "noul",
    instructions: "Is this issue urgent?",
  },
  department: {
    type: "choice",
    instructions: "Which department should handle this?",
    criteria: {
      billing: "Billing, invoices, and payments.",
      technical: "Software errors and technical support.",
    },
  },
  severity: {
    type: "score",
    instructions: "Rate the issue severity.",
    criteria: ["Low", "Medium", "High"],
  },
};

test("Gemini Decision 1 exposes model status and supported capabilities", () => {
  const setup = createGeminiDecision1Setup({
    env: { GEMINI_API_KEY: "test-key" },
  });

  assert.equal(GEMINI_DECISION_1_MODEL_ID, "gemini-decision-1");
  assert.equal(GEMINI_DECISION_1_MAX_QUESTIONS, 1000);
  assert.equal(setup.getStatus().model, "gemini-decision-1");
  assert.equal(setup.getStatus().configured, true);
  assert.deepEqual(setup.getStatus().capabilities, ["noul", "choice", "score"]);
});

test("Gemini Decision 1 reports missing API key without calling provider", async () => {
  let called = false;
  const setup = createGeminiDecision1Setup({
    env: {},
    fetchImpl: async () => {
      called = true;
      return jsonResponse({});
    },
  });

  assert.equal(setup.getStatus().configured, false);
  await assert.rejects(
    setup.decide({ input: "Check this", questions }),
    (error) => error.code === "GEMINI_API_KEY_MISSING" && error.statusCode === 503,
  );
  assert.equal(called, false);
});

test("Gemini Decision 1 sends one request containing all question types", async () => {
  let url;
  let options;
  const setup = createGeminiDecision1Setup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async (requestUrl, requestOptions) => {
      url = requestUrl;
      options = requestOptions;
      return jsonResponse({
        answers: {
          is_urgent: { type: "noul", noul: 0.98, confidence: 0.98 },
          department: { type: "choice", choice: "technical", confidence: 0.91, probabilities: { billing: 0.09, technical: 0.91 } },
          severity: { type: "score", score: 1.8, confidence: 0.88 },
        },
        usage: { total_input_tokens: 80, total_output_tokens: 0 },
      });
    },
  });

  const result = await setup.decide({ input: "The application returns HTTP 500.", questions });
  const body = JSON.parse(options.body);

  assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/decisions");
  assert.equal(options.method, "POST");
  assert.equal(options.headers["x-goog-api-key"], "test-key");
  assert.equal(body.model, "gemini-decision-1");
  assert.equal(Object.keys(body.questions).length, 3);
  assert.equal(body.questions.department.type, "choice");
  assert.equal(body.questions.severity.type, "score");
  assert.equal(result.answers.department.choice, "technical");
  assert.equal(result.usage.total_output_tokens, 0);
});

test("Gemini Decision 1 accepts multimodal content blocks", async () => {
  let sentInput;
  const input = [
    { type: "text", text: "Inspect this image for damage." },
    { type: "image", uri: "https://example.com/item.jpg", mime_type: "image/jpeg" },
  ];
  const setup = createGeminiDecision1Setup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async (_url, options) => {
      sentInput = JSON.parse(options.body).input;
      return jsonResponse({ answers: { damaged: { type: "noul", noul: 0.9, confidence: 0.9 } } });
    },
  });

  await setup.decide({
    input,
    questions: { damaged: { type: "noul", instructions: "Is the item damaged?" } },
  });
  assert.deepEqual(sentInput, input);
});

test("Gemini Decision 1 validates question types and criteria", async () => {
  const setup = createGeminiDecision1Setup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => {
      throw new Error("Provider must not be called for invalid questions.");
    },
  });

  await assert.rejects(
    setup.decide({ input: "Test", questions: { q: { type: "unknown", instructions: "Test?" } } }),
    (error) => error.code === "GEMINI_DECISION_INVALID_QUESTION",
  );
  await assert.rejects(
    setup.decide({
      input: "Test",
      questions: { q: { type: "choice", instructions: "Choose one", criteria: { only_one: "Only option" } } },
    }),
    (error) => error.code === "GEMINI_DECISION_INVALID_QUESTION",
  );
});

test("Gemini Decision 1 rejects more than 1000 questions", async () => {
  const manyQuestions = Object.fromEntries(
    Array.from({ length: 1001 }, (_, index) => [
      `q_${index}`,
      { type: "noul", instructions: "Is this true?" },
    ]),
  );
  const setup = createGeminiDecision1Setup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => {
      throw new Error("Provider must not be called for invalid question count.");
    },
  });

  await assert.rejects(
    setup.decide({ input: "Test", questions: manyQuestions }),
    (error) => error.code === "GEMINI_DECISION_INVALID_QUESTIONS",
  );
});

test("Gemini Decision 1 normalizes provider errors", async () => {
  const setup = createGeminiDecision1Setup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => jsonResponse({
      error: { status: "NOT_FOUND", message: "Model not found." },
    }, 404),
  });

  await assert.rejects(
    setup.decide({ input: "Test", questions }),
    (error) => error.statusCode === 404 && error.code === "NOT_FOUND",
  );
});

test("Gemini Decision 1 testConnection calls the Decisions API", async () => {
  const setup = createGeminiDecision1Setup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => jsonResponse({
      answers: {
        connection_test: { type: "noul", noul: 0.99, confidence: 0.99 },
      },
      usage: { total_input_tokens: 12, total_output_tokens: 0 },
    }),
  });

  const result = await setup.testConnection();
  assert.equal(result.connected, true);
  assert.equal(result.model, "gemini-decision-1");
  assert.equal(result.answers.connection_test.noul, 0.99);
});
