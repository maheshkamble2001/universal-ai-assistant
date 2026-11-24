const rawApiBaseUrl = import.meta.env?.VITE_API_BASE_URL?.trim();

export const env = Object.freeze({
  apiBaseUrl: (rawApiBaseUrl || "http://localhost:5000/api").replace(/\\/+$/, ""),
  isDevelopment: Boolean(import.meta.env?.DEV),
  isProduction: Boolean(import.meta.env?.PROD),
});
