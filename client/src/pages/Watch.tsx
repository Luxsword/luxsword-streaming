import { Link, useRoute, useSearch } from "wouter";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Download, Eye, Play, Radio, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatReplayDate, getExternalEmbedUrl, getExternalReplay, getVideoSources, type VideoSource } from "@shared/replays";
import { canResumeReplayAt, formatReplayTimestamp, parseReplayProgress, replayProgressStorageKey, type ReplayProgress } from "@shared/replayProgress";
import { getReplayNavigation } from "@shared/replayNavigation";
import { formatReplayDuration, markReplayWatched } from "@shared/replayDisplay";
import YouTubeReplayPlayer from "@/components/YouTubeReplayPlayer";
import PublicHeader from "@/components/PublicHeader";
import { SocialChannels } from "@/components/SocialChannels";
import { useReplayLibrary } from "@/hooks/useReplayLibrary";
import ReplayLibraryActions from "@/components/ReplayLibraryActions";
import { progressChangedEvent } from "@shared/replayLibrary";
import LoadingLogo from "@/components/LoadingLogo";

const dragonBallWatchKey = "luxsword:collection:dragon-ball-xenoverse-seconds";
function isDragonBallXenoverse(title: string) { return /dragon\s*ball/i.test(title) && /xenoverse/i.test(title); }

export default function Watch() {
  const [, params] = useRoute("/watch/:slug");
  const slug = params?.slug ?? "";
  const wantResume = new URLSearchParams(useSearch()).get("resume") === "1";
  const library = useReplayLibrary();
  const replayQuery = trpc.replays.bySlug.useQuery({ slug }, { enabled: Boolean(slug) });
  const recordView = trpc.replays.recordView.useMutation();
  const allReplaysQuery = trpc.replays.listPublished.useQuery();
  const replay = replayQuery.data;
  const collectionQuery = trpc.collection.getConfig.useQuery();
  const playlistsQuery = trpc.playlists.forReplay.useQuery({ replayId: replay?.id ?? 0 }, { enabled: Boolean(replay?.id) });
  const [selectedSource, setSelectedSource] = useState<VideoSource | null>(null);
  const [savedProgress, setSavedProgress] = useState<ReplayProgress | null>(null);
  const [resumeAt, setResumeAt] = useState<number | null>(null);
  const [dragonBallWatchSeconds, setDragonBallWatchSeconds] = useState(0);
  const [viewCount, setViewCount] = useState(0);
  const [playerLoading, setPlayerLoading] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastPersistedSeconds = useRef(0);
  const lastPlaybackPosition = useRef<number | null>(null);
  const sources = replay ? getVideoSources(replay.videoUrl, replay.videoSources) : [];
  const activeSource = selectedSource && sources.find(source => source.url === selectedSource.url) ? selectedSource : sources[0];
  const activeSourceIsDownloadable = Boolean(activeSource?.url.startsWith("/manus-storage/"));
  const externalReplay = replay ? getExternalReplay(replay.videoUrl) : null;
  const externalEmbedUrl = externalReplay?.provider === "twitch" && typeof window !== "undefined" ? getExternalEmbedUrl(externalReplay, window.location.hostname) : null;
  const navigation = getReplayNavigation(allReplaysQuery.data ?? [], slug);
  const storageKey = replayProgressStorageKey(slug);
  const supportsResume = !externalReplay || externalReplay.provider === "youtube";
  const durationLabel = replay ? formatReplayDuration(replay.durationSeconds) : null;
  const playlistGoals = useMemo(() => (playlistsQuery.data ?? []).flatMap(playlist => { try { return (playlist.collectionGoalsJson ? JSON.parse(playlist.collectionGoalsJson) : []) as Array<{ cardKey: string; minutes: number }>; } catch { return []; } }), [playlistsQuery.data]);
  const countsForCollectionObjective = playlistGoals.length > 0;
  const objectiveSeconds = Math.max(1, ...playlistGoals.map(goal => goal.minutes * 60));
  const objectiveUnlocked = countsForCollectionObjective && dragonBallWatchSeconds >= objectiveSeconds;
  const objectiveCards = (collectionQuery.data?.cards as Array<{ name: string; rank: string; imageUrl: string }> | undefined)?.filter(card => playlistGoals.some(goal => `${card.rank}:${card.imageUrl}` === goal.cardKey)) ?? [];

  const clearProgress = useCallback(() => {
    if (typeof window !== "undefined") { window.localStorage.removeItem(storageKey); window.dispatchEvent(new Event(progressChangedEvent)); }
    lastPersistedSeconds.current = 0;
    setSavedProgress(null);
  }, [storageKey]);

  const persistProgress = useCallback((seconds: number, duration?: number) => {
    if (typeof window === "undefined") return;
    if (!canResumeReplayAt(seconds, duration)) {
      if (Number.isFinite(duration) && duration && seconds >= duration - 8) clearProgress();
      return;
    }
    const roundedSeconds = Math.floor(seconds);
    if (Math.abs(roundedSeconds - lastPersistedSeconds.current) < 3) return;
    const progress = { seconds: roundedSeconds, updatedAt: Date.now() };
    window.localStorage.setItem(storageKey, JSON.stringify(progress));
    window.dispatchEvent(new Event(progressChangedEvent));
    lastPersistedSeconds.current = roundedSeconds;
    setSavedProgress(progress);
  }, [clearProgress, storageKey]);

  useEffect(() => {
    setSelectedSource(null);
    setPlayerLoading(true);
    setResumeAt(null);
    lastPlaybackPosition.current = null;
    if (typeof window === "undefined") return;
    const progress = parseReplayProgress(window.localStorage.getItem(storageKey));
    lastPersistedSeconds.current = progress?.seconds ?? 0;
    setSavedProgress(progress);
    if (wantResume && progress && canResumeReplayAt(progress.seconds, replay?.durationSeconds ?? undefined)) setResumeAt(progress.seconds);
    const saved = Number(window.localStorage.getItem(dragonBallWatchKey) ?? 0);
    setDragonBallWatchSeconds(Number.isFinite(saved) ? Math.max(0, saved) : 0);
  }, [replay?.id, storageKey, wantResume]);

  const trackDragonBallWatchTime = useCallback((position: number) => {
    if (!countsForCollectionObjective || typeof window === "undefined" || !Number.isFinite(position)) return;
    const previous = lastPlaybackPosition.current;
    lastPlaybackPosition.current = position;
    if (previous === null) return;
    const delta = position - previous;
    if (delta <= 0 || delta > 8) return;
    setDragonBallWatchSeconds(current => {
      const next = Math.min(objectiveSeconds, current + delta);
      window.localStorage.setItem(dragonBallWatchKey, String(Math.floor(next)));
      return next;
    });
  }, [countsForCollectionObjective, objectiveSeconds]);

  useEffect(() => {
    if (replay?.slug) markReplayWatched(replay.slug);
  }, [replay?.slug]);

  useEffect(() => {
    if (replay?.id) { setViewCount(replay.views ?? 0); recordView.mutateAsync({ id: replay.id }).then(() => setViewCount(current => current + 1)).catch(() => undefined); }
  }, [replay?.id]);

  useEffect(() => {
    const saveBeforeLeaving = () => {
      const video = videoRef.current;
      if (video) persistProgress(video.currentTime, video.duration);
    };
    window.addEventListener("pagehide", saveBeforeLeaving);
    return () => window.removeEventListener("pagehide", saveBeforeLeaving);
  }, [persistProgress]);

  const resumePlayback = () => {
    if (!savedProgress) return;
    setResumeAt(savedProgress.seconds);
    if (videoRef.current) {
      videoRef.current.currentTime = savedProgress.seconds;
      void videoRef.current.play().catch(() => undefined);
    }
  };

  const restartPlayback = () => {
    clearProgress();
    setResumeAt(null);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play().catch(() => undefined);
    }
  };

  if (replayQuery.isLoading) return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main><LoadingLogo label="Chargement de la rediffusion…" fullScreen /></main></div>;
  if (!replay) return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="grid min-h-[calc(100vh-74px)] place-items-center p-6"><div className="max-w-md text-center"><p className="font-mono text-xs tracking-[0.25em] text-muted-foreground">Signal indisponible</p><h1 className="mt-4 text-4xl font-extrabold tracking-[-0.06em]">Cette rediffusion n’est pas accessible.</h1><Link href="/rediffusions" className="mt-8 inline-flex items-center gap-2 border border-white/25 px-5 py-3 font-mono text-xs uppercase tracking-[0.16em] transition hover:bg-white hover:text-black"><ArrowLeft className="h-4 w-4" />Retour au catalogue</Link></div></main></div>;

  return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="container pb-20 pt-7 sm:pt-12">
    <div className="mb-4"><ReplayLibraryActions replayId={replay.id} flags={library.entries[replay.id]} disabled={library.disabled} onSetFlag={library.setFlag} /></div>
    <div className="mb-7 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground"><Radio className="h-3.5 w-3.5 text-white" />Rediffusion archivée</div>
    <div className="overflow-hidden border border-white/15 bg-black shadow-[0_28px_100px_rgba(0,0,0,.55)]">
      <div className="relative">{externalReplay?.provider === "youtube" ? <YouTubeReplayPlayer videoId={externalReplay.id} startAt={resumeAt} onReady={() => setPlayerLoading(false)} onPositionChange={position => { persistProgress(position); trackDragonBallWatchTime(position); }} onComplete={clearProgress} /> : externalReplay && externalEmbedUrl ? <iframe title={`Rediffusion ${externalReplay.label} : ${replay.title}`} onLoad={() => setPlayerLoading(false)} className="aspect-video w-full bg-black" src={externalEmbedUrl} allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowFullScreen /> : <video ref={videoRef} key={activeSource?.url} onCanPlay={() => setPlayerLoading(false)} onLoadedMetadata={event => { if (resumeAt !== null && canResumeReplayAt(resumeAt, event.currentTarget.duration)) event.currentTarget.currentTime = resumeAt; }} onTimeUpdate={event => { persistProgress(event.currentTarget.currentTime, event.currentTarget.duration); trackDragonBallWatchTime(event.currentTarget.currentTime); }} onPause={event => persistProgress(event.currentTarget.currentTime, event.currentTarget.duration)} onEnded={clearProgress} className="aspect-video w-full bg-black" controls playsInline poster={replay.thumbnailUrl ?? undefined} src={activeSource?.url}>Votre navigateur ne prend pas en charge la lecture vidéo.</video>}{playerLoading ? <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-black/75"><LoadingLogo label="Chargement de la vidéo…" /></div> : null}</div>
    </div>
    {countsForCollectionObjective ? <section className="border-x border-b border-fuchsia-300/20 bg-fuchsia-950/20 p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-fuchsia-200"><Sparkles className="h-3.5 w-3.5" />Objectif Collection</p><p className="mt-2 text-sm text-zinc-300">{objectiveCards.length ? objectiveCards.map(card => `${card.name} · rang ${card.rank}`).join(", ") : "Cartes sélectionnées dans la playlist"} — regarde les rediffusions de cette playlist pour progresser.</p></div><p className="shrink-0 font-mono text-sm font-bold text-white">{formatReplayTimestamp(Math.floor(dragonBallWatchSeconds))} / {formatReplayTimestamp(objectiveSeconds)}</p></div><div className="mt-3 h-2 overflow-hidden bg-black/50"><div className="h-full bg-fuchsia-200 transition-[width] duration-300" style={{ width: `${Math.min(100, dragonBallWatchSeconds / Math.max(1, objectiveSeconds) * 100)}%` }} /></div>{objectiveUnlocked ? <p className="mt-2 font-mono text-[10px] uppercase tracking-[.12em] text-fuchsia-100">Objectif atteint · carte débloquée dans la Collection</p> : <p className="mt-2 text-xs text-zinc-400">Seul le temps réellement regardé est comptabilisé.</p>}</section> : null}
    {supportsResume && savedProgress ? <section className="flex flex-col gap-4 border-x border-b border-white/15 bg-white/[.035] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Dernière position enregistrée sur cet appareil</p><p className="mt-1 text-lg font-bold tracking-[-.035em]">Reprendre à <span className="font-mono text-white">{formatReplayTimestamp(savedProgress.seconds)}</span></p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={resumePlayback} className="inline-flex items-center justify-center gap-2 bg-white px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] text-black transition hover:bg-zinc-200"><Play className="h-3.5 w-3.5 fill-current" />Reprendre</button><button type="button" onClick={restartPlayback} className="inline-flex items-center justify-center gap-2 border border-white/20 px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black"><RotateCcw className="h-3.5 w-3.5" />Recommencer</button></div></section> : null}
    {externalReplay ? <div className="flex flex-col gap-4 border-x border-b border-white/15 bg-white/[.035] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground"><Radio className="h-3.5 w-3.5" />Lecture intégrée {externalReplay.label}</p><p className="mt-2 text-sm text-zinc-400">{externalReplay.provider === "youtube" ? "Votre position est mémorisée automatiquement sur cet appareil." : `La qualité se choisit directement dans le lecteur ${externalReplay.label}.`}</p></div><div className="flex flex-wrap gap-2"><button type="button" disabled title="Importez un fichier vidéo depuis l’administration pour activer le téléchargement." className="inline-flex shrink-0 cursor-not-allowed items-center justify-center gap-2 border border-white/10 px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground"><Download className="h-4 w-4" />Télécharger indisponible</button><a href={replay.videoUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/20 px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black">Ouvrir sur {externalReplay.label}</a></div></div> : <div className="flex flex-col gap-4 border-x border-b border-white/15 bg-white/[.035] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground"><SlidersHorizontal className="h-3.5 w-3.5" />Qualité de diffusion</p><div className="mt-3 flex flex-wrap gap-2">{sources.map(source => <button key={source.url} type="button" onClick={() => setSelectedSource(source)} className={`border px-3 py-2 font-mono text-[10px] uppercase tracking-[.12em] transition ${activeSource?.url === source.url ? "border-white bg-white text-black" : "border-white/20 text-muted-foreground hover:border-white hover:text-white"}`}>{source.quality}</button>)}</div></div>{activeSourceIsDownloadable ? <a href={activeSource?.url} download={`luxsword-streaming-${slug}-${activeSource?.quality}.mp4`} className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/20 px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black"><Download className="h-4 w-4" />Télécharger {activeSource?.quality}</a> : <span title="Le téléchargement est disponible pour les fichiers hébergés sur Luxsword_ Streaming." className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/10 px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground"><Download className="h-4 w-4" />Téléchargement non disponible pour cette source</span>}</div>}
    <section className="grid gap-8 border-b border-white/10 py-9 md:grid-cols-[minmax(0,1fr)_240px] md:py-12"><div><div className="mb-4 h-px w-12 bg-white" /><h1 className="max-w-4xl text-4xl font-extrabold leading-[.98] tracking-[-.065em] sm:text-6xl">{replay.title}</h1>{replay.description && <p className="mt-7 max-w-2xl whitespace-pre-wrap text-base leading-7 text-zinc-300">{replay.description}</p>}{playlistsQuery.data?.length ? <div className="mt-7"><p className="font-mono text-[10px] uppercase tracking-[.15em] text-muted-foreground">Dans les playlists</p><div className="mt-3 flex flex-wrap gap-2">{playlistsQuery.data.map(playlist => <Link key={playlist.id} href={`/playlist/${playlist.slug}`} className="border border-white/15 px-3 py-2 font-mono text-[10px] uppercase tracking-[.12em] text-zinc-300 transition hover:border-white hover:bg-white hover:text-black">{playlist.title}</Link>)}</div></div> : null}</div><aside className="border-l border-white/10 pl-5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground md:pt-4"><p className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5" />Publiée le</p><p className="mt-2 text-white">{formatReplayDate(replay.publishedAt ?? replay.createdAt)}</p><p className="mt-6 flex items-center gap-2"><Eye className="h-3.5 w-3.5" />Vues</p><p className="mt-2 text-white">{viewCount}</p>{durationLabel ? <><p className="mt-6 flex items-center gap-2"><Clock3 className="h-3.5 w-3.5" />Durée</p><p className="mt-2 text-white">{durationLabel}</p></> : null}</aside></section>
    <nav aria-label="Navigation entre les rediffusions" className="grid gap-3 border-b border-white/10 py-7 sm:grid-cols-2"><ReplayNavigationLink direction="previous" replay={navigation.previous} /><ReplayNavigationLink direction="next" replay={navigation.next} /></nav>
    <section className="border-b border-white/10 py-7"><p className="mb-4 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Suivre Luxsword_ sur ses chaînes</p><SocialChannels variant="compact" /></section>
    <div className="pt-7 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Fin de la transmission <Play className="ml-1 inline h-3 w-3 fill-current" /></div>
  </main></div>;
}

function ReplayNavigationLink({ direction, replay }: { direction: "previous" | "next"; replay: { slug: string; title: string } | null }) {
  const isPrevious = direction === "previous";
  const label = isPrevious ? "Rediffusion précédente" : "Rediffusion suivante";
  const icon = isPrevious ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />;
  if (!replay) return <div className={`flex min-h-22 flex-col justify-center border border-dashed border-white/15 p-4 font-mono text-[10px] uppercase tracking-[.14em] text-zinc-600 ${isPrevious ? "sm:items-start" : "sm:items-end sm:text-right"}`}><span>{label}</span><span className="mt-2 text-[9px] tracking-[.1em]">Aucune rediffusion disponible</span></div>;
  return <Link href={`/watch/${replay.slug}`} className={`group flex min-h-22 flex-col justify-center border border-white/20 p-4 transition hover:border-white hover:bg-white hover:text-black ${isPrevious ? "items-start" : "items-end text-right"}`}><span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground transition group-hover:text-black/60">{isPrevious && icon}{label}{!isPrevious && icon}</span><span className="mt-2 line-clamp-1 text-base font-bold tracking-[-.03em]">{replay.title}</span></Link>;
}
