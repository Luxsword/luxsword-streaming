export type ReplayStatus = "draft" | "published";

export function isSafeMediaUrl(value: string): boolean {
  return value.startsWith("/manus-storage/") || /^https:\/\//i.test(value);
}

export function formatReplayDate(value: Date | null | undefined): string {
  if (!value) return "Bientôt disponible";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(value);
}
