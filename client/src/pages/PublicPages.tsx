import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  ArrowUpRight,
  CirclePlay,
  Clock3,
  ExternalLink,
  ListVideo,
  Radio,
  Search,
  Sparkles,
} from "lucide-react";
import PublicHeader from "@/components/PublicHeader";
import { usePublicTranslation } from "@/hooks/usePublicTranslation";
import { useAutoTranslatedTexts } from "@/hooks/useAutoTranslatedTexts";
import { SocialChannels } from "@/components/SocialChannels";
import AnnouncementVideo from "@/components/AnnouncementVideo";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { matchesSearch } from "@shared/search";
import { officialChannels } from "@shared/socialChannels";
import {
  formatReplayDate,
  getAnnouncementImages,
  getAnnouncementVideos,
} from "@shared/replays";
import { formatReplayDuration } from "@shared/replayDisplay";
import ReplayMetadata from "@/components/ReplayMetadata";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";

type ReplayCardData = {
  id: number;
  slug: string;
  title: string;
  thumbnailUrl: string | null;
  description: string | null;
  game?: string | null;
  durationSeconds: number | null;
  views?: number;
  publishedAt: Date | null;
  createdAt: Date;
};
type PlaylistCardData = {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  isPinned: number;
  isFeatured: number;
  replayIds?: number[];
};
type PublicHighlight = {
  id: number;
  kind: "pinned" | "featured";
  contentType: "replay" | "playlist" | "announcement";
  title: string;
  description: string | null;
  href: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
};

function PublicPage({
  eyebrow,
  title,
  description,
  children,
  legacyPresentation = false,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  legacyPresentation?: boolean;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main
        tabIndex={-1}
        id="contenu"
        className={
          legacyPresentation
            ? "container pb-20 pt-10 sm:pt-14"
            : "public-page container pb-20 pt-10 sm:pt-14"
        }
      >
        <div className="grid-fade pointer-events-none absolute inset-x-0 top-[73px] h-64 opacity-50" />
        <div
          className={
            legacyPresentation
              ? "relative border-b border-white/10 pb-8"
              : "public-page-heading relative border-b border-white/10 pb-8"
          }
        >
          <p
            className={
              legacyPresentation
                ? "lbl text-muted-foreground"
                : "public-eyebrow lbl text-muted-foreground"
            }
          >
            {eyebrow}
          </p>
          <h1
            className={
              legacyPresentation
                ? "mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-6xl"
                : "mt-3 text-4xl font-extrabold tracking-[-.04em] sm:text-6xl"
            }
          >
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">
            {description}
          </p>
        </div>
        {children}
      </main>
    </div>
  );
}

function ReplayGrid({ replays }: { replays: ReplayCardData[] }) {
  const { showReplayMetadata } = useUserPreferences();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  return replays.length ? (
    <div className="mt-9 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {replays.map(replay => {
        const duration = formatReplayDuration(replay.durationSeconds);
        return (
          <div key={replay.id} className="modern-media-card min-w-0">
            <Link href={`/watch/${replay.slug}`} className="group block">
              <article>
                <div className="modern-card-image relative aspect-video overflow-hidden border border-white/10 bg-zinc-900">
                  {replay.thumbnailUrl ? (
                    <img
                      src={replay.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
                    />
                  ) : (
                    <div className="h-full w-full bg-[radial-gradient(circle_at_30%_45%,#717171_0%,#202020_28%,#080808_68%)]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-black/30">
                    <CirclePlay className="h-4 w-4" />
                  </div>
                  {duration && (
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded bg-black/85 px-2.5 py-1.5 text-sm font-bold tabular-nums text-white shadow-lg">
                      <Clock3 className="h-4 w-4" />
                      {duration}
                    </span>
                  )}
                </div>
                <h2 className="mt-4 text-xl font-semibold leading-7 tracking-[-.02em] transition group-hover:text-zinc-300">
                  {replay.title}
                </h2>
                <p className="mt-2 flex items-center gap-2 lbl text-muted-foreground">
                  <span>
                    {formatReplayDate(replay.publishedAt ?? replay.createdAt)}
                  </span>
                  <span>
                    · {replay.views ?? 0} vue
                    {(replay.views ?? 0) > 1 ? "s" : ""}
                  </span>
                </p>
              </article>
            </Link>
            {showReplayMetadata && (
              <ReplayMetadata
                game={replay.game}
                playlists={(playlistsQuery.data ?? []).filter(playlist =>
                  playlist.replayIds.includes(replay.id)
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  ) : (
    <div className="mt-9 border border-dashed border-white/20 py-14 text-center lbl text-muted-foreground">
      Aucun résultat pour le moment.
    </div>
  );
}

function PlaylistGrid({ playlists }: { playlists: PlaylistCardData[] }) {
  const t = usePublicTranslation();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {playlists.map((playlist, index) => (
        <Link
          key={playlist.id}
          href={`/playlist/${playlist.slug}`}
          className="group relative min-h-64 overflow-hidden border border-white/20 bg-black p-6 transition hover:-translate-y-1 hover:border-white/70"
        >
          {playlist.thumbnailUrl ? (
            <img
              src={playlist.thumbnailUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-[1.04] group-hover:opacity-100"
            />
          ) : (
            <div
              className={`absolute inset-0 bg-[radial-gradient(circle_at_${30 + index * 12}%_35%,#7c3aed_0%,#1d4ed8_34%,#09090b_78%)]`}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" />
          <div className="relative flex h-full flex-col justify-between">
            <p className="lbl text-white">
              {playlist.isPinned
                ? "Épinglée"
                : playlist.isFeatured
                  ? "À la une"
                  : "Collection"}
            </p>
            <div>
              <h2 className="text-2xl font-extrabold tracking-[-.055em]">
                {playlist.title}
              </h2>
              <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-200">
                {playlist.description}
              </p>
              <p className="mt-4 inline-flex items-center gap-1.5 border border-white/35 bg-black/35 px-2 py-1 lbl text-white">
                <ListVideo className="h-3 w-3" />
                {playlist.replayIds?.length ?? 0} vidéo
                {(playlist.replayIds?.length ?? 0) > 1 ? "s" : ""}
              </p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

export function FeaturedPage() {
  const t = usePublicTranslation();
  const highlightsQuery = trpc.featured.listPublic.useQuery(undefined, {
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const highlights = highlightsQuery.data ?? [];
  return (
    <PublicPage
      eyebrow={t("public.featured")}
      title={t("public.featured")}
      description={t("public.featured")}
    >
      <section className="pt-9">
        {highlights.length ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {highlights.map(highlight => (
              <PublicHighlightCard
                key={`${highlight.contentType}-${highlight.id}`}
                highlight={highlight}
              />
            ))}
          </div>
        ) : (
          <div className="border border-dashed border-white/20 p-8">
            <p className="lbl text-muted-foreground">
              Aucune sélection pour le moment
            </p>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Depuis l’administration, publiez puis choisissez une annonce, une
              rediffusion ou une playlist à épingler ou à mettre à la une.
            </p>
          </div>
        )}
      </section>
    </PublicPage>
  );
}

function PublicHighlightCard({ highlight }: { highlight: PublicHighlight }) {
  const t = usePublicTranslation();
  const translatedEditorial = useAutoTranslatedTexts([
    highlight.title,
    highlight.description ?? "",
  ]);
  const displayTitle = translatedEditorial[0] || highlight.title;
  const displayDescription = translatedEditorial[1] || highlight.description;
  const duration = formatReplayDuration(highlight.durationSeconds);
  const typeLabel =
    highlight.contentType === "replay"
      ? t("public.replay")
      : highlight.contentType === "playlist"
        ? t("public.playlist")
        : t("public.announcement");
  return (
    <Link
      href={highlight.href}
      className={
        highlight.contentType === "playlist"
          ? "group relative min-h-72 overflow-hidden border border-white/20 bg-black p-6 transition hover:-translate-y-1 hover:border-white/70"
          : "modern-feature-card group relative overflow-hidden border border-white/20 bg-black p-6 transition hover:border-white/40 motion-reduce:transition-none"
      }
    >
      {highlight.thumbnailUrl ? (
        <img
          src={highlight.thumbnailUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover opacity-70 transition duration-300 group-hover:scale-[1.03] group-hover:opacity-90 motion-reduce:transform-none motion-reduce:transition-none"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,#353535_0%,#111_48%,#000_100%)]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/10" />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 lbl text-white">
            <Sparkles className="h-3.5 w-3.5" />
            {highlight.kind === "pinned"
              ? "Épinglé · Premier"
              : "À la une · Second"}
          </p>
          <span
            className={
              highlight.contentType === "playlist"
                ? "border border-white/30 bg-black/35 px-2 py-1 lbl text-white"
                : "modern-pill border border-white/30 bg-black/35 px-2 py-1 lbl text-white"
            }
          >
            {typeLabel}
          </span>
        </div>
        <div>
          <h2 className="text-3xl font-extrabold tracking-[-.06em]">
            {displayTitle}
          </h2>
          {displayDescription && (
            <p className="mt-3 line-clamp-3 text-sm leading-6 text-zinc-200">
              {displayDescription}
            </p>
          )}
          <div className="mt-5 flex items-center justify-between lbl text-zinc-300">
            {duration ? (
              <span className="flex items-center gap-1.5">
                <Clock3 className="h-3.5 w-3.5" />
                {duration}
              </span>
            ) : (
              <span>{typeLabel}</span>
            )}
            <ArrowUpRight className="h-4 w-4 text-white" />
          </div>
        </div>
      </div>
    </Link>
  );
}

export function AnnouncementsPage() {
  const announcementsQuery = trpc.announcements.listPublished.useQuery();
  const announcements = announcementsQuery.data ?? [];
  return (
    <PublicPage
      eyebrow="Fil d’information"
      title="Annonces"
      description="Toutes les nouvelles, informations et publications de Luxsword."
    >
      <section className="announcement-page-grid mt-7 grid gap-3 md:grid-cols-2">
        {announcements.length ? (
          announcements.map(announcement => {
            const images = getAnnouncementImages(
              announcement.imageUrl,
              announcement.imageUrls
            );
            const videos = getAnnouncementVideos(announcement.videoUrls);
            return (
              <article
                key={announcement.id}
                className={`modern-content-card home-announcement-card home-announcement-card-compact max-h-[30rem] overflow-y-auto border ${announcement.isPinned ? "border-white/35 bg-white/[.06]" : "border-white/10 bg-black/20"}`}
              >
                {images.length ? (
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
                        className="h-auto aspect-auto w-full object-contain filter-none transition duration-500"
                      />
                    ))}
                  </div>
                ) : null}
                {videos.length ? (
                  <div className="grid gap-2 bg-black p-2">
                    {videos.map((video, index) => (
                      <AnnouncementVideo
                        key={`${video.url}-${index}`}
                        video={video}
                        index={index}
                      />
                    ))}
                  </div>
                ) : null}
                <div className="relative p-5">
                  <span
                    className={`absolute bottom-0 left-0 top-0 w-0.5 ${announcement.isPinned ? "bg-white" : "bg-white/25"}`}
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
                  {getLiveAnnouncementUrl(announcement) && (
                    <a
                      href={getLiveAnnouncementUrl(announcement)!}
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
          })
        ) : (
          <div className="border border-dashed border-white/20 p-8 text-sm text-zinc-400">
            Les prochaines annonces de Luxsword seront affichées ici.
          </div>
        )}
      </section>
    </PublicPage>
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

export function PlaylistsPage() {
  const t = usePublicTranslation();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  const playlists = playlistsQuery.data ?? [];
  return (
    <PublicPage
      eyebrow={t("public.playlist")}
      title={t("public.playlist")}
      description="Explore les rediffusions de Luxsword par collection et par aventure."
      legacyPresentation
    >
      <section className="mt-9">
        {playlists.length ? (
          <PlaylistGrid playlists={playlists} />
        ) : (
          <div className="col-span-full border border-dashed border-white/20 py-14 text-center lbl text-muted-foreground">
            Les playlists de Luxsword arriveront ici.
          </div>
        )}
      </section>
    </PublicPage>
  );
}

export function ChannelsPage() {
  const t = usePublicTranslation();
  // Keep shared branded cards untouched: only this page owns the orbit layout.
  const cardClasses =
    "min-w-0 [&>div]:!grid-cols-1 [&>div>a]:min-h-48 [&>div>a]:p-3 sm:[&>div>a]:p-5 [&>div>a]:motion-reduce:transform-none [&>div>a]:motion-reduce:transition-none [&>div>a]:focus-visible:outline-2 [&>div>a]:focus-visible:outline-offset-4 [&>div>a]:focus-visible:outline-white [&>div>a>div:first-child>span]:h-12 [&>div>a>div:first-child>span]:w-12 sm:[&>div>a>div:first-child>span]:h-16 sm:[&>div>a>div:first-child>span]:w-16 [&_svg]:shrink-0 [&>div>a>div:first-child>span>svg]:h-8 [&>div>a>div:first-child>span>svg]:w-8 sm:[&>div>a>div:first-child>span>svg]:h-11 sm:[&>div>a>div:first-child>span>svg]:w-11 [&>div>a>div:last-child>p:first-child]:text-xl sm:[&>div>a>div:last-child>p:first-child]:text-2xl [&>div>a>div:last-child>p:last-child]:leading-relaxed [&>div>a>div:last-child>p:last-child]:tracking-[.06em]";

  return (
    <PublicPage
      eyebrow="Communauté"
      title="Réseaux sociaux"
      description="Retrouve Luxsword sur les plateformes officielles. Choisis ta plateforme et rejoins la communauté."
    >
      <section
        aria-label="Mes réseaux officiels Luxsword"
        className="relative mx-auto mt-9 max-w-5xl pb-4 sm:mt-12"
      >
        <h2 className="mb-5 font-[Unbounded] text-lg font-bold uppercase tracking-tight text-white sm:text-xl">
          Mes réseaux
        </h2>
        <div className="grid grid-cols-2 items-stretch gap-x-3 gap-y-6 sm:gap-x-6 lg:grid-cols-[minmax(0,1fr)_224px_minmax(0,1fr)] lg:gap-x-8 lg:gap-y-8">
          {officialChannels.slice(0, 2).map((channel, index) => (
            <div
              key={channel.id}
              role="group"
              aria-label={`${channel.label} de Luxsword — s’ouvre dans un nouvel onglet`}
              className={`${cardClasses} ${index === 0 ? "col-start-1 row-start-1" : "col-start-2 row-start-1 lg:col-start-3"}`}
            >
              <SocialChannels channels={[channel]} />
            </div>
          ))}

          {/* A dedicated grid cell reserves space for the channel avatar at every size. */}
          <div className="pointer-events-none relative col-span-2 col-start-1 row-start-2 flex items-center justify-center py-2 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:py-0">
            <div
              aria-hidden="true"
              className="absolute inset-x-8 top-1/2 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent lg:inset-x-0"
            />
            <div className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full border border-white/30 bg-background p-1.5 shadow-[0_0_40px_rgba(255,255,255,.08),inset_0_0_24px_rgba(255,255,255,.04)] ring-1 ring-white/10 ring-offset-8 ring-offset-background lg:h-52 lg:w-52">
              <img
                src="/manus-storage/MOI_ameliore_c1231eeb.webp"
                alt="Logo de la chaîne Luxsword"
                className="h-full w-full rounded-full object-cover"
              />
            </div>
          </div>

          {officialChannels.slice(2).map((channel, index) => (
            <div
              key={channel.id}
              role="group"
              aria-label={`${channel.label} de Luxsword — s’ouvre dans un nouvel onglet`}
              className={`${cardClasses} ${index === 0 ? "col-start-1 row-start-3 lg:row-start-2" : "col-start-2 row-start-3 lg:col-start-3 lg:row-start-2"}`}
            >
              <SocialChannels channels={[channel]} />
            </div>
          ))}
        </div>
        <p className="mt-8 text-center lbl leading-5 text-muted-foreground">
          Lives, vidéos, moments & communauté · Liens officiels
        </p>
      </section>
    </PublicPage>
  );
}

export function SearchPage() {
  const t = usePublicTranslation();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const initialQuery = new URLSearchParams(search).get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const replaysQuery = trpc.replays.listPublished.useQuery();
  const announcementsQuery = trpc.announcements.listPublished.useQuery();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  useEffect(() => setQuery(initialQuery), [initialQuery]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setLocation(
      query.trim()
        ? `/recherche?q=${encodeURIComponent(query.trim())}`
        : "/recherche"
    );
  };
  const results = useMemo(
    () => ({
      replays: (replaysQuery.data ?? []).filter(item =>
        matchesSearch(initialQuery, item.title, item.description)
      ),
      announcements: (announcementsQuery.data ?? []).filter(item =>
        matchesSearch(initialQuery, item.title, item.content)
      ),
      playlists: (playlistsQuery.data ?? []).filter(item =>
        matchesSearch(initialQuery, item.title, item.description)
      ),
      channels: officialChannels.filter(item =>
        matchesSearch(initialQuery, item.label, item.detail)
      ),
    }),
    [
      announcementsQuery.data,
      initialQuery,
      playlistsQuery.data,
      replaysQuery.data,
    ]
  );
  const total =
    results.replays.length +
    results.announcements.length +
    results.playlists.length +
    results.channels.length;
  return (
    <PublicPage
      eyebrow={t("public.announcement")}
      title="Trouver sur le site"
      description="Recherche une rediffusion, une annonce, une playlist ou une chaîne officielle."
    >
      <form
        onSubmit={submit}
        className="public-filter-panel mt-8 flex flex-wrap gap-3 p-4 sm:p-5"
      >
        <div className="relative min-w-0 basis-full flex-1 sm:basis-0">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={event => setQuery(event.target.value)}
            className="h-12 rounded-xl border-white/20 bg-zinc-950 pl-11"
            placeholder="Ex. Dragon Ball, annonce, Twitch…"
          />
        </div>
        <button
          type="submit"
          className="modern-button min-h-12 w-full bg-white px-5 lbl text-black sm:w-auto"
        >
          Rechercher
        </button>
      </form>
      {initialQuery ? (
        <p className="mt-6 lbl text-muted-foreground">
          {total} résultat{total > 1 ? "s" : ""} pour « {initialQuery} »
        </p>
      ) : (
        <p className="mt-6 text-sm text-zinc-400">
          Saisis un mot pour afficher les résultats correspondants.
        </p>
      )}
      <div className="mt-8 space-y-10">
        {results.replays.length ? (
          <SearchGroup label="Rediffusions">
            <ReplayGrid replays={results.replays} />
          </SearchGroup>
        ) : null}
        {results.announcements.length ? (
          <SearchGroup label="Annonces">
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {results.announcements.map(item => (
                <Link
                  key={item.id}
                  href="/annonces"
                  className="modern-content-card border border-white/10 p-5 transition hover:border-white/40 motion-reduce:transition-none"
                >
                  <p className="lbl text-muted-foreground">Annonce</p>
                  <h2 className="mt-2 text-xl font-bold">{item.title}</h2>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-400">
                    {item.content}
                  </p>
                </Link>
              ))}
            </div>
          </SearchGroup>
        ) : null}
        {results.playlists.length ? (
          <SearchGroup label="Playlists">
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {results.playlists.map(item => (
                <Link
                  key={item.id}
                  href={`/playlist/${item.slug}`}
                  className="border border-white/10 p-5 transition hover:border-white"
                >
                  <p className="lbl text-muted-foreground">Playlist</p>
                  <h2 className="mt-2 text-xl font-bold">{item.title}</h2>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-400">
                    {item.description}
                  </p>
                </Link>
              ))}
            </div>
          </SearchGroup>
        ) : null}
        {results.channels.length ? (
          <SearchGroup label="Mes réseaux">
            <div className="mt-4">
              <SocialChannels variant="compact" channels={results.channels} />
            </div>
          </SearchGroup>
        ) : null}
        {initialQuery && !total ? (
          <div className="border border-dashed border-white/20 p-8 text-center text-sm text-zinc-400">
            Aucun résultat. Essaie un autre mot-clé.
          </div>
        ) : null}
      </div>
    </PublicPage>
  );
}

function SearchGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <p className="lbl text-muted-foreground">{label}</p>
      {children}
    </section>
  );
}
