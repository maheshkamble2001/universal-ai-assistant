import { API_BASE_URL } from "../../../config/api.js";

async function readResponse(response, fallbackMessage) {
  const result = await response.json();
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || fallbackMessage);
  }
  return result;
}

export async function authenticateMasterAdmin(email, password) {
  const loginResponse = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const loginResult = await readResponse(loginResponse, "Login failed.");
  const token = loginResult.data?.accessToken;

  if (!token) {
    throw new Error("The login response did not contain an access token.");
  }

  const profileResponse = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const profileResult = await readResponse(profileResponse, "Unable to verify your account.");
  const user = profileResult.data?.user;

  if (!user?.isMasterAdmin) {
    throw new Error("Master Admin access is required.");
  }

  return { token, user };
}
