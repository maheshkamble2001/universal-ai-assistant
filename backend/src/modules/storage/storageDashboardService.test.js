import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeStorageSchema } from "../../../database/schema/storageSchema.js";
import { getStorageOverview } from "./storageDashboardService.js";

test("reports provider capacity and separates allocation usage by purpose", () => {
  const db = new Database(":memory:");
  initializeStorageSchema(db);
  db.prepare(`
    INSERT INTO storage_provider_accounts
      (id, provider_key, display_name, quota_bytes, used_bytes, connection_status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run("drive-main", "google-drive", "Google Drive", 1000, 250, "connected");
  db.prepare(`
    INSERT INTO storage_allocation_buckets
      (id, bucket_key, display_name, purpose, resource_type, scope_type, used_bytes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run("docs-shared", "docs", "Documents", "Knowledge documents", "documents", "shared", 120);

  const result = getStorageOverview(db);
  assert.equal(result.summary.totalCapacityBytes, 1000);
  assert.equal(result.summary.totalUsedBytes, 250);
  assert.equal(result.summary.totalAvailableBytes, 750);
  assert.equal(result.providers[0].availableBytes, 750);
  assert.equal(result.allocations[0].resourceType, "documents");
  assert.equal(result.allocations[0].usedBytes, 120);
  assert.equal(result.allocations[0].unknownAllocationCount, 1);
  db.close();
});

test("keeps provider totals unknown instead of treating missing quota as zero", () => {
  const db = new Database(":memory:");
  initializeStorageSchema(db);
  db.prepare(`
    INSERT INTO storage_provider_accounts
      (id, provider_key, display_name, quota_bytes, used_bytes, connection_status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run("provider-unknown", "unconfigured", "Unconfigured Provider", null, null, "unknown");

  const result = getStorageOverview(db);
  assert.equal(result.summary.totalCapacityBytes, null);
  assert.equal(result.summary.totalUsedBytes, null);
  assert.equal(result.summary.totalAvailableBytes, null);
  assert.equal(result.summary.capacityUnknownProviders, 1);
  db.close();
});
