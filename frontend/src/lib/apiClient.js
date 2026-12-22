import { secureApiRequest } from "./secureTransport.js";

export async function apiRequest(endpoint, options = {}) {
  return secureApiRequest(endpoint, options);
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
