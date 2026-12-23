export function extractMhtmlArchive(fileBuffer) {
  const maxParts = 100, maxPartBytes = 10 * 1024 * 1024, maxExpandedBytes = 20 * 1024 * 1024;
  const raw = fileBuffer.toString("latin1"), headerEnd = raw.search(/\r?\n\r?\n/);
  if (headerEnd < 0) throw Object.assign(new Error("MHTML message headers are missing."), { code: "CHAT_MHTML_INVALID" });
  const headerText = raw.slice(0, headerEnd).replace(/\r\n[ \t]+/g, " ").replace(/\n[ \t]+/g, " ");
  const contentType = headerText.match(/^content-type:\s*([^\r\n]+)/im)?.[1] || "";
  const boundary = contentType.match(/boundary\s*=\s*(?:"([^"]+)"|([^;\s]+))/i);
  if (!/multipart\/(?:related|mixed)/i.test(contentType) || !boundary) throw Object.assign(new Error("MHTML must be a multipart web archive with a valid boundary."), { code: "CHAT_MHTML_MULTIPART_REQUIRED" });
  const boundaryValue = boundary[1] || boundary[2];
  if (!boundaryValue || boundaryValue.length > 200 || /[\r\n]/.test(boundaryValue)) throw Object.assign(new Error("MHTML boundary is invalid."), { code: "CHAT_MHTML_INVALID" });
  const marker = "--" + boundaryValue, parts = raw.slice(headerEnd).split(marker), parsed = [];
  let expandedBytes = 0, partCount = 0;
  const decodeQuotedPrintable = (value) => {
    const normalized = value.replace(/=\r?\n/g, "");
    const bytes = [];
    for (let index = 0; index < normalized.length; index += 1) {
      if (normalized[index] === "=" && /^[0-9a-f]{2}$/i.test(normalized.slice(index + 1, index + 3))) { bytes.push(Number.parseInt(normalized.slice(index + 1, index + 3), 16)); index += 2; }
      else { const code = normalized.charCodeAt(index); if (code > 255) throw Object.assign(new Error("MHTML quoted-printable body is malformed."), { code: "CHAT_MHTML_ENCODING_INVALID" }); bytes.push(code); }
    }
    return Buffer.from(bytes);
  };
  for (const part of parts.slice(1)) {
    if (part.startsWith("--")) break;
    partCount += 1;
    if (partCount > maxParts) throw Object.assign(new Error("MHTML contains more than 100 MIME parts."), { code: "CHAT_MHTML_PARTS_TOO_MANY", statusCode: 413 });
    const cleanPart = part.replace(/^\r?\n/, ""), splitAt = cleanPart.search(/\r?\n\r?\n/);
    if (splitAt < 0) continue;
    const headers = cleanPart.slice(0, splitAt).replace(/\r\n[ \t]+/g, " ").replace(/\n[ \t]+/g, " "), body = cleanPart.slice(splitAt).replace(/^\r?\n\r?\n/, "").replace(/\r?\n$/, "");
    const typeHeader = headers.match(/^content-type:\s*([^\r\n]+)/im)?.[1] || "text/plain";
    const transfer = (headers.match(/^content-transfer-encoding:\s*([^\r\n]+)/im)?.[1] || "8bit").trim().toLowerCase();
    const type = typeHeader.split(";")[0].trim().toLowerCase(), charset = typeHeader.match(/charset\s*=\s*(?:"([^"]+)"|([^;\s]+))/i)?.[1] || typeHeader.match(/charset\s*=\s*([^;\s]+)/i)?.[1] || "utf-8";
    const contentId = (headers.match(/^content-id:\s*<?([^>\r\n]+)>?/im)?.[1] || "").trim();
    if (type !== "text/html" && type !== "application/xhtml+xml") continue;
    let bytes;
    if (transfer === "base64") {
      const encoded = body.replace(/\s+/g, "");
      if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw Object.assign(new Error("MHTML base64 part is invalid."), { code: "CHAT_MHTML_ENCODING_INVALID" });
      bytes = Buffer.from(encoded, "base64");
      if (bytes.toString("base64") !== encoded) throw Object.assign(new Error("MHTML base64 part is malformed."), { code: "CHAT_MHTML_ENCODING_INVALID" });
    } else if (transfer === "quoted-printable") bytes = decodeQuotedPrintable(body);
    else if (["7bit", "8bit", "binary"].includes(transfer)) bytes = Buffer.from(body, "latin1");
    else throw Object.assign(new Error("MHTML uses an unsupported transfer encoding."), { code: "CHAT_MHTML_ENCODING_UNSUPPORTED" });
    if (bytes.length > maxPartBytes || expandedBytes + bytes.length > maxExpandedBytes) throw Object.assign(new Error("MHTML expanded content exceeds the safe size limit."), { code: "CHAT_MHTML_EXPANSION_LIMIT", statusCode: 413 });
    expandedBytes += bytes.length;
    parsed.push({ bytes, charset, contentId });
  }
  if (!parsed.length) throw Object.assign(new Error("MHTML archive contains no HTML page."), { code: "CHAT_MHTML_NO_HTML" });
  const rootId = contentType.match(/start\s*=\s*(?:"<([^>]+)>"|<([^>]+)>)/i);
  const rootContentId = rootId?.[1] || rootId?.[2] || "";
  const selected = rootContentId ? parsed.find((item) => item.contentId === rootContentId) || parsed[0] : parsed[0];
  let html;
  try { html = new TextDecoder(selected.charset, { fatal: true }).decode(selected.bytes); }
  catch { throw Object.assign(new Error("MHTML HTML page uses an unsupported or invalid character encoding."), { code: "CHAT_MHTML_ENCODING_INVALID" }); }
  if (/<!\s*ENTITY\b/i.test(html)) throw Object.assign(new Error("MHTML HTML page contains prohibited entity declarations."), { code: "CHAT_MHTML_HTML_UNSAFE" });
  const decodeEntities = (value) => value.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (entity, token) => {
    const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
    if (token[0] !== "#") return named[token.toLowerCase()] ?? entity;
    const number = token[1]?.toLowerCase() === "x" ? Number.parseInt(token.slice(2), 16) : Number.parseInt(token.slice(1), 10);
    return Number.isFinite(number) && number > 0 && number <= 0x10ffff && !(number >= 0xd800 && number <= 0xdfff) ? String.fromCodePoint(number) : " ";
  });
  const title = decodeEntities((html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 500);
  const visible = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<(?:script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*\/?>/gi, " ").replace(/<br\b[^>]*>|<\/(?:p|div|section|article|main|li|h[1-6]|tr|td|th|blockquote)\s*>/gi, "\n").replace(/<[^>]*>/g, " ");
  const text = decodeEntities(visible).replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  const extracted = [title ? "Title: " + title : "", "MHTML HTML parts: " + parsed.length, text].filter(Boolean).join("\n");
  if (!text) throw Object.assign(new Error("No readable page text was found in this MHTML archive."), { code: "CHAT_MHTML_EMPTY" });
  if (extracted.length > 100_000) throw Object.assign(new Error("MHTML extracted text exceeds the 100,000 character limit."), { code: "CHAT_MHTML_TEXT_TOO_LARGE", statusCode: 413 });
  return { text: extracted, title, htmlPartCount: parsed.length, expandedBytes, extractedCharacters: extracted.length };
}

