import { useEffect, useRef, useState } from "react";
import { secureApiRequest, secureApiStreamRequest } from "../../../lib/secureTransport.js";

function encodePcmBase64(samples) {
  const pcm = new Int16Array(samples.length);
  for (let index = 0; index < samples.length; index += 1) {
    const value = Math.max(-1, Math.min(1, samples[index]));
    pcm[index] = value < 0 ? value * 0x8000 : value * 0x7fff;
  }
  const bytes = new Uint8Array(pcm.buffer);
  let binary = "";
  const stride = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += stride) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + stride, bytes.length)));
  }
  return btoa(binary);
}

function decodePcmBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Int16Array(bytes.buffer);
}

function readSampleRate(mimeType) {
  const match = String(mimeType || "").match(/rate=(\d+)/i);
  return match ? Number(match[1]) : 24000;
}

export default function LiveAudioPanel() {
  const [mode, setMode] = useState("conversation");
  const [status, setStatus] = useState("idle");
  const [transcript, setTranscript] = useState([]);
  const [error, setError] = useState("");
  const [model, setModel] = useState("");
  const sessionIdRef = useRef(null);
  const readerRef = useRef(null);
  const abortRef = useRef(null);
  const streamRef = useRef(null);
  const contextRef = useRef(null);
  const sourceRef = useRef(null);
  const processorRef = useRef(null);
  const mutedGainRef = useRef(null);
  const sendQueueRef = useRef(Promise.resolve());
  const playbackTimeRef = useRef(0);
  const mountedRef = useRef(true);
  const stoppingRef = useRef(false);

  function addTranscript(speaker, text) {
    if (!text || !String(text).trim()) return;
    setTranscript((current) => [...current.slice(-99), { id: globalThis.crypto?.randomUUID?.() || String(Date.now() + Math.random()), speaker, text: String(text).trim() }]);
  }

  function playInlineAudio(inlineData) {
    if (!inlineData?.data || !contextRef.current) return;
    const context = contextRef.current;
    const pcm = decodePcmBase64(inlineData.data);
    const sampleRate = readSampleRate(inlineData.mimeType);
    if (!pcm.length || !sampleRate) return;
    const audioBuffer = context.createBuffer(1, pcm.length, sampleRate);
    const channel = audioBuffer.getChannelData(0);
    for (let index = 0; index < pcm.length; index += 1) channel[index] = pcm[index] / 32768;
    const source = context.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(context.destination);
    const startAt = Math.max(context.currentTime + 0.025, playbackTimeRef.current);
    source.start(startAt);
    playbackTimeRef.current = startAt + audioBuffer.duration;
  }

  function handleProviderMessage(message) {
    const content = message?.serverContent || message?.server_content || message;
    const inputText = content?.inputTranscription?.text || content?.input_transcription?.text;
    const outputText = content?.outputTranscription?.text || content?.output_transcription?.text;
    if (inputText) addTranscript("You", inputText);
    if (outputText) addTranscript("Aether", outputText);
    const parts = content?.modelTurn?.parts || content?.model_turn?.parts || [];
    for (const part of parts) {
      if (part?.text) addTranscript("Aether", part.text);
      const inlineData = part?.inlineData || part?.inline_data;
      if (inlineData?.data) playInlineAudio(inlineData);
    }
    if (message?.error) setError(message.error.message || "The live audio provider reported an error.");
  }

  async function stop({ closeRemote = true } = {}) {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    const sessionId = sessionIdRef.current;
    sessionIdRef.current = null;
    try { processorRef.current?.disconnect(); } catch {}
    try { sourceRef.current?.disconnect(); } catch {}
    try { mutedGainRef.current?.disconnect(); } catch {}
    processorRef.current = null;
    sourceRef.current = null;
    mutedGainRef.current = null;
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
    streamRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
    try { await readerRef.current?.cancel(); } catch {}
    readerRef.current = null;
    const context = contextRef.current;
    contextRef.current = null;
    if (context && context.state !== "closed") await context.close().catch(() => {});
    playbackTimeRef.current = 0;
    if (closeRemote && sessionId) {
      try { await secureApiRequest(`/ai/live-audio/sessions/${sessionId}`, { method: "DELETE" }); } catch {}
    }
    if (mountedRef.current) setStatus("idle");
    stoppingRef.current = false;
  }

  async function consumeEvents(response, signal) {
    if (!response.body) throw new Error("The browser could not open the live event stream.");
    const reader = response.body.getReader();
    readerRef.current = reader;
    const decoder = new TextDecoder();
    let buffer = "";
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || "";
      for (const block of blocks) {
        const lines = block.split(/\r?\n/);
        const eventType = lines.find((line) => line.startsWith("event:"))?.slice(6).trim() || "message";
        const dataText = lines.filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("\n");
        if (!dataText) continue;
        let data;
        try { data = JSON.parse(dataText); } catch { continue; }
        if (eventType === "message") handleProviderMessage(data);
        else if (eventType === "error") setError(data?.message || "Live audio connection failed.");
        else if (eventType === "closed" || eventType === "provider_closed") {
          if (mountedRef.current) setStatus("idle");
          await stop({ closeRemote: false });
          return;
        }
      }
    }
  }

  async function start() {
    if (status === "connecting" || status === "live") return;
    setError("");
    setTranscript([]);
    setStatus("connecting");
    stoppingRef.current = false;
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access requires HTTPS or localhost and browser permission.");
      }
      const created = await secureApiRequest("/ai/live-audio/sessions", { method: "POST", body: { mode } });
      const sessionId = created?.data?.sessionId;
      if (!sessionId) throw new Error("The backend did not return a Live Audio session ID.");
      sessionIdRef.current = sessionId;
      setModel(created.data.model || "Gemini Live");

      const controller = new AbortController();
      abortRef.current = controller;
      const response = await secureApiStreamRequest(`/ai/live-audio/sessions/${sessionId}/events`, { method: "GET", signal: controller.signal });
      const eventTask = consumeEvents(response, controller.signal).catch((streamError) => {
        if (!controller.signal.aborted && mountedRef.current) setError(streamError.message || "Live event stream disconnected.");
      });

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (!sessionIdRef.current || controller.signal.aborted) {
        mediaStream.getTracks?.().forEach((track) => track.stop());
        return;
      }
      streamRef.current = mediaStream;
      let context;
      try { context = new AudioContext({ sampleRate: 16000 }); }
      catch { context = new AudioContext(); }
      contextRef.current = context;
      await context.resume();
      const source = context.createMediaStreamSource(mediaStream);
      const processor = context.createScriptProcessor(8192, 1, 1);
      const mutedGain = context.createGain();
      mutedGain.gain.value = 0;
      sourceRef.current = source;
      processorRef.current = processor;
      mutedGainRef.current = mutedGain;
      source.connect(processor);
      processor.connect(mutedGain);
      mutedGain.connect(context.destination);

      const targetSamples = 3200;
      let pending = [];
      let pendingLength = 0;
      let inputRate = context.sampleRate;
      processor.onaudioprocess = (event) => {
        if (stoppingRef.current || !sessionIdRef.current) return;
        const input = event.inputBuffer.getChannelData(0);
        inputRate = context.sampleRate;
        const outputLength = Math.max(1, Math.floor(input.length * 16000 / inputRate));
        const resampled = new Float32Array(outputLength);
        for (let index = 0; index < outputLength; index += 1) {
          const sourcePosition = index * inputRate / 16000;
          const left = Math.floor(sourcePosition);
          const right = Math.min(left + 1, input.length - 1);
          const fraction = sourcePosition - left;
          resampled[index] = input[left] * (1 - fraction) + input[right] * fraction;
        }
        pending.push(resampled);
        pendingLength += resampled.length;
        while (pendingLength >= targetSamples) {
          const chunk = new Float32Array(targetSamples);
          let offset = 0;
          while (offset < targetSamples && pending.length) {
            const first = pending[0];
            const take = Math.min(first.length, targetSamples - offset);
            chunk.set(first.subarray(0, take), offset);
            offset += take;
            if (take === first.length) pending.shift();
            else pending[0] = first.subarray(take);
          }
          pendingLength -= targetSamples;
          const data = encodePcmBase64(chunk);
          sendQueueRef.current = sendQueueRef.current.then(() => secureApiRequest(`/ai/live-audio/sessions/${sessionId}/input`, {
            method: "POST",
            body: { type: "audio", data, mimeType: "audio/pcm;rate=16000" },
          })).catch((sendError) => {
            if (mountedRef.current && !stoppingRef.current) setError(sendError.message || "Microphone audio could not be sent.");
          });
        }
      };
      if (mountedRef.current) setStatus("live");
      void eventTask;
    } catch (startError) {
      if (mountedRef.current) setError(startError.message || "Could not start Live Audio.");
      await stop();
    }
  }

  async function sendTextPrompt() {
    const text = window.prompt("What would you like to say to Aether?");
    if (!text?.trim() || !sessionIdRef.current) return;
    try {
      await secureApiRequest(`/ai/live-audio/sessions/${sessionIdRef.current}/input`, {
        method: "POST", body: { type: "text", text: text.trim() },
      });
      addTranscript("You", text.trim());
    } catch (sendError) {
      setError(sendError.message || "Text could not be sent.");
    }
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      void stop();
    };
  }, []);

  return (
    <section className="rounded-2xl border border-emerald-700/40 bg-[#071a13] p-4 text-white sm:p-5" aria-label="Realtime AI audio">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">Realtime · Gemini Live</p>
          <h3 className="mt-1 text-base font-semibold">Talk with Aether</h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-emerald-100/60">Live microphone conversation or realtime speech transcription. Your existing Claude Haiku Main AI remains unchanged.</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-[10px] font-semibold ${status === "live" ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : status === "connecting" ? "border-amber-400/30 bg-amber-400/10 text-amber-200" : "border-white/10 bg-white/5 text-gray-400"}`}>{status === "live" ? "LIVE" : status === "connecting" ? "CONNECTING" : "OFFLINE"}</span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" disabled={status !== "idle"} onClick={() => setMode("conversation")} className={`rounded-lg border px-3 py-2 text-xs font-medium ${mode === "conversation" ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-100" : "border-white/10 text-gray-400"}`}>Voice conversation</button>
        <button type="button" disabled={status !== "idle"} onClick={() => setMode("transcription")} className={`rounded-lg border px-3 py-2 text-xs font-medium ${mode === "transcription" ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-100" : "border-white/10 text-gray-400"}`}>Live transcription</button>
        <span className="min-w-0 flex-1 text-[10px] text-gray-500">{model ? `Model: ${model}` : "Cloud processing · No local model installation"}</span>
        {status === "idle" ? <button type="button" onClick={() => void start()} className="min-h-10 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500">Start live audio</button> : <button type="button" onClick={() => void stop()} className="min-h-10 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 text-xs font-semibold text-rose-200 hover:bg-rose-900/60">Stop session</button>}
        {status === "live" && mode === "conversation" && <button type="button" onClick={() => void sendTextPrompt()} className="min-h-10 rounded-xl border border-emerald-500/30 px-3 text-xs text-emerald-200 hover:bg-emerald-900/40">Send text</button>}
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-xs text-rose-200">{error}</p>}
      <div className="mt-4 max-h-64 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-3" aria-live="polite">
        {transcript.length ? transcript.map((item) => <p key={item.id} className="text-xs leading-5"><span className={item.speaker === "You" ? "font-semibold text-sky-300" : "font-semibold text-emerald-300"}>{item.speaker}: </span><span className="whitespace-pre-wrap text-gray-200">{item.text}</span></p>) : <p className="py-5 text-center text-xs text-gray-500">Live transcript and Aether responses will appear here.</p>}
      </div>
      <p className="mt-2 text-[10px] text-gray-500">Keep this workspace open during the session. Browser microphone permission is required. Provider usage and availability depend on your Google AI Studio account.</p>
    </section>
  );
}
