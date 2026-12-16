import { useCallback } from "react";
import { translatePublic } from "@shared/publicTranslations";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";

export function usePublicTranslation() {
  const { language } = useUserPreferences();
  return useCallback(
    (key: string, params: Record<string, string | number> = {}) =>
      translatePublic(language, key, params),
    [language]
  );
}
