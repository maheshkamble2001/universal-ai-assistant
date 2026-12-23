const HTML_DOCUMENT_DATA_URL_PATTERN = /^data:(text\/html|application\/xhtml\+xml);base64,([A-Za-z0-9+/]+={0,2})$/;

export function parseHtmlDocumentDataUrl(input, index = 0) {
  const match = typeof input?.dataUrl === "string"
    ? input.dataUrl.match(HTML_DOCUMENT_DATA_URL_PATTERN)
    : null;
  const fileName = String(input?.fileName || \`web-document-\${index + 1}.html\`)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const mimeType = match?.[1] || "";
  const encoded = match?.[2] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  const typeValid = Boolean(match && /\.(?:html?|xhtml)$/i.test(fileName));
  const dataValid = Boolean(match && bytes.length && bytes.toString("base64") === encoded && !bytes.includes(0));
  return { typeValid, dataValid, fileName, mimeType, encoded, bytes };
}
