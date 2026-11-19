import { describe, expect, it } from "vitest";
import { getCanonicalPageUrl, getCanonicalRedirect, OFFICIAL_SITE_HOST } from "./canonicalDomain";

describe("domaine officiel", () => {
  it("redirige l’ancien domaine vers l’adresse officielle en conservant le chemin", () => {
    expect(getCanonicalRedirect("redifsstream-kybswqud.manus.space", "/rediffusions?sort=recent")).toBe(`https://${OFFICIAL_SITE_HOST}/rediffusions?sort=recent`);
  });

  it("ne redirige pas l’adresse officielle ni l’aperçu local", () => {
    expect(getCanonicalRedirect(OFFICIAL_SITE_HOST, "/")).toBeNull();
    expect(getCanonicalRedirect("localhost:3000", "/")).toBeNull();
  });

  it("construit une canonical unique pour chaque route sans conserver les paramètres", () => {
    expect(getCanonicalPageUrl("/rediffusions?sort=recent")).toBe(`https://${OFFICIAL_SITE_HOST}/rediffusions`);
    expect(getCanonicalPageUrl("/watch/dragon-ball/?utm_source=google")).toBe(`https://${OFFICIAL_SITE_HOST}/watch/dragon-ball`);
    expect(getCanonicalPageUrl("/")).toBe(`https://${OFFICIAL_SITE_HOST}/`);
  });
});
