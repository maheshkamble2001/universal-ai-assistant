const DOCUMENT_DATA_URL_PATTERN = /^data:(application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|application\/vnd\.oasis\.opendocument\.text|text\/plain|text\/markdown|text\/x-yaml|text\/yaml|application\/x-yaml|application\/yaml|application\/sql|application\/x-sql|text\/x-sql|text\/x-log|application\/x-tex|text\/x-tex|text\/x-markdown|application\/octet-stream|application\/rtf|text\/rtf);base64,([A-Za-z0-9+/]+={0,2})$/;

export function parseDocumentDataUrl(input, index = 0) {
  const match = typeof input?.dataUrl === "string"
    ? input.dataUrl.match(DOCUMENT_DATA_URL_PATTERN)
    : null;
  const fileName = String(input?.fileName || ("document-" + (index + 1)))
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const mimeType = match?.[1] || "";
  const encoded = match?.[2] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);

  return {
    typeValid: Boolean(match),
    dataValid: Boolean(match && bytes.length > 0 && bytes.toString("base64") === encoded),
    fileName,
    mimeType,
    encoded,
    bytes,
  };
}
