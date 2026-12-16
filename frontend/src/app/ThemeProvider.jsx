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
  primary: "#15803d",
  accent: "#123b2a",
  background: "#07130e",
  card: "#0d1f17",
  border: "#1c3a2b",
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

const THEME_SURFACES = {
  light: { background: "#f4faf6", card: "#ffffff", border: "#d4e5da", accent: "#e8f5ec" },
  dark: { background: "#07130e", card: "#0d1f17", border: "#1c3a2b", accent: "#123b2a" },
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
      futuristic: { theme: "dark", designStyle: "futuristic", designTemplate: "futuristic", primary: "#15803d", accent: "#123b2a", background: "#07130e", card: "#0d1f17", border: "#1c3a2b", pageComponentStyle: "futuristic", scrollbarStyle: "futuristic", sidebarStyle: "dark", navbarStyle: "glass" },
      glass: { theme: "light", designStyle: "glass", designTemplate: "glass", primary: "#15803d", accent: "#e8f5ec", background: "#f4faf6", card: "#ffffff", border: "#d4e5da", pageComponentStyle: "glass", scrollbarStyle: "rounded", sidebarStyle: "glass", navbarStyle: "glass" },
      minimal: { theme: "light", designStyle: "minimal", designTemplate: "minimal", primary: "#15803d", accent: "#e8f5ec", background: "#f8fafc", card: "#ffffff", border: "#d4e5da", pageComponentStyle: "minimal", scrollbarStyle: "slim", sidebarStyle: "minimal", navbarStyle: "minimal" },
      classic: { theme: "light", designStyle: "classic", designTemplate: "classic", primary: "#15803d", accent: "#e8f5ec", background: "#f8fafc", card: "#ffffff", border: "#d4e5da", pageComponentStyle: "soft", scrollbarStyle: "rounded", sidebarStyle: "elevated", navbarStyle: "solid" },
    };
    const migratingLegacySettings = !stored.projectDesign;
    const migratingOldPurpleDefault = designId === "futuristic" && stored.primary === "#8b5cf6" && stored.accent === "#252044";
    return {
      ...defaultAdminSettings,
      ...stored,
      ...(migratingLegacySettings ? designPalettes[designId] : migratingOldPurpleDefault ? { primary: designPalettes.futuristic.primary, accent: designPalettes.futuristic.accent, background: designPalettes.futuristic.background, card: designPalettes.futuristic.card, border: designPalettes.futuristic.border } : {}),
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
  root.style.setProperty("--foreground", settings.theme === "dark" ? "#f0fdf4" : "#102018");
  root.style.setProperty("--card-foreground", settings.theme === "dark" ? "#f0fdf4" : "#102018");
  root.style.setProperty("--secondary", settings.theme === "dark" ? "#183326" : "#e5efe8");
  root.style.setProperty("--secondary-foreground", settings.theme === "dark" ? "#dcfce7" : "#173b27");
  root.style.setProperty("--muted", settings.theme === "dark" ? "#14271d" : "#edf5ef");
  root.style.setProperty("--muted-foreground", settings.theme === "dark" ? "#a7c4b1" : "#526b5b");
  root.style.setProperty("--destructive", settings.theme === "dark" ? "#f87171" : "#dc2626");
  root.style.setProperty("--destructive-foreground", settings.theme === "dark" ? "#450a0a" : "#ffffff");
  root.style.setProperty("--ring", settings.theme === "dark" ? "#4ade80" : "#15803d");
  root.style.setProperty("--primary-foreground", settings.theme === "dark" ? "#f0fdf4" : "#ffffff");
  root.style.setProperty("--accent", settings.accent);
  root.style.setProperty("--accent-foreground", settings.theme === "dark" ? "#dcfce7" : "#14532d");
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
    setTheme: (theme) => setSettings((current) => ({ ...current, theme, ...THEME_SURFACES[theme] })), 
    updateSettings: (updates) => setSettings((current) => {
      const next = { ...current, ...updates };
      if (Object.keys(updates).length === 1 && Object.prototype.hasOwnProperty.call(updates, "theme")) {
        const dark = updates.theme === "dark";
        for (const [key, palette] of Object.entries(THEME_SURFACES.light)) {
          const darkValue = THEME_SURFACES.dark[key];
          if (current[key] === palette || current[key] === darkValue || current[key] === "#f8fafc" || current[key] === "#0b1020" || current[key] === "#ffffff" || current[key] === "#e2e8f0" || current[key] === "#334155") {
            next[key] = dark ? darkValue : palette;
          }
        }
      }
      return next;
    }),
    resetSettings: () => setSettings(defaultAdminSettings),
    toggleTheme: () => setSettings((current) => ({
      ...current,
      theme: current.theme === "dark" ? "light" : "dark",
      ...Object.fromEntries(Object.entries(THEME_SURFACES[current.theme === "dark" ? "light" : "dark"]).map(([key, value]) => {
        const currentValue = current[key];
        const knownValues = [THEME_SURFACES.light[key], THEME_SURFACES.dark[key], "#f8fafc", "#0b1020", "#ffffff", "#e2e8f0", "#334155"];
        return [key, knownValues.includes(currentValue) ? value : currentValue];
      })), 
    })),
  }), [settings]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
