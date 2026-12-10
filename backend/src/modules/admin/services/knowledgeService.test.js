import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeKnowledgeSchema } from "../../../database/schema/knowledgeSchema.js";
import {
  archiveKnowledgeDocument, createKnowledgeDocument, getKnowledgeDocument,
  listKnowledgeDocuments, publishKnowledgeDocument, reviewKnowledgeDocument,
  searchPublishedKnowledge, submitKnowledgeForReview, updateKnowledgeDraft,
} from "./knowledgeService.js";

function makeDb() {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY); INSERT INTO users (id) VALUES (1);");
  initializeKnowledgeSchema(db);
  return db;
}

test("knowledge lifecycle requires review, approval and explicit publication", () => {
  const db = makeDb();
  try {
    const doc = createKnowledgeDocument(db, { title: "Getting started", sourceType: "MANUAL_TEXT", content: "Universal AI Assistant\n\nThis is approved knowledge." }, 1);
    assert.equal(doc.status, "DRAFT");
    assert.equal(searchPublishedKnowledge(db, "approved").length, 0);
    assert.equal(submitKnowledgeForReview(db, doc.id, 1).status, "PENDING_REVIEW");
    assert.equal(reviewKnowledgeDocument(db, doc.id, "APPROVE", "Reviewed source", 1).status, "APPROVED");
    assert.equal(searchPublishedKnowledge(db, "approved").length, 0);
    assert.equal(publishKnowledgeDocument(db, doc.id, 1).status, "PUBLISHED");
    assert.equal(searchPublishedKnowledge(db, "approved").length, 1);
    assert.equal(archiveKnowledgeDocument(db, doc.id).status, "ARCHIVED");
    assert.equal(searchPublishedKnowledge(db, "approved").length, 0);
  } finally { db.close(); }
});

test("rejected drafts can be revised into a new immutable version and resubmitted", () => {
  const db = makeDb();
  try {
    const doc = createKnowledgeDocument(db, { title: "Security guide", sourceType: "MANUAL_TEXT", content: "Initial draft content." }, 1);
    submitKnowledgeForReview(db, doc.id, 1);
    reviewKnowledgeDocument(db, doc.id, "REJECT", "Please add details.", 1);
    const updated = updateKnowledgeDraft(db, doc.id, { title: "Security guide", content: "Revised draft with additional details." }, 1);
    assert.equal(updated.currentVersion, 2);
    assert.equal(updated.status, "DRAFT");
    assert.equal(getKnowledgeDocument(db, doc.id).versions.length, 2);
    submitKnowledgeForReview(db, doc.id, 1);
    assert.equal(reviewKnowledgeDocument(db, doc.id, "APPROVE", "", 1).status, "APPROVED");
  } finally { db.close(); }
});

test("duplicate content, unsafe source URLs and invalid transitions are rejected", () => {
  const db = makeDb();
  try {
    createKnowledgeDocument(db, { title: "Source A", sourceType: "MANUAL_TEXT", content: "Unique body" }, 1);
    assert.throws(() => createKnowledgeDocument(db, { title: "Source B", sourceType: "MANUAL_TEXT", content: "Unique body" }, 1), /identical/);
    assert.throws(() => createKnowledgeDocument(db, { title: "Bad URL", sourceType: "URL_REFERENCE", sourceUrl: "javascript:alert(1)", content: "Reference text" }, 1), /HTTP/);
    assert.throws(() => createKnowledgeDocument(db, { title: "Credential URL", sourceType: "URL_REFERENCE", sourceUrl: "https://user:pass@example.com", content: "Reference text" }, 1), /credentials/);
    const doc = listKnowledgeDocuments(db).data[0];
    assert.throws(() => publishKnowledgeDocument(db, doc.id, 1), /approved/);
    assert.throws(() => reviewKnowledgeDocument(db, doc.id, "APPROVE", "", 1), /pending/);
  } finally { db.close(); }
});

test("URL references are metadata only and do not trigger remote fetches", () => {
  const db = makeDb();
  try {
    const doc = createKnowledgeDocument(db, { title: "Vendor documentation", sourceType: "URL_REFERENCE", sourceUrl: "https://docs.example.com/guide", content: "Admin supplied excerpt from the vendor documentation." }, 1);
    assert.equal(doc.sourceUrl, "https://docs.example.com/guide");
    assert.equal(getKnowledgeDocument(db, doc.id).content, "Admin supplied excerpt from the vendor documentation.");
  } finally { db.close(); }
});

test("search returns only published content and chunks are bounded", () => {
  const db = makeDb();
  try {
    const longText = Array.from({ length: 18 }, (_, i) => "Section " + i + " " + "knowledge ".repeat(130)).join("\n\n");
    const doc = createKnowledgeDocument(db, { title: "Long handbook", sourceType: "MANUAL_TEXT", content: longText }, 1);
    assert.equal(searchPublishedKnowledge(db, "Section").length, 0);
    submitKnowledgeForReview(db, doc.id, 1);
    reviewKnowledgeDocument(db, doc.id, "APPROVE", "", 1);
    publishKnowledgeDocument(db, doc.id, 1);
    const matches = searchPublishedKnowledge(db, "knowledge", 20);
    assert.ok(matches.length > 0);
    assert.ok(matches.every((item) => item.content.length <= 1200));
  } finally { db.close(); }
});


test("text-file source names are stored as metadata and path traversal is rejected", () => {
  const db = makeDb();
  try {
    const doc = createKnowledgeDocument(db, {
      title: "Imported handbook",
      sourceType: "MANUAL_TEXT",
      sourceName: "handbook.txt",
      content: "Text extracted from an uploaded UTF-8 file.",
    }, 1);
    assert.equal(doc.sourceName, "handbook.txt");
    assert.equal(listKnowledgeDocuments(db).data[0].sourceName, "handbook.txt");
    assert.throws(() => createKnowledgeDocument(db, {
      title: "Unsafe filename",
      sourceType: "MANUAL_TEXT",
      sourceName: "../secrets.txt",
      content: "This must not be accepted.",
    }, 1), /path separators/);
  } finally { db.close(); }
});

test("schema initialization is repeatable and preserves existing document records", () => {
  const db = makeDb();
  try {
    const doc = createKnowledgeDocument(db, { title: "Existing", sourceType: "MANUAL_TEXT", content: "Existing content" }, 1);
    initializeKnowledgeSchema(db);
    assert.equal(getKnowledgeDocument(db, doc.id).content, "Existing content");
    assert.equal(listKnowledgeDocuments(db).pagination.total, 1);
  } finally { db.close(); }
});
