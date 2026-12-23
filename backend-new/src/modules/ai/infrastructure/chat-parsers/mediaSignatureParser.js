export function hasValidAudioSignature(mimeType, bytes) {
  return mimeType === "audio/webm" ? bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
    : mimeType === "audio/mp4" ? bytes.subarray(4, 8).toString("ascii") === "ftyp"
    : mimeType === "audio/wav" ? bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WAVE"
    : mimeType === "audio/ogg" ? bytes.subarray(0, 4).toString("ascii") === "OggS"
    : mimeType === "audio/flac" ? bytes.subarray(0, 4).toString("ascii") === "fLaC"
    : mimeType === "audio/mpeg" ? bytes.subarray(0, 3).toString("ascii") === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
    : mimeType === "audio/aac" ? bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0 : false;
}

export function hasValidVideoSignature(mimeType, bytes) {
  if (mimeType === "video/mp4" || mimeType === "video/quicktime") {
    return bytes.subarray(4, 8).toString("ascii") === "ftyp";
  }
  if (mimeType === "video/webm" || mimeType === "video/x-matroska") {
    return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  }
  if (mimeType === "video/x-msvideo") {
    return bytes.subarray(0, 4).toString("ascii") === "RIFF"
      && bytes.subarray(8, 12).toString("ascii") === "AVI ";
  }
  return false;
}
