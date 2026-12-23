const EPUB_DATA_URL_PATTERN = /^data:application\/epub\+zip;base64,([A-Za-z0-9+/]+={0,2})$/;

export function parseEpubDataUrl(input) {
  const match = typeof input?.dataUrl === "string" ? input.dataUrl.match(EPUB_DATA_URL_PATTERN) : null;
  const fileName = String(input?.fileName || "book.epub")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const encoded = match?.[1] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  const valid = Boolean(
    match
    && /\.epub$/i.test(fileName)
    && bytes.length
    && bytes.toString("base64") === encoded
    && bytes.subarray(0, 2).toString("ascii") === "PK"
  );
  return { valid, fileName, mimeType: "application/epub+zip", encoded, bytes };
}
