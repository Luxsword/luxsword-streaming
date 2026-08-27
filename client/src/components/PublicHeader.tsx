import { FormEvent, useState } from "react";
import { Link, useLocation } from "wouter";
import { Search, Settings2 } from "lucide-react";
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

  return <><MobileTabsMenu /><header className="public-site-header sticky top-0 z-40 border-b border-white/10 bg-black/90 shadow-[0_12px_36px_rgba(0,0,0,.24)] backdrop-blur-md"><div className="container flex h-[74px] items-center justify-between gap-3"><Link href="/" className="flex shrink-0 items-center gap-2.5 font-mono text-sm font-medium tracking-[-.05em]"><span className="grid h-8 w-8 place-items-center bg-black p-1"><img src="/manus-storage/luxsword-logo-inverse_82f1b3b2.png" alt="Logo Luxsword_ Streaming" className="h-full w-full object-contain" /></span><img src="/manus-storage/luxsword-profile_65b0d7fc.jpg" alt="Photo de profil de Luxsword_" className="h-8 w-8 rounded-full border border-white/50 object-cover" /><span className="hidden xl:inline">LUXSWORD_ STREAMING</span></Link><div className="public-header-actions flex items-center justify-end gap-3"><nav className="hidden items-center gap-3 lg:flex" aria-label="Navigation principale">{publicNavigation.map(item => <Link key={item.id} href={item.href} className={`font-mono text-[10px] uppercase tracking-[.1em] transition ${currentPath === item.href ? "text-white" : "text-muted-foreground hover:text-white"}`}>{item.label}</Link>)}</nav><form onSubmit={submit} className="hidden h-9 items-center border border-white/15 bg-black/30 px-2 sm:flex"><Search className="mr-2 h-3.5 w-3.5 text-muted-foreground" /><input aria-label="Rechercher sur le site" value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher" className="w-24 bg-transparent font-mono text-[10px] uppercase tracking-[.08em] text-white outline-none placeholder:text-zinc-600 xl:w-32" /><button type="submit" aria-label="Lancer la recherche" className="sr-only">Rechercher</button></form><Link href="/recherche" className="inline-flex h-9 w-9 items-center justify-center border border-white/15 text-muted-foreground transition hover:border-white hover:text-white sm:hidden" aria-label="Rechercher"><Search className="h-4 w-4" /></Link>{user?.role === "admin" && <Link href="/admin" className="inline-flex h-9 items-center gap-2 border border-white/15 px-3 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black"><Settings2 className="h-3.5 w-3.5" /><span className="hidden xl:inline">Admin</span></Link>}</div></div></header><SocialChannels variant="rail" /></>;
}
