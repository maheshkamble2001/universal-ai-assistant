import test from "node:test";
import assert from "node:assert/strict";
import { parsePublicWebsiteUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/websiteParser.js";

test("accepts public HTTPS website URLs and returns normalized metadata", () => {
  assert.deepEqual(parsePublicWebsiteUrl("  https://Example.com/articles?id=1  "), {
    valid: true,
    url: "https://example.com/articles?id=1",
    displayUrl: "https://example.com/articles",
    host: "example.com",
  });
});

test("rejects non-HTTPS, credentialed and explicit-port URLs", () => {
  for (const value of [
    "http://example.com",
    "ftp://example.com/file",
    "https://user@example.com",
    "https://user:secret@example.com",
    "https://example.com:8443/path",
  ]) {
    assert.equal(parsePublicWebsiteUrl(value).valid, false, value);
  }
});

test("rejects local, private, numeric and reserved host names", () => {
  for (const value of [
    "https://localhost",
    "https://app.localhost",
    "https://router.local",
    "https://service.internal",
    "https://example.test",
    "https://example.invalid",
    "https://device.lan",
    "https://host.home.arpa",
    "https://hidden.onion",
    "https://intranet.corp",
    "https://127.0.0.1",
    "https://192.168.1.10",
    "https://[::1]",
    "https://singlelabel",
  ]) {
    assert.equal(parsePublicWebsiteUrl(value).valid, false, value);
  }
});

test("rejects malformed and oversized URLs", () => {
  assert.equal(parsePublicWebsiteUrl("not a URL").valid, false);
  assert.equal(parsePublicWebsiteUrl("https://").valid, false);
  assert.equal(parsePublicWebsiteUrl("https://example.com/" + "a".repeat(2050)).valid, false);
});
