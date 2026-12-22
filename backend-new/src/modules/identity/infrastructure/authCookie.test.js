import test from "node:test";
import assert from "node:assert/strict";
import {
  clearAuthCookie,
  clearCsrfCookie,
  getAuthCookieName,
  getCsrfCookieName,
  hasValidCsrfToken,
  readAuthCookie,
  readCsrfCookie,
  setAuthCookie,
  setCsrfCookie,
} from "./authCookie.js";

function createResponse() {
  const headers = [];
  return {
    headers,
    append(name, value) {
      headers.push([name, value]);
    },
  };
}

test("uses a host-prefixed cookie name in production", () => {
  assert.equal(getAuthCookieName(true), "__Host-aether_session");
  assert.equal(getAuthCookieName(false), "aether_session");
});

test("sets an HttpOnly SameSite cookie and Secure in production", () => {
  const res = createResponse();
  setAuthCookie(res, "signed.jwt.token", { isProduction: true, maxAgeSeconds: 300 });
  assert.equal(res.headers.length, 1);
  assert.equal(res.headers[0][0], "Set-Cookie");
  assert.match(res.headers[0][1], /^__Host-aether_session=signed\.jwt\.token;/);
  assert.match(res.headers[0][1], /HttpOnly/);
  assert.match(res.headers[0][1], /SameSite=Lax/);
  assert.match(res.headers[0][1], /Secure/);
  assert.match(res.headers[0][1], /Max-Age=300/);
  assert.doesNotMatch(res.headers[0][1], /Domain=/i);
});

test("does not set Secure on the development cookie", () => {
  const res = createResponse();
  setAuthCookie(res, "token", { isProduction: false });
  assert.match(res.headers[0][1], /^aether_session=/);
  assert.doesNotMatch(res.headers[0][1], /Secure/);
});

test("rejects invalid tokens and cookie lifetimes", () => {
  const res = createResponse();
  assert.throws(() => setAuthCookie(res, "", {}), /valid authentication token/);
  assert.throws(() => setAuthCookie(res, "token", { maxAgeSeconds: 10 }), /at least 60 seconds/);
  assert.equal(res.headers.length, 0);
});

test("reads only the configured authentication cookie", () => {
  assert.equal(readAuthCookie({ headers: { cookie: "theme=dark; aether_session=token%2Evalue; other=x" } }), "token.value");
  assert.equal(readAuthCookie({ headers: { cookie: "__Host-aether_session=prod-token" } }, { isProduction: true }), "prod-token");
  assert.equal(readAuthCookie({ headers: { cookie: "theme=dark" } }), null);
});

test("returns null for malformed encoded cookie values", () => {
  assert.equal(readAuthCookie({ headers: { cookie: "aether_session=%E0%A4%A" } }), null);
});

test("clears the cookie using matching security attributes", () => {
  const res = createResponse();
  clearAuthCookie(res, { isProduction: true });
  assert.match(res.headers[0][1], /^__Host-aether_session=;/);
  assert.match(res.headers[0][1], /HttpOnly/);
  assert.match(res.headers[0][1], /SameSite=Lax/);
  assert.match(res.headers[0][1], /Secure/);
  assert.match(res.headers[0][1], /Max-Age=0/);
  assert.match(res.headers[0][1], /Expires=/);
});

test("requires an Express-compatible response", () => {
  assert.throws(() => setAuthCookie({}, "token"), /Express response/);
  assert.throws(() => clearAuthCookie({}), /Express response/);
});


test("sets a readable, random CSRF cookie with matching security policy", () => {
  const res = createResponse();
  const token = setCsrfCookie(res, { isProduction: true, maxAgeSeconds: 300 });
  assert.equal(token.length, 43);
  assert.equal(res.headers.length, 1);
  assert.match(res.headers[0][1], /^__Host-aether_csrf=/);
  assert.match(res.headers[0][1], /SameSite=Lax/);
  assert.match(res.headers[0][1], /Secure/);
  assert.doesNotMatch(res.headers[0][1], /HttpOnly/);
  assert.match(res.headers[0][1], /Max-Age=300/);
  assert.equal(getCsrfCookieName(true), "__Host-aether_csrf");
  assert.equal(getCsrfCookieName(false), "aether_csrf");
});

test("validates the CSRF cookie and request header using constant-time comparison", () => {
  const token = "csrf-token";
  const req = { headers: { cookie: "aether_csrf=csrf-token", "x-csrf-token": token } };
  assert.equal(readCsrfCookie(req), token);
  assert.equal(hasValidCsrfToken(req), true);
  assert.equal(hasValidCsrfToken({ headers: { cookie: "aether_csrf=csrf-token", "x-csrf-token": "other" } }), false);
  assert.equal(hasValidCsrfToken({ headers: { cookie: "aether_csrf=csrf-token" } }), false);
});

test("clears the CSRF cookie using matching attributes", () => {
  const res = createResponse();
  clearCsrfCookie(res, { isProduction: true });
  assert.match(res.headers[0][1], /^__Host-aether_csrf=;/);
  assert.match(res.headers[0][1], /Max-Age=0/);
  assert.match(res.headers[0][1], /Secure/);
  assert.doesNotMatch(res.headers[0][1], /HttpOnly/);
});
