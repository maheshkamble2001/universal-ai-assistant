import React, { useEffect, useState } from "react";

const ZOOM_MIN = 25;
const ZOOM_MAX = 300;

export default function ImageInputEnvironment({ item }) {
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [fit, setFit] = useState("contain");
  const [dimensions, setDimensions] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    setZoom(100);
    setRotation(0);
    setFit("contain");
    setDimensions(null);
    setLoadError("");
  }, [item?.dataUrl, item?.fileName]);

  if (!item?.dataUrl) {
    return <div className="rounded-xl border border-gray-700 bg-gray-950 p-5 text-sm text-gray-400">Image data is unavailable for preview.</div>;
  }

  return (
    <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100" aria-label="Image preview environment">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold">{item.fileName || "Image attachment"}</p>
          <p className="mt-1 text-[10px] text-gray-400">
            {item.mimeType || "Image"}{dimensions ? ` · ${dimensions.width} × ${dimensions.height} px` : ""}
            {Number.isFinite(item.sizeBytes) ? ` · ${(item.sizeBytes / 1024).toFixed(1)} KB` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" onClick={() => setZoom((value) => Math.max(ZOOM_MIN, value - 25))} disabled={zoom <= ZOOM_MIN} aria-label="Zoom out image" className="rounded-md border border-gray-700 px-2 py-1.5 text-xs hover:bg-gray-800 disabled:opacity-40">−</button>
          <span className="min-w-12 text-center text-[11px] tabular-nums text-gray-300">{zoom}%</span>
          <button type="button" onClick={() => setZoom((value) => Math.min(ZOOM_MAX, value + 25))} disabled={zoom >= ZOOM_MAX} aria-label="Zoom in image" className="rounded-md border border-gray-700 px-2 py-1.5 text-xs hover:bg-gray-800 disabled:opacity-40">+</button>
          <button type="button" onClick={() => setRotation((value) => (value + 90) % 360)} aria-label="Rotate image clockwise" className="rounded-md border border-gray-700 px-2 py-1.5 text-xs hover:bg-gray-800">↻ Rotate</button>
          <button type="button" onClick={() => { setZoom(100); setRotation(0); setFit("contain"); }} className="rounded-md border border-gray-700 px-2 py-1.5 text-xs text-emerald-300 hover:bg-gray-800">Reset</button>
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 px-3 py-2">
        <div className="flex gap-1" aria-label="Image fit mode">
          <button type="button" onClick={() => setFit("contain")} aria-pressed={fit === "contain"} className={"rounded-md px-2.5 py-1 text-[11px] " + (fit === "contain" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Fit</button>
          <button type="button" onClick={() => setFit("actual")} aria-pressed={fit === "actual"} className={"rounded-md px-2.5 py-1 text-[11px] " + (fit === "actual" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Actual size</button>
        </div>
        <span className="text-[10px] text-gray-500">Image is displayed safely as an image resource; SVG markup is not injected into the page.</span>
      </div>
      <div className="flex min-h-[260px] max-h-[72vh] items-center justify-center overflow-auto bg-[linear-gradient(45deg,#171717_25%,transparent_25%),linear-gradient(-45deg,#171717_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#171717_75%),linear-gradient(-45deg,transparent_75%,#171717_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0px] p-4">
        {loadError ? <p role="alert" className="text-sm text-red-300">{loadError}</p> : (
          <img
            src={item.dataUrl}
            alt={item.fileName || "Uploaded image"}
            onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setLoadError("This image could not be decoded by the browser. The original file is still available to download.")}
            className="max-w-none transition-transform duration-150"
            style={{
              width: fit === "actual" ? "auto" : `min(100%, ${zoom}%)`,
              maxWidth: fit === "actual" ? "none" : "100%",
              maxHeight: fit === "actual" ? "none" : "68vh",
              height: "auto",
              objectFit: "contain",
              transform: `rotate(${rotation}deg) scale(${fit === "actual" ? 1 : zoom / 100})`,
            }}
          />
        )}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">
        <span>{dimensions ? "Image loaded successfully" : "Loading image metadata…"}</span>
        <span>Zoom {ZOOM_MIN}–{ZOOM_MAX}% · Rotation in 90° steps</span>
      </footer>
    </section>
  );
}
