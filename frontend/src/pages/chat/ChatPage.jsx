
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const API_URL = "http://localhost:5000/api/ai/chat";

export default function ChatPage() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);
  const isSignedIn = Boolean(sessionStorage.getItem("accessToken"));
  let signedInUser = null;
  try { signedInUser = JSON.parse(sessionStorage.getItem("user") || "null"); } catch { signedInUser = null; }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  async function handleSend(event) {
    event.preventDefault();

    const text = message.trim();

    if (!text || loading) return;

    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        content: text,
      },
    ]);

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: text,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.message || `Request failed (${response.status}).`
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: result.data.reply,
          provider: result.data.provider,
          model: result.data.model,
        },
      ]);
    } catch (err) {
      setError(
        err.message ||
          "Unable to connect to the AI service. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleNewChat() {
    if (loading) return;

    setMessages([]);
    setMessage("");
    setError("");
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-gray-900">
      <header className="flex items-center justify-between border-b px-4 py-4 sm:px-6">
        <div>
          <h1 className="text-xl font-semibold">
            Universal AI Assistant
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Powered by your configured AI provider
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSignedIn && (
            <Link to="/settings" className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">
              {signedInUser?.name || signedInUser?.fullName || "Profile"} · Settings
            </Link>
          )}
          <button
            type="button"
            onClick={handleNewChat}
            disabled={loading}
            className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            New chat
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 && (
          <div className="mx-auto mt-20 max-w-lg text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white">
              AI
            </div>

            <h2 className="text-2xl font-semibold">
              How can I help you today?
            </h2>

            <p className="mt-2 text-gray-500">
              Ask a question to start chatting with your AI.
              You can use this page without signing in.
            </p>
          </div>
        )}

        {messages.map((item, index) => (
          <div
            key={`${item.role}-${index}`}
            className={`flex ${
              item.role === "user"
                ? "justify-end"
                : "justify-start"
            }`}
          >
            <div
              className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 sm:max-w-[80%] ${
                item.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-900"
              }`}
            >
              <p>{item.content}</p>

              {item.role === "assistant" && item.provider && (
                <p className="mt-2 text-xs opacity-60">
                  {item.provider} · {item.model}
                </p>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-gray-100 px-4 py-3 text-sm text-gray-500">
              AI is thinking...
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      <footer className="sticky bottom-0 border-t bg-white p-4 sm:px-6">
        <form
          onSubmit={handleSend}
          className="mx-auto flex w-full max-w-4xl items-end gap-2"
        >
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();

                if (!loading && message.trim()) {
                  event.currentTarget.form?.requestSubmit();
                }
              }
            }}
            placeholder="Message your AI..."
            maxLength={4000}
            rows={1}
            disabled={loading}
            className="max-h-40 min-h-12 min-w-0 flex-1 resize-y rounded-xl border px-4 py-3 outline-none focus:border-blue-500 disabled:bg-gray-50"
          />

          <button
            type="submit"
            disabled={loading || !message.trim()}
            className="rounded-xl bg-blue-600 px-5 py-3 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Send
          </button>
        </form>

        <p className="mx-auto mt-2 max-w-4xl text-center text-xs text-gray-400">
          Avoid entering passwords, API keys, or other sensitive information.
        </p>
      </footer>
    </div>
  );
}
