import { secureApiRequest, resetSecureTransportSession } from "../../../lib/secureTransport.js";

function createApiError(message, { data, status, code } = {}) {
  const error = new Error(message);
  if (data !== undefined) error.data = data;
  if (status !== undefined) error.status = status;
  if (code) error.code = code;
  return error;
}

function ensureSuccess(result, fallbackMessage) {
  if (!result?.success) {
    throw createApiError(result?.message || fallbackMessage, {
      data: result,
      code: result?.code,
    });
  }
  return result;
}

function getResponseUser(data) {
  return data?.user ?? data?.profile ?? data;
}

function clearLocalAuthentication() {
  sessionStorage.removeItem("accessToken");
  sessionStorage.removeItem("user");
  resetSecureTransportSession();
}

async function authenticatedRequest(endpoint, { method = "GET", body } = {}) {
  try {
    return ensureSuccess(
      await secureApiRequest(endpoint, { method, body }),
      "Unable to complete the account request.",
    );
  } catch (error) {
    if (error?.status === 401) clearLocalAuthentication();
    throw error;
  }
}

export async function authenticateMasterAdmin(email, password) {
  const normalizedEmail = typeof email === "string" ? email.trim() : "";
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalizedEmail)) {
    throw createApiError("Please enter a valid email address.", { status: 400, code: "VALIDATION_ERROR" });
  }
  if (typeof password !== "string" || password.length === 0) {
    throw createApiError("Please enter your password.", { status: 400, code: "VALIDATION_ERROR" });
  }

  ensureSuccess(
    await secureApiRequest("/auth/login", {
      method: "POST",
      body: { email: normalizedEmail, password },
      anonymousSession: true,
    }),
    "Login failed.",
  );

  // The login response sets the HttpOnly session cookie. Start a fresh,
  // identity-bound encrypted session before requesting the protected profile.
  resetSecureTransportSession();
  try {
    const profileResult = await authenticatedRequest("/auth/me");
    const user = getResponseUser(profileResult.data);
    const isMasterAdmin =
      user?.isMasterAdmin === true ||
      user?.isMasterAdmin === 1 ||
      user?.isMasterAdmin === "1";
    if (!user || !isMasterAdmin || Number(user.roleId) !== 1) {
      throw createApiError("Master Admin access is required.", { status: 403, code: "MASTER_ADMIN_REQUIRED" });
    }
    return { user };
  } catch (error) {
    clearLocalAuthentication();
    throw error;
  }
}

export async function getCurrentUser() {
  const result = await authenticatedRequest("/auth/me");
  return getResponseUser(result.data);
}

export async function logoutCurrentSession() {
  const result = await authenticatedRequest("/auth/logout", { method: "POST" });
  clearLocalAuthentication();
  return result;
}

export async function getActiveSessions() {
  const result = await authenticatedRequest("/auth/sessions");
  return Array.isArray(result.data) ? result.data : [];
}

export async function revokeOtherSessions() {
  const result = await authenticatedRequest("/auth/sessions/revoke-others", {
    method: "POST",
  });
  return result.data ?? { revokedCount: 0 };
}
