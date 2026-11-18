import { createHash } from "node:crypto";

const MAX_CONTENT_LENGTH = 50000;
const MAX_CHUNK_LENGTH = 1200;
const MAX_CHUNKS = 100;

function fail(message, statusCode = 400) {
  throw Object.assign(new Error(message), { statusCode });
}
function cleanText(value, max, label) {
  if (typeof value !== "string") fail(label + " must be text.");
  const result = value.replace(/\r\n?/g, "\n").trim();
  if (!result || result.length > max) fail(label + " must contain 1 to " + max + " characters.");
  return result;
}
function validateSource(sourceType, sourceUrl) {
  if (!["MANUAL_TEXT", "URL_REFERENCE"].includes(sourceType)) fail("Unsupported source type.");
  if (sourceType === "URL_REFERENCE") {
    let url;
    try { url = new URL(sourceUrl); } catch { fail("A valid HTTP or HTTPS source URL is required."); }
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) fail("Source URL must be HTTP(S) and must not contain credentials.");
    return url.toString();
  }
  if (sourceUrl) fail("Manual text sources must not include a URL.");
  return null;
}
function splitChunks(content) {
  const paragraphs = content.split(/\n{2,}/).map((item) => item.trim()).filter(Boolean);
  const chunks = [];
  let current = "";
  for (const paragraph of paragraphs) {
    let remaining = paragraph;
    while (remaining.length > MAX_CHUNK_LENGTH) {
      const splitAt = remaining.lastIndexOf(" ", MAX_CHUNK_LENGTH);
      const cut = splitAt > 0 ? splitAt : MAX_CHUNK_LENGTH;
      const piece = remaining.slice(0, cut).trim();
      if (piece) chunks.push(piece);
      remaining = remaining.slice(cut).trim();
    }
    if (!remaining) continue;
    if (current && current.length + remaining.length + 2 > MAX_CHUNK_LENGTH) {
      chunks.push(current);
      current = "";
    }
    current = current ? current + "\n\n" + remaining : remaining;
  }
  if (current) chunks.push(current);
  if (!chunks.length || chunks.length > MAX_CHUNKS) fail("Content must produce between 1 and " + MAX_CHUNKS + " knowledge chunks.");
  return chunks;
}
function documentRow(db, id) {
  return db.prepare(`
    SELECT d.id, d.title, d.source_type AS sourceType, d.source_url AS sourceUrl,
      d.status, d.source_name AS sourceName, d.created_by AS createdBy, d.reviewed_by AS reviewedBy,
      d.published_at AS publishedAt, d.created_at AS createdAt, d.updated_at AS updatedAt,
      (SELECT COUNT(*) FROM knowledge_document_versions v WHERE v.document_id = d.id) AS versionCount,
      (SELECT MAX(version_number) FROM knowledge_document_versions v WHERE v.document_id = d.id) AS currentVersion
    FROM knowledge_documents d WHERE d.id = ?
  `).get(id);
}
function versionRow(db, id) {
  return db.prepare("SELECT id, document_id AS documentId, version_number AS versionNumber, content_hash AS contentHash, review_note AS reviewNote, created_by AS createdBy, created_at AS createdAt FROM knowledge_document_versions WHERE id = ?").get(id);
}
function makeVersion(db, documentId, content, actorUserId) {
  const current = db.prepare("SELECT COALESCE(MAX(version_number), 0) AS version FROM knowledge_document_versions WHERE document_id = ?").get(documentId).version;
  const versionNumber = current + 1;
  const hash = createHash("sha256").update(content, "utf8").digest("hex");
  const result = db.prepare("INSERT INTO knowledge_document_versions (document_id, version_number, content, content_hash, created_by) VALUES (?, ?, ?, ?, ?)").run(documentId, versionNumber, content, hash, actorUserId);
  const versionId = Number(result.lastInsertRowid);
  const chunks = splitChunks(content);
  const insertChunk = db.prepare("INSERT INTO knowledge_chunks (version_id, document_id, chunk_index, content) VALUES (?, ?, ?, ?)");
  chunks.forEach((chunk, index) => insertChunk.run(versionId, documentId, index, chunk));
  return versionRow(db, versionId);
}

export function createKnowledgeDocument(db, input, actorUserId) {
  const title = cleanText(input?.title, 160, "Title");
  if (title.length < 2) fail("Title must contain at least 2 characters.");
  const sourceType = input?.sourceType;
  const sourceUrl = validateSource(sourceType, input?.sourceUrl);
  const sourceName = input?.sourceName === undefined || input?.sourceName === null ? null : cleanText(input.sourceName, 180, "Source filename");
  if (sourceName && /[\\/\u0000-\u001f]/.test(sourceName)) fail("Source filename must not contain path separators or control characters.");
  const content = cleanText(input?.content, MAX_CONTENT_LENGTH, "Content");
  const hash = createHash("sha256").update(content, "utf8").digest("hex");
  const existing = db.prepare("SELECT d.id FROM knowledge_documents d JOIN knowledge_document_versions v ON v.document_id = d.id WHERE v.version_number = 1 AND v.content_hash = ? LIMIT 1").get(hash);
  if (existing) fail("An identical knowledge document already exists (document #" + existing.id + ").", 409);
  const create = db.transaction(() => {
    const result = db.prepare("INSERT INTO knowledge_documents (title, source_type, source_url, source_name, created_by) VALUES (?, ?, ?, ?, ?)").run(title, sourceType, sourceUrl, sourceName, actorUserId);
    const id = Number(result.lastInsertRowid);
    makeVersion(db, id, content, actorUserId);
    return documentRow(db, id);
  });
  return create();
}

export function updateKnowledgeDraft(db, documentId, input, actorUserId) {
  const current = documentRow(db, documentId);
  if (!current) fail("Knowledge document not found.", 404);
  if (!["DRAFT", "REJECTED"].includes(current.status)) fail("Only draft or rejected documents can be edited. Create a new document version after review.", 409);
  const title = cleanText(input?.title, 160, "Title");
  const content = cleanText(input?.content, MAX_CONTENT_LENGTH, "Content");
  const sourceType = input?.sourceType || current.sourceType;
  const sourceUrl = validateSource(sourceType, input?.sourceUrl === undefined ? current.sourceUrl : input.sourceUrl);
  const save = db.transaction(() => {
    const sourceName = input?.sourceName === undefined || input?.sourceName === null ? current.sourceName : cleanText(input.sourceName, 180, "Source filename");
    if (sourceName && /[\\/\u0000-\u001f]/.test(sourceName)) fail("Source filename must not contain path separators or control characters.");
    db.prepare("UPDATE knowledge_documents SET title = ?, source_type = ?, source_url = ?, source_name = ?, status = 'DRAFT', reviewed_by = NULL, published_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(title, sourceType, sourceUrl, sourceName, documentId);
    const latest = db.prepare("SELECT content_hash AS hash FROM knowledge_document_versions WHERE document_id = ? ORDER BY version_number DESC LIMIT 1").get(documentId);
    const hash = createHash("sha256").update(content, "utf8").digest("hex");
    if (latest?.hash !== hash) makeVersion(db, documentId, content, actorUserId);
    return documentRow(db, documentId);
  });
  return save();
}

export function submitKnowledgeForReview(db, documentId, actorUserId) {
  const current = documentRow(db, documentId);
  if (!current) fail("Knowledge document not found.", 404);
  if (!["DRAFT", "REJECTED"].includes(current.status)) fail("Only draft or rejected documents can be submitted for review.", 409);
  const update = db.prepare("UPDATE knowledge_documents SET status = 'PENDING_REVIEW', reviewed_by = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status IN ('DRAFT', 'REJECTED')").run(documentId);
  if (!update.changes) fail("Document state changed. Refresh and try again.", 409);
  return documentRow(db, documentId);
}

export function reviewKnowledgeDocument(db, documentId, decision, note, reviewerId) {
  const current = documentRow(db, documentId);
  if (!current) fail("Knowledge document not found.", 404);
  if (current.status !== "PENDING_REVIEW") fail("Only pending documents can be reviewed.", 409);
  if (!["APPROVE", "REJECT"].includes(decision)) fail("Decision must be APPROVE or REJECT.");
  const reviewNote = typeof note === "string" ? note.trim().slice(0, 1000) : "";
  const update = db.prepare("UPDATE knowledge_documents SET status = ?, reviewed_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'PENDING_REVIEW'").run(decision === "APPROVE" ? "APPROVED" : "REJECTED", reviewerId, documentId);
  if (!update.changes) fail("Document state changed. Refresh and try again.", 409);
  const latest = db.prepare("SELECT id FROM knowledge_document_versions WHERE document_id = ? ORDER BY version_number DESC LIMIT 1").get(documentId);
  db.prepare("UPDATE knowledge_document_versions SET review_note = ? WHERE id = ?").run(reviewNote || null, latest.id);
  return documentRow(db, documentId);
}

export function publishKnowledgeDocument(db, documentId, actorUserId) {
  const current = documentRow(db, documentId);
  if (!current) fail("Knowledge document not found.", 404);
  if (current.status !== "APPROVED") fail("Only approved knowledge documents can be published.", 409);
  const update = db.prepare("UPDATE knowledge_documents SET status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'APPROVED'").run(documentId);
  if (!update.changes) fail("Document state changed. Refresh and try again.", 409);
  return documentRow(db, documentId);
}

export function archiveKnowledgeDocument(db, documentId) {
  const current = documentRow(db, documentId);
  if (!current) fail("Knowledge document not found.", 404);
  if (current.status !== "PUBLISHED") fail("Only published documents can be archived.", 409);
  db.prepare("UPDATE knowledge_documents SET status = 'ARCHIVED', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'PUBLISHED'").run(documentId);
  return documentRow(db, documentId);
}

export function listKnowledgeDocuments(db, { status, search = "", page = 1, limit = 20 } = {}) {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) fail("Invalid pagination.");
  const conditions = [];
  const params = [];
  if (["DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED", "PUBLISHED", "ARCHIVED"].includes(status)) {
    conditions.push("d.status = ?"); params.push(status);
  }
  const term = typeof search === "string" ? search.trim().slice(0, 100) : "";
  if (term) { conditions.push("d.title LIKE ?"); params.push("%" + term + "%"); }
  const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
  const total = db.prepare("SELECT COUNT(*) AS total FROM knowledge_documents d " + where).get(...params).total;
  const rows = db.prepare(`
    SELECT d.id, d.title, d.source_type AS sourceType, d.source_url AS sourceUrl, d.source_name AS sourceName, d.status,
      d.created_at AS createdAt, d.updated_at AS updatedAt,
      (SELECT COUNT(*) FROM knowledge_document_versions v WHERE v.document_id = d.id) AS versionCount,
      (SELECT MAX(version_number) FROM knowledge_document_versions v WHERE v.document_id = d.id) AS currentVersion
    FROM knowledge_documents d ${where}
    ORDER BY d.updated_at DESC, d.id DESC LIMIT ? OFFSET ?
  `).all(...params, limit, (page - 1) * limit);
  return { data: rows, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export function getKnowledgeDocument(db, documentId) {
  const document = documentRow(db, documentId);
  if (!document) return null;
  const versions = db.prepare("SELECT id, version_number AS versionNumber, content_hash AS contentHash, review_note AS reviewNote, created_by AS createdBy, created_at AS createdAt FROM knowledge_document_versions WHERE document_id = ? ORDER BY version_number DESC").all(documentId);
  const latest = versions[0];
  const content = latest ? db.prepare("SELECT content FROM knowledge_document_versions WHERE id = ?").get(latest.id).content : "";
  return { ...document, versions, content };
}

export function searchPublishedKnowledge(db, query, limit = 10) {
  const term = cleanText(query, 200, "Search query");
  const safeLimit = Number.isSafeInteger(limit) ? Math.max(1, Math.min(limit, 20)) : 10;
  const rows = db.prepare(`
    SELECT d.id AS documentId, d.title, d.source_type AS sourceType,
      v.version_number AS versionNumber, c.chunk_index AS chunkIndex, c.content,
      d.published_at AS publishedAt
    FROM knowledge_chunks c
    JOIN knowledge_documents d ON d.id = c.document_id
    JOIN knowledge_document_versions v ON v.id = c.version_id
    WHERE d.status = 'PUBLISHED'
      AND v.id = (SELECT MAX(v2.id) FROM knowledge_document_versions v2 WHERE v2.document_id = d.id)
      AND c.content LIKE ?
    ORDER BY d.published_at DESC, d.id, c.chunk_index
    LIMIT ?
  `).all("%" + term.replace(/[\\%_]/g, "\\$&") + "%", safeLimit);
  return rows;
}
