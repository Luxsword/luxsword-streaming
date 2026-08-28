import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, CirclePlay, Clock3, Eye, Play, Radio } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatReplayDate } from "@shared/replays";
import { formatReplayDuration, hasWatchedReplay } from "@shared/replayDisplay";
import PublicHeader from "@/components/PublicHeader";
import { SocialChannels } from "@/components/SocialChannels";

export default function Replays() {
  const replaysQuery = trpc.replays.listPublished.useQuery();
  const replays = replaysQuery.data ?? [];
  const [watchedSlugs, setWatchedSlugs] = useState<string[]>([]);
  const refreshWatched = useCallback(() => {
    setWatchedSlugs(replays.filter(replay => hasWatchedReplay(replay.slug)).map(replay => replay.slug));
  }, [replays]);
  useEffect(() => {
    refreshWatched();
    window.addEventListener("focus", refreshWatched);
    window.addEventListener("pageshow", refreshWatched);
    window.addEventListener("storage", refreshWatched);
    return () => {
      window.removeEventListener("focus", refreshWatched);
      window.removeEventListener("pageshow", refreshWatched);
      window.removeEventListener("storage", refreshWatched);
    };
  }, [refreshWatched]);

  return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="relative isolate overflow-hidden"><div className="pointer-events-none absolute inset-0 -z-10"><img src="/manus-storage/luxsword-replays-background_564c4db9.png" alt="" aria-hidden="true" className="h-full min-h-[1100px] w-full object-cover object-center opacity-70 grayscale-[.08]" /><div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.62)_0%,rgba(0,0,0,.38)_22%,rgba(0,0,0,.58)_58%,rgba(0,0,0,.88)_100%)]" /><div className="absolute inset-0 bg-black/20" /></div><div className="container relative pb-20 pt-10 sm:pt-14"><div className="grid-fade pointer-events-none absolute inset-x-0 top-[73px] h-64 opacity-50" /><div className="relative"><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><Radio className="h-3.5 w-3.5 text-white" />Bibliothèque Luxsword_</p><div className="mt-3 flex flex-col justify-between gap-5 border-b border-white/10 pb-8 sm:flex-row sm:items-end"><div><h1 className="text-4xl font-extrabold tracking-[-0.065em] sm:text-6xl">Toutes les rediffusions</h1><p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">Les rediffusions non regardées restent en noir et blanc. Ouvre une vidéo pour la passer en couleur.</p></div><span className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">{String(replays.length).padStart(2, "0")} vidéo{replays.length > 1 ? "s" : ""}</span></div></div>{replaysQuery.isLoading ? <div className="mt-9 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 9 }).map((_, index) => <div key={index} className="aspect-video animate-pulse bg-white/[.07]" />)}</div> : replays.length ? <div className="mt-9 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{replays.map((replay, index) => <ReplayCard key={replay.id} replay={replay} index={index} watched={watchedSlugs.includes(replay.slug)} />)}</div> : <div className="mt-9 border border-dashed border-white/20 py-20 text-center"><CirclePlay className="mx-auto h-7 w-7 text-zinc-500" /><p className="mt-4 font-mono text-xs uppercase tracking-[.16em] text-muted-foreground">Les premières rediffusions arriveront ici.</p></div>}<section className="mt-14 border-t border-white/10 pt-8"><p className="mb-4 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Retrouver Luxsword_ sur ses chaînes</p><SocialChannels variant="compact" /></section></div></main></div>;
}

function ReplayCard({ replay, index, watched }: { replay: { id: number; slug: string; title: string; thumbnailUrl: string | null; durationSeconds: number | null; publishedAt: Date | null; createdAt: Date }; index: number; watched: boolean }) {
  const duration = formatReplayDuration(replay.durationSeconds);
  return <Link href={`/watch/${replay.slug}`} className="group block"><article><div className="relative aspect-video overflow-hidden border border-white/10 bg-zinc-900">{replay.thumbnailUrl ? <img src={replay.thumbnailUrl} alt="" className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.04] ${watched ? "" : "grayscale"}`} /> : <div className="h-full w-full bg-[radial-gradient(circle_at_30%_45%,#717171_0%,#202020_28%,#080808_68%)]" />}<div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" /><div className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-black/30 backdrop-blur-sm transition group-hover:scale-110 group-hover:bg-white group-hover:text-black"><Play className="h-3.5 w-3.5 fill-current" /></div><span className="absolute right-3 top-3 font-mono text-[9px] uppercase tracking-[.15em] text-white/80">Replay {String(index + 1).padStart(2, "0")}</span>{duration && <span className="absolute bottom-3 right-3 flex items-center gap-1 bg-black/65 px-2 py-1 font-mono text-[9px] uppercase tracking-[.1em] text-white"><Clock3 className="h-3 w-3" />{duration}</span>}</div><div className="mt-4 flex gap-3"><span className="mt-1 h-px w-5 shrink-0 bg-white/60 transition group-hover:w-9" /><div><h2 className="text-lg font-bold leading-5 tracking-[-.045em] transition group-hover:text-zinc-300">{replay.title}</h2><p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground"><span>{formatReplayDate(replay.publishedAt ?? replay.createdAt)}</span>{watched && <span className="inline-flex items-center gap-1 text-emerald-300"><Eye className="h-3 w-3" />Vue</span>}<ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" /></p></div></div></article></Link>;
}
