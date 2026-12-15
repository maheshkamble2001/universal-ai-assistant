import React, { useEffect, useRef, useState } from "react";

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

function formatTime(value) {
  if (!Number.isFinite(value) || value < 0) return "--:--";
  const total = Math.floor(value);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0
    ? [hours, String(minutes).padStart(2, "0"), String(seconds).padStart(2, "0")].join(":")
    : [minutes, String(seconds).padStart(2, "0")].join(":");
}

function formatBytes(value) {
  if (!Number.isFinite(value) || value < 0) return "Unknown size";
  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + " KB";
  return (value / (1024 * 1024)).toFixed(2) + " MB";
}

export default function VideoInputEnvironment({ item }) {
  const videoRef = useRef(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [error, setError] = useState("");

  useEffect(() => {
    setDuration(0);
    setCurrentTime(0);
    setPlaybackRate(1);
    setDimensions({ width: 0, height: 0 });
    setError("");
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      videoRef.current.playbackRate = 1;
      videoRef.current.load();
    }
  }, [item?.dataUrl, item?.fileName]);

  function handleSeek(event) {
    const nextTime = Number(event.target.value);
    if (!Number.isFinite(nextTime) || !videoRef.current) return;
    videoRef.current.currentTime = nextTime;
    setCurrentTime(nextTime);
  }

  function handleRateChange(event) {
    const nextRate = Number(event.target.value);
    if (!PLAYBACK_RATES.includes(nextRate)) return;
    setPlaybackRate(nextRate);
    if (videoRef.current) videoRef.current.playbackRate = nextRate;
  }

  if (!item?.dataUrl) {
    return <div className="rounded-xl border border-gray-700 bg-gray-950 p-5 text-sm text-gray-400">Video data is unavailable for preview.</div>;
  }

  return (
    <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100" aria-label="Video input preview environment">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{item.fileName || "Video attachment"}</p>
          <p className="mt-1 truncate text-[10px] text-gray-400">{item.mimeType || "Video file"} · {formatBytes(item.sizeBytes)}</p>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-gray-400">
          Playback speed
          <select value={playbackRate} onChange={handleRateChange} className="rounded-lg border border-gray-700 bg-gray-950 px-2 py-1.5 text-xs text-gray-100 focus:border-emerald-600 focus:outline-none" aria-label="Video playback speed">
            {PLAYBACK_RATES.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
          </select>
        </label>
      </header>

      <div className="space-y-4 p-4">
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          src={item.dataUrl}
          className="max-h-[65vh] w-full rounded-lg bg-black"
          onLoadedMetadata={(event) => {
            const video = event.currentTarget;
            setDuration(Number.isFinite(video.duration) ? video.duration : 0);
            setDimensions({ width: video.videoWidth || 0, height: video.videoHeight || 0 });
            setError("");
          }}
          onDurationChange={(event) => {
            const nextDuration = event.currentTarget.duration;
            if (Number.isFinite(nextDuration)) setDuration(nextDuration);
          }}
          onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime || 0)}
          onEnded={() => setCurrentTime(duration)}
          onError={() => setError("This video format or codec could not be played by the current browser. The original attachment is still available.") }
        />
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] tabular-nums text-gray-400">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
          <input
            type="range"
            min="0"
            max={duration > 0 ? duration : 0}
            step="0.1"
            value={Math.min(currentTime, duration || 0)}
            onChange={handleSeek}
            disabled={!duration}
            aria-label="Seek video position"
            className="w-full accent-emerald-500 disabled:opacity-40"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-lg border border-gray-800 bg-gray-900/60 p-3 sm:grid-cols-3">
          <div><p className="text-[10px] text-gray-500">Duration</p><p className="mt-1 text-xs font-medium tabular-nums">{formatTime(duration)}</p></div>
          <div><p className="text-[10px] text-gray-500">Resolution</p><p className="mt-1 text-xs font-medium">{dimensions.width && dimensions.height ? dimensions.width + " × " + dimensions.height : "Loading…"}</p></div>
          <div><p className="text-[10px] text-gray-500">File size</p><p className="mt-1 text-xs font-medium">{formatBytes(item.sizeBytes)}</p></div>
        </div>
        {error ? (
          <p role="alert" className="rounded-lg border border-red-900/60 bg-red-950/30 p-3 text-xs text-red-300">{error}</p>
        ) : (
          <p role="status" className="text-[11px] text-gray-500">
            {duration > 0 ? "Video ready · Use the player controls to play, pause, adjust volume, or seek." : "Loading video metadata…"}
          </p>
        )}
      </div>
      <footer className="border-t border-gray-800 px-4 py-2 text-[10px] text-gray-500">
        Preview only · Video is played locally in the browser. Codec support depends on the browser and operating system.
      </footer>
    </section>
  );
}
