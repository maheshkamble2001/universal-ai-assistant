const PRESENTATION_MIME_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

export function parsePresentationDataUrl(input) {
  const match = typeof input?.dataUrl === "string"
    ? input.dataUrl.match(/^data:application\/vnd\.openxmlformats-officedocument\.presentationml\.presentation;base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  const fileName = String(input?.fileName || "presentation.pptx")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const encoded = match?.[1] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  const valid = Boolean(
    match
    && /\.pptx$/i.test(fileName)
    && bytes.length
    && bytes.toString("base64") === encoded
    && bytes.subarray(0, 2).toString("ascii") === "PK"
  );
  return {
    valid,
    fileName,
    mimeType: PRESENTATION_MIME_TYPE,
    encoded,
    bytes,
  };
}
