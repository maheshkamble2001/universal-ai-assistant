import React, { useEffect, useMemo, useState } from "react";
import { parseZip } from "./archiveParser.js";

const MAX_DOCX_BYTES = 25 * 1024 * 1024;
const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

function decodeDataUrl(dataUrl) {
  const payload = String(dataUrl || "").split(",", 2)[1];
  if (!payload) throw new Error("Word document data is unavailable.");
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(0);
  return bytes;
}

function extractParagraphs(xml) {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) {
    throw new Error("Word document XML external declarations are not allowed.");
  }
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.querySelector("parsererror")) throw new Error("The Word document content XML is malformed.");
  const body = document.getElementsByTagNameNS(WORD_NS, "body")[0];
  if (!body) throw new Error("The Word document does not contain a readable document body.");
  const paragraphs = Array.from(body.getElementsByTagNameNS(WORD_NS, "p")).map((paragraph, index) => {
    const parts = [];
    const collectText = (node) => {
      for (const child of Array.from(node.childNodes || [])) {
        if (child.nodeType === 3) continue;
        if (child.namespaceURI !== WORD_NS) {
          collectText(child);
          continue;
        }
        if (child.localName === "t" || child.localName === "delText") {
          parts.push(child.textContent || "");
        } else if (child.localName === "tab") {
          parts.push("\\t");
        } else if (child.localName === "br" || child.localName === "cr") {
          parts.push(child.getAttributeNS(WORD_NS, "type") === "page" ? "\\n\\n" : "\\n");
        } else if (child.localName === "noBreakHyphen") {
          parts.push("‑");
        } else if (child.localName === "softHyphen") {
          parts.push("\\u00ad");
        } else {
          collectText(child);
        }
      }
    };
    collectText(paragraph);
    const text = parts.join("");
    const style = paragraph.getElementsByTagNameNS(WORD_NS, "pStyle")[0]?.getAttributeNS(WORD_NS, "val") || "";
    const isPageBreak = text.includes("\\n\\n");
    return { id: index, text, style, isPageBreak };
  }).filter((paragraph) => paragraph.text.trim() || paragraph.isPageBreak);
  return paragraphs;
}

export default function WordDocumentInputEnvironment({ item }) {
  const [paragraphs, setParagraphs] = useState([]);
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("preview");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setParagraphs([]);
    setSource("");
    setMode("preview");
    (async () => {
      try {
        const bytes = decodeDataUrl(item?.dataUrl);
        if (!bytes.length || bytes.byteLength > MAX_DOCX_BYTES) {
          throw new Error("DOCX preview supports files up to 25 MB.");
        }
        const entries = await parseZip(bytes);
        const documentEntry = entries.find((entry) => entry.path === "word/document.xml");
        if (!documentEntry?.data) {
          throw new Error(documentEntry?.error || "The DOCX package does not contain word/document.xml.");
        }
        const xml = new TextDecoder("utf-8", { fatal: true }).decode(documentEntry.data);
        const extracted = extractParagraphs(xml);
        if (!extracted.some((paragraph) => paragraph.text.trim())) {
          throw new Error("No readable text was found in this Word document.");
        }
        if (active) {
          setParagraphs(extracted);
          setSource(xml);
        }
      } catch (cause) {
        if (active) setError(cause?.message || "Unable to preview this Word document.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [item?.dataUrl]);

  const wordCount = useMemo(() => paragraphs.reduce((count, paragraph) =>
    count + (paragraph.text.trim() ? paragraph.text.trim().split(/\s+/).length : 0), 0), [paragraphs]);

  if (loading) return <p role="status" className="p-6 text-center text-sm text-gray-400">Reading Word document…</p>;
  if (error) return <div className="rounded-xl border border-gray-700 bg-gray-950 p-5">
    <p role="alert" className="text-sm text-amber-300">{error}</p>
    <p className="mt-2 text-xs text-gray-500">The original DOCX remains attached and can still be downloaded or sent to AI.</p>
  </div>;

  return <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-3">
      <div className="min-w-0"><p className="truncate text-sm font-semibold">{item?.fileName || "Word document"}</p>
        <p className="mt-1 text-[10px] text-gray-400">DOCX · {paragraphs.length} paragraphs · {wordCount.toLocaleString()} words · read-only preview</p></div>
      <div className="flex gap-1">
        <button type="button" onClick={() => setMode("preview")} className={"rounded-lg px-3 py-1.5 text-xs " + (mode === "preview" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Document</button>
        <button type="button" onClick={() => setMode("source")} className={"rounded-lg px-3 py-1.5 text-xs " + (mode === "source" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>XML source</button>
      </div>
    </header>
    {mode === "source" ? <pre className="max-h-[72vh] overflow-auto whitespace-pre-wrap break-words p-4 text-xs text-gray-300">{source}</pre> :
      <article className="mx-auto max-h-[72vh] max-w-4xl overflow-auto bg-white px-6 py-8 text-gray-900 sm:px-12">
        {paragraphs.map((paragraph) => {
          const style = paragraph.style.toLowerCase();
          const heading = /^(title|subtitle|heading[1-6])$/.test(style);
          const className = style === "title" ? "mb-5 text-3xl font-bold" :
            style === "subtitle" ? "mb-5 text-xl text-gray-600" :
            /^heading[1-2]$/.test(style) ? "mb-3 mt-6 text-xl font-semibold" :
            heading ? "mb-3 mt-4 text-lg font-semibold" : "mb-3 whitespace-pre-wrap text-sm leading-7";
          return <p key={paragraph.id} className={className}>{paragraph.text || (paragraph.isPageBreak ? " " : "")}</p>;
        })}
      </article>}
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">
      Text and basic heading styles are extracted from the DOCX package. Original page layout, floating objects, charts and advanced formatting are not reproduced.
    </footer>
  </section>;
}
