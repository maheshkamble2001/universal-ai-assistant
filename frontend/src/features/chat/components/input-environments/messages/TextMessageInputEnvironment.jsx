import { useState } from "react";

export default function TextMessageInputEnvironment({
  value,
  onChange,
  inputRef,
  onPaste,
  onKeyDown,
  placeholder,
  disabled = false,
  maxLength = 120_000,
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const message = String(value || "");
  const characterCount = message.length;
  const wordCount = message.trim() ? message.trim().split(/\s+/).length : 0;

  return (
    <div className="chat-message-editor relative w-full min-w-0">
      <textarea
        ref={inputRef}
        value={message}
        onChange={(event) => onChange(event.target.value)}
        onPaste={onPaste}
        onKeyDown={onKeyDown}
        placeholder={placeholder || "Message your AI assistant..."}
        rows={2}
        maxLength={maxLength}
        disabled={disabled}
        aria-label="Text message"
        aria-describedby="chat-composer-shortcut-hint"
        className="chat-composer chat-message-textarea block max-h-56 min-h-14 w-full min-w-0 resize-none overflow-y-auto rounded-lg bg-transparent px-3 py-3 text-sm leading-6 text-current outline-none placeholder:text-gray-500 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/70 disabled:opacity-50 sm:max-h-48"
      />

      <div className="chat-composer-meta flex min-h-9 flex-wrap items-center justify-between gap-2 px-2 pb-1 text-[10px] text-gray-500">
        <span className="chat-message-count truncate">{wordCount} words · {characterCount}/{maxLength} characters</span>
        <span id="chat-composer-shortcut-hint" className="sr-only">Press Enter to send. Press Shift and Enter together to start a new line.</span>
        <div className="flex shrink-0 items-center gap-3">
          {message.length > 0 && (
            <button
              type="button"
              onClick={() => { onChange(""); setPreviewOpen(false); }}
              disabled={disabled}
              className="chat-composer-clear min-h-11 rounded-md px-2 text-gray-400 transition hover:text-white disabled:opacity-40"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setPreviewOpen((open) => !open)}
            disabled={disabled || !message.trim()}
            aria-expanded={previewOpen}
            aria-label={previewOpen ? "Close message preview" : "Preview text message"}
            title="Preview message"
            className="chat-composer-preview-toggle min-h-11 rounded-md px-3 py-2 text-[10px] text-gray-400 transition hover:bg-gray-800 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-30"
          >
            {previewOpen ? "Hide preview" : "Preview"}
          </button>
        </div>
      </div>

      {previewOpen && message.trim() && (
        <div className="chat-message-preview absolute bottom-full left-0 right-0 z-30 mb-2 max-h-[min(60vh,28rem)] overflow-hidden rounded-xl border border-emerald-800/70 bg-gray-950 shadow-2xl">
          <div className="chat-message-preview-header flex items-center justify-between border-b border-gray-800 px-3 py-2">
            <div>
              <p className="chat-message-preview-title text-xs font-semibold text-emerald-200">Message Preview</p>
              <p className="chat-message-preview-subtitle text-[10px] text-gray-500">Preview of the text that will be sent to AI</p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="chat-message-preview-close rounded-md px-2 py-1 text-xs text-gray-400 hover:bg-gray-800 hover:text-white"
            >
              Close ×
            </button>
          </div>
          <div className="chat-message-preview-body max-h-[min(42vh,20rem)] overflow-y-auto whitespace-pre-wrap break-words px-3 py-3 text-sm leading-relaxed text-gray-200">
            {message}
          </div>
          <div className="chat-message-preview-footer border-t border-gray-800 px-3 py-1.5 text-right text-[10px] text-gray-500">
            {wordCount} words · {characterCount} characters
          </div>
        </div>
      )}
    </div>
  );
}
