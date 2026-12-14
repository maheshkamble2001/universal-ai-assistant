import test from "node:test";
import assert from "node:assert/strict";
import { createStorageFileReference, parseStorageFileReference } from "./storageFileReference.js";

test("storage references round-trip while remaining scoped to the authenticated owner", () => {
  const id = createStorageFileReference("supabase-storage", "users/42/images/original/photo.png");
  assert.match(id, /^sp1_/);
  assert.deepEqual(parseStorageFileReference(id, 42), {
    providerId: "supabase-storage",
    key: "users/42/images/original/photo.png",
  });
  assert.equal(parseStorageFileReference(id, 43), null);
});

test("storage references reject traversal, absolute paths and invalid provider ids", () => {
  const malicious = "sp1_" + Buffer.from(JSON.stringify({
    providerId: "supabase-storage",
    key: "users/42/../../users/43/private.txt",
  })).toString("base64url");
  assert.equal(parseStorageFileReference(malicious, 42), null);
  const absolute = "sp1_" + Buffer.from(JSON.stringify({
    providerId: "supabase-storage",
    key: "users/42//etc/passwd",
  })).toString("base64url");
  assert.equal(parseStorageFileReference(absolute, 42), null);
  const badProvider = "sp1_" + Buffer.from(JSON.stringify({
    providerId: "../s3",
    key: "users/42/file.txt",
  })).toString("base64url");
  assert.equal(parseStorageFileReference(badProvider, 42), null);
});
