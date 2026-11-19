const configuredApiBaseUrl = import.meta.env?.VITE_API_BASE_URL?.trim();

export const API_BASE_URL = (
  configuredApiBaseUrl || "http://localhost:5000/api"
).replace(/\/+$/, "");

export const AI_API_BASE_URL = `${API_BASE_URL}/ai`;
export const CRYPTO_API_BASE_URL = `${API_BASE_URL}/crypto`;
