export function initializeKnowledgeSchema(db) {
  const migrate = db.transaction(() => {
    db.exec("CREATE TABLE IF NOT EXISTS app_schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    const migrationName = "202611180001-create-knowledge-management";
    if (db.prepare("SELECT name FROM app_schema_migrations WHERE name = ?").get(migrationName)) return;
    db.exec(`
      CREATE TABLE IF NOT EXISTS knowledge_documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL CHECK (length(title) BETWEEN 2 AND 160),
        source_type TEXT NOT NULL CHECK (source_type IN ('MANUAL_TEXT', 'URL_REFERENCE')),
        source_url TEXT,
        status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'PUBLISHED', 'ARCHIVED')),
        created_by INTEGER,
        reviewed_by INTEGER,
        published_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_knowledge_documents_status_updated ON knowledge_documents(status, updated_at DESC);
      CREATE TABLE IF NOT EXISTS knowledge_document_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_id INTEGER NOT NULL,
        version_number INTEGER NOT NULL CHECK (version_number > 0),
        content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 50000),
        content_hash TEXT NOT NULL,
        created_by INTEGER,
        review_note TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(document_id, version_number),
        FOREIGN KEY (document_id) REFERENCES knowledge_documents(id) ON DELETE CASCADE,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_knowledge_versions_document ON knowledge_document_versions(document_id, version_number DESC);
      CREATE TABLE IF NOT EXISTS knowledge_chunks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        version_id INTEGER NOT NULL,
        document_id INTEGER NOT NULL,
        chunk_index INTEGER NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(version_id, chunk_index),
        FOREIGN KEY (version_id) REFERENCES knowledge_document_versions(id) ON DELETE CASCADE,
        FOREIGN KEY (document_id) REFERENCES knowledge_documents(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_document ON knowledge_chunks(document_id, version_id, chunk_index);
    `);
    db.prepare("INSERT INTO app_schema_migrations (name) VALUES (?)").run(migrationName);
  });
  migrate();

  const sourceNameMigration = db.transaction(() => {
    const migrationName = "202611180002-add-knowledge-source-name";
    if (db.prepare("SELECT name FROM app_schema_migrations WHERE name = ?").get(migrationName)) return;
    const columns = db.prepare("PRAGMA table_info(knowledge_documents)").all();
    if (!columns.some((column) => column.name === "source_name")) {
      db.exec("ALTER TABLE knowledge_documents ADD COLUMN source_name TEXT");
    }
    db.prepare("INSERT INTO app_schema_migrations (name) VALUES (?)").run(migrationName);
  });
  sourceNameMigration();

  const embeddingMigration = db.transaction(() => {
    const migrationName = "202611180003-add-knowledge-embeddings";
    if (db.prepare("SELECT name FROM app_schema_migrations WHERE name = ?").get(migrationName)) return;
    db.exec(`
      CREATE TABLE IF NOT EXISTS knowledge_chunk_embeddings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chunk_id INTEGER NOT NULL,
        document_id INTEGER NOT NULL,
        version_id INTEGER NOT NULL,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        dimensions INTEGER NOT NULL CHECK (dimensions > 0 AND dimensions <= 3072),
        embedding_json TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(chunk_id, provider, model, content_hash),
        FOREIGN KEY (chunk_id) REFERENCES knowledge_chunks(id) ON DELETE CASCADE,
        FOREIGN KEY (document_id) REFERENCES knowledge_documents(id) ON DELETE CASCADE,
        FOREIGN KEY (version_id) REFERENCES knowledge_document_versions(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_knowledge_embeddings_provider_model
        ON knowledge_chunk_embeddings(provider, model, document_id, version_id);
    `);
    db.prepare("INSERT INTO app_schema_migrations (name) VALUES (?)").run(migrationName);
  });
  embeddingMigration();

}
export default initializeKnowledgeSchema;
