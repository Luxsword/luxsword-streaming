import { createHmac } from "node:crypto";
import { request as httpRequest, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express, { type Request } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { COOKIE_NAME } from "../shared/const";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(), verify: vi.fn(), sign: vi.fn(), revokedAt: vi.fn(),
  saveUser: vi.fn(), saveChannel: vi.fn(), connection: vi.fn(), fetch: vi.fn(),
}));
vi.mock("./_core/sdk", () => ({ sdk: {
  authenticateRequest: mocks.authenticate, verifySession: mocks.verify, createSessionToken: mocks.sign,
} }));
vi.mock("./db", () => ({
  getAdminSessionsRevokedAt: mocks.revokedAt,
  saveTwitchUserConnection: mocks.saveUser,
  saveTwitchChannelAuth: mocks.saveChannel,
  getTwitchUserConnection: mocks.connection,
}));
vi.mock("./siteOwnerIdentity", async () => {
  const { createHash } = await import("node:crypto");
  return { SITE_OWNER_IDENTITY_SHA256: createHash("sha256").update("oauth-http-test-owner").digest("hex") };
});
import { registerTwitchRoutes, getTwitchUserIdFromRequest } from "./twitch";
import { createContext } from "./_core/context";
import { ENV } from "./_core/env";
import { twitchRouter } from "./routers/twitch";

const CANONICAL = "https://luxsword-streaming.com";
const ALIAS = "https://luxsword-streaming.manus.space";
const CALLBACK = `${CANONICAL}/api/twitch/callback`;
const STATE_COOKIE = "luxsword_twitch_oauth_state";
const USER_COOKIE = "luxsword_twitch_user";
const TEST_SECRET = "oauth-http-test-signing-secret";
const TTL = 10 * 60 * 1000;
const owner = {
  id: 1, openId: "oauth-http-test-owner", name: "Test owner", email: null,
  loginMethod: "manus", role: "admin", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
};
let server: Server;
let port: number;

type HttpResult = { status: number; location?: string; cookies: string[]; body: string };
function get(url: string, cookie = "", headers: Record<string, string> = {}): Promise<HttpResult> {
  const parsed = new URL(url);
  return new Promise((resolve, reject) => {
    // Real HTTP and Express routing; external origins are represented by proxy
    // headers only. OAuth's global fetch is mocked, never local HTTP requests.
    const request = httpRequest({ hostname: "127.0.0.1", port, path: parsed.pathname + parsed.search,
      headers: { host: parsed.host, "x-forwarded-proto": parsed.protocol.slice(0, -1), cookie, ...headers } }, response => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode ?? 0, location: response.headers.location,
        cookies: response.headers["set-cookie"] ?? [], body }));
    });
    request.on("error", reject);
    request.end();
  });
}

// A deliberately host-only cookie jar: catches wrong-domain state/session bugs
// without pretending that two sibling Manus deployments share cookies.
class CookieJar {
  private cookies = new Map<string, { host: string; pair: string; expires: number; secure: boolean }>();
  receive(url: string, result: HttpResult) {
    const host = new URL(url).hostname;
    for (const cookie of result.cookies) {
      const pair = cookie.split(";")[0];
      const name = pair.slice(0, pair.indexOf("="));
      const key = `${host}:${name}`;
      const maxAge = /; Max-Age=(-?\d+)/i.exec(cookie);
      const expires = /; Expires=([^;]+)/i.exec(cookie);
      const expiry = maxAge ? Date.now() + Number(maxAge[1]) * 1000 : expires ? Date.parse(expires[1]) : Infinity;
      if (expiry <= Date.now()) this.cookies.delete(key);
      else this.cookies.set(key, { host, pair, expires: expiry, secure: /; Secure(?:;|$)/i.test(cookie) });
    }
  }
  header(url: string) {
    const parsed = new URL(url);
    return [...this.cookies.values()].filter(cookie => cookie.host === parsed.hostname && cookie.expires > Date.now()
      && (!cookie.secure || parsed.protocol === "https:")).map(cookie => cookie.pair).join("; ");
  }
}
async function visit(url: string, jar: CookieJar) {
  const response = await get(url, jar.header(url));
  jar.receive(url, response);
  return response;
}
function callbackUrl(state?: string, params: Record<string, string> = { code: "test-code" }) {
  const url = new URL(CALLBACK);
  if (state !== undefined) url.searchParams.set("state", state);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.toString();
}
function signedState(flow: "user" | "admin", time = Date.now()) {
  const nonce = `${flow}.${time}.${"a".repeat(48)}`;
  return `${nonce}.${createHmac("sha256", TEST_SECRET).update(nonce).digest("hex")}`;
}
async function start(flow: "user" | "admin" = "user", jar = new CookieJar()) {
  const url = `${CANONICAL}/api/twitch/${flow === "user" ? "login" : "authorize"}`;
  const response = await visit(url, jar);
  expect(response.status).toBe(302);
  const oauth = new URL(response.location!);
  expect(oauth.origin).toBe("https://id.twitch.tv");
  const state = oauth.searchParams.get("state")!;
  return { response, oauth, state, jar };
}
async function ownerJar() {
  const jar = new CookieJar();
  jar.receive(CANONICAL, { status: 200, body: "", cookies: [`${COOKIE_NAME}=test-owner-session; Path=/; Secure; HttpOnly`] });
  return jar;
}
function noPersistenceOrExchange() {
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.saveUser).not.toHaveBeenCalled();
  expect(mocks.saveChannel).not.toHaveBeenCalled();
}

beforeAll(async () => {
  const app = express();
  await registerTwitchRoutes(app);
  app.use("/api/trpc", createExpressMiddleware({ router: twitchRouter, createContext }));
  app.get("/collection", (req, res) => res.json({ twitchUserId: getTwitchUserIdFromRequest(req) }));
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
beforeEach(() => {
  vi.resetAllMocks();
  // Isolated fixtures only: no production credentials or environment changes.
  vi.stubEnv("TWITCH_CLIENT_ID", "oauth-http-test-client");
  vi.stubEnv("TWITCH_CLIENT_SECRET", "oauth-http-test-client-secret");
  vi.stubEnv("JWT_SECRET", TEST_SECRET);
  vi.stubEnv("TWITCH_REDIRECT_URI", CALLBACK);
  mocks.authenticate.mockImplementation(async (req: Request) => req.headers.cookie?.includes(`${COOKIE_NAME}=test-owner-session`) ? owner : null);
  mocks.verify.mockResolvedValue({ openId: owner.openId, appId: ENV.appId, name: owner.name, issuedAt: Math.floor(Date.now() / 1000) });
  mocks.sign.mockResolvedValue("test-owner-session");
  mocks.revokedAt.mockResolvedValue(null);
  mocks.saveUser.mockResolvedValue(undefined);
  mocks.saveChannel.mockResolvedValue(undefined);
  mocks.connection.mockResolvedValue({ twitchLogin: "test_viewer" });
  mocks.fetch.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "test-access", refresh_token: "test-refresh", expires_in: 3600 }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "twitch-test-123", login: "test_viewer" }] }), { status: 200 }));
  vi.stubGlobal("fetch", mocks.fetch);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Twitch OAuth HTTP public", () => {
  it("conserve une session Twitch sur /collection après un OAuth de plusieurs secondes", async () => {
    const { response, oauth, state, jar } = await start();
    expect(oauth.searchParams.get("redirect_uri")).toBe(CALLBACK);
    expect(oauth.searchParams.get("scope")).toBe("user:read:email");
    expect(response.cookies[0]).toContain("Max-Age=600;");
    expect(response.cookies[0]).toContain("HttpOnly");
    expect(response.cookies[0]).toContain("Secure");
    expect(response.cookies[0]).toContain("SameSite=Lax");
    expect(response.cookies[0]).not.toMatch(/; Domain=/i);
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 5000);
    const result = await visit(callbackUrl(state), jar);
    expect(result.status).toBe(302);
    expect(result.location).toBe("/collection?twitch=connected");
    expect(mocks.saveUser).toHaveBeenCalledWith(expect.objectContaining({ twitchUserId: "twitch-test-123", twitchLogin: "test_viewer" }));
    expect(mocks.saveChannel).not.toHaveBeenCalled();
    expect(mocks.authenticate).not.toHaveBeenCalled();
    expect(jar.header(CALLBACK)).not.toContain(STATE_COOKIE);
    const sessionCookie = result.cookies.find(cookie => cookie.startsWith(`${USER_COOKIE}=`))!;
    expect(sessionCookie).toContain("Max-Age=31536000;");
    expect(sessionCookie).toContain("HttpOnly");
    expect(sessionCookie).toContain("Secure");
    expect(sessionCookie).not.toMatch(/; Domain=/i);
    const tokenParams = mocks.fetch.mock.calls[0][1].body as URLSearchParams;
    expect(tokenParams.get("redirect_uri")).toBe(CALLBACK);
    expect((await visit(`${CANONICAL}${result.location}`, jar)).body).toBe('{"twitchUserId":"twitch-test-123"}');
    const status = await visit(`${CANONICAL}/api/trpc/userStatus`, jar);
    expect(status.status).toBe(200);
    expect(JSON.parse(status.body).result.data.json).toEqual({ connected: true, login: "test_viewer", twitchUserId: "twitch-test-123" });
    const replay = await visit(callbackUrl(state), jar);
    expect(replay.location).toBe("/collection?twitch=error");
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["refus Twitch", { error: "access_denied" }],
    ["refus Twitch même avec code", { error: "access_denied", code: "test-code" }],
    ["code absent", {}],
  ])("ramène %s vers la Collection publique sans échange", async (_label, params) => {
    const { state, jar } = await start();
    const result = await visit(callbackUrl(state, params), jar);
    expect(result.location).toBe("/collection?twitch=error");
    expect(jar.header(CALLBACK)).not.toContain(STATE_COOKIE);
    expect(result.cookies.some(cookie => cookie.startsWith(`${USER_COOKIE}=`))).toBe(false);
    noPersistenceOrExchange();
  });

  it.each(["TWITCH_CLIENT_ID", "TWITCH_CLIENT_SECRET"])("ne renvoie pas vers admin si %s manque au callback", async key => {
    const { state, jar } = await start();
    vi.stubEnv(key, "");
    expect((await visit(callbackUrl(state), jar)).location).toBe("/collection?twitch=error");
    noPersistenceOrExchange();
  });

  it.each(["token", "user", "incomplete", "database"])("garde l’échec %s dans le flux public", async failure => {
    const { state, jar } = await start();
    if (failure === "token") mocks.fetch.mockReset().mockResolvedValue(new Response("{}", { status: 400 }));
    if (failure === "user") mocks.fetch.mockReset()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "test-access", refresh_token: "test-refresh", expires_in: 3600 })))
      .mockResolvedValueOnce(new Response("{}", { status: 500 }));
    if (failure === "incomplete") mocks.fetch.mockReset().mockResolvedValue(new Response("{}"));
    if (failure === "database") mocks.saveUser.mockRejectedValue(new Error("mock database failure"));
    const result = await visit(callbackUrl(state), jar);
    expect(result.location).toBe("/collection?twitch=error");
    expect(result.cookies.some(cookie => cookie.startsWith(`${USER_COOKIE}=`))).toBe(false);
    expect(mocks.saveChannel).not.toHaveBeenCalled();
  });

  it("conserve la session existante en cas d’annulation puis la supprime au logout", async () => {
    const { state, jar } = await start();
    await visit(callbackUrl(state), jar);
    mocks.fetch.mockReset();
    const second = await start("user", jar);
    expect((await visit(callbackUrl(second.state, { error: "access_denied" }), jar)).location).toBe("/collection?twitch=error");
    expect((await visit(`${CANONICAL}/collection`, jar)).body).toContain("twitch-test-123");
    expect((await visit(`${CANONICAL}/api/twitch/logout`, jar)).location).toBe("/collection");
    expect((await visit(`${CANONICAL}/collection`, jar)).body).toBe('{"twitchUserId":null}');
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});

describe("State OAuth HTTP fail-closed", () => {
  it.each(["user", "admin"] as const)("refuse le cookie absent pour un state %s valide sans fallback admin", async flow => {
    const result = await get(callbackUrl(signedState(flow)));
    expect(result.location).toBe("/collection?twitch=error");
    noPersistenceOrExchange();
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it.each([
    ["absent", undefined],
    ["malformé", "admin.invalid"],
    ["signature falsifiée user", signedState("user").replace(/.$/, "g")],
    ["signature falsifiée admin", signedState("admin").replace(/.$/, "g")],
    ["HMAC hexadécimal falsifié user", signedState("user").replace(/[^.]+$/, "0".repeat(64))],
    ["HMAC hexadécimal falsifié admin", signedState("admin").replace(/[^.]+$/, "0".repeat(64))],
    ["signature multioctet", `admin.${Date.now()}.${"a".repeat(48)}.${"é".repeat(64)}`],
    ["expiré", signedState("user", Date.now() - TTL - 1000)],
    ["futur", signedState("admin", Date.now() + 60_000)],
  ])("refuse state %s même avec cookie correspondant", async (_label, state) => {
    const result = await get(callbackUrl(state), `${STATE_COOKIE}=${encodeURIComponent(state ?? "")}`);
    expect(result.status).toBe(302);
    expect(result.location).toBe("/collection?twitch=error");
    noPersistenceOrExchange();
  });

  it("refuse un autre nonce valide et le remplacement du flow user par admin", async () => {
    const { jar } = await start();
    expect((await visit(callbackUrl(signedState("user")), jar)).location).toBe("/collection?twitch=error");
    expect((await visit(callbackUrl(signedState("admin")), jar)).location).toBe("/collection?twitch=error");
    noPersistenceOrExchange();
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it("refuse les paramètres state multiples sans exception HTTP", async () => {
    const state = signedState("user");
    const result = await get(`${callbackUrl(state)}&state=${state}`, `${STATE_COOKIE}=${state}`);
    expect(result.location).toBe("/collection?twitch=error");
    noPersistenceOrExchange();
  });
});

describe("Twitch OAuth HTTP admin vérifié", () => {
  it("réserve authorize et son scope VIP à un véritable propriétaire Manus", async () => {
    const denied = await get(`${CANONICAL}/api/twitch/authorize`);
    expect(denied.status).toBe(403);
    expect(denied.cookies).toEqual([]);
    noPersistenceOrExchange();
    const { oauth, state, jar } = await start("admin", await ownerJar());
    expect(oauth.searchParams.get("scope")).toBe("channel:manage:vips");
    expect(oauth.searchParams.get("force_verify")).toBe("true");
    const result = await visit(callbackUrl(state), jar);
    expect(result.location).toBe("/admin/collection?twitch=connected");
    expect(mocks.verify).toHaveBeenCalledWith("test-owner-session");
    expect(mocks.saveChannel).toHaveBeenCalledWith(expect.objectContaining({ broadcasterUserId: "twitch-test-123" }));
    expect(mocks.saveUser).not.toHaveBeenCalled();
    expect(result.cookies.some(cookie => cookie.startsWith(`${USER_COOKIE}=`))).toBe(false);
  });

  it.each(["absent", "autre admin", "ancien code", "autre app", "révoquée"])("refuse une session callback admin %s", async scenario => {
    const { state, jar } = await start("admin", await ownerJar());
    if (scenario === "absent") mocks.authenticate.mockResolvedValue(null);
    if (scenario === "autre admin") mocks.authenticate.mockResolvedValue({ ...owner, openId: "other-admin" });
    if (scenario === "ancien code") mocks.authenticate.mockResolvedValue({ ...owner, loginMethod: "admin-code" });
    if (scenario === "autre app") mocks.verify.mockResolvedValue({ openId: owner.openId, appId: "wrong-app" });
    if (scenario === "révoquée") mocks.revokedAt.mockResolvedValue(new Date(Date.now() + 1000));
    const result = await visit(callbackUrl(state), jar);
    expect(result.status).toBe(403);
    expect(result.location).toBeUndefined();
    noPersistenceOrExchange();
  });

  it("refuse aussi le rôle admin ordinaire à authorize", async () => {
    mocks.authenticate.mockResolvedValue({ ...owner, openId: "other-admin" });
    expect((await get(`${CANONICAL}/api/twitch/authorize`)).status).toBe(403);
    noPersistenceOrExchange();
  });

  it.each(["denied", "token"])("ne renvoie l’erreur %s vers admin qu’après state, cookie et identité vérifiés", async failure => {
    const { state, jar } = await start("admin", await ownerJar());
    if (failure === "token") mocks.fetch.mockReset().mockResolvedValue(new Response("{}", { status: 400 }));
    const result = await visit(callbackUrl(state, failure === "denied" ? { error: "access_denied" } : { code: "test-code" }), jar);
    expect(result.location).toBe("/admin/collection?twitch=error");
    expect(mocks.saveUser).not.toHaveBeenCalled();
    expect(mocks.saveChannel).not.toHaveBeenCalled();
    if (failure === "denied") expect(mocks.fetch).not.toHaveBeenCalled();
  });
});

describe("Domaines OAuth et cookies host-only", () => {
  it("déplace le login alias vers le callback enregistré avant de créer le nonce", async () => {
    const jar = new CookieJar();
    const first = await visit(`${ALIAS}/api/twitch/login?returnTo=https://evil.invalid/admin/collection`, jar);
    expect(first.location).toBe(`${CANONICAL}/api/twitch/login`);
    expect(first.cookies).toEqual([]);
    expect(mocks.fetch).not.toHaveBeenCalled();
    const login = await visit(first.location!, jar);
    const oauth = new URL(login.location!);
    expect(oauth.searchParams.get("redirect_uri")).toBe(CALLBACK);
    expect(jar.header(ALIAS)).toBe("");
    expect(jar.header(CALLBACK)).toContain(STATE_COOKIE);
    const result = await visit(callbackUrl(oauth.searchParams.get("state")!), jar);
    expect(result.location).toBe("/collection?twitch=connected");
    expect((await visit(`${CANONICAL}${result.location}`, jar)).body).toContain("twitch-test-123");
    expect(jar.header(ALIAS)).toBe("");
    expect(result.cookies.join("; ")).not.toMatch(/; Domain=/i);
  });

  it("supporte également le callback enregistré sur luxsword sans fabriquer une autre redirect_uri", async () => {
    const configured = `${ALIAS}/api/twitch/callback`;
    vi.stubEnv("TWITCH_REDIRECT_URI", configured);
    const jar = new CookieJar();
    const first = await visit(`${CANONICAL}/api/twitch/login`, jar);
    expect(first.location).toBe(`${ALIAS}/api/twitch/login`);
    const login = await visit(first.location!, jar);
    const oauth = new URL(login.location!);
    expect(oauth.searchParams.get("redirect_uri")).toBe(configured);
    const url = new URL(configured);
    url.searchParams.set("code", "test-code");
    url.searchParams.set("state", oauth.searchParams.get("state")!);
    expect((await visit(url.toString(), jar)).location).toBe("/collection?twitch=connected");
    expect((mocks.fetch.mock.calls[0][1].body as URLSearchParams).get("redirect_uri")).toBe(configured);
    expect((await visit(`${ALIAS}/collection`, jar)).body).toContain("twitch-test-123");
    expect(jar.header(CANONICAL)).toBe("");
  });

  it("garde le callback existant par défaut si TWITCH_REDIRECT_URI est absent", async () => {
    vi.stubEnv("TWITCH_REDIRECT_URI", undefined);
    expect((await get(`${ALIAS}/api/twitch/login`)).location).toBe(`${CANONICAL}/api/twitch/login`);
    expect((await start()).oauth.searchParams.get("redirect_uri")).toBe(CALLBACK);
  });

  it("utilise le host public du proxy sans boucle et garde Secure avec une liste de protocoles", async () => {
    const result = await get(`${CANONICAL}/api/twitch/login`, "", { host: "backend.internal:3000", "x-forwarded-host": `${new URL(CANONICAL).host}, proxy.internal`, "x-forwarded-proto": "https, http" });
    expect(new URL(result.location!).origin).toBe("https://id.twitch.tv");
    expect(result.cookies[0]).toContain("Secure");
    expect(result.cookies[0]).not.toMatch(/; Domain=/i);
  });

  it("refuse un callback sans cookie sur le mauvais domaine plutôt que contourner state", async () => {
    const { state, jar } = await start();
    const wrongDomain = callbackUrl(state).replace(CANONICAL, ALIAS);
    expect((await visit(wrongDomain, jar)).location).toBe("/collection?twitch=error");
    noPersistenceOrExchange();
  });

  it("revérifie le propriétaire après déplacement d’authorize vers le domaine du callback", async () => {
    const jar = new CookieJar();
    jar.receive(ALIAS, { status: 200, body: "", cookies: [`${COOKIE_NAME}=test-owner-session; Path=/; Secure`] });
    const first = await visit(`${ALIAS}/api/twitch/authorize`, jar);
    expect(first.location).toBe(`${CANONICAL}/api/twitch/authorize`);
    expect(first.cookies.some(cookie => cookie.startsWith(`${STATE_COOKIE}=`))).toBe(false);
    const result = await visit(first.location!, jar);
    expect(result.status).toBe(403);
    noPersistenceOrExchange();
  });
});
