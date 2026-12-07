import { createGeminiEmbeddingService } from "../../application/createGeminiEmbeddingService.js";

export const GEMINI_EMBEDDING_001_MODEL_ID = "gemini-embedding-001";
export const GEMINI_EMBEDDING_001_DEFAULT_DIMENSIONS = 3072;

/**
 * Model-specific setup entry point.
 * Each AI model owns its setup file and its dedicated test file.
 */
export function createGeminiEmbedding001Setup(options = {}) {
  const env = options.env ?? process.env;
  return createGeminiEmbeddingService({
    ...options,
    env: {
      ...env,
      GEMINI_EMBEDDING_MODEL:
        String(env.GEMINI_EMBEDDING_MODEL ?? "").trim() || GEMINI_EMBEDDING_001_MODEL_ID,
      GEMINI_EMBEDDING_DIMENSIONS:
        String(env.GEMINI_EMBEDDING_DIMENSIONS ?? "").trim() || String(GEMINI_EMBEDDING_001_DEFAULT_DIMENSIONS),
    },
  });
}

export default createGeminiEmbedding001Setup;
