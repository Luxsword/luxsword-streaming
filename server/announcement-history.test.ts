import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("historique serveur des annonces", () => {
  it("déclare une table et des helpers de versions persistantes", () => {
    const schema = readFileSync(resolve(process.cwd(), "drizzle/schema.ts"), "utf8");
    const db = readFileSync(resolve(process.cwd(), "server/db.ts"), "utf8");
    const router = readFileSync(resolve(process.cwd(), "server/routers/content.ts"), "utf8");
    expect(schema).toContain('mysqlTable("announcementHistory"');
    expect(db).toContain("recordAnnouncementHistory");
    expect(db).toContain("listAnnouncementHistory");
    expect(router).toContain("history: adminProcedure");
    expect(router).toContain("recordHistory: adminProcedure");
  });

  it("relie l’interface d’administration à l’historique serveur", () => {
    const page = readFileSync(resolve(process.cwd(), "client/src/pages/AdminAnnouncements.tsx"), "utf8");
    const admin = readFileSync(resolve(process.cwd(), "client/src/pages/Admin.tsx"), "utf8");
    expect(page).toContain("trpc.announcements.history.useQuery");
    expect(page).toContain("trpc.announcements.recordHistory.useMutation");
    expect(page).toContain("recordHistory.mutateAsync(payload)");
    expect(admin).toContain('setLocation("/admin/stats")');
  });

  it("permet d’importer un ZIP de vidéos et de les ajouter comme médias lisibles", () => {
    const page = readFileSync(resolve(process.cwd(), "client/src/pages/AdminAnnouncements.tsx"), "utf8");
    expect(page).toContain('import JSZip from "jszip"');
    expect(page).toContain("extractAnnouncementVideos");
    expect(page).toContain("supportedVideoExtensions");
    expect(page).toContain('accept=".zip,application/zip"');
    expect(page).toContain("onVideoZip");
    expect(page).toContain('entry.async("blob")');
    expect(page).toContain("uploadAnnouncementVideo(video)");
  });

  it("permet de choisir une miniature depuis l’ordinateur pour chaque vidéo", () => {
    const page = readFileSync(resolve(process.cwd(), "client/src/pages/AdminAnnouncements.tsx"), "utf8");
    expect(page).toContain("uploadAnnouncementThumbnail");
    expect(page).toContain("onVideoThumbnail");
    expect(page).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(page).toContain('x-media-kind": "thumbnail"');
    expect(page).toContain("thumbnailUrl: uploaded.url");
    expect(page).toContain("Choisir une image");
  });

  it("affiche une miniature avant l’iframe pour les liens YouTube ou Twitch", () => {
    const player = readFileSync(resolve(process.cwd(), "client/src/components/AnnouncementVideo.tsx"), "utf8");
    expect(player).toContain("video.thumbnailUrl && !started");
    expect(player).toContain("getExternalEmbedUrl");
    expect(player).toContain("setStarted(true)");
    expect(player).toContain("poster={video.thumbnailUrl ?? undefined}");
  });
});
