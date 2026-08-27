import { ArrowUpRight } from "lucide-react";
import { siDiscord, siTiktok, siTwitch, siYoutube } from "simple-icons";
import { officialChannels, type OfficialChannel } from "@shared/socialChannels";

const icons = { twitch: siTwitch, youtube: siYoutube, tiktok: siTiktok, discord: siDiscord } as const;

function BrandIcon({ channel }: { channel: OfficialChannel }) {
  const icon = icons[channel.id];
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current"><path d={icon.path} /></svg>;
}

export function SocialChannels({ variant = "cards", channels = officialChannels }: { variant?: "cards" | "compact"; channels?: readonly OfficialChannel[] }) {
  if (variant === "compact") return <div className="flex flex-wrap gap-2" aria-label="Chaînes officielles de Luxsword_">{channels.map(channel => <a key={channel.id} href={channel.href} target="_blank" rel="noreferrer" style={{ background: channel.background }} className="inline-flex items-center gap-2 px-3 py-2 font-mono text-[10px] uppercase tracking-[.1em] text-white transition hover:-translate-y-0.5 hover:brightness-110"><BrandIcon channel={channel} />{channel.label}<ArrowUpRight className="h-3.5 w-3.5" /></a>)}</div>;

  return <div className="grid gap-3 sm:grid-cols-2" aria-label="Chaînes officielles de Luxsword_">{channels.map(channel => <a key={channel.id} href={channel.href} target="_blank" rel="noreferrer" style={{ background: channel.background }} className="group flex min-h-36 flex-col justify-between p-5 text-white transition hover:-translate-y-1 hover:brightness-110"><div className="flex items-start justify-between"><BrandIcon channel={channel} /><ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></div><div><p className="text-2xl font-extrabold tracking-[-.055em]">{channel.label}</p><p className="mt-1 font-mono text-[10px] uppercase tracking-[.12em] text-white/75">{channel.detail}</p></div></a>)}</div>;
}
