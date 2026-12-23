export function parseSpreadsheetDataUrl(item, index = 0) {
  const match = typeof item?.dataUrl === "string"
    ? item.dataUrl.match(/^data:(text\/csv|application\/csv|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet|application\/vnd\.oasis\.opendocument\.spreadsheet);base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  const fileName = String(item?.fileName || `spreadsheet-${index + 1}`)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const mimeType = match?.[1] || "";
  const encoded = match?.[2] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);

  return {
    typeValid: Boolean(match),
    fileName,
    mimeType,
    bytes,
    isBase64Valid: Boolean(match && bytes.length > 0 && bytes.toString("base64") === encoded),
  };
}
