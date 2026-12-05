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

async function authenticatedRequest(endpoint, { token, method = "GET", body } = {}) {
  if (!token) {
    throw createApiError("Please log in to continue.", { status: 401, code: "AUTHENTICATION_REQUIRED" });
  }

  try {
    return ensureSuccess(
      await secureApiRequest(endpoint, { token, method, body }),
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

  const loginResult = ensureSuccess(
    await secureApiRequest("/auth/login", {
      method: "POST",
      body: { email: normalizedEmail, password },
    }),
    "Login failed.",
  );
  const token = loginResult.data?.accessToken;
  if (typeof token !== "string" || token.length < 16) {
    throw createApiError("The login response did not contain a valid access token.", {
      data: loginResult,
      code: "INVALID_LOGIN_RESPONSE",
    });
  }

  // Confirm the issued token through the encrypted protected profile endpoint.
  const profileResult = await authenticatedRequest("/auth/me", { token });
  const user = getResponseUser(profileResult.data);
  const isMasterAdmin =
    user?.isMasterAdmin === true ||
    user?.isMasterAdmin === 1 ||
    user?.isMasterAdmin === "1";
  if (!user || !isMasterAdmin || Number(user.roleId) !== 1) {
    throw createApiError("Master Admin access is required.", { status: 403, code: "MASTER_ADMIN_REQUIRED" });
  }

  return { token, user };
}

export async function getCurrentUser(token = sessionStorage.getItem("accessToken")) {
  const result = await authenticatedRequest("/auth/me", { token });
  return getResponseUser(result.data);
}

export async function logoutCurrentSession(token = sessionStorage.getItem("accessToken")) {
  const result = await authenticatedRequest("/auth/logout", { token, method: "POST" });
  clearLocalAuthentication();
  return result;
}

export async function getActiveSessions(token = sessionStorage.getItem("accessToken")) {
  const result = await authenticatedRequest("/auth/sessions", { token });
  return Array.isArray(result.data) ? result.data : [];
}

export async function revokeOtherSessions(token = sessionStorage.getItem("accessToken")) {
  const result = await authenticatedRequest("/auth/sessions/revoke-others", {
    token,
    method: "POST",
  });
  return result.data ?? { revokedCount: 0 };
}
