import { collectionCardKey, collectionInventoryCount, type CollectionCard } from "./collectionProgress";

type PackCard = CollectionCard & { packIds?: string[] };
type Pack = { id: string; title: string };
type Drop = { rank: string; rate: number };

export function collectionSummary(cards: CollectionCard[], inventory: Record<string, number>) {
  const distinct = Array.from(new Map(cards.map(card => [collectionCardKey(card), card])).values());
  const counts = distinct.map(card => collectionInventoryCount(inventory, card));
  const owned = counts.filter(count => count > 0).length;
  const copies = counts.reduce((sum, count) => sum + count, 0);
  return { owned, total: distinct.length, copies, duplicates: copies - owned, percent: distinct.length ? owned / distinct.length * 100 : 0 };
}

/** Exact per-card probability under the configured rank-then-uniform-card draw. No inventory mutation. */
export function easiestMissingCards(cards: PackCard[], drops: Drop[], packs: Pack[], inventory: Record<string, number>, limit = 6) {
  return cards.filter(card => collectionInventoryCount(inventory, card) === 0 && card.rank !== "unique").map(card => {
    const choices = packs.filter(pack => (card.packIds ?? ["default"]).includes(pack.id)).map(pack => {
      const pool = cards.filter(candidate => candidate.rank === card.rank && (candidate.packIds ?? ["default"]).includes(pack.id));
      const rate = drops.filter(drop => drop.rank === card.rank).reduce((sum, drop) => sum + Math.max(0, Number(drop.rate) || 0), 0);
      return { pack, probability: pool.length ? rate / pool.length : 0 };
    }).sort((a, b) => b.probability - a.probability);
    return { card, pack: choices[0]?.pack, probability: choices[0]?.probability ?? 0 };
  }).filter(item => item.probability > 0).sort((a, b) => b.probability - a.probability || (a.card.position ?? 999) - (b.card.position ?? 999)).slice(0, limit);
}
