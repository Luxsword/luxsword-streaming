import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  ArrowDownUp,
  ArrowUpRight,
  CirclePlay,
  Clock3,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  ListFilter,
  Play,
  Radio,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  formatReplayDate,
  getExternalReplay,
  getVideoSources,
} from "@shared/replays";
import { formatReplayDuration, hasWatchedReplay } from "@shared/replayDisplay";
import { canResumeReplayAt } from "@shared/replayProgress";
import PublicHeader from "@/components/PublicHeader";
import { SocialChannels } from "@/components/SocialChannels";
import LoadingLogo from "@/components/LoadingLogo";
import { useReplayLibrary } from "@/hooks/useReplayLibrary";
import { useReplayProgress } from "@/hooks/useReplayProgress";
import ReplayLibraryActions from "@/components/ReplayLibraryActions";
import ReplayMetadata from "@/components/ReplayMetadata";
import type { LibraryFlags } from "@shared/replayLibrary";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";
import { usePublicTranslation } from "@/hooks/usePublicTranslation";
import { useAutoTranslatedTexts } from "@/hooks/useAutoTranslatedTexts";

type ReplayData = {
  id: number;
  slug: string;
  title: string;
  description?: string | null;
  game?: string | null;
  thumbnailUrl: string | null;
  videoUrl: string;
  videoSources: string | null;
  durationSeconds: number | null;
  views?: number;
  publishedAt: Date | null;
  createdAt: Date;
};
type ListMode = "all" | "encours" | "favorite" | "later";
export default function Replays() {
  const preferences = useUserPreferences();
  const t = usePublicTranslation();
  const replaysQuery = trpc.replays.listPublished.useQuery();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  const replays = replaysQuery.data ?? [];
  const library = useReplayLibrary();
  const progress = useReplayProgress(replays.map(replay => replay.slug));
  const initialMode = new URLSearchParams(useSearch()).get("liste");
  const [list, setList] = useState<ListMode>(
    initialMode === "encours" ||
      initialMode === "favorite" ||
      initialMode === "later"
      ? initialMode
      : "all"
  );
  const [sort, setSort] = useState<"date" | "views" | "duration" | "popular">(
    "date"
  );
  const [playlist, setPlaylist] = useState("all");
  const [game, setGame] = useState("all");
  const [search, setSearch] = useState("");
  const [viewed, setViewed] = useState("all");
  const filtersHydrated = useRef(false);
  const filtersKey = "luxsword:replays:filters";
  useEffect(() => {
    if (!preferences.rememberFilters || typeof window === "undefined") {
      filtersHydrated.current = true;
      return;
    }
    try {
      const saved = JSON.parse(
        window.localStorage.getItem(filtersKey) ?? "null"
      ) as Partial<{
        list: ListMode;
        sort: typeof sort;
        playlist: string;
        game: string;
        search: string;
        viewed: string;
      }> | null;
      if (saved?.list) setList(saved.list);
      if (saved?.sort) setSort(saved.sort);
      if (saved?.playlist) setPlaylist(saved.playlist);
      if (saved?.game) setGame(saved.game);
      if (typeof saved?.search === "string") setSearch(saved.search);
      if (saved?.viewed) setViewed(saved.viewed);
    } catch {
      /* Les filtres locaux restent facultatifs. */
    }
    filtersHydrated.current = true;
  }, [preferences.rememberFilters]);
  useEffect(() => {
    if (!filtersHydrated.current || typeof window === "undefined") return;
    if (!preferences.rememberFilters) {
      window.localStorage.removeItem(filtersKey);
      return;
    }
    window.localStorage.setItem(
      filtersKey,
      JSON.stringify({ list, sort, playlist, game, search, viewed })
    );
  }, [game, list, playlist, preferences.rememberFilters, search, sort, viewed]);
  useEffect(() => {
    const previousTitle = document.title;
    const description = document.querySelector('meta[name="description"]');
    const previousDescription = description?.getAttribute("content") ?? null;
    document.title = `${t("replays.title")} Streaming | Streams à revoir`;
    description?.setAttribute(
      "content",
      "Regarde les rediffusions Luxsword Streaming : streams complets, aventures, jeux et moments forts à revoir en ligne."
    );
    return () => {
      document.title = previousTitle;
      if (description && previousDescription)
        description.setAttribute("content", previousDescription);
    };
  }, []);
  const inProgress = (replay: ReplayData) =>
    Boolean(
      progress[replay.slug] &&
        canResumeReplayAt(
          progress[replay.slug].seconds,
          replay.durationSeconds ?? undefined
        )
    );
  useEffect(() => {
    setList(
      initialMode === "encours" ||
        initialMode === "favorite" ||
        initialMode === "later"
        ? initialMode
        : "all"
    );
  }, [initialMode]);
  // Legacy rediffusions have no game field: their associated series/playlist is a usable fallback.
  const replayGames = (replay: ReplayData): string[] =>
    replay.game?.trim()
      ? [replay.game.trim()]
      : (playlistsQuery.data ?? [])
          .filter(item => item.replayIds.map(Number).includes(replay.id))
          .map(item => item.title);
  const games = Array.from(new Set(replays.flatMap(replayGames))).sort();
  const normalize = (value: string | null | undefined) =>
    (value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLocaleLowerCase("fr-FR");
  const selectedPlaylist = playlistsQuery.data?.find(
    item => String(item.id) === String(playlist)
  );
  const playlistReplayIds = new Set(
    (selectedPlaylist?.replayIds ?? []).map(id => Number(id))
  );
  const filteredReplays = replays
    .filter(replay => {
      const haystack = normalize(
        `${replay.title} ${replay.game ?? ""} ${replay.description ?? ""}`
      );
      const matchesSearch =
        !normalize(search) || haystack.includes(normalize(search));
      const matchesGame =
        game === "all" ||
        replayGames(replay).some(item => normalize(item) === normalize(game));
      const matchesPlaylist =
        playlist === "all" || playlistReplayIds.has(Number(replay.id));
      const flags = library.entries[replay.id];
      const matchesList =
        list === "all" ||
        (list === "encours" && inProgress(replay)) ||
        (list === "favorite" && flags?.favorite) ||
        (list === "later" && flags?.watchLater);
      const watched = hasWatchedReplay(replay.slug);
      return (
        matchesSearch &&
        matchesGame &&
        matchesPlaylist &&
        matchesList &&
        (viewed === "all" || (viewed === "watched" ? watched : !watched))
      );
    })
    .sort((a, b) =>
      sort === "views"
        ? (b.views ?? 0) - (a.views ?? 0)
        : sort === "duration"
          ? (b.durationSeconds ?? 0) - (a.durationSeconds ?? 0)
          : sort === "popular"
            ? (b.views ?? 0) /
                Math.max(
                  1,
                  Date.now() - new Date(b.publishedAt ?? b.createdAt).getTime()
                ) -
              (a.views ?? 0) /
                Math.max(
                  1,
                  Date.now() - new Date(a.publishedAt ?? a.createdAt).getTime()
                )
            : new Date(b.publishedAt ?? b.createdAt).getTime() -
              new Date(a.publishedAt ?? a.createdAt).getTime()
    );
  const reset = () => {
    setList("all");
    setSearch("");
    setGame("all");
    setPlaylist("all");
    setViewed("all");
    setSort("date");
  };
  const counts = {
    all: replays.length,
    encours: replays.filter(inProgress).length,
    favorite: replays.filter(replay => library.entries[replay.id]?.favorite)
      .length,
    later: replays.filter(replay => library.entries[replay.id]?.watchLater)
      .length,
  };
  const selectClass =
    "h-11 w-full min-w-0 rounded-xl border border-white/20 bg-zinc-950 px-3 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";
  const gridClass =
    preferences.gridSize === "compact"
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
      : preferences.gridSize === "large"
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-2 lg:grid-cols-3";
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main
        tabIndex={-1}
        id="contenu"
        className="public-page container pb-20 pt-10 sm:pt-14"
      >
        <p className="public-eyebrow flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Radio className="h-4 w-4" />
          {t("replays.library")}
        </p>
        <div className="public-page-heading mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-8">
          <div>
            <h1 className="text-4xl sm:text-6xl">{t("replays.title")}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-300">
              {t("replays.description")}
            </p>
          </div>
          <span className="modern-pill text-sm text-zinc-400">
            {t("replays.count", { count: filteredReplays.length })}
          </span>
        </div>
        <section
          className="public-filter-panel mt-7 border border-white/15 bg-white/[.025] p-4 sm:p-5"
          aria-label={t("replays.filters")}
        >
          <div
            className="public-list-tabs flex flex-wrap gap-2"
            aria-label={t("replays.myLists")}
          >
            {(
              [
                ["all", t("replays.all")],
                ["encours", t("replays.inProgress")],
                ["favorite", t("replays.favorites")],
                ["later", t("replays.watchLater")],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={list === mode}
                onClick={() => setList(mode)}
                className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold transition ${list === mode ? "border-white bg-white text-black" : "border-white/20 text-zinc-300 hover:border-white"}`}
              >
                {label}
                <span className="ml-2 opacity-60">{counts[mode]}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm leading-6 text-zinc-300">
            {library.error
              ? t("replays.syncUnavailable")
              : library.connected
                ? t("replays.synced")
                : t("replays.local")}
            {!library.connected && !library.error && (
              <a
                href="/api/twitch/login"
                className="ml-2 text-white underline underline-offset-4"
              >
                {t("replays.connectTwitch")}
              </a>
            )}
          </p>
          <div className="public-filter-grid mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm text-zinc-300 sm:col-span-2 lg:col-span-3">
              {t("replays.search")}
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder={t("replays.searchPlaceholder")}
                className={`${selectClass} mt-1.5`}
              />
            </label>
            <label className="text-sm text-zinc-300">
              {t("replays.gameSeries")}
              <select
                value={game}
                onChange={event => setGame(event.target.value)}
                className={`${selectClass} mt-1.5`}
              >
                <option value="all">{t("replays.allGames")}</option>
                {games.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-zinc-300">
              <span className="inline-flex items-center gap-1">
                <ListFilter className="h-3 w-3" />
                {t("replays.playlist")}
              </span>
              <select
                value={playlist}
                onChange={event => setPlaylist(event.target.value)}
                className={`${selectClass} mt-1.5`}
              >
                <option value="all">{t("replays.allPlaylists")}</option>
                {playlistsQuery.data?.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-zinc-300">
              <span className="inline-flex items-center gap-1">
                <ArrowDownUp className="h-3 w-3" />
                {t("replays.sortBy")}
              </span>
              <select
                value={sort}
                onChange={event => setSort(event.target.value as typeof sort)}
                className={`${selectClass} mt-1.5`}
              >
                <option value="date">{t("replays.recent")}</option>
                <option value="views">{t("replays.mostViewed")}</option>
                <option value="duration">{t("replays.longest")}</option>
                <option value="popular">{t("replays.popularity")}</option>
              </select>
            </label>
            <label className="text-sm text-zinc-300">
              {t("replays.watchedStatus")}
              <select
                value={viewed}
                onChange={event => setViewed(event.target.value)}
                className={`${selectClass} mt-1.5`}
              >
                <option value="all">{t("replays.allStatuses")}</option>
                <option value="unwatched">{t("replays.unwatched")}</option>
                <option value="watched">{t("replays.opened")}</option>
              </select>
            </label>
            <button
              type="button"
              onClick={reset}
              className="modern-button self-end border border-white/20 px-4 py-3 text-sm text-zinc-300 hover:border-white"
            >
              {t("replays.resetFilters")}
            </button>
          </div>
        </section>
        {replaysQuery.isLoading ? (
          <LoadingLogo label={t("common.loadingReplays")} />
        ) : replaysQuery.isError ? (
          <p role="alert" className="mt-9 text-red-200">
            {t("replays.loadError")}
          </p>
        ) : filteredReplays.length ? (
          <div className={`mt-9 grid gap-x-5 gap-y-9 ${gridClass}`}>
            {filteredReplays.map((replay, index) => (
              <ReplayCard
                key={replay.id}
                replay={replay}
                index={index}
                watched={hasWatchedReplay(replay.slug)}
                progressSeconds={progress[replay.slug]?.seconds ?? 0}
                flags={library.entries[replay.id]}
                disabled={library.disabled}
                onSetFlag={library.setFlag}
                showMetadata={preferences.showReplayMetadata}
                highQuality={preferences.highQualityThumbnails}
                playlists={(playlistsQuery.data ?? []).filter(playlist =>
                  playlist.replayIds.includes(replay.id)
                )}
              />
            ))}
          </div>
        ) : (
          <div className="mt-9 rounded-lg border border-dashed border-white/20 py-16 text-center">
            <CirclePlay className="mx-auto h-7 w-7 text-zinc-500" />
            <p className="mt-4 text-sm text-zinc-400">
              {list === "favorite"
                ? t("replays.favoriteEmpty")
                : list === "later"
                  ? t("replays.laterEmpty")
                  : t("replays.filtersEmpty")}
            </p>
            <button
              type="button"
              onClick={reset}
              className="mt-5 text-sm underline underline-offset-4"
            >
              {t("replays.viewAll")}
            </button>
          </div>
        )}
        <section className="mt-14 border-t border-white/10 pt-8">
          <p className="mb-4 text-sm font-semibold text-muted-foreground">
            {t("replays.findChannels")}
          </p>
          <SocialChannels variant="compact" />
        </section>
      </main>
    </div>
  );
}

function ReplayCard({
  replay,
  index,
  watched,
  progressSeconds,
  flags,
  disabled,
  onSetFlag,
  showMetadata,
  highQuality,
  playlists,
}: {
  replay: ReplayData;
  index: number;
  watched: boolean;
  progressSeconds: number;
  flags?: LibraryFlags;
  disabled: boolean;
  onSetFlag: (id: number, field: keyof LibraryFlags, value: boolean) => void;
  showMetadata: boolean;
  highQuality: boolean;
  playlists: Array<{ id: number; slug: string; title: string }>;
}) {
  const t = usePublicTranslation();
  const translatedEditorial = useAutoTranslatedTexts([replay.title]);
  const duration = formatReplayDuration(replay.durationSeconds);
  const downloadableSource = getVideoSources(
    replay.videoUrl,
    replay.videoSources
  ).find(source => source.url.startsWith("/manus-storage/"));
  const externalReplay = getExternalReplay(replay.videoUrl);
  const recent =
    Date.now() - new Date(replay.publishedAt ?? replay.createdAt).getTime() <
    7 * 24 * 60 * 60 * 1000;
  const progress = replay.durationSeconds
    ? Math.min(100, (progressSeconds / replay.durationSeconds) * 100)
    : 0;
  return (
    <article className="modern-media-card group min-w-0">
      <Link href={`/watch/${replay.slug}`} className="block">
        <div className="modern-card-image relative aspect-video overflow-hidden border border-white/10 bg-zinc-900">
          {replay.thumbnailUrl ? (
            <img
              src={replay.thumbnailUrl}
              alt=""
              loading={highQuality ? "eager" : "lazy"}
              decoding="async"
              width={640}
              height={360}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-zinc-700 to-black" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-black/40">
            <Play className="h-3.5 w-3.5 fill-current" />
          </div>
          <div className="absolute left-3 right-3 top-3 flex flex-wrap gap-2">
            {recent && (
              <span className="rounded bg-black/75 px-2 py-1 text-xs font-semibold text-emerald-200">
                {t("common.new")}
              </span>
            )}
            {!watched && (
              <span className="inline-flex items-center gap-1 rounded bg-black/75 px-2 py-1 text-xs text-amber-100">
                <EyeOff className="h-3 w-3" />
                {t("replays.unwatched")}
              </span>
            )}
          </div>
          {duration && (
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded bg-black/85 px-2.5 py-1.5 text-sm font-bold tabular-nums text-white shadow-lg">
              <Clock3 className="h-4 w-4" />
              {duration}
            </span>
          )}
          {progress > 0 && progress < 100 && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-black/70">
              <div
                className="h-full bg-amber-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
        <h2 className="mt-4 text-xl font-semibold leading-7 tracking-[-.02em]">
          {translatedEditorial[0] || replay.title}
        </h2>
      </Link>
      <p className="mt-2 flex flex-wrap gap-2 text-sm text-zinc-300">
        <span>{formatReplayDate(replay.publishedAt ?? replay.createdAt)}</span>
        <span className="inline-flex items-center gap-1">
          <Eye className="h-3 w-3" />
          {replay.views ?? 0} vue{(replay.views ?? 0) > 1 ? "s" : ""}
        </span>
        {watched && (
          <span className="text-emerald-300">{t("common.watched")}</span>
        )}
      </p>
      {showMetadata && (
        <ReplayMetadata game={replay.game} playlists={playlists} />
      )}
      <ReplayLibraryActions
        replayId={replay.id}
        flags={flags}
        disabled={disabled}
        onSetFlag={onSetFlag}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {downloadableSource ? (
          <a
            href={downloadableSource.url}
            download={`luxsword-streaming-${replay.slug}-${downloadableSource.quality}.mp4`}
            className="inline-flex min-h-9 items-center gap-1.5 text-xs text-zinc-300 hover:text-white"
          >
            <Download className="h-3 w-3" />
            {t("common.download")}
          </a>
        ) : externalReplay ? (
          <a
            href={replay.videoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm text-zinc-300 hover:text-white"
          >
            <ExternalLink className="h-3 w-3" />
            Ouvrir {externalReplay.label}
            <ArrowUpRight className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-xs text-zinc-500">
            {t("common.downloadUnavailable")}
          </span>
        )}
      </div>
    </article>
  );
}
