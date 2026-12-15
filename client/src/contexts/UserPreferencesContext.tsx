import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const storageKey = "luxsword:user-preferences";
export type Language = "fr" | "en" | "es";
export type CardDisplayMode = "authentic" | "rank";
export type NotificationPreferences = { live: boolean; replays: boolean; packs: boolean; rewards: boolean };
export type UserPreferences = {
  aiEnabled: boolean;
  siteNotificationsEnabled: boolean;
  reducedMotion: boolean;
  packSoundsEnabled: boolean;
  dataSaver: boolean;
  autoplay: boolean;
  confirmPackOpening: boolean;
  detailedCardInfo: boolean;
  showCollectionProgress: boolean;
  showPackCounter: boolean;
  showReplayMetadata: boolean;
  compactLayout: boolean;
  highContrast: boolean;
  largeText: boolean;
  rememberAdvancedTab: boolean;
  cardDisplayMode: CardDisplayMode;
  language: Language;
  notifications: NotificationPreferences;
};

type UserPreferencesContextValue = UserPreferences & {
  setPreference: <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => void;
  resetPreferences: () => void;
};

export const defaults: UserPreferences = {
  aiEnabled: true,
  siteNotificationsEnabled: true,
  reducedMotion: false,
  packSoundsEnabled: true,
  dataSaver: false,
  autoplay: false,
  confirmPackOpening: false,
  detailedCardInfo: true,
  showCollectionProgress: true,
  showPackCounter: true,
  showReplayMetadata: true,
  compactLayout: false,
  highContrast: false,
  largeText: false,
  rememberAdvancedTab: true,
  cardDisplayMode: "authentic",
  language: "fr",
  notifications: { live: true, replays: true, packs: true, rewards: true },
};

const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(null);

function readPreferences(): UserPreferences {
  if (typeof window === "undefined") return defaults;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey) ?? "null") as Partial<UserPreferences> | null;
    const notifications = parsed?.notifications as Partial<NotificationPreferences> | undefined;
    return {
      ...defaults,
      ...parsed,
      language: parsed?.language === "en" || parsed?.language === "es" ? parsed.language : "fr",
      cardDisplayMode: parsed?.cardDisplayMode === "rank" ? "rank" : "authentic",
      notifications: { ...defaults.notifications, ...notifications },
    };
  } catch { return defaults; }
}

export function UserPreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences>(readPreferences);
  useEffect(() => {
    document.documentElement.classList.toggle("user-reduced-motion", preferences.reducedMotion);
    document.documentElement.classList.toggle("user-high-contrast", preferences.highContrast);
    document.documentElement.classList.toggle("user-compact-layout", preferences.compactLayout);
    document.documentElement.classList.toggle("user-large-text", preferences.largeText);
    document.documentElement.lang = preferences.language;
    try { window.localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch { /* stockage facultatif */ }
  }, [preferences]);
  useEffect(() => {
    const onPreferencesChanged = () => setPreferences(readPreferences());
    window.addEventListener("storage", onPreferencesChanged);
    return () => window.removeEventListener("storage", onPreferencesChanged);
  }, []);
  const value = useMemo<UserPreferencesContextValue>(() => ({
    ...preferences,
    setPreference: (key, value) => setPreferences(current => ({ ...current, [key]: value })),
    resetPreferences: () => setPreferences(defaults),
  }), [preferences]);
  return <UserPreferencesContext.Provider value={value}>{children}</UserPreferencesContext.Provider>;
}

export function useUserPreferences() {
  const context = useContext(UserPreferencesContext);
  if (!context) throw new Error("useUserPreferences must be used inside UserPreferencesProvider");
  return context;
}
