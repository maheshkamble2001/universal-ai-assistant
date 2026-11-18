import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { initializeAIEvaluationSchema } from '../../../database/schema/aiEvaluationSchema.js';
import { addEvaluationCase, calculateLexicalScore, compareEvaluationRuns, createEvaluationDataset, executeEvaluationRun, getEvaluationRun, listEvaluationDatasets } from './aiEvaluationService.js';

function makeDb() {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE users (id INTEGER PRIMARY KEY); CREATE TABLE ai_providers (id INTEGER PRIMARY KEY, name TEXT, provider_type TEXT, base_url TEXT, encrypted_api_key TEXT, encryption_iv TEXT, encryption_auth_tag TEXT, default_model TEXT, is_enabled INTEGER);');
  db.prepare('INSERT INTO users (id) VALUES (1)').run();
  db.prepare("INSERT INTO ai_providers VALUES (1, 'Provider', 'local', 'http://localhost:11434/v1', NULL, NULL, NULL, 'model-a', 1)").run();
  initializeAIEvaluationSchema(db);
  return db;
}

test('lexical score is deterministic and bounded', () => {
  assert.equal(calculateLexicalScore('Hello world', 'hello world'), 100);
  assert.equal(calculateLexicalScore('Hello world', 'hello'), 66.7);
  assert.equal(calculateLexicalScore('one two', ''), 0);
  assert.equal(calculateLexicalScore('a b', 'x y'), 0);
});

test('datasets and cases are created with bounded input', () => {
  const db = makeDb();
  try {
    const dataset = createEvaluationDataset(db, { name: 'Marathi basics', description: 'Small regression suite' }, 1);
    const item = addEvaluationCase(db, dataset.id, { prompt: 'Namaskar meaning?', expectedOutput: 'Namaskar means hello.', language: 'mr' });
    assert.equal(item.language, 'mr');
    assert.equal(listEvaluationDatasets(db)[0].caseCount, 1);
    assert.throws(() => addEvaluationCase(db, dataset.id, { prompt: '', expectedOutput: 'answer' }), /Prompt must be/);
  } finally { db.close(); }
});

test('benchmark run records outputs, scores and latency using injected provider transport', async () => {
  const db = makeDb();
  try {
    const dataset = createEvaluationDataset(db, { name: 'Smoke suite' }, 1);
    addEvaluationCase(db, dataset.id, { prompt: 'Say hello', expectedOutput: 'hello world' });
    addEvaluationCase(db, dataset.id, { prompt: 'Say goodbye', expectedOutput: 'goodbye friend' });
    const run = await executeEvaluationRun(db, {
      datasetId: dataset.id, providerId: 1, modelName: 'model-a', actorUserId: 1,
      sendProviderMessage: async (_provider, prompt) => ({ success: true, data: { reply: prompt.includes('hello') ? 'hello world' : 'goodbye friend' } }),
    });
    assert.equal(run.status, 'COMPLETED');
    assert.equal(run.successfulCases, 2);
    assert.equal(run.failedCases, 0);
    assert.equal(run.averageScore, 100);
    assert.equal(getEvaluationRun(db, run.id).results.length, 2);
  } finally { db.close(); }
});

test('benchmark refuses disabled or missing providers', async () => {
  const db = makeDb();
  try {
    const dataset = createEvaluationDataset(db, { name: 'Provider checks' }, 1);
    addEvaluationCase(db, dataset.id, { prompt: 'test', expectedOutput: 'test' });
    await assert.rejects(() => executeEvaluationRun(db, { datasetId: dataset.id, providerId: 99, modelName: 'm', actorUserId: 1, sendProviderMessage: async () => ({ success: true, data: { reply: 'test' } }) }), /Select an enabled AI provider/);
  } finally { db.close(); }
});


test('benchmark run comparison reports score and latency deltas for the same dataset', async () => {
  const db = makeDb();
  try {
    const dataset = createEvaluationDataset(db, { name: 'Regression suite' }, 1);
    addEvaluationCase(db, dataset.id, { prompt: 'Say hello', expectedOutput: 'hello world', language: 'en' });
    const first = await executeEvaluationRun(db, {
      datasetId: dataset.id, providerId: 1, modelName: 'model-a', actorUserId: 1,
      sendProviderMessage: async () => ({ success: true, data: { reply: 'hello world' } }),
    });
    const second = await executeEvaluationRun(db, {
      datasetId: dataset.id, providerId: 1, modelName: 'model-b', actorUserId: 1,
      sendProviderMessage: async () => ({ success: true, data: { reply: 'hello' } }),
    });
    const comparison = compareEvaluationRuns(db, first.id, second.id);
    assert.equal(comparison.scoreDelta, -33.3);
    assert.equal(comparison.baseline.id, first.id);
    assert.equal(comparison.candidate.id, second.id);
    assert.throws(() => compareEvaluationRuns(db, first.id, first.id), /different benchmark runs/);
  } finally { db.close(); }
});

test('evaluation schema initialization is repeatable', () => {
  const db = makeDb();
  try {
    initializeAIEvaluationSchema(db);
    assert.equal(db.prepare("SELECT COUNT(*) AS total FROM sqlite_master WHERE type='table' AND name='ai_evaluation_runs'").get().total, 1);
  } finally { db.close(); }
});