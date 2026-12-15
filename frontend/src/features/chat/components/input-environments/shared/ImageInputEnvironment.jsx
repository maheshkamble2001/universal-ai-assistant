import React, { useEffect, useRef, useState } from "react";

const ZOOM_MIN = 25;
const ZOOM_MAX = 300;
const MAX_INSPECTABLE_GIF_FRAMES = 1000;

function isGif(item) {
  return String(item?.mimeType || "").toLowerCase().includes("gif") || /\\.gif$/i.test(item?.fileName || "");
}

async function createGifDecoder(dataUrl) {
  if (typeof window === "undefined" || typeof window.ImageDecoder !== "function") {
    throw new Error("Frame-by-frame GIF inspection is not supported by this browser. Use the animated preview instead.");
  }
  const response = await fetch(dataUrl);
  if (!response.ok) throw new Error("Unable to read the GIF data.");
  const bytes = await response.arrayBuffer();
  const decoder = new window.ImageDecoder({ data: bytes, type: "image/gif" });
  await decoder.tracks.ready;
  const track = decoder.tracks.selectedTrack;
  if (!track || !Number.isFinite(track.frameCount) || track.frameCount < 1) {
    decoder.close();
    throw new Error("No animation frames were found in this GIF.");
  }
  return { decoder, frameCount: Math.min(track.frameCount, MAX_INSPECTABLE_GIF_FRAMES), totalFrames: track.frameCount };
}

export default function ImageInputEnvironment({ item }) {
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [fit, setFit] = useState("contain");
  const [dimensions, setDimensions] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [gifMode, setGifMode] = useState("animated");
  const [gifFrameCount, setGifFrameCount] = useState(0);
  const [gifTotalFrames, setGifTotalFrames] = useState(0);
  const [gifFrameIndex, setGifFrameIndex] = useState(0);
  const [gifFrameUrl, setGifFrameUrl] = useState("");
  const [gifFrameDuration, setGifFrameDuration] = useState(null);
  const [gifStatus, setGifStatus] = useState("");
  const decoderRef = useRef(null);

  useEffect(() => {
    setZoom(100);
    setRotation(0);
    setFit("contain");
    setDimensions(null);
    setLoadError("");
    setGifMode("animated");
    setGifFrameCount(0);
    setGifTotalFrames(0);
    setGifFrameIndex(0);
    setGifFrameUrl("");
    setGifFrameDuration(null);
    setGifStatus("");
    return () => {
      decoderRef.current?.close();
      decoderRef.current = null;
    };
  }, [item?.dataUrl, item?.fileName]);

  useEffect(() => {
    let cancelled = false;
    if (!isGif(item) || !item?.dataUrl) return undefined;
    setGifStatus("Preparing GIF frame inspector…");
    createGifDecoder(item.dataUrl).then(({ decoder, frameCount, totalFrames }) => {
      if (cancelled) {
        decoder.close();
        return;
      }
      decoderRef.current?.close();
      decoderRef.current = decoder;
      setGifFrameCount(frameCount);
      setGifTotalFrames(totalFrames);
      setGifFrameIndex(0);
      setGifMode("inspector");
      setGifStatus(totalFrames > frameCount ? `Frame inspection is limited to the first ${frameCount.toLocaleString()} of ${totalFrames.toLocaleString()} frames.` : "");
    }).catch((error) => {
      if (!cancelled) {
        setGifMode("animated");
        setGifStatus(error?.message || "GIF frame inspection is unavailable.");
      }
    });
    return () => { cancelled = true; };
  }, [item?.dataUrl, item?.fileName, item?.mimeType]);

  useEffect(() => {
    let cancelled = false;
    const decoder = decoderRef.current;
    if (!decoder || !gifFrameCount || gifMode !== "inspector") return undefined;
    setGifStatus("Decoding frame…");
    decoder.decode({ frameIndex: gifFrameIndex, completeFramesOnly: true }).then(({ image }) => {
      if (cancelled) {
        image.close();
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.width = image.displayWidth || image.codedWidth;
      canvas.height = image.displayHeight || image.codedHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Unable to create a canvas for this GIF frame.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      setGifFrameUrl(canvas.toDataURL("image/png"));
      setGifFrameDuration(Number.isFinite(image.duration) ? Math.round(image.duration / 1000) : null);
      setGifStatus("");
      image.close();
    }).catch((error) => {
      if (!cancelled) setGifStatus(error?.message || "Unable to decode this GIF frame.");
    });
    return () => { cancelled = true; };
  }, [gifFrameIndex, gifFrameCount, gifMode]);

  if (!item?.dataUrl) {
    return <div className="rounded-xl border border-gray-700 bg-gray-950 p-5 text-sm text-gray-400">Image data is unavailable for preview.</div>;
  }

  const displayedImage = isGif(item) && gifMode === "inspector" && gifFrameUrl ? gifFrameUrl : item.dataUrl;
  const imageIsStaticFrame = isGif(item) && gifMode === "inspector";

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
      {isGif(item) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-800 px-3 py-2">
          <button type="button" onClick={() => setGifMode("animated")} aria-pressed={gifMode === "animated"} className={"rounded-md px-2.5 py-1 text-[11px] " + (gifMode === "animated" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Animated preview</button>
          <button type="button" onClick={() => gifFrameCount && setGifMode("inspector")} disabled={!gifFrameCount} aria-pressed={gifMode === "inspector"} className={"rounded-md px-2.5 py-1 text-[11px] disabled:opacity-40 " + (gifMode === "inspector" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Frame inspector</button>
          {gifFrameCount > 0 && <span className="text-[10px] text-gray-400">{gifFrameCount.toLocaleString()} inspectable / {gifTotalFrames.toLocaleString()} total frames</span>}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 px-3 py-2">
        <div className="flex gap-1" aria-label="Image fit mode">
          <button type="button" onClick={() => setFit("contain")} aria-pressed={fit === "contain"} className={"rounded-md px-2.5 py-1 text-[11px] " + (fit === "contain" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Fit</button>
          <button type="button" onClick={() => setFit("actual")} aria-pressed={fit === "actual"} className={"rounded-md px-2.5 py-1 text-[11px] " + (fit === "actual" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Actual size</button>
        </div>
        <span className="text-[10px] text-gray-500">SVG is displayed as an image resource; its markup is not injected into the page.</span>
      </div>
      <div className="flex min-h-[260px] max-h-[72vh] items-center justify-center overflow-auto bg-[linear-gradient(45deg,#171717_25%,transparent_25%),linear-gradient(-45deg,#171717_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#171717_75%),linear-gradient(-45deg,transparent_75%,#171717_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0px] p-4">
        {loadError ? <p role="alert" className="text-sm text-red-300">{loadError}</p> : (
          <img
            src={displayedImage}
            alt={item.fileName || "Uploaded image"}
            onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setLoadError("This image could not be decoded by the browser. The original file is still available to download.")}
            className="max-w-none transition-transform duration-150"
            style={{
              width: "auto",
              maxWidth: fit === "actual" ? "none" : "100%",
              maxHeight: fit === "actual" ? "none" : "68vh",
              height: "auto",
              objectFit: "contain",
              transform: `rotate(${rotation}deg) scale(${fit === "actual" ? 1 : zoom / 100})`,
            }}
          />
        )}
      </div>
      {isGif(item) && gifMode === "inspector" && (
        <div className="space-y-2 border-t border-gray-800 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setGifFrameIndex((value) => Math.max(0, value - 1))} disabled={gifFrameIndex <= 0} className="rounded-md border border-gray-700 px-3 py-1.5 text-xs hover:bg-gray-800 disabled:opacity-40">Previous frame</button>
              <button type="button" onClick={() => setGifFrameIndex((value) => Math.min(gifFrameCount - 1, value + 1))} disabled={gifFrameIndex >= gifFrameCount - 1} className="rounded-md border border-gray-700 px-3 py-1.5 text-xs hover:bg-gray-800 disabled:opacity-40">Next frame</button>
            </div>
            <span className="text-[11px] tabular-nums text-gray-300">Frame {gifFrameIndex + 1} / {gifFrameCount}{gifFrameDuration !== null ? ` · ${gifFrameDuration} ms` : ""}</span>
          </div>
          <input type="range" min="0" max={Math.max(0, gifFrameCount - 1)} value={gifFrameIndex} onChange={(event) => setGifFrameIndex(Number(event.target.value))} aria-label="GIF frame position" className="w-full accent-emerald-500" />
        </div>
      )}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">
        <span>{gifStatus || (dimensions ? (imageIsStaticFrame ? "GIF frame decoded successfully" : "Image loaded successfully") : "Loading image metadata…")}</span>
        <span>Zoom {ZOOM_MIN}–{ZOOM_MAX}% · Rotation in 90° steps</span>
      </footer>
    </section>
  );
}
