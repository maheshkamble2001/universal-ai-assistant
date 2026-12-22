import test from "node:test";
import assert from "node:assert/strict";
import { createAuthController } from "./createAuthController.js";

function createResponse() {
  return {
    headers: [],
    statusCode: null,
    body: null,
    append(name, value) {
      this.headers.push([name, value]);
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("login stores the access token only in an HttpOnly cookie", async () => {
  const response = createResponse();
  const controller = createAuthController({
    isProduction: true,
    authService: {
      async login() {
        return {
          accessToken: "sensitive-access-token",
          user: { id: 7, roleId: 1, isMasterAdmin: true },
        };
      },
      async logout() {},
    },
  });

  await controller.login({ body: { email: "admin@example.com", password: "secret" } }, response, (error) => {
    throw error;
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.success, true);
  assert.deepEqual(response.body.data.user, { id: 7, roleId: 1, isMasterAdmin: true });
  assert.equal(Object.hasOwn(response.body.data, "accessToken"), false);
  const cookies = response.headers.filter(([name]) => name.toLowerCase() === "set-cookie").map(([, value]) => value);
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], /^__Host-aether_session=/);
  assert.match(cookies[0], /HttpOnly/);
  assert.match(cookies[0], /Secure/);
  assert.match(cookies[1], /^__Host-aether_csrf=/);
  assert.doesNotMatch(cookies[1], /HttpOnly/);
});
