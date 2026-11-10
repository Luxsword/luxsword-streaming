import { collectionInventoryCount, type CollectionCard } from "./collectionProgress";

export const collectionRanks = ["E", "D", "C", "B", "A", "S", "unique"] as const;
export type CollectionRankFilter = "all" | (typeof collectionRanks)[number];
export type CollectionStatusFilter = "all" | "obtained" | "locked" | "duplicates";
export type CollectionFilters = {
  search?: string;
  rank?: string;
  status?: CollectionStatusFilter;
};

function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("fr").replace(/\s+/g, " ");
}

function normalizeRank(value: string): string {
  // Accept the legacy rankunique spelling as well as the canonical unique rank.
  return normalizeSearch(value).replace(/^(?:rank|rang)\s*/, "");
}

/** Display filters only: never use the result to compute tome completion or rewards. */
export function matchesCollectionFilters(
  card: Pick<CollectionCard, "name" | "rank">,
  count: number,
  { search = "", rank = "all", status = "all" }: CollectionFilters = {},
): boolean {
  if (!normalizeSearch(card.name).includes(normalizeSearch(search))) return false;
  if (rank !== "all" && normalizeRank(card.rank) !== normalizeRank(rank)) return false;
  if (status === "obtained") return count > 0;
  if (status === "locked") return count <= 0;
  if (status === "duplicates") return count > 1;
  return true;
}

/** Preserves membership and configured order without mutating cards or inventory. */
export function filterCollectionCards<T extends CollectionCard>(
  cards: readonly T[],
  inventory: Record<string, number>,
  filters: CollectionFilters = {},
): T[] {
  return cards.filter(card => matchesCollectionFilters(card, collectionInventoryCount(inventory, card), filters));
}
