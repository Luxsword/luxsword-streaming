import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const publicRoot = resolve(process.cwd(), "client/public");
const llms = readFileSync(resolve(publicRoot, "llms.txt"), "utf8");
const catalog = JSON.parse(readFileSync(resolve(publicRoot, ".well-known/ai-catalog.json"), "utf8")) as {
  specVersion: string;
  host: { displayName: string; logoUrl: string };
  entries: Array<{ identifier: string; displayName: string; type: string; url: string; representativeQueries?: string[] }>;
};

describe("Découverte par les agents", () => {
  it("fournit un llms.txt Markdown avec un H1 et des liens", () => {
    expect(llms.startsWith("# Luxsword Streaming\n")).toBe(true);
    expect((llms.match(/https:\/\/luxsword-streaming\.com\//g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect(llms).toContain("[Rediffusions](https://luxsword-streaming.com/rediffusions)");
  });

  it("fournit un catalogue ARD JSON valide dans well-known", () => {
    expect(catalog.specVersion).toBe("1.0");
    expect(catalog.host.displayName).toBe("Luxsword Streaming");
    expect(catalog.host.logoUrl).toContain("lx-official-icon-google_59422d08.png");
    expect(catalog.entries).toHaveLength(1);
    expect(catalog.entries[0]).toMatchObject({
      identifier: "urn:air:luxsword-streaming:website:public-site",
      displayName: "Luxsword Streaming — plateforme publique",
      type: "text/html",
      url: "https://luxsword-streaming.com/",
    });
    expect(catalog.entries[0]?.representativeQueries?.length).toBeGreaterThanOrEqual(2);
  });
});
