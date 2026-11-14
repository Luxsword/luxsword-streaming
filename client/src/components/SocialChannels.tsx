import { useState } from "react";
import { ArrowUpRight, Radio, X } from "lucide-react";
import { siDiscord, siTiktok, siTwitch, siYoutube } from "simple-icons";
import { officialChannels, type OfficialChannel } from "@shared/socialChannels";

const icons = { twitch: siTwitch, youtube: siYoutube, tiktok: siTiktok, discord: siDiscord } as const;
const glows = { twitch: "rgba(145,70,255,.24)", youtube: "rgba(255,0,0,.22)", tiktok: "rgba(37,244,238,.2)", discord: "rgba(88,101,242,.24)" } as const;

function BrandIcon({ channel }: { channel: OfficialChannel }) {
  const icon = icons[channel.id];
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-11 w-11 fill-current drop-shadow-[0_0_5px_currentColor]"><path d={icon.path} /></svg>;
}

export function SocialChannels({ variant = "cards", channels = officialChannels, className = "" }: { variant?: "cards" | "compact" | "rail"; channels?: readonly OfficialChannel[]; className?: string }) {
  const [isRailOpen, setIsRailOpen] = useState(false);

  if (variant === "compact") return <div className={`flex flex-wrap gap-2 ${className}`} aria-label="Chaînes officielles de Luxsword_">{channels.map(channel => <a key={channel.id} href={channel.href} target="_blank" rel="noreferrer" style={{ background: channel.background, boxShadow: `0 0 9px ${glows[channel.id]}, inset 0 0 10px rgba(255,255,255,.04)` }} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 font-mono text-[10px] uppercase tracking-[.1em] text-white transition hover:-translate-y-0.5 hover:brightness-110"><BrandIcon channel={channel} />{channel.label}<ArrowUpRight className="h-3.5 w-3.5" /></a>)}</div>;

  if (variant === "rail") return <aside aria-label="Liens officiels de Luxsword_" className="fixed bottom-5 right-5 z-30 flex flex-col items-end"><div id="luxsword-social-links" className={`mb-2 w-32 border border-white/25 bg-black/95 p-1.5 shadow-[-16px_16px_48px_rgba(0,0,0,.36)] backdrop-blur-md transition duration-200 ${isRailOpen ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`} aria-hidden={!isRailOpen}><p className="px-2 py-2 font-mono text-[9px] uppercase tracking-[.16em] text-zinc-400">Suivre</p><div className="grid gap-1">{channels.map(channel => <a key={channel.id} href={channel.href} target="_blank" rel="noreferrer" style={{ background: channel.background }} onClick={() => setIsRailOpen(false)} className="group flex min-h-11 items-center gap-2 px-2 text-white transition hover:-translate-x-1 hover:brightness-110"><BrandIcon channel={channel} /><span className="font-mono text-[9px] uppercase tracking-[.09em]">{channel.label}</span><ArrowUpRight className="ml-auto h-3 w-3 opacity-65 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" /></a>)}</div></div><button type="button" onClick={() => setIsRailOpen(open => !open)} aria-expanded={isRailOpen} aria-controls="luxsword-social-links" className="social-links-rail-button flex h-12 items-center gap-2 border border-white/35 bg-black/95 px-4 font-mono text-[10px] uppercase tracking-[.13em] text-white shadow-[0_12px_36px_rgba(0,0,0,.42)] backdrop-blur-md transition hover:border-white hover:bg-white hover:text-black active:scale-[.97]"><span>{isRailOpen ? "Fermer" : "Liens"}</span>{isRailOpen ? <X className="h-4 w-4" /> : <Radio className="h-4 w-4" />}</button></aside>;

  return <div className="grid gap-4 sm:grid-cols-2" aria-label="Chaînes officielles de Luxsword_">{channels.map(channel => <a key={channel.id} href={channel.href} target="_blank" rel="noreferrer" style={{ background: channel.background, boxShadow: `0 0 14px ${glows[channel.id]}, inset 0 0 16px rgba(255,255,255,.05)` }} className="group flex min-h-44 flex-col justify-between rounded-2xl p-6 text-white transition duration-200 hover:-translate-y-1 hover:brightness-110 hover:shadow-[0_0_26px_rgba(255,255,255,.16)]"><div className="flex items-start justify-between"><span className="grid h-16 w-16 place-items-center rounded-xl bg-black/20 ring-1 ring-white/25"><BrandIcon channel={channel} /></span><ArrowUpRight className="h-5 w-5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></div><div><p className="text-2xl font-extrabold tracking-[-.055em]">{channel.label}</p><p className="mt-1 font-mono text-[10px] uppercase tracking-[.12em] text-white/75">{channel.detail}</p></div></a>)}</div>;
}
