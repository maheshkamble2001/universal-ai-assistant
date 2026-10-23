
import { useState } from "react";
import { testEncryptedEcho } from "./utils/crypto.js";

export default function CryptoTest() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function handleTest() {
    setLoading(true);
    setResult(null);
    setError("");

    try {
      const response = await testEncryptedEcho(
        "Hello from React frontend"
      );
      setResult(response);
    } catch (err) {
      setError(err.message || "Encryption test failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h2>Encrypted Communication Test</h2>

      <button onClick={handleTest} disabled={loading}>
        {loading ? "Testing..." : "Test Encryption"}
      </button>

      {result && (
        <pre style={{ marginTop: 16, whiteSpace: "pre-wrap" }}>
          {JSON.stringify(result, null, 2)}
        </pre>
      )}

      {error && (
        <p style={{ marginTop: 16, color: "red" }}>
          Error: {error}
        </p>
      )}
    </div>
  );
}
