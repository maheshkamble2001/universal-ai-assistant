-- Apply to the Prisma PostgreSQL database (provider/model ownership).
-- Idempotent; does not modify existing provider credentials or model records.
CREATE TABLE IF NOT EXISTS ai_provider_reporting_credentials (
  provider_slug TEXT PRIMARY KEY,
  encrypted_api_key TEXT NOT NULL,
  encryption_iv TEXT NOT NULL,
  encryption_auth_tag TEXT NOT NULL,
  updated_by INTEGER NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
