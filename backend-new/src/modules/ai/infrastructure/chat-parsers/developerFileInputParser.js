import { normalizeDeveloperRelativePath } from "./developerFileParser.js";

const DEVELOPER_FILE_EXTENSIONS = new Set([
  ".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".py", ".java", ".c", ".h", ".cpp", ".hpp", ".cs", ".go", ".rs", ".php", ".rb", ".html", ".css", ".scss", ".vue", ".svelte", ".json", ".xml", ".yaml", ".yml", ".toml", ".ini", ".sql", ".prisma", ".graphql", ".sh", ".bash", ".ps1", ".bat", ".md", ".mdx", ".txt", ".gitignore", ".dockerignore", ".editorconfig", ".npmrc", ".nvmrc", ".properties", ".gradle", ".kt", ".swift", ".dart", ".ipynb",
]);
const DEVELOPER_FILE_NAMES = new Set(["dockerfile", "makefile", "procfile", "gemfile", "rakefile", "license"]);

export function parseDeveloperFileDataUrl(item, index = 0) {
  const match = typeof item?.dataUrl === "string"
    ? item.dataUrl.match(/^data:application\/octet-stream;base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  const fileName = String(item?.fileName || `source-${index + 1}`)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const safeRelativePath = normalizeDeveloperRelativePath(fileName, item?.relativePath);
  const lowerName = fileName.toLowerCase();
  const extension = lowerName.startsWith(".") && !lowerName.slice(1).includes(".")
    ? lowerName
    : lowerName.includes(".") ? lowerName.slice(lowerName.lastIndexOf(".")) : "";
  const isSecret = /^\.env(?!\.example$|\.sample$|\.template$)/i.test(fileName)
    || /(^|[-_.])(secret|credential|password|private[-_.]?key)([-_.]|$)/i.test(fileName)
    || /\.(pem|key|p12|pfx|keystore|jks)$/i.test(fileName);
  const encoded = match?.[1] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  const isSupportedFile = DEVELOPER_FILE_EXTENSIONS.has(extension) || DEVELOPER_FILE_NAMES.has(lowerName);

  return {
    typeValid: Boolean(match && isSupportedFile && !isSecret),
    fileName,
    safeRelativePath,
    encoded,
    bytes,
    isBase64Valid: Boolean(match && bytes.length > 0 && bytes.toString("base64") === encoded),
  };
}
