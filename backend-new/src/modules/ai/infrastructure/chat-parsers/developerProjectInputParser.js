const DATA_URL_PATTERN = /^data:(application\/zip|application\/x-tar|application\/gzip);base64,([A-Za-z0-9+/]+={0,2})$/;

export function parseDeveloperProjectDataUrl(input, index = 0) {
  const match = typeof input?.dataUrl === "string" ? input.dataUrl.match(DATA_URL_PATTERN) : null;
  const fileName = String(input?.fileName || \`developer-project-\${index + 1}.zip\`)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const lowerName = fileName.toLowerCase();
  const archiveType = lowerName.endsWith(".tar.gz") || lowerName.endsWith(".tgz")
    ? "tar.gz"
    : lowerName.endsWith(".tar")
      ? "tar"
      : lowerName.endsWith(".zip")
        ? "zip"
        : "";
  const mimeType = match?.[1] || "";
  const encoded = match?.[2] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  const isBase64Valid = Boolean(encoded && bytes.length && bytes.toString("base64") === encoded);
  const signatureValid = Boolean(
    (archiveType === "zip" && (bytes.subarray(0, 4).toString("hex") === "504b0304" || bytes.subarray(0, 4).toString("hex") === "504b0506"))
    || (archiveType === "tar" && bytes.length >= 512 && bytes.subarray(257, 262).toString("ascii") === "ustar")
    || (archiveType === "tar.gz" && bytes.subarray(0, 2).toString("hex") === "1f8b")
  );

  return { typeValid: Boolean(match && archiveType), fileName, archiveType, mimeType, encoded, bytes, isBase64Valid, signatureValid };
}
