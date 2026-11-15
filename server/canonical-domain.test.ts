import { describe, expect, it } from "vitest";
import { getCanonicalRedirect, OFFICIAL_SITE_HOST } from "./canonicalDomain";

describe("domaine officiel", () => {
  it("redirige l’ancien domaine vers l’adresse officielle en conservant le chemin", () => {
    expect(getCanonicalRedirect("redifsstream-kybswqud.manus.space", "/rediffusions?sort=recent")).toBe(`https://${OFFICIAL_SITE_HOST}/rediffusions?sort=recent`);
  });

  it("ne redirige pas l’adresse officielle ni l’aperçu local", () => {
    expect(getCanonicalRedirect(OFFICIAL_SITE_HOST, "/")).toBeNull();
    expect(getCanonicalRedirect("localhost:3000", "/")).toBeNull();
  });
});
