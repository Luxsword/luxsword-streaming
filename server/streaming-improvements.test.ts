import { describe, expect, it } from "vitest";
import { collectionSummary, easiestMissingCards } from "../shared/collectionInsights";
import { addSeenLive, formatLiveDuration } from "../shared/twitchLive";

const cards = [
  { id: "a", name: "Carte A", rank: "E", imageUrl: "/a.webp", packIds: ["default"], position: 1 },
  { id: "b", name: "Carte B", rank: "E", imageUrl: "/b.webp", packIds: ["default", "special"], position: 2 },
  { id: "c", name: "Carte C", rank: "S", imageUrl: "/c.webp", packIds: ["default"], position: 3 },
];
const drops = [{ rank: "empty", rate: 69 }, { rank: "E", rate: 30 }, { rank: "S", rate: 1 }];
const packs = [{ id: "default", title: "Principal" }, { id: "special", title: "Spécial" }];
describe("recommandations et progression de collection", () => {
  it("compte les cartes uniques et les doublons sans sommer les anciennes clés", () => {
    expect(collectionSummary(cards, { a: 3, "E:/a.webp": 3, b: 1, obsolete: 999 })).toEqual({ owned: 2, total: 3, copies: 4, duplicates: 2, percent: 2 / 3 * 100 });
  });
  it("n’ajoute pas les récompenses au dénominateur des cartes de base", () => {
    expect(collectionSummary(cards, { a: 1, b: 1, c: 1, "reward-tome-1": 1 })).toMatchObject({ owned: 3, total: 3, percent: 100, copies: 3 });
  });
  it("divise les chances de rang par le nombre de cartes de ce rang dans le pack", () => {
    const result = easiestMissingCards(cards, drops, packs, {});
    expect(result.map(item => item.card.id)).toEqual(["b", "a", "c"]);
    expect(result[0]).toMatchObject({ probability: 30, pack: { id: "special" } });
    expect(result[1]).toMatchObject({ probability: 15, pack: { id: "default" } });
    expect(result[2]).toMatchObject({ probability: 1 });
  });
  it("exclut les cartes obtenues, les récompenses et les rangs sans taux", () => {
    expect(easiestMissingCards([...cards, { id: "reward", name: "Surprise", rank: "unique", imageUrl: "/reward.webp" }], drops, packs, { "E:/a.webp": 1, b: 1 }).map(item => item.card.id)).toEqual(["c"]);
    expect(easiestMissingCards(cards, [], packs, {})).toEqual([]);
  });
  it("ne modifie jamais l’inventaire ni le catalogue", () => {
    const inventory = Object.freeze({ a: 1 });
    const original = JSON.stringify(cards);
    easiestMissingCards(cards, drops, packs, inventory);
    expect(inventory).toEqual({ a: 1 }); expect(JSON.stringify(cards)).toBe(original);
  });
  it("gère une collection vide sans inventer de progression", () => {
    expect(collectionSummary([], {})).toMatchObject({ percent: 0, duplicates: 0 });
  });
});
describe("informations et alertes live", () => {
  it("formate la durée avec heures et minutes, sans valeur négative", () => {
    expect(formatLiveDuration(0, 90 * 60_000)).toBe("1 h 30");
    expect(formatLiveDuration(0, 6 * 60_000)).toBe("6 min");
    expect(formatLiveDuration(100, 0)).toBe("0 min");
  });
  it("n’envoie qu’une alerte pour le même stream même après un nouveau chargement", () => {
    const first = addSeenLive(null, "stream-1");
    expect(first.isNew).toBe(true);
    expect(addSeenLive(first.value, "stream-1").isNew).toBe(false);
    expect(addSeenLive(first.value, "stream-2").isNew).toBe(true);
  });
  it("ne réannonce pas un stream après une courte coupure puis un autre live", () => {
    const first = addSeenLive(null, "stream-1");
    const second = addSeenLive(first.value, "stream-2");
    expect(addSeenLive(second.value, "stream-1").isNew).toBe(false);
  });
  it("gère un cache navigateur invalide", () => {
    expect(addSeenLive("invalid", "s").isNew).toBe(true);
    expect(addSeenLive('{}', "s").isNew).toBe(true);
  });
});
