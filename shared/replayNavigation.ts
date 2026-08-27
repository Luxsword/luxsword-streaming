export type ReplayNavigationItem = { slug: string };

/**
 * La liste reçue est triée de la plus récente à la plus ancienne.
 * « Précédente » désigne donc la rediffusion chronologiquement antérieure,
 * tandis que « Suivante » désigne la rediffusion plus récente.
 */
export function getReplayNavigation<T extends ReplayNavigationItem>(replays: T[], currentSlug: string) {
  const currentIndex = replays.findIndex(replay => replay.slug === currentSlug);
  if (currentIndex === -1) return { previous: null, next: null } as const;

  return {
    previous: replays[currentIndex + 1] ?? null,
    next: replays[currentIndex - 1] ?? null,
  } as const;
}
