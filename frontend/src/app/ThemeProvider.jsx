import { useEffect, useMemo, useState } from "react";
import { ThemeContext } from "./ThemeContext";

const THEME_KEY = "uaa-theme";
const SETTINGS_KEY = "uaa-admin-settings";
function getSettingsKey() {
  try {
    const user = JSON.parse(window.sessionStorage.getItem("user") || "null");
    const identity = user?.id ?? user?.userId ?? user?.email;
    return identity ? SETTINGS_KEY + ":" + String(identity) : SETTINGS_KEY;
  } catch { return SETTINGS_KEY; }
}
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
  designStyle: "futuristic",
  projectDesign: "futuristic",
  menuOrder: [],
  submenuOrder: {},
  hiddenMenuIds: [],
  menuLabels: {},
  menuIcons: {},
  customMenuGroups: [],
  sidebarStyle: "elevated",
  navbarStyle: "floating",
  pageLayoutPresets: {},
  userDashboardDesign: "cards",
  pageComponentStyle: "futuristic",
  scrollbarStyle: "futuristic",
};

function readInitialSettings() {
  if (typeof window === "undefined") return defaultAdminSettings;
  try {
    const stored = JSON.parse(window.localStorage.getItem(getSettingsKey()) || "{}");
    const theme = window.localStorage.getItem(THEME_KEY);
    return {
      ...defaultAdminSettings,
      ...stored,
      // The user selected the futuristic dashboard; migrate the previous default
      // while preserving any other explicitly selected design style.
      designStyle: stored.designStyle === "classic"
        ? "futuristic"
        : (stored.designStyle || defaultAdminSettings.designStyle),
      theme: stored.theme || theme || defaultAdminSettings.theme,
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
  root.dataset.sidebarStyle = settings.sidebarStyle || "elevated";
  root.dataset.navbarStyle = settings.navbarStyle || "floating";
  root.dataset.userDashboardDesign = settings.userDashboardDesign || "cards";
  root.dataset.pageComponentStyle = settings.pageComponentStyle || "futuristic";
  root.dataset.scrollbarStyle = settings.scrollbarStyle || "futuristic";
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
  root.dataset.designStyle = settings.projectDesign || settings.designStyle || "futuristic";
  root.dataset.projectDesign = settings.projectDesign || "futuristic";
}

export default function ThemeProvider({ children }) {
  const [settings, setSettings] = useState(readInitialSettings);

  useEffect(() => {
    applyAdminSettings(settings);
    try {
      window.localStorage.setItem(THEME_KEY, settings.theme);
      window.localStorage.setItem(getSettingsKey(), JSON.stringify(settings));
    } catch {
      // Keep the selected appearance for the current session.
    }
  }, [settings]);

  const value = useMemo(() => ({
    theme: settings.theme,
    settings,
    setTheme: (theme) => setSettings((current) => ({ ...current, theme, background: theme === "dark" ? "#0b1020" : "#f8fafc", card: theme === "dark" ? "#111729" : "#ffffff", border: theme === "dark" ? "#334155" : "#e2e8f0" })),
    updateSettings: (updates) => setSettings((current) => {
      const next = { ...current, ...updates };
      if (Object.keys(updates).length === 1 && Object.prototype.hasOwnProperty.call(updates, "theme")) {
        const dark = updates.theme === "dark";
        const defaults = {
          background: { light: "#f8fafc", dark: "#0b1020" },
          card: { light: "#ffffff", dark: "#111729" },
          border: { light: "#e2e8f0", dark: "#334155" },
        };
        for (const [key, palette] of Object.entries(defaults)) {
          if (current[key] === palette.light || current[key] === palette.dark) {
            next[key] = dark ? palette.dark : palette.light;
          }
        }
      }
      return next;
    }),
    resetSettings: () => setSettings(defaultAdminSettings),
    toggleTheme: () => setSettings((current) => ({
      ...current,
      theme: current.theme === "dark" ? "light" : "dark",
      background: current.background === "#f8fafc" || current.background === "#0b1020" ? (current.theme === "dark" ? "#f8fafc" : "#0b1020") : current.background,
      card: current.card === "#ffffff" || current.card === "#111729" ? (current.theme === "dark" ? "#ffffff" : "#111729") : current.card,
      border: current.border === "#e2e8f0" || current.border === "#334155" ? (current.theme === "dark" ? "#e2e8f0" : "#334155") : current.border,
    })),
  }), [settings]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
