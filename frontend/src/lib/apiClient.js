import { API_BASE_URL } from "../config/api.js";
import { secureApiRequest } from "./secureTransport.js";

export async function apiRequest(endpoint, options = {}) {
  const token = options.token || sessionStorage.getItem("accessToken");

  if (!token) {
    throw new Error("Please log in to continue.");
  }

  return secureApiRequest(endpoint, {
    ...options,
    token,
  });
}

export function buildQueryString(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) {
      query.set(key, String(value));
    }
  });

  const queryString = query.toString();
  return queryString ? `?${queryString}` : "";
}
