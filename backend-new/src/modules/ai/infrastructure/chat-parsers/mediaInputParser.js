import { parseAudioDataUrl } from "./audioParser.js";
import { parseVideoDataUrl } from "./videoParser.js";

function sanitizeMediaFileName(value, fallback) {
  return String(value || fallback)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
}

export function parseAudioInput(input) {
  return {
    fileName: sanitizeMediaFileName(input?.fileName, "voice-recording"),
    parsed: parseAudioDataUrl(input?.dataUrl),
  };
}

export function parseVideoInput(input) {
  return {
    fileName: sanitizeMediaFileName(input?.fileName, "video"),
    parsed: parseVideoDataUrl(input?.dataUrl),
  };
}
