import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { COOKIE_NAME } from "../shared/const";

const mocks = vi.hoisted(() => ({
  connection: vi.fn(), collection: vi.fn(), save: vi.fn(),
  packStatus: vi.fn(), claimPack: vi.fn(), recordPack: vi.fn(), reward: vi.fn(),
}));
vi.mock("./db", () => ({
  getTwitchUserConnection: mocks.connection,
  getTwitchUserCollection: mocks.collection,
  saveTwitchUserCollection: mocks.save,
  getTwitchUserPackStatus: mocks.packStatus,
  claimTwitchUserPack: mocks.claimPack,
  recordPackOpening: mocks.recordPack,
  claimTwitchTomeReward: mocks.reward,
}));
// A deterministic pinned identity keeps the owner scenario independent of deployment metadata.
vi.mock("./siteOwnerIdentity", async () => {
  const { createHash } = await import("node:crypto");
  return { SITE_OWNER_IDENTITY_SHA256: createHash("sha256").update("collection-test-owner").digest("hex") };
});
import { isManusOwner } from "./adminAccess";
import { twitchRouter } from "./routers/twitch";
import { getTwitchUserIdFromRequest } from "./twitch";

const manusUser = (openId: string, role: "admin" | "user"): NonNullable<TrpcContext["user"]> => ({
  id: 1, openId, role, loginMethod: "manus", name: "Manus user", email: null,
  createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
});
const owner = manusUser("collection-test-owner", "admin");
const context = (user: TrpcContext["user"], cookie = ""): TrpcContext => ({
  user, req: { headers: { cookie }, protocol: "https" } as TrpcContext["req"],
  res: {} as TrpcContext["res"],
});
function twitchCookie(userId = "twitch-123") {
  const signature = createHmac("sha256", process.env.JWT_SECRET ?? process.env.TWITCH_CLIENT_SECRET ?? "")
    .update(`user:${userId}`).digest("hex");
  return `luxsword_twitch_user=${userId}.${signature}`;
}
const localDate = "2026-11-10";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.connection.mockResolvedValue({ twitchLogin: "twitch_viewer" });
  mocks.collection.mockResolvedValue({ inventoryJson: '{"hero":2}' });
  mocks.save.mockResolvedValue({ hero: 2 });
  mocks.packStatus.mockResolvedValue({ date: localDate, count: 3 });
  mocks.claimPack.mockResolvedValue({ allowed: true, date: localDate, count: 4 });
  mocks.reward.mockResolvedValue({ claimed: false, inventory: { hero: 2 } });
});

async function expectDenied(ctx: TrpcContext) {
  const caller = twitchRouter.createCaller(ctx);
  expect(await caller.userStatus()).toEqual({ connected: false, login: null, twitchUserId: null });
  expect(await caller.packStatus({ localDate })).toEqual({ connected: false, date: localDate, count: 0, limit: 50 });
  expect(await caller.claimPack({ localDate })).toEqual({ allowed: false, reason: "not_connected", date: localDate, count: 0, limit: 50 });
  expect(await caller.myCollection()).toEqual({ inventory: {} });
  expect(await caller.syncCollection({ inventory: { hero: 2 } })).toEqual({ success: false });
  await expect(caller.claimTomeReward()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  for (const operation of [mocks.collection, mocks.save, mocks.packStatus, mocks.claimPack, mocks.recordPack, mocks.reward]) {
    expect(operation).not.toHaveBeenCalled();
  }
}

describe("Collection accessible uniquement via une session Twitch", () => {
  it.each([
    ["visiteur anonyme", null],
    ["compte Manus", manusUser("ordinary-manus-user", "user")],
    ["compte Manus portant le rôle admin", manusUser("other-admin", "admin")],
    ["propriétaire Manus vérifié", owner],
  ] as const)("refuse toutes les API Collection pour %s sans cookie Twitch", async (_label, user) => {
    if (user === owner) expect(isManusOwner(user)).toBe(true);
    const ctx = context(user, `${COOKIE_NAME}=manus-session-only; luxsword_twitch_oauth_state=admin-state`);
    expect(getTwitchUserIdFromRequest(ctx.req)).toBeNull();
    await expectDenied(ctx);
    expect(mocks.connection).not.toHaveBeenCalled();
  });

  it.each([
    "luxsword_twitch_user=twitch-123",
    `luxsword_twitch_user=twitch-123.${"0".repeat(64)}`,
    twitchCookie().replace("twitch-123.", "different-user."),
  ])("refuse un cookie Twitch absent, falsifié ou pour une autre identité (%s)", async cookie => {
    await expectDenied(context(owner, cookie));
    expect(mocks.connection).not.toHaveBeenCalled();
  });

  it("refuse aussi un cookie signé dont la connexion Twitch n’existe plus", async () => {
    mocks.connection.mockResolvedValue(null);
    await expectDenied(context(owner, twitchCookie()));
    expect(mocks.connection).toHaveBeenCalledWith("twitch-123");
  });

  it.each([null, owner])("autorise Twitch indépendamment de la présence d’une connexion Manus", async user => {
    const ctx = context(user, twitchCookie());
    expect(getTwitchUserIdFromRequest(ctx.req)).toBe("twitch-123");
    const caller = twitchRouter.createCaller(ctx);
    expect(await caller.userStatus()).toEqual({ connected: true, login: "twitch_viewer", twitchUserId: "twitch-123" });
    expect(await caller.myCollection()).toEqual({ inventory: { hero: 2 } });
    expect(await caller.packStatus({ localDate })).toMatchObject({ connected: true, count: 3 });
    expect(await caller.claimPack({ localDate })).toMatchObject({ allowed: true, count: 4 });
    expect(await caller.syncCollection({ inventory: { hero: 2 } })).toEqual({ success: true, inventory: { hero: 2 } });
    expect(await caller.claimTomeReward()).toEqual({ claimed: false, inventory: { hero: 2 } });
    expect(mocks.collection).toHaveBeenCalledWith("twitch-123");
    expect(mocks.save).toHaveBeenCalledWith({ twitchUserId: "twitch-123", twitchLogin: "twitch_viewer", inventory: { hero: 2 } });
    expect(mocks.claimPack).toHaveBeenCalledWith({ twitchUserId: "twitch-123", twitchLogin: "twitch_viewer", localDate, limit: 50 });
    expect(mocks.reward).toHaveBeenCalledWith({ twitchUserId: "twitch-123", twitchLogin: "twitch_viewer" });
  });
});
