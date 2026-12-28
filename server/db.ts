import { and, asc, desc, eq, gt, gte, isNull, lte, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { adminLoginEvents, adminPasskeys, adminSecurityState, announcements, announcementHistory, communityBannedIps, communityPosts, communityReactions, InsertAnnouncement, InsertCommunityPost, InsertPlaylist, InsertReplay, InsertUser, packOpeningEvents, playlistReplays, playlists, replayViewEvents, replays, users, collectionSettings, twitchChannelAuth, twitchLiveAnnouncements, twitchUserCollections, twitchUserConnections } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { findPendingTomeReward, mergeCollectionInventories, type CollectionCard, type RewardTome } from "../shared/collectionProgress";

let _db: ReturnType<typeof drizzle> | null = null;

export async function listAdminPasskeys() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(adminPasskeys).orderBy(asc(adminPasskeys.createdAt));
}

export async function getAdminPasskey(credentialId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(adminPasskeys).where(eq(adminPasskeys.credentialId, credentialId)).limit(1);
  return rows[0];
}

export async function saveAdminPasskey(input: { label?: string; credentialId: string; publicKey: string; counter: number; transports?: string[] }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(adminPasskeys).values({ label: input.label?.trim().slice(0, 120) || "Appareil administrateur", credentialId: input.credentialId, publicKey: input.publicKey, counter: input.counter, transports: input.transports?.join(",") || null });
}

export async function renameAdminPasskey(id: number, label: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(adminPasskeys).set({ label: label.trim().slice(0, 120) || "Appareil administrateur" }).where(eq(adminPasskeys.id, id));
}

export async function deleteAdminPasskey(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(adminPasskeys).where(eq(adminPasskeys.id, id));
}

export async function updateAdminPasskeyCounter(credentialId: string, counter: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(adminPasskeys).set({ counter }).where(eq(adminPasskeys.credentialId, credentialId));
}

export async function recordAdminLogin(input: { method: "code" | "passkey" | "passkey-added"; label?: string | null }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(adminLoginEvents).values({ method: input.method, label: input.label?.trim().slice(0, 120) || null });
}

export async function listAdminLoginEvents(limit = 30) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(adminLoginEvents).orderBy(desc(adminLoginEvents.createdAt)).limit(Math.min(Math.max(limit, 1), 100));
}

export async function getAdminSessionsRevokedAt() {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(adminSecurityState).where(eq(adminSecurityState.id, 1)).limit(1);
  return rows[0]?.sessionsRevokedAt ?? null;
}

export async function revokeAllAdminSessions() {
  const db = await getDb();
  if (!db) return;
  const now = new Date();
  await db.insert(adminSecurityState).values({ id: 1, sessionsRevokedAt: now }).onDuplicateKeyUpdate({ set: { sessionsRevokedAt: now } });
}

export async function recordPackOpening(input: { twitchUserId: string; twitchLogin: string; localDate: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(packOpeningEvents).values(input);
}

export async function getPackOpeningStats() {
  const db = await getDb();
  if (!db) return { totalOpenings: 0, uniqueUsers: 0, todayOpenings: 0, daily: [] as Array<{ localDate: string; openings: number }> };
  const [totals, dailyRows] = await Promise.all([
    db.select({ totalOpenings: sql<number>`COUNT(*)`, uniqueUsers: sql<number>`COUNT(DISTINCT ${packOpeningEvents.twitchUserId})` }).from(packOpeningEvents),
    db.select({ localDate: packOpeningEvents.localDate, openings: sql<number>`COUNT(*)` }).from(packOpeningEvents).groupBy(packOpeningEvents.localDate).orderBy(desc(packOpeningEvents.localDate)).limit(14),
  ]);
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return { totalOpenings: Number(totals[0]?.totalOpenings ?? 0), uniqueUsers: Number(totals[0]?.uniqueUsers ?? 0), todayOpenings: Number(dailyRows.find(row => row.localDate === todayKey)?.openings ?? 0), daily: dailyRows.map(row => ({ localDate: row.localDate, openings: Number(row.openings) })) };
}

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId, lastSignedIn: user.lastSignedIn ?? new Date() };
  const updateSet: Record<string, unknown> = {};
  (["name", "email", "loginMethod"] as const).forEach(field => {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  });
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  updateSet.lastSignedIn = values.lastSignedIn;
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function listPublishedReplays() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(replays).where(and(eq(replays.status, "published"), or(isNull(replays.scheduledAt), lte(replays.scheduledAt, new Date())))).orderBy(desc(replays.sortOrder), desc(replays.publishedAt), desc(replays.createdAt));
}

export async function listFeaturedReplays() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(replays).where(and(eq(replays.status, "published"), eq(replays.isFeatured, 1), or(isNull(replays.scheduledAt), lte(replays.scheduledAt, new Date())))).orderBy(desc(replays.sortOrder), desc(replays.publishedAt), desc(replays.createdAt));
}

export async function getPublishedReplayBySlug(slug: string) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(replays).where(eq(replays.slug, slug)).limit(1);
  const replay = result[0];
  return replay?.status === "published" && (!replay.scheduledAt || replay.scheduledAt <= new Date()) ? replay : null;
}

export async function incrementReplayViews(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.transaction(async transaction => {
    await transaction.update(replays).set({ views: sql`COALESCE(${replays.views}, 0) + 1` }).where(eq(replays.id, id));
    await transaction.insert(replayViewEvents).values({ replayId: id });
  });
}

export async function listAllReplays() {
  const db = await getDb();
  if (!db) return [];
  const all = await db.select().from(replays).orderBy(desc(replays.sortOrder), desc(replays.updatedAt));
  return Promise.all(all.map(async replay => {
    const items = await db.select({ playlistId: playlistReplays.playlistId }).from(playlistReplays).where(eq(playlistReplays.replayId, replay.id)).orderBy(asc(playlistReplays.position));
    return { ...replay, playlistIds: items.map(item => item.playlistId) };
  }));
}

export async function createReplay(replay: InsertReplay) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const result = await db.insert(replays).values(replay);
  return Number(result[0].insertId);
}

export async function getReplayById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(replays).where(eq(replays.id, id)).limit(1);
  return result[0] ?? null;
}

export async function getAdminReplayStats() {
  const db = await getDb();
  if (!db) return { replayCount: 0, totalViews: 0, topReplays: [], periodViews: { last24Hours: 0, last7Days: 0, last30Days: 0 }, topCards: [], topCollectors: [] };
  const rows = await db.select({ id: replays.id, title: replays.title, slug: replays.slug, views: replays.views, publishedAt: replays.publishedAt }).from(replays).where(eq(replays.status, "published")).orderBy(desc(replays.views), desc(replays.publishedAt));
  const now = Date.now();
  const [last24Hours, last7Days, last30Days, collections] = await Promise.all([
    db.select({ count: sql<number>`COUNT(*)` }).from(replayViewEvents).where(gte(replayViewEvents.createdAt, new Date(now - 24 * 60 * 60 * 1000))),
    db.select({ count: sql<number>`COUNT(*)` }).from(replayViewEvents).where(gte(replayViewEvents.createdAt, new Date(now - 7 * 24 * 60 * 60 * 1000))),
    db.select({ count: sql<number>`COUNT(*)` }).from(replayViewEvents).where(gte(replayViewEvents.createdAt, new Date(now - 30 * 24 * 60 * 60 * 1000))),
    db.select({ twitchLogin: twitchUserCollections.twitchLogin, inventoryJson: twitchUserCollections.inventoryJson, updatedAt: twitchUserCollections.updatedAt }).from(twitchUserCollections).orderBy(desc(twitchUserCollections.updatedAt)),
  ]);
  const cardCounts = new Map<string, number>();
  const topCollectors = collections.map(collection => { let inventory: Record<string, number> = {}; try { inventory = JSON.parse(collection.inventoryJson) as Record<string, number>; } catch { inventory = {}; } const uniqueCards = Object.values(inventory).filter(count => Number(count) > 0).length; const totalCards = Object.values(inventory).reduce((sum, count) => sum + Math.max(0, Number(count) || 0), 0); Object.entries(inventory).forEach(([key, count]) => cardCounts.set(key, (cardCounts.get(key) ?? 0) + Math.max(0, Number(count) || 0))); return { twitchLogin: collection.twitchLogin, uniqueCards, totalCards, updatedAt: collection.updatedAt }; }).sort((a, b) => b.uniqueCards - a.uniqueCards || b.totalCards - a.totalCards).slice(0, 10);
  return { replayCount: rows.length, totalViews: rows.reduce((sum, row) => sum + (row.views ?? 0), 0), topReplays: rows.slice(0, 10), periodViews: { last24Hours: Number(last24Hours[0]?.count ?? 0), last7Days: Number(last7Days[0]?.count ?? 0), last30Days: Number(last30Days[0]?.count ?? 0) }, topCards: Array.from(cardCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([cardKey, count]) => ({ cardKey, count })), topCollectors };
}

export async function getNextReplaySortOrder() {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const result = await db.select({ sortOrder: replays.sortOrder }).from(replays).orderBy(desc(replays.sortOrder)).limit(1);
  return (result[0]?.sortOrder ?? 0) + 1;
}

export async function updateReplay(id: number, replay: Partial<InsertReplay>) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.update(replays).set(replay).where(eq(replays.id, id));
}

export async function deleteReplay(id: number) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.delete(replays).where(eq(replays.id, id));
}

export async function setReplayFeatured(id: number, isFeatured: boolean) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.update(replays).set({ isFeatured: isFeatured ? 1 : 0 }).where(eq(replays.id, id));
}

export type PublicHighlight = {
  id: number;
  kind: "pinned" | "featured";
  contentType: "replay" | "playlist" | "announcement";
  title: string;
  description: string | null;
  href: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
};

type HighlightKind = PublicHighlight["kind"];
type HighlightContentType = PublicHighlight["contentType"];

type HighlightCandidate = PublicHighlight & { selectionTime: number; priority: number };
function latestHighlight(items: HighlightCandidate[]): PublicHighlight | undefined {
  const selected = items.sort((a, b) => b.priority - a.priority || b.selectionTime - a.selectionTime || b.id - a.id)[0];
  if (!selected) return undefined;
  const { selectionTime, priority, ...highlight } = selected;
  return highlight;
}

function latestHighlights(items: HighlightCandidate[], limit: number): PublicHighlight[] {
  return items
    .sort((a, b) => b.priority - a.priority || b.selectionTime - a.selectionTime || b.id - a.id)
    .slice(0, limit)
    .map(({ selectionTime, priority, ...highlight }) => highlight);
}

export async function setContentHighlight(contentType: HighlightContentType, id: number, kind: HighlightKind) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.transaction(async transaction => {
    if (kind === "pinned") {
      await Promise.all([
        transaction.update(replays).set({ isPinned: 0 }),
        transaction.update(playlists).set({ isPinned: 0 }),
        transaction.update(announcements).set({ isPinned: 0 }),
      ]);
      if (contentType === "replay") await transaction.update(replays).set({ isPinned: 1, isFeatured: 0 }).where(eq(replays.id, id));
      if (contentType === "playlist") await transaction.update(playlists).set({ isPinned: 1, isFeatured: 0 }).where(eq(playlists.id, id));
      if (contentType === "announcement") await transaction.update(announcements).set({ isPinned: 1, isFeatured: 0 }).where(eq(announcements.id, id));
      return;
    }
    if (contentType === "replay") await transaction.update(replays).set({ isFeatured: 1, isPinned: 0 }).where(eq(replays.id, id));
    if (contentType === "playlist") await transaction.update(playlists).set({ isFeatured: 1, isPinned: 0 }).where(eq(playlists.id, id));
    if (contentType === "announcement") await transaction.update(announcements).set({ isFeatured: 1, isPinned: 0 }).where(eq(announcements.id, id));
  });
}

// Keep legacy automatic-live archives in admin, but never expose them publicly.
// COALESCE preserves editorial announcements whose imageKey is NULL.
function editorialAnnouncementsOnly() {
  return sql`NOT (COALESCE(${announcements.imageKey}, '') = ${"public/RejoinslelivesurTwitch_230d43e7.png"} AND ${announcements.title} LIKE ${"🔴 En direct sur Twitch · %"})`;
}

export async function listPublicHighlights(): Promise<PublicHighlight[]> {
  const db = await getDb();
  if (!db) return [];
  const [pinnedReplays, pinnedPlaylists, pinnedAnnouncements, featuredReplays, featuredPlaylists, featuredAnnouncements] = await Promise.all([
    db.select().from(replays).where(and(eq(replays.status, "published"), eq(replays.isPinned, 1), or(isNull(replays.scheduledAt), lte(replays.scheduledAt, new Date())))).orderBy(desc(replays.updatedAt)).limit(1),
    db.select().from(playlists).where(and(eq(playlists.status, "published"), eq(playlists.isPinned, 1))).orderBy(desc(playlists.updatedAt)).limit(1),
    db.select().from(announcements).where(and(eq(announcements.status, "published"), eq(announcements.isPinned, 1), or(isNull(announcements.scheduledAt), lte(announcements.scheduledAt, new Date())), eq(announcements.isActive, 1), editorialAnnouncementsOnly())).orderBy(desc(announcements.updatedAt)).limit(1),
    db.select().from(replays).where(and(eq(replays.status, "published"), eq(replays.isFeatured, 1), or(isNull(replays.scheduledAt), lte(replays.scheduledAt, new Date())))).orderBy(desc(replays.updatedAt)).limit(2),
    db.select().from(playlists).where(and(eq(playlists.status, "published"), eq(playlists.isFeatured, 1))).orderBy(desc(playlists.updatedAt)).limit(2),
    db.select().from(announcements).where(and(eq(announcements.status, "published"), eq(announcements.isFeatured, 1), or(isNull(announcements.scheduledAt), lte(announcements.scheduledAt, new Date())), eq(announcements.isActive, 1), editorialAnnouncementsOnly())).orderBy(desc(announcements.updatedAt)).limit(2),
  ]);
  const mapReplay = (replay: typeof replays.$inferSelect, kind: HighlightKind): HighlightCandidate => ({ id: replay.id, kind, contentType: "replay", title: replay.title, description: replay.description, href: `/watch/${replay.slug}`, thumbnailUrl: replay.thumbnailUrl, durationSeconds: replay.durationSeconds, selectionTime: replay.updatedAt.getTime(), priority: 0 });
  const mapPlaylist = (playlist: typeof playlists.$inferSelect, kind: HighlightKind): HighlightCandidate => ({ id: playlist.id, kind, contentType: "playlist", title: playlist.title, description: playlist.description, href: `/playlist/${playlist.slug}`, thumbnailUrl: playlist.thumbnailUrl, durationSeconds: null, selectionTime: playlist.updatedAt.getTime(), priority: 0 });
  const mapAnnouncement = (announcement: typeof announcements.$inferSelect, kind: HighlightKind): HighlightCandidate => {
    let videoThumbnail: string | null = null;
    if (!announcement.imageUrl && announcement.videoUrls) {
      try {
        const videos = JSON.parse(announcement.videoUrls) as unknown;
        if (Array.isArray(videos)) {
          const candidate = videos.find(item => item && typeof item === "object" && typeof (item as { thumbnailUrl?: unknown }).thumbnailUrl === "string") as { thumbnailUrl?: string } | undefined;
          const url = candidate?.thumbnailUrl?.trim();
          if (url && (url.startsWith("/manus-storage/") || /^https:\/\//i.test(url))) videoThumbnail = url;
        }
      } catch {
        videoThumbnail = null;
      }
    }
    return { id: announcement.id, kind, contentType: "announcement", title: announcement.title, description: announcement.content, href: "/annonces", thumbnailUrl: announcement.imageUrl || videoThumbnail, durationSeconds: null, selectionTime: announcement.updatedAt.getTime(), priority: 0 };
  };
  // Une annonce épinglée reste prioritaire dans la page Annonces uniquement ; seule
  // la case « À la une » doit l’exposer dans cette sélection publique.
  const pinned = latestHighlight([...pinnedReplays.map(item => mapReplay(item, "pinned")), ...pinnedPlaylists.map(item => mapPlaylist(item, "pinned"))]);
  const featured = latestHighlights([...featuredReplays.map(item => mapReplay(item, "featured")), ...featuredPlaylists.map(item => mapPlaylist(item, "featured")), ...featuredAnnouncements.map(item => mapAnnouncement(item, "featured"))], 2);
  const result = [pinned, ...featured]
    .filter((item): item is PublicHighlight => Boolean(item))
    .sort((a, b) => Number(b.kind === "pinned") - Number(a.kind === "pinned"));
  return result.filter((item, index) => result.findIndex(other => other.id === item.id && other.contentType === item.contentType) === index);
}

export async function setReplayOrder(replayIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.transaction(async transaction => {
    await Promise.all(replayIds.map((replayId, index) => transaction.update(replays).set({ sortOrder: replayIds.length - index }).where(eq(replays.id, replayId))));
  });
}

export async function listPublishedPlaylists() {
  const db = await getDb();
  if (!db) return [];
  const all = await db.select().from(playlists).where(eq(playlists.status, "published")).orderBy(desc(playlists.sortOrder), desc(playlists.isFeatured), desc(playlists.updatedAt));
  return Promise.all(all.map(async playlist => {
    const items = await db.select({ replayId: playlistReplays.replayId }).from(playlistReplays).innerJoin(replays, eq(playlistReplays.replayId, replays.id)).where(and(eq(playlistReplays.playlistId, playlist.id), eq(replays.status, "published"))).orderBy(asc(playlistReplays.position));
    return { ...playlist, replayIds: items.map(item => item.replayId) };
  }));
}

export async function listAllPlaylists() {
  const db = await getDb();
  if (!db) return [];
  const all = await db.select().from(playlists).orderBy(desc(playlists.sortOrder), desc(playlists.updatedAt));
  return Promise.all(all.map(async playlist => {
    const items = await db.select({ replayId: playlistReplays.replayId }).from(playlistReplays).where(eq(playlistReplays.playlistId, playlist.id)).orderBy(asc(playlistReplays.position));
    return { ...playlist, replayIds: items.map(item => item.replayId) };
  }));
}

export async function getPublishedPlaylistBySlug(slug: string) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(playlists).where(eq(playlists.slug, slug)).limit(1);
  const playlist = result[0];
  if (!playlist || playlist.status !== "published") return null;
  const items = await db.select({ replay: replays }).from(playlistReplays).innerJoin(replays, eq(playlistReplays.replayId, replays.id)).where(and(eq(playlistReplays.playlistId, playlist.id), eq(replays.status, "published"))).orderBy(asc(playlistReplays.position));
  return { playlist, replays: items.map(item => item.replay) };
}

export async function listPlaylistsForReplay(replayId: number) {
  const db = await getDb();
  if (!db) return [];
  const items = await db.select({ playlist: playlists }).from(playlistReplays).innerJoin(playlists, eq(playlistReplays.playlistId, playlists.id)).where(and(eq(playlistReplays.replayId, replayId), eq(playlists.status, "published"))).orderBy(asc(playlistReplays.position));
  return items.map(item => item.playlist);
}

export async function createPlaylist(playlist: InsertPlaylist) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const nextSortOrder = await getNextPlaylistSortOrder();
  const result = await db.insert(playlists).values({ ...playlist, sortOrder: nextSortOrder });
  return Number(result[0].insertId);
}

export async function getNextPlaylistSortOrder() {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const result = await db.select({ sortOrder: playlists.sortOrder }).from(playlists).orderBy(desc(playlists.sortOrder)).limit(1);
  return (result[0]?.sortOrder ?? 0) + 1;
}

export async function updatePlaylist(id: number, playlist: Partial<InsertPlaylist>) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.update(playlists).set(playlist).where(eq(playlists.id, id));
}

export async function setPlaylistOrder(playlistIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.transaction(async transaction => {
    await Promise.all(playlistIds.map((playlistId, index) => transaction.update(playlists).set({ sortOrder: playlistIds.length - index }).where(eq(playlists.id, playlistId))));
  });
}

export async function deletePlaylist(id: number) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.delete(playlistReplays).where(eq(playlistReplays.playlistId, id));
  await db.delete(playlists).where(eq(playlists.id, id));
}

export async function setPlaylistReplays(playlistId: number, replayIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.delete(playlistReplays).where(eq(playlistReplays.playlistId, playlistId));
  const uniqueIds = Array.from(new Set(replayIds));
  if (uniqueIds.length) await db.insert(playlistReplays).values(uniqueIds.map((replayId, position) => ({ playlistId, replayId, position })));
}

export async function setReplayPlaylists(replayId: number, playlistIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.delete(playlistReplays).where(eq(playlistReplays.replayId, replayId));
  const uniqueIds = Array.from(new Set(playlistIds));
  if (uniqueIds.length) await db.insert(playlistReplays).values(uniqueIds.map((playlistId, position) => ({ playlistId, replayId, position })));
}

export async function listPublishedAnnouncements() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(announcements).where(and(eq(announcements.status, "published"), eq(announcements.isActive, 1), or(isNull(announcements.scheduledAt), sql`${announcements.scheduledAt} <= NOW()`), editorialAnnouncementsOnly())).orderBy(desc(announcements.isPinned), desc(announcements.createdAt));
}

export async function listAllAnnouncements() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(announcements).orderBy(desc(announcements.updatedAt));
}

export async function createAnnouncement(announcement: InsertAnnouncement) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const result = await db.insert(announcements).values(announcement);
  return Number(result[0].insertId);
}

export async function updateAnnouncement(id: number, announcement: Partial<InsertAnnouncement>) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.update(announcements).set(announcement).where(eq(announcements.id, id));
}

export async function recordAnnouncementHistory(input: { adminOpenId: string; title: string; content: string; imagesJson?: string | null; videosJson?: string | null; status: "draft" | "published"; isPinned: number; isFeatured: number; isActive: number; scheduledAt?: Date | null }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(announcementHistory).values(input);
}

export async function listAnnouncementHistory(limit = 30) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(announcementHistory).orderBy(desc(announcementHistory.createdAt)).limit(Math.min(Math.max(limit, 1), 100));
}

export async function deleteAnnouncement(id: number) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.delete(announcements).where(eq(announcements.id, id));
}

export async function listPublishedCommunityPosts() {
  const db = await getDb();
  if (!db) return [];
  const posts = await db.select().from(communityPosts).where(eq(communityPosts.status, "published")).orderBy(desc(communityPosts.createdAt));
  return Promise.all(posts.map(async post => {
    const { ipHash: _ipHash, authorTokenHash: _authorTokenHash, ...publicPost } = post;
    const reactions = await db.select({ emoji: communityReactions.emoji }).from(communityReactions).where(eq(communityReactions.postId, post.id));
    return { ...publicPost, reactions: reactions.reduce<Record<string, number>>((counts, reaction) => ({ ...counts, [reaction.emoji]: (counts[reaction.emoji] ?? 0) + 1 }), {}) };
  }));
}

export async function listAllCommunityPosts() {
  const db = await getDb();
  if (!db) return [];
  const posts = await db.select().from(communityPosts).orderBy(desc(communityPosts.createdAt));
  return posts.map(({ ipHash: _ipHash, authorTokenHash: _authorTokenHash, ...post }) => post);
}

export async function createCommunityPost(post: InsertCommunityPost) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const result = await db.insert(communityPosts).values(post);
  return Number(result[0].insertId);
}

export async function getCommunityPostAuthorTokenHash(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select({ authorTokenHash: communityPosts.authorTokenHash }).from(communityPosts).where(eq(communityPosts.id, id)).limit(1);
  return result[0]?.authorTokenHash || null;
}

export async function updateCommunityPost(id: number, post: Partial<InsertCommunityPost>) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.update(communityPosts).set(post).where(eq(communityPosts.id, id));
}

export async function deleteCommunityPost(id: number) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.delete(communityReactions).where(eq(communityReactions.postId, id));
  await db.delete(communityPosts).where(eq(communityPosts.id, id));
}

export async function getCommunityPostIpHash(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select({ ipHash: communityPosts.ipHash }).from(communityPosts).where(eq(communityPosts.id, id)).limit(1);
  return result[0]?.ipHash || null;
}

export async function isCommunityIpBanned(ipHash: string) {
  const db = await getDb();
  if (!db) return false;
  return Boolean((await db.select({ id: communityBannedIps.id }).from(communityBannedIps).where(and(eq(communityBannedIps.ipHash, ipHash), or(isNull(communityBannedIps.expiresAt), gt(communityBannedIps.expiresAt, new Date())))).limit(1))[0]);
}

export async function banCommunityIp(ipHash: string, reason?: string | null, durationMinutes?: number | null) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const expiresAt = durationMinutes ? new Date(Date.now() + durationMinutes * 60_000) : null;
  await db.insert(communityBannedIps).values({ ipHash, reason: reason || null, expiresAt }).onDuplicateKeyUpdate({ set: { reason: reason || null, expiresAt } });
}

export async function addCommunityReaction(postId: number, emoji: string, ipHash: string) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const post = await db.select({ id: communityPosts.id }).from(communityPosts).where(and(eq(communityPosts.id, postId), eq(communityPosts.status, "published"))).limit(1);
  if (!post[0]) return false;
  const existing = await db.select({ id: communityReactions.id }).from(communityReactions).where(and(eq(communityReactions.postId, postId), eq(communityReactions.emoji, emoji), eq(communityReactions.ipHash, ipHash))).limit(1);
  if (existing[0]) return false;
  await db.insert(communityReactions).values({ postId, emoji, ipHash });
  return true;
}


const defaultCollectionConfig = { cards: [{ name: "Spargu · Dragon céleste", rank: "B", imageUrl: "/manus-storage/spargu-b_23e8aabf.png", imageKey: null, goalMinutes: 60, position: 1, packIds: ["default"] }, { name: "Spargu le héros", rank: "S", imageUrl: "/manus-storage/spargu-hero_65e16c7a.png", imageKey: null, goalMinutes: 240, position: 2, packIds: ["default"] }], drops: [{ rank: "empty", label: "Aucune carte", rate: 65 }, { rank: "E", label: "Rang E", rate: 12.89 }, { rank: "D", label: "Rang D", rate: 10.31 }, { rank: "C", label: "Rang C", rate: 7.73 }, { rank: "B", label: "Rang B", rate: 2.58 }, { rank: "A", label: "Rang A", rate: 1.03 }, { rank: "S", label: "Rang S", rate: 0.46 }], packs: [{ id: "default", title: "Pack principal" }], tomes: [{ id: "tome-1", title: "Tome 1", description: "Première collection", slots: 8, cardKeys: [] as string[], completionReward: { name: "Carte récompense · Tome 1", rank: "unique" as const, imageUrl: "/manus-storage/tome-1-completion-reward_6b6eaddb.png", imageKey: "tome-1-completion-reward" } }] };
export async function getCollectionSettings() {
  const db = await getDb();
  if (!db) return defaultCollectionConfig;
  const rows = await db.select().from(collectionSettings).where(eq(collectionSettings.id, 1)).limit(1);
  if (!rows[0]) return defaultCollectionConfig;
  try {
    const cards = JSON.parse(rows[0].cardsJson);
    const raw = JSON.parse(rows[0].dropsJson);
    const tomes: RewardTome[] = Array.isArray(raw.tomes) ? raw.tomes : defaultCollectionConfig.tomes;
    return {
      cards: cards.map((card: Record<string, unknown>) => ({ ...card, packIds: Array.isArray(card.packIds) && card.packIds.length ? card.packIds : ["default"] })),
      drops: Array.isArray(raw.drops) ? raw.drops : raw,
      packs: Array.isArray(raw.packs) && raw.packs.length ? raw.packs : defaultCollectionConfig.packs,
      // This read-time upgrade never touches inventories or changes stable reward IDs.
      tomes: tomes.map(tome => ({ ...tome, completionReward: tome.completionReward ? { ...tome.completionReward, rank: "unique" as const } : tome.completionReward })),
    };
  } catch { return defaultCollectionConfig; }
}
export async function updateCollectionSettings(cards: unknown[], drops: unknown[], packs = defaultCollectionConfig.packs, tomes: RewardTome[] = defaultCollectionConfig.tomes) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const dropsPayload = {
    drops, packs,
    tomes: tomes.map(tome => ({ ...tome, completionReward: tome.completionReward ? { ...tome.completionReward, rank: "unique" as const } : tome.completionReward })),
  };
  await db.insert(collectionSettings).values({ id: 1, cardsJson: JSON.stringify(cards), dropsJson: JSON.stringify(dropsPayload) }).onDuplicateKeyUpdate({ set: { cardsJson: JSON.stringify(cards), dropsJson: JSON.stringify(dropsPayload) } });
}

export async function getTwitchChannelAuth() {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(twitchChannelAuth).where(eq(twitchChannelAuth.id, 1)).limit(1);
  return rows[0] ?? null;
}

export async function saveTwitchChannelAuth(input: { broadcasterUserId: string; broadcasterLogin: string; accessToken: string; refreshToken: string; expiresAt: Date }) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.insert(twitchChannelAuth).values({ id: 1, ...input }).onDuplicateKeyUpdate({ set: input });
}

export async function reserveTwitchLiveAnnouncement(input: { streamId: string; startedAt: Date }) {
  const db = await getDb();
  if (!db) return false;
  const existing = await db
    .select({ id: twitchLiveAnnouncements.id })
    .from(twitchLiveAnnouncements)
    .where(eq(twitchLiveAnnouncements.streamId, input.streamId))
    .limit(1);
  if (existing.length > 0) return false;

  try {
    await db.insert(twitchLiveAnnouncements).values(input);
    return true;
  } catch (error) {
    // Two public requests can detect the same live at the same time. The
    // unique streamId constraint makes the second reservation lose the race.
    const databaseError = error as { code?: string; errno?: number };
    if (databaseError.code === "ER_DUP_ENTRY" || databaseError.errno === 1062) return false;
    throw error;
  }
}

export async function completeTwitchLiveAnnouncement(streamId: string, announcementId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(twitchLiveAnnouncements).set({ announcementId }).where(eq(twitchLiveAnnouncements.streamId, streamId));
}

/** Only the automatic Twitch entries are removed; editorial highlights are untouched. */
export async function clearEndedTwitchHighlights(currentAnnouncementId?: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(announcements).set({ isFeatured: 0, isPinned: 0 }).where(and(
    eq(announcements.imageKey, "public/RejoinslelivesurTwitch_230d43e7.png"),
    sql`${announcements.title} LIKE '🔴 En direct sur Twitch · %'`,
    or(eq(announcements.isFeatured, 1), eq(announcements.isPinned, 1)),
    currentAnnouncementId === undefined ? sql`1 = 1` : sql`${announcements.id} <> ${currentAnnouncementId}`,
  ));
}

/** Reservation, announcement and stream link commit together, including across instances. */
export async function publishTwitchLiveAnnouncement(input: { streamId: string; startedAt: Date }, announcement: InsertAnnouncement) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const existing = await db.select().from(twitchLiveAnnouncements).where(eq(twitchLiveAnnouncements.streamId, input.streamId)).limit(1);
  if (existing.length) {
    // Recover legacy reservations left incomplete by the old multi-step writer.
    // Lock the tracking row so only one instance may repair a missing announcement.
    return db.transaction(async tx => {
      const [reserved] = await tx.select().from(twitchLiveAnnouncements).where(eq(twitchLiveAnnouncements.streamId, input.streamId)).limit(1).for("update");
      if (reserved.announcementId) {
        const linked = await tx.select({ id: announcements.id }).from(announcements).where(eq(announcements.id, reserved.announcementId)).limit(1);
        if (linked.length) return { created: false, announcementId: reserved.announcementId };
      }
      const result = await tx.insert(announcements).values(announcement);
      const announcementId = Number(result[0].insertId);
      await tx.update(twitchLiveAnnouncements).set({ announcementId }).where(eq(twitchLiveAnnouncements.streamId, input.streamId));
      return { created: true, announcementId };
    });
  }
  try {
    return await db.transaction(async tx => {
      await tx.insert(twitchLiveAnnouncements).values(input);
      const result = await tx.insert(announcements).values(announcement);
      const announcementId = Number(result[0].insertId);
      await tx.update(twitchLiveAnnouncements).set({ announcementId }).where(eq(twitchLiveAnnouncements.streamId, input.streamId));
      return { created: true, announcementId };
    });
  } catch (error) {
    // Drizzle can wrap the mysql2 error in cause. Never swallow unrelated errors.
    let cause: unknown = error;
    for (let depth = 0; cause && depth < 5; depth++) {
      const detail = cause as { code?: string; errno?: number; cause?: unknown };
      if (detail.code === "ER_DUP_ENTRY" || detail.errno === 1062) {
        const winner = await db.select().from(twitchLiveAnnouncements).where(eq(twitchLiveAnnouncements.streamId, input.streamId)).limit(1);
        return { created: false, announcementId: winner[0]?.announcementId ?? null };
      }
      cause = detail.cause;
    }
    throw error;
  }
}

export async function saveTwitchUserConnection(input: { twitchUserId: string; twitchLogin: string; accessToken: string; refreshToken: string; expiresAt: Date }) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.insert(twitchUserConnections).values(input).onDuplicateKeyUpdate({ set: { twitchLogin: input.twitchLogin, accessToken: input.accessToken, refreshToken: input.refreshToken, expiresAt: input.expiresAt } });
}

export async function getTwitchUserConnection(twitchUserId: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select({ twitchUserId: twitchUserConnections.twitchUserId, twitchLogin: twitchUserConnections.twitchLogin }).from(twitchUserConnections).where(eq(twitchUserConnections.twitchUserId, twitchUserId)).limit(1);
  return rows[0] ?? null;
}


export async function getTwitchUserCollection(twitchUserId: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(twitchUserCollections).where(eq(twitchUserCollections.twitchUserId, twitchUserId)).limit(1);
  return rows[0] ?? null;
}

export async function saveTwitchUserCollection(input: { twitchUserId: string; twitchLogin: string; inventory: Record<string, number> }) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  return db.transaction(async tx => {
    await tx.insert(twitchUserCollections).values({ twitchUserId: input.twitchUserId, twitchLogin: input.twitchLogin, inventoryJson: "{}" }).onDuplicateKeyUpdate({ set: { twitchLogin: input.twitchLogin } });
    const [row] = await tx.select().from(twitchUserCollections).where(eq(twitchUserCollections.twitchUserId, input.twitchUserId)).limit(1).for("update");
    const inventory = mergeCollectionInventories(parseCollectionInventory(row?.inventoryJson), input.inventory);
    await tx.update(twitchUserCollections).set({ inventoryJson: JSON.stringify(inventory) }).where(eq(twitchUserCollections.twitchUserId, input.twitchUserId));
    return inventory;
  });
}

function parseCollectionInventory(raw?: string): Record<string, number> {
  try { const value = JSON.parse(raw ?? "{}"); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; } catch { return {}; }
}

/** A tome reward is guaranteed and persisted once, separately from the daily random-pack allowance. */
export async function claimTwitchTomeReward(input: { twitchUserId: string; twitchLogin: string }) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const config = await getCollectionSettings() as { cards: CollectionCard[]; tomes: RewardTome[] };
  return db.transaction(async tx => {
    await tx.insert(twitchUserCollections).values({ twitchUserId: input.twitchUserId, twitchLogin: input.twitchLogin, inventoryJson: "{}" }).onDuplicateKeyUpdate({ set: { twitchLogin: input.twitchLogin } });
    const [row] = await tx.select().from(twitchUserCollections).where(eq(twitchUserCollections.twitchUserId, input.twitchUserId)).limit(1).for("update");
    const inventory = parseCollectionInventory(row?.inventoryJson);
    const pending = findPendingTomeReward(config.cards, config.tomes, inventory);
    if (!pending) return { claimed: false as const, inventory };
    inventory[pending.reward.id] = 1;
    await tx.update(twitchUserCollections).set({ inventoryJson: JSON.stringify(inventory) }).where(eq(twitchUserCollections.twitchUserId, input.twitchUserId));
    return { claimed: true as const, ...pending, inventory };
  });
}

export async function getTwitchUserPackStatus(twitchUserId: string, localDate: string) {
  const db = await getDb();
  if (!db) return { date: localDate, count: 0 };
  const saved = await getTwitchUserCollection(twitchUserId);
  if (!saved || saved.dailyPackDate !== localDate) return { date: localDate, count: 0 };
  return { date: localDate, count: Math.max(0, saved.dailyPackCount ?? 0) };
}

export async function claimTwitchUserPack(input: { twitchUserId: string; twitchLogin: string; localDate: string; limit: number }) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  const current = await getTwitchUserCollection(input.twitchUserId);
  const count = current?.dailyPackDate === input.localDate ? Math.max(0, current.dailyPackCount ?? 0) : 0;
  if (count >= input.limit) return { allowed: false as const, date: input.localDate, count };
  if (!current) {
    await db.insert(twitchUserCollections).values({ twitchUserId: input.twitchUserId, twitchLogin: input.twitchLogin, inventoryJson: "{}", dailyPackDate: input.localDate, dailyPackCount: 1 });
  } else {
    await db.update(twitchUserCollections).set({ twitchLogin: input.twitchLogin, dailyPackDate: input.localDate, dailyPackCount: count + 1 }).where(eq(twitchUserCollections.twitchUserId, input.twitchUserId));
  }
  return { allowed: true as const, date: input.localDate, count: count + 1 };
}

export async function listTwitchUserCollections() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ twitchUserId: twitchUserCollections.twitchUserId, twitchLogin: twitchUserCollections.twitchLogin, inventoryJson: twitchUserCollections.inventoryJson, updatedAt: twitchUserCollections.updatedAt }).from(twitchUserCollections).orderBy(desc(twitchUserCollections.updatedAt));
}
