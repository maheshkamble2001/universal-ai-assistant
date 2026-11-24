const MAX_COMPRESSED_BYTES = 5 * 1024 * 1024;
const MAX_UNCOMPRESSED_BYTES = 10 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 50000;

function findEndOfCentralDirectory(view) {
  const minimum = Math.max(0, view.byteLength - 22 - 65535);
  for (let offset = view.byteLength - 22; offset >= minimum; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) return offset;
  }
  throw new Error("Invalid DOCX archive: ZIP directory was not found.");
}

async function decompressRaw(bytes, expectedSize) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser does not support safe DOCX decompression. Update your browser and retry.");
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_UNCOMPRESSED_BYTES || total > expectedSize) {
        await reader.cancel();
        throw new Error("DOCX document expands beyond the permitted extraction size.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total !== expectedSize) throw new Error("DOCX archive entry size does not match its directory metadata.");
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

async function readDocumentXml(buffer) {
  const view = new DataView(buffer);
  const eocd = findEndOfCentralDirectory(view);
  const disk = view.getUint16(eocd + 4, true);
  const centralDisk = view.getUint16(eocd + 6, true);
  const entriesOnDisk = view.getUint16(eocd + 8, true);
  const entriesTotal = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (disk !== 0 || centralDisk !== 0 || entriesOnDisk !== entriesTotal || entriesTotal === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff) {
    throw new Error("Multi-disk and ZIP64 DOCX files are not supported.");
  }
  if (centralOffset + centralSize > buffer.byteLength) throw new Error("Invalid DOCX central directory bounds.");

  let cursor = centralOffset;
  for (let index = 0; index < entriesTotal; index += 1) {
    if (cursor + 46 > buffer.byteLength || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("Invalid DOCX central directory entry.");
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLength;
    if (nameEnd + extraLength + commentLength > buffer.byteLength) throw new Error("Invalid DOCX filename bounds.");
    const name = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(buffer, nameStart, nameLength));
    cursor = nameEnd + extraLength + commentLength;
    if (name !== "word/document.xml") continue;

    if ((flags & 1) !== 0) throw new Error("Encrypted DOCX files are not supported.");
    if (compressedSize > MAX_COMPRESSED_BYTES || uncompressedSize > MAX_UNCOMPRESSED_BYTES) {
      throw new Error("DOCX document exceeds the permitted extraction size.");
    }
    if (localOffset + 30 > buffer.byteLength || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error("Invalid DOCX local file header.");
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    if (dataOffset + compressedSize > buffer.byteLength) throw new Error("DOCX document data is truncated.");
    const compressed = new Uint8Array(buffer, dataOffset, compressedSize);
    if (method === 0) {
      if (compressedSize !== uncompressedSize) throw new Error("Invalid stored DOCX entry size.");
      return new Uint8Array(compressed);
    }
    if (method === 8) return decompressRaw(compressed, uncompressedSize);
    throw new Error("DOCX uses an unsupported compression method.");
  }
  throw new Error("DOCX archive does not contain word/document.xml.");
}

export async function extractDocxText(file) {
  if (!file || !file.name?.toLowerCase().endsWith(".docx")) {
    throw new Error("Choose a .docx Word document.");
  }
  if (file.size < 1 || file.size > MAX_COMPRESSED_BYTES) {
    throw new Error("DOCX file must be between 1 byte and 5 MB.");
  }
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength < 4 || new DataView(buffer).getUint32(0, true) !== 0x04034b50) {
    throw new Error("The selected file is not a valid DOCX ZIP container.");
  }
  const xmlBytes = await readDocumentXml(buffer);
  const xml = new TextDecoder("utf-8", { fatal: true }).decode(xmlBytes);
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.querySelector("parsererror")) throw new Error("DOCX document XML is malformed.");
  const paragraphs = [...document.getElementsByTagNameNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "p")];
  const text = paragraphs.map((paragraph) => {
    const parts = [];
    for (const node of paragraph.getElementsByTagNameNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "*")) {
      if (node.localName === "t") parts.push(node.textContent || "");
      else if (node.localName === "tab") parts.push("\t");
      else if (node.localName === "br" || node.localName === "cr") parts.push("\n");
    }
    return parts.join("");
  }).join("\n").trim();
  if (!text) throw new Error("No readable paragraph text was found in this DOCX file.");
  if (text.length > MAX_EXTRACTED_CHARACTERS) {
    throw new Error("Extracted text exceeds 50,000 characters. Split the document into smaller parts.");
  }
  return text;
}
