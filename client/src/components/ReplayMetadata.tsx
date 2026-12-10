import { Link } from "wouter";
import { Gamepad2, ListVideo } from "lucide-react";

type Playlist = { id: number; slug: string; title: string };
export default function ReplayMetadata({ game, playlists }: { game?: string | null; playlists: Playlist[] }) {
  if (!game?.trim() && !playlists.length) return null;
  return <div className="mt-3 flex flex-wrap items-center gap-2 text-xs" aria-label="Jeu et playlists de cette vidéo">
    {game?.trim() && <span className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-violet-400/10 px-2.5 text-violet-200"><Gamepad2 className="h-3.5 w-3.5" />{game}</span>}
    {playlists.map(playlist => <Link key={playlist.id} href={`/playlist/${playlist.slug}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-white/15 px-2.5 py-2 text-zinc-200 transition hover:border-violet-200/60"><ListVideo className="h-3.5 w-3.5 shrink-0" /><span>{playlist.title}</span></Link>)}
  </div>;
}
