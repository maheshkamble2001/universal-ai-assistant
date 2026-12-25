import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routesSource = await readFile(new URL("../../routes/index.jsx", import.meta.url), "utf8");
const flowSource = await readFile(new URL("./components/AuthFlowPages.jsx", import.meta.url), "utf8");
const loginSource = await readFile(new URL("./components/LoginPage.jsx", import.meta.url), "utf8");

function hasRoute(path) {
  return routesSource.includes(`<Route path="${path}"`);
}

test("authentication entry and recovery routes are registered", () => {
  for (const path of [
    "/login", "/login/continue", "/login/password", "/login/methods",
    "/signup", "/signup/email/details", "/signup/email/password",
    "/signup/email/preferences", "/signup/email/review", "/signup/email/complete",
    "/forgot-password", "/forgot-password/check-email", "/reset-password", "/verify-email",
  ]) assert.ok(hasRoute(path), `Missing route: ${path}`);
});

test("social sign-up and sign-in routes are registered for every provider", () => {
  for (const provider of ["google", "microsoft", "apple", "github", "facebook", "linkedin"]) {
    for (const segment of ["", "/authorize", "/complete"]) {
      assert.ok(hasRoute(`/signup/${provider}${segment}`), `Missing signup route: ${provider}${segment}`);
    }
    for (const segment of ["", "/authorize", "/complete"]) {
      assert.ok(hasRoute(`/sign-in/${provider}${segment}`), `Missing sign-in route: ${provider}${segment}`);
    }
  }
});

test("OTP, passkey and security-key routes are registered", () => {
  for (const method of ["email-otp", "phone-otp"]) {
    for (const segment of ["", "/verify", "/complete"]) {
      assert.ok(hasRoute(`/sign-in/${method}${segment}`), `Missing route: ${method}${segment}`);
    }
  }
  for (const method of ["passkey", "security-key"]) {
    for (const segment of ["", "/verify", "/complete"]) {
      assert.ok(hasRoute(`/sign-in/${method}${segment}`), `Missing route: ${method}${segment}`);
    }
  }
});

test("social signup completion screens require an explicit authorization preview flag", () => {
  for (const provider of ["Google", "Microsoft", "Apple", "GitHub", "Facebook", "LinkedIn"]) {
    const component = `function Signup${provider}CompletePreviewPage()`;
    const start = flowSource.indexOf(component);
    assert.notEqual(start, -1, `Missing completion component: ${component}`);
    const next = flowSource.indexOf("\nfunction ", start + component.length);
    const block = flowSource.slice(start, next === -1 ? start + 5000 : next);
    assert.match(block, /authorizationPreviewComplete !== true/, `Missing strict completion guard: ${provider}`);
  }
});

test("social sign-in completion screens require an explicit authorization preview flag", () => {
  for (const provider of ["Google", "Microsoft", "Apple", "GitHub", "Facebook", "LinkedIn"]) {
    const component = `function ${provider}SignInCompletePreviewPage()`;
    const start = flowSource.indexOf(component);
    assert.notEqual(start, -1, `Missing completion component: ${component}`);
    const next = flowSource.indexOf("\nfunction ", start + component.length);
    const block = flowSource.slice(start, next === -1 ? start + 5000 : next);
    assert.match(block, /authorizationPreviewComplete !== true/, `Missing strict completion guard: ${provider}`);
  }
});

test("password recovery screens require their preceding preview steps", () => {
  assert.match(flowSource, /recoveryStepComplete !== true/);
  assert.match(flowSource, /recoveryInstructionsPreviewComplete !== true/);
});

test("login and signup navigation destinations are present in the route table", () => {
  for (const path of ["/login/continue", "/login/password", "/login/methods", "/signup"]) {
    assert.ok(hasRoute(path), `Missing navigation destination: ${path}`);
  }
  assert.match(loginSource, /navigate\("\/login\/continue"/);
  assert.match(loginSource, /navigate\("\/login\/password"/);
});
