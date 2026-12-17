import test from "node:test";
import assert from "node:assert/strict";
import { createIdeaGenerationAbility } from "../../../../../src/modules/ai/application/createIdeaGenerationAbility.js";

const sample = {
  summary: "Two distinct ways to improve learning access.",
  ideas: [
    {
      title: "Adaptive learning paths",
      description: "Create a learning path that adapts to a person's current skill level.",
      rationale: "A tailored sequence can reduce irrelevant material.",
      benefits: ["Relevant progression"],
      requirements: ["Skill assessment"],
      risks: ["Incorrect initial assessment"],
      nextSteps: ["Define a small skill rubric"],
      feasibility: "MEDIUM",
      novelty: "COMBINATIONAL",
      assumptions: ["A learner can provide baseline information"],
      confidence: 0.82
    },
    {
      title: "Peer knowledge circles",
      description: "Organize small groups to exchange practical knowledge.",
      rationale: "People can learn from one another's experience.",
      benefits: ["Shared experience"],
      requirements: ["Group coordination"],
      risks: ["Uneven participation"],
      nextSteps: ["Pilot one small group"],
      feasibility: "HIGH",
      novelty: "INCREMENTAL",
      assumptions: [],
      confidence: 0.76
    }
  ],
  comparisonNotes: ["The first is personalized; the second is collaborative."]
};

function createAbility(response = sample) {
  const calls = [];
  const ability = createIdeaGenerationAbility({
    mainAIService: {
      generate: async (request) => {
        calls.push(request);
        return { reply: JSON.stringify(response), providerId: "anthropic", model: "claude-haiku-5-5" };
      }
    }
  });
  return { ability, calls };
}

test("generates diverse structured ideas and preserves provider metadata", async () => {
  const { ability, calls } = createAbility();
  const result = await ability.generateIdeas({
    prompt: "How can people improve practical skills?",
    goal: "Make skill development more accessible",
    constraints: ["Keep the first pilot low-cost"],
    maxIdeas: 3,
    responseLanguage: "en"
  });
  assert.equal(result.generated, true);
  assert.equal(result.result.ideas.length, 2);
  assert.equal(result.result.ideas[0].title, "Adaptive learning paths");
  assert.equal(result.mainAI.providerId, "anthropic");
  assert.equal(calls[0].mode, "main");
  assert.equal(calls[0].maxOutputTokens <= 3600, true);
  assert.equal(result.governance.executed, false);
  assert.equal(result.governance.persisted, false);
});

test("supports Marathi response language and progress callbacks", async () => {
  const { ability, calls } = createAbility();
  const progress = [];
  await ability.generateIdeas({
    prompt: "नवीन शिक्षण पद्धती सुचवा",
    responseLanguage: "mr",
    onProgress: update => progress.push(update.progress)
  });
  assert.equal(calls[0].responseLanguage, "mr");
  assert.equal(progress.at(-1), 100);
});

test("rejects invalid request bounds before calling Main AI", async () => {
  const { ability, calls } = createAbility();
  await assert.rejects(() => ability.generateIdeas({ prompt: "Ideas", maxIdeas: 13 }), {
    code: "IDEA_GENERATION_INPUT_INVALID"
  });
  await assert.rejects(() => ability.generateIdeas({ prompt: "Ideas", constraints: Array(21).fill("x") }), {
    code: "IDEA_GENERATION_INPUT_INVALID"
  });
  assert.equal(calls.length, 0);
});

test("rejects malformed, duplicate or over-limit AI ideas", async () => {
  const duplicate = structuredClone(sample);
  duplicate.ideas[1].title = duplicate.ideas[0].title;
  const { ability } = createAbility(duplicate);
  await assert.rejects(() => ability.generateIdeas({ prompt: "Ideas" }), {
    code: "IDEA_GENERATION_RESPONSE_INVALID"
  });
  const tooMany = structuredClone(sample);
  tooMany.ideas = Array(6).fill(tooMany.ideas[0]);
  const second = createAbility(tooMany).ability;
  await assert.rejects(() => second.generateIdeas({ prompt: "Ideas", maxIdeas: 5 }), {
    code: "IDEA_GENERATION_RESPONSE_INVALID"
  });
});

test("does not accept unsupported classifications or confidence values", async () => {
  const invalid = structuredClone(sample);
  invalid.ideas[0].feasibility = "GUARANTEED";
  const { ability } = createAbility(invalid);
  await assert.rejects(() => ability.generateIdeas({ prompt: "Ideas" }), {
    code: "IDEA_GENERATION_RESPONSE_INVALID"
  });
});

test("requires a Main AI executor", () => {
  assert.throws(() => createIdeaGenerationAbility(), /Main AI service is required/);
});
