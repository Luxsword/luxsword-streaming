import { z } from "zod";
import { invokeLLM } from "../_core/llm";
import * as db from "../db";
import { createCommunityAuthorToken, hashCommunityAuthorToken, hashCommunityIp, getRequestIp } from "../communitySecurity";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";

const postInput = z.object({ imageUrl: z.string().startsWith("/manus-storage/").max(2048), imageKey: z.string().min(1).max(512), caption: z.string().trim().max(500).nullable().optional() });
const reactionValues = ["❤️", "😂", "🔥", "👏", "😮", "🎨"] as const;

type ModerationResult = { blocked: boolean; approved: boolean; reason: "insult" | "spam" | null };
const obviousInsults = ["connard", "connasse", "pute", "putain", "merde", "encule", "enculé", "nique", "salope", "fils de pute", "sale race"];
function normalize(value: string) { return value.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9@._:/ -]/g, ""); }
function obviousModeration(caption: string): ModerationResult {
  const text = normalize(caption);
  if (obviousInsults.some(word => text.includes(normalize(word)))) return { blocked: true, approved: false, reason: "insult" };
  const links = (text.match(/https?:\/\//g) ?? []).length;
  const repeated = /(.)\1{8,}/.test(text.replace(/\s/g, ""));
  const repeatedWords = /\b(\w+)(?:\s+\1){3,}\b/.test(text);
  if (links >= 3 || repeated || repeatedWords || text.length > 0 && text.split(" ").filter(Boolean).length > 70) return { blocked: true, approved: false, reason: "spam" };
  return { blocked: false, approved: true, reason: null };
}
async function moderateCaption(caption: string): Promise<ModerationResult> {
  const obvious = obviousModeration(caption);
  if (obvious.blocked || !caption.trim()) return obvious;
  try {
    const response = await invokeLLM({ model: "gpt-5-mini", maxTokens: 120, messages: [
      { role: "system", content: "Tu es le bot de modération d'une communauté française. Détecte uniquement les insultes, menaces, propos haineux, harcèlement ou spam manifeste. Une critique polie, une blague légère ou un langage familier non dirigé contre quelqu'un n'est pas une infraction. Réponds uniquement en JSON." },
      { role: "user", content: `Analyse ce message de publication communautaire :\n${caption}` },
    ], responseFormat: { type: "json_schema", json_schema: { name: "community_moderation", strict: true, schema: { type: "object", properties: { blocked: { type: "boolean" }, reason: { type: "string", enum: ["insult", "spam", "safe"] } }, required: ["blocked", "reason"], additionalProperties: false } } } });
    const content = response.choices[0]?.message.content;
    const parsed = typeof content === "string" ? JSON.parse(content) as { blocked?: boolean; reason?: string } : null;
    if (parsed?.blocked === true && (parsed.reason === "insult" || parsed.reason === "spam")) return { blocked: true, approved: false, reason: parsed.reason };
    if (parsed?.blocked === false && parsed.reason === "safe") return { blocked: false, approved: true, reason: null };
  } catch (error) { console.warn("[Community moderation] AI check unavailable; publishing after local safety checks", error); }
  return { blocked: false, approved: true, reason: null };
}

export const communityRouter = router({
  listPublished: publicProcedure.query(() => db.listPublishedCommunityPosts()),
  listAdmin: adminProcedure.query(() => db.listAllCommunityPosts()),
  create: publicProcedure.input(postInput).mutation(async ({ ctx, input }) => {
    const ipHash = hashCommunityIp(getRequestIp(ctx.req));
    if (await db.isCommunityIpBanned(ipHash)) throw new Error("Cette adresse est bannie de la communauté.");
    const moderation = await moderateCaption(input.caption || "");
    const ownerToken = createCommunityAuthorToken();
    const id = await db.createCommunityPost({ authorId: 0, authorName: "Visiteur", ipHash, authorTokenHash: hashCommunityAuthorToken(ownerToken), imageUrl: input.imageUrl, imageKey: input.imageKey, caption: input.caption || null, status: moderation.blocked ? "rejected" : moderation.approved ? "published" : "pending" });
    return { success: true, id, ownerToken, moderation: moderation.blocked ? "blocked" : moderation.approved ? "published" : "pending" } as const;
  }),
  updateByAuthor: publicProcedure.input(z.object({ postId: z.number().int().positive(), ownerToken: z.string().length(64), imageUrl: z.string().startsWith("/manus-storage/").max(2048).optional(), imageKey: z.string().min(1).max(512).optional(), caption: z.string().trim().max(500).nullable().optional() })).mutation(async ({ input }) => {
    const storedHash = await db.getCommunityPostAuthorTokenHash(input.postId);
    if (!storedHash || storedHash !== hashCommunityAuthorToken(input.ownerToken)) throw new Error("Tu n’es pas l’auteur de cette publication.");
    const moderation = await moderateCaption(input.caption || "");
    if (moderation.blocked) throw new Error("La modification a été bloquée car elle ressemble à une insulte ou à du spam.");
    await db.updateCommunityPost(input.postId, { ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}), ...(input.imageKey ? { imageKey: input.imageKey } : {}), caption: input.caption || null });
    return { success: true } as const;
  }),
  deleteByAuthor: publicProcedure.input(z.object({ postId: z.number().int().positive(), ownerToken: z.string().length(64) })).mutation(async ({ input }) => {
    const storedHash = await db.getCommunityPostAuthorTokenHash(input.postId);
    if (!storedHash || storedHash !== hashCommunityAuthorToken(input.ownerToken)) throw new Error("Tu n’es pas l’auteur de cette publication.");
    await db.deleteCommunityPost(input.postId);
    return { success: true } as const;
  }),
  react: publicProcedure.input(z.object({ postId: z.number().int().positive(), emoji: z.enum(reactionValues) })).mutation(async ({ ctx, input }) => {
    const ipHash = hashCommunityIp(getRequestIp(ctx.req));
    if (await db.isCommunityIpBanned(ipHash)) throw new Error("Cette adresse est bannie de la communauté.");
    const added = await db.addCommunityReaction(input.postId, input.emoji, ipHash);
    return { success: true, added } as const;
  }),
  banIp: adminProcedure.input(z.object({ postId: z.number().int().positive(), reason: z.string().trim().max(500).nullable().optional(), durationMinutes: z.number().int().positive().max(43200).nullable().optional() })).mutation(async ({ input }) => {
    const ipHash = await db.getCommunityPostIpHash(input.postId);
    if (ipHash) await db.banCommunityIp(ipHash, input.reason, input.durationMinutes);
    return { success: true } as const;
  }),
  moderate: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["pending", "published", "rejected"]) })).mutation(async ({ input }) => { await db.updateCommunityPost(input.id, { status: input.status }); return { success: true } as const; }),
  delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => { await db.deleteCommunityPost(input.id); return { success: true } as const; }),
});

export { obviousModeration, moderateCaption, reactionValues };
