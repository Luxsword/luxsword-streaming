import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";

const cachePrefix = "luxsword:auto-translations:";

export function useAutoTranslatedTexts(texts: string[]) {
  const { language } = useUserPreferences();
  const normalized = useMemo(() => texts.map(text => text.trim()), [texts]);
  const cacheKey = `${cachePrefix}${language}:${JSON.stringify(normalized)}`;
  const [translated, setTranslated] = useState<string[] | null>(null);
  const translate = trpc.ai.translate.useMutation();

  useEffect(() => {
    if (language === "fr" || normalized.length === 0) {
      setTranslated(normalized);
      return;
    }
    try {
      const cached = JSON.parse(
        window.localStorage.getItem(cacheKey) ?? "null"
      ) as unknown;
      if (
        Array.isArray(cached) &&
        cached.length === normalized.length &&
        cached.every(item => typeof item === "string")
      ) {
        setTranslated(cached);
        return;
      }
    } catch {
      /* Le cache local reste facultatif. */
    }
    let active = true;
    translate.mutate(
      { language, texts: normalized },
      {
        onSuccess: result => {
          if (!active) return;
          setTranslated(result.translations);
          try {
            window.localStorage.setItem(
              cacheKey,
              JSON.stringify(result.translations)
            );
          } catch {
            /* stockage facultatif */
          }
        },
        onError: () => {
          if (active) setTranslated(normalized);
        },
      }
    );
    return () => {
      active = false;
    };
  }, [cacheKey, language, normalized, translate]);

  return translated ?? normalized;
}
