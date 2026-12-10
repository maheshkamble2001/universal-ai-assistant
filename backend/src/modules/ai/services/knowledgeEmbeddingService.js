import { createHash } from "node:crypto";
import { GoogleGenAI } from "@google/genai";

const DEFAULT_MODEL = "gemini-embedding-001";
const DEFAULT_DIMENSIONS = 768;
const MAX_EMBEDDING_TEXT = 1200;
const MAX_INDEX_BATCH = 100;

function fail(message, statusCode = 400) {
  throw Object.assign(new Error(message), { statusCode });
}

export function cosineSimilarity(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length === 0 || left.length !== right.length) return null;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    dot += a * b;
    leftNorm += a * a;
    rightNorm += b * b;
  }
  if (leftNorm === 0 || rightNorm === 0) return null;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

function validateVector(values, expectedDimensions = DEFAULT_DIMENSIONS) {
  if (!Array.isArray(values) || values.length !== expectedDimensions || values.some((value) => !Number.isFinite(value))) {
    throw new Error("Embedding provider returned an invalid vector.");
  }
  return values;
}

export function createGeminiEmbeddingProvider({
  enabled = process.env.KNOWLEDGE_EMBEDDINGS_ENABLED === "true",
  apiKey = process.env.GEMINI_API_KEY,
  model = process.env.GEMINI_EMBEDDING_MODEL || DEFAULT_MODEL,
  dimensions = Number(process.env.GEMINI_EMBEDDING_DIMENSIONS || DEFAULT_DIMENSIONS),
  GeminiClient = GoogleGenAI,
} = {}) {
  if (enabled !== true) return null;
  const normalizedKey = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!normalizedKey) return null;
  if (!Number.isSafeInteger(dimensions) || dimensions < 128 || dimensions > 3072) {
    throw new Error("GEMINI_EMBEDDING_DIMENSIONS must be an integer between 128 and 3072.");
  }
  const client = new GeminiClient({ apiKey: normalizedKey });
  return {
    provider: "google",
    model,
    dimensions,
    async embed(text, taskType = "RETRIEVAL_DOCUMENT", title = undefined) {
      if (typeof text !== "string" || !text.trim() || text.length > MAX_EMBEDDING_TEXT) {
        throw new Error("Embedding input must contain 1 to 1200 characters.");
      }
      const config = { taskType, outputDimensionality: dimensions };
      if (title && taskType === "RETRIEVAL_DOCUMENT") config.title = String(title).slice(0, 160);
      const response = await client.models.embedContent({
        model,
        contents: text,
        config,
      });
      return validateVector(response?.embeddings?.[0]?.values, dimensions);
    },
    async embedMany(texts, taskType = "RETRIEVAL_DOCUMENT") {
      if (!Array.isArray(texts) || texts.length < 1 || texts.length > 16 ||
          texts.some((text) => typeof text !== "string" || !text.trim() || text.length > MAX_EMBEDDING_TEXT)) {
        throw new Error("Embedding batches must contain 1 to 16 valid text chunks.");
      }
      const response = await client.models.embedContent({
        model,
        contents: texts,
        config: { taskType, outputDimensionality: dimensions },
      });
      const vectors = response?.embeddings?.map((item) => item.values);
      if (!Array.isArray(vectors) || vectors.length !== texts.length) {
        throw new Error("Embedding provider returned an incomplete batch.");
      }
      return vectors.map((values) => validateVector(values, dimensions));
    },
  };
}

function vectorHash(content) {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function persistEmbedding(database, row, provider, values) {
  const serialized = JSON.stringify(values);
  database.prepare(`
    INSERT INTO knowledge_chunk_embeddings
      (chunk_id, document_id, version_id, provider, model, dimensions, embedding_json, content_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(chunk_id, provider, model, content_hash) DO UPDATE SET
      dimensions = excluded.dimensions,
      embedding_json = excluded.embedding_json,
      updated_at = CURRENT_TIMESTAMP
  `).run(row.chunkId, row.documentId, row.versionId, provider.provider, provider.model, values.length, serialized, vectorHash(row.content));
}

export async function indexPublishedKnowledgeDocument(database, documentId, provider) {
  if (!provider) return { indexed: 0, skipped: true, reason: "Embedding provider is not configured." };
  const rows = database.prepare(`
    SELECT c.id AS chunkId, c.document_id AS documentId, c.version_id AS versionId,
      c.content, d.title
    FROM knowledge_chunks c
    JOIN knowledge_documents d ON d.id = c.document_id
    JOIN knowledge_document_versions v ON v.id = c.version_id
    WHERE d.id = ? AND d.status = 'PUBLISHED'
      AND v.id = (SELECT MAX(v2.id) FROM knowledge_document_versions v2 WHERE v2.document_id = d.id)
    ORDER BY c.chunk_index ASC
    LIMIT ?
  `).all(documentId, MAX_INDEX_BATCH);

  let indexed = 0;
  const pending = rows.filter((row) => !database.prepare(`
    SELECT id FROM knowledge_chunk_embeddings
    WHERE chunk_id = ? AND provider = ? AND model = ? AND content_hash = ? AND dimensions = ?
    LIMIT 1
  `).get(row.chunkId, provider.provider, provider.model, vectorHash(row.content), provider.dimensions));
  for (let offset = 0; offset < pending.length; offset += 16) {
    const batch = pending.slice(offset, offset + 16);
    const vectors = typeof provider.embedMany === "function"
      ? await provider.embedMany(batch.map((row) => row.content), "RETRIEVAL_DOCUMENT")
      : await Promise.all(batch.map((row) => provider.embed(row.content, "RETRIEVAL_DOCUMENT", row.title)));
    if (!Array.isArray(vectors) || vectors.length !== batch.length) {
      throw new Error("Embedding provider returned an incomplete batch.");
    }
    const saveBatch = database.transaction(() => {
      batch.forEach((row, index) => {
        persistEmbedding(database, row, provider, validateVector(vectors[index], provider.dimensions));
      });
    });
    saveBatch();
    indexed += batch.length;
  }
  return { indexed, skipped: false };
}

export async function rebuildPublishedKnowledgeEmbeddings(database, provider) {
  if (!provider) return { indexed: 0, documents: 0, skipped: true, reason: "Embedding provider is not configured." };
  const ids = database.prepare("SELECT id FROM knowledge_documents WHERE status = 'PUBLISHED' ORDER BY id LIMIT 1000").all();
  let indexed = 0;
  let documents = 0;
  for (const row of ids) {
    const result = await indexPublishedKnowledgeDocument(database, row.id, provider);
    indexed += result.indexed;
    documents += 1;
  }
  return { indexed, documents, skipped: false };
}

export async function retrieveSemanticPublishedKnowledge(database, query, provider, limit = 5) {
  if (!provider || typeof query !== "string" || !query.trim()) return [];
  const available = database.prepare(`
    SELECT 1 FROM knowledge_chunk_embeddings e
    JOIN knowledge_documents d ON d.id = e.document_id
    WHERE d.status = 'PUBLISHED' AND e.provider = ? AND e.model = ? AND e.dimensions = ?
    LIMIT 1
  `).get(provider.provider, provider.model, provider.dimensions);
  if (!available) return [];
  const queryVector = validateVector(await provider.embed(query.slice(0, 500), "RETRIEVAL_QUERY"), provider.dimensions);
  const rows = database.prepare(`
    SELECT e.embedding_json AS embeddingJson, e.dimensions, e.provider, e.model,
      d.id AS documentId, d.title, d.source_name AS sourceName,
      v.version_number AS versionNumber, c.chunk_index AS chunkIndex,
      c.content, d.published_at AS publishedAt
    FROM knowledge_chunk_embeddings e
    JOIN knowledge_chunks c ON c.id = e.chunk_id
    JOIN knowledge_documents d ON d.id = e.document_id
    JOIN knowledge_document_versions v ON v.id = e.version_id
    WHERE d.status = 'PUBLISHED'
      AND e.provider = ? AND e.model = ? AND e.dimensions = ?
      AND v.id = (SELECT MAX(v2.id) FROM knowledge_document_versions v2 WHERE v2.document_id = d.id)
    ORDER BY d.published_at DESC, d.id DESC, c.chunk_index ASC
    LIMIT 5000
  `).all(provider.provider, provider.model, provider.dimensions);

  return rows.map((row) => {
    let stored;
    try { stored = JSON.parse(row.embeddingJson); } catch { return null; }
    const score = cosineSimilarity(queryVector, stored);
    if (score === null) return null;
    return { ...row, relevanceScore: score, retrievalMethod: "semantic" };
  }).filter((row) => row && row.relevanceScore > 0)
    .sort((a, b) => b.relevanceScore - a.relevanceScore || a.documentId - b.documentId || a.chunkIndex - b.chunkIndex)
    .slice(0, Math.max(1, Math.min(Number.isSafeInteger(limit) ? limit : 5, 10)));
}
