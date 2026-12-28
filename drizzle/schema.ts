import { int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const replays = mysqlTable("replays", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 180 }).notNull().unique(),
  title: varchar("title", { length: 180 }).notNull(),
  game: varchar("game", { length: 180 }),
  description: text("description"),
  thumbnailUrl: varchar("thumbnailUrl", { length: 2048 }),
  thumbnailKey: varchar("thumbnailKey", { length: 512 }),
  videoUrl: varchar("videoUrl", { length: 2048 }).notNull(),
  videoKey: varchar("videoKey", { length: 512 }),
  videoSources: text("videoSources"),
  durationSeconds: int("durationSeconds"),
  views: int("views").default(0).notNull(),
  collectionGoalCardKey: varchar("collectionGoalCardKey", { length: 2048 }),
  collectionGoalMinutes: int("collectionGoalMinutes"),
  collectionGoalsJson: text("collectionGoalsJson"),
  sortOrder: int("sortOrder").default(0).notNull(),
  status: mysqlEnum("status", ["draft", "published"]).default("draft").notNull(),
  isPinned: int("isPinned").default(0).notNull(),
  isFeatured: int("isFeatured").default(0).notNull(),
  scheduledAt: timestamp("scheduledAt"),
  publishedAt: timestamp("publishedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Replay = typeof replays.$inferSelect;
export type InsertReplay = typeof replays.$inferInsert;

export const replayLibraryEntries = mysqlTable("replayLibraryEntries", {
  id: int("id").autoincrement().primaryKey(),
  twitchUserId: varchar("twitchUserId", { length: 64 }).notNull(),
  replayId: int("replayId").notNull(),
  favorite: int("favorite").default(0).notNull(),
  watchLater: int("watchLater").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [uniqueIndex("replayLibrary_user_replay_unique").on(table.twitchUserId, table.replayId)]);

export const replayViewEvents = mysqlTable("replayViewEvents", {
  id: int("id").autoincrement().primaryKey(),
  replayId: int("replayId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const playlists = mysqlTable("playlists", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 180 }).notNull().unique(),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description"),
  thumbnailUrl: varchar("thumbnailUrl", { length: 2048 }),
  collectionGoalsJson: text("collectionGoalsJson"),
  sortOrder: int("sortOrder").default(0).notNull(),
  status: mysqlEnum("status", ["draft", "published"]).default("draft").notNull(),
  isPinned: int("isPinned").default(0).notNull(),
  isFeatured: int("isFeatured").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const playlistReplays = mysqlTable("playlistReplays", {
  id: int("id").autoincrement().primaryKey(),
  playlistId: int("playlistId").notNull(),
  replayId: int("replayId").notNull(),
  position: int("position").default(0).notNull(),
});

export const announcements = mysqlTable("announcements", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 180 }).notNull(),
  content: text("content").notNull(),
  imageUrl: varchar("imageUrl", { length: 2048 }),
  imageKey: varchar("imageKey", { length: 512 }),
  imageUrls: text("imageUrls"),
  videoUrls: text("videoUrls"),
  status: mysqlEnum("status", ["draft", "published"]).default("draft").notNull(),
  isPinned: int("isPinned").default(0).notNull(),
  isFeatured: int("isFeatured").default(0).notNull(),
  isActive: int("isActive").default(1).notNull(),
  scheduledAt: timestamp("scheduledAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Playlist = typeof playlists.$inferSelect;
export type InsertPlaylist = typeof playlists.$inferInsert;
export type Announcement = typeof announcements.$inferSelect;
export type InsertAnnouncement = typeof announcements.$inferInsert;

export const announcementHistory = mysqlTable("announcementHistory", {
  id: int("id").autoincrement().primaryKey(),
  adminOpenId: varchar("adminOpenId", { length: 64 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  content: text("content").notNull(),
  imagesJson: text("imagesJson"),
  videosJson: text("videosJson"),
  status: mysqlEnum("status", ["draft", "published"]).notNull(),
  isPinned: int("isPinned").default(0).notNull(),
  isFeatured: int("isFeatured").default(0).notNull(),
  isActive: int("isActive").default(1).notNull(),
  scheduledAt: timestamp("scheduledAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AnnouncementHistory = typeof announcementHistory.$inferSelect;

export const communityPosts = mysqlTable("communityPosts", {
  id: int("id").autoincrement().primaryKey(),
  authorId: int("authorId").notNull(),
  authorName: varchar("authorName", { length: 180 }).notNull(),
  ipHash: varchar("ipHash", { length: 64 }).default("").notNull(),
  authorTokenHash: varchar("authorTokenHash", { length: 64 }),
  imageUrl: varchar("imageUrl", { length: 2048 }).notNull(),
  imageKey: varchar("imageKey", { length: 512 }).notNull(),
  caption: varchar("caption", { length: 500 }),
  status: mysqlEnum("status", ["pending", "published", "rejected"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CommunityPost = typeof communityPosts.$inferSelect;
export type InsertCommunityPost = typeof communityPosts.$inferInsert;

export const communityBannedIps = mysqlTable("communityBannedIps", {
  id: int("id").autoincrement().primaryKey(),
  ipHash: varchar("ipHash", { length: 64 }).notNull().unique(),
  reason: varchar("reason", { length: 500 }),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const communityReactions = mysqlTable("communityReactions", {
  id: int("id").autoincrement().primaryKey(),
  postId: int("postId").notNull(),
  emoji: varchar("emoji", { length: 16 }).notNull(),
  ipHash: varchar("ipHash", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CommunityBannedIp = typeof communityBannedIps.$inferSelect;
export type CommunityReaction = typeof communityReactions.$inferSelect;

export const collectionSettings = mysqlTable("collectionSettings", {
  id: int("id").primaryKey(),
  cardsJson: text("cardsJson").notNull(),
  dropsJson: text("dropsJson").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const twitchChannelAuth = mysqlTable("twitchChannelAuth", {
  id: int("id").primaryKey(),
  broadcasterUserId: varchar("broadcasterUserId", { length: 64 }).notNull(),
  broadcasterLogin: varchar("broadcasterLogin", { length: 120 }).notNull(),
  accessToken: text("accessToken").notNull(),
  refreshToken: text("refreshToken").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const twitchLiveAnnouncements = mysqlTable("twitchLiveAnnouncements", {
  id: int("id").autoincrement().primaryKey(),
  streamId: varchar("streamId", { length: 80 }).notNull().unique(),
  announcementId: int("announcementId"),
  startedAt: timestamp("startedAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const twitchUserConnections = mysqlTable("twitchUserConnections", {
  id: int("id").autoincrement().primaryKey(),
  twitchUserId: varchar("twitchUserId", { length: 64 }).notNull().unique(),
  twitchLogin: varchar("twitchLogin", { length: 120 }).notNull(),
  accessToken: text("accessToken").notNull(),
  refreshToken: text("refreshToken").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const twitchUserCollections = mysqlTable("twitchUserCollections", {
  id: int("id").autoincrement().primaryKey(),
  twitchUserId: varchar("twitchUserId", { length: 64 }).notNull().unique(),
  twitchLogin: varchar("twitchLogin", { length: 120 }).notNull(),
  inventoryJson: text("inventoryJson").notNull(),
  dailyPackDate: varchar("dailyPackDate", { length: 10 }).default("").notNull(),
  dailyPackCount: int("dailyPackCount").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const adminPasskeys = mysqlTable("adminPasskeys", {
  id: int("id").autoincrement().primaryKey(),
  label: varchar("label", { length: 120 }).default("Appareil administrateur").notNull(),
  credentialId: varchar("credentialId", { length: 512 }).notNull().unique(),
  publicKey: text("publicKey").notNull(),
  counter: int("counter").default(0).notNull(),
  transports: text("transports"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const adminSecurityState = mysqlTable("adminSecurityState", {
  id: int("id").primaryKey(),
  sessionsRevokedAt: timestamp("sessionsRevokedAt"),
});

export const adminLoginEvents = mysqlTable("adminLoginEvents", {
  id: int("id").autoincrement().primaryKey(),
  method: varchar("method", { length: 32 }).notNull(),
  label: varchar("label", { length: 120 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const packOpeningEvents = mysqlTable("packOpeningEvents", {
  id: int("id").autoincrement().primaryKey(),
  twitchUserId: varchar("twitchUserId", { length: 64 }).notNull(),
  twitchLogin: varchar("twitchLogin", { length: 120 }).notNull(),
  localDate: varchar("localDate", { length: 10 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
