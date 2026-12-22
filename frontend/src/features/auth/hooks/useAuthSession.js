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
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    setLoading(true);
    try {
      const currentUser = await getCurrentUser();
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
    try {
      await logoutCurrentSession();
    } finally {
      clearLocalSession();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refreshUser().catch(() => {});
  }, [refreshUser]);

  return { user, loading, refreshUser, logout };
}
