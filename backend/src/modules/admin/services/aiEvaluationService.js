const MAX_CASES_PER_DATASET = 30;
const MAX_CASES_PER_RUN = 10;
const MAX_OUTPUT_LENGTH = 8000;

function normalizeText(value) {
  return String(value || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

export function calculateLexicalScore(expected, actual) {
  const expectedText = normalizeText(expected);
  const actualText = normalizeText(actual);
  if (!expectedText || !actualText) return 0;
  if (expectedText === actualText) return 100;
  const expectedTokens = expectedText.split(' ');
  const actualTokens = actualText.split(' ');
  const expectedCounts = new Map();
  const actualCounts = new Map();
  for (const token of expectedTokens) expectedCounts.set(token, (expectedCounts.get(token) || 0) + 1);
  for (const token of actualTokens) actualCounts.set(token, (actualCounts.get(token) || 0) + 1);
  let overlap = 0;
  for (const [token, count] of expectedCounts) overlap += Math.min(count, actualCounts.get(token) || 0);
  const precision = overlap / actualTokens.length;
  const recall = overlap / expectedTokens.length;
  return Number((precision + recall ? (2 * precision * recall) / (precision + recall) * 100 : 0).toFixed(1));
}

export function createEvaluationDataset(database, input, actorUserId) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const description = typeof input?.description === 'string' ? input.description.trim() : '';
  if (name.length < 2 || name.length > 120) throw Object.assign(new Error('Dataset name must be between 2 and 120 characters.'), { statusCode: 400 });
  if (description.length > 1000) throw Object.assign(new Error('Dataset description must not exceed 1000 characters.'), { statusCode: 400 });
  const result = database.prepare('INSERT INTO ai_evaluation_datasets (name, description, created_by) VALUES (?, ?, ?)').run(name, description, actorUserId);
  return getEvaluationDataset(database, Number(result.lastInsertRowid));
}

export function addEvaluationCase(database, datasetId, input) {
  const prompt = typeof input?.prompt === 'string' ? input.prompt.trim() : '';
  const expectedOutput = typeof input?.expectedOutput === 'string' ? input.expectedOutput.trim() : '';
  const language = ['auto', 'en', 'mr', 'hi', 'mixed'].includes(input?.language) ? input.language : 'auto';
  if (prompt.length < 1 || prompt.length > 4000) throw Object.assign(new Error('Prompt must be between 1 and 4000 characters.'), { statusCode: 400 });
  if (expectedOutput.length < 1 || expectedOutput.length > 4000) throw Object.assign(new Error('Expected output must be between 1 and 4000 characters.'), { statusCode: 400 });
  const dataset = database.prepare('SELECT id FROM ai_evaluation_datasets WHERE id = ?').get(datasetId);
  if (!dataset) throw Object.assign(new Error('Evaluation dataset not found.'), { statusCode: 404 });
  const count = database.prepare('SELECT COUNT(*) AS total FROM ai_evaluation_cases WHERE dataset_id = ?').get(datasetId).total;
  if (count >= MAX_CASES_PER_DATASET) throw Object.assign(new Error('A dataset can contain at most 30 cases.'), { statusCode: 409 });
  const result = database.prepare('INSERT INTO ai_evaluation_cases (dataset_id, prompt, expected_output, language) VALUES (?, ?, ?, ?)').run(datasetId, prompt, expectedOutput, language);
  database.prepare('UPDATE ai_evaluation_datasets SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(datasetId);
  return database.prepare('SELECT id, dataset_id AS datasetId, prompt, expected_output AS expectedOutput, language, created_at AS createdAt FROM ai_evaluation_cases WHERE id = ?').get(Number(result.lastInsertRowid));
}

export function listEvaluationDatasets(database) {
  return database.prepare(`SELECT d.id, d.name, d.description, d.created_at AS createdAt, d.updated_at AS updatedAt, COUNT(c.id) AS caseCount, (SELECT COUNT(*) FROM ai_evaluation_runs r WHERE r.dataset_id = d.id) AS runCount FROM ai_evaluation_datasets d LEFT JOIN ai_evaluation_cases c ON c.dataset_id = d.id GROUP BY d.id ORDER BY d.updated_at DESC, d.id DESC`).all();
}

export function getEvaluationDataset(database, datasetId) {
  const dataset = database.prepare('SELECT id, name, description, created_by AS createdBy, created_at AS createdAt, updated_at AS updatedAt FROM ai_evaluation_datasets WHERE id = ?').get(datasetId);
  if (!dataset) return null;
  const cases = database.prepare('SELECT id, dataset_id AS datasetId, prompt, expected_output AS expectedOutput, language, created_at AS createdAt FROM ai_evaluation_cases WHERE dataset_id = ? ORDER BY id').all(datasetId);
  const runs = database.prepare('SELECT id, provider_name AS providerName, model_name AS modelName, status, total_cases AS totalCases, successful_cases AS successfulCases, failed_cases AS failedCases, average_score AS averageScore, average_latency_ms AS averageLatencyMs, created_at AS createdAt, completed_at AS completedAt FROM ai_evaluation_runs WHERE dataset_id = ? ORDER BY id DESC LIMIT 10').all(datasetId);
  return { ...dataset, cases, runs };
}

export function getEvaluationRun(database, runId) {
  const run = database.prepare('SELECT id, dataset_id AS datasetId, provider_id AS providerId, provider_name AS providerName, model_name AS modelName, status, total_cases AS totalCases, successful_cases AS successfulCases, failed_cases AS failedCases, average_score AS averageScore, average_latency_ms AS averageLatencyMs, created_at AS createdAt, completed_at AS completedAt FROM ai_evaluation_runs WHERE id = ?').get(runId);
  if (!run) return null;
  const results = database.prepare('SELECT r.id, r.case_id AS caseId, c.prompt, c.expected_output AS expectedOutput, c.language, r.status, r.score, r.latency_ms AS latencyMs, r.actual_output AS actualOutput, r.error_message AS errorMessage FROM ai_evaluation_results r LEFT JOIN ai_evaluation_cases c ON c.id = r.case_id WHERE r.run_id = ? ORDER BY r.id').all(runId);
  return { ...run, results };
}

export async function executeEvaluationRun(database, { datasetId, providerId, modelName, actorUserId, sendProviderMessage }) {
  const dataset = getEvaluationDataset(database, datasetId);
  if (!dataset) throw Object.assign(new Error('Evaluation dataset not found.'), { statusCode: 404 });
  if (!dataset.cases.length) throw Object.assign(new Error('Add at least one test case before running a benchmark.'), { statusCode: 400 });
  if (dataset.cases.length > MAX_CASES_PER_RUN) throw Object.assign(new Error('A benchmark run is limited to 10 cases. Split the dataset into smaller datasets.'), { statusCode: 400 });
  const provider = database.prepare('SELECT id, name, provider_type, base_url, encrypted_api_key, encryption_iv, encryption_auth_tag, default_model FROM ai_providers WHERE id = ? AND is_enabled = 1').get(providerId);
  if (!provider) throw Object.assign(new Error('Select an enabled AI provider.'), { statusCode: 400 });
  const selectedModel = typeof modelName === 'string' ? modelName.trim() : '';
  if (!selectedModel || selectedModel.length > 200) throw Object.assign(new Error('Model name is required and must not exceed 200 characters.'), { statusCode: 400 });
  const runResult = database.prepare('INSERT INTO ai_evaluation_runs (dataset_id, provider_id, provider_name, model_name, status, total_cases, created_by) VALUES (?, ?, ?, ?, \'RUNNING\', ?, ?)').run(datasetId, provider.id, provider.name, selectedModel, dataset.cases.length, actorUserId);
  const runId = Number(runResult.lastInsertRowid);
  let successfulCases = 0;
  let failedCases = 0;
  let totalScore = 0;
  let totalLatency = 0;
  for (const item of dataset.cases) {
    const startedAt = Date.now();
    try {
      const responseLanguage = ['en', 'mr', 'hi'].includes(item.language) ? item.language : 'auto';
      const response = await sendProviderMessage(provider, item.prompt, selectedModel, 'You are participating in a controlled AI evaluation. Answer the test prompt directly and do not mention this evaluation instruction.', [], responseLanguage);
      const latencyMs = Date.now() - startedAt;
      totalLatency += latencyMs;
      if (!response?.success || typeof response?.data?.reply !== 'string') {
        failedCases += 1;
        database.prepare('INSERT INTO ai_evaluation_results (run_id, case_id, status, score, latency_ms, error_message) VALUES (?, ?, \'FAILURE\', 0, ?, ?)').run(runId, item.id, latencyMs, String(response?.message || 'Provider request failed.').slice(0, 300));
        continue;
      }
      const actualOutput = response.data.reply.slice(0, MAX_OUTPUT_LENGTH);
      const score = calculateLexicalScore(item.expectedOutput, actualOutput);
      successfulCases += 1;
      totalScore += score;
      database.prepare('INSERT INTO ai_evaluation_results (run_id, case_id, status, score, latency_ms, actual_output) VALUES (?, ?, \'SUCCESS\', ?, ?, ?)').run(runId, item.id, score, latencyMs, actualOutput);
    } catch (error) {
      const latencyMs = Date.now() - startedAt;
      totalLatency += latencyMs;
      failedCases += 1;
      database.prepare('INSERT INTO ai_evaluation_results (run_id, case_id, status, score, latency_ms, error_message) VALUES (?, ?, \'FAILURE\', 0, ?, ?)').run(runId, item.id, latencyMs, String(error?.message || 'Provider request failed.').slice(0, 300));
    }
  }
  const completed = successfulCases + failedCases;
  database.prepare('UPDATE ai_evaluation_runs SET status = ?, successful_cases = ?, failed_cases = ?, average_score = ?, average_latency_ms = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?').run(failedCases === dataset.cases.length ? 'FAILED' : 'COMPLETED', successfulCases, failedCases, successfulCases ? Number((totalScore / successfulCases).toFixed(1)) : 0, completed ? Math.round(totalLatency / completed) : 0, runId);
  return getEvaluationRun(database, runId);
}


export function compareEvaluationRuns(database, baselineRunId, candidateRunId) {
  if (baselineRunId === candidateRunId) {
    throw Object.assign(new Error("Choose two different benchmark runs."), { statusCode: 400 });
  }
  const baseline = database.prepare("SELECT id, dataset_id AS datasetId, provider_name AS providerName, model_name AS modelName, status, average_score AS averageScore, average_latency_ms AS averageLatencyMs, created_at AS createdAt FROM ai_evaluation_runs WHERE id = ?").get(baselineRunId);
  const candidate = database.prepare("SELECT id, dataset_id AS datasetId, provider_name AS providerName, model_name AS modelName, status, average_score AS averageScore, average_latency_ms AS averageLatencyMs, created_at AS createdAt FROM ai_evaluation_runs WHERE id = ?").get(candidateRunId);
  if (!baseline || !candidate) {
    throw Object.assign(new Error("One or both benchmark runs were not found."), { statusCode: 404 });
  }
  if (baseline.datasetId !== candidate.datasetId) {
    throw Object.assign(new Error("Runs can only be compared when they use the same dataset."), { statusCode: 400 });
  }
  return {
    baseline,
    candidate,
    scoreDelta: Number((candidate.averageScore - baseline.averageScore).toFixed(1)),
    latencyDeltaMs: candidate.averageLatencyMs - baseline.averageLatencyMs,
    interpretation: "Score delta is lexical overlap only. It does not represent semantic correctness or safety.",
  };
}

export const evaluationLimits = { maxCasesPerDataset: MAX_CASES_PER_DATASET, maxCasesPerRun: MAX_CASES_PER_RUN };