import { useState } from "react";
import { Play } from "lucide-react";
import { getExternalEmbedUrl, getExternalReplay } from "@shared/replays";

export type AnnouncementVideoData = {
  url: string;
  thumbnailUrl?: string | null;
};

export default function AnnouncementVideo({ video, index }: { video: AnnouncementVideoData; index: number }) {
  const external = getExternalReplay(video.url);
  const [started, setStarted] = useState(false);

  if (external && video.thumbnailUrl && !started) {
    return (
      <button
        type="button"
        onClick={() => setStarted(true)}
        className="group relative block aspect-video w-full overflow-hidden bg-zinc-950 text-left"
        aria-label={`Lire la vidéo ${index + 1} de l’annonce`}
      >
        <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        <span className="absolute inset-0 bg-black/35 transition group-hover:bg-black/20" />
        <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/75 bg-black/70 text-white shadow-[0_0_28px_rgba(255,255,255,.28)]">
          <Play className="ml-0.5 h-6 w-6 fill-current" />
        </span>
      </button>
    );
  }

  if (external) {
    return (
      <iframe
        src={getExternalEmbedUrl(external, window.location.hostname)}
        title={`Vidéo ${index + 1} de l’annonce`}
        className="aspect-video w-full border-0"
        allow="autoplay; fullscreen"
        allowFullScreen
      />
    );
  }

  return (
    <video
      src={video.url}
      poster={video.thumbnailUrl ?? undefined}
      className="w-full"
      controls
      playsInline
      preload="metadata"
    />
  );
}
