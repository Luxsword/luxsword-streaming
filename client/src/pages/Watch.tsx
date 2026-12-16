import { Link, useLocation, useRoute, useSearch } from "wouter";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  Download,
  Eye,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  formatReplayDate,
  getExternalEmbedUrl,
  getExternalReplay,
  getVideoSources,
  type VideoSource,
} from "@shared/replays";
import {
  canResumeReplayAt,
  formatReplayTimestamp,
  parseReplayProgress,
  replayProgressStorageKey,
  type ReplayProgress,
} from "@shared/replayProgress";
import { getReplayNavigation } from "@shared/replayNavigation";
import { formatReplayDuration, markReplayWatched } from "@shared/replayDisplay";
import YouTubeReplayPlayer from "@/components/YouTubeReplayPlayer";
import PublicHeader from "@/components/PublicHeader";
import { SocialChannels } from "@/components/SocialChannels";
import { useReplayLibrary } from "@/hooks/useReplayLibrary";
import ReplayLibraryActions from "@/components/ReplayLibraryActions";
import ReplayMetadata from "@/components/ReplayMetadata";
import { progressChangedEvent } from "@shared/replayLibrary";
import LoadingLogo from "@/components/LoadingLogo";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";
import { usePublicTranslation } from "@/hooks/usePublicTranslation";

const dragonBallWatchKey = "luxsword:collection:dragon-ball-xenoverse-seconds";
function isDragonBallXenoverse(title: string) {
  return /dragon\s*ball/i.test(title) && /xenoverse/i.test(title);
}

export default function Watch() {
  const [, params] = useRoute("/watch/:slug");
  const [, setLocation] = useLocation();
  const slug = params?.slug ?? "";
  const wantResume = new URLSearchParams(useSearch()).get("resume") === "1";
  const library = useReplayLibrary();
  const preferences = useUserPreferences();
  const t = usePublicTranslation();
  const replayQuery = trpc.replays.bySlug.useQuery(
    { slug },
    { enabled: Boolean(slug) }
  );
  const recordView = trpc.replays.recordView.useMutation();
  const allReplaysQuery = trpc.replays.listPublished.useQuery();
  const replay = replayQuery.data;
  const collectionQuery = trpc.collection.getConfig.useQuery();
  const playlistsQuery = trpc.playlists.forReplay.useQuery(
    { replayId: replay?.id ?? 0 },
    { enabled: Boolean(replay?.id) }
  );
  const [selectedSource, setSelectedSource] = useState<VideoSource | null>(
    null
  );
  const [savedProgress, setSavedProgress] = useState<ReplayProgress | null>(
    null
  );
  const [resumeAt, setResumeAt] = useState<number | null>(null);
  const [dragonBallWatchSeconds, setDragonBallWatchSeconds] = useState(0);
  const [viewCount, setViewCount] = useState(0);
  const [playerLoading, setPlayerLoading] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastPersistedSeconds = useRef(0);
  const lastPlaybackPosition = useRef<number | null>(null);
  const sources = replay
    ? getVideoSources(replay.videoUrl, replay.videoSources)
    : [];
  const preferredSource = useMemo(
    () =>
      preferences.preferredVideoQuality === "auto"
        ? sources[0]
        : (sources.find(source =>
            source.quality.startsWith(preferences.preferredVideoQuality)
          ) ?? sources[0]),
    [preferences.preferredVideoQuality, sources]
  );
  const activeSource =
    selectedSource && sources.find(source => source.url === selectedSource.url)
      ? selectedSource
      : preferredSource;
  const activeSourceIsDownloadable = Boolean(
    activeSource?.url.startsWith("/manus-storage/")
  );
  const externalReplay = replay ? getExternalReplay(replay.videoUrl) : null;
  const externalEmbedUrl =
    externalReplay?.provider === "twitch" && typeof window !== "undefined"
      ? getExternalEmbedUrl(externalReplay, window.location.hostname)
      : null;
  const navigation = getReplayNavigation(allReplaysQuery.data ?? [], slug);
  const storageKey = replayProgressStorageKey(slug);
  const supportsResume =
    !externalReplay || externalReplay.provider === "youtube";
  const durationLabel = replay
    ? formatReplayDuration(replay.durationSeconds)
    : null;
  const playlistGoals = useMemo(
    () =>
      (playlistsQuery.data ?? []).flatMap(playlist => {
        try {
          return (
            playlist.collectionGoalsJson
              ? JSON.parse(playlist.collectionGoalsJson)
              : []
          ) as Array<{ cardKey: string; minutes: number }>;
        } catch {
          return [];
        }
      }),
    [playlistsQuery.data]
  );
  const countsForCollectionObjective = playlistGoals.length > 0;
  const objectiveSeconds = Math.max(
    1,
    ...playlistGoals.map(goal => goal.minutes * 60)
  );
  const objectiveUnlocked =
    countsForCollectionObjective && dragonBallWatchSeconds >= objectiveSeconds;
  const objectiveCards =
    (
      collectionQuery.data?.cards as
        | Array<{ name: string; rank: string; imageUrl: string }>
        | undefined
    )?.filter(card =>
      playlistGoals.some(
        goal => `${card.rank}:${card.imageUrl}` === goal.cardKey
      )
    ) ?? [];

  const clearProgress = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(storageKey);
      window.dispatchEvent(new Event(progressChangedEvent));
    }
    lastPersistedSeconds.current = 0;
    setSavedProgress(null);
  }, [storageKey]);

  const persistProgress = useCallback(
    (seconds: number, duration?: number) => {
      if (typeof window === "undefined") return;
      if (!canResumeReplayAt(seconds, duration)) {
        if (Number.isFinite(duration) && duration && seconds >= duration - 8)
          clearProgress();
        return;
      }
      const roundedSeconds = Math.floor(seconds);
      if (Math.abs(roundedSeconds - lastPersistedSeconds.current) < 3) return;
      const progress = { seconds: roundedSeconds, updatedAt: Date.now() };
      window.localStorage.setItem(storageKey, JSON.stringify(progress));
      window.dispatchEvent(new Event(progressChangedEvent));
      lastPersistedSeconds.current = roundedSeconds;
      setSavedProgress(progress);
    },
    [clearProgress, storageKey]
  );

  useEffect(() => {
    setSelectedSource(null);
    setPlayerLoading(true);
    setResumeAt(null);
    lastPlaybackPosition.current = null;
    if (typeof window === "undefined") return;
    const progress = parseReplayProgress(
      window.localStorage.getItem(storageKey)
    );
    lastPersistedSeconds.current = progress?.seconds ?? 0;
    setSavedProgress(progress);
    if (
      (wantResume || preferences.resumePlayback) &&
      progress &&
      canResumeReplayAt(progress.seconds, replay?.durationSeconds ?? undefined)
    )
      setResumeAt(progress.seconds);
    const saved = Number(window.localStorage.getItem(dragonBallWatchKey) ?? 0);
    setDragonBallWatchSeconds(Number.isFinite(saved) ? Math.max(0, saved) : 0);
  }, [preferences.resumePlayback, replay?.id, storageKey, wantResume]);

  const handleReplayEnded = () => {
    clearProgress();
    const next = navigation.next;
    if (preferences.autoplayNextReplay && next) {
      window.setTimeout(() => setLocation(`/watch/${next.slug}`), 250);
    }
  };

  const trackDragonBallWatchTime = useCallback(
    (position: number) => {
      if (
        !countsForCollectionObjective ||
        typeof window === "undefined" ||
        !Number.isFinite(position)
      )
        return;
      const previous = lastPlaybackPosition.current;
      lastPlaybackPosition.current = position;
      if (previous === null) return;
      const delta = position - previous;
      if (delta <= 0 || delta > 8) return;
      setDragonBallWatchSeconds(current => {
        const next = Math.min(objectiveSeconds, current + delta);
        window.localStorage.setItem(
          dragonBallWatchKey,
          String(Math.floor(next))
        );
        return next;
      });
    },
    [countsForCollectionObjective, objectiveSeconds]
  );

  useEffect(() => {
    if (replay?.slug) markReplayWatched(replay.slug);
  }, [replay?.slug]);

  useEffect(() => {
    if (replay?.id) {
      setViewCount(replay.views ?? 0);
      recordView
        .mutateAsync({ id: replay.id })
        .then(() => setViewCount(current => current + 1))
        .catch(() => undefined);
    }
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

  if (replayQuery.isLoading)
    return (
      <div className="min-h-screen bg-background text-foreground">
        <PublicHeader />
        <main tabIndex={-1} id="contenu">
          <LoadingLogo label={t("watch.loading")} fullScreen />
        </main>
      </div>
    );
  if (!replay)
    return (
      <div className="min-h-screen bg-background text-foreground">
        <PublicHeader />
        <main
          tabIndex={-1}
          id="contenu"
          className="grid min-h-[calc(100vh-74px)] place-items-center p-6"
        >
          <div className="max-w-md text-center">
            <p className="font-mono text-xs tracking-[0.25em] text-muted-foreground">
              {t("watch.unavailable")}
            </p>
            <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.06em]">
              {t("watch.unavailable")}
            </h1>
            <Link
              href="/rediffusions"
              className="modern-button mt-8 inline-flex items-center gap-2 border border-white/25 px-5 py-3 lbl transition hover:bg-white hover:text-black"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("watch.back")}
            </Link>
          </div>
        </main>
      </div>
    );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main
        tabIndex={-1}
        id="contenu"
        className="public-page container pb-20 pt-7 sm:pt-12"
      >
        <div className="mb-4">
          <ReplayLibraryActions
            replayId={replay.id}
            flags={library.entries[replay.id]}
            disabled={library.disabled}
            onSetFlag={library.setFlag}
          />
        </div>
        <div className="mb-7 flex items-center gap-2 lbl text-muted-foreground">
          <Radio className="h-3.5 w-3.5 text-white" />
          {t("watch.archived")}
        </div>
        <div className="modern-player-frame overflow-hidden border border-white/15 bg-black shadow-[0_28px_100px_rgba(0,0,0,.55)]">
          <div className="relative">
            {externalReplay?.provider === "youtube" ? (
              <YouTubeReplayPlayer
                videoId={externalReplay.id}
                startAt={resumeAt}
                onReady={() => setPlayerLoading(false)}
                onUnavailable={() => setPlayerLoading(false)}
                onPositionChange={position => {
                  persistProgress(position);
                  trackDragonBallWatchTime(position);
                }}
                onComplete={handleReplayEnded}
              />
            ) : externalReplay && externalEmbedUrl ? (
              <iframe
                title={`Rediffusion ${externalReplay.label} : ${replay.title}`}
                onLoad={() => setPlayerLoading(false)}
                className="aspect-video w-full bg-black"
                src={externalEmbedUrl}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                ref={videoRef}
                key={activeSource?.url}
                onCanPlay={() => setPlayerLoading(false)}
                onLoadedMetadata={event => {
                  if (
                    resumeAt !== null &&
                    canResumeReplayAt(resumeAt, event.currentTarget.duration)
                  )
                    event.currentTarget.currentTime = resumeAt;
                }}
                onTimeUpdate={event => {
                  persistProgress(
                    event.currentTarget.currentTime,
                    event.currentTarget.duration
                  );
                  trackDragonBallWatchTime(event.currentTarget.currentTime);
                }}
                onPause={event =>
                  persistProgress(
                    event.currentTarget.currentTime,
                    event.currentTarget.duration
                  )
                }
                onEnded={handleReplayEnded}
                autoPlay={
                  preferences.autoplay &&
                  (typeof window === "undefined" ||
                    !window.matchMedia("(max-width: 768px)").matches ||
                    preferences.mobileAutoplay)
                }
                className="block aspect-video w-full bg-black object-contain"
                controls
                playsInline
                preload="metadata"
                poster={replay.thumbnailUrl ?? undefined}
                src={activeSource?.url}
              >
                {t("watch.browserVideo")}
              </video>
            )}
            {playerLoading ? (
              <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-black/75">
                <LoadingLogo label={t("watch.loadingVideo")} />
              </div>
            ) : null}
          </div>
        </div>
        {countsForCollectionObjective ? (
          <section className="border-x border-b border-fuchsia-300/20 bg-fuchsia-950/20 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="flex items-center gap-2 lbl text-fuchsia-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t("watch.collectionGoal")}
                </p>
                <p className="mt-2 text-sm text-zinc-300">
                  {objectiveCards.length
                    ? objectiveCards
                        .map(card => `${card.name} · rang ${card.rank}`)
                        .join(", ")
                    : "Cartes sélectionnées dans la playlist"}{" "}
                  — regarde les rediffusions de cette playlist pour progresser.
                </p>
              </div>
              <p className="shrink-0 font-mono text-sm font-bold text-white">
                {formatReplayTimestamp(Math.floor(dragonBallWatchSeconds))} /{" "}
                {formatReplayTimestamp(objectiveSeconds)}
              </p>
            </div>
            <div className="mt-3 h-2 overflow-hidden bg-black/50">
              <div
                className="h-full bg-fuchsia-200 transition-[width] duration-300"
                style={{
                  width: `${Math.min(100, (dragonBallWatchSeconds / Math.max(1, objectiveSeconds)) * 100)}%`,
                }}
              />
            </div>
            {objectiveUnlocked ? (
              <p className="mt-2 lbl text-fuchsia-100">
                Objectif atteint · carte débloquée dans la Collection
              </p>
            ) : (
              <p className="mt-2 text-xs text-zinc-400">
                Seul le temps réellement regardé est comptabilisé.
              </p>
            )}
          </section>
        ) : null}
        {supportsResume && savedProgress ? (
          <section className="flex flex-col gap-4 border-x border-b border-white/15 bg-white/[.035] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="lbl text-muted-foreground">
                {t("watch.resumeSaved")}
              </p>
              <p className="mt-1 text-lg font-bold tracking-[-.035em]">
                Reprendre à{" "}
                <span className="font-mono text-white">
                  {formatReplayTimestamp(savedProgress.seconds)}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={resumePlayback}
                className="modern-button inline-flex items-center justify-center gap-2 bg-white px-4 py-3 lbl text-black transition hover:bg-zinc-200"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {t("watch.resume")}
              </button>
              <button
                type="button"
                onClick={restartPlayback}
                className="modern-button inline-flex items-center justify-center gap-2 border border-white/20 px-4 py-3 lbl transition hover:border-white hover:bg-white hover:text-black"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("watch.restart")}
              </button>
            </div>
          </section>
        ) : null}
        {externalReplay ? (
          <div className="flex flex-col gap-4 border-x border-b border-white/15 bg-white/[.035] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-2 lbl text-muted-foreground">
                <Radio className="h-3.5 w-3.5" />
                Lecture intégrée {externalReplay.label}
              </p>
              <p className="mt-2 text-sm text-zinc-400">
                {externalReplay.provider === "youtube"
                  ? "Votre position est mémorisée automatiquement sur cet appareil."
                  : `La qualité se choisit directement dans le lecteur ${externalReplay.label}.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled
                title="Importez un fichier vidéo depuis l’administration pour activer le téléchargement."
                className="inline-flex shrink-0 cursor-not-allowed items-center justify-center gap-2 border border-white/10 px-4 py-3 lbl text-muted-foreground"
              >
                <Download className="h-4 w-4" />
                Télécharger indisponible
              </button>
              <a
                href={replay.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/20 px-4 py-3 lbl transition hover:border-white hover:bg-white hover:text-black"
              >
                Ouvrir sur {externalReplay.label}
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 border-x border-b border-white/15 bg-white/[.035] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-2 lbl text-muted-foreground">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {t("watch.quality")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {sources.map(source => (
                  <button
                    key={source.url}
                    type="button"
                    onClick={() => setSelectedSource(source)}
                    className={`border px-3 py-2 font-mono text-[10px] uppercase tracking-[.12em] transition ${activeSource?.url === source.url ? "border-white bg-white text-black" : "border-white/20 text-muted-foreground hover:border-white hover:text-white"}`}
                  >
                    {source.quality}
                  </button>
                ))}
              </div>
            </div>
            {activeSourceIsDownloadable ? (
              <a
                href={activeSource?.url}
                download={`luxsword-streaming-${slug}-${activeSource?.quality}.mp4`}
                className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/20 px-4 py-3 lbl transition hover:border-white hover:bg-white hover:text-black"
              >
                <Download className="h-4 w-4" />
                Télécharger {activeSource?.quality}
              </a>
            ) : (
              <span
                title="Le téléchargement est disponible pour les fichiers hébergés sur Luxsword Streaming."
                className="inline-flex shrink-0 items-center justify-center gap-2 border border-white/10 px-4 py-3 lbl text-muted-foreground"
              >
                <Download className="h-4 w-4" />
                Téléchargement non disponible pour cette source
              </span>
            )}
          </div>
        )}
        <section className="grid gap-8 border-b border-white/10 py-9 md:grid-cols-[minmax(0,1fr)_240px] md:py-12">
          <div>
            <div className="mb-4 h-px w-12 bg-white" />
            <h1 className="max-w-4xl text-4xl font-extrabold leading-[.98] tracking-[-.065em] sm:text-6xl">
              {replay.title}
            </h1>
            <ReplayMetadata
              game={replay.game}
              playlists={playlistsQuery.data ?? []}
            />
            {replay.description && (
              <p className="mt-7 max-w-2xl whitespace-pre-wrap text-base leading-7 text-zinc-300">
                {replay.description}
              </p>
            )}
          </div>
          <aside className="border-l border-white/10 pl-5 lbl text-muted-foreground md:pt-4">
            <p className="flex items-center gap-2">
              <CalendarDays className="h-3.5 w-3.5" />
              {t("watch.published")}
            </p>
            <p className="mt-2 text-white">
              {formatReplayDate(replay.publishedAt ?? replay.createdAt)}
            </p>
            <p className="mt-6 flex items-center gap-2">
              <Eye className="h-3.5 w-3.5" />
              {t("watch.views")}
            </p>
            <p className="mt-2 text-white">{viewCount}</p>
            {durationLabel ? (
              <>
                <p className="mt-6 flex items-center gap-2">
                  <Clock3 className="h-3.5 w-3.5" />
                  {t("watch.duration")}
                </p>
                <p className="mt-2 text-white">{durationLabel}</p>
              </>
            ) : null}
          </aside>
        </section>
        <nav
          aria-label="Navigation entre les rediffusions"
          className="grid gap-3 border-b border-white/10 py-7 sm:grid-cols-2"
        >
          <ReplayNavigationLink
            direction="previous"
            replay={navigation.previous}
          />
          <ReplayNavigationLink direction="next" replay={navigation.next} />
        </nav>
        <section className="border-b border-white/10 py-7">
          <p className="mb-4 lbl text-muted-foreground">{t("watch.follow")}</p>
          <SocialChannels variant="compact" />
        </section>
        <div className="pt-7 lbl text-muted-foreground">
          {t("watch.end")} <Play className="ml-1 inline h-3 w-3 fill-current" />
        </div>
      </main>
    </div>
  );
}

function ReplayNavigationLink({
  direction,
  replay,
}: {
  direction: "previous" | "next";
  replay: { slug: string; title: string } | null;
}) {
  const isPrevious = direction === "previous";
  const t = usePublicTranslation();
  const label = isPrevious ? t("watch.previous") : t("watch.next");
  const icon = isPrevious ? (
    <ArrowLeft className="h-4 w-4" />
  ) : (
    <ArrowRight className="h-4 w-4" />
  );
  if (!replay)
    return (
      <div
        className={`flex min-h-22 flex-col justify-center border border-dashed border-white/15 p-4 font-mono text-[10px] uppercase tracking-[.14em] text-zinc-600 ${isPrevious ? "sm:items-start" : "sm:items-end sm:text-right"}`}
      >
        <span>{label}</span>
        <span className="mt-2 text-[9px] tracking-[.1em]">
          {t("watch.none")}
        </span>
      </div>
    );
  return (
    <Link
      href={`/watch/${replay.slug}`}
      className={`modern-navigation-card group flex min-h-22 flex-col justify-center border border-white/20 p-4 transition hover:border-white hover:bg-white hover:text-black ${isPrevious ? "items-start" : "items-end text-right"}`}
    >
      <span className="flex items-center gap-2 lbl text-muted-foreground transition group-hover:text-black/60">
        {isPrevious && icon}
        {label}
        {!isPrevious && icon}
      </span>
      <span className="mt-2 line-clamp-1 text-base font-bold tracking-[-.03em]">
        {replay.title}
      </span>
    </Link>
  );
}
