import { beforeEach, describe, expect, it, vi } from "vitest";
import { getContinueWatching, parseReplayLibrary } from "../shared/replayLibrary";
import type { TrpcContext } from "./_core/context";
const mocks = vi.hoisted(() => ({ id: vi.fn(), connection: vi.fn(), list: vi.fn(), public: vi.fn(), set: vi.fn() }));
vi.mock("./twitch", () => ({ getTwitchUserIdFromRequest: mocks.id }));
vi.mock("./db", () => ({ getTwitchUserConnection: mocks.connection }));
vi.mock("./replayLibraryDb", () => ({ listReplayLibrary: mocks.list, isReplayPublic: mocks.public, setReplayLibraryFlag: mocks.set }));
import { replayLibraryRouter } from "./routers/replayLibrary";
const ctx = { user: null, req: { headers: {} }, res: {} } as TrpcContext;
const caller = replayLibraryRouter.createCaller(ctx);
beforeEach(() => { vi.resetAllMocks(); mocks.id.mockReturnValue("account-A"); mocks.connection.mockResolvedValue({ twitchLogin: "test" }); mocks.public.mockResolvedValue(true); mocks.list.mockResolvedValue([]); mocks.set.mockResolvedValue({ replayId: 9, favorite: 1, watchLater: 0 }); });
describe("Listes de rediffusions personnelles", () => {
  it("un visiteur sans Twitch reste anonyme sans lecture en base", async () => { mocks.id.mockReturnValue(null); expect(await caller.mine()).toEqual({ connected: false, entries: [] }); expect(mocks.list).not.toHaveBeenCalled(); });
  it("refuse de modifier une liste sans session Twitch", async () => { mocks.id.mockReturnValue(null); await expect(caller.setFlag({ replayId: 9, field: "favorite", value: true })).rejects.toMatchObject({ code: "UNAUTHORIZED" }); expect(mocks.set).not.toHaveBeenCalled(); });
  it("refuse une session sans connexion Twitch existante", async () => { mocks.connection.mockResolvedValue(null); await expect(caller.setFlag({ replayId: 9, field: "watchLater", value: true })).rejects.toMatchObject({ code: "UNAUTHORIZED" }); });
  it("lit seulement la liste du compte dérivé de la session", async () => { await caller.mine(); expect(mocks.list).toHaveBeenCalledWith("account-A"); mocks.id.mockReturnValue("account-B"); await caller.mine(); expect(mocks.list).toHaveBeenLastCalledWith("account-B"); });
  it("ignore un identifiant de compte fourni par le client", async () => { await caller.setFlag({ replayId: 9, field: "favorite", value: true, twitchUserId: "account-B" } as any); expect(mocks.set).toHaveBeenCalledWith("account-A", 9, "favorite", true); });
  it("ne permet pas d’enregistrer un brouillon ou une vidéo programmée", async () => { mocks.public.mockResolvedValue(false); await expect(caller.setFlag({ replayId: 9, field: "favorite", value: true })).rejects.toMatchObject({ code: "NOT_FOUND" }); expect(mocks.set).not.toHaveBeenCalled(); });
  it("enregistre explicitement l’ajout et le retrait dans chaque liste", async () => { await caller.setFlag({ replayId: 9, field: "watchLater", value: false }); expect(mocks.set).toHaveBeenCalledWith("account-A", 9, "watchLater", false); });
  it("rejette les identifiants et champs invalides", async () => { await expect(caller.setFlag({ replayId: -1, field: "favorite", value: true })).rejects.toMatchObject({ code: "BAD_REQUEST" }); await expect(caller.setFlag({ replayId: 1, field: "admin", value: true } as any)).rejects.toMatchObject({ code: "BAD_REQUEST" }); });
});
describe("Reprise du visionnage", () => {
  const replays = [{ slug: "a", durationSeconds: 100 }, { slug: "b", durationSeconds: 100 }, { slug: "c", durationSeconds: null }];
  it("exclut les vidéos finies et les positions trop courtes", () => { expect(getContinueWatching(replays, { a: { seconds: 99, updatedAt: 10 }, b: { seconds: 3, updatedAt: 20 } })).toEqual([]); });
  it("tri par dernière session, pas par nombre de secondes", () => { expect(getContinueWatching(replays, { a: { seconds: 80, updatedAt: 10 }, b: { seconds: 6, updatedAt: 20 } }).map(x => x.replay.slug)).toEqual(["b", "a"]); });
  it("limite à six et accepte une durée inconnue", () => { const items = Array.from({length: 8}, (_, i) => ({slug: String(i)})); const progress = Object.fromEntries(items.map((x, i) => [x.slug, { seconds: 10, updatedAt: i }])); expect(getContinueWatching(items, progress)).toHaveLength(6); expect(getContinueWatching(replays, { c: { seconds: 900, updatedAt: 10 } })).toHaveLength(1); });
  it("ignore les sauvegardes de vidéos qui ne sont plus publiques", () => { expect(getContinueWatching(replays, { deleted: { seconds: 10, updatedAt: 999 } })).toEqual([]); });
});
describe("Stockage visiteur", () => {
  it("gère un stockage absent ou corrompu", () => { for (const raw of [null, "invalid", "null", "[]"]) expect(parseReplayLibrary(raw)).toEqual({}); });
  it("n’accepte que des booléens et identifiants numériques", () => { expect(parseReplayLibrary('{"9":{"favorite":true,"watchLater":1},"x":{"favorite":true}}')).toEqual({ "9": { favorite: true, watchLater: false } }); });
});
