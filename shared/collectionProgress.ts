export type CollectionCard = {
  id?: string;
  name: string;
  rank: string;
  imageUrl: string;
  imageKey?: string | null;
  position?: number;
};
export type TomeMembership = { id: string; slots: number; cardKeys: string[] };
export const tomeRewardRank = "unique" as const;
export type TomeRewardRank = typeof tomeRewardRank;
export type RewardTome<R extends string = string> = TomeMembership & {
  title: string;
  completionReward?: { name: string; rank: R; imageUrl: string; imageKey?: string | null } | null;
};

export function collectionCardKey(card: CollectionCard): string {
  if (card.id) return card.id;
  if (card.imageKey) return `card-${card.imageKey.replace(/[^a-zA-Z0-9_-]/g, "-").slice(-90)}`;
  const raw = `${card.name}|${card.rank}|${card.imageUrl}`;
  let hash = 2166136261;
  for (let index = 0; index < raw.length; index += 1) hash = Math.imul(hash ^ raw.charCodeAt(index), 16777619);
  return `card-${(hash >>> 0).toString(36)}`;
}
export function collectionCardMatchesKey(card: CollectionCard, key: string) {
  return [collectionCardKey(card), `${card.rank}:${card.imageUrl}`, card.imageKey, card.name].includes(key);
}
export function collectionInventoryCount(inventory: Record<string, number>, card: CollectionCard) {
  const keys = [collectionCardKey(card), `${card.rank}:${card.imageUrl}`, card.imageKey, card.name];
  return Math.max(0, ...keys.filter((key): key is string => Boolean(key)).map(key => {
    const count = Number(inventory[key] ?? 0);
    return Number.isFinite(count) ? Math.max(0, count) : 0;
  }));
}

/** Explicit membership wins. Stale/deleted references and aliases never add extra requirements. */
export function getTomeCards<T extends CollectionCard>(cards: T[], tome: TomeMembership | undefined): T[] {
  if (!tome) return [];
  const ordered = [...cards].sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  const keys = tome.cardKeys ?? [];
  const selected = keys.length
    ? ordered.filter(card => keys.some(key => collectionCardMatchesKey(card, key)))
    : tome.id === "tome-1" ? ordered.slice(0, Math.max(0, Math.floor(tome.slots || 0))) : [];
  const seen = new Set<string>();
  return selected.filter(card => {
    const key = collectionCardKey(card);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function getTomeProgress<T extends CollectionCard>(cards: T[], tome: TomeMembership | undefined, inventory: Record<string, number>) {
  const tomeCards = getTomeCards(cards, tome);
  const owned = tomeCards.filter(card => collectionInventoryCount(inventory, card) > 0).length;
  const total = tomeCards.length;
  return { cards: tomeCards, owned, total, complete: total > 0 && owned === total, percent: total ? owned / total * 100 : 0 };
}
/** Reward identity is independent of rank, including for already obtained legacy rewards. */
export function getTomeRewardCard<R extends string>(tome: RewardTome<R> | undefined) {
  if (!tome?.completionReward) return null;
  return { ...tome.completionReward, rank: tomeRewardRank, id: `reward-${tome.id}` };
}
export function findPendingTomeReward<R extends string>(cards: CollectionCard[], tomes: RewardTome<R>[], inventory: Record<string, number>) {
  for (const tome of tomes) {
    if (!tome.completionReward?.imageUrl || !getTomeProgress(cards, tome, inventory).complete) continue;
    const reward = getTomeRewardCard(tome)!;
    if (Number(inventory[reward.id] ?? 0) > 0) continue;
    return { tomeId: tome.id, tomeTitle: tome.title, reward };
  }
  return null;
}
export function mergeCollectionInventories(...inventories: Record<string, number>[]) {
  const merged: Record<string, number> = {};
  for (const inventory of inventories) for (const [key, value] of Object.entries(inventory)) {
    const count = Number(value);
    if (Number.isFinite(count) && count > 0) merged[key] = Math.max(merged[key] ?? 0, count);
  }
  return merged;
}
