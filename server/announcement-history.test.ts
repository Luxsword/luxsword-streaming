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
});
