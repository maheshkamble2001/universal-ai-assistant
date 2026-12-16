export const ADMIN_SETTINGS_KEY = "uaa-admin-settings";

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
};

export function readAdminSettings() {
  if (typeof window === "undefined") return { ...defaultAdminSettings };
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ADMIN_SETTINGS_KEY) || "{}");
    return {
      ...defaultAdminSettings,
      ...parsed,
      theme: ["light", "dark"].includes(parsed.theme) ? parsed.theme : defaultAdminSettings.theme,
      layout: ["sidebar", "topbar", "compact", "wide"].includes(parsed.layout) ? parsed.layout : defaultAdminSettings.layout,
      sidebarPosition: ["left", "right"].includes(parsed.sidebarPosition) ? parsed.sidebarPosition : defaultAdminSettings.sidebarPosition,
      density: ["comfortable", "compact", "spacious"].includes(parsed.density) ? parsed.density : defaultAdminSettings.density,
      fontSize: ["small", "medium", "large"].includes(parsed.fontSize) ? parsed.fontSize : defaultAdminSettings.fontSize,
    };
  } catch {
    return { ...defaultAdminSettings };
  }
}

export function applyAdminSettings(settings) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const dark = settings.theme === "dark";
  root.classList.toggle("dark", dark);
  root.dataset.theme = settings.theme;
  root.dataset.adminLayout = settings.layout;
  root.dataset.adminDensity = settings.density;
  root.dataset.fontSize = settings.fontSize;
  root.dataset.sidebarPosition = settings.sidebarPosition;
  root.lang = settings.language;

  const palette = dark
    ? {
        foreground: "#f0fdf4", cardForeground: "#f0fdf4",
        secondary: "#183326", secondaryForeground: "#dcfce7",
        muted: "#14271d", mutedForeground: "#a7c4b1",
        destructive: "#f87171", destructiveForeground: "#450a0a", ring: "#4ade80",
      }
    : {
        foreground: "#102018", cardForeground: "#102018",
        secondary: "#e5efe8", secondaryForeground: "#173b27",
        muted: "#edf5ef", mutedForeground: "#526b5b",
        destructive: "#dc2626", destructiveForeground: "#ffffff", ring: "#15803d",
      };

  root.style.setProperty("--primary", settings.primary || "#15803d");
  root.style.setProperty("--primary-foreground", dark ? "#f0fdf4" : "#ffffff");
  root.style.setProperty("--accent", settings.accent || (dark ? "#123b2a" : "#e8f5ec"));
  root.style.setProperty("--accent-foreground", dark ? "#dcfce7" : "#14532d");
  root.style.setProperty("--background", settings.background || (dark ? "#07130e" : "#f4faf6"));
  root.style.setProperty("--card", settings.card || (dark ? "#0d1f17" : "#ffffff"));
  root.style.setProperty("--border", settings.border || (dark ? "#1c3a2b" : "#d4e5da"));
  root.style.setProperty("--foreground", palette.foreground);
  root.style.setProperty("--card-foreground", palette.cardForeground);
  root.style.setProperty("--secondary", palette.secondary);
  root.style.setProperty("--secondary-foreground", palette.secondaryForeground);
  root.style.setProperty("--muted", palette.muted);
  root.style.setProperty("--muted-foreground", palette.mutedForeground);
  root.style.setProperty("--destructive", palette.destructive);
  root.style.setProperty("--destructive-foreground", palette.destructiveForeground);
  root.style.setProperty("--ring", palette.ring);
}
