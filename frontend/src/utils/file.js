export function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size < 0) return "—";
  if (size < 1024) return `${size} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = size / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
  return `${value.toFixed(1)} ${units[index]}`;
}

export function getFileExtension(filename = "") {
  const name = String(filename);
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(index + 1).toLowerCase() : "";
}

export function isAllowedFile(file, { extensions = [], maxSizeBytes = Infinity } = {}) {
  if (!file || file.size > maxSizeBytes) return false;
  return extensions.length === 0 || extensions.map((item) => item.replace(/^\./, "").toLowerCase()).includes(getFileExtension(file.name));
}
