import MsgReader from "@kenjiuno/msgreader";
import PSTExtractor from "pst-extractor";

export function extractEmlMessage(fileBuffer) {
  const MAX_PARTS = 100, MAX_DEPTH = 8, MAX_EXPANDED_BYTES = 20 * 1024 * 1024, MAX_PART_BYTES = 10 * 1024 * 1024;
  const decodeHeaderWords = (value) => String(value || "").replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (_match, charset, encoding, payload) => {
    try {
      const bytes = encoding.toLowerCase() === "b" ? Buffer.from(payload, "base64") : Buffer.from(payload.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16))), "latin1");
      return new TextDecoder(charset, { fatal: false }).decode(bytes);
    } catch { return "[encoded header]"; }
  });
  const parseHeaders = (text) => {
    const unfolded = text.replace(/\r\n[ \t]+/g, " ").replace(/\n[ \t]+/g, " ");
    const result = {};
    for (const line of unfolded.split(/\r?\n/)) {
      const colon = line.indexOf(":");
      if (colon <= 0) continue;
      const name = line.slice(0, colon).trim().toLowerCase();
      if (!/^[a-z0-9-]{1,80}$/.test(name)) continue;
      result[name] = (result[name] ? result[name] + ", " : "") + line.slice(colon + 1).trim().slice(0, 4000);
    }
    return result;
  };
  const parseParameter = (value, name) => {
    const match = String(value || "").match(new RegExp("(?:^|;)\\s*" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^;\\s]+))", "i"));
    return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
  };
  let partCount = 0, expandedBytes = 0;
  const decodeTransfer = (body, encoding) => {
    const normalized = String(encoding || "7bit").trim().toLowerCase();
    if (normalized === "base64") {
      const encoded = body.replace(/\s+/g, "");
      if (!encoded) return Buffer.alloc(0);
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw Object.assign(new Error("Email contains an invalid Base64 MIME part."), { code: "CHAT_EML_ENCODING_INVALID" });
      const bytes = Buffer.from(encoded, "base64");
      if (bytes.toString("base64") !== encoded) throw Object.assign(new Error("Email contains malformed Base64 content."), { code: "CHAT_EML_ENCODING_INVALID" });
      return bytes;
    }
    if (normalized === "quoted-printable") {
      const source = body.replace(/=\r?\n/g, ""), bytes = [];
      for (let i = 0; i < source.length; i += 1) {
        if (source[i] === "=") {
          if (!/^[0-9a-f]{2}$/i.test(source.slice(i + 1, i + 3))) throw Object.assign(new Error("Email contains invalid quoted-printable content."), { code: "CHAT_EML_ENCODING_INVALID" });
          bytes.push(parseInt(source.slice(i + 1, i + 3), 16)); i += 2;
        } else bytes.push(source.charCodeAt(i) & 255);
      }
      return Buffer.from(bytes);
    }
    if (["7bit", "8bit", "binary"].includes(normalized)) return Buffer.from(body, "latin1");
    throw Object.assign(new Error("Email uses an unsupported MIME transfer encoding."), { code: "CHAT_EML_ENCODING_UNSUPPORTED" });
  };
  const decodeText = (bytes, contentType) => {
    const charset = parseParameter(contentType, "charset") || "utf-8";
    try { return new TextDecoder(charset, { fatal: false }).decode(bytes); }
    catch { return new TextDecoder("utf-8", { fatal: false }).decode(bytes); }
  };
  const stripHtml = (html) => html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<(?:script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*\/?>/gi, " ").replace(/<br\b[^>]*>|<\/(?:p|div|section|article|main|li|h[1-6]|tr|td|th|blockquote)\s*>/gi, "\n").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  const parseEntity = (source, depth = 0) => {
    if (depth > MAX_DEPTH) throw Object.assign(new Error("Email MIME nesting exceeds the safe depth limit."), { code: "CHAT_EML_DEPTH_LIMIT", statusCode: 413 });
    const split = source.search(/\r?\n\r?\n/), headerText = split < 0 ? "" : source.slice(0, split), body = split < 0 ? source : source.slice(split).replace(/^\r?\n\r?\n/, "");
    const headers = parseHeaders(headerText), contentType = headers["content-type"] || "text/plain", mediaType = contentType.split(";")[0].trim().toLowerCase(), disposition = headers["content-disposition"] || "", transfer = headers["content-transfer-encoding"] || "7bit";
    const fileName = decodeHeaderWords(parseParameter(disposition, "filename") || parseParameter(contentType, "name")).replace(/[\r\n]/g, "").slice(0, 180);
    if (/attachment/i.test(disposition) || fileName) {
      partCount += 1;
      if (partCount > MAX_PARTS) throw Object.assign(new Error("Email contains more than 100 MIME parts."), { code: "CHAT_EML_PARTS_TOO_MANY", statusCode: 413 });
      const attachmentBytes = decodeTransfer(body, transfer);
      if (attachmentBytes.length > MAX_PART_BYTES || expandedBytes + attachmentBytes.length > MAX_EXPANDED_BYTES) throw Object.assign(new Error("Email attachment expansion exceeds the safe size limit."), { code: "CHAT_EML_EXPANSION_LIMIT", statusCode: 413 });
      expandedBytes += attachmentBytes.length;
      return { plain: [], html: [], attachments: [{ fileName: fileName || "unnamed attachment", mimeType: mediaType, encodedBytes: Buffer.byteLength(body, "latin1"), bytes: attachmentBytes }] };
    }
    if (mediaType.startsWith("multipart/")) {
      const boundary = parseParameter(contentType, "boundary");
      if (!boundary || boundary.length > 200 || /[\r\n]/.test(boundary)) throw Object.assign(new Error("Email multipart boundary is missing or invalid."), { code: "CHAT_EML_BOUNDARY_INVALID" });
      const marker = "--" + boundary, parts = body.split(marker), result = { plain: [], html: [], attachments: [] };
      for (const part of parts.slice(1)) {
        if (part.startsWith("--")) break;
        partCount += 1;
        if (partCount > MAX_PARTS) throw Object.assign(new Error("Email contains more than 100 MIME parts."), { code: "CHAT_EML_PARTS_TOO_MANY", statusCode: 413 });
        const clean = part.replace(/^\r?\n/, "").replace(/\r?\n$/, "");
        if (!clean.trim()) continue;
        const nested = parseEntity(clean, depth + 1);
        result.plain.push(...nested.plain); result.html.push(...nested.html); result.attachments.push(...nested.attachments);
      }
      return result;
    }
    partCount += 1;
    if (partCount > MAX_PARTS) throw Object.assign(new Error("Email contains more than 100 MIME parts."), { code: "CHAT_EML_PARTS_TOO_MANY", statusCode: 413 });
    const bytes = decodeTransfer(body, transfer);
    if (bytes.length > MAX_PART_BYTES || expandedBytes + bytes.length > MAX_EXPANDED_BYTES) throw Object.assign(new Error("Email decoded content exceeds the safe size limit."), { code: "CHAT_EML_EXPANSION_LIMIT", statusCode: 413 });
    expandedBytes += bytes.length;
    if (mediaType === "text/plain") return { plain: [decodeText(bytes, contentType)], html: [], attachments: [] };
    if (mediaType === "text/html" || mediaType === "application/xhtml+xml") return { plain: [], html: [stripHtml(decodeText(bytes, contentType))], attachments: [] };
    return { plain: [], html: [], attachments: [] };
  };
  const raw = fileBuffer.toString("latin1"), split = raw.search(/\r?\n\r?\n/);
  if (split < 0 || !/^from\s*:/im.test(raw.slice(0, split)) && !/^subject\s*:/im.test(raw.slice(0, split))) throw Object.assign(new Error("The file does not contain valid RFC 5322 email headers."), { code: "CHAT_EML_INVALID" });
  const headers = parseHeaders(raw.slice(0, split)), body = raw.slice(split).replace(/^\r?\n\r?\n/, "");
  const parsed = parseEntity("Content-Type: " + (headers["content-type"] || "text/plain") + "\r\nContent-Transfer-Encoding: " + (headers["content-transfer-encoding"] || "7bit") + "\r\n\r\n" + body);
  const bodyText = (parsed.plain.filter(Boolean).join("\n\n") || parsed.html.filter(Boolean).join("\n\n")).trim();
  if (!bodyText && parsed.attachments.length === 0) throw Object.assign(new Error("No readable email body or supported attachment was found."), { code: "CHAT_EML_EMPTY" });
  const fields = [["From","from"],["To","to"],["Cc","cc"],["Date","date"],["Subject","subject"],["Reply-To","reply-to"]].map(([label,key]) => headers[key] ? label + ": " + decodeHeaderWords(headers[key]).slice(0, 2000) : "");
  const attachmentLines = parsed.attachments.map((item,index) => "Attachment " + (index + 1) + ": " + item.fileName + " (" + item.mimeType + ", " + item.encodedBytes + " encoded bytes)");
  const text = [...fields.filter(Boolean), ...attachmentLines, "Email body:", bodyText || "[No readable email body; analyze supported attachments only.]"].join("\n");
  if (text.length > 100_000) throw Object.assign(new Error("Extracted email text exceeds the 100,000 character limit."), { code: "CHAT_EML_TEXT_TOO_LARGE", statusCode: 413 });
  const attachments = parsed.attachments.map(({ fileName, mimeType, bytes }) => ({ fileName, mimeType, bytes }));
  return { text, subject: decodeHeaderWords(headers.subject || "").slice(0, 500), attachmentCount: attachments.length, attachments, partCount, expandedBytes, extractedCharacters: text.length };
}

export function extractMboxArchive(fileBuffer) {
  const MAX_MESSAGES = 50, MAX_ATTACHMENTS = 10, MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024, MAX_TEXT = 100_000, MAX_EXPANDED_BYTES = 20 * 1024 * 1024;
  if (!Buffer.isBuffer(fileBuffer) || !fileBuffer.length || fileBuffer.length > 15 * 1024 * 1024) throw Object.assign(new Error("MBOX archive is empty or exceeds the 15 MB limit."), { code: "CHAT_MBOX_SIZE_INVALID", statusCode: 413 });
  const raw = fileBuffer.toString("latin1"), separator = /^From [^\r\n]*\r?$/gm, boundaries = [];
  let match;
  while ((match = separator.exec(raw)) !== null) {
    boundaries.push({ index: match.index, end: separator.lastIndex });
    if (boundaries.length > 5000) throw Object.assign(new Error("MBOX archive contains more than 5,000 message separators."), { code: "CHAT_MBOX_MESSAGES_TOO_MANY", statusCode: 413 });
  }
  if (!boundaries.length || boundaries[0].index !== 0) throw Object.assign(new Error("The file is not a supported Unix MBOX mailbox archive."), { code: "CHAT_MBOX_FORMAT_INVALID" });
  const messages = [], attachments = [];
  let extractedCharacters = 0, expandedBytes = 0, attachmentBytes = 0, skippedMessages = 0;
  const availableMessageCount = boundaries.length;
  for (let index = 0; index < Math.min(boundaries.length, MAX_MESSAGES); index += 1) {
    const start = boundaries[index].end;
    const end = index + 1 < boundaries.length ? boundaries[index + 1].index : raw.length;
    const source = raw.slice(start, end).replace(/^\r?\n/, "").replace(/(?:\r?\n)+$/, "");
    if (!source.trim()) { skippedMessages += 1; continue; }
    try {
      const parsed = extractEmlMessage(Buffer.from(source, "latin1"));
      expandedBytes += parsed.expandedBytes;
      if (expandedBytes > MAX_EXPANDED_BYTES) throw Object.assign(new Error("MBOX decoded content exceeds the 20 MB expanded limit."), { code: "CHAT_MBOX_EXPANSION_LIMIT", statusCode: 413 });
      const remaining = MAX_TEXT - extractedCharacters;
      if (remaining <= 0) break;
      const boundedText = parsed.text.slice(0, remaining);
      messages.push(boundedText);
      extractedCharacters += boundedText.length;
      for (const attachment of parsed.attachments) {
        if (attachments.length >= MAX_ATTACHMENTS || attachment.bytes.length > 5 * 1024 * 1024 || attachmentBytes + attachment.bytes.length > MAX_ATTACHMENT_BYTES) continue;
        attachments.push(attachment);
        attachmentBytes += attachment.bytes.length;
      }
      if (boundedText.length < parsed.text.length) break;
    } catch (error) {
      if (Number(error?.statusCode) === 413) throw error;
      skippedMessages += 1;
    }
  }
  if (!messages.length) throw Object.assign(new Error("No readable email messages were found in this MBOX archive."), { code: "CHAT_MBOX_EMPTY" });
  const truncated = availableMessageCount > messages.length || extractedCharacters >= MAX_TEXT;
  const truncationNote = truncated ? "\n\n[MBOX extraction was bounded: up to 50 readable emails and 10 supported attachments. The full mailbox may contain additional content.]" : "";
  const text = messages.map((item, index) => "===== MBOX EMAIL " + (index + 1) + " =====\n" + item).join("\n\n").slice(0, Math.max(0, MAX_TEXT - truncationNote.length)) + truncationNote;
  return { text, messages: messages.length, availableMessageCount, attachments, attachmentCount: attachments.length, extractedAttachmentBytes: attachmentBytes, extractedCharacters: text.length, skippedMessages, expandedBytes, truncated };
}

export function extractOutlookMsg(fileBuffer) {
  const MAX_ATTACHMENTS = 100, MAX_ATTACHMENT_METADATA_BYTES = 20 * 1024 * 1024;
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length < 512 || !fileBuffer.subarray(0, 8).equals(Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]))) {
    throw Object.assign(new Error("The file is not a valid Outlook MSG compound document."), { code: "CHAT_MSG_SIGNATURE_INVALID" });
  }
  let info, reader;
  try {
    reader = new MsgReader(fileBuffer);
    info = reader.getFileData();
  } catch {
    throw Object.assign(new Error("The Outlook MSG file is malformed or could not be parsed."), { code: "CHAT_MSG_PARSE_FAILED" });
  }
  if (!info || info.dataType !== "msg") throw Object.assign(new Error("The file does not contain a supported Outlook message."), { code: "CHAT_MSG_FORMAT_INVALID" });
  const safeText = (value, max = 4000) => typeof value === "string" ? value.replace(/\u0000/g, "").replace(/[\r\n]+/g, " ").trim().slice(0, max) : "";
  const stripHtml = (html) => html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<(?:script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*\/?>/gi, " ").replace(/<br\b[^>]*>|<\/(?:p|div|section|article|main|li|h[1-6]|tr|td|th|blockquote)\s*>/gi, "\n").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  const sender = [safeText(info.senderName, 300), safeText(info.senderEmail, 320)].filter(Boolean).join(" <") + (info.senderName && info.senderEmail ? ">" : "");
  const recipients = (Array.isArray(info.recipients) ? info.recipients : []).slice(0, MAX_ATTACHMENTS).map((item) => {
    const name = safeText(item?.name, 320), email = safeText(item?.email, 320), type = safeText(item?.recipType, 20).toUpperCase();
    return [type || "RECIPIENT", name || email].filter(Boolean).join(": ");
  }).filter(Boolean);
  const attachments = Array.isArray(info.attachments) ? info.attachments : [];
  if (attachments.length > MAX_ATTACHMENTS) throw Object.assign(new Error("Outlook email contains more than 100 attachments."), { code: "CHAT_MSG_ATTACHMENTS_TOO_MANY", statusCode: 413 });
  let attachmentMetadataBytes = 0, extractedAttachmentBytes = 0;
  const attachmentLines = [], extractedAttachments = [];
  for (let index = 0; index < attachments.length; index += 1) {
    const item = attachments[index], fileName = safeText(item?.fileName || item?.fileNameShort || "unnamed attachment", 180).replace(/[\\/]/g, "_");
    const contentLength = Number(item?.contentLength || 0);
    if (Number.isFinite(contentLength) && contentLength > 0) attachmentMetadataBytes += contentLength;
    attachmentLines.push("Attachment " + (index + 1) + ": " + fileName + " (" + (Number.isFinite(contentLength) ? contentLength : 0) + " bytes)");
    if (extractedAttachments.length >= 10 || (Number.isFinite(contentLength) && (contentLength > 5 * 1024 * 1024 || extractedAttachmentBytes + contentLength > 15 * 1024 * 1024))) continue;
    try {
      const attachment = reader.getAttachment(item), content = attachment?.content;
      if (content && content.byteLength <= 5 * 1024 * 1024 && extractedAttachmentBytes + content.byteLength <= 15 * 1024 * 1024) { const bytes = Buffer.from(content); extractedAttachments.push({ fileName, mimeType: safeText(item?.attachMimeTag, 120) || "application/octet-stream", bytes }); extractedAttachmentBytes += bytes.length; }
    } catch { /* unreadable MSG attachments remain listed as metadata only */ }
  }
  if (attachmentMetadataBytes > MAX_ATTACHMENT_METADATA_BYTES) throw Object.assign(new Error("Outlook email attachment metadata exceeds the 20 MB aggregate limit."), { code: "CHAT_MSG_ATTACHMENTS_TOO_LARGE", statusCode: 413 });
  const subject = safeText(info.subject, 500);
  const body = typeof info.body === "string" ? info.body : "";
  const htmlSource = typeof info.bodyHtml === "string" ? info.bodyHtml : info.html instanceof Uint8Array ? Buffer.from(info.html).toString("utf8") : "";
  const bodyHtml = htmlSource ? stripHtml(htmlSource) : "";
  const bodyText = (body.trim() || bodyHtml).trim();
  if (!bodyText && attachments.length === 0) throw Object.assign(new Error("No readable Outlook email body or attachment was found."), { code: "CHAT_MSG_EMPTY" });
  const date = safeText(info.clientSubmitTime || info.messageDeliveryTime || info.creationTime || info.lastModificationTime, 120);
  const fields = [
    sender ? "From: " + sender : "",
    recipients.length ? "Recipients: " + recipients.join("; ") : "",
    subject ? "Subject: " + subject : "",
    date ? "Date: " + date : "",
  ];
  const text = [...fields.filter(Boolean), ...attachmentLines, "Email body:", bodyText || "[No readable email body; analyze supported attachments only.]"].join("\n");
  if (text.length > 100_000) throw Object.assign(new Error("Extracted Outlook email text exceeds the 100,000 character limit."), { code: "CHAT_MSG_TEXT_TOO_LARGE", statusCode: 413 });
  return { text, subject, attachmentCount: attachments.length, attachments: extractedAttachments, recipientCount: recipients.length, attachmentMetadataBytes, extractedAttachmentBytes, extractedCharacters: text.length };
}

export function extractOutlookPst(fileBuffer) {
  const MAX_MESSAGES = 50, MAX_ATTACHMENTS = 10, MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024, MAX_TEXT = 100_000, MAX_DEPTH = 12, MAX_FOLDERS = 200, MAX_SCANNED_ITEMS = 500;
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length < 514 || fileBuffer.subarray(0, 4).toString("ascii") !== "!BDN") {
    throw Object.assign(new Error("The file is not a valid Outlook PST mailbox archive."), { code: "CHAT_PST_SIGNATURE_INVALID" });
  }
  const PSTFile = PSTExtractor.PSTFile || PSTExtractor.default?.PSTFile;
  if (typeof PSTFile !== "function") throw Object.assign(new Error("The Outlook PST parser is unavailable."), { code: "CHAT_PST_PARSER_UNAVAILABLE", statusCode: 503 });
  let pst;
  try { pst = new PSTFile(fileBuffer); }
  catch { throw Object.assign(new Error("The Outlook PST file is encrypted, corrupt, incomplete or uses an unsupported format."), { code: "CHAT_PST_PARSE_FAILED" }); }
  const safe = (value, max = 500) => typeof value === "string" ? value.replace(/\u0000/g, "").replace(/[\r\n]+/g, " ").trim().slice(0, max) : "";
  const messages = [], attachments = [];
  let extractedTextCharacters = 0, extractedAttachmentBytes = 0, scannedMessages = 0, skippedItems = 0, folderCount = 0, listedAttachmentCount = 0;
  const collectAttachment = (item) => {
    const fileName = safe(item?.longFilename || item?.filename || "pst-attachment", 180).replace(/[\\/]/g, "_");
    const mimeType = safe(item?.mimeTag, 120) || "application/octet-stream";
    const sizeBytes = Number(item?.filesize || item?.size || 0);
    if (!fileName || !Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > 5 * 1024 * 1024 || attachments.length >= MAX_ATTACHMENTS || extractedAttachmentBytes + sizeBytes > MAX_ATTACHMENT_BYTES) return null;
    const stream = item.fileInputStream;
    if (!stream || typeof stream.readCompletely !== "function") return null;
    const bytes = Buffer.alloc(sizeBytes);
    stream.readCompletely(bytes);
    if (bytes.length !== sizeBytes) return null;
    extractedAttachmentBytes += bytes.length;
    return { fileName, mimeType, bytes };
  };
  const walk = (folder, pathParts = [], depth = 0) => {
    if (!folder || depth > MAX_DEPTH || messages.length >= MAX_MESSAGES || folderCount >= MAX_FOLDERS || scannedMessages >= MAX_SCANNED_ITEMS) return;
    folderCount += 1;
    const folderName = safe(folder.displayName, 120);
    const folderPath = [...pathParts, folderName].filter(Boolean).join("/");
    if (folder.hasSubfolders) {
      let children = [];
      try { children = folder.getSubFolders() || []; } catch { children = []; }
      for (const child of children.slice(0, 50)) {
        if (messages.length >= MAX_MESSAGES || folderCount >= MAX_FOLDERS || scannedMessages >= MAX_SCANNED_ITEMS) break;
        walk(child, [...pathParts, folderName].filter(Boolean), depth + 1);
      }
    }
    const count = Math.max(0, Math.min(Number(folder.contentCount) || 0, 100_000));
    for (let index = 0; index < count && messages.length < MAX_MESSAGES && scannedMessages < MAX_SCANNED_ITEMS; index += 1) {
      let item;
      try { item = folder.getNextChild(); } catch { skippedItems += 1; continue; }
      if (!item) break;
      scannedMessages += 1;
      if (typeof item.getAttachment !== "function") { skippedItems += 1; continue; }
      let subject = "", senderName = "", senderEmail = "", body = "", displayTo = "", displayCC = "", submittedAt = null, attachmentCount = 0;
      try {
        subject = safe(item.subject, 500); senderName = safe(item.senderName, 250); senderEmail = safe(item.senderEmailAddress, 320);
        displayTo = safe(item.displayTo, 1000); displayCC = safe(item.displayCC, 1000);
        const rawBody = typeof item.body === "string" ? item.body : "";
        body = rawBody.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim().slice(0, MAX_TEXT);
        submittedAt = item.clientSubmitTime instanceof Date && !Number.isNaN(item.clientSubmitTime.getTime()) ? item.clientSubmitTime : null;
        attachmentCount = Math.max(0, Math.min(Number(item.numberOfAttachments) || 0, 100));
        listedAttachmentCount += attachmentCount;
      } catch { skippedItems += 1; continue; }
      const header = [
        "Folder: " + folderPath,
        senderName || senderEmail ? "From: " + [senderName, senderEmail].filter(Boolean).join(" <") + (senderName && senderEmail ? ">" : "") : "",
        displayTo ? "To: " + displayTo : "",
        displayCC ? "CC: " + displayCC : "",
        subject ? "Subject: " + subject : "",
        submittedAt ? "Date: " + submittedAt.toISOString() : "",
      ].filter(Boolean);
      const attachmentLines = [];
      for (let attachmentIndex = 0; attachmentIndex < attachmentCount; attachmentIndex += 1) {
        try {
          const attachment = item.getAttachment(attachmentIndex);
          const fileName = safe(attachment?.longFilename || attachment?.filename || "unnamed attachment", 180).replace(/[\\/]/g, "_");
          const sizeBytes = Number(attachment?.filesize || attachment?.size || 0);
          attachmentLines.push("Attachment: " + fileName + " (" + (Number.isFinite(sizeBytes) ? sizeBytes : 0) + " bytes)");
          if (attachments.length < MAX_ATTACHMENTS) {
            const extracted = collectAttachment(attachment);
            if (extracted) attachments.push({ ...extracted, messageIndex: messages.length + 1, folderPath, subject });
          }
        } catch { skippedItems += 1; }
      }
      const messageText = [...header, ...attachmentLines, "Email body:", body || "[No readable body text.]"].join("\n");
      const remaining = MAX_TEXT - extractedTextCharacters;
      if (remaining <= 0) break;
      const boundedText = messageText.length > remaining ? messageText.slice(0, remaining) : messageText;
      extractedTextCharacters += boundedText.length;
      messages.push({ folderPath, subject, sender: senderName || senderEmail, text: boundedText, attachmentCount });
    }
  };
  try { walk(pst.getRootFolder()); }
  catch { throw Object.assign(new Error("The Outlook PST mailbox could not be traversed safely."), { code: "CHAT_PST_TRAVERSAL_FAILED" }); }
  if (!messages.length) throw Object.assign(new Error("No readable email messages were found in this PST archive."), { code: "CHAT_PST_EMPTY" });
  return { text: messages.map((item, index) => "===== EMAIL " + (index + 1) + " =====\n" + item.text).join("\n\n"), messages, attachments, messageCount: messages.length, scannedMessages, skippedItems, attachmentCount: listedAttachmentCount, extractedAttachmentBytes, extractedTextCharacters, truncated: scannedMessages > messages.length || messages.length >= MAX_MESSAGES || folderCount >= MAX_FOLDERS || scannedMessages >= MAX_SCANNED_ITEMS || extractedTextCharacters >= MAX_TEXT, folderCount };
}

export function validateEmailOfficeZipArchive(zipBuffer) {
  const minEocd = Math.max(0, zipBuffer.length - 65_557);
  let eocd = -1;
  for (let offset = zipBuffer.length - 22; offset >= minEocd; offset -= 1) {
    if (zipBuffer.readUInt32LE(offset) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0 || eocd + 22 > zipBuffer.length) throw Object.assign(new Error("Email XLSX attachment is not a valid ZIP package."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
  const disk = zipBuffer.readUInt16LE(eocd + 4), centralDisk = zipBuffer.readUInt16LE(eocd + 6), diskEntries = zipBuffer.readUInt16LE(eocd + 8), entryCount = zipBuffer.readUInt16LE(eocd + 10);
  const centralSize = zipBuffer.readUInt32LE(eocd + 12), centralOffset = zipBuffer.readUInt32LE(eocd + 16);
  if (disk || centralDisk || diskEntries !== entryCount || entryCount > 500 || centralOffset + centralSize > eocd || entryCount === 0) throw Object.assign(new Error("Email XLSX attachment has an unsupported or oversized ZIP directory."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_LIMIT", statusCode: 413 });
  let offset = centralOffset, expandedBytes = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > zipBuffer.length || zipBuffer.readUInt32LE(offset) !== 0x02014b50) throw Object.assign(new Error("Email XLSX attachment contains a malformed ZIP entry."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
    const flags = zipBuffer.readUInt16LE(offset + 8), method = zipBuffer.readUInt16LE(offset + 10), compressedSize = zipBuffer.readUInt32LE(offset + 20), uncompressedSize = zipBuffer.readUInt32LE(offset + 24);
    const nameLength = zipBuffer.readUInt16LE(offset + 28), extraLength = zipBuffer.readUInt16LE(offset + 30), commentLength = zipBuffer.readUInt16LE(offset + 32), localOffset = zipBuffer.readUInt32LE(offset + 42);
    const name = zipBuffer.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    if (!nameLength || offset + 46 + nameLength + extraLength + commentLength > zipBuffer.length || !name || name.startsWith("/") || name.includes("\\") || name.split("/").includes("..") || (flags & 1) || ![0, 8].includes(method) || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) throw Object.assign(new Error("Email XLSX attachment contains an unsafe or unsupported ZIP entry."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
    if (uncompressedSize > 5 * 1024 * 1024 || (uncompressedSize > 0 && (compressedSize === 0 || uncompressedSize / compressedSize > 100))) throw Object.assign(new Error("Email XLSX attachment contains an oversized compressed entry."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_LIMIT", statusCode: 413 });
    expandedBytes += uncompressedSize;
    if (expandedBytes > 20 * 1024 * 1024) throw Object.assign(new Error("Email XLSX attachment expands beyond the 20 MB limit."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_LIMIT", statusCode: 413 });
    if (localOffset + 30 > zipBuffer.length || zipBuffer.readUInt32LE(localOffset) !== 0x04034b50) throw Object.assign(new Error("Email XLSX attachment contains a malformed local ZIP header."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
    const localNameLength = zipBuffer.readUInt16LE(localOffset + 26), localExtraLength = zipBuffer.readUInt16LE(localOffset + 28);
    if (localOffset + 30 + localNameLength + localExtraLength + compressedSize > zipBuffer.length) throw Object.assign(new Error("Email XLSX attachment contains an out-of-range ZIP entry."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return { entryCount, expandedBytes };
}
