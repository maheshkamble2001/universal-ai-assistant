import React, { useEffect, useState } from "react";

const encoder = new TextDecoder("utf-8");
const XMLNS_DRAWING = "http://schemas.openxmlformats.org/drawingml/2006/main";
const MAX_SLIDES = 40;

function readDataUrl(dataUrl) {
  const payload = String(dataUrl || "").split(",", 2)[1];
  if (!payload) throw new Error("Presentation data is missing.");
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function readZipEntry(bytes, wantedName, maxUncompressedBytes = 12 * 1024 * 1024) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const first = Math.max(0, bytes.length - 65557);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= first; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) { end = offset; break; }
  }
  if (end < 0 || end + 22 > bytes.length) throw new Error("This presentation is not a supported PPTX archive.");

  const diskNumber = view.getUint16(end + 4, true);
  const directoryDisk = view.getUint16(end + 6, true);
  const countOnDisk = view.getUint16(end + 8, true);
  const count = view.getUint16(end + 10, true);
  const directorySize = view.getUint32(end + 12, true);
  let cursor = view.getUint32(end + 16, true);
  if (diskNumber !== 0 || directoryDisk !== 0 || countOnDisk !== count || count === 0xffff ||
      cursor + directorySize > end || count > 10000) {
    throw new Error("Multi-disk, ZIP64, or oversized PPTX archives are not supported.");
  }

  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("Presentation archive directory is malformed.");
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > bytes.length) throw new Error("Presentation archive directory entry is truncated.");
    const entryName = encoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));

    if (entryName === wantedName) {
      if (flags & 0x1) throw new Error("Encrypted PPTX entries are not supported.");
      if (uncompressedSize > maxUncompressedBytes) {
        throw new Error("A PPTX content entry exceeds the safe preview size limit.");
      }
      if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) {
        throw new Error("Presentation slide entry is malformed.");
      }
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      const finish = start + compressedSize;
      if (finish > bytes.length || finish < start) throw new Error("Presentation archive entry is truncated.");
      const compressed = bytes.subarray(start, finish);

      if (method === 0) {
        if (compressed.length !== uncompressedSize) throw new Error("Stored PPTX entry size is inconsistent.");
        return compressed;
      }
      if (method !== 8 || typeof DecompressionStream === "undefined") {
        throw new Error("This browser cannot decompress this PPTX content.");
      }

      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const reader = stream.getReader();
      const chunks = [];
      let total = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > maxUncompressedBytes || total > uncompressedSize) {
            await reader.cancel();
            throw new Error("PPTX decompression exceeded the safe preview size limit.");
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock?.();
      }
      if (total !== uncompressedSize) throw new Error("Decompressed PPTX entry size is inconsistent.");
      const output = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
      return output;
    }
    cursor = recordEnd;
  }
  return null;
}
function parseXml(bytes) {
  const document = new DOMParser().parseFromString(encoder.decode(bytes), "application/xml");
  if (document.querySelector("parsererror")) throw new Error("Presentation XML is invalid.");
  return document;
}

function cleanPath(path) {
  const parts = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function relationshipPath(partPath) {
  const separator = partPath.lastIndexOf("/");
  const directory = separator >= 0 ? partPath.slice(0, separator + 1) : "";
  const fileName = separator >= 0 ? partPath.slice(separator + 1) : partPath;
  return directory + "_rels/" + fileName + ".rels";
}

function imageMimeType(path) {
  const extension = String(path || "").split(".").pop().toLowerCase();
  return ({ png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp", tif: "image/tiff", tiff: "image/tiff", svg: "image/svg+xml" })[extension] || "application/octet-stream";
}

function bytesToDataUrl(bytes, mimeType) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return "data:" + mimeType + ";base64," + btoa(binary);
}

async function extractSlideMedia(bytes, slide, slidePath, mediaBudget) {
  const relBytes = await readZipEntry(bytes, relationshipPath(slidePath), 2 * 1024 * 1024);
  if (!relBytes) return { images: [], charts: [] };
  const relationships = parseXml(relBytes);
  const rels = Array.from(relationships.getElementsByTagNameNS("*", "Relationship"));
  const resolveTarget = (id) => {
    const target = rels.find((entry) => entry.getAttribute("Id") === id)?.getAttribute("Target");
    return target ? cleanPath(target.startsWith("/") ? target.slice(1) : "ppt/slides/" + target) : "";
  };
  const images = [];
  const charts = [];
  const slideXml = parseXml(slide);
  const pictureNodes = Array.from(slideXml.getElementsByTagNameNS("*", "pic"));
  for (const picture of pictureNodes) {
    const blip = picture.getElementsByTagNameNS(XMLNS_DRAWING, "blip")[0];
    const embedId = blip?.getAttribute("r:embed") || blip?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "embed");
    const target = embedId ? resolveTarget(embedId) : "";
    if (!target) continue;
    const imageBytes = await readZipEntry(bytes, target);
    if (imageBytes && mediaBudget.items < 80 && mediaBudget.bytes + imageBytes.length <= 24 * 1024 * 1024) {
      images.push({ src: bytesToDataUrl(imageBytes, imageMimeType(target)), name: target.split("/").pop() });
      mediaBudget.items += 1;
      mediaBudget.bytes += imageBytes.length;
    }
  }
  const graphicFrames = Array.from(slideXml.getElementsByTagNameNS("*", "graphicFrame"));
  for (const frame of graphicFrames) {
    const chartNode = frame.getElementsByTagNameNS("*", "chart")[0];
    const chartId = chartNode?.getAttribute("r:id") || chartNode?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const target = chartId ? resolveTarget(chartId) : "";
    if (!target || !/\/charts\/chart\d+\.xml$/i.test(target)) continue;
    const chartBytes = await readZipEntry(bytes, target, 4 * 1024 * 1024);
    if (!chartBytes || mediaBudget.items >= 80 || mediaBudget.bytes + chartBytes.length > 24 * 1024 * 1024) continue;
    mediaBudget.items += 1;
    mediaBudget.bytes += chartBytes.length;
    const chartXml = parseXml(chartBytes);
    const series = Array.from(chartXml.getElementsByTagNameNS("*", "ser")).map((entry) => {
      const title = Array.from(entry.getElementsByTagNameNS("*", "tx")).flatMap((node) => Array.from(node.getElementsByTagNameNS("*", "v")).map((value) => value.textContent || "")).join(" ") || "Series";
      const categories = Array.from(entry.getElementsByTagNameNS("*", "cat")).flatMap((node) => Array.from(node.getElementsByTagNameNS("*", "v")).map((value) => value.textContent || ""));
      const values = Array.from(entry.getElementsByTagNameNS("*", "val")).flatMap((node) => Array.from(node.getElementsByTagNameNS("*", "v")).map((value) => value.textContent || ""));
      return { title, points: values.slice(0, 20).map((value, index) => ({ label: categories[index] || String(index + 1), value })) };
    });
    if (series.length) charts.push({ series });
  }
  return { images, charts };
}

async function extractSlides(bytes) {
  const presentationBytes = await readZipEntry(bytes, "ppt/presentation.xml", 4 * 1024 * 1024);
  const relBytes = await readZipEntry(bytes, "ppt/_rels/presentation.xml.rels", 4 * 1024 * 1024);
  if (!presentationBytes || !relBytes) throw new Error("PowerPoint presentation structure is incomplete.");
  const presentation = parseXml(presentationBytes);
  const relationships = parseXml(relBytes);
  const rels = Array.from(relationships.getElementsByTagNameNS("*", "Relationship"));
  const slideIds = Array.from(presentation.getElementsByTagNameNS("*", "sldId")).slice(0, MAX_SLIDES);
  if (!slideIds.length) throw new Error("No slides were found in this presentation.");
  const slides = [];
  const mediaBudget = { items: 0, bytes: 0 };
  let totalSlideXmlBytes = 0;
  for (let index = 0; index < slideIds.length; index += 1) {
    const id = slideIds[index].getAttribute("r:id") || slideIds[index].getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const relation = rels.find((entry) => entry.getAttribute("Id") === id);
    const target = relation?.getAttribute("Target");
    if (!target) continue;
    const slidePath = cleanPath(target.startsWith("/") ? target.slice(1) : `ppt/${target}`);
    const slideBytes = await readZipEntry(bytes, slidePath, 4 * 1024 * 1024);
    if (!slideBytes) continue;
    totalSlideXmlBytes += slideBytes.length;
    if (totalSlideXmlBytes > 24 * 1024 * 1024) throw new Error("The presentation exceeds the total safe slide-data preview limit.");
    const slide = parseXml(slideBytes);
    const media = await extractSlideMedia(bytes, slideBytes, slidePath, mediaBudget);
    const shapes = Array.from(slide.getElementsByTagNameNS("*", "sp"));
    const textBlocks = shapes.map((shape) => {
      const paragraphs = Array.from(shape.getElementsByTagNameNS(XMLNS_DRAWING, "p"))
        .map((paragraph) => Array.from(paragraph.getElementsByTagNameNS(XMLNS_DRAWING, "t")).map((node) => node.textContent || "").join(""))
        .filter(Boolean);
      return paragraphs.join("\n");
    }).filter(Boolean);
    slides.push({ number: index + 1, textBlocks, images: media.images, charts: media.charts });
  }
  return slides;
}

export default function PresentationPreview({ item }) {
  const [slides, setSlides] = useState([]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setSlides([]);
    setActiveSlide(0);
    (async () => {
      try {
        const extracted = await extractSlides(readDataUrl(item?.dataUrl));
        if (active) setSlides(extracted);
      } catch (cause) {
        if (active) setError(cause?.message || "Unable to preview this presentation.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [item?.dataUrl]);

  if (loading) return <p role="status" className="p-6 text-center text-sm text-gray-400">Reading presentation slides…</p>;
  if (error) return <div className="p-5"><p role="alert" className="text-sm text-amber-300">{error}</p><p className="mt-2 text-xs text-gray-500">The original PPTX remains attached and can still be downloaded or sent to AI.</p></div>;
  if (!slides.length) return <p className="p-6 text-center text-sm text-gray-400">No readable slide text was found.</p>;

  const slide = slides[activeSlide];
  return <div className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <button type="button" onClick={() => setActiveSlide((value) => Math.max(0, value - 1))} disabled={activeSlide === 0} className="rounded-md border border-gray-700 px-3 py-1.5 text-xs text-gray-200 disabled:opacity-30">Previous</button>
      <span className="text-xs text-gray-400">Slide {activeSlide + 1} of {slides.length}</span>
      <button type="button" onClick={() => setActiveSlide((value) => Math.min(slides.length - 1, value + 1))} disabled={activeSlide === slides.length - 1} className="rounded-md border border-gray-700 px-3 py-1.5 text-xs text-gray-200 disabled:opacity-30">Next</button>
    </div>
    <section className="mx-auto flex aspect-video w-full max-w-3xl flex-col overflow-auto rounded-lg border border-gray-600 bg-white p-6 text-gray-900 shadow-lg sm:p-10">
      <p className="mb-4 text-right text-[10px] text-gray-400">{item.fileName || "PowerPoint"} · {slide.number}</p>
      {slide.images?.length > 0 && <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">{slide.images.map((image, index) => <figure key={image.name + index} className="overflow-hidden rounded-md border border-gray-200 bg-gray-50"><img src={image.src} alt={"Slide image " + (index + 1)} loading="lazy" className="max-h-64 w-full object-contain" /><figcaption className="truncate px-2 py-1 text-[9px] text-gray-500">{image.name}</figcaption></figure>)}</div>}
      {slide.textBlocks.map((block, index) => <p key={index} className={index === 0 ? "mb-4 whitespace-pre-wrap text-lg font-semibold sm:text-2xl" : "mb-3 whitespace-pre-wrap text-sm leading-6 sm:text-base"}>{block}</p>)}
      {slide.charts?.map((chart, chartIndex) => <section key={chartIndex} className="mb-4 rounded-md border border-gray-200 p-3"><p className="mb-2 text-xs font-semibold">Chart {chartIndex + 1} · Extracted data</p>{chart.series.map((series, seriesIndex) => <div key={seriesIndex} className="mb-2"><p className="text-[11px] font-medium">{series.title}</p><div className="overflow-x-auto"><table className="w-full text-left text-[10px]"><tbody>{series.points.map((point, pointIndex) => <tr key={pointIndex} className="border-t border-gray-100"><td className="py-1 pr-3">{point.label}</td><td className="py-1 tabular-nums">{point.value}</td></tr>)}</tbody></table></div></div>)}</section>)}
      {!slide.textBlocks.length && !slide.images?.length && !slide.charts?.length && <p className="m-auto text-sm text-gray-400">No readable text, image or cached chart data was found on this slide.</p>}
    </section>
    <p className="text-center text-[10px] text-gray-500">Read-only content preview · first {MAX_SLIDES} slides maximum. Text, embedded raster images and cached chart values are extracted; original positioning, themes, animations, audio and transitions are not reproduced.</p>
  </div>;
}
