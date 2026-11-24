
import { useState } from "react";
import { API_BASE_URL } from "../../../config/api.js";
import { useNavigate } from "react-router-dom";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    // Remove any stale session before attempting login.
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("user");

    try {
      const response = await fetch(
        `${API_BASE_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email, password }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Login failed.");
      }

      const token = result.data?.accessToken;

      if (!token) {
        throw new Error(
          "The login response did not contain an access token."
        );
      }

      const meResponse = await fetch(
        `${API_BASE_URL}/auth/me`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const meResult = await meResponse.json();

      if (!meResponse.ok || !meResult.success) {
        throw new Error(
          meResult.message || "Unable to verify your account."
        );
      }

      const user = meResult.data?.user;

      if (!user?.isMasterAdmin) {
        throw new Error("Master Admin access is required.");
      }

      sessionStorage.setItem("accessToken", token);
      sessionStorage.setItem("user", JSON.stringify(user));

      navigate("/admin", { replace: true });
    } catch (err) {
      sessionStorage.removeItem("accessToken");
      sessionStorage.removeItem("user");

      setError(err.message || "Something went wrong during login.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="brand-icon login-brand">U</div>

        <p className="eyebrow">UNIVERSAL AI ASSISTANT</p>

        <h1>Admin sign in</h1>

        <p className="page-description">
          Sign in using your Master Admin account.
        </p>

        <label htmlFor="email">Email address</label>

        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <label htmlFor="password">Password</label>

        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        <button
          className="primary-button"
          type="submit"
          disabled={loading}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
