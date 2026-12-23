function parseEmailArchiveDataUrl(input, {
  mimePattern,
  defaultFileName,
  extensionPattern,
} = {}) {
  const match = typeof input?.dataUrl === "string"
    ? input.dataUrl.match(mimePattern)
    : null;
  const fileName = String(input?.fileName || defaultFileName)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const encoded = match?.[1] || "";
  const bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);

  return {
    typeValid: Boolean(match && extensionPattern.test(fileName)),
    fileName,
    encoded,
    bytes,
    isBase64Valid: Boolean(match && bytes.length > 0 && bytes.toString("base64") === encoded),
  };
}

export function parseMhtmlDataUrl(input) {
  return parseEmailArchiveDataUrl(input, {
    mimePattern: /^data:application\/x-mimearchive;base64,([A-Za-z0-9+/]+={0,2})$/,
    defaultFileName: "web-archive.mhtml",
    extensionPattern: /\.(?:mhtml|mht)$/i,
  });
}

export function parseEmlDataUrl(input) {
  return parseEmailArchiveDataUrl(input, {
    mimePattern: /^data:message\/rfc822;base64,([A-Za-z0-9+/]+={0,2})$/,
    defaultFileName: "message.eml",
    extensionPattern: /\.eml$/i,
  });
}

export function parseMboxDataUrl(input) {
  return parseEmailArchiveDataUrl(input, {
    mimePattern: /^data:application\/mbox;base64,([A-Za-z0-9+/]+={0,2})$/,
    defaultFileName: "mailbox.mbox",
    extensionPattern: /\.(?:mbox|mbx)$/i,
  });
}

export function parseOutlookMsgDataUrl(input) {
  return parseEmailArchiveDataUrl(input, {
    mimePattern: /^data:application\/vnd\.ms-outlook;base64,([A-Za-z0-9+/]+={0,2})$/,
    defaultFileName: "outlook-message.msg",
    extensionPattern: /\.msg$/i,
  });
}

export function parseOutlookPstDataUrl(input) {
  return parseEmailArchiveDataUrl(input, {
    mimePattern: /^data:application\/vnd\.ms-outlook-pst;base64,([A-Za-z0-9+/]+={0,2})$/,
    defaultFileName: "outlook-mailbox.pst",
    extensionPattern: /\.pst$/i,
  });
}
