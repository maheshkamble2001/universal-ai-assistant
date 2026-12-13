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

async function readZipEntry(bytes, wantedName) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const first = Math.max(0, bytes.length - 65557);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= first; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) { end = offset; break; }
  }
  if (end < 0) throw new Error("This presentation is not a supported PPTX archive.");
  const count = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Presentation archive directory is malformed.");
    const method = view.getUint16(cursor + 10, true);
    const size = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const entryName = encoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    if (entryName === wantedName) {
      if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("Presentation slide entry is malformed.");
      const start = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
      const compressed = bytes.subarray(start, start + size);
      if (method === 0) return compressed;
      if (method !== 8 || typeof DecompressionStream === "undefined") throw new Error("This browser cannot decompress PPTX slides.");
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    cursor += 46 + nameLength + extraLength + commentLength;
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

async function extractSlides(bytes) {
  const presentationBytes = await readZipEntry(bytes, "ppt/presentation.xml");
  const relBytes = await readZipEntry(bytes, "ppt/_rels/presentation.xml.rels");
  if (!presentationBytes || !relBytes) throw new Error("PowerPoint presentation structure is incomplete.");
  const presentation = parseXml(presentationBytes);
  const relationships = parseXml(relBytes);
  const rels = Array.from(relationships.getElementsByTagNameNS("*", "Relationship"));
  const slideIds = Array.from(presentation.getElementsByTagNameNS("*", "sldId")).slice(0, MAX_SLIDES);
  if (!slideIds.length) throw new Error("No slides were found in this presentation.");
  const slides = [];
  for (let index = 0; index < slideIds.length; index += 1) {
    const id = slideIds[index].getAttribute("r:id") || slideIds[index].getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const relation = rels.find((entry) => entry.getAttribute("Id") === id);
    const target = relation?.getAttribute("Target");
    if (!target) continue;
    const slidePath = cleanPath(target.startsWith("/") ? target.slice(1) : `ppt/${target}`);
    const slideBytes = await readZipEntry(bytes, slidePath);
    if (!slideBytes) continue;
    const slide = parseXml(slideBytes);
    const shapes = Array.from(slide.getElementsByTagNameNS("*", "sp"));
    const textBlocks = shapes.map((shape) => {
      const paragraphs = Array.from(shape.getElementsByTagNameNS(XMLNS_DRAWING, "p"))
        .map((paragraph) => Array.from(paragraph.getElementsByTagNameNS(XMLNS_DRAWING, "t")).map((node) => node.textContent || "").join(""))
        .filter(Boolean);
      return paragraphs.join("\n");
    }).filter(Boolean);
    slides.push({ number: index + 1, textBlocks });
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
      {slide.textBlocks.length ? slide.textBlocks.map((block, index) => <p key={index} className={index === 0 ? "mb-4 whitespace-pre-wrap text-lg font-semibold sm:text-2xl" : "mb-3 whitespace-pre-wrap text-sm leading-6 sm:text-base"}>{block}</p>) : <p className="m-auto text-sm text-gray-400">No text content on this slide. Images, charts and animations are not rendered in this text preview.</p>}
    </section>
    <p className="text-center text-[10px] text-gray-500">Read-only text preview · first {MAX_SLIDES} slides maximum. Original slide design, images, charts, audio and animations are not rendered.</p>
  </div>;
}
