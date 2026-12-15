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

export default function AudioInputEnvironment({ item }) {
  const audioRef = useRef(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    setDuration(0);
    setCurrentTime(0);
    setPlaybackRate(1);
    setError("");
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = 1;
      audioRef.current.load();
    }
  }, [item?.dataUrl, item?.fileName]);

  function handleSeek(event) {
    const nextTime = Number(event.target.value);
    if (!Number.isFinite(nextTime) || !audioRef.current) return;
    audioRef.current.currentTime = nextTime;
    setCurrentTime(nextTime);
  }

  function handleRateChange(event) {
    const nextRate = Number(event.target.value);
    if (!PLAYBACK_RATES.includes(nextRate)) return;
    setPlaybackRate(nextRate);
    if (audioRef.current) audioRef.current.playbackRate = nextRate;
  }

  if (!item?.dataUrl) {
    return <div className="rounded-xl border border-gray-700 bg-gray-950 p-5 text-sm text-gray-400">Audio data is unavailable for preview.</div>;
  }

  return (
    <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100" aria-label="Audio input preview environment">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-800 bg-emerald-950 text-emerald-300" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.7">
              <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{item.fileName || "Audio attachment"}</p>
            <p className="mt-1 truncate text-[10px] text-gray-400">{item.mimeType || "Audio file"} · {formatBytes(item.sizeBytes)}</p>
          </div>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-gray-400">
          Playback speed
          <select value={playbackRate} onChange={handleRateChange} className="rounded-lg border border-gray-700 bg-gray-950 px-2 py-1.5 text-xs text-gray-100 focus:border-emerald-600 focus:outline-none" aria-label="Audio playback speed">
            {PLAYBACK_RATES.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
          </select>
        </label>
      </header>

      <div className="space-y-4 p-4">
        <audio
          ref={audioRef}
          controls
          preload="metadata"
          src={item.dataUrl}
          className="w-full"
          onLoadedMetadata={(event) => {
            const nextDuration = event.currentTarget.duration;
            setDuration(Number.isFinite(nextDuration) ? nextDuration : 0);
            setError("");
          }}
          onDurationChange={(event) => {
            const nextDuration = event.currentTarget.duration;
            if (Number.isFinite(nextDuration)) setDuration(nextDuration);
          }}
          onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime || 0)}
          onEnded={() => setCurrentTime(duration)}
          onError={() => setError("This audio format could not be played by the current browser. The original attachment is still available.") }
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
            aria-label="Seek audio position"
            className="w-full accent-emerald-500 disabled:opacity-40"
          />
        </div>
        {error ? (
          <p role="alert" className="rounded-lg border border-red-900/60 bg-red-950/30 p-3 text-xs text-red-300">{error}</p>
        ) : (
          <p role="status" className="text-[11px] text-gray-500">
            {duration > 0 ? "Audio ready · Use the player controls to play, pause, adjust volume, or seek." : "Loading audio metadata…"}
          </p>
        )}
      </div>
      <footer className="border-t border-gray-800 px-4 py-2 text-[10px] text-gray-500">
        Preview only · Audio is played locally in the browser; no transcription or upload processing is performed here.
      </footer>
    </section>
  );
}
