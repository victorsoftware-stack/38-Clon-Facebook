"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { getDictionary, type Dictionary, type Locale } from "@/lib/i18n";
import type { SafeUser } from "@/lib/auth";

type ClientUser = Omit<SafeUser, "createdAt"> & { createdAt?: string | Date };

type AppContextValue = {
  user: ClientUser | null;
  setUser: (u: ClientUser | null) => void;
  refreshUser: () => Promise<void>;
  locale: Locale;
  setLocale: (l: Locale) => void;
  dict: Dictionary;
  theme: "light" | "dark";
  toggleTheme: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser: ClientUser | null;
}) {
  const [user, setUser] = useState<ClientUser | null>(initialUser);
  const [locale, setLocaleState] = useState<Locale>("es");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const savedLocale = window.localStorage.getItem("comuna_locale");
    if (savedLocale === "en" || savedLocale === "es") {
      setLocaleState(savedLocale);
    }
    const savedTheme = window.localStorage.getItem("comuna_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    }
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    window.localStorage.setItem("comuna_locale", l);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      window.localStorage.setItem("comuna_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user ?? null);
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        refreshUser,
        locale,
        setLocale,
        dict: getDictionary(locale),
        theme,
        toggleTheme,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
