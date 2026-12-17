#!/usr/bin/env node
/**
 * Read-only Aether deployment preflight.
 *
 * Required:
 *   AETHER_BASE_URL=https://your-backend.example
 *   AETHER_AUTH_TOKEN=<short-lived user access token>
 *
 * Optional:
 *   AETHER_TASK_ID=<task id>   Also checks task execution readiness.
 *
 * This script never submits a task, changes assignments, or writes data.
 */
const baseUrl = String(process.env.AETHER_BASE_URL || "").trim().replace(/\/+$/, "");
const token = String(process.env.AETHER_AUTH_TOKEN || "").trim();
const taskId = String(process.env.AETHER_TASK_ID || "").trim();

if (!baseUrl) {
  console.error("Missing AETHER_BASE_URL.");
  process.exit(2);
}
if (!/^https?:\/\//i.test(baseUrl)) {
  console.error("AETHER_BASE_URL must be an HTTP(S) URL.");
  process.exit(2);
}
if (!token) {
  console.error("Missing AETHER_AUTH_TOKEN. Use a short-lived user access token; do not put it in source control.");
  process.exit(2);
}
if (taskId && !/^[1-9]\d{0,17}$/.test(taskId)) {
  console.error("AETHER_TASK_ID must be a positive numeric task ID.");
  process.exit(2);
}

const checks = [];
async function check(name, path, { authenticated = true, expectedStatuses = [200] } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: "GET",
      headers: authenticated ? { authorization: `Bearer ${token}`, accept: "application/json" } : { accept: "application/json" },
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    const passed = expectedStatuses.includes(response.status) && payload?.success !== false;
    checks.push({ name, status: response.status, passed, code: payload?.code || null });
    return { passed, status: response.status, payload };
  } catch (error) {
    checks.push({ name, status: null, passed: false, code: error?.name === "AbortError" ? "REQUEST_TIMEOUT" : "NETWORK_ERROR" });
    return { passed: false, status: null, payload: null };
  } finally {
    clearTimeout(timeout);
  }
}

const health = await check("Backend health", "/api/health", { authenticated: false });
const aiStatus = await check("Authenticated Main AI status", "/api/ai/status");
if (aiStatus.passed) {
  const data = aiStatus.payload?.data || {};
  const configured = data.configured === true;
  checks.push({
    name: "Main AI credential configured",
    status: configured ? "CONFIGURED" : "NOT_CONFIGURED",
    passed: configured,
    code: configured ? null : "AI_PROVIDER_NOT_CONFIGURED",
    providerId: data.providerId || null,
    model: data.model || null,
  });
}
if (taskId) {
  await check("Task execution readiness (read-only)", `/api/task-collections/tasks/${encodeURIComponent(taskId)}/execution-readiness`);
}

console.log(JSON.stringify({
  mode: "READ_ONLY_PREFLIGHT",
  baseUrl,
  taskId: taskId || null,
  checks,
  passed: checks.every(item => item.passed),
  executionSubmitted: false,
  dataChanged: false,
}, null, 2));

if (!health.passed || !aiStatus.passed || checks.some(item => item.passed === false)) process.exitCode = 1;
