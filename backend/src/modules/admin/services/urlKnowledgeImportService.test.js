import test from "node:test";
import assert from "node:assert/strict";
import { fetchUrlKnowledgeSource } from "./urlKnowledgeImportService.js";

function response(statusCode, headers, body = "") {
  return { statusCode, headers, body: Buffer.from(body, "utf8") };
}

test("rejects local, private, credentialed and non-standard URLs before network access", async () => {
  let calls = 0;
  const dependencies = {
    resolveAddress: async () => { calls += 1; return "93.184.216.34"; },
    requestOnce: async () => { calls += 1; return response(200, { "content-type": "text/plain" }, "body"); },
  };
  for (const url of [
    "http://localhost/admin",
    "http://127.0.0.1/",
    "http://10.0.0.2/",
    "http://169.254.169.254/latest/meta-data/",
    "https://user:pass@example.com/",
    "ftp://example.com/file",
    "https://example.com:8443/",
    "http://printer.local/",
  ]) {
    await assert.rejects(fetchUrlKnowledgeSource(url, dependencies));
  }
  assert.equal(calls, 0);
});

test("rejects DNS results that include private or reserved addresses", async () => {
  await assert.rejects(fetchUrlKnowledgeSource("https://docs.example.com", {
    resolveAddress: async () => { throw Object.assign(new Error("private address"), { statusCode: 400 }); },
    requestOnce: async () => response(200, { "content-type": "text/plain" }, "should not run"),
  }), /private address/);
});

test("downloads public HTML, extracts title and readable text without executing scripts", async () => {
  const result = await fetchUrlKnowledgeSource("https://docs.example.com/guide#section", {
    resolveAddress: async () => "93.184.216.34",
    requestOnce: async (url, address, limits) => {
      assert.equal(url.hostname, "docs.example.com");
      assert.equal(address, "93.184.216.34");
      assert.equal(limits.maxBytes, 2 * 1024 * 1024);
      return response(200, { "content-type": "text/html; charset=utf-8" },
        "<html><head><title>Guide &amp; Setup</title><script>alert(1)</script></head><body><h1>Welcome</h1><p>Read the <strong>secure guide</strong>.</p><style>.hidden{}</style></body></html>");
    },
  });
  assert.equal(result.title, "Guide & Setup");
  assert.match(result.content, /Welcome/);
  assert.match(result.content, /secure guide/);
  assert.doesNotMatch(result.content, /alert|hidden/);
  assert.equal(result.sourceUrl, "https://docs.example.com/guide");
  assert.equal(result.redirectCount, 0);
});

test("follows a limited redirect and revalidates the redirected hostname", async () => {
  const checked = [];
  const result = await fetchUrlKnowledgeSource("https://docs.example.com/start", {
    resolveAddress: async (hostname) => { checked.push(hostname); return "93.184.216.34"; },
    requestOnce: async (url) => url.pathname === "/start"
      ? response(302, { location: "https://cdn.example.com/final" })
      : response(200, { "content-type": "text/plain" }, "Final page text"),
  });
  assert.deepEqual(checked, ["docs.example.com", "cdn.example.com"]);
  assert.equal(result.sourceName, "cdn.example.com");
  assert.equal(result.content, "Final page text");
  assert.equal(result.redirectCount, 1);
});

test("rejects redirects to private destinations", async () => {
  let requestCount = 0;
  await assert.rejects(fetchUrlKnowledgeSource("https://docs.example.com/start", {
    resolveAddress: async (hostname) => {
      if (hostname === "internal.example.com") throw Object.assign(new Error("private destination"), { statusCode: 400 });
      return "93.184.216.34";
    },
    requestOnce: async () => {
      requestCount += 1;
      return response(302, { location: "http://127.0.0.1/admin" });
    },
  }));
  assert.equal(requestCount, 1);
});

test("rejects unsupported content types, oversized bodies and empty pages", async () => {
  await assert.rejects(fetchUrlKnowledgeSource("https://docs.example.com", {
    resolveAddress: async () => "93.184.216.34",
    requestOnce: async () => response(200, { "content-type": "application/json" }, '{"secret":true}'),
  }), /Only HTML/);
  await assert.rejects(fetchUrlKnowledgeSource("https://docs.example.com", {
    resolveAddress: async () => "93.184.216.34",
    requestOnce: async () => ({ statusCode: 200, headers: { "content-type": "text/plain" }, body: Buffer.alloc(2 * 1024 * 1024 + 1) }),
  }), /2 MB/);
  await assert.rejects(fetchUrlKnowledgeSource("https://docs.example.com", {
    resolveAddress: async () => "93.184.216.34",
    requestOnce: async () => response(200, { "content-type": "text/html" }, "<html><script>only script</script></html>"),
  }), /No readable text/);
});

test("rejects invalid UTF-8 and non-success HTTP responses", async () => {
  await assert.rejects(fetchUrlKnowledgeSource("https://docs.example.com", {
    resolveAddress: async () => "93.184.216.34",
    requestOnce: async () => ({ statusCode: 200, headers: { "content-type": "text/plain" }, body: Buffer.from([0xc3, 0x28]) }),
  }), /valid UTF-8/);
  await assert.rejects(fetchUrlKnowledgeSource("https://docs.example.com", {
    resolveAddress: async () => "93.184.216.34",
    requestOnce: async () => response(503, { "content-type": "text/plain" }, "unavailable"),
  }), /HTTP 503/);
});
