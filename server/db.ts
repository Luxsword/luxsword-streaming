import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertReplay, InsertUser, replays, users } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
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
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function listPublishedReplays() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(replays)
    .where(eq(replays.status, "published"))
    .orderBy(desc(replays.publishedAt), desc(replays.createdAt));
}

export async function getPublishedReplayBySlug(slug: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(replays)
    .where(eq(replays.slug, slug))
    .limit(1);
  const replay = result[0];
  return replay?.status === "published" ? replay : undefined;
}

export async function listAllReplays() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(replays).orderBy(desc(replays.updatedAt));
}

export async function createReplay(replay: InsertReplay) {
  const db = await getDb();
  if (!db) throw new Error("La base de données est indisponible.");
  await db.insert(replays).values(replay);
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
