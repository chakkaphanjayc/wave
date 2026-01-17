"use client";
import React, { createContext, useContext, useState, useEffect } from "react";

type ThemeMode = "light" | "dark" | "auto";
type AccentColor = "ocean" | "teal" | "coral";
type Language = "th" | "en";
type Currency = "THB" | "USD";

interface Settings {
  themeMode: ThemeMode;
  accentColor: AccentColor;
  language: Language;
  currency: Currency;
  notifications: {
    email: boolean;
    orders: boolean;
    stock: boolean;
    system: boolean;
  };
}

interface SettingsContextType {
  settings: Settings;
  updateSettings: (newSettings: Partial<Settings>) => void;
  updateNotification: (key: keyof Settings["notifications"], value: boolean) => void;
}

const defaultSettings: Settings = {
  themeMode: "light",
  accentColor: "ocean",
  language: "th",
  currency: "THB",
  notifications: {
    email: true,
    orders: true,
    stock: true,
    system: true,
  },
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Load settings from localStorage
    const savedSettings = localStorage.getItem("wave_settings");
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        Promise.resolve().then(() => {
          setSettings({ ...defaultSettings, ...parsed });
        });
      } catch (e) {
        console.error("Failed to parse settings", e);
      }
    }
    setMounted(true);
  }, []);

  const applyTheme = (currentSettings: Settings) => {
    const root = document.documentElement;

    // Apply Accent Color
    if (currentSettings.accentColor === "ocean") {
      root.style.setProperty("--ocean-primary", "#0077b6");
      root.style.setProperty("--ocean-light", "#00a8e8");
    } else if (currentSettings.accentColor === "teal") {
      root.style.setProperty("--ocean-primary", "#008c9e");
      root.style.setProperty("--ocean-light", "#4ecdc4");
    } else if (currentSettings.accentColor === "coral") {
      root.style.setProperty("--ocean-primary", "#ff6b6b");
      root.style.setProperty("--ocean-light", "#ff8787");
    }

    // Apply Theme Mode (Basic implementation)
    if (currentSettings.themeMode === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  useEffect(() => {
    if (mounted) {
      localStorage.setItem("wave_settings", JSON.stringify(settings));
      applyTheme(settings);
    }
  }, [settings, mounted]);

  const updateSettings = (newSettings: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...newSettings }));
  };

  const updateNotification = (key: keyof Settings["notifications"], value: boolean) => {
    setSettings((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [key]: value,
      },
    }));
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, updateNotification }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
