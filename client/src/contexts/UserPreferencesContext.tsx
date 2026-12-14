import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const storageKey = "luxsword:user-preferences";

type UserPreferences = {
  aiEnabled: boolean;
  siteNotificationsEnabled: boolean;
  reducedMotion: boolean;
};

type UserPreferencesContextValue = UserPreferences & {
  setPreference: <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => void;
};

const defaults: UserPreferences = {
  aiEnabled: true,
  siteNotificationsEnabled: true,
  reducedMotion: false,
};

const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(null);

function readPreferences(): UserPreferences {
  if (typeof window === "undefined") return defaults;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey) ?? "null") as Partial<UserPreferences> | null;
    return {
      aiEnabled: parsed?.aiEnabled !== false,
      siteNotificationsEnabled: parsed?.siteNotificationsEnabled !== false,
      reducedMotion: parsed?.reducedMotion === true,
    };
  } catch {
    return defaults;
  }
}

export function UserPreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences>(readPreferences);

  useEffect(() => {
    const applyMotionPreference = () => {
      document.documentElement.classList.toggle("user-reduced-motion", preferences.reducedMotion);
    };
    applyMotionPreference();
    try { window.localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch { /* Le site reste utilisable sans stockage. */ }
  }, [preferences]);

  useEffect(() => {
    const onPreferencesChanged = () => setPreferences(readPreferences());
    window.addEventListener("storage", onPreferencesChanged);
    return () => window.removeEventListener("storage", onPreferencesChanged);
  }, []);

  const value = useMemo<UserPreferencesContextValue>(() => ({
    ...preferences,
    setPreference: (key, value) => {
      setPreferences(current => ({ ...current, [key]: value }));
    },
  }), [preferences]);

  return <UserPreferencesContext.Provider value={value}>{children}</UserPreferencesContext.Provider>;
}

export function useUserPreferences() {
  const context = useContext(UserPreferencesContext);
  if (!context) throw new Error("useUserPreferences must be used inside UserPreferencesProvider");
  return context;
}
