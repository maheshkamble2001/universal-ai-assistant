import { useCallback, useEffect, useState } from "react";
import {
  getCurrentUser,
  logoutCurrentSession,
} from "../api/authApi";
import { resetSecureTransportSession } from "../../../lib/secureTransport.js";

function clearLocalSession() {
  sessionStorage.removeItem("accessToken");
  sessionStorage.removeItem("user");
  resetSecureTransportSession();
}

export default function useAuthSession() {
  const [user, setUser] = useState(() => {
    try {
      const stored = sessionStorage.getItem("user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(sessionStorage.getItem("accessToken")));

  const refreshUser = useCallback(async () => {
    const token = sessionStorage.getItem("accessToken");
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }

    setLoading(true);
    try {
      const currentUser = await getCurrentUser(token);
      setUser(currentUser);
      sessionStorage.setItem("user", JSON.stringify(currentUser));
      return currentUser;
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        clearLocalSession();
        setUser(null);
      }
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    const token = sessionStorage.getItem("accessToken");
    try {
      if (token) await logoutCurrentSession(token);
    } finally {
      clearLocalSession();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!sessionStorage.getItem("accessToken")) {
      setLoading(false);
      return;
    }
    refreshUser().catch(() => {});
  }, [refreshUser]);

  return { user, loading, refreshUser, logout };
}
