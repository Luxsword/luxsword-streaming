import { ArrowUpRight } from "lucide-react";
import { siDiscord, siTiktok, siTwitch, siYoutube } from "simple-icons";
import { officialChannels, type OfficialChannel } from "@shared/socialChannels";

const icons = { twitch: siTwitch, youtube: siYoutube, tiktok: siTiktok, discord: siDiscord } as const;

function BrandIcon({ channel }: { channel: OfficialChannel }) {
  const icon = icons[channel.id];
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current"><path d={icon.path} /></svg>;
}

export function SocialChannels({ variant = "cards", channels = officialChannels }: { variant?: "cards" | "compact" | "rail"; channels?: readonly OfficialChannel[] }) {
  if (variant === "compact") return <div className="flex flex-wrap gap-2" aria-label="Chaînes officielles de Luxsword_">{channels.map(channel => <a key={channel.id} href={channel.href} target="_blank" rel="noreferrer" style={{ background: channel.background }} className="inline-flex items-center gap-2 px-3 py-2 font-mono text-[10px] uppercase tracking-[.1em] text-white transition hover:-translate-y-0.5 hover:brightness-110"><BrandIcon channel={channel} />{channel.label}<ArrowUpRight className="h-3.5 w-3.5" /></a>)}</div>;

  if (variant === "rail") return <aside aria-label="Liens officiels de Luxsword_" className="fixed right-0 top-1/2 z-30 hidden w-32 -translate-y-1/2 border border-r-0 border-white/25 bg-black/95 p-1.5 shadow-[-16px_16px_48px_rgba(0,0,0,.36)] backdrop-blur-md xl:block"><p className="px-2 py-2 font-mono text-[9px] uppercase tracking-[.16em] text-zinc-400">Suivre</p><div className="grid gap-1">{channels.map(channel => <a key={channel.id} href={channel.href} target="_blank" rel="noreferrer" style={{ background: channel.background }} className="group flex min-h-11 items-center gap-2 px-2 text-white transition hover:-translate-x-1 hover:brightness-110"><BrandIcon channel={channel} /><span className="font-mono text-[9px] uppercase tracking-[.09em]">{channel.label}</span><ArrowUpRight className="ml-auto h-3 w-3 opacity-65 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" /></a>)}</div></aside>;

  return <div className="grid gap-3 sm:grid-cols-2" aria-label="Chaînes officielles de Luxsword_">{channels.map(channel => <a key={channel.id} href={channel.href} target="_blank" rel="noreferrer" style={{ background: channel.background }} className="group flex min-h-36 flex-col justify-between p-5 text-white transition hover:-translate-y-1 hover:brightness-110"><div className="flex items-start justify-between"><BrandIcon channel={channel} /><ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></div><div><p className="text-2xl font-extrabold tracking-[-.055em]">{channel.label}</p><p className="mt-1 font-mono text-[10px] uppercase tracking-[.12em] text-white/75">{channel.detail}</p></div></a>)}</div>;
}
