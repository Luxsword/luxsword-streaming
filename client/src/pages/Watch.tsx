import { Link, useRoute } from "wouter";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Download, Play, Radio, SlidersHorizontal } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatReplayDate, getExternalEmbedUrl, getExternalReplay, getVideoSources, type VideoSource } from "@shared/replays";
import { getReplayNavigation } from "@shared/replayNavigation";

export default function Watch() {
  const [, params] = useRoute("/watch/:slug");
  const slug = params?.slug ?? "";
  const replayQuery = trpc.replays.bySlug.useQuery({ slug }, { enabled: Boolean(slug) });
  const allReplaysQuery = trpc.replays.listPublished.useQuery();
  const replay = replayQuery.data;
  const playlistsQuery = trpc.playlists.forReplay.useQuery({ replayId: replay?.id ?? 0 }, { enabled: Boolean(replay?.id) });
  const [selectedSource, setSelectedSource] = useState<VideoSource | null>(null);
  const sources = replay ? getVideoSources(replay.videoUrl, replay.videoSources) : [];
  const activeSource = selectedSource && sources.find(source => source.url === selectedSource.url) ? selectedSource : sources[0];
  const externalReplay = replay ? getExternalReplay(replay.videoUrl) : null;
  const externalEmbedUrl = externalReplay && typeof window !== "undefined" ? getExternalEmbedUrl(externalReplay, window.location.hostname) : null;
  const navigation = getReplayNavigation(allReplaysQuery.data ?? [], slug);

  useEffect(() => {
    setSelectedSource(null);
  }, [replay?.id]);

  if (replayQuery.isLoading) {
    return <main className="min-h-screen bg-background text-foreground grid place-items-center font-mono text-xs uppercase tracking-[0.24em]">Chargement de la rediffusion</main>;
  }

  if (!replay) {
    return (
      <main className="min-h-screen bg-background text-foreground grid place-items-center p-6">
        <div className="max-w-md text-center">
          <p className="font-mono text-xs tracking-[0.25em] text-muted-foreground">Signal indisponible</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.06em]">Cette rediffusion n’est pas accessible.</h1>
          <Link href="/" className="mt-8 inline-flex items-center gap-2 border border-white/25 px-5 py-3 font-mono text-xs uppercase tracking-[0.16em] transition hover:bg-white hover:text-black"><ArrowLeft className="h-4 w-4" />Retour au catalogue</Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-white/10">
        <div className="container flex h-18 items-center justify-between py-4">
          <Link href="/" className="font-mono text-sm font-medium tracking-[-0.05em]">LUXSWORD_ // LIVE HUB</Link>
          <Link href="/rediffusions" className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-white"><ArrowLeft className="h-4 w-4" />Toutes les rediffusions</Link>
        </div>
      </header>
      <main className="container pb-20 pt-7 sm:pt-12">
        <div className="mb-7 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground"><Radio className="h-3.5 w-3.5 text-white" /> Rediffusion archivée</div>
        <div className="overflow-hidden border border-white/15 bg-black shadow-[0_28px_100px_rgba(0,0,0,.55)]">
          {externalReplay && externalEmbedUrl ? <iframe title={`Rediffusion ${externalReplay.label} : ${replay.title}`} className="aspect-video w-full bg-black" src={externalEmbedUrl} allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowFullScreen /> : <video key={activeSource?.url} className="aspect-video w-full bg-black" controls playsInline poster={replay.thumbnailUrl ?? undefined} src={activeSource?.url}>Votre navigateur ne prend pas en charge la lecture vidéo.</video>}
        </div>
        {externalReplay ? <div className="flex flex-col gap-4 border-x border-b border-white/15 bg-white/[.035] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground"><Radio className="h-3.5 w-3.5" />Lecture intégrée {externalReplay.label}</p><p className="mt-2 text-sm text-zinc-400">La qualité se choisit directement dans le lecteur {externalReplay.label}.</p></div><a href={replay.videoUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/20 px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black">Ouvrir sur {externalReplay.label}</a></div> : <div className="flex flex-col gap-4 border-x border-b border-white/15 bg-white/[.035] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground"><SlidersHorizontal className="h-3.5 w-3.5" />Qualité de diffusion</p><div className="mt-3 flex flex-wrap gap-2">{sources.map(source => <button key={source.url} type="button" onClick={() => setSelectedSource(source)} className={`border px-3 py-2 font-mono text-[10px] uppercase tracking-[.12em] transition ${activeSource?.url === source.url ? "border-white bg-white text-black" : "border-white/20 text-muted-foreground hover:border-white hover:text-white"}`}>{source.quality}</button>)}</div></div>{activeSource && <a href={activeSource.url} download={activeSource.url.startsWith("/manus-storage")} className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/20 px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black"><Download className="h-4 w-4" />Télécharger {activeSource.quality}</a>}</div>}
        <section className="grid gap-8 border-b border-white/10 py-9 md:grid-cols-[minmax(0,1fr)_240px] md:py-12">
          <div>
            <div className="mb-4 h-px w-12 bg-white" />
            <h1 className="max-w-4xl text-4xl font-extrabold leading-[.98] tracking-[-0.065em] sm:text-6xl">{replay.title}</h1>
            {replay.description && <p className="mt-7 max-w-2xl whitespace-pre-wrap text-base leading-7 text-zinc-300">{replay.description}</p>}
            {playlistsQuery.data?.length ? <div className="mt-7"><p className="font-mono text-[10px] uppercase tracking-[.15em] text-muted-foreground">Dans les playlists</p><div className="mt-3 flex flex-wrap gap-2">{playlistsQuery.data.map(playlist => <Link key={playlist.id} href={`/playlist/${playlist.slug}`} className="border border-white/15 px-3 py-2 font-mono text-[10px] uppercase tracking-[.12em] text-zinc-300 transition hover:border-white hover:bg-white hover:text-black">{playlist.title}</Link>)}</div></div> : null}
          </div>
          <div className="border-l border-white/10 pl-5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground md:pt-4">
            <p className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5" /> Publiée le</p>
            <p className="mt-2 text-white">{formatReplayDate(replay.publishedAt ?? replay.createdAt)}</p>
          </div>
        </section>
        <nav aria-label="Navigation entre les rediffusions" className="grid gap-3 border-b border-white/10 py-7 sm:grid-cols-2"><ReplayNavigationLink direction="previous" replay={navigation.previous} /><ReplayNavigationLink direction="next" replay={navigation.next} /></nav>
        <div className="pt-7 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Fin de la transmission <Play className="ml-1 inline h-3 w-3 fill-current" /></div>
      </main>
    </div>
  );
}

function ReplayNavigationLink({ direction, replay }: { direction: "previous" | "next"; replay: { slug: string; title: string } | null }) {
  const isPrevious = direction === "previous";
  const label = isPrevious ? "Rediffusion précédente" : "Rediffusion suivante";
  const icon = isPrevious ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />;

  if (!replay) return <div className={`flex min-h-22 flex-col justify-center border border-dashed border-white/15 p-4 font-mono text-[10px] uppercase tracking-[.14em] text-zinc-600 ${isPrevious ? "sm:items-start" : "sm:items-end sm:text-right"}`}><span>{label}</span><span className="mt-2 text-[9px] tracking-[.1em]">Aucune rediffusion disponible</span></div>;

  return <Link href={`/watch/${replay.slug}`} className={`group flex min-h-22 flex-col justify-center border border-white/20 p-4 transition hover:border-white hover:bg-white hover:text-black ${isPrevious ? "items-start" : "items-end text-right"}`}><span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground transition group-hover:text-black/60">{isPrevious && icon}{label}{!isPrevious && icon}</span><span className="mt-2 line-clamp-1 text-base font-bold tracking-[-.03em]">{replay.title}</span></Link>;
}
