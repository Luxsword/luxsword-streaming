import { describe, expect, it } from "vitest";
import { filterCollectionCards, matchesCollectionFilters } from "../shared/collectionFilters";
import { findPendingTomeReward, getTomeProgress, getTomeRewardCard } from "../shared/collectionProgress";

const cards = [
  { id: "hero", name: "Spargu le héros", rank: "S", imageUrl: "/hero.png" },
  { id: "dragon", name: "Spargu · Dragon céleste", rank: "B", imageUrl: "/dragon.png", imageKey: "dragon-image" },
  { id: "locked", name: "Gardien des étoiles", rank: "S", imageUrl: "/locked.png" },
  { id: "common", name: "Voyageur", rank: "E", imageUrl: "/common.png" },
];
const inventory = { hero: 2, dragon: 1 };
const tome = {
  id: "tome-1", title: "Tome 1", slots: 4, cardKeys: cards.map(card => card.id),
  completionReward: { name: "Récompense cosmique", rank: "unique", imageUrl: "/reward.png" },
};
const ids = (result: typeof cards) => result.map(card => card.id);

describe("collection album display filters", () => {
  it("returns every tome card in its original order by default", () => {
    expect(filterCollectionCards(cards, inventory)).toEqual(cards);
  });

  it("searches names ignoring case, accents and surrounding whitespace", () => {
    expect(ids(filterCollectionCards(cards, inventory, { search: "  HEROS  " }))).toEqual(["hero"]);
    expect(ids(filterCollectionCards(cards, inventory, { search: "dragon celeste" }))).toEqual(["dragon"]);
    expect(ids(filterCollectionCards(cards, inventory, { search: "  " }))).toEqual(ids(cards));
    expect(filterCollectionCards(cards, inventory, { search: "introuvable" })).toEqual([]);
  });

  it("filters every standard rank without treating the name as a rank", () => {
    expect(ids(filterCollectionCards(cards, inventory, { rank: "S" }))).toEqual(["hero", "locked"]);
    expect(ids(filterCollectionCards(cards, inventory, { rank: "E" }))).toEqual(["common"]);
    expect(filterCollectionCards(cards, inventory, { rank: "A" })).toEqual([]);
  });

  it("preserves obtained, locked and duplicates semantics", () => {
    expect(ids(filterCollectionCards(cards, inventory, { status: "obtained" }))).toEqual(["hero", "dragon"]);
    expect(ids(filterCollectionCards(cards, inventory, { status: "locked" }))).toEqual(["locked", "common"]);
    expect(ids(filterCollectionCards(cards, inventory, { status: "duplicates" }))).toEqual(["hero"]);
  });

  it("combines name, rank and ownership filters with AND", () => {
    expect(ids(filterCollectionCards(cards, inventory, { search: "spargu", rank: "S", status: "duplicates" }))).toEqual(["hero"]);
    expect(filterCollectionCards(cards, inventory, { search: "spargu", rank: "B", status: "locked" })).toEqual([]);
  });

  it("resolves inventory aliases without adding duplicate copies to the grid", () => {
    expect(ids(filterCollectionCards(cards, { "B:/dragon.png": 2 }, { status: "duplicates" }))).toEqual(["dragon"]);
    expect(ids(filterCollectionCards(cards, { "dragon-image": 1 }, { status: "obtained" }))).toEqual(["dragon"]);
    expect(ids(filterCollectionCards(cards, { "Spargu le héros": 1 }, { status: "obtained" }))).toEqual(["hero"]);
    expect(ids(filterCollectionCards(cards, { hero: 1, "S:/hero.png": 3 }, { status: "duplicates" }))).toEqual(["hero"]);
  });

  it("includes Unique rewards with canonical and rankunique filters", () => {
    const reward = getTomeRewardCard(tome)!;
    const entries = [...cards, reward];
    const withReward = { ...inventory, [reward.id]: 1 };
    expect(filterCollectionCards(entries, withReward, { rank: "unique" })).toEqual([reward]);
    expect(filterCollectionCards(entries, withReward, { rank: "rankunique", search: "recompense", status: "obtained" })).toEqual([reward]);
    expect(matchesCollectionFilters({ ...reward, rank: "rankunique" }, 1, { rank: "unique" })).toBe(true);
    expect(filterCollectionCards(entries, withReward, { rank: "S" })).not.toContain(reward);
  });

  it("filters locked and obtained rewards by their actual inventory count, not eligibility", () => {
    const reward = getTomeRewardCard(tome)!;
    expect(matchesCollectionFilters(reward, 0, { rank: "unique", status: "locked" })).toBe(true);
    expect(matchesCollectionFilters(reward, 0, { rank: "unique", status: "obtained" })).toBe(false);
    expect(matchesCollectionFilters(reward, 1, { status: "locked" })).toBe(false);
    expect(matchesCollectionFilters(reward, 1, { status: "duplicates" })).toBe(false);
    expect(matchesCollectionFilters(reward, 2, { status: "duplicates" })).toBe(true);
    expect(matchesCollectionFilters(reward, 0, { search: "absent" })).toBe(false);
  });

  it("does not change full-tome progression or grant a reward after filtering down to owned cards", () => {
    expect(filterCollectionCards(cards, inventory, { search: "spargu", status: "obtained" })).toHaveLength(2);
    expect(getTomeProgress(cards, tome, inventory)).toMatchObject({ owned: 2, total: 4, complete: false, percent: 50 });
    expect(findPendingTomeReward(cards, [tome], inventory)).toBeNull();
  });

  it("does not revoke full-tome eligibility when display filters hide all cards", () => {
    const fullInventory = { hero: 1, dragon: 1, locked: 1, common: 1 };
    expect(filterCollectionCards(cards, fullInventory, { rank: "unique" })).toEqual([]);
    expect(filterCollectionCards(cards, fullInventory, { status: "locked" })).toEqual([]);
    expect(getTomeProgress(cards, tome, fullInventory)).toMatchObject({ owned: 4, total: 4, complete: true, percent: 100 });
    expect(findPendingTomeReward(cards, [tome], fullInventory)?.tomeId).toBe("tome-1");
  });

  it("never mutates the source cards or inventory", () => {
    const source = Object.freeze([...cards]);
    const counts = Object.freeze({ ...inventory });
    const result = filterCollectionCards(source, counts, { rank: "S", status: "obtained" });
    expect(result).toEqual([cards[0]]);
    expect(result).not.toBe(source);
    expect(source).toEqual(cards);
    expect(counts).toEqual(inventory);
  });
});
