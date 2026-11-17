import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("mise en page de l’accueil", () => {
  const source = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");

  it("affiche À la une avant les annonces", () => {
    expect(source.indexOf('id="une"')).toBeGreaterThanOrEqual(0);
    expect(source.indexOf('id="une"')).toBeLessThan(source.indexOf('id="annonces"'));
  });

  it("place toutes les chaînes colorées dans le hero près de Twitch", () => {
    const heroEnd = source.indexOf('</section>');
    const hero = source.slice(0, heroEnd);
    expect(hero).toContain('<SocialChannels');
    expect(hero).toContain('className="home-channel-grid"');
    expect(source).not.toContain('section id="chaines"');
  });

  it("limite l’accueil mobile à deux rediffusions et garde six sur ordinateur", () => {
    expect(source).toContain('sm:hidden');
    expect(source).toContain('latestReplays.slice(0, 2)');
    expect(source).toContain('latestReplays.slice(0, 6)');
    expect(source).toContain('home-channel-grid');
  });

  it("garde un aperçu compact de deux annonces avec un accès à toutes", () => {
    expect(source).toContain('announcements.slice(0, 2)');
    expect(source).toContain('compact');
    expect(source).toContain('Voir toutes les annonces ({announcements.length})');
  });

  it("permet de faire défiler le début puis le contenu complet de l’annonce", () => {
    expect(source).toContain("max-h-[30rem] overflow-y-auto");
    expect(source).toContain("h-auto aspect-auto object-contain");
    expect(source).toContain("whitespace-pre-wrap text-sm leading-6");
  });
});
