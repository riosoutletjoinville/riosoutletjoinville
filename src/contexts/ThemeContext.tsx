"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { usePathname } from "next/navigation";

export type ThemePreference = "system" | "light" | "dark";
type ThemeScope = "store" | "dashboard";

type ThemePreferences = Record<ThemeScope, ThemePreference>;

interface ThemeContextType {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activeScope: ThemeScope = pathname.startsWith("/dashboard")
    ? "dashboard"
    : "store";
  const [preferences, setPreferences] = useState<ThemePreferences>({
    store: "system",
    dashboard: "system",
  });
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);
  const theme = preferences[activeScope];

  useEffect(() => {
    try {
      const savedStoreTheme = localStorage.getItem("store-theme");
      const savedDashboardTheme = localStorage.getItem("dashboard-theme");
      const legacyDashboardTheme = localStorage.getItem("theme");

      const dashboardTheme = isThemePreference(savedDashboardTheme)
        ? savedDashboardTheme
        : isThemePreference(legacyDashboardTheme)
          ? legacyDashboardTheme
          : "system";

      if (!isThemePreference(savedDashboardTheme) && dashboardTheme !== "system") {
        localStorage.setItem("dashboard-theme", dashboardTheme);
      }

      setPreferences({
        store: isThemePreference(savedStoreTheme) ? savedStoreTheme : "system",
        dashboard: dashboardTheme,
      });
    } catch (error) {
      console.error("Não foi possível carregar as preferências de tema:", error);
    }
    setPreferenceLoaded(true);
  }, []);

  useLayoutEffect(() => {
    if (!preferenceLoaded) return;

    const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && systemPreference.matches),
      );
    };

    applyTheme();
    systemPreference.addEventListener("change", applyTheme);
    return () => systemPreference.removeEventListener("change", applyTheme);
  }, [activeScope, theme, preferenceLoaded]);

  const setTheme = useCallback((preference: ThemePreference) => {
    try {
      localStorage.setItem(`${activeScope}-theme`, preference);
    } catch (error) {
      console.error("Não foi possível salvar a preferência de tema:", error);
    }
    setPreferences((current) => ({ ...current, [activeScope]: preference }));
  }, [activeScope]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
