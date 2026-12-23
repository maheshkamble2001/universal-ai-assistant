import { hasValidImageSignature } from "./imageSignatureParser.js";

export function parseImageDataUrl(dataUrl) {
  const match = typeof dataUrl === "string"
    ? dataUrl.match(/^data:(image\\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  if (!match) return null;
  const mimeType = match[1];
  const encoded = match[2];
  const bytes = Buffer.from(encoded, "base64");
  return {
    mimeType,
    encoded,
    bytes,
    isBase64Valid: bytes.length > 0 && bytes.toString("base64") === encoded,
    signatureValid: hasValidImageSignature(mimeType, bytes),
  };
}
