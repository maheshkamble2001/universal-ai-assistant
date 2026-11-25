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
  theme: "dark",
  layout: "sidebar",
  sidebarPosition: "left",
  density: "comfortable",
  language: "en",
  primary: "#8b5cf6",
  accent: "#252044",
  background: "#080f1e",
  card: "#101b2d",
  border: "#263b55",
  fontSize: "medium",
  designTemplate: "futuristic",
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
    const settingsKey = getSettingsKey();
    const stored = JSON.parse(window.localStorage.getItem(settingsKey) || "{}");
    // The legacy shared theme key is only used for anonymous sessions.
    // Authenticated accounts must never inherit another user's appearance.
    const theme = settingsKey === SETTINGS_KEY ? window.localStorage.getItem(THEME_KEY) : null;
    const designId = ["futuristic", "glass", "minimal", "classic"].includes(stored.projectDesign)
      ? stored.projectDesign
      : "futuristic";
    const designPalettes = {
      futuristic: { theme: "dark", designStyle: "futuristic", designTemplate: "futuristic", primary: "#8b5cf6", accent: "#252044", background: "#080f1e", card: "#101b2d", border: "#263b55", pageComponentStyle: "futuristic", scrollbarStyle: "futuristic", sidebarStyle: "dark", navbarStyle: "glass" },
      glass: { theme: "light", designStyle: "glass", designTemplate: "glass", primary: "#6366f1", accent: "#e0e7ff", background: "#eef2ff", card: "#ffffff", border: "#c7d2fe", pageComponentStyle: "glass", scrollbarStyle: "rounded", sidebarStyle: "glass", navbarStyle: "glass" },
      minimal: { theme: "light", designStyle: "minimal", designTemplate: "minimal", primary: "#475569", accent: "#e2e8f0", background: "#f8fafc", card: "#ffffff", border: "#cbd5e1", pageComponentStyle: "minimal", scrollbarStyle: "slim", sidebarStyle: "minimal", navbarStyle: "minimal" },
      classic: { theme: "light", designStyle: "classic", designTemplate: "classic", primary: "#4f46e5", accent: "#eef2ff", background: "#f8fafc", card: "#ffffff", border: "#e2e8f0", pageComponentStyle: "soft", scrollbarStyle: "rounded", sidebarStyle: "elevated", navbarStyle: "solid" },
    };
    const migratingLegacySettings = !stored.projectDesign;
    return {
      ...defaultAdminSettings,
      ...stored,
      ...(migratingLegacySettings ? designPalettes[designId] : {}),
      projectDesign: designId,
      designStyle: designId,
      theme: migratingLegacySettings ? designPalettes[designId].theme : (stored.theme || theme || defaultAdminSettings.theme),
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
  root.dataset.reduceMotion = settings.userPreferences?.reduceMotion ? "true" : "false";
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
      if (getSettingsKey() === SETTINGS_KEY) {
        window.localStorage.setItem(THEME_KEY, settings.theme);
      }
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
