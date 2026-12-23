export function parseStructuredDataInput(item, index) {
  const match = typeof item?.dataUrl === "string"
    ? item.dataUrl.match(/^data:(application\/json|text\/xml|application\/xml);base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  const fallbackFileName = "structured-data-" + (index + 1);
  const fileName = String(item?.fileName || fallbackFileName).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const extension = fileName.toLowerCase().slice(fileName.lastIndexOf("."));
  const mimeType = match?.[1];
  const encoded = match?.[2] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  const isJson = extension === ".json" && mimeType === "application/json";
  const isXml = extension === ".xml" && ["text/xml", "application/xml"].includes(mimeType);

  return {
    fileName,
    extension,
    mimeType,
    bytes,
    hasSupportedDataUrl: Boolean(match),
    isBase64Valid: bytes.length > 0 && bytes.toString("base64") === encoded,
    isJson,
    isXml,
  };
}
