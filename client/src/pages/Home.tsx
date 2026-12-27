import { Link } from "wouter";
import {
  ArrowUpRight,
  Bell,
  CirclePlay,
  Clock3,
  Command,
  ExternalLink,
  ListVideo,
  Play,
  Sparkles,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  formatReplayDate,
  getAnnouncementImages,
  getAnnouncementVideos,
} from "@shared/replays";
import { formatReplayDuration } from "@shared/replayDisplay";
import PublicHeader from "@/components/PublicHeader";
import { SocialChannels } from "@/components/SocialChannels";
import LoadingLogo from "@/components/LoadingLogo";
import AnnouncementVideo from "@/components/AnnouncementVideo";
import { useReplayProgress } from "@/hooks/useReplayProgress";
import { getContinueWatching } from "@shared/replayLibrary";
import { formatReplayTimestamp } from "@shared/replayProgress";
import TwitchLiveNow from "@/components/TwitchLiveNow";
import ReplayMetadata from "@/components/ReplayMetadata";
import ReplayLibraryActions from "@/components/ReplayLibraryActions";
import { useReplayLibrary } from "@/hooks/useReplayLibrary";
import { usePublicTranslation } from "@/hooks/usePublicTranslation";

type Highlight = {
  id: number;
  kind: "pinned" | "featured";
  contentType: "replay" | "playlist" | "announcement";
  title: string;
  description: string | null;
  href: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
};

export default function Home() {
  const replaysQuery = trpc.replays.listPublished.useQuery();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  const library = useReplayLibrary();
  const t = usePublicTranslation();
  const announcementsQuery = trpc.announcements.listPublished.useQuery(
    undefined,
    {
      refetchInterval: 60_000,
      refetchOnWindowFocus: true,
    }
  );
  const highlightsQuery = trpc.featured.listPublic.useQuery(undefined, {
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const highlights = [...(highlightsQuery.data ?? [])].sort(
    (a, b) => Number(b.kind === "pinned") - Number(a.kind === "pinned")
  );
  const highlightedReplayIds = new Set(
    highlights
      .filter(item => item.contentType === "replay")
      .map(item => item.id)
  );
  const latestReplays = (replaysQuery.data ?? []).filter(
    replay => !highlightedReplayIds.has(replay.id)
  );
  const announcements = announcementsQuery.data ?? [];
  const progress = useReplayProgress(
    (replaysQuery.data ?? []).map(replay => replay.slug)
  );
  const continuing = getContinueWatching(replaysQuery.data ?? [], progress);

  return (
    <div className="modern-home mobile-home min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicHeader />
      <main tabIndex={-1} id="contenu">
        <section
          className="home-hero relative isolate overflow-hidden"
          aria-label="L’univers Luxsword"
        >
          <img
            src="/manus-storage/trois-guerriers-accueil_8bcd2785.webp"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="async"
            className="home-hero-art absolute inset-0 -z-20 h-full w-full object-cover object-[48%_center] sm:object-[46%_12%]"
          />
          <div className="home-hero-shade pointer-events-none absolute inset-0 -z-10" />
          <div className="container home-hero-layout relative">
            <div className="home-hero-copy">
              <h1 className="home-hero-wordmark">
                <img
                  src="/manus-storage/luxsword-home-wordmark-transparent_3875c7df.webp"
                  alt="Luxsword Streaming"
                  width={1535}
                  height={1024}
                  fetchPriority="high"
                  decoding="async"
                  className="block h-auto w-full object-contain"
                />
              </h1>
              <p className="home-hero-description text-base leading-7 text-zinc-200">
                {t("home.heroDescription")}
              </p>
              <div className="home-hero-social">
                <p className="mb-3 lbl text-zinc-300">
                  {t("home.socialIntro")}
                </p>
                <SocialChannels
                  variant="compact"
                  className="home-channel-grid"
                />
              </div>
            </div>
            <Link
              href="/rediffusions"
              className="home-hero-count"
              aria-label={t("home.exploreCatalog")}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5">
                <CirclePlay className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-4xl font-bold leading-none tabular-nums text-white">
                  {replaysQuery.isLoading
                    ? "—"
                    : (replaysQuery.data?.length ?? 0)}
                </p>
                <p className="mt-1 text-xs text-zinc-300">
                  {t("home.replaysToDiscover")}
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-zinc-400" />
            </Link>
          </div>
        </section>

        <TwitchLiveNow />

        {continuing.length > 0 && (
          <section
            className="modern-section container py-9 sm:py-12"
            aria-labelledby="continue-title"
          >
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                  {t("home.resumeSection")}
                </p>
                <h2 id="continue-title" className="mt-2 text-3xl sm:text-4xl">
                  {t("home.inProgress")}
                </h2>
              </div>
              <Link
                href="/rediffusions?liste=encours"
                className="text-sm text-zinc-300 underline underline-offset-4 hover:text-white"
              >
                Tout voir
              </Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {continuing.map(({ replay, progress }) => (
                <Link
                  key={replay.id}
                  href={`/watch/${replay.slug}?resume=1`}
                  className="modern-continue-card group overflow-hidden rounded-lg border border-white/15 bg-white/[.025] hover:border-amber-200/50"
                >
                  <div className="relative aspect-video bg-zinc-900">
                    {replay.thumbnailUrl && (
                      <img
                        src={replay.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-md bg-black/80 px-3 py-2 text-xs text-white">
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {t("home.resumeAt", {
                        time: formatReplayTimestamp(progress.seconds),
                      })}
                    </span>
                    {replay.durationSeconds && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-black/70">
                        <div
                          className="h-full bg-amber-200"
                          style={{
                            width: `${Math.min(100, (progress.seconds / replay.durationSeconds) * 100)}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="line-clamp-2 text-lg leading-6">
                      {replay.title}
                    </h3>
                    <p className="mt-2 text-xs text-zinc-400">
                      {t("home.positionSaved")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section
          id="une"
          className="modern-section scroll-mt-5 container py-10 sm:py-14"
        >
          <div className="mb-7">
            <p className="public-eyebrow flex items-center gap-2 lbl text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-white" />
              Sélections
            </p>
            <h2 className="mt-1 section-title">À la une</h2>
          </div>
          {highlights.length ? (
            <div className="grid gap-5 lg:grid-cols-2">
              {highlights.map((highlight, index) => (
                <HighlightCard
                  key={`${highlight.contentType}-${highlight.id}`}
                  highlight={highlight}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-white/20 p-6 sm:p-8">
              <p className="public-eyebrow flex items-center gap-2 lbl text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-white" />À la une
              </p>
              <h2 className="mt-3 text-2xl">{t("home.emptyFeaturedTitle")}</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">
                {t("home.emptyFeaturedDescription")}
              </p>
            </div>
          )}
        </section>

        <section
          id="annonces"
          className="modern-announcements scroll-mt-5 border-y border-white/10"
        >
          <div className="container py-8 sm:py-10">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="public-eyebrow flex items-center gap-2 lbl text-muted-foreground">
                  <Bell className="h-3.5 w-3.5 text-white" />
                  {t("home.luxswordFeed")}
                </p>
                <h2 className="mt-3 section-title">
                  {t("home.announcements")}
                </h2>
              </div>
              {announcements.length > 2 && (
                <span className="lbl text-muted-foreground">
                  {t("home.latestAnnouncements")}
                </span>
              )}
            </div>
            {announcements.length ? (
              <>
                <div className="grid gap-3 md:grid-cols-2">
                  {announcements.slice(0, 2).map(announcement => (
                    <AnnouncementCard
                      key={announcement.id}
                      announcement={announcement}
                      compact
                    />
                  ))}
                </div>
                <div className="mt-6 flex justify-center">
                  <Link
                    href="/annonces"
                    className="modern-button inline-flex items-center gap-2 border border-white/25 px-4 py-2.5 lbl text-white transition hover:border-white hover:bg-white hover:text-black"
                  >
                    {t("home.seeAllAnnouncements", {
                      count: announcements.length,
                    })}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </>
            ) : (
              <div className="border border-dashed border-white/20 p-5 text-sm text-zinc-400">
                {t("home.noAnnouncements")}
              </div>
            )}
          </div>
        </section>

        <section
          id="rediffusions"
          className="modern-section container scroll-mt-5 py-10 sm:py-14"
        >
          <div className="mb-8 flex items-end justify-between">
            <div>
              <p className="public-eyebrow lbl text-muted-foreground">
                Nouveautés
              </p>
              <h2 className="mt-1 section-title">{t("home.latestReplays")}</h2>
            </div>
            <span className="hidden lbl text-muted-foreground sm:block">
              {t("home.latestSix")}
            </span>
          </div>
          {replaysQuery.isLoading ? (
            <LoadingLogo label="Chargement des rediffusions…" />
          ) : latestReplays.length ? (
            <>
              <div className="grid gap-x-5 gap-y-9 sm:hidden">
                {latestReplays.slice(0, 2).map((replay, index) => (
                  <ReplayCard
                    key={replay.id}
                    replay={replay}
                    index={index}
                    library={library}
                    playlists={(playlistsQuery.data ?? []).filter(playlist =>
                      playlist.replayIds.includes(replay.id)
                    )}
                  />
                ))}
              </div>
              <div className="hidden gap-x-5 gap-y-9 sm:grid sm:grid-cols-2 lg:grid-cols-3">
                {latestReplays.slice(0, 6).map((replay, index) => (
                  <ReplayCard
                    key={replay.id}
                    replay={replay}
                    index={index}
                    library={library}
                    playlists={(playlistsQuery.data ?? []).filter(playlist =>
                      playlist.replayIds.includes(replay.id)
                    )}
                  />
                ))}
              </div>
            </>
          ) : highlights.length ? (
            <p className="lbl text-muted-foreground">
              {t("home.allReplaysFeatured")}
            </p>
          ) : (
            <EmptyReplays />
          )}
          <div className="mt-9 flex justify-center">
            <Link
              href="/rediffusions"
              className="modern-button inline-flex items-center gap-3 border border-white/25 px-5 py-3 lbl text-white transition hover:border-white hover:bg-white hover:text-black"
            >
              {t("home.seeAllReplays")}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <section
          id="playlists"
          className="border-y border-white/10 bg-white/[.025]"
        >
          <div className="container py-12 sm:py-16">
            <div className="mb-8">
              <p className="flex items-center gap-2 lbl text-muted-foreground">
                <ListVideo className="h-3.5 w-3.5 text-white" />
                Playlists
              </p>
              <h2 className="mt-1 section-title">
                {t("home.browsePlaylists")}
              </h2>
            </div>
            {playlistsQuery.data?.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {playlistsQuery.data.map((playlist, index) => (
                  <Link
                    key={playlist.id}
                    href={`/playlist/${playlist.slug}`}
                    className="group relative min-h-60 overflow-hidden border border-white/20 bg-black p-6 transition hover:-translate-y-1 hover:border-white/70"
                  >
                    {playlist.thumbnailUrl ? (
                      <img
                        src={playlist.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-[1.04] group-hover:opacity-100"
                      />
                    ) : (
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage: `radial-gradient(circle at ${25 + index * 15}% 35%, #7c3aed 0%, #1d4ed8 34%, #09090b 78%)`,
                        }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" />
                    <div className="relative flex h-full flex-col justify-between">
                      <div className="flex justify-between lbl text-white">
                        <span>
                          {playlist.isPinned
                            ? "À la une"
                            : playlist.isFeatured
                              ? "À la une"
                              : "Collection"}
                        </span>
                        <ArrowUpRight className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-extrabold tracking-[-.055em]">
                          {playlist.title}
                        </h3>
                        {playlist.description && (
                          <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-200">
                            {playlist.description}
                          </p>
                        )}
                        <p className="mt-4 inline-flex items-center gap-1.5 border border-white/35 bg-black/35 px-2 py-1 lbl text-white">
                          <ListVideo className="h-3 w-3" />
                          {playlist.replayIds.length} vidéo
                          {playlist.replayIds.length > 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="border border-dashed border-white/20 py-14 text-center">
                <ListVideo className="mx-auto h-7 w-7 text-zinc-500" />
                <p className="mt-4 lbl text-muted-foreground">
                  {t("home.playlistsSoon")}
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
      <footer className="modern-footer border-t border-white/10">
        <div className="container flex flex-col gap-4 py-7 lbl text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2">
            <img
              src="/manus-storage/lx-official-transparent_61ce594e.webp"
              alt=""
              className="h-5 w-5 bg-black p-0.5 object-contain"
            />
            <img
              src="/manus-storage/MOI_ameliore_c1231eeb.webp"
              alt=""
              className="h-5 w-5 rounded-full object-cover"
            />
            Luxsword Streaming
          </span>
          <span className="inline-flex items-center gap-2">
            {t("home.freeAccessReplays")} <Command className="h-3 w-3" />
          </span>
        </div>
      </footer>
    </div>
  );
}

function AnnouncementCard({
  announcement,
  compact = false,
}: {
  announcement: {
    id: number;
    title: string;
    content: string;
    imageUrl: string | null;
    imageUrls: string | null;
    videoUrls?: string | null;
    isPinned: number;
    isFeatured: number;
  };
  compact?: boolean;
}) {
  const images = getAnnouncementImages(
    announcement.imageUrl,
    announcement.imageUrls
  );
  const videos = getAnnouncementVideos(announcement.videoUrls);
  const liveUrl = getLiveAnnouncementUrl(announcement);
  return (
    <article
      className={`modern-content-card home-announcement-card overflow-hidden border ${compact ? "home-announcement-card-compact max-h-[30rem] overflow-y-auto" : ""} ${announcement.isPinned ? "border-white/35 bg-white/[.06]" : "border-white/10 bg-black/20"}`}
    >
      {images.length > 0 && (
        <div
          className={`grid gap-px bg-black ${images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}
        >
          {images.map((image, index) => (
            <img
              key={`${image.url}-${index}`}
              src={image.url}
              alt=""
              loading="lazy"
              decoding="async"
              className={`${compact ? "h-auto aspect-auto object-contain" : images.length === 1 ? "aspect-[16/7] object-cover" : "aspect-square object-cover"} w-full filter-none transition duration-500`}
            />
          ))}
        </div>
      )}
      {videos.length > 0 && (
        <div className="grid gap-2 bg-black p-2">
          {videos.map((video, index) => (
            <AnnouncementVideo
              key={`${video.url}-${index}`}
              video={video}
              index={index}
            />
          ))}
        </div>
      )}
      <div className="relative p-5">
        <span
          className={`absolute left-0 top-0 h-full w-0.5 ${announcement.isPinned ? "bg-white" : "bg-white/25"}`}
        />
        <p className="lbl text-muted-foreground">
          {announcement.isPinned
            ? "À la une"
            : announcement.isFeatured
              ? "À la une"
              : "Nouveauté"}
          {images.length
            ? ` · ${images.length} image${images.length > 1 ? "s" : ""}`
            : ""}
        </p>
        <h2 className="mt-2 text-xl font-bold tracking-[-.04em]">
          {announcement.title}
        </h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-400">
          {announcement.content}
        </p>
        {liveUrl && (
          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-2 bg-white px-4 py-2.5 lbl font-semibold text-black transition hover:bg-violet-200"
          >
            <CirclePlay className="h-4 w-4" />
            Voir le live sur Twitch
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </article>
  );
}

function getLiveAnnouncementUrl(announcement: {
  title: string;
  content: string;
}) {
  if (!announcement.title.startsWith("🔴 En direct sur Twitch")) return null;
  return (
    announcement.content.match(/https:\/\/twitch\.tv\/[\w-]+/i)?.[0] ?? null
  );
}

function HighlightCard({
  highlight,
  index,
}: {
  highlight: Highlight;
  index: number;
}) {
  const duration = formatReplayDuration(highlight.durationSeconds);
  const label =
    highlight.contentType === "replay"
      ? "Rediffusion"
      : highlight.contentType === "playlist"
        ? "Playlist"
        : "Annonce";
  const status = highlight.kind === "pinned" ? "À la une" : "À la une";
  return (
    <Link
      href={highlight.href}
      className={
        highlight.contentType === "playlist"
          ? "group relative min-h-72 overflow-hidden border border-white/20 bg-black p-6 transition hover:-translate-y-1 hover:border-white/70"
          : "modern-feature-card group relative min-h-72 overflow-hidden border border-white/20 bg-black p-6 transition hover:border-white/70"
      }
    >
      {highlight.thumbnailUrl ? (
        <img
          src={highlight.thumbnailUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-[1.04] group-hover:opacity-90"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,#353535_0%,#111_48%,#000_100%)]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/10" />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 lbl text-white">
            <Sparkles className="h-3.5 w-3.5" />
            {status}
          </p>
          <span
            className={
              highlight.contentType === "playlist"
                ? "border border-white/30 bg-black/35 px-2 py-1 lbl text-white"
                : "modern-pill border border-white/30 bg-black/35 px-2 py-1 lbl text-white"
            }
          >
            {label}
          </span>
        </div>
        <div>
          <h3 className="text-3xl font-extrabold tracking-[-.06em]">
            {highlight.title}
          </h3>
          {highlight.description && (
            <p className="mt-3 line-clamp-3 text-sm leading-6 text-zinc-200">
              {highlight.description}
            </p>
          )}
          <div className="mt-5 flex items-center justify-between lbl text-zinc-300">
            {duration ? (
              <span className="flex items-center gap-1.5">
                <Clock3 className="h-3.5 w-3.5" />
                {duration}
              </span>
            ) : (
              <span>{label}</span>
            )}
            <ArrowUpRight className="h-4 w-4 text-white" />
          </div>
        </div>
      </div>
    </Link>
  );
}
function ReplayCard({
  replay,
  index,
  library,
  playlists,
}: {
  replay: {
    id: number;
    slug: string;
    title: string;
    game?: string | null;
    thumbnailUrl: string | null;
    durationSeconds: number | null;
    views?: number;
    publishedAt: Date | null;
    createdAt: Date;
  };
  index: number;
  library: ReturnType<typeof useReplayLibrary>;
  playlists: Array<{ id: number; slug: string; title: string }>;
}) {
  const duration = formatReplayDuration(replay.durationSeconds);
  const recent =
    Date.now() - new Date(replay.publishedAt ?? replay.createdAt).getTime() <
    7 * 24 * 60 * 60 * 1000;
  return (
    <div className="modern-media-card">
      <Link href={`/watch/${replay.slug}`} className="group block">
        <article>
          <div className="modern-card-image relative aspect-video overflow-hidden border border-white/10 bg-zinc-900">
            {replay.thumbnailUrl ? (
              <img
                src={replay.thumbnailUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
              />
            ) : (
              <div className="h-full w-full bg-[radial-gradient(circle_at_30%_45%,#717171_0%,#202020_28%,#080808_68%)]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-black/30 backdrop-blur-sm transition group-hover:scale-110 group-hover:bg-white group-hover:text-black">
              <Play className="h-3.5 w-3.5 fill-current" />
            </div>
            {recent && (
              <span className="absolute left-3 top-3 border border-emerald-200/60 bg-black/70 px-2 py-1 lbl text-emerald-100">
                Nouveau
              </span>
            )}
            {duration && (
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded bg-black/85 px-2.5 py-1.5 text-sm font-bold tabular-nums text-white shadow-lg">
                <Clock3 className="h-4 w-4" />
                {duration}
              </span>
            )}
          </div>
          <div className="mt-4 flex gap-3">
            <div className="min-w-0">
              <h3 className="text-lg font-bold leading-5 tracking-[-.045em] transition group-hover:text-zinc-300">
                {replay.title}
              </h3>
              <p className="mt-2 flex flex-wrap items-center gap-2 lbl text-muted-foreground">
                <span>
                  {formatReplayDate(replay.publishedAt ?? replay.createdAt)}
                </span>
                <span>
                  · {replay.views ?? 0} vue{(replay.views ?? 0) > 1 ? "s" : ""}
                </span>
              </p>
            </div>
          </div>
        </article>
      </Link>
      <ReplayMetadata game={replay.game} playlists={playlists} />
      <ReplayLibraryActions
        replayId={replay.id}
        flags={library.entries[replay.id]}
        disabled={library.disabled}
        onSetFlag={library.setFlag}
      />
    </div>
  );
}
function EmptyReplays() {
  return (
    <div className="border border-dashed border-white/20 py-20 text-center">
      <CirclePlay className="mx-auto h-7 w-7 text-zinc-500" />
      <p className="mt-4 lbl text-muted-foreground">
        Les premières rediffusions arrivent bientôt.
      </p>
    </div>
  );
}
