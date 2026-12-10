export const ADMIN_SETTINGS_KEY = "uaa-admin-settings";

export const defaultAdminSettings = {
  theme: "light",
  layout: "sidebar",
  sidebarPosition: "left",
  density: "comfortable",
  language: "en",
  primary: "#4f46e5",
  accent: "#eef2ff",
  background: "#f8fafc",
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
  root.style.setProperty("--primary", settings.primary);
  root.style.setProperty("--accent", settings.accent);
  root.style.setProperty("--background", settings.background);
  root.dataset.adminLayout = settings.layout;
  root.dataset.adminDensity = settings.density;
  root.dataset.adminFontSize = settings.fontSize;
  root.dataset.adminSidebarPosition = settings.sidebarPosition;
  root.lang = settings.language;
}
