import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { findPendingTomeReward, getTomeRewardCard, mergeCollectionInventories, type CollectionCard, type RewardTome } from "../shared/collectionProgress";

const database = vi.hoisted(() => ({
  select: vi.fn(), from: vi.fn(), where: vi.fn(), limit: vi.fn(),
  insert: vi.fn(), values: vi.fn(), onDuplicateKeyUpdate: vi.fn(),
  transaction: vi.fn(), update: vi.fn(), set: vi.fn(),
}));
vi.mock("drizzle-orm/mysql2", () => ({ drizzle: () => database }));
// These tests cover the configuration contract, not the independently tested authorization policy.
vi.mock("./_core/trpc", async importOriginal => {
  const actual = await importOriginal<typeof import("./_core/trpc")>();
  return { ...actual, adminProcedure: actual.publicProcedure };
});

import { claimTwitchTomeReward, getCollectionSettings, updateCollectionSettings } from "./db";
import { collectionRouter } from "./routers/content";

const ranks = ["E", "D", "C", "B", "A", "S"] as const;
const cards = ranks.map((rank, index) => ({
  id: `card-${rank}`, name: `Carte ${rank}`, rank,
  imageUrl: `/manus-storage/card-${rank}.png`, position: index + 1, packIds: ["default"],
}));
const drops = [
  { rank: "empty" as const, label: "Aucune carte", rate: 65 },
  ...ranks.map((rank, index) => ({ rank, label: `Rang ${rank}`, rate: [12.89, 10.31, 7.73, 2.58, 1.03, 0.46][index] })),
];
const packs = [{ id: "default", title: "Pack principal" }];
const legacyTome = {
  id: "tome-1", title: "Tome 1", description: "Album existant", slots: 6,
  cardKeys: cards.map(card => card.id), cardPositions: { "card-E": 1 },
  backgroundImageUrl: "/manus-storage/background.png",
  completionReward: { name: "Récompense", rank: "S", imageUrl: "/manus-storage/reward.png", imageKey: "old-reward-image" },
};
const completeInventory = Object.fromEntries(cards.map(card => [card.id, 1]));
const caller = collectionRouter.createCaller({ user: null, req: { headers: {} }, res: {} } as TrpcContext);

function useStoredConfig(tomes: unknown[] = [legacyTome]) {
  database.limit.mockResolvedValue([{
    id: 1, cardsJson: JSON.stringify(cards), dropsJson: JSON.stringify({ drops, packs, tomes }),
  }]);
}
function writtenConfig() {
  const row = database.values.mock.calls[0][0] as { cardsJson: string; dropsJson: string };
  return { cards: JSON.parse(row.cardsJson), ...JSON.parse(row.dropsJson) };
}

function useClaimInventory(inventory: Record<string, number>) {
  database.limit.mockImplementationOnce(() => Promise.resolve([{
    id: 1, cardsJson: JSON.stringify(cards), dropsJson: JSON.stringify({ drops, packs, tomes: [legacyTome] }),
  }])).mockImplementationOnce(() => ({
    for: (lock: string) => {
      expect(lock).toBe("update");
      return Promise.resolve([{ inventoryJson: JSON.stringify(inventory) }]);
    },
  }));
}

beforeAll(() => vi.stubEnv("DATABASE_URL", "mysql://test:unused@localhost/test"));
afterAll(() => vi.unstubAllEnvs());
beforeEach(() => {
  vi.clearAllMocks();
  database.select.mockReturnValue(database);
  database.from.mockReturnValue(database);
  database.where.mockReturnValue(database);
  database.insert.mockReturnValue(database);
  database.values.mockReturnValue(database);
  database.onDuplicateKeyUpdate.mockResolvedValue(undefined);
  database.transaction.mockImplementation(callback => callback(database));
  database.update.mockReturnValue(database);
  database.set.mockReturnValue(database);
  useStoredConfig();
});

describe("rang unique réservé aux récompenses de tome", () => {
  it.each(ranks)("normalise une ancienne récompense de rang %s sans changer son identité", rank => {
    const tome = { ...legacyTome, completionReward: { ...legacyTome.completionReward, rank } };
    const original = structuredClone(tome);
    const pending = findPendingTomeReward(cards, [tome], completeInventory);
    expect(pending?.reward).toEqual({ ...tome.completionReward, id: "reward-tome-1", rank: "unique" });
    expect(tome).toEqual(original);
  });

  it("construit aussi une récompense déjà obtenue avec le rang réel unique et sa clé stable", () => {
    const inventory = { ...completeInventory, "reward-tome-1": 1, "card-S": 9 };
    const reward = getTomeRewardCard(legacyTome)!;
    expect(reward.rank).toBe("unique");
    expect(reward.id).toBe("reward-tome-1");
    expect(inventory[reward.id]).toBe(1);
    expect(findPendingTomeReward(cards, [legacyTome], inventory)).toBeNull();
    expect(mergeCollectionInventories(inventory, { "card-S": 2 })).toEqual(inventory);
  });

  it("ne transforme pas les cartes normales et ne complète pas un tome incomplet", () => {
    const snapshot = structuredClone(cards);
    expect(findPendingTomeReward(cards, [legacyTome], { ...completeInventory, "card-E": 0 })).toBeNull();
    expect(cards).toEqual(snapshot);
    expect(cards.map(card => card.rank)).toEqual(ranks);
  });

  it("garde les identités propres à chaque tome et ignore une récompense absente", () => {
    const second: RewardTome = { ...legacyTome, id: "tome-2" };
    expect(getTomeRewardCard(second)?.id).toBe("reward-tome-2");
    expect(getTomeRewardCard({ ...second, completionReward: null })).toBeNull();
    expect(getTomeRewardCard(undefined)).toBeNull();
  });
});

describe("configuration serveur de récompense unique", () => {
  it("lit les anciennes configurations en unique sans réécrire les cartes, taux ou inventaires", async () => {
    const config = await getCollectionSettings();
    expect(config.tomes[0].completionReward).toEqual({ ...legacyTome.completionReward, rank: "unique" });
    expect(config.tomes[0]).toMatchObject({ id: legacyTome.id, cardKeys: legacyTome.cardKeys, cardPositions: legacyTome.cardPositions, backgroundImageUrl: legacyTome.backgroundImageUrl });
    expect(config.cards).toEqual(cards);
    expect(config.drops).toEqual(drops);
    expect(database.insert).not.toHaveBeenCalled();
  });

  it("fournit un rang unique pour la récompense par défaut et garde tous les taux normaux", async () => {
    database.limit.mockResolvedValue([]);
    const config = await getCollectionSettings();
    expect(config.tomes[0].completionReward?.rank).toBe("unique");
    expect(config.drops).toEqual(drops);
    expect(config.cards.map((card: CollectionCard) => card.rank)).toEqual(["B", "S"]);
  });

  it("conserve le format historique des taux avec la récompense unique par défaut", async () => {
    database.limit.mockResolvedValue([{ id: 1, cardsJson: JSON.stringify(cards), dropsJson: JSON.stringify(drops) }]);
    const config = await getCollectionSettings();
    expect(config.drops).toEqual(drops);
    expect(config.tomes[0].completionReward?.rank).toBe("unique");
  });

  it("normalise les récompenses à l’enregistrement en gardant les IDs et métadonnées", async () => {
    const original = structuredClone(legacyTome);
    await updateCollectionSettings(cards, drops, packs, [legacyTome]);
    const saved = writtenConfig();
    expect(saved.tomes).toEqual([{ ...legacyTome, completionReward: { ...legacyTome.completionReward, rank: "unique" } }]);
    expect(saved.cards).toEqual(cards);
    expect(saved.drops).toEqual(drops);
    expect(legacyTome).toEqual(original);
    const update = database.onDuplicateKeyUpdate.mock.calls[0][0] as { set: { dropsJson: string } };
    expect(JSON.parse(update.set.dropsJson).tomes[0].completionReward.rank).toBe("unique");
  });

  it("ne crée pas de récompense pour un tome configuré sans récompense", async () => {
    const tome = { ...legacyTome, completionReward: null };
    useStoredConfig([tome]);
    expect((await getCollectionSettings()).tomes[0].completionReward).toBeNull();
    await updateCollectionSettings(cards, drops, packs, [tome]);
    expect(writtenConfig().tomes[0].completionReward).toBeNull();
  });
});

describe("attribution serveur d’une récompense unique", () => {
  it("attribue le vrai rang unique à la nouvelle carte tout en conservant les inventaires", async () => {
    const inventory = { ...completeInventory, "card-S": 9, "reward-other-tome": 1 };
    useClaimInventory(inventory);
    const result = await claimTwitchTomeReward({ twitchUserId: "viewer", twitchLogin: "viewer-login" });
    expect(result).toMatchObject({ claimed: true, reward: { id: "reward-tome-1", rank: "unique" } });
    expect(result.inventory).toEqual({ ...inventory, "reward-tome-1": 1 });
    expect(database.set).toHaveBeenCalledWith({ inventoryJson: JSON.stringify(result.inventory) });
  });

  it("ne réattribue pas une ancienne récompense déjà enregistrée sous reward-tome-1", async () => {
    const inventory = { ...completeInventory, "reward-tome-1": 1, "card-S": 9 };
    useClaimInventory(inventory);
    const result = await claimTwitchTomeReward({ twitchUserId: "viewer", twitchLogin: "viewer-login" });
    expect(result).toEqual({ claimed: false, inventory });
    expect(database.update).not.toHaveBeenCalled();
  });
});

describe("contrat de configuration : unique n’entre jamais dans le gacha", () => {
  const uniqueTome = { ...legacyTome, completionReward: { ...legacyTome.completionReward, rank: "unique" as const } };

  it("retourne le vrai rang unique dans l’API publique pour une récompense existante", async () => {
    expect((await caller.getConfig()).tomes[0].completionReward?.rank).toBe("unique");
  });

  it("accepte unique uniquement pour la récompense et préserve E, D, C, B, A, S et les taux", async () => {
    await expect(caller.updateConfig({ cards, drops, packs, tomes: [uniqueTome] })).resolves.toEqual({ success: true });
    const saved = writtenConfig();
    expect(saved.cards.map((card: CollectionCard) => card.rank)).toEqual(ranks);
    expect(saved.drops).toEqual(drops);
    expect(saved.tomes[0].completionReward.rank).toBe("unique");
  });

  it("refuse unique comme rang d’une carte normale", async () => {
    const input = { cards: [{ ...cards[0], rank: "unique" }], drops, packs, tomes: [uniqueTome] };
    await expect(caller.updateConfig(input as unknown as Parameters<typeof caller.updateConfig>[0])).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(database.insert).not.toHaveBeenCalled();
  });

  it("refuse unique dans les probabilités de tirage", async () => {
    const input = { cards, drops: [{ rank: "empty", label: "Vide", rate: 65 }, { rank: "unique", label: "Unique", rate: 35 }], packs, tomes: [uniqueTome] };
    await expect(caller.updateConfig(input as unknown as Parameters<typeof caller.updateConfig>[0])).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(database.insert).not.toHaveBeenCalled();
  });

  it("refuse un rang normal dans la configuration d’une nouvelle récompense", async () => {
    const input = { cards, drops, packs, tomes: [legacyTome] };
    await expect(caller.updateConfig(input as unknown as Parameters<typeof caller.updateConfig>[0])).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(database.insert).not.toHaveBeenCalled();
  });
});
