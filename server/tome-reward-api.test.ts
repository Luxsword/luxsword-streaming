import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  userId: vi.fn(), connection: vi.fn(), claim: vi.fn(), save: vi.fn(),
}));
vi.mock("./twitch", () => ({ getTwitchUserIdFromRequest: mocks.userId }));
vi.mock("./db", () => ({
  getTwitchUserConnection: mocks.connection,
  claimTwitchTomeReward: mocks.claim,
  saveTwitchUserCollection: mocks.save,
}));
import { twitchRouter } from "./routers/twitch";

const ctx = { user: null, req: { headers: {} }, res: {} } as TrpcContext;
const caller = twitchRouter.createCaller(ctx);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.userId.mockReturnValue("test-user");
  mocks.connection.mockResolvedValue({ twitchLogin: "test-login" });
});

describe("API récompense de tome", () => {
  it("refuse une demande sans session Twitch", async () => {
    mocks.userId.mockReturnValue(null);
    await expect(caller.claimTomeReward()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.claim).not.toHaveBeenCalled();
  });
  it("refuse une connexion Twitch inexistante", async () => {
    mocks.connection.mockResolvedValue(null);
    await expect(caller.claimTomeReward()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.claim).not.toHaveBeenCalled();
  });
  it("fait calculer la récompense serveur à partir du compte connecté", async () => {
    const result = { claimed: true, reward: { id: "reward-tome-1" }, inventory: { "reward-tome-1": 1 } };
    mocks.claim.mockResolvedValue(result);
    expect(await caller.claimTomeReward()).toEqual(result);
    expect(mocks.claim).toHaveBeenCalledWith({ twitchUserId: "test-user", twitchLogin: "test-login" });
  });
  it("retourne l’inventaire fusionné et conserve les anciennes clés longues", async () => {
    const legacyKey = `S:/ancienne-image-${"a".repeat(200)}.png`;
    const input = { [legacyKey]: 1 };
    const merged = { ...input, "reward-tome-1": 1 };
    mocks.save.mockResolvedValue(merged);
    expect(await caller.syncCollection({ inventory: input })).toEqual({ success: true, inventory: merged });
    expect(mocks.save).toHaveBeenCalledWith({ twitchUserId: "test-user", twitchLogin: "test-login", inventory: input });
  });
});
