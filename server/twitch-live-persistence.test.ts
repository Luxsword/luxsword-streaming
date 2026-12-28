import { beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
const mocks = vi.hoisted(() => ({ rows: [] as unknown[][], inserts: [] as unknown[], conditions: [] as SQL[], select: vi.fn(), insert: vi.fn(), update: vi.fn(), transaction: vi.fn(), values: vi.fn(), set: vi.fn(), where: vi.fn() }));
vi.mock("drizzle-orm/mysql2", () => ({ drizzle: () => ({ select: mocks.select, insert: mocks.insert, update: mocks.update, transaction: mocks.transaction }) }));
import { listAllAnnouncements, listPublishedAnnouncements, listPublicHighlights, publishTwitchLiveAnnouncement } from "./db";
const input = { streamId: "stream-1", startedAt: new Date("2026-12-10T18:00:00Z") };
const announcement = { title: "Live", content: "Test", status: "published" as const, isFeatured: 1 };
const fakeDb = { select: mocks.select, insert: mocks.insert, update: mocks.update };
beforeEach(() => {
  vi.clearAllMocks(); mocks.rows = []; mocks.inserts = []; mocks.conditions = [];
  vi.stubEnv("DATABASE_URL", "mysql://mock:mock@localhost/mock");
  mocks.select.mockImplementation(() => {
    const rows = mocks.rows.shift() ?? [];
    const chain: Record<string, unknown> = {};
    for (const key of ["from", "where", "orderBy", "limit", "for"]) chain[key] = () => chain;
    chain.where = (condition: SQL) => { mocks.conditions.push(condition); return chain; };
    chain.then = (resolve: (rows: unknown[]) => unknown, reject: (error: unknown) => unknown) => Promise.resolve(rows).then(resolve, reject);
    return chain;
  });
  mocks.insert.mockReturnValue({ values: mocks.values });
  mocks.values.mockImplementation(() => {
    const result = mocks.inserts.shift() ?? [{ insertId: 42 }];
    return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
  });
  mocks.update.mockReturnValue({ set: mocks.set }); mocks.set.mockReturnValue({ where: mocks.where }); mocks.where.mockResolvedValue(undefined);
  mocks.transaction.mockImplementation(async callback => callback(fakeDb));
});
describe("persistance atomique des annonces Twitch", () => {
  it("écrit la réservation, l’annonce et le lien dans la même transaction", async () => {
    mocks.rows = [[]]; mocks.inserts = [[{ insertId: 1 }], [{ insertId: 42 }]];
    await expect(publishTwitchLiveAnnouncement(input, announcement)).resolves.toEqual({ created: true, announcementId: 42 });
    expect(mocks.transaction).toHaveBeenCalledTimes(1); expect(mocks.values).toHaveBeenCalledTimes(2);
    expect(mocks.set).toHaveBeenCalledWith({ announcementId: 42 });
  });
  it("ne recrée pas une annonce déjà liée à ce stream", async () => {
    mocks.rows = [[{ announcementId: 42 }], [{ announcementId: 42 }], [{ id: 42 }]];
    await expect(publishTwitchLiveAnnouncement(input, announcement)).resolves.toEqual({ created: false, announcementId: 42 });
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("répare une réservation héritée incomplète sous verrou sans dépendre de affectedRows", async () => {
    mocks.rows = [[{ announcementId: null }], [{ announcementId: null }]];
    await expect(publishTwitchLiveAnnouncement(input, announcement)).resolves.toEqual({ created: true, announcementId: 42 });
    expect(mocks.values).toHaveBeenCalledTimes(1); expect(mocks.set).toHaveBeenCalledWith({ announcementId: 42 });
  });
  it("traite une collision entre deux instances comme un live déjà annoncé", async () => {
    mocks.rows = [[], [{ announcementId: 99 }]];
    const error = Object.assign(new Error("duplicate"), { code: "ER_DUP_ENTRY", errno: 1062 });
    mocks.inserts = [error];
    await expect(publishTwitchLiveAnnouncement(input, announcement)).resolves.toEqual({ created: false, announcementId: 99 });
    expect(mocks.values).toHaveBeenCalledTimes(1);
  });
  it("reconnaît aussi une erreur MySQL encapsulée par Drizzle", async () => {
    mocks.rows = [[], [{ announcementId: 99 }]];
    mocks.inserts = [new Error("query failed", { cause: Object.assign(new Error("duplicate"), { errno: 1062 }) })];
    await expect(publishTwitchLiveAnnouncement(input, announcement)).resolves.toEqual({ created: false, announcementId: 99 });
  });
  it("n’avale pas une erreur de base de données sans rapport avec les doublons", async () => {
    mocks.rows = [[]]; mocks.inserts = [new Error("database unavailable")];
    await expect(publishTwitchLiveAnnouncement(input, announcement)).rejects.toThrow("database unavailable");
  });
});

describe("sélection À la une pendant les lives", () => {
  const replay = { id: 2, title: "Dernière vidéo", slug: "derniere-video", description: null, thumbnailUrl: "/video.webp", durationSeconds: 120, updatedAt: new Date("2026-12-10T20:00:00Z") };
  const live = { id: 999, title: "🔴 En direct sur Twitch · luxsword_", content: "Live", imageKey: "public/RejoinslelivesurTwitch_230d43e7.png", imageUrl: "/live.webp", updatedAt: new Date("2026-12-10T21:00:00Z") };
  it("garde la dernière vidéo et ne réserve plus de slot pour le live", async () => {
    mocks.rows = [[], [], [], [replay], [], []];
    const result = await listPublicHighlights();
    expect(result.map(item => [item.contentType, item.id])).toEqual([["replay", 2]]);
    expect(mocks.select).toHaveBeenCalledTimes(6);
    expect(result.every(item => !("priority" in item) && !("selectionTime" in item))).toBe(true);
  });
  it("compare les dates de tables différentes plutôt que leurs identifiants", async () => {
    mocks.rows = [[], [], [], [replay], [], [{ ...live, title: "Ancienne annonce", imageKey: null, updatedAt: new Date("2026-01-01") }]];
    expect(await listPublicHighlights()).toMatchObject([{ contentType: "replay", id: 2 }, { contentType: "announcement", title: "Ancienne annonce" }]);
  });
  it("ne montre pas deux fois une même épingle et mise en avant", async () => {
    mocks.rows = [[replay], [], [], [replay], [], []];
    expect(await listPublicHighlights()).toHaveLength(1);
  });
  it("exclut les archives live en SQL avant les limites des épingles et mises en avant", async () => {
    await listPublicHighlights();
    const dialect = new MySqlDialect();
    for (const index of [2, 5]) {
      const query = dialect.sqlToQuery(mocks.conditions[index]);
      expect(query.sql).toContain("NOT (COALESCE(");
      expect(query.sql).toContain("`announcements`.`imageKey`");
      expect(query.sql).toContain("`announcements`.`title` LIKE");
      expect(query.params).toContain(live.imageKey);
      expect(query.params).toContain("🔴 En direct sur Twitch · %");
    }
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("conserve une annonce éditoriale récente dans À la une", async () => {
    mocks.rows = [[], [], [], [replay], [], [{ ...live, title: "Nouvelle annonce", imageKey: null }]];
    expect(await listPublicHighlights()).toMatchObject([{ contentType: "announcement", title: "Nouvelle annonce" }, { contentType: "replay", id: 2 }]);
  });
  it("applique le même filtre à Annonces sans écrire ni supprimer les archives", async () => {
    const editorial = { ...live, title: "Annonce éditoriale", imageKey: null };
    mocks.rows = [[editorial]];
    expect(await listPublishedAnnouncements()).toEqual([editorial]);
    const query = new MySqlDialect().sqlToQuery(mocks.conditions[0]);
    expect(query.sql).toContain("NOT (COALESCE(");
    expect(query.params).toContain(live.imageKey);
    expect(query.params).toContain("🔴 En direct sur Twitch · %");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("garde l’archive live consultable dans l’administration", async () => {
    mocks.rows = [[live]];
    expect(await listAllAnnouncements()).toEqual([live]);
    expect(mocks.conditions).toHaveLength(0);
  });
});
