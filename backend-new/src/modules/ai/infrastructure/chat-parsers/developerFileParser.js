export function extractDeveloperSourceFile(bytes) {
  const sourceText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (sourceText.includes("\u0000")) {
    throw Object.assign(new Error("Binary files are not supported as developer source."), {
      code: "CHAT_DEVELOPER_FILE_BINARY",
    });
  }
  return sourceText.slice(0, 80_000);
}
