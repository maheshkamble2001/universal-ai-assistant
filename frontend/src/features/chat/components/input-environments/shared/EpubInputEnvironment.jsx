import React, { useEffect, useState } from "react";
import { unzipEntry, xmlDocument } from "./SpreadsheetPreview.jsx";

const MAX_EPUB_BYTES = 50 * 1024 * 1024;
const decoder = new TextDecoder("utf-8", { fatal: false });

function readDataUrl(dataUrl) {
  const payload = String(dataUrl || "").split(",", 2)[1];
  if (!payload) throw new Error("EPUB file data is missing.");
  if (payload.length > Math.ceil(MAX_EPUB_BYTES * 4 / 3) + 8) throw new Error("EPUB exceeds the 50 MB preview limit.");
  const binary = atob(payload);
  if (binary.length > MAX_EPUB_BYTES) throw new Error("EPUB exceeds the 50 MB preview limit.");
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function resolveArchivePath(base, target) {
  const cleanTarget = String(target || "").split("#")[0].split("?")[0];
  const combined = cleanTarget.startsWith("/") ? cleanTarget.slice(1) : (base ? base + "/" : "") + cleanTarget;
  const parts = [];
  for (const part of combined.replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) throw new Error("EPUB contains an invalid archive path.");
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}

function elementText(node, localName) {
  return node?.getElementsByTagNameNS("*", localName)?.[0]?.textContent?.trim() || "";
}

export async function parseEpub(bytes) {
  const containerBytes = await unzipEntry(bytes, "META-INF/container.xml");
  if (!containerBytes) throw new Error("EPUB package container was not found.");
  const container = xmlDocument(containerBytes);
  const packagePath = container.getElementsByTagNameNS("*", "rootfile")[0]?.getAttribute("full-path");
  if (!packagePath) throw new Error("EPUB package document path is missing.");
  const safePackagePath = resolveArchivePath("", packagePath);
  const packageBytes = await unzipEntry(bytes, safePackagePath);
  if (!packageBytes) throw new Error("EPUB package document could not be read.");
  const pkg = xmlDocument(packageBytes);
  const title = elementText(pkg, "title") || "Untitled EPUB";
  const creator = elementText(pkg, "creator");
  const manifest = new Map();
  const packageDirectory = safePackagePath.includes("/") ? safePackagePath.slice(0, safePackagePath.lastIndexOf("/")) : "";
  for (const item of Array.from(pkg.getElementsByTagNameNS("*", "item"))) {
    const id = item.getAttribute("id");
    const href = item.getAttribute("href");
    if (!id || !href) continue;
    manifest.set(id, {
      path: resolveArchivePath(packageDirectory, href),
      mediaType: item.getAttribute("media-type") || "",
      properties: item.getAttribute("properties") || "",
    });
  }
  const spine = Array.from(pkg.getElementsByTagNameNS("*", "itemref"));
  const chapters = [];
  for (const [index, reference] of spine.entries()) {
    if (chapters.length >= 100) break;
    const entry = manifest.get(reference.getAttribute("idref"));
    if (!entry || !/(xhtml|html)/i.test(entry.mediaType)) continue;
    const chapterBytes = await unzipEntry(bytes, entry.path);
    if (!chapterBytes) continue;
    const html = decoder.decode(chapterBytes);
    const parsed = new DOMParser().parseFromString(html, "application/xhtml+xml");
    const document = parsed.querySelector("parsererror")
      ? new DOMParser().parseFromString(html, "text/html")
      : parsed;
    chapters.push({
      id: reference.getAttribute("idref"),
      path: entry.path,
      title: elementText(document, "title") || "Chapter " + (index + 1),
      html,
    });
  }
  if (!chapters.length) throw new Error("No readable XHTML chapters were found in this EPUB.");

  const chapterByPath = new Map(chapters.map((chapter, index) => [chapter.path, index]));
  const toc = [];
  const navItem = Array.from(manifest.values()).find((entry) => /(^|\\s)nav(\\s|$)/i.test(entry.properties));
  if (navItem) {
    const navBytes = await unzipEntry(bytes, navItem.path);
    if (navBytes) {
      const navDoc = new DOMParser().parseFromString(decoder.decode(navBytes), "application/xhtml+xml");
      const navBase = navItem.path.includes("/") ? navItem.path.slice(0, navItem.path.lastIndexOf("/")) : "";
      const nav = Array.from(navDoc.getElementsByTagNameNS("*", "nav")).find((node) =>
        /toc/i.test(node.getAttribute("epub:type") || node.getAttributeNS("http://www.idpf.org/2007/ops", "type") || "")
      );
      for (const anchor of Array.from(nav?.getElementsByTagNameNS("*", "a") || [])) {
        const href = anchor.getAttribute("href") || "";
        const targetPath = resolveArchivePath(navBase, href);
        const chapterIndex = chapterByPath.get(targetPath);
        const label = anchor.textContent?.trim();
        if (chapterIndex !== undefined && label) toc.push({ label, chapterIndex });
      }
    }
  }
  if (!toc.length) {
    const ncxItem = Array.from(manifest.values()).find((entry) => entry.mediaType === "application/x-dtbncx+xml");
    if (ncxItem) {
      const ncxBytes = await unzipEntry(bytes, ncxItem.path);
      if (ncxBytes) {
        const ncxDoc = xmlDocument(ncxBytes);
        const ncxBase = ncxItem.path.includes("/") ? ncxItem.path.slice(0, ncxItem.path.lastIndexOf("/")) : "";
        for (const point of Array.from(ncxDoc.getElementsByTagNameNS("*", "navPoint"))) {
          const content = point.getElementsByTagNameNS("*", "content")[0];
          const label = point.getElementsByTagNameNS("*", "text")[0]?.textContent?.trim();
          const targetPath = resolveArchivePath(ncxBase, content?.getAttribute("src") || "");
          const chapterIndex = chapterByPath.get(targetPath);
          if (chapterIndex !== undefined && label) toc.push({ label, chapterIndex });
        }
      }
    }
  }
  return {
    title,
    creator,
    chapters,
    toc: toc.length ? toc : chapters.map((chapter, index) => ({ label: chapter.title, chapterIndex: index })),
    manifest: Array.from(manifest.values()),
  };
}

function assetMimeType(path, fallback = "application/octet-stream") {
  const extension = String(path || "").split(".").pop().toLowerCase();
  return ({
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
    webp: "image/webp", svg: "image/svg+xml", avif: "image/avif",
    woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf",
  })[extension] || fallback;
}

function toDataUrl(bytes, mime) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return "data:" + mime + ";base64," + btoa(binary);
}

async function buildSafeChapterHtml(bytes, chapter, manifest) {
  const parsed = new DOMParser().parseFromString(chapter.html, "text/html");
  parsed.querySelectorAll("script, iframe, object, embed, form, base, video, audio").forEach((node) => node.remove());
  const base = chapter.path.includes("/") ? chapter.path.slice(0, chapter.path.lastIndexOf("/")) : "";
  const resources = new Map(manifest.map((entry) => [entry.path, entry]));
  const resourceUrl = async (rawUrl) => {
    const value = String(rawUrl || "").trim();
    if (!value || /^(?:data:|https?:|mailto:|tel:|#|blob:)/i.test(value) || /^\\s*javascript:/i.test(value)) return "";
    let resourcePath;
    try { resourcePath = resolveArchivePath(base, value); } catch { return ""; }
    const resource = resources.get(resourcePath);
    const data = await unzipEntry(bytes, resourcePath);
    if (!data || data.length > 5 * 1024 * 1024) return "";
    return toDataUrl(data, resource?.mediaType || assetMimeType(resourcePath));
  };

  for (const image of Array.from(parsed.querySelectorAll("img, image"))) {
    const attribute = image.hasAttribute("href") ? "href" : "src";
    const url = await resourceUrl(image.getAttribute(attribute));
    if (url) image.setAttribute(attribute, url);
    else image.remove();
  }

  const styleBlocks = [];
  for (const link of Array.from(parsed.querySelectorAll('link[rel~="stylesheet"][href]'))) {
    const href = link.getAttribute("href");
    let stylePath;
    try { stylePath = resolveArchivePath(base, href); } catch { link.remove(); continue; }
    const cssBytes = await unzipEntry(bytes, stylePath);
    link.remove();
    if (!cssBytes || cssBytes.length > 2 * 1024 * 1024) continue;
    let css = decoder.decode(cssBytes).replace(/@import\\s+[^;]+;?/gi, "");
    const cssBase = stylePath.includes("/") ? stylePath.slice(0, stylePath.lastIndexOf("/")) : "";
    const urls = [...css.matchAll(/url\\(\\s*(['"]?)(.*?)\\1\\s*\\)/gi)];
    for (const match of urls) {
      const raw = match[2];
      const value = String(raw || "").trim();
      if (/^(?:data:|https?:|#|blob:)/i.test(value)) {
        if (/^https?:/i.test(value)) css = css.replace(match[0], "none");
        continue;
      }
      let assetPath;
      try { assetPath = resolveArchivePath(cssBase, value); } catch { css = css.replace(match[0], "none"); continue; }
      const asset = await unzipEntry(bytes, assetPath);
      if (!asset || asset.length > 5 * 1024 * 1024) css = css.replace(match[0], "none");
      else css = css.replace(match[0], "url(" + toDataUrl(asset, assetMimeType(assetPath)) + ")");
    }
    styleBlocks.push(css);
  }

  parsed.querySelectorAll("*").forEach((node) => {
    Array.from(node.attributes).forEach((attribute) => {
      if (/^on/i.test(attribute.name) || ((attribute.name === "href" || attribute.name === "src") && /^\\s*javascript:/i.test(attribute.value))) {
        node.removeAttribute(attribute.name);
      }
    });
  });
  const defaultCss = "body{font:16px/1.7 Georgia,serif;max-width:850px;margin:2rem auto;padding:0 1.25rem;color:#222}img{max-width:100%;height:auto}table{max-width:100%;border-collapse:collapse}pre{white-space:pre-wrap;overflow-wrap:anywhere}";
  return "<!doctype html><html><head><meta charset=\\"utf-8\\"><meta name=\\"viewport\\" content=\\"width=device-width,initial-scale=1\\"><style>" + defaultCss + "\\n" + styleBlocks.join("\\n") + "</style></head><body>" + parsed.body.innerHTML + "</body></html>";
}

export default function EpubInputEnvironment({ item }) {
  const [book, setBook] = useState(null);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setBook(null);
    setChapterIndex(0);
    (async () => {
      try {
        const parsed = await parseEpub(readDataUrl(item?.dataUrl));
        if (active) setBook(parsed);
      } catch (cause) {
        if (active) setError(cause?.message || "Unable to preview this EPUB.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [item?.dataUrl, item?.fileName]);

  const chapter = book?.chapters?.[chapterIndex];
  const [chapterHtml, setChapterHtml] = useState("");

  useEffect(() => {
    let active = true;
    setChapterHtml("");
    if (!chapter || !item?.dataUrl || !book?.manifest) return () => { active = false; };
    (async () => {
      try {
        const html = await buildSafeChapterHtml(readDataUrl(item.dataUrl), chapter, book.manifest);
        if (active) setChapterHtml(html);
      } catch {
        if (active) setChapterHtml("<!doctype html><html><body><p>Chapter resources could not be loaded. Text preview may be incomplete.</p></body></html>");
      }
    })();
    return () => { active = false; };
  }, [chapter, item?.dataUrl, book?.manifest]);

  if (loading) return <p role="status" className="p-6 text-center text-sm text-gray-400">Reading EPUB book…</p>;
  if (error) return <div className="p-5"><p role="alert" className="text-sm text-amber-300">{error}</p><p className="mt-2 text-xs text-gray-500">The original EPUB remains attached and can still be downloaded or sent to AI.</p></div>;
  if (!book || !chapter) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800 bg-gray-900 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">EPUB reader preview</p>
        <h3 className="mt-1 text-base font-semibold">{book.title}</h3>
        {book.creator && <p className="mt-1 text-xs text-gray-400">{book.creator}</p>}
      </header>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 p-3">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-[11px] text-gray-400">
          <span className="shrink-0">Contents</span>
          <select value={chapterIndex} onChange={(event) => setChapterIndex(Number(event.target.value))} className="min-w-0 flex-1 rounded-lg border border-gray-700 bg-gray-900 px-2 py-2 text-xs text-gray-100">
            {book.toc.map((entry, index) => <option key={entry.chapterIndex + ":" + index} value={entry.chapterIndex}>{entry.label}</option>)}
          </select>
        </label>
        <span className="text-[10px] text-gray-500">{chapterIndex + 1} / {book.chapters.length}</span>
      </div>
      <div className="flex items-center justify-between gap-2 border-b border-gray-800 p-3">
        <button type="button" onClick={() => setChapterIndex((current) => Math.max(0, current - 1))} disabled={chapterIndex === 0} className="rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-200 disabled:opacity-40">Previous chapter</button>
        <span className="min-w-0 truncate text-center text-[11px] text-gray-400">{chapter.title}</span>
        <button type="button" onClick={() => setChapterIndex((current) => Math.min(book.chapters.length - 1, current + 1))} disabled={chapterIndex >= book.chapters.length - 1} className="rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-200 disabled:opacity-40">Next chapter</button>
      </div>
      {chapterHtml ? <iframe title={book.title + " - " + chapter.title} srcDoc={chapterHtml} sandbox="" referrerPolicy="no-referrer" className="h-[72vh] w-full bg-white" /> : <p role="status" className="p-8 text-center text-xs text-gray-500">Loading chapter resources…</p>}
      <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">Safe chapter preview. Scripts and active embedded content are disabled. Contents navigation follows the EPUB navigation document when available. Embedded images and stylesheets are loaded from the local archive; scripts and external resources are disabled.</footer>
    </section>
  );
}
