"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemePreference = "system" | "light" | "dark";

interface ThemeContextType {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);

  useEffect(() => {
    let preference: ThemePreference = "system";
    try {
      const savedTheme = localStorage.getItem("theme");
      if (isThemePreference(savedTheme)) preference = savedTheme;
    } catch (error) {
      console.error("Não foi possível ler a preferência de tema:", error);
    }
    setThemeState(preference);
    setPreferenceLoaded(true);
  }, []);

  useEffect(() => {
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
  }, [theme, preferenceLoaded]);

  const setTheme = useCallback((preference: ThemePreference) => {
    try {
      localStorage.setItem("theme", preference);
    } catch (error) {
      console.error("Não foi possível salvar a preferência de tema:", error);
    }
    setThemeState(preference);
  }, []);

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
