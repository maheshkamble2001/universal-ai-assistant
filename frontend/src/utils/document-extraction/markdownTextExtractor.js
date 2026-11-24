const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 50000;

function decodeEntities(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, token) => {
    const normalized = token.toLowerCase();
    if (normalized === "amp") return "&";
    if (normalized === "lt") return "<";
    if (normalized === "gt") return ">";
    if (normalized === "quot") return '"';
    if (normalized === "apos" || normalized === "#39") return "'";
    if (normalized === "nbsp") return " ";
    const codePoint = normalized.startsWith("#x")
      ? Number.parseInt(normalized.slice(2), 16)
      : Number.parseInt(normalized.slice(1), 10);
    return Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
      ? String.fromCodePoint(codePoint)
      : entity;
  });
}

function stripMarkdown(source) {
  const withoutUnsafeBlocks = source
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|iframe|object|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ");
  const lines = withoutUnsafeBlocks.split(/\r?\n/);
  const output = [];
  let fence = null;

  for (const originalLine of lines) {
    const fenceMatch = originalLine.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!fence) fence = marker;
      else if (fence === marker) fence = null;
      continue;
    }
    let line = originalLine;
    if (/^\s{0,3}([-*_]\s*){3,}$/.test(line)) continue;
    if (/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)) continue;
    if (fence) {
      output.push(line);
      continue;
    }

    line = line
      .replace(/^\s{0,3}#{1,6}\s+/, "")
      .replace(/^\s{0,3}>\s?/, "")
      .replace(/^\s{0,3}(?:[-+*]|\d+[.)])\s+/, "")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\((?:<[^>]*>|[^)]*)\)/g, "$1")
      .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
      .replace(/\[([^\]]+)\]\s*\[[^\]]*\]/g, "$1")
      .replace(/!?\[([^\]]+)\]/g, "$1")
      .replace(/<((?:https?:\/\/|mailto:)[^>]+)>/gi, "$1")
      .replace(/<\/?[A-Za-z][^>]*>/g, " ")
      .replace(/\\([\\`*_{}\[\]()#+.!|>~-])/g, "$1")
      .replace(/(`{1,3})(.*?)\1/g, "$2")
      .replace(/\*\*(.*?)\*\*|__(.*?)__/g, "$1$2")
      .replace(/\*(.*?)\*|_(.*?)_/g, "$1$2")
      .replace(/~~(.*?)~~/g, "$1")
      .replace(/\s*\|\s*/g, " | ")
      .trim();
    if (line) output.push(line);
  }

  return decodeEntities(output.join("\n")).replace(/[\t ]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export async function extractMarkdownText(file) {
  if (!file || !/\.(md|markdown)$/i.test(file.name || "")) {
    throw new Error("Choose a .md or .markdown document.");
  }
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_FILE_BYTES) {
    throw new Error("Markdown file must be between 1 byte and 5 MB.");
  }

  let source;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new Error("Markdown file must contain valid UTF-8 text.");
  }
  if (!source.trim()) throw new Error("Markdown file is empty.");
  const text = stripMarkdown(source);
  if (!text) throw new Error("No readable text was found in this Markdown document.");
  if (text.length > MAX_EXTRACTED_CHARACTERS) {
    throw new Error("Extracted Markdown text exceeds 50,000 characters. Split the document into smaller parts.");
  }
  return text;
}
