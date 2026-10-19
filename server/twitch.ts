import { randomBytes } from "node:crypto";
import type { Express, Request, Response } from "express";
import { parse } from "cookie";
import * as db from "./db";
import { createContext } from "./_core/context";

const TWITCH_STATE_COOKIE = "luxsword_twitch_oauth_state";
const TWITCH_SCOPE = "channel:manage:vips";

function clientId() {
  return process.env.TWITCH_CLIENT_ID ?? "";
}

function redirectUri(req: Request) {
  const forwardedProto = String(req.headers["x-forwarded-proto"] ?? "").split(",")[0];
  const protocol = forwardedProto || req.protocol;
  return `${protocol}://${req.get("host")}/api/twitch/callback`;
}

function cookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: (String(req.headers["x-forwarded-proto"] ?? "") || req.protocol) === "https",
    path: "/",
  };
}

function adminRedirect(res: Response, status: "connected" | "error") {
  res.redirect(`/admin/collection?twitch=${status}`);
}

export async function registerTwitchRoutes(app: Express) {
  app.get("/api/twitch/authorize", async (req, res) => {
    const { user } = await createContext({ req, res, info: {} } as Parameters<typeof createContext>[0]);
    if (!user || user.role !== "admin") {
      res.status(403).send("Accès administrateur requis.");
      return;
    }
    if (!clientId() || !process.env.TWITCH_CLIENT_SECRET) {
      res.status(500).send("La configuration Twitch est incomplète.");
      return;
    }
    const state = randomBytes(24).toString("hex");
    res.cookie(TWITCH_STATE_COOKIE, state, { ...cookieOptions(req), maxAge: 600 });
    const params = new URLSearchParams({
      client_id: clientId(),
      redirect_uri: redirectUri(req),
      response_type: "code",
      scope: TWITCH_SCOPE,
      state,
      force_verify: "true",
    });
    res.redirect(`https://id.twitch.tv/oauth2/authorize?${params.toString()}`);
  });

  app.get("/api/twitch/callback", async (req, res) => {
    const cookies = parse(req.headers.cookie ?? "");
    const state = String(req.query.state ?? "");
    if (!state || !cookies[TWITCH_STATE_COOKIE] || state !== cookies[TWITCH_STATE_COOKIE]) {
      adminRedirect(res, "error");
      return;
    }
    res.clearCookie(TWITCH_STATE_COOKIE, cookieOptions(req));
    const code = String(req.query.code ?? "");
    if (!code || !clientId() || !process.env.TWITCH_CLIENT_SECRET) {
      adminRedirect(res, "error");
      return;
    }
    try {
      const tokenResponse = await fetch("https://id.twitch.tv/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: clientId(), client_secret: process.env.TWITCH_CLIENT_SECRET, code, grant_type: "authorization_code", redirect_uri: redirectUri(req) }),
      });
      if (!tokenResponse.ok) throw new Error("Twitch token exchange failed");
      const token = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
      if (!token.access_token || !token.refresh_token || !token.expires_in) throw new Error("Twitch token response incomplete");
      const userResponse = await fetch("https://api.twitch.tv/helix/users", { headers: { Authorization: `Bearer ${token.access_token}`, "Client-Id": clientId() } });
      if (!userResponse.ok) throw new Error("Twitch user lookup failed");
      const payload = await userResponse.json() as { data?: Array<{ id: string; login: string }> };
      const broadcaster = payload.data?.[0];
      if (!broadcaster) throw new Error("Twitch broadcaster not found");
      await db.saveTwitchChannelAuth({ broadcasterUserId: broadcaster.id, broadcasterLogin: broadcaster.login, accessToken: token.access_token, refreshToken: token.refresh_token, expiresAt: new Date(Date.now() + token.expires_in * 1000) });
      adminRedirect(res, "connected");
    } catch (error) {
      console.error("[Twitch OAuth]", error instanceof Error ? error.message : "unknown error");
      adminRedirect(res, "error");
    }
  });
}
