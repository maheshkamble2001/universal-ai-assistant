import React, { useEffect, useRef, useState } from "react";

const MAX_RECORDING_BYTES = 10 * 1024 * 1024;

function getSupportedRecordingType() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
    .find((type) => MediaRecorder.isTypeSupported?.(type)) || "";
}

export default function ScreenInputEnvironment({ onCapture, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingBytes, setRecordingBytes] = useState(0);
  const [sourceLabel, setSourceLabel] = useState("Choose a screen, window, or browser tab");
  const [capturing, setCapturing] = useState(false);

  function stopStream() {
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCapturing(false);
  }

  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = null;
      recorder.ondataavailable = null;
      recorder.stop();
    }
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
  }, []);

  async function startCapture() {
    setError("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getDisplayMedia) {
      setError("Screen capture requires HTTPS or localhost and a browser that supports screen sharing.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15, max: 30 } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings?.() || {};
      setSourceLabel(settings.displaySurface
        ? settings.displaySurface.charAt(0).toUpperCase() + settings.displaySurface.slice(1)
        : "Screen source selected");
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      track?.addEventListener?.("ended", () => {
        if (recorderRef.current?.state === "recording") recorderRef.current.stop();
        stopStream();
      }, { once: true });
      setCapturing(true);
    } catch (captureError) {
      const message = captureError?.name === "NotAllowedError"
        ? "Screen sharing was cancelled or permission was denied."
        : captureError?.name === "NotFoundError"
          ? "No screen source was selected."
          : "Unable to start screen capture. Check browser permissions and try again.";
      setError(message);
    }
  }

  function captureScreenshot() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError("The screen preview is not ready yet. Please wait and try again.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("Unable to capture a screenshot from this screen source.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setError("Unable to create the screenshot. Please try again.");
        return;
      }
      onCapture?.(new File([blob], `screen-capture-${Date.now()}.png`, { type: "image/png" }));
    }, "image/png");
  }

  function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop?.();
      return;
    }
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setError("Screen recording is not supported by this browser. You can still capture a screenshot.");
      return;
    }
    try {
      const mimeType = getSupportedRecordingType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      setRecordingBytes(0);
      recorder.ondataavailable = (event) => {
        if (!event.data?.size) return;
        chunksRef.current.push(event.data);
        const total = chunksRef.current.reduce((sum, chunk) => sum + chunk.size, 0);
        setRecordingBytes(total);
        if (total >= MAX_RECORDING_BYTES && recorder.state === "recording") {
          setError("The 10 MB recording limit was reached. The recording has been stopped.");
          recorder.stop();
        }
      };
      recorder.onerror = () => {
        setError("Screen recording failed. Please try again.");
        setRecording(false);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
        if (blob.size) {
          const file = new File([blob], `screen-recording-${Date.now()}.webm`, { type: blob.type || "video/webm" });
          onCapture?.(file);
        } else {
          setError("No screen video was recorded. Please try again.");
        }
        chunksRef.current = [];
        setRecording(false);
      };
      recorder.start(1000);
      setRecording(true);
      setError("");
    } catch {
      setError("Unable to start screen recording in this browser.");
    }
  }

  function closeEnvironment() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    stopStream();
    onClose?.();
  }

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      streamRef.current?.getTracks?.().forEach((track) => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCapturing(false);
      onClose?.();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Screen input environment"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeEnvironment();
      }}
    >
      <section className="w-full max-w-4xl overflow-hidden rounded-2xl border border-gray-700 bg-gray-950 text-gray-100 shadow-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-4">
          <div>
            <h2 className="text-sm font-semibold">Screen Input Environment</h2>
            <p className="mt-1 text-[11px] text-gray-400">{sourceLabel} · Local preview</p>
          </div>
          <button type="button" onClick={closeEnvironment} className="rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-300 hover:bg-gray-800">Close</button>
        </header>
        <div className="space-y-4 p-4">
          <div className="flex min-h-56 items-center justify-center overflow-hidden rounded-xl border border-gray-800 bg-black">
            {capturing
              ? <video ref={videoRef} autoPlay muted playsInline className="max-h-[58vh] w-full object-contain" aria-label="Live screen preview" />
              : <div className="p-8 text-center"><p className="text-sm text-gray-300">No screen source selected</p><p className="mt-2 text-xs text-gray-500">Choose a screen, application window, or browser tab to begin.</p></div>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!capturing ? (
              <button type="button" onClick={startCapture} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600">Choose screen source</button>
            ) : (
              <>
                <button type="button" onClick={captureScreenshot} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600">Capture screenshot</button>
                <button type="button" onClick={toggleRecording} className={"rounded-lg px-4 py-2 text-xs font-semibold " + (recording ? "bg-red-700 text-white hover:bg-red-600" : "border border-gray-700 text-gray-200 hover:bg-gray-800")}>{recording ? "Stop recording" : "Start recording"}</button>
                <button type="button" onClick={stopStream} className="rounded-lg border border-gray-700 px-4 py-2 text-xs text-gray-300 hover:bg-gray-800">Stop sharing</button>
              </>
            )}
          </div>
          {recording && <p role="status" className="text-xs text-emerald-300">Recording screen · {(recordingBytes / (1024 * 1024)).toFixed(1)} MB / 10 MB</p>}
          {error && <p role="alert" className="rounded-lg border border-red-900/70 bg-red-950/30 p-3 text-xs text-red-300">{error}</p>}
          <p className="text-[10px] leading-5 text-gray-500">Your browser controls which screen, window, or tab can be shared. Capture remains local until you choose to add the screenshot or recording to chat. Screen audio is not recorded.</p>
        </div>
      </section>
    </div>
  );
}
