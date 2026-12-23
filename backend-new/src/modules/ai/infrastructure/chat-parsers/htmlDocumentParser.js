function decodeHtmlEntities(value) {
  return value.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (entity, token) => {
    const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
    if (token[0] !== "#") return named[token.toLowerCase()] ?? entity;
    const numeric = token[1]?.toLowerCase() === "x" ? Number.parseInt(token.slice(2), 16) : Number.parseInt(token.slice(1), 10);
    return Number.isFinite(numeric) && numeric > 0 && numeric <= 0x10ffff && !(numeric >= 0xd800 && numeric <= 0xdfff) ? String.fromCodePoint(numeric) : " ";
  });
}

export function extractHtmlDocument(bytes, maxCharacters = 100_000) {
  const html = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (!/<(?:!doctype\s+html|html|head|body|title|main|article|p|div|h[1-6])\b/i.test(html)) throw Object.assign(new Error("The file does not contain recognizable HTML markup."), { code: "CHAT_HTML_DOCUMENT_INVALID" });
  const title = decodeHtmlEntities((html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 500);
  const metaDescription = decodeHtmlEntities((html.match(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i)?.[1] || html.match(/<meta\b[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']description["'][^>]*>/i)?.[1] || "").trim()).slice(0, 2000);
  const visibleHtml = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<(?:script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*\/?>/gi, " ").replace(/<br\b[^>]*>|<\/(?:p|div|section|article|main|li|h[1-6]|tr|td|th|blockquote)\s*>/gi, "\n").replace(/<[^>]*>/g, " ");
  const bodyText = decodeHtmlEntities(visibleHtml).replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  const extractedText = [title ? "Title: " + title : "", metaDescription ? "Description: " + metaDescription : "", bodyText].filter(Boolean).join("\n");
  if (!extractedText) throw Object.assign(new Error("No readable text was found in this HTML document."), { code: "CHAT_HTML_DOCUMENT_EMPTY" });
  if (extractedText.length > maxCharacters) throw Object.assign(new Error("Extracted HTML text exceeds the 100,000 character limit."), { code: "CHAT_HTML_DOCUMENT_TEXT_TOO_LARGE", statusCode: 413 });
  return { text: extractedText, title, description: metaDescription };
}
