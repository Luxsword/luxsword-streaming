import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Bell, CirclePlay, Clock3, ListVideo, Radio, Search, Sparkles } from "lucide-react";
import PublicHeader from "@/components/PublicHeader";
import { SocialChannels } from "@/components/SocialChannels";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { matchesSearch } from "@shared/search";
import { officialChannels } from "@shared/socialChannels";
import { formatReplayDate, getAnnouncementImages } from "@shared/replays";
import { formatReplayDuration } from "@shared/replayDisplay";

type ReplayCardData = { id: number; slug: string; title: string; thumbnailUrl: string | null; description: string | null; durationSeconds: number | null; publishedAt: Date | null; createdAt: Date };
type PlaylistCardData = { id: number; slug: string; title: string; description: string | null; thumbnailUrl: string | null; isFeatured: number; replayIds?: number[] };

function PublicPage({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="container pb-20 pt-10 sm:pt-14"><div className="grid-fade pointer-events-none absolute inset-x-0 top-[73px] h-64 opacity-50" /><div className="relative border-b border-white/10 pb-8"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">{eyebrow}</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-6xl">{title}</h1><p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">{description}</p></div>{children}</main></div>;
}

function ReplayGrid({ replays }: { replays: ReplayCardData[] }) {
  return replays.length ? <div className="mt-9 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{replays.map(replay => { const duration = formatReplayDuration(replay.durationSeconds); return <Link key={replay.id} href={`/watch/${replay.slug}`} className="group block"><article><div className="relative aspect-video overflow-hidden border border-white/10 bg-zinc-900">{replay.thumbnailUrl ? <img src={replay.thumbnailUrl} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" /> : <div className="h-full w-full bg-[radial-gradient(circle_at_30%_45%,#717171_0%,#202020_28%,#080808_68%)]" />}<div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" /><div className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-black/30"><CirclePlay className="h-4 w-4" /></div>{duration && <span className="absolute bottom-3 right-3 flex items-center gap-1 bg-black/65 px-2 py-1 font-mono text-[9px] uppercase tracking-[.1em] text-white"><Clock3 className="h-3 w-3" />{duration}</span>}</div><h2 className="mt-4 text-lg font-bold leading-5 tracking-[-.045em] transition group-hover:text-zinc-300">{replay.title}</h2><p className="mt-2 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">{formatReplayDate(replay.publishedAt ?? replay.createdAt)}</p></article></Link>; })}</div> : <div className="mt-9 border border-dashed border-white/20 py-14 text-center font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">Aucun résultat pour le moment.</div>;
}

function PlaylistGrid({ playlists }: { playlists: PlaylistCardData[] }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{playlists.map((playlist, index) => <Link key={playlist.id} href={`/playlist/${playlist.slug}`} className="group relative min-h-64 overflow-hidden border border-white/20 bg-black p-6 transition hover:-translate-y-1 hover:border-white/70">{playlist.thumbnailUrl ? <img src={playlist.thumbnailUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-[1.04] group-hover:opacity-100" /> : <div className={`absolute inset-0 bg-[radial-gradient(circle_at_${30 + index * 12}%_35%,#7c3aed_0%,#1d4ed8_34%,#09090b_78%)]`} />}<div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" /><div className="relative flex h-full flex-col justify-between"><p className="font-mono text-[10px] uppercase tracking-[.14em] text-white">{playlist.isFeatured ? "À la une" : "Collection"}</p><div><h2 className="text-2xl font-extrabold tracking-[-.055em]">{playlist.title}</h2><p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-200">{playlist.description}</p><p className="mt-4 inline-flex items-center gap-1.5 border border-white/35 bg-black/35 px-2 py-1 font-mono text-[9px] uppercase tracking-[.12em] text-white"><ListVideo className="h-3 w-3" />{playlist.replayIds?.length ?? 0} vidéo{(playlist.replayIds?.length ?? 0) > 1 ? "s" : ""}</p></div></div></Link>)}</div>;
}

export function FeaturedPage() {
  const replaysQuery = trpc.replays.listFeatured.useQuery();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  const featuredPlaylists = (playlistsQuery.data ?? []).filter(playlist => playlist.isFeatured);
  return <PublicPage eyebrow="Sélection" title="À la une" description="Les rediffusions et collections mises en avant par Luxsword_."><section className="pt-9"><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground"><Sparkles className="h-3.5 w-3.5 text-white" />Rediffusions sélectionnées</p><ReplayGrid replays={replaysQuery.data ?? []} /></section>{featuredPlaylists.length ? <section className="mt-14 border-t border-white/10 pt-9"><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground"><ListVideo className="h-3.5 w-3.5 text-white" />Collections sélectionnées</p><div className="mt-6"><PlaylistGrid playlists={featuredPlaylists} /></div></section> : null}</PublicPage>;
}

export function AnnouncementsPage() {
  const announcementsQuery = trpc.announcements.listPublished.useQuery();
  const announcements = announcementsQuery.data ?? [];
  return <PublicPage eyebrow="Fil d’information" title="Annonces" description="Toutes les nouvelles, informations et publications de Luxsword_."><section className="mt-9 grid gap-5 lg:grid-cols-2">{announcements.length ? announcements.map(announcement => { const images = getAnnouncementImages(announcement.imageUrl, announcement.imageUrls); return <article key={announcement.id} className={`overflow-hidden border ${announcement.isPinned ? "border-white/35 bg-white/[.06]" : "border-white/10 bg-black/20"}`}>{images.length ? <div className={`grid gap-px bg-black ${images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>{images.map((image, index) => <img key={`${image.url}-${index}`} src={image.url} alt="" className={`${images.length === 1 ? "aspect-[16/7]" : "aspect-square"} w-full object-cover`} />)}</div> : null}<div className="relative p-6"><span className={`absolute bottom-0 left-0 top-0 w-0.5 ${announcement.isPinned ? "bg-white" : "bg-white/25"}`} /><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground"><Bell className="h-3.5 w-3.5" />{announcement.isPinned ? "Épinglée" : "Annonce"}</p><h2 className="mt-3 text-2xl font-extrabold tracking-[-.055em]">{announcement.title}</h2><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-zinc-300">{announcement.content}</p></div></article>; }) : <div className="border border-dashed border-white/20 p-8 text-sm text-zinc-400">Les prochaines annonces de Luxsword_ seront affichées ici.</div>}</section></PublicPage>;
}

export function PlaylistsPage() {
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  const playlists = playlistsQuery.data ?? [];
  return <PublicPage eyebrow="Bibliothèque" title="Playlists" description="Explore les rediffusions de Luxsword_ par collection et par aventure."><section className="mt-9">{playlists.length ? <PlaylistGrid playlists={playlists} /> : <div className="col-span-full border border-dashed border-white/20 py-14 text-center font-mono text-xs uppercase tracking-[.16em] text-muted-foreground">Les playlists de Luxsword_ arriveront ici.</div>}</section></PublicPage>;
}

export function ChannelsPage() { return <PublicPage eyebrow="Communauté" title="Mes chaînes" description="Retrouve Luxsword_ sur les plateformes officielles. Choisis ta plateforme et rejoins la communauté."><section className="mt-9"><SocialChannels /></section></PublicPage>; }

export function SearchPage() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const initialQuery = new URLSearchParams(search).get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const replaysQuery = trpc.replays.listPublished.useQuery();
  const announcementsQuery = trpc.announcements.listPublished.useQuery();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  useEffect(() => setQuery(initialQuery), [initialQuery]);
  const submit = (event: FormEvent) => { event.preventDefault(); setLocation(query.trim() ? `/recherche?q=${encodeURIComponent(query.trim())}` : "/recherche"); };
  const results = useMemo(() => ({ replays: (replaysQuery.data ?? []).filter(item => matchesSearch(initialQuery, item.title, item.description)), announcements: (announcementsQuery.data ?? []).filter(item => matchesSearch(initialQuery, item.title, item.content)), playlists: (playlistsQuery.data ?? []).filter(item => matchesSearch(initialQuery, item.title, item.description)), channels: officialChannels.filter(item => matchesSearch(initialQuery, item.label, item.detail)) }), [announcementsQuery.data, initialQuery, playlistsQuery.data, replaysQuery.data]);
  const total = results.replays.length + results.announcements.length + results.playlists.length + results.channels.length;
  return <PublicPage eyebrow="Recherche" title="Trouver sur le site" description="Recherche une rediffusion, une annonce, une playlist ou une chaîne officielle."><form onSubmit={submit} className="mt-8 flex gap-2"><div className="relative flex-1"><Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={event => setQuery(event.target.value)} className="h-12 pl-11" placeholder="Ex. Dragon Ball, annonce, Twitch…" /></div><button type="submit" className="bg-white px-5 font-mono text-[10px] uppercase tracking-[.13em] text-black">Rechercher</button></form>{initialQuery ? <p className="mt-6 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">{total} résultat{total > 1 ? "s" : ""} pour « {initialQuery} »</p> : <p className="mt-6 text-sm text-zinc-400">Saisis un mot pour afficher les résultats correspondants.</p>}<div className="mt-8 space-y-10">{results.replays.length ? <SearchGroup label="Rediffusions"><ReplayGrid replays={results.replays} /></SearchGroup> : null}{results.announcements.length ? <SearchGroup label="Annonces"><div className="mt-4 grid gap-3 md:grid-cols-2">{results.announcements.map(item => <Link key={item.id} href="/annonces" className="border border-white/10 p-5 transition hover:border-white"><p className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">Annonce</p><h2 className="mt-2 text-xl font-bold">{item.title}</h2><p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-400">{item.content}</p></Link>)}</div></SearchGroup> : null}{results.playlists.length ? <SearchGroup label="Playlists"><div className="mt-4 grid gap-3 md:grid-cols-2">{results.playlists.map(item => <Link key={item.id} href={`/playlist/${item.slug}`} className="border border-white/10 p-5 transition hover:border-white"><p className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">Playlist</p><h2 className="mt-2 text-xl font-bold">{item.title}</h2><p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-400">{item.description}</p></Link>)}</div></SearchGroup> : null}{results.channels.length ? <SearchGroup label="Mes chaînes"><div className="mt-4"><SocialChannels variant="compact" channels={results.channels} /></div></SearchGroup> : null}{initialQuery && !total ? <div className="border border-dashed border-white/20 p-8 text-center text-sm text-zinc-400">Aucun résultat. Essaie un autre mot-clé.</div> : null}</div></PublicPage>;
}

function SearchGroup({ label, children }: { label: string; children: React.ReactNode }) { return <section><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">{label}</p>{children}</section>; }
