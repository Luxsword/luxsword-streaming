import { FormEvent, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, Search, Settings2 } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { publicNavigation } from "@shared/publicNavigation";
import MobileTabsMenu from "@/components/MobileTabsMenu";
import { SocialChannels } from "@/components/SocialChannels";

export default function PublicHeader() {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const currentPath = location.split("?")[0];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    setLocation(term ? `/recherche?q=${encodeURIComponent(term)}` : "/recherche");
  };

  return <><header className="public-site-header sticky top-0 z-40 border-b border-white/10 bg-black/90 shadow-[0_12px_36px_rgba(0,0,0,.24)] backdrop-blur-md"><div className="container flex h-[74px] items-center gap-3 sm:justify-between sm:pr-4">{currentPath !== "/" && <button type="button" onClick={() => { if (window.history.length > 1) window.history.back(); else setLocation("/"); }} className="grid h-10 w-10 shrink-0 place-items-center border border-white/25 text-white sm:hidden" aria-label="Retour"><ArrowLeft className="h-4 w-4" /></button>}<Link href="/" className="flex shrink-0 items-center gap-2.5 font-mono text-sm font-medium tracking-[-.05em]"><span className="grid h-8 w-8 place-items-center bg-black p-1"><img src="/manus-storage/lx-official-transparent_61ce594e.webp" alt="Logo Luxsword_ Streaming" className="h-full w-full object-contain" /></span><img src="/manus-storage/luxsword-profile_99c6f16a.webp" alt="Photo de profil de Luxsword_" className="h-8 w-8 rounded-full border border-white/50 object-cover" /><span className="hidden xl:inline">LUXSWORD_ STREAMING</span></Link><div className="relative min-w-0 flex-1 sm:hidden"><form onSubmit={submit} className="flex h-10 w-full min-w-0 items-center border border-white/35 bg-white/[.055] px-3 pr-14 shadow-[0_0_0_1px_rgba(255,255,255,.035)]"><Search className="mr-2 h-4 w-4 shrink-0 text-zinc-300" /><input aria-label="Rechercher sur le site" value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher" className="min-w-0 flex-1 bg-transparent font-mono text-[10px] uppercase tracking-[.07em] text-white outline-none placeholder:text-zinc-400" /><button type="submit" aria-label="Lancer la recherche" className="sr-only">Rechercher</button></form><MobileTabsMenu embedded /></div><div className="public-header-actions hidden items-center justify-end gap-3 sm:flex"><nav className="hidden items-center gap-3 lg:flex" aria-label="Navigation principale">{publicNavigation.map(item => <Link key={item.id} href={item.href} aria-current={currentPath === item.href ? "page" : undefined} className={`font-mono text-[10px] uppercase tracking-[.1em] transition ${currentPath === item.href ? "text-white" : "text-muted-foreground hover:text-white"}`}>{item.label}</Link>)}</nav><form onSubmit={submit} className="flex h-9 items-center border border-white/15 bg-black/30 px-2"><Search className="mr-2 h-3.5 w-3.5 text-muted-foreground" /><input aria-label="Rechercher sur le site" value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher" className="w-24 bg-transparent font-mono text-[10px] uppercase tracking-[.08em] text-white outline-none placeholder:text-zinc-600 xl:w-32" /><button type="submit" aria-label="Lancer la recherche" className="sr-only">Rechercher</button></form>{user?.isOwner && <Link href="/admin" className="inline-flex h-9 items-center gap-2 border border-white/15 px-3 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black"><Settings2 className="h-3.5 w-3.5" /><span className="hidden xl:inline">Admin</span></Link>}</div></div></header><SocialChannels variant="rail" /></>;
}
