import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "dotenv";

const GEMINI_SOURCE_FILES = [
  "src/modules/ai/services/aiProviderOrchestrator.js",
  "src/modules/ai/services/knowledgeEmbeddingService.js",
  "testGemini.js",
];

const PLACEHOLDER_VALUES = new Set([
  "your_gemini_api_key",
  "replace-me",
  "changeme",
  "your_api_key",
]);

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function isUsableSecret(value) {
  const normalized = String(value || "").trim();
  return Boolean(
    normalized &&
    !PLACEHOLDER_VALUES.has(normalized.toLowerCase()) &&
    !normalized.toLowerCase().includes("your_") &&
    !normalized.toLowerCase().includes("replace-with"),
  );
}

/**
 * Read-only Gemini setup inventory.
 * It reports secret presence only; it never returns or logs secret values.
 * Run from the backend directory:
 *   node src/modules/ai/provider-setups/google-gemini/scanGeminiSetup.js
 */
export async function scanGeminiSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const packagePath = path.join(backendRoot, "package.json");
  const envExists = await fileExists(envPath);

  let envValues = {};
  if (envExists) {
    const envText = await readFile(envPath, "utf8");
    envValues = parse(envText);
  }

  let packageJson = {};
  if (await fileExists(packagePath)) {
    packageJson = JSON.parse(await readFile(packagePath, "utf8"));
  }

  const sourceChecks = await Promise.all(
    GEMINI_SOURCE_FILES.map(async (relativePath) => ({
      file: relativePath,
      detected: await fileExists(path.join(backendRoot, relativePath)),
    })),
  );

  const apiKeyConfigured = isUsableSecret(envValues.GEMINI_API_KEY);
  const model = String(envValues.GEMINI_MODEL || "").trim();
  const sdkVersion =
    packageJson.dependencies?.["@google/genai"] ||
    packageJson.devDependencies?.["@google/genai"] ||
    null;

  return {
    provider: "Google Gemini",
    scanMode: "read-only",
    environment: {
      envFileFound: envExists,
      apiKey: apiKeyConfigured ? "present" : "missing_or_placeholder",
      model: model || "not_set",
      embeddingEnabled:
        String(envValues.KNOWLEDGE_EMBEDDINGS_ENABLED || "false").toLowerCase() === "true",
      embeddingModel:
        String(envValues.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001").trim(),
      embeddingDimensions: Number(envValues.GEMINI_EMBEDDING_DIMENSIONS || 768),
    },
    integration: {
      sdkDependency: sdkVersion ? "@google/genai" : "not_detected",
      sdkVersion,
      sourceFiles: sourceChecks,
      sourceDetected: sourceChecks.some((item) => item.detected),
    },
    status: {
      codeDetected: sourceChecks.some((item) => item.detected),
      configured: apiKeyConfigured,
      connectionTested: false,
      chatTested: false,
      embeddingsTested: false,
    },
    safety: {
      secretValuesReadForPresenceCheckOnly: true,
      secretValuesIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
    },
    scannedAt: new Date().toISOString(),
  };
}

if (import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const report = await scanGeminiSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\\n`);
  } catch (error) {
    process.stderr.write(`Gemini setup scan failed: ${error.message}\\n`);
    process.exitCode = 1;
  }
}
