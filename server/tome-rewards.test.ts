import { describe, expect, it } from "vitest";
import {
  collectionCardKey,
  findPendingTomeReward,
  getTomeCards,
  getTomeProgress,
  mergeCollectionInventories,
  type CollectionCard,
  type RewardTome,
} from "../shared/collectionProgress";

const cards: CollectionCard[] = Array.from({ length: 44 }, (_, index) => ({
  id: `card-${index + 1}`, name: `Carte ${index + 1}`, rank: "B",
  imageUrl: `/card-${index + 1}.png`, position: index + 1,
}));
const tome: RewardTome = {
  id: "tome-1", title: "Tome 1", slots: 44,
  cardKeys: [...cards.slice(0, 33).map(collectionCardKey), ...Array.from({ length: 11 }, (_, index) => `S:/ancienne-carte-${index}.png`)],
  completionReward: { name: "Surprise", rank: "S", imageUrl: "/reward.png" },
};
const completeInventory = Object.fromEntries(cards.slice(0, 33).map(card => [collectionCardKey(card), 1]));

describe("Tome 1 : 33 cartes réelles et récompense garantie", () => {
  it("ignore les 11 anciennes références sans inclure les autres cartes globales", () => {
    const progress = getTomeProgress(cards, tome, completeInventory);
    expect(progress.total).toBe(33);
    expect(progress.owned).toBe(33);
    expect(progress.percent).toBe(100);
    expect(progress.complete).toBe(true);
  });
  it("donne la récompense au prochain pack dès que les 33 cartes sont obtenues", () => {
    expect(findPendingTomeReward(cards, [tome], completeInventory)?.reward.id).toBe("reward-tome-1");
  });
  it("ne débloque pas un tome auquel il manque une carte", () => {
    const inventory = { ...completeInventory, "card-33": 0 };
    expect(getTomeProgress(cards, tome, inventory).complete).toBe(false);
    expect(findPendingTomeReward(cards, [tome], inventory)).toBeNull();
  });
  it("les doublons ne remplacent pas les cartes manquantes", () => {
    const inventory = { "card-1": 1000 };
    expect(getTomeProgress(cards, tome, inventory).owned).toBe(1);
    expect(findPendingTomeReward(cards, [tome], inventory)).toBeNull();
  });
  it("reconnaît les cartes sous leur ancienne clé d’image", () => {
    const inventory = Object.fromEntries(cards.slice(0, 33).map(card => [`${card.rank}:${card.imageUrl}`, 1]));
    expect(getTomeProgress(cards, tome, inventory).complete).toBe(true);
    expect(findPendingTomeReward(cards, [tome], inventory)).not.toBeNull();
  });
  it("ne compte qu’une fois les alias d’une même carte", () => {
    const aliased = { ...tome, cardKeys: [...tome.cardKeys, "B:/card-1.png", "Carte 1"] };
    expect(getTomeProgress(cards, aliased, completeInventory).total).toBe(33);
  });
  it("ne répète pas une récompense déjà enregistrée", () => {
    expect(findPendingTomeReward(cards, [tome], { ...completeInventory, "reward-tome-1": 1 })).toBeNull();
  });
  it("une carte normale ayant le même nom ou image n’est pas une récompense déjà reçue", () => {
    const inventory = { ...completeInventory, Surprise: 1, "S:/reward.png": 1 };
    expect(findPendingTomeReward(cards, [tome], inventory)?.tomeId).toBe("tome-1");
  });
  it("passe au tome suivant si la première récompense a déjà été reçue", () => {
    const second = { ...tome, id: "tome-2", title: "Tome 2" };
    expect(findPendingTomeReward(cards, [tome, second], { ...completeInventory, "reward-tome-1": 1 })?.tomeId).toBe("tome-2");
  });
  it("un tome sans carte valide ou sans récompense ne donne pas de carte", () => {
    expect(findPendingTomeReward(cards, [{ ...tome, cardKeys: ["carte-supprimée"] }], completeInventory)).toBeNull();
    expect(findPendingTomeReward(cards, [{ ...tome, completionReward: null }], completeInventory)).toBeNull();
  });
  it("limite le secours des anciennes configurations vides aux 33 cases du Tome 1", () => {
    const legacy = { ...tome, cardKeys: [], slots: 33 };
    expect(getTomeCards(cards, legacy)).toHaveLength(33);
    expect(getTomeProgress(cards, legacy, completeInventory).complete).toBe(true);
    expect(getTomeCards(cards, { ...legacy, id: "tome-2" })).toHaveLength(0);
  });
  it("préserve une récompense et les cartes face à une synchronisation ancienne", () => {
    const saved = { ...completeInventory, "reward-tome-1": 1, "card-1": 10 };
    const stale = { "card-1": 2, "card-2": 0 };
    const merged = mergeCollectionInventories(saved, stale);
    expect(merged["reward-tome-1"]).toBe(1);
    expect(merged["card-1"]).toBe(10);
    expect(merged["card-2"]).toBe(1);
    expect(merged["card-33"]).toBe(1);
  });
});
