import { and, eq, isNull, lte, or } from "drizzle-orm";
import { replays, replayLibraryEntries } from "../drizzle/schema";
import { getDb } from "./db";

export async function listReplayLibrary(twitchUserId: string) {
  const db = await getDb();
  if (!db) throw new Error("La bibliothèque est temporairement indisponible.");
  return db.select({ replayId: replayLibraryEntries.replayId, favorite: replayLibraryEntries.favorite, watchLater: replayLibraryEntries.watchLater }).from(replayLibraryEntries).where(eq(replayLibraryEntries.twitchUserId, twitchUserId));
}
export async function isReplayPublic(replayId: number) {
  const db = await getDb();
  if (!db) throw new Error("La bibliothèque est temporairement indisponible.");
  const rows = await db.select({ id: replays.id }).from(replays).where(and(eq(replays.id, replayId), eq(replays.status, "published"), or(isNull(replays.scheduledAt), lte(replays.scheduledAt, new Date())))).limit(1);
  return rows.length > 0;
}
export async function setReplayLibraryFlag(twitchUserId: string, replayId: number, field: "favorite" | "watchLater", value: boolean) {
  const db = await getDb();
  if (!db) throw new Error("La bibliothèque est temporairement indisponible.");
  // Updating one flag never overwrites the other, including concurrent requests/devices.
  await db.insert(replayLibraryEntries).values({ twitchUserId, replayId, [field]: value ? 1 : 0 }).onDuplicateKeyUpdate({ set: { [field]: value ? 1 : 0, updatedAt: new Date() } });
  const rows = await db.select({ replayId: replayLibraryEntries.replayId, favorite: replayLibraryEntries.favorite, watchLater: replayLibraryEntries.watchLater }).from(replayLibraryEntries).where(and(eq(replayLibraryEntries.twitchUserId, twitchUserId), eq(replayLibraryEntries.replayId, replayId))).limit(1);
  return rows[0];
}
