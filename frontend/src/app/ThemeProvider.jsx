import { useEffect, useMemo, useState } from "react";
import { ThemeContext } from "./ThemeContext";

const THEME_KEY = "uaa-theme";
const SETTINGS_KEY = "uaa-admin-settings";
export const defaultAdminSettings = {
  theme: "light",
  layout: "sidebar",
  sidebarPosition: "left",
  density: "comfortable",
  language: "en",
  primary: "#4f46e5",
  accent: "#eef2ff",
  background: "#f8fafc",
  card: "#ffffff",
  border: "#e2e8f0",
  fontSize: "medium",
  designTemplate: "classic",
  designStyle: "classic",
  menuOrder: [],
  submenuOrder: {},
  hiddenMenuIds: [],
  menuLabels: {},
};

function readInitialSettings() {
  if (typeof window === "undefined") return defaultAdminSettings;
  try {
    const stored = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || "{}");
    const theme = window.localStorage.getItem(THEME_KEY);
    return {
      ...defaultAdminSettings,
      ...stored,
      theme: theme || stored.theme || defaultAdminSettings.theme,
    };
  } catch {
    return defaultAdminSettings;
  }
}

function applyAdminSettings(settings) {
  const root = document.documentElement;
  root.classList.toggle("dark", settings.theme === "dark");
  root.dataset.theme = settings.theme;
  root.dataset.adminLayout = settings.layout;
  root.dataset.adminDensity = settings.density;
  root.dataset.sidebarPosition = settings.sidebarPosition;
  root.dataset.fontSize = settings.fontSize;
  root.lang = settings.language;
  root.style.setProperty("--primary", settings.primary);
  root.style.setProperty("--accent", settings.accent);
  root.style.setProperty("--background", settings.background);
  root.style.setProperty("--card", settings.card || (settings.theme === "dark" ? "#111729" : "#ffffff"));
  root.style.setProperty("--border", settings.border || (settings.theme === "dark" ? "#334155" : "#e2e8f0"));
  root.dataset.designTemplate = settings.designTemplate || "classic";
  root.dataset.designStyle = settings.designStyle || "classic";
}

export default function ThemeProvider({ children }) {
  const [settings, setSettings] = useState(readInitialSettings);

  useEffect(() => {
    applyAdminSettings(settings);
    try {
      window.localStorage.setItem(THEME_KEY, settings.theme);
    } catch {
      // Keep the selected appearance for the current session.
    }
  }, [settings]);

  const value = useMemo(() => ({
    theme: settings.theme,
    settings,
    setTheme: (theme) => setSettings((current) => ({ ...current, theme })),
    updateSettings: (updates) => setSettings((current) => ({ ...current, ...updates })),
    resetSettings: () => setSettings(defaultAdminSettings),
    toggleTheme: () => setSettings((current) => ({
      ...current,
      theme: current.theme === "dark" ? "light" : "dark",
    })),
  }), [settings]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
