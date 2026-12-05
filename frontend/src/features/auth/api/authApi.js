import { API_BASE_URL } from "../../../config/api.js";

async function readResponse(response, fallbackMessage) {
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(fallbackMessage);
  }
  if (!response.ok || !result?.success) {
    const error = new Error(result?.message || fallbackMessage);
    error.status = response.status;
    error.data = result;
    throw error;
  }
  return result;
}

async function authenticatedRequest(endpoint, { token, method = "GET", body } = {}) {
  if (!token) {
    throw new Error("Please log in to continue.");
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  return readResponse(response, "Unable to complete the account request.");
}

export async function authenticateMasterAdmin(email, password) {
  const loginResponse = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const loginResult = await readResponse(loginResponse, "Login failed.");
  const token = loginResult.data?.accessToken;

  if (!token) {
    throw new Error("The login response did not contain an access token.");
  }

  // Verify the token against the legacy backend's protected profile endpoint.
  const profileResult = await authenticatedRequest("/auth/me", { token });
  const user = profileResult.data?.user ?? profileResult.data;
  const isMasterAdmin =
    user?.isMasterAdmin === true ||
    user?.isMasterAdmin === 1 ||
    user?.isMasterAdmin === "1";
  const isMasterAdminRole = Number(user?.roleId) === 1;

  if (!isMasterAdmin || !isMasterAdminRole) {
    throw new Error("Master Admin access is required.");
  }

  return { token, user };
}

export async function getCurrentUser(token = sessionStorage.getItem("accessToken")) {
  const result = await authenticatedRequest("/auth/me", { token });
  return result.data?.user ?? result.data;
}

export async function logoutCurrentSession(token = sessionStorage.getItem("accessToken")) {
  return authenticatedRequest("/auth/logout", { token, method: "POST" });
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
