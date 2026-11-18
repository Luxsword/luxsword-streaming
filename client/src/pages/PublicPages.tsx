import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  ArrowUpRight,
  Bell,
  Download,
  CirclePlay,
  Clock3,
  ListVideo,
  Radio,
  Search,
  Sparkles,
  Smartphone,
} from "lucide-react";
import PublicHeader from "@/components/PublicHeader";
import { SocialChannels } from "@/components/SocialChannels";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { matchesSearch } from "@shared/search";
import { officialChannels } from "@shared/socialChannels";
import { ReplayNotificationSettings } from "@/components/ReplayNotifications";
import {
  formatReplayDate,
  getAnnouncementImages,
  getAnnouncementVideos,
  getExternalEmbedUrl,
  getExternalReplay,
} from "@shared/replays";
import { formatReplayDuration } from "@shared/replayDisplay";

type ReplayCardData = {
  id: number;
  slug: string;
  title: string;
  thumbnailUrl: string | null;
  description: string | null;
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
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main className="container pb-20 pt-10 sm:pt-14">
        <div className="grid-fade pointer-events-none absolute inset-x-0 top-[73px] h-64 opacity-50" />
        <div className="relative border-b border-white/10 pb-8">
          <p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">
            {eyebrow}
          </p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-6xl">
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
  return replays.length ? (
    <div className="mt-9 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {replays.map(replay => {
        const duration = formatReplayDuration(replay.durationSeconds);
        return (
          <Link
            key={replay.id}
            href={`/watch/${replay.slug}`}
            className="group block"
          >
            <article>
              <div className="relative aspect-video overflow-hidden border border-white/10 bg-zinc-900">
                {replay.thumbnailUrl ? (
                  <img
                    src={replay.thumbnailUrl}
                    alt=""
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="h-full w-full bg-[radial-gradient(circle_at_30%_45%,#717171_0%,#202020_28%,#080808_68%)]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-black/30">
                  <CirclePlay className="h-4 w-4" />
                </div>
                {duration && (
                  <span className="absolute bottom-3 right-3 flex items-center gap-1 bg-black/65 px-2 py-1 font-mono text-[9px] uppercase tracking-[.1em] text-white">
                    <Clock3 className="h-3 w-3" />
                    {duration}
                  </span>
                )}
              </div>
              <h2 className="mt-4 text-lg font-bold leading-5 tracking-[-.045em] transition group-hover:text-zinc-300">
                {replay.title}
              </h2>
              <p className="mt-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">
                <span>
                  {formatReplayDate(replay.publishedAt ?? replay.createdAt)}
                </span>
                <span>
                  · {replay.views ?? 0} vue{(replay.views ?? 0) > 1 ? "s" : ""}
                </span>
              </p>
            </article>
          </Link>
        );
      })}
    </div>
  ) : (
    <div className="mt-9 border border-dashed border-white/20 py-14 text-center font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">
      Aucun résultat pour le moment.
    </div>
  );
}

function PlaylistGrid({ playlists }: { playlists: PlaylistCardData[] }) {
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
            <p className="font-mono text-[10px] uppercase tracking-[.14em] text-white">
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
              <p className="mt-4 inline-flex items-center gap-1.5 border border-white/35 bg-black/35 px-2 py-1 font-mono text-[9px] uppercase tracking-[.12em] text-white">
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
  const highlightsQuery = trpc.featured.listPublic.useQuery();
  const highlights = highlightsQuery.data ?? [];
  return (
    <PublicPage
      eyebrow="Sélection"
      title="À la une"
      description="Le contenu épinglé par Luxsword apparaît en premier, suivi de la sélection À la une."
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
            <p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">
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
  const duration = formatReplayDuration(highlight.durationSeconds);
  const typeLabel =
    highlight.contentType === "replay"
      ? "Rediffusion"
      : highlight.contentType === "playlist"
        ? "Playlist"
        : "Annonce";
  return (
    <Link
      href={highlight.href}
      className="group relative min-h-72 overflow-hidden border border-white/20 bg-black p-6 transition hover:-translate-y-1 hover:border-white/70"
    >
      {highlight.thumbnailUrl ? (
        <img
          src={highlight.thumbnailUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-[1.04] group-hover:opacity-90"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,#353535_0%,#111_48%,#000_100%)]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/10" />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.15em] text-white">
            <Sparkles className="h-3.5 w-3.5" />
            {highlight.kind === "pinned"
              ? "Épinglé · Premier"
              : "À la une · Second"}
          </p>
          <span className="border border-white/30 bg-black/35 px-2 py-1 font-mono text-[9px] uppercase tracking-[.12em] text-white">
            {typeLabel}
          </span>
        </div>
        <div>
          <h2 className="text-3xl font-extrabold tracking-[-.06em]">
            {highlight.title}
          </h2>
          {highlight.description && (
            <p className="mt-3 line-clamp-3 text-sm leading-6 text-zinc-200">
              {highlight.description}
            </p>
          )}
          <div className="mt-5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[.13em] text-zinc-300">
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
      <section className="announcement-page-grid mt-7 grid gap-3 lg:grid-cols-2">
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
                className={`announcement-page-card overflow-hidden border ${announcement.isPinned ? "border-white/35 bg-white/[.06]" : "border-white/10 bg-black/20"}`}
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
                        className={`${images.length === 1 ? "aspect-[16/7]" : "aspect-square"} announcement-page-image w-full object-cover filter-none`}
                      />
                    ))}
                  </div>
                ) : null}
                {videos.length ? (
                  <div className="grid gap-3 bg-black p-3">
                    {videos.map((video, index) => {
                      const external = getExternalReplay(video.url);
                      return external ? (
                        <iframe
                          key={`${video.url}-${index}`}
                          src={getExternalEmbedUrl(
                            external,
                            window.location.hostname
                          )}
                          title={`Vidéo ${index + 1} de l’annonce`}
                          className="aspect-video w-full border-0"
                          allow="autoplay; fullscreen"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          key={`${video.url}-${index}`}
                          src={video.url}
                          poster={video.thumbnailUrl ?? undefined}
                          className="w-full"
                          controls
                          playsInline
                          preload="metadata"
                        />
                      );
                    })}
                  </div>
                ) : null}
                <div className="relative p-4 sm:p-5">
                  <span
                    className={`absolute bottom-0 left-0 top-0 w-0.5 ${announcement.isPinned ? "bg-white" : "bg-white/25"}`}
                  />
                  <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">
                    <Bell className="h-3.5 w-3.5" />
                    {announcement.isPinned
                      ? "Épinglée"
                      : announcement.isFeatured
                        ? "À la une"
                        : "Annonce"}
                  </p>
                  <h2 className="mt-3 text-2xl font-extrabold tracking-[-.055em]">
                    {announcement.title}
                  </h2>
                  <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-zinc-300">
                    {announcement.content}
                  </p>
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

export function PlaylistsPage() {
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  const playlists = playlistsQuery.data ?? [];
  return (
    <PublicPage
      eyebrow="Bibliothèque"
      title="Playlists"
      description="Explore les rediffusions de Luxsword par collection et par aventure."
    >
      <section className="mt-9">
        {playlists.length ? (
          <PlaylistGrid playlists={playlists} />
        ) : (
          <div className="col-span-full border border-dashed border-white/20 py-14 text-center font-mono text-xs uppercase tracking-[.16em] text-muted-foreground">
            Les playlists de Luxsword arriveront ici.
          </div>
        )}
      </section>
    </PublicPage>
  );
}

export function ChannelsPage() {
  // Keep shared branded cards untouched: only this page owns the orbit layout.
  const cardClasses =
    "min-w-0 [&>div]:!grid-cols-1 [&>div>a]:min-h-48 [&>div>a]:p-3 sm:[&>div>a]:p-5 [&>div>a]:motion-reduce:transform-none [&>div>a]:motion-reduce:transition-none [&>div>a]:focus-visible:outline-2 [&>div>a]:focus-visible:outline-offset-4 [&>div>a]:focus-visible:outline-white [&>div>a>div:first-child>span]:h-12 [&>div>a>div:first-child>span]:w-12 sm:[&>div>a>div:first-child>span]:h-16 sm:[&>div>a>div:first-child>span]:w-16 [&_svg]:shrink-0 [&>div>a>div:first-child>span>svg]:h-8 [&>div>a>div:first-child>span>svg]:w-8 sm:[&>div>a>div:first-child>span>svg]:h-11 sm:[&>div>a>div:first-child>span>svg]:w-11 [&>div>a>div:last-child>p:first-child]:text-xl sm:[&>div>a>div:last-child>p:first-child]:text-2xl [&>div>a>div:last-child>p:last-child]:leading-relaxed [&>div>a>div:last-child>p:last-child]:tracking-[.06em]";

  return (
    <PublicPage
      eyebrow="Communauté"
      title="Mes chaînes"
      description="Retrouve Luxsword sur les plateformes officielles. Choisis ta plateforme et rejoins la communauté."
    >
      <section
        aria-label="Les quatre chaînes officielles de Luxsword"
        className="relative mx-auto mt-9 max-w-5xl pb-4 sm:mt-12"
      >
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
        <p className="mt-8 text-center font-mono text-[10px] uppercase leading-5 tracking-[.12em] text-muted-foreground">
          Lives, vidéos, moments & communauté · Liens officiels
        </p>
      </section>
    </PublicPage>
  );
}

export function HelpPage() {
  return (
    <PublicPage
      eyebrow="Application"
      title="Installer Luxsword Streaming"
      description="Ajoute Luxsword Streaming à ton écran d’accueil pour l’ouvrir comme une application, sans passer par un store."
    >
      <section className="mt-9 grid gap-4 md:grid-cols-2">
        <article className="border border-white/15 bg-white/[.03] p-6">
          <div className="flex items-center gap-3"><Smartphone className="h-6 w-6" /><h2 className="text-2xl font-bold">iPhone et iPad</h2></div>
          <ol className="mt-6 space-y-4 text-sm leading-6 text-zinc-300">
            <li><strong className="text-white">1.</strong> Ouvre luxsword-streaming.com dans Safari.</li>
            <li><strong className="text-white">2.</strong> Appuie sur le bouton <strong className="text-white">Partager</strong> de Safari.</li>
            <li><strong className="text-white">3.</strong> Choisis <strong className="text-white">Sur l’écran d’accueil</strong>, puis ajoute l’application.</li>
          </ol>
          <p className="mt-5 border-l-2 border-white/40 pl-3 text-xs leading-5 text-zinc-400">L’installation PWA sur iPhone se fait depuis Safari. La première ouverture doit être effectuée avec une connexion internet.</p>
        </article>
        <article className="border border-white/15 bg-white/[.03] p-6">
          <div className="flex items-center gap-3"><Download className="h-6 w-6" /><h2 className="text-2xl font-bold">Android et ordinateur</h2></div>
          <ol className="mt-6 space-y-4 text-sm leading-6 text-zinc-300">
            <li><strong className="text-white">1.</strong> Pour installer l’application complète sur PC, ouvre le site dans Chrome ou Edge.</li>
            <li><strong className="text-white">2.</strong> Appuie sur <strong className="text-white">Installer</strong> dans le bandeau qui apparaît en bas.</li>
            <li><strong className="text-white">3.</strong> Confirme l’installation. L’icône Luxsword Streaming sera ajoutée à tes applications.</li>
          </ol>
          <p className="mt-5 border-l-2 border-white/40 pl-3 text-xs leading-5 text-zinc-400">Si le bandeau n’apparaît pas, ouvre le menu du navigateur puis choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>
          <p className="mt-4 border-l-2 border-fuchsia-300/50 pl-3 text-xs leading-5 text-zinc-300"><strong className="text-white">Ouvrir au démarrage :</strong> dans Chrome ou Edge, ouvre les réglages de l’application installée, puis active l’option d’ouverture au démarrage si elle est proposée. Sur Windows, tu peux aussi placer le raccourci dans les applications de démarrage.</p>
        </article>
      </section>
      <section className="mt-4 border border-fuchsia-300/20 bg-fuchsia-950/15 p-6">
        <div className="flex items-center gap-3"><Bell className="h-5 w-5 text-fuchsia-200" /><h2 className="text-xl font-bold">Nouvelles rediffusions</h2></div>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-300">Active les notifications pour recevoir une alerte quand une nouvelle rediffusion est publiée. Tu peux les désactiver à tout moment.</p>
        <div className="mt-5"><ReplayNotificationSettings /></div>
      </section>
      <section className="mt-4 border border-white/15 bg-white/[.03] p-6">
        <div className="flex items-center gap-3"><Smartphone className="h-5 w-5" /><h2 className="text-xl font-bold">Navigateurs compatibles</h2></div>
        <p className="mt-3 text-sm leading-6 text-zinc-300">Luxsword Streaming fonctionne sur toutes les plateformes avec les navigateurs récents. Le bouton d’installation peut avoir un nom différent selon le navigateur : « Installer », « Ajouter à l’écran d’accueil » ou « Ajouter au Dock ».</p>
        <div className="mt-5 grid gap-3 text-sm md:grid-cols-3">
          <div className="border border-white/10 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[.14em] text-white">PC, Mac et Chromebook</p>
            <p className="mt-3 leading-6 text-zinc-300"><strong className="text-white">Chrome (Google)</strong> et <strong className="text-white">Edge</strong> proposent l’installation PWA complète. Sur <strong className="text-white">Opera GX</strong>, comme sur Opera et Firefox desktop, le bouton d’installation autonome peut ne pas exister : utilise alors un favori ou un raccourci du site. Sur <strong className="text-white">Safari macOS Sonoma ou plus récent</strong>, utilise « Fichier &gt; Ajouter au Dock ».</p>
          </div>
          <div className="border border-white/10 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[.14em] text-white">Android</p>
            <p className="mt-3 leading-6 text-zinc-300"><strong className="text-white">Chrome (Google)</strong>, <strong className="text-white">Edge</strong>, <strong className="text-white">Opera</strong>, <strong className="text-white">Opera GX</strong> et <strong className="text-white">Firefox</strong> permettent d’ouvrir le site sur Android ; selon le navigateur, le menu propose « Installer » ou « Ajouter à l’écran d’accueil ».</p>
          </div>
          <div className="border border-white/10 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[.14em] text-white">iPhone et iPad · Safari ou Chrome</p>
            <p className="mt-3 leading-6 text-zinc-300"><strong className="text-white">Safari</strong> : ouvre le menu Partager, choisis « Sur l’écran d’accueil », puis active « Ouvrir comme une app » si l’option apparaît. Avec <strong className="text-white">Chrome pour iPhone/iPad</strong> : ouvre le menu Partager à droite de la barre d’adresse, choisis « Ajouter à l’écran d’accueil », modifie le nom si besoin, puis appuie sur « Ajouter ».</p>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}

export function SearchPage() {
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
      eyebrow="Recherche"
      title="Trouver sur le site"
      description="Recherche une rediffusion, une annonce, une playlist ou une chaîne officielle."
    >
      <form onSubmit={submit} className="mt-8 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={event => setQuery(event.target.value)}
            className="h-12 pl-11"
            placeholder="Ex. Dragon Ball, annonce, Twitch…"
          />
        </div>
        <button
          type="submit"
          className="bg-white px-5 font-mono text-[10px] uppercase tracking-[.13em] text-black"
        >
          Rechercher
        </button>
      </form>
      {initialQuery ? (
        <p className="mt-6 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">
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
                  className="border border-white/10 p-5 transition hover:border-white"
                >
                  <p className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">
                    Annonce
                  </p>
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
                  <p className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">
                    Playlist
                  </p>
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
          <SearchGroup label="Mes chaînes">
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
      <p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">
        {label}
      </p>
      {children}
    </section>
  );
}
