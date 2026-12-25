import { useState } from "react";
import { authenticateAccount } from "../api/authApi";
import { resetSecureTransportSession } from "../../../lib/secureTransport.js";

export default function useAccountLogin() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState(null);

  async function login(email, password) {
    setError("");
    setErrorDetails(null);
    setLoading(true);
    resetSecureTransportSession();
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("user");

    try {
      const { user } = await authenticateAccount(email, password);
      sessionStorage.setItem("user", JSON.stringify(user));
      return true;
    } catch (err) {
      sessionStorage.removeItem("accessToken");
      sessionStorage.removeItem("user");
      resetSecureTransportSession();
      setError(err.message || "Something went wrong during login.");
      setErrorDetails({ message: err.message || "Login request failed.", status: err.status, code: err.code, name: err.name });
      return false;
    } finally {
      setLoading(false);
    }
  }

  return { login, loading, error, errorDetails, clearError: () => { setError(""); setErrorDetails(null); } };
}
