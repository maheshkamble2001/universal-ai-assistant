import { useEffect, useMemo, useState } from "react";
import { ThemeContext } from "./ThemeContext";

const THEME_KEY = "uaa-theme";
const SETTINGS_KEY = "uaa-admin-settings";
const AETHER_SETTINGS_KEY = "uaa-aether-settings";

function getIdentitySuffix() {
  try {
    const user = JSON.parse(window.sessionStorage.getItem("user") || "null");
    const identity = user?.id ?? user?.userId ?? user?.email;
    return identity ? ":" + String(identity) : "";
  } catch {
    return "";
  }
}

function getSettingsKey() {
  return SETTINGS_KEY + getIdentitySuffix();
}

function getAetherSettingsKey() {
  return AETHER_SETTINGS_KEY + getIdentitySuffix();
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

const defaultAetherSettings = {
  theme: "dark",
  language: "en",
  density: "comfortable",
  fontSize: "medium",
  primary: "#10b981",
  accent: "#064e3b",
  background: "#061510",
  card: "#0b2119",
  border: "#174332",
  designTemplate: "futuristic",
  userDashboardDesign: "focus",
  userPreferences: {},
};

const THEME_SURFACES = {
  light: { background: "#f4faf6", card: "#ffffff", border: "#d4e5da", accent: "#e8f5ec" },
  dark: { background: "#07130e", card: "#0d1f17", border: "#1c3a2b", accent: "#123b2a" },
};

const DESIGN_PALETTES = {
  futuristic: { theme: "dark", designStyle: "futuristic", designTemplate: "futuristic", primary: "#15803d", accent: "#123b2a", background: "#07130e", card: "#0d1f17", border: "#1c3a2b", pageComponentStyle: "futuristic", scrollbarStyle: "futuristic", sidebarStyle: "dark", navbarStyle: "glass" },
  glass: { theme: "light", designStyle: "glass", designTemplate: "glass", primary: "#15803d", accent: "#e8f5ec", background: "#f4faf6", card: "#ffffff", border: "#d4e5da", pageComponentStyle: "glass", scrollbarStyle: "rounded", sidebarStyle: "glass", navbarStyle: "glass" },
  minimal: { theme: "light", designStyle: "minimal", designTemplate: "minimal", primary: "#15803d", accent: "#e8f5ec", background: "#f8fafc", card: "#ffffff", border: "#d4e5da", pageComponentStyle: "minimal", scrollbarStyle: "slim", sidebarStyle: "minimal", navbarStyle: "minimal" },
  classic: { theme: "light", designStyle: "classic", designTemplate: "classic", primary: "#15803d", accent: "#e8f5ec", background: "#f8fafc", card: "#ffffff", border: "#d4e5da", pageComponentStyle: "soft", scrollbarStyle: "rounded", sidebarStyle: "elevated", navbarStyle: "solid" },
};

function readStoredSettings(key) {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
}

function readInitialAdminSettings() {
  if (typeof window === "undefined") return defaultAdminSettings;
  const stored = readStoredSettings(getSettingsKey());
  const legacyTheme = getSettingsKey() === SETTINGS_KEY ? window.localStorage.getItem(THEME_KEY) : null;
  const designId = Object.prototype.hasOwnProperty.call(DESIGN_PALETTES, stored.projectDesign)
    ? stored.projectDesign
    : "futuristic";
  const migratingLegacySettings = !stored.projectDesign;
  const migratingOldPurpleDefault = designId === "futuristic" && stored.primary === "#8b5cf6" && stored.accent === "#252044";
  return {
    ...defaultAdminSettings,
    ...stored,
    ...(migratingLegacySettings ? DESIGN_PALETTES[designId] : migratingOldPurpleDefault ? {
      primary: DESIGN_PALETTES.futuristic.primary,
      accent: DESIGN_PALETTES.futuristic.accent,
      background: DESIGN_PALETTES.futuristic.background,
      card: DESIGN_PALETTES.futuristic.card,
      border: DESIGN_PALETTES.futuristic.border,
    } : {}),
    projectDesign: designId,
    designStyle: designId,
    theme: migratingLegacySettings ? DESIGN_PALETTES[designId].theme : (stored.theme || legacyTheme || defaultAdminSettings.theme),
  };
}

function readInitialAetherSettings() {
  const stored = readStoredSettings(getAetherSettingsKey());
  if (Object.keys(stored).length) return { ...defaultAetherSettings, ...stored };

  // One-time, non-destructive migration of personal settings from the old shared store.
  const legacy = readStoredSettings(getSettingsKey());
  const legacyDesign = Object.prototype.hasOwnProperty.call(DESIGN_PALETTES, legacy.projectDesign)
    ? legacy.projectDesign
    : "futuristic";
  const palette = DESIGN_PALETTES[legacyDesign];
  return {
    ...defaultAetherSettings,
    theme: legacy.theme || palette.theme || defaultAetherSettings.theme,
    language: legacy.language || defaultAetherSettings.language,
    density: legacy.density || defaultAetherSettings.density,
    fontSize: legacy.fontSize || defaultAetherSettings.fontSize,
    primary: legacy.primary || defaultAetherSettings.primary,
    accent: legacy.accent || defaultAetherSettings.accent,
    background: legacy.background || defaultAetherSettings.background,
    card: legacy.card || defaultAetherSettings.card,
    border: legacy.border || defaultAetherSettings.border,
    designTemplate: legacy.designTemplate || palette.designTemplate || defaultAetherSettings.designTemplate,
    userDashboardDesign: legacy.userDashboardDesign || defaultAetherSettings.userDashboardDesign,
    userPreferences: legacy.userPreferences || {},
  };
}

function applyVisualSettings(settings, experience) {
  const root = document.documentElement;
  const dark = settings.theme === "dark";
  root.classList.toggle("dark", dark);
  root.dataset.theme = settings.theme;
  root.dataset.experience = experience;
  root.dataset.fontSize = settings.fontSize || "medium";
  root.dataset.reduceMotion = settings.userPreferences?.reduceMotion ? "true" : "false";
  root.lang = settings.language || "en";
  root.style.setProperty("--primary", settings.primary);
  root.style.setProperty("--foreground", dark ? "#f0fdf4" : "#102018");
  root.style.setProperty("--card-foreground", dark ? "#f0fdf4" : "#102018");
  root.style.setProperty("--secondary", dark ? "#183326" : "#e5efe8");
  root.style.setProperty("--secondary-foreground", dark ? "#dcfce7" : "#173b27");
  root.style.setProperty("--muted", dark ? "#14271d" : "#edf5ef");
  root.style.setProperty("--muted-foreground", dark ? "#a7c4b1" : "#526b5b");
  root.style.setProperty("--destructive", dark ? "#f87171" : "#dc2626");
  root.style.setProperty("--destructive-foreground", dark ? "#450a0a" : "#ffffff");
  root.style.setProperty("--ring", dark ? "#4ade80" : "#15803d");
  root.style.setProperty("--primary-foreground", dark ? "#f0fdf4" : "#ffffff");
  root.style.setProperty("--accent", settings.accent);
  root.style.setProperty("--accent-foreground", dark ? "#dcfce7" : "#14532d");
  root.style.setProperty("--background", settings.background);
  root.style.setProperty("--card", settings.card || (dark ? "#111729" : "#ffffff"));
  root.style.setProperty("--border", settings.border || (dark ? "#334155" : "#e2e8f0"));
  root.dataset.designTemplate = settings.designTemplate || "futuristic";
  root.dataset.designStyle = settings.projectDesign || settings.designStyle || settings.designTemplate || "futuristic";
}

function applyAdminSettings(settings) {
  applyVisualSettings(settings, "master-admin");
  const root = document.documentElement;
  root.dataset.adminLayout = settings.layout;
  root.dataset.sidebarStyle = settings.sidebarStyle || "elevated";
  root.dataset.navbarStyle = settings.navbarStyle || "floating";
  root.dataset.userDashboardDesign = settings.userDashboardDesign || "cards";
  root.dataset.pageComponentStyle = settings.pageComponentStyle || "futuristic";
  root.dataset.scrollbarStyle = settings.scrollbarStyle || "futuristic";
  root.dataset.adminDensity = settings.density;
  root.dataset.sidebarPosition = settings.sidebarPosition;
}

function applyAetherSettings(settings) {
  applyVisualSettings(settings, "aether-ai");
  const root = document.documentElement;
  root.dataset.userDashboardDesign = settings.userDashboardDesign || "focus";
  root.dataset.adminDensity = settings.density || "comfortable";
  root.dataset.sidebarStyle = "aether";
  root.dataset.navbarStyle = "aether";
}

export default function ThemeProvider({ children }) {
  const [adminSettings, setAdminSettings] = useState(readInitialAdminSettings);
  const [aetherSettings, setAetherSettings] = useState(readInitialAetherSettings);

  useEffect(() => {
    try {
      const key = getSettingsKey();
      if (key === SETTINGS_KEY) window.localStorage.setItem(THEME_KEY, adminSettings.theme);
      window.localStorage.setItem(key, JSON.stringify(adminSettings));
    } catch {
      // Keep settings available for the current session if storage is unavailable.
    }
  }, [adminSettings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(getAetherSettingsKey(), JSON.stringify(aetherSettings));
    } catch {
      // Keep personal settings available for the current session if storage is unavailable.
    }
  }, [aetherSettings]);

  const value = useMemo(() => ({
    settings: adminSettings,
    theme: adminSettings.theme,
    updateSettings: (updates) => setAdminSettings((current) => {
      const next = { ...current, ...updates };
      if (Object.keys(updates).length === 1 && Object.prototype.hasOwnProperty.call(updates, "theme")) {
        const dark = updates.theme === "dark";
        for (const [key, lightValue] of Object.entries(THEME_SURFACES.light)) {
          const darkValue = THEME_SURFACES.dark[key];
          if ([lightValue, darkValue, "#f8fafc", "#0b1020", "#ffffff", "#e2e8f0", "#334155"].includes(current[key])) {
            next[key] = dark ? darkValue : lightValue;
          }
        }
      }
      return next;
    }),
    setTheme: (theme) => setAdminSettings((current) => ({ ...current, theme, ...THEME_SURFACES[theme] })),
    toggleTheme: () => setAdminSettings((current) => {
      const theme = current.theme === "dark" ? "light" : "dark";
      const surfaces = THEME_SURFACES[theme];
      return {
        ...current,
        theme,
        ...Object.fromEntries(Object.entries(surfaces).map(([key, value]) => {
          const currentValue = current[key];
          const knownValues = [THEME_SURFACES.light[key], THEME_SURFACES.dark[key], "#f8fafc", "#0b1020", "#ffffff", "#e2e8f0", "#334155"];
          return [key, knownValues.includes(currentValue) ? value : currentValue];
        })),
      };
    }),
    resetSettings: () => setAdminSettings(defaultAdminSettings),
    aetherSettings,
    aetherTheme: aetherSettings.theme,
    updateAetherSettings: (updates) => setAetherSettings((current) => {
      const next = { ...current, ...updates };
      if (Object.keys(updates).length === 1 && Object.prototype.hasOwnProperty.call(updates, "theme")) {
        const dark = updates.theme === "dark";
        for (const [key, lightValue] of Object.entries(THEME_SURFACES.light)) {
          const darkValue = THEME_SURFACES.dark[key];
          if ([lightValue, darkValue].includes(current[key])) next[key] = dark ? darkValue : lightValue;
        }
      }
      return next;
    }),
    toggleAetherTheme: () => setAetherSettings((current) => {
      const theme = current.theme === "dark" ? "light" : "dark";
      return { ...current, theme, ...THEME_SURFACES[theme] };
    }),
    activateExperience: (experience) => {
      if (experience === "aether") applyAetherSettings(aetherSettings);
      else applyAdminSettings(adminSettings);
    },
  }), [adminSettings, aetherSettings]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
