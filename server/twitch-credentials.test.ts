import { describe, expect, it } from "vitest";

describe("Twitch credentials", () => {
  it("obtains a short-lived app token with the configured credentials", async () => {
    const clientId = process.env.TWITCH_CLIENT_ID;
    const clientSecret = process.env.TWITCH_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new Error("TWITCH_CLIENT_ID et TWITCH_CLIENT_SECRET sont requis");

    const response = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: "client_credentials" }),
    });
    expect(response.ok).toBe(true);
    const payload = await response.json() as { access_token?: string; token_type?: string; expires_in?: number };
    expect(payload.access_token).toEqual(expect.any(String));
    expect(payload.token_type?.toLowerCase()).toBe("bearer");
    expect(payload.expires_in).toEqual(expect.any(Number));
  }, 15000);
});
