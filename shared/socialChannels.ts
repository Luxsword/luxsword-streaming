export const officialChannels = [
  { id: "twitch", label: "Twitch", detail: "Lives en direct", href: "https://www.twitch.tv/luxsword_", background: "#9146FF" },
  { id: "youtube", label: "YouTube", detail: "Vidéos & rediffusions", href: "https://www.youtube.com/@Luxsword_06", background: "#FF0000" },
  { id: "tiktok", label: "TikTok", detail: "Clips & moments", href: "https://www.tiktok.com/@luxsword_", background: "linear-gradient(135deg, #25F4EE 0%, #121212 44%, #FE2C55 100%)" },
  { id: "discord", label: "Discord", detail: "Communauté officielle", href: "https://discord.gg/swuTp5vdwy", background: "#5865F2" },
] as const;

export type OfficialChannel = (typeof officialChannels)[number];
