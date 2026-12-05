import { useState } from "react";
import { authenticateMasterAdmin } from "../api/authApi";
import { resetSecureTransportSession } from "../../../lib/secureTransport.js";

export default function useMasterAdminLogin() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function login(email, password) {
    setError("");
    setLoading(true);
    resetSecureTransportSession();
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("user");

    try {
      const { token, user } = await authenticateMasterAdmin(email, password);
      sessionStorage.setItem("accessToken", token);
      sessionStorage.setItem("user", JSON.stringify(user));
      return true;
    } catch (err) {
      sessionStorage.removeItem("accessToken");
      sessionStorage.removeItem("user");
      resetSecureTransportSession();
      setError(err.message || "Something went wrong during login.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  return { login, loading, error, clearError: () => setError("") };
}
