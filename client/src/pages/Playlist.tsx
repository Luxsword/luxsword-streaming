import { Link, useRoute } from "wouter";
import { ArrowLeft, Clock3, ListVideo, Play } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatReplayDate } from "@shared/replays";
import { formatReplayDuration } from "@shared/replayDisplay";
import PublicHeader from "@/components/PublicHeader";
import { SocialChannels } from "@/components/SocialChannels";
import LoadingLogo from "@/components/LoadingLogo";

export default function Playlist() {
  const [, params] = useRoute("/playlist/:slug");
  const slug = params?.slug ?? "";
  const query = trpc.playlists.bySlug.useQuery({ slug }, { enabled: Boolean(slug) });
  const data = query.data;

  if (query.isLoading) return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main><LoadingLogo label="Chargement de la playlist…" fullScreen /></main></div>;
  if (!data) return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="grid min-h-[calc(100vh-74px)] place-items-center p-6"><div className="max-w-md text-center"><p className="font-mono text-xs uppercase tracking-[.18em] text-muted-foreground">Collection indisponible</p><h1 className="mt-4 text-4xl font-extrabold tracking-[-.06em]">Cette playlist n’est pas accessible.</h1><Link href="/playlists" className="mt-8 inline-flex items-center gap-2 border border-white/25 px-5 py-3 font-mono text-xs uppercase tracking-[.14em] transition hover:bg-white hover:text-black"><ArrowLeft className="h-4 w-4" />Toutes les playlists</Link></div></main></div>;

  const { playlist, replays } = data;
  return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="container pb-20 pt-10 sm:pt-16">
    <section className="grid gap-8 border-b border-white/10 pb-10 md:grid-cols-[.85fr_1.15fr] md:pb-14"><div className="relative aspect-video overflow-hidden border border-white/15 bg-zinc-900">{playlist.thumbnailUrl ? <img src={playlist.thumbnailUrl} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-[radial-gradient(circle_at_30%_45%,#7c3aed_0%,#1d4ed8_34%,#09090b_78%)]" />}<div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /><ListVideo className="absolute bottom-5 left-5 h-7 w-7" /></div><div className="self-end"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">Playlist Luxsword_</p><h1 className="mt-4 text-4xl font-extrabold leading-[.94] tracking-[-.07em] sm:text-6xl">{playlist.title}</h1>{playlist.description && <p className="mt-6 max-w-xl whitespace-pre-wrap text-base leading-7 text-zinc-300">{playlist.description}</p>}<p className="mt-7 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">{replays.length} rediffusion{replays.length > 1 ? "s" : ""}</p></div></section>
    <section className="pt-10"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">Dans cette collection</p>{replays.length ? <div className="mt-6 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{replays.map((replay, index) => { const duration = formatReplayDuration(replay.durationSeconds); return <Link key={replay.id} href={`/watch/${replay.slug}`} className="group block"><article><div className="relative aspect-video overflow-hidden border border-white/10 bg-zinc-900">{replay.thumbnailUrl ? <img src={replay.thumbnailUrl} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" /> : <div className="h-full w-full bg-[radial-gradient(circle_at_30%_45%,#7c3aed_0%,#1d4ed8_34%,#09090b_78%)]" />}<div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" /><div className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-black/30"><Play className="h-3.5 w-3.5 fill-current" /></div>{duration ? <span className="absolute bottom-3 right-3 flex items-center gap-1 bg-black/65 px-2 py-1 font-mono text-[9px] uppercase tracking-[.1em] text-white"><Clock3 className="h-3 w-3" />{duration}</span> : null}<span className="absolute right-3 top-3 font-mono text-[9px] uppercase tracking-[.15em] text-white/80">#{String(index + 1).padStart(2, "0")}</span></div><h2 className="mt-4 text-lg font-bold tracking-[-.04em]">{replay.title}</h2><p className="mt-2 font-mono text-[10px] uppercase tracking-[.13em] text-muted-foreground">{formatReplayDate(replay.publishedAt ?? replay.createdAt)}</p></article></Link>; })}</div> : <div className="mt-6 border border-dashed border-white/20 py-14 text-center font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">Cette playlist sera bientôt remplie.</div>}</section>
    <section className="mt-14 border-t border-white/10 pt-8"><p className="mb-4 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Suivre Luxsword_</p><SocialChannels variant="compact" /></section>
  </main></div>;
}
