import { ChangeEvent, FormEvent, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, ListVideo, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";

type CollectionGoal = { cardKey: string; minutes: number };
type CollectionCard = { name: string; rank: "E" | "D" | "C" | "B" | "A" | "S"; imageUrl: string };
type PlaylistForm = {
  collectionGoals: CollectionGoal[];
  title: string;
  description: string;
  thumbnailUrl: string;
  status: "draft" | "published";
  isPinned: boolean;
  isFeatured: boolean;
  replayIds: number[];
};

const emptyForm: PlaylistForm = { collectionGoals: [], title: "", description: "", thumbnailUrl: "", status: "draft", isPinned: false, isFeatured: false, replayIds: [] };

async function uploadThumbnail(file: File) {
  const response = await fetch("/api/media/upload", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": file.type, "x-file-name": file.name, "x-file-type": file.type, "x-media-kind": "thumbnail" },
    body: file,
  });
  const payload = await response.json() as { url?: string; error?: string };
  if (!response.ok || !payload.url) throw new Error(payload.error || "L’envoi de l’image a échoué.");
  return payload.url;
}

export default function AdminPlaylists() {
  const utils = trpc.useUtils();
  const playlistsQuery = trpc.playlists.listAdmin.useQuery();
  const replaysQuery = trpc.replays.listAdmin.useQuery();
  const collectionQuery = trpc.collection.getConfig.useQuery();
  const collectionCards = (collectionQuery.data?.cards as CollectionCard[] | undefined) ?? [];
  const create = trpc.playlists.create.useMutation();
  const update = trpc.playlists.update.useMutation();
  const reorder = trpc.playlists.reorder.useMutation();
  const remove = trpc.playlists.delete.useMutation();
  const [form, setForm] = useState<PlaylistForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);

  const refresh = async () => {
    await Promise.all([utils.playlists.listAdmin.invalidate(), utils.playlists.listPublished.invalidate(), utils.replays.listPublished.invalidate(), utils.featured.listPublic.invalidate()]);
  };

  const onThumbnailFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingThumbnail(true);
    try {
      const thumbnailUrl = await uploadThumbnail(file);
      setForm(current => ({ ...current, thumbnailUrl }));
      toast.success("Miniature ajoutée. L’URL n’est pas nécessaire.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "L’envoi de l’image a échoué.");
    } finally {
      setUploadingThumbnail(false);
      event.target.value = "";
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const payload = { ...form, description: form.description || null, thumbnailUrl: form.thumbnailUrl || null };
    try {
      if (editingId) await update.mutateAsync({ id: editingId, playlist: payload });
      else await create.mutateAsync(payload);
      setForm(emptyForm);
      setEditingId(null);
      await refresh();
      toast.success(editingId ? "Playlist mise à jour." : "Playlist créée.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer la playlist.");
    }
  };

  const toggleReplay = (id: number) => setForm(current => ({
    ...current,
    replayIds: current.replayIds.includes(id) ? current.replayIds.filter(value => value !== id) : [...current.replayIds, id],
  }));

  const moveReplay = (id: number, direction: -1 | 1) => setForm(current => {
    const index = current.replayIds.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.replayIds.length) return current;
    const replayIds = [...current.replayIds];
    [replayIds[index], replayIds[target]] = [replayIds[target], replayIds[index]];
    return { ...current, replayIds };
  });

  const edit = (playlist: NonNullable<typeof playlistsQuery.data>[number]) => {
    setEditingId(playlist.id);
    setForm({ collectionGoals: playlist.collectionGoalsJson ? JSON.parse(playlist.collectionGoalsJson) : [], title: playlist.title, description: playlist.description ?? "", thumbnailUrl: playlist.thumbnailUrl ?? "", status: playlist.status, isPinned: playlist.isPinned === 1, isFeatured: playlist.isFeatured === 1, replayIds: playlist.replayIds });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deletePlaylist = async (id: number) => {
    if (!window.confirm("Supprimer cette playlist ?")) return;
    try {
      await remove.mutateAsync({ id });
      await refresh();
      toast.success("Playlist supprimée.");
    } catch {
      toast.error("Impossible de supprimer cette playlist.");
    }
  };

  const movePlaylist = async (index: number, direction: -1 | 1) => {
    const playlists = playlistsQuery.data ?? [];
    const target = index + direction;
    if (target < 0 || target >= playlists.length || reorder.isPending) return;
    const playlistIds = playlists.map(playlist => playlist.id);
    [playlistIds[index], playlistIds[target]] = [playlistIds[target], playlistIds[index]];
    try {
      await reorder.mutateAsync({ playlistIds });
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de modifier l’ordre des playlists.");
    }
  };

  const saving = create.isPending || update.isPending;
  const orderedReplays = [
    ...form.replayIds.map(id => replaysQuery.data?.find(replay => replay.id === id)).filter((replay): replay is NonNullable<typeof replaysQuery.data>[number] => Boolean(replay)),
    ...(replaysQuery.data ?? []).filter(replay => !form.replayIds.includes(replay.id)),
  ];

  return <DashboardLayout><div className="mx-auto max-w-6xl pb-16 text-foreground">
    <header className="mb-8 border-b border-white/10 pb-7 pt-2"><p className="font-mono text-[11px] uppercase tracking-[.18em] text-muted-foreground">Luxsword Streaming</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-5xl">Playlists</h1></header>
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <form onSubmit={submit} className="space-y-6 border border-white/10 bg-card p-5 sm:p-7">
        <div className="flex items-center justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">{editingId ? "Édition" : "Nouvelle collection"}</p><h2 className="mt-1 text-xl font-bold tracking-[-.04em]">{editingId ? "Modifier la playlist" : "Créer une playlist"}</h2></div>{editingId && <button type="button" onClick={() => { setForm(emptyForm); setEditingId(null); }} className="text-muted-foreground hover:text-white"><X className="h-5 w-5" /></button>}</div>
        <div className="space-y-2"><Label>Titre</Label><Input required minLength={3} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="Ex. Aventures sur Aincrad" /></div>
        <div className="space-y-2"><Label>Description</Label><Textarea value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="Présentez cette sélection de rediffusions." /></div>
        <div className="space-y-3"><Label>Miniature de playlist</Label><label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-white/25 bg-black/20 p-4 text-center transition hover:border-white/55"><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onThumbnailFile} />{uploadingThumbnail ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}<span className="font-mono text-[10px] uppercase tracking-[.13em]">{uploadingThumbnail ? "Envoi de l’image…" : "Choisir une image"}</span><span className="text-xs text-muted-foreground">JPG, PNG ou WebP — aucune URL nécessaire</span></label>{form.thumbnailUrl && <div className="relative overflow-hidden border border-white/15"><img src={form.thumbnailUrl} alt="Aperçu de la miniature" className="aspect-video w-full object-cover" /><button type="button" onClick={() => setForm({ ...form, thumbnailUrl: "" })} className="absolute right-2 top-2 bg-black/75 px-2 py-1 font-mono text-[9px] uppercase tracking-[.12em] text-white">Retirer</button></div>}<input type="text" value={form.thumbnailUrl} onChange={event => setForm({ ...form, thumbnailUrl: event.target.value })} placeholder="Optionnel : collez une URL si vous ne mettez pas de fichier" className="flex h-10 w-full rounded-none border border-white/15 bg-transparent px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-white" /></div>
        <fieldset className="border-t border-white/10 pt-5"><legend className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Objectifs Collection</legend><p className="mt-2 text-sm text-zinc-400">Ajoutez plusieurs cartes à débloquer en regardant les rediffusions de cette playlist.</p><div className="mt-4 space-y-2">{form.collectionGoals.map((goal, index) => <div key={`${goal.cardKey}-${index}`} className="flex flex-col gap-2 border border-white/10 bg-black/20 p-2 sm:flex-row"><select value={goal.cardKey} onChange={event => setForm({ ...form, collectionGoals: form.collectionGoals.map((item, itemIndex) => itemIndex === index ? { ...item, cardKey: event.target.value } : item) })} className="h-10 min-w-0 flex-1 border border-white/15 bg-black px-3 text-sm text-white">{collectionCards.map(card => <option key={`${card.rank}:${card.imageUrl}`} value={`${card.rank}:${card.imageUrl}`}>{card.name} · rang {card.rank}</option>)}</select><div className="relative sm:w-36"><Input type="number" min="1" max="100000" value={goal.minutes} onChange={event => setForm({ ...form, collectionGoals: form.collectionGoals.map((item, itemIndex) => itemIndex === index ? { ...item, minutes: Number(event.target.value) } : item) })} /><span className="absolute right-3 top-2.5 text-xs text-muted-foreground">min</span></div><button type="button" onClick={() => setForm({ ...form, collectionGoals: form.collectionGoals.filter((_, itemIndex) => itemIndex !== index) })} className="h-10 border border-white/15 px-3 font-mono text-[9px] uppercase text-zinc-400 hover:border-red-300 hover:text-red-300">Retirer</button></div>)}</div><Button type="button" variant="outline" className="mt-3" disabled={!collectionCards.length} onClick={() => setForm({ ...form, collectionGoals: [...form.collectionGoals, { cardKey: `${collectionCards[0].rank}:${collectionCards[0].imageUrl}`, minutes: 60 }] })}>Ajouter un objectif</Button></fieldset><fieldset className="min-w-0 border-t border-white/10 pt-5"><legend className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Rediffusions incluses</legend><div className="mt-3 max-h-64 max-w-full space-y-2 overflow-x-hidden overflow-y-auto pr-2">{orderedReplays.length ? orderedReplays.map(replay => { const selectedIndex = form.replayIds.indexOf(replay.id); const selected = selectedIndex >= 0; return <div key={replay.id} className={`grid min-w-0 grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-3 border p-3 text-sm transition hover:border-white/25 hover:bg-white/[.025] ${selected ? "border-white/25 bg-white/[.04]" : "border-white/10"}`}><input type="checkbox" checked={selected} onChange={() => toggleReplay(replay.id)} className="h-4 w-4 accent-white" /><span className="min-w-0 truncate font-medium" title={replay.title}>{replay.title}</span><div className="flex items-center gap-1"><span className="shrink-0 border-l border-white/10 pl-3 font-mono text-[9px] uppercase tracking-[.08em] text-muted-foreground">{replay.status === "published" ? "Publiée" : "Brouillon"}</span>{selected && <><button type="button" onClick={() => moveReplay(replay.id, -1)} disabled={selectedIndex === 0} className="grid h-7 w-7 place-items-center border border-white/15 text-muted-foreground hover:text-white disabled:opacity-30" aria-label={`Monter ${replay.title}`}><ArrowUp className="h-3 w-3" /></button><button type="button" onClick={() => moveReplay(replay.id, 1)} disabled={selectedIndex === form.replayIds.length - 1} className="grid h-7 w-7 place-items-center border border-white/15 text-muted-foreground hover:text-white disabled:opacity-30" aria-label={`Descendre ${replay.title}`}><ArrowDown className="h-3 w-3" /></button></>}</div></div>; }) : <p className="py-4 text-sm text-muted-foreground">Créez d’abord une rediffusion pour l’ajouter ici.</p>}</div></fieldset>
        <div className="flex flex-wrap gap-5 border-t border-white/10 pt-5"><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.status === "published"} onChange={event => setForm({ ...form, status: event.target.checked ? "published" : "draft" })} className="h-4 w-4 accent-white" />Publier</label><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.isPinned} onChange={event => setForm({ ...form, isPinned: event.target.checked, isFeatured: event.target.checked ? false : form.isFeatured })} className="h-4 w-4 accent-white" />Épingler en premier</label><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.isFeatured} onChange={event => setForm({ ...form, isFeatured: event.target.checked, isPinned: event.target.checked ? false : form.isPinned })} className="h-4 w-4 accent-white" />À la une</label><Button type="submit" disabled={saving || uploadingThumbnail} className="ml-auto">{saving ? "Enregistrement…" : editingId ? "Enregistrer" : "Créer la playlist"}</Button></div>
      </form>
      <aside className="border border-white/10 bg-white/[.035] p-5"><ListVideo className="h-6 w-6" /><p className="mt-5 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Organisation</p><p className="mt-2 text-sm leading-6 text-zinc-400">Choisissez une image de votre ordinateur : elle est utilisée automatiquement comme miniature. Le champ URL est seulement une alternative facultative.</p></aside>
    </div>
    <section className="mt-10"><div className="mb-4 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Collections</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Vos playlists</h2></div><Plus className="h-5 w-5 text-muted-foreground" /></div>{playlistsQuery.data?.length ? <div className="grid gap-3 sm:grid-cols-2">{playlistsQuery.data.map((playlist, index) => <article key={playlist.id} className="border border-white/10 bg-white/[.025] p-5"><div className="flex items-start justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{playlist.status === "published" ? "Publiée" : "Brouillon"}{playlist.isPinned ? " · Épinglée" : ""}{playlist.isFeatured ? " · À la une" : ""}</p><h3 className="mt-2 text-xl font-bold tracking-[-.04em]">{playlist.title}</h3><p className="mt-2 text-sm text-zinc-400">{playlist.replayIds.length} rediffusion{playlist.replayIds.length > 1 ? "s" : ""} · {playlist.collectionGoalsJson ? (JSON.parse(playlist.collectionGoalsJson) as CollectionGoal[]).length : 0} objectif{playlist.collectionGoalsJson && (JSON.parse(playlist.collectionGoalsJson) as CollectionGoal[]).length > 1 ? "s" : ""}</p></div><div className="flex gap-2"><button type="button" onClick={() => void movePlaylist(index, -1)} disabled={index === 0 || reorder.isPending} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-white disabled:opacity-30" aria-label="Monter la playlist"><ArrowUp className="h-3.5 w-3.5" /></button><button type="button" onClick={() => void movePlaylist(index, 1)} disabled={index === (playlistsQuery.data?.length ?? 0) - 1 || reorder.isPending} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-white disabled:opacity-30" aria-label="Descendre la playlist"><ArrowDown className="h-3.5 w-3.5" /></button><button type="button" onClick={() => edit(playlist)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-white"><Pencil className="h-3.5 w-3.5" /></button><button type="button" onClick={() => deletePlaylist(playlist.id)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button></div></div></article>)}</div> : <div className="border border-dashed border-white/20 p-10 text-center font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">Aucune playlist pour le moment</div>}</section>
  </div></DashboardLayout>;
}
