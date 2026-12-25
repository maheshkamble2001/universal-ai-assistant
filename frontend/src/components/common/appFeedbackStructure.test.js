import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const feedbackSource = await readFile(new URL("./AppFeedback.jsx", import.meta.url), "utf8");
const appSource = await readFile(new URL("../../app/App.jsx", import.meta.url), "utf8");
const routesSource = await readFile(new URL("../../routes/index.jsx", import.meta.url), "utf8");
const loginSource = await readFile(new URL("../../features/auth/components/LoginPage.jsx", import.meta.url), "utf8");
const chatSource = await readFile(new URL("../../features/chat/components/ChatPage.jsx", import.meta.url), "utf8");

test("splash and route loading feedback expose accessible status states", () => {
  assert.match(feedbackSource, /export function SplashScreen/);
  assert.match(feedbackSource, /setTimeout\(\(\) => setVisible\(false\), 900\)/);
  assert.match(feedbackSource, /export function LoadingScreen/);
  assert.match(feedbackSource, /role="status"/);
  assert.match(appSource, /<Suspense fallback={<RouteLoadingFallback \/>}>/);
});

test("global error boundary is mounted around the application", () => {
  assert.match(feedbackSource, /export class AppErrorBoundary extends Component/);
  assert.match(feedbackSource, /componentDidCatch\(error, info\)/);
  assert.match(appSource, /<AppErrorBoundary>/);
  assert.match(appSource, /<\/AppErrorBoundary>/);
});

test("offline guard subscribes to and cleans up browser connectivity events", () => {
  assert.match(feedbackSource, /export function NetworkStatusGuard/);
  assert.match(feedbackSource, /addEventListener\("online", handleOnline\)/);
  assert.match(feedbackSource, /addEventListener\("offline", handleOffline\)/);
  assert.match(feedbackSource, /removeEventListener\("online", handleOnline\)/);
  assert.match(feedbackSource, /removeEventListener\("offline", handleOffline\)/);
  assert.match(appSource, /<NetworkStatusGuard>/);
});

test("API feedback uses safe categorized messages instead of raw server details", () => {
  assert.match(feedbackSource, /function getApiErrorPresentation\(error\)/);
  assert.match(feedbackSource, /export function ApiErrorScreen/);
  assert.match(feedbackSource, /export function ApiErrorNotice/);
  assert.match(feedbackSource, /The server couldn’t complete this request/);
  assert.doesNotMatch(feedbackSource, /<pre[^>]*>\{error\.stack\}/);
});

test("login service failures have retry and dismiss actions", () => {
  assert.match(loginSource, /const isServiceFailure = Boolean\(/);
  assert.match(loginSource, /<ApiErrorScreen error=\{errorDetails\}/);
  assert.match(loginSource, /onRetry=\{\(\) => window\.location\.reload\(\)\}/);
  assert.match(loginSource, /onDismiss=\{clearError\}/);
});

test("chat send and retry failures retain inline feedback and message retry", () => {
  assert.match(chatSource, /setApiErrorDetails\(\{ status: err\?\.status/);
  assert.match(chatSource, /setApiErrorDetails\(\{ status: retryError\?\.status/);
  assert.match(chatSource, /<ApiErrorNotice/);
  assert.match(chatSource, /onRetry=\{\(\) => void retryChatMessage\(index\)\}/);
});

test("unknown routes render the dedicated not-found screen", () => {
  assert.match(feedbackSource, /export function NotFoundScreen/);
  assert.match(routesSource, /<Route path="\*" element=\{<NotFoundScreen \/>\}/);
});
