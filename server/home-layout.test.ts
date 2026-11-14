import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("mise en page de l’accueil", () => {
  const source = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");

  it("affiche À la une avant les annonces", () => {
    expect(source.indexOf('section id="une"')).toBeGreaterThanOrEqual(0);
    expect(source.indexOf('section id="une"')).toBeLessThan(source.indexOf('section id="annonces"'));
  });

  it("place toutes les chaînes colorées dans le hero près de Twitch", () => {
    const heroEnd = source.indexOf('</section>');
    const hero = source.slice(0, heroEnd);
    expect(hero).toContain('<SocialChannels variant="compact" />');
    expect(source).not.toContain('section id="chaines"');
  });
});
