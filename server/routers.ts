import { COOKIE_NAME } from "@shared/const";
import { parse } from "cookie";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { ADMIN_CODE_COOKIE, ADMIN_PASSKEY_CHALLENGE_COOKIE, createAdminCodeToken, createAdminPasskeyChallengeToken, createAdminPasskeyToken, verifyAdminAccessCode, verifyAdminPasskeyChallengeToken } from "./_core/adminCode";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { announcementRouter, collectionRouter, featuredRouter, playlistRouter } from "./routers/content";
import { communityRouter } from "./routers/community";
import { replayRouter } from "./routers/replays";
import { twitchRouter } from "./routers/twitch";
import { ENV } from "./_core/env";

function webAuthnSettings(req: Parameters<typeof getSessionCookieOptions>[0]) {
  const forwardedHost = req.headers["x-forwarded-host"];
  const hostHeader = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost ?? req.headers.host ?? "localhost:3000";
  const host = String(hostHeader).split(",")[0].trim();
  const forwardedProto = req.headers["x-forwarded-proto"];
  const protoHeader = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto ?? req.protocol ?? "http";
  const protocol = String(protoHeader).split(",")[0].trim();
  return { rpID: host.split(":")[0], origin: `${protocol}://${host}` };
}

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user ? { ...opts.ctx.user, isOwner: opts.ctx.user.openId === ENV.ownerOpenId || opts.ctx.user.openId === "admin-code-session" } : null),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
    loginWithCode: publicProcedure.input(z.object({ code: z.string().min(1).max(256) })).mutation(async ({ ctx, input }) => {
      if (!verifyAdminAccessCode(input.code)) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Code d’accès incorrect." });
      }
      const cookieOptions = getSessionCookieOptions(ctx.req);
      const token = await createAdminCodeToken();
      ctx.res.cookie(ADMIN_CODE_COOKIE, token, { ...cookieOptions, maxAge: 30 * 60 * 1000 });
      await db.recordAdminLogin({ method: "code", label: "Code de secours" });
      return { success: true } as const;
    }),
    logoutCode: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(ADMIN_CODE_COOKIE, { ...cookieOptions, maxAge: -1 });
      ctx.res.clearCookie(ADMIN_PASSKEY_CHALLENGE_COOKIE, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    passkeyStatus: publicProcedure.query(async () => ({ registered: (await db.listAdminPasskeys()).length > 0 })),
    passkeyList: adminProcedure.query(() => db.listAdminPasskeys()),
    loginHistory: adminProcedure.query(() => db.listAdminLoginEvents(50)),
    revokeAllSessions: adminProcedure.mutation(async ({ ctx }) => {
      await db.revokeAllAdminSessions();
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(ADMIN_CODE_COOKIE, { ...cookieOptions, maxAge: -1 });
      ctx.res.clearCookie(ADMIN_PASSKEY_CHALLENGE_COOKIE, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    passkeyRegistrationOptions: adminProcedure.query(async ({ ctx }) => {
      const settings = webAuthnSettings(ctx.req);
      const credentials = await db.listAdminPasskeys();
      const options = await generateRegistrationOptions({
        rpName: "Luxsword_ Streaming",
        rpID: settings.rpID,
        userName: "luxsword-admin",
        userDisplayName: "Administrateur Luxsword_",
        userID: new TextEncoder().encode("luxsword-admin"),
        attestationType: "none",
        authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
        preferredAuthenticatorType: "localDevice",
        excludeCredentials: credentials.map(credential => ({ id: credential.credentialId, transports: credential.transports?.split(",").filter(Boolean) })),
      });
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(ADMIN_PASSKEY_CHALLENGE_COOKIE, await createAdminPasskeyChallengeToken(options.challenge), { ...cookieOptions, maxAge: 5 * 60 * 1000 });
      return options;
    }),
    passkeyRegistrationVerify: adminProcedure.input(z.object({ response: z.unknown(), label: z.string().trim().min(1).max(120).optional() })).mutation(async ({ ctx, input }) => {
      const token = parse(ctx.req.headers.cookie ?? "")[ADMIN_PASSKEY_CHALLENGE_COOKIE];
      const expectedChallenge = token ? await verifyAdminPasskeyChallengeToken(token) : null;
      if (!expectedChallenge) throw new TRPCError({ code: "BAD_REQUEST", message: "La demande de configuration a expiré. Recommence." });
      const settings = webAuthnSettings(ctx.req);
      const verification = await verifyRegistrationResponse({ response: input.response as unknown as RegistrationResponseJSON, expectedChallenge, expectedOrigin: settings.origin, expectedRPID: settings.rpID, requireUserVerification: true });
      if (!verification.verified || !verification.registrationInfo) throw new TRPCError({ code: "UNAUTHORIZED", message: "La vérification biométrique a échoué." });
      const credential = verification.registrationInfo.credential;
      await db.saveAdminPasskey({ label: input.label, credentialId: credential.id, publicKey: Buffer.from(credential.publicKey).toString("base64url"), counter: credential.counter, transports: credential.transports });
      await db.recordAdminLogin({ method: "passkey-added", label: input.label });
      ctx.res.clearCookie(ADMIN_PASSKEY_CHALLENGE_COOKIE, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true } as const;
    }),
    passkeyRename: adminProcedure.input(z.object({ id: z.number().int().positive(), label: z.string().trim().min(1).max(120) })).mutation(async ({ input }) => {
      await db.renameAdminPasskey(input.id, input.label);
      return { success: true } as const;
    }),
    passkeyDelete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
      await db.deleteAdminPasskey(input.id);
      return { success: true } as const;
    }),
    passkeyAuthenticationOptions: publicProcedure.query(async ({ ctx }) => {
      const settings = webAuthnSettings(ctx.req);
      const credentials = await db.listAdminPasskeys();
      if (!credentials.length) throw new TRPCError({ code: "NOT_FOUND", message: "Aucune passkey n’est encore configurée." });
      const options = await generateAuthenticationOptions({ rpID: settings.rpID, userVerification: "required", allowCredentials: credentials.map(credential => ({ id: credential.credentialId, transports: credential.transports?.split(",").filter(Boolean) })) });
      ctx.res.cookie(ADMIN_PASSKEY_CHALLENGE_COOKIE, await createAdminPasskeyChallengeToken(options.challenge), { ...getSessionCookieOptions(ctx.req), maxAge: 5 * 60 * 1000 });
      return options;
    }),
    passkeyAuthenticationVerify: publicProcedure.input(z.object({ response: z.unknown() })).mutation(async ({ ctx, input }) => {
      const token = parse(ctx.req.headers.cookie ?? "")[ADMIN_PASSKEY_CHALLENGE_COOKIE];
      const expectedChallenge = token ? await verifyAdminPasskeyChallengeToken(token) : null;
      if (!expectedChallenge) throw new TRPCError({ code: "BAD_REQUEST", message: "La demande Face ID a expiré. Recommence." });
      const response = input.response as unknown as AuthenticationResponseJSON;
      const stored = await db.getAdminPasskey(response.id);
      if (!stored) throw new TRPCError({ code: "UNAUTHORIZED", message: "Cette passkey n’est pas autorisée pour l’administration." });
      const settings = webAuthnSettings(ctx.req);
      const verification = await verifyAuthenticationResponse({ response, expectedChallenge, expectedOrigin: settings.origin, expectedRPID: settings.rpID, requireUserVerification: true, credential: { id: stored.credentialId, publicKey: Uint8Array.from(Buffer.from(stored.publicKey, "base64url")), counter: stored.counter, transports: stored.transports?.split(",").filter(Boolean) } });
      if (!verification.verified) throw new TRPCError({ code: "UNAUTHORIZED", message: "La vérification biométrique a échoué." });
      await db.updateAdminPasskeyCounter(stored.credentialId, verification.authenticationInfo.newCounter);
      await db.recordAdminLogin({ method: "passkey", label: stored.label });
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(ADMIN_CODE_COOKIE, await createAdminPasskeyToken(), { ...cookieOptions, maxAge: 30 * 60 * 1000 });
      ctx.res.clearCookie(ADMIN_PASSKEY_CHALLENGE_COOKIE, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  replays: replayRouter,
  playlists: playlistRouter,
  announcements: announcementRouter,
  community: communityRouter,
  collection: collectionRouter,
  featured: featuredRouter,
  twitch: twitchRouter,
  stats: router({
    replayOverview: adminProcedure.query(() => db.getAdminReplayStats()),
  }),
});

export type AppRouter = typeof appRouter;
