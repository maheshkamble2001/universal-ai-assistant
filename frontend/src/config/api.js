import { env } from "./env.js";

export const API_BASE_URL = env.apiBaseUrl;
export const AI_API_BASE_URL = `${API_BASE_URL}/ai`;
export const CRYPTO_API_BASE_URL = `${API_BASE_URL}/crypto`;
