import { hasValidVideoSignature } from "./mediaSignatureParser.js";

export function parseVideoDataUrl(dataUrl) {
  const match = typeof dataUrl === "string"
    ? dataUrl.match(/^data:(video\/(?:mp4|webm|quicktime|x-msvideo|x-matroska));base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  if (!match) return null;
  const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
  return {
    mimeType,
    encoded,
    bytes,
    isBase64Valid: bytes.length > 0 && bytes.toString("base64") === encoded,
    signatureValid: hasValidVideoSignature(mimeType, bytes),
  };
}
