export function extractDeveloperSourceFile(bytes) {
  const sourceText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (sourceText.includes("\\u0000")) {
    throw Object.assign(new Error("Binary files are not supported as developer source."), {
      code: "CHAT_DEVELOPER_FILE_BINARY",
    });
  }
  return sourceText.slice(0, 80_000);
}

export function normalizeDeveloperRelativePath(fileName, relativePath) {
  const rawRelativePath = typeof relativePath === "string"
    ? relativePath.replace(/\\\\/g, "/")
    : fileName;
  const isSafe = typeof rawRelativePath === "string"
    && rawRelativePath.trim().length > 0
    && rawRelativePath
      .split("/")
      .filter(Boolean)
      .every((part) => part !== "." && part !== ".." && /^[a-zA-Z0-9._@+ -]{1,100}$/.test(part))
    && !rawRelativePath.startsWith("/")
    && !/^[a-zA-Z]:/.test(rawRelativePath);

  return isSafe ? rawRelativePath.slice(0, 240) : fileName;
}
