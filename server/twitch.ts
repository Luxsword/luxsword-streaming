import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Express, Request, Response } from "express";
import { parse } from "cookie";
import * as db from "./db";
import { createContext } from "./_core/context";
import { isManusOwner } from "./adminAccess";

const TWITCH_STATE_COOKIE = "luxsword_twitch_oauth_state";
const TWITCH_USER_COOKIE = "luxsword_twitch_user";
const TWITCH_SCOPE = "channel:manage:vips";
const TWITCH_STATE_TTL_MS = 10 * 60 * 1000;

function clientId() {
  return process.env.TWITCH_CLIENT_ID ?? "";
}

function redirectUri() {
  return process.env.TWITCH_REDIRECT_URI ?? "https://luxsword-streaming.com/api/twitch/callback";
}

function requestProtocol(req: Request) {
  return String(req.headers["x-forwarded-proto"] ?? req.protocol).split(",")[0].trim().toLowerCase();
}

function redirectToOAuthOrigin(req: Request, res: Response, flow: "admin" | "user") {
  const callback = new URL(redirectUri());
  // Si Host est déjà le domaine canonique, il prime sur un x-forwarded-host
  // interne conservé par le proxy. Pour les tests/proxies qui exposent
  // réellement le host public via x-forwarded-host, on continue de le respecter.
  const requestHost = String(req.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const forwardedHost = String(req.headers["x-forwarded-host"] ?? "").split(",")[0].trim().toLowerCase();
  const callbackHost = callback.host.toLowerCase();
  const publicHosts = new Set([
    "luxsword-streaming.com",
    "www.luxsword-streaming.com",
    "luxsword-streaming.manus.space",
    "redifsstream-kybswqud.manus.space",
  ]);
  const publicHost = forwardedHost || requestHost;
  if ((requestHost === callbackHost || forwardedHost === callbackHost) && requestProtocol(req) === callback.protocol.slice(0, -1)) return false;
  // Un proxy peut fournir un host interne : il ne faut alors jamais le
  // rediriger vers lui-même. Seuls les domaines publics connus sont déplacés.
  if (!publicHosts.has(publicHost)) return false;
  // Keep the registered callback URI and host-only cookies. Mint the browser nonce
  // only after reaching its origin; never share cookies across *.manus.space or
  // take a return URL from the request. Admin authorization is checked again there.
  res.redirect(new URL(flow === "user" ? "/api/twitch/login" : "/api/twitch/authorize", callback.origin).toString());
  return true;
}

function signState(nonce: string) {
  const secret = process.env.JWT_SECRET ?? process.env.TWITCH_CLIENT_SECRET ?? "";
  return createHmac("sha256", secret).update(nonce).digest("hex");
}

function createState(flow: "admin" | "user") {
  const nonce = `${flow}.${Date.now()}.${randomBytes(24).toString("hex")}`;
  return `${nonce}.${signState(nonce)}`;
}

function stateFlow(state: string): "admin" | "user" | null {
  const parts = state.split(".");
  if (parts.length !== 4 || !["admin", "user"].includes(parts[0]) || !/^\d+$/.test(parts[1]) || !/^[a-f0-9]{48}$/.test(parts[2]) || !/^[a-f0-9]{64}$/.test(parts[3])) return null;
  const age = Date.now() - Number(parts[1]);
  if (!Number.isFinite(age) || age < 0 || age > TWITCH_STATE_TTL_MS) return null;
  const expected = signState(`${parts[0]}.${parts[1]}.${parts[2]}`);
  const actual = parts[3];
  if (expected.length !== actual.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(actual))) return null;
  return parts[0] as "admin" | "user";
}

function signUserSession(twitchUserId: string) {
  return createHmac("sha256", process.env.JWT_SECRET ?? process.env.TWITCH_CLIENT_SECRET ?? "").update(`user:${twitchUserId}`).digest("hex");
}

export function getTwitchUserIdFromRequest(req: Request) {
  const value = parse(req.headers.cookie ?? "")[TWITCH_USER_COOKIE] ?? "";
  const [userId, signature] = value.split(".");
  if (!userId || !signature) return null;
  const expected = signUserSession(userId);
  if (expected.length !== signature.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  return userId;
}

function cookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: requestProtocol(req) === "https",
    path: "/",
  };
}

function adminRedirect(res: Response, status: "connected" | "error") {
  res.redirect(`/admin/collection?twitch=${status}`);
}

export async function registerTwitchRoutes(app: Express) {
  app.get("/api/twitch/authorize", async (req, res) => {
    const { user } = await createContext({ req, res, info: {} } as Parameters<typeof createContext>[0]);
    const isOwnerAdmin = isManusOwner(user);
    if (!user || !isOwnerAdmin) {
      res.status(403).send("Accès administrateur requis.");
      return;
    }
    if (!clientId() || !process.env.TWITCH_CLIENT_SECRET) {
      res.status(500).send("La configuration Twitch est incomplète.");
      return;
    }
    if (redirectToOAuthOrigin(req, res, "admin")) return;
    const state = createState("admin");
    res.cookie(TWITCH_STATE_COOKIE, state, { ...cookieOptions(req), maxAge: TWITCH_STATE_TTL_MS });
    const params = new URLSearchParams({
      client_id: clientId(),
      redirect_uri: redirectUri(),
      response_type: "code",
      scope: TWITCH_SCOPE,
      state,
      force_verify: "true",
    });
    res.redirect(`https://id.twitch.tv/oauth2/authorize?${params.toString()}`);
  });

  app.get("/api/twitch/login", (req, res) => {
    if (!clientId() || !process.env.TWITCH_CLIENT_SECRET) {
      res.status(500).send("La configuration Twitch est incomplète.");
      return;
    }
    if (redirectToOAuthOrigin(req, res, "user")) return;
    const state = createState("user");
    res.cookie(TWITCH_STATE_COOKIE, state, { ...cookieOptions(req), maxAge: TWITCH_STATE_TTL_MS });
    const params = new URLSearchParams({ client_id: clientId(), redirect_uri: redirectUri(), response_type: "code", scope: "user:read:email", state });
    res.redirect(`https://id.twitch.tv/oauth2/authorize?${params.toString()}`);
  });

  app.get("/api/twitch/logout", (req, res) => {
    res.clearCookie(TWITCH_USER_COOKIE, cookieOptions(req));
    res.clearCookie(TWITCH_STATE_COOKIE, cookieOptions(req));
    res.redirect("/collection");
  });

  app.get("/api/twitch/callback", async (req, res) => {
    const cookies = parse(req.headers.cookie ?? "");
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const flow = stateFlow(state);
    if (!flow || !cookies[TWITCH_STATE_COOKIE] || state !== cookies[TWITCH_STATE_COOKIE]) {
      // An unverified callback has no trusted admin flow, even with an admin prefix.
      res.redirect("/collection?twitch=error");
      return;
    }
    res.clearCookie(TWITCH_STATE_COOKIE, cookieOptions(req));
    if (flow === "admin") {
      const { user } = await createContext({ req, res, info: {} } as Parameters<typeof createContext>[0]);
      if (!isManusOwner(user)) { res.status(403).send("Seul le compte Manus propriétaire peut autoriser la chaîne Twitch."); return; }
    }
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (req.query.error || !code || !clientId() || !process.env.TWITCH_CLIENT_SECRET) {
      if (flow === "user") res.redirect("/collection?twitch=error"); else adminRedirect(res, "error");
      return;
    }
    try {
      const tokenResponse = await fetch("https://id.twitch.tv/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: clientId(), client_secret: process.env.TWITCH_CLIENT_SECRET, code, grant_type: "authorization_code", redirect_uri: redirectUri() }),
      });
      if (!tokenResponse.ok) throw new Error("Twitch token exchange failed");
      const token = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
      if (!token.access_token || !token.refresh_token || !token.expires_in) throw new Error("Twitch token response incomplete");
      const userResponse = await fetch("https://api.twitch.tv/helix/users", { headers: { Authorization: `Bearer ${token.access_token}`, "Client-Id": clientId() } });
      if (!userResponse.ok) throw new Error("Twitch user lookup failed");
      const payload = await userResponse.json() as { data?: Array<{ id: string; login: string }> };
      const broadcaster = payload.data?.[0];
      if (!broadcaster) throw new Error("Twitch broadcaster not found");
      if (flow === "admin") {
        await db.saveTwitchChannelAuth({ broadcasterUserId: broadcaster.id, broadcasterLogin: broadcaster.login, accessToken: token.access_token, refreshToken: token.refresh_token, expiresAt: new Date(Date.now() + token.expires_in * 1000) });
        adminRedirect(res, "connected");
      } else {
        await db.saveTwitchUserConnection({ twitchUserId: broadcaster.id, twitchLogin: broadcaster.login, accessToken: token.access_token, refreshToken: token.refresh_token, expiresAt: new Date(Date.now() + token.expires_in * 1000) });
        res.cookie(TWITCH_USER_COOKIE, `${broadcaster.id}.${signUserSession(broadcaster.id)}`, { ...cookieOptions(req), maxAge: 365 * 24 * 60 * 60 * 1000 });
        res.redirect("/collection?twitch=connected");
      }
    } catch (error) {
      console.error("[Twitch OAuth]", error instanceof Error ? error.message : "unknown error");
      if (flow === "user") res.redirect("/collection?twitch=error"); else adminRedirect(res, "error");
    }
  });
}
