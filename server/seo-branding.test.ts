import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const manifest = readFileSync(resolve(process.cwd(), "client/public/manifest.webmanifest"), "utf8");

describe("Identité SEO Luxsword Streaming", () => {
  it("déclare le nom officiel sans underscore", () => {
    expect(html).toContain("<title>Luxsword Streaming</title>");
    expect(html).toContain('property="og:site_name" content="Luxsword Streaming"');
    expect(html).toContain('"@type":"WebSite"');
    expect(html).not.toContain("Luxsword_ Streaming");
    expect(manifest).toContain('"name": "Luxsword Streaming"');
    expect(manifest).toContain('"short_name": "Luxsword Streaming"');
    expect(manifest).not.toContain("Luxsword_ Streaming");
  });

  it("déclare le logo officiel dans les métadonnées et le schéma Organization", () => {
    const logo = "/manus-storage/lx-official-icon-google_59422d08.png";
    expect(html).toContain(`property="og:image" content="https://luxsword-streaming.com${logo}"`);
    expect(html).toContain(`name="twitter:image" content="https://luxsword-streaming.com${logo}"`);
    expect(html).toContain(`\"logo\":{\"@type\":\"ImageObject\",\"url\":\"https://luxsword-streaming.com${logo}\"`);
    expect(html).toContain('rel="icon" type="image/png"');
  });
});
