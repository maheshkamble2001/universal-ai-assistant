import { useContext, useEffect } from "react";
import { ThemeContext } from "../app/ThemeContext";

export default function useTheme(experience = "admin") {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider.");
  }

  const isAether = experience === "aether";
  const settings = isAether ? context.aetherSettings : context.settings;
  const activateExperience = context.activateExperience;

  useEffect(() => {
    activateExperience(isAether ? "aether" : "admin");
  }, [activateExperience, isAether, settings]);

  if (isAether) {
    return {
      settings,
      theme: context.aetherTheme,
      updateSettings: context.updateAetherSettings,
      toggleTheme: context.toggleAetherTheme,
      setTheme: (theme) => context.updateAetherSettings({ theme }),
      resetSettings: () => context.updateAetherSettings({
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
      }),
    };
  }

  return {
    settings,
    theme: context.theme,
    updateSettings: context.updateSettings,
    toggleTheme: context.toggleTheme,
    setTheme: context.setTheme,
    resetSettings: context.resetSettings,
  };
}
