
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import useMasterAdminLogin from "../hooks/useMasterAdminLogin";
import useTheme from "../../../hooks/useTheme";

export default function Login() {
  const navigate = useNavigate();
  const { settings } = useTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { login, loading, error } = useMasterAdminLogin();

  async function handleSubmit(event) {
    event.preventDefault();
    const authenticated = await login(email, password);
    if (authenticated) {
      navigate("/admin", { replace: true });
    }
  }

  return (
    <main className="login-page" data-design-template={settings.designTemplate} style={{ "--login-primary": settings.primary, "--login-accent": settings.accent, "--login-background": settings.background, "--login-card": settings.card || "var(--card)", "--login-border": settings.border || "var(--border)" }}>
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
