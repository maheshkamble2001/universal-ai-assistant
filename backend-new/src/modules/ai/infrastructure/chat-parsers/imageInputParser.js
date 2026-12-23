import { parseImageDataUrl } from "./imageParser.js";

export function parseImageInput(input, index = 0) {
  const parsedImage = parseImageDataUrl(input?.dataUrl);
  if (!parsedImage) return null;

  const fileName = String(input?.fileName || ("image-" + (index + 1)))
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);

  return { ...parsedImage, fileName };
}
