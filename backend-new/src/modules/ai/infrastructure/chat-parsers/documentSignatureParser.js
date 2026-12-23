const TEXT_DOCUMENT_EXTENSIONS = new Set([".txt", ".md", ".log", ".yaml", ".yml", ".sql", ".tex"]);
const TEXT_DOCUMENT_MIME_TYPES = new Set([
  "text/plain", "text/markdown", "text/x-markdown", "text/x-yaml", "text/yaml",
  "application/x-yaml", "application/yaml", "application/sql", "application/x-sql",
  "text/x-sql", "text/x-log", "application/x-tex", "text/x-tex", "application/octet-stream",
]);

export function inspectDocumentSignature({ fileName, mimeType, bytes } = {}) {
  if (typeof fileName !== "string" || typeof mimeType !== "string" || !Buffer.isBuffer(bytes)) {
    return { isPdf: false, isDocx: false, isOdt: false, isRtf: false, isText: false };
  }

  const isPdf = mimeType === "application/pdf" && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  const isDocx = mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    && bytes.subarray(0, 2).toString("ascii") === "PK";
  const isOdt = mimeType === "application/vnd.oasis.opendocument.text"
    && bytes.subarray(0, 2).toString("ascii") === "PK";
  const isRtf = ["application/rtf", "text/rtf"].includes(mimeType)
    && /^\\{\\rtf[0-9]?/i.test(bytes.subarray(0, 32).toString("latin1"));
  const extension = fileName.toLowerCase().match(/\\.[^.]+$/)?.[0] || "";
  const isText = TEXT_DOCUMENT_MIME_TYPES.has(mimeType)
    && TEXT_DOCUMENT_EXTENSIONS.has(extension)
    && !bytes.includes(0);

  return { isPdf, isDocx, isOdt, isRtf, isText };
}
