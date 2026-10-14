import { useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp, FileVideo, ImagePlus, ListVideo, Loader2, Pencil, Plus, Send, Trash2, X } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { QualityControl } from "./Admin.quality";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { formatReplayDate, getExternalReplay, getVideoSources, videoQualityValues, type VideoQuality } from "@shared/replays";
import { replayDurationFromParts, replayDurationParts } from "@shared/replayDisplay";

type CollectionCard = { name: string; rank: "E" | "D" | "C" | "B" | "A" | "S"; imageUrl: string; imageKey?: string | null };
type FormState = { collectionGoalCardKey: string; collectionGoalMinutes: string; title: string; description: string; thumbnailUrl: string; thumbnailKey: string; videoUrl: string; videoKey: string; videoSources: Array<{ quality: VideoQuality; url: string; key?: string | null }>; durationHours: string; durationMinutes: string; durationSeconds: string; status: "draft" | "published"; isPinned: boolean; isFeatured: boolean; playlistIds: number[]; };
const emptyForm: FormState = { collectionGoalCardKey: "", collectionGoalMinutes: "", title: "", description: "", thumbnailUrl: "", thumbnailKey: "", videoUrl: "", videoKey: "", videoSources: [], durationHours: "", durationMinutes: "", durationSeconds: "", status: "draft", isPinned: false, isFeatured: false, playlistIds: [] };

async function uploadMedia(file: File, kind: "video" | "thumbnail") {
  const response = await fetch("/api/media/upload", { method: "POST", credentials: "include", headers: { "Content-Type": file.type, "x-file-name": file.name, "x-file-type": file.type, "x-media-kind": kind }, body: file });
  const payload = await response.json() as { key?: string; url?: string; error?: string };
  if (!response.ok || !payload.url || !payload.key) throw new Error(payload.error || "L’envoi du fichier a échoué.");
  return { key: payload.key, url: payload.url };
}

export default function Admin() {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const replaysQuery = trpc.replays.listAdmin.useQuery(undefined, { enabled: user?.role === "admin" });
  const playlistsQuery = trpc.playlists.listAdmin.useQuery(undefined, { enabled: user?.role === "admin" });
  const collectionQuery = trpc.collection.getConfig.useQuery(undefined, { enabled: user?.role === "admin" });
  const collectionCards = (collectionQuery.data?.cards as CollectionCard[] | undefined) ?? [];
  const createReplay = trpc.replays.create.useMutation();
  const updateReplay = trpc.replays.update.useMutation();
  const deleteReplay = trpc.replays.delete.useMutation();
  const reorderReplays = trpc.replays.reorder.useMutation();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const isSaving = createReplay.isPending || updateReplay.isPending;
  const externalReplay = getExternalReplay(form.videoUrl);

  const refresh = async () => Promise.all([utils.replays.listAdmin.invalidate(), utils.replays.listPublished.invalidate(), utils.replays.listFeatured.invalidate(), utils.playlists.listAdmin.invalidate(), utils.playlists.listPublished.invalidate(), utils.featured.listPublic.invalidate()]);

  const onFile = async (event: ChangeEvent<HTMLInputElement>, kind: "video" | "thumbnail", quality?: VideoQuality) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(quality ?? kind);
    try {
      const uploaded = await uploadMedia(file, kind);
      setForm(current => {
        if (kind === "thumbnail") return { ...current, thumbnailUrl: uploaded.url, thumbnailKey: uploaded.key };
        if (!quality) return { ...current, videoUrl: uploaded.url, videoKey: uploaded.key };
        return { ...current, videoSources: [...current.videoSources.filter(source => source.quality !== quality), { quality, url: uploaded.url, key: uploaded.key }] };
      });
      toast.success(quality ? `Version ${quality} envoyée.` : kind === "video" ? "Vidéo source envoyée." : "Vignette ajoutée. L’URL n’est pas nécessaire.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "L’envoi du fichier a échoué.");
    } finally {
      setUploading(null);
      event.target.value = "";
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.videoUrl) { toast.error("Ajoutez un fichier vidéo ou une URL YouTube, Twitch ou HTTPS."); return; }
    if ((form.collectionGoalCardKey && !form.collectionGoalMinutes) || (!form.collectionGoalCardKey && form.collectionGoalMinutes)) { toast.error("Choisissez une carte et indiquez sa durée, ou laissez les deux champs vides."); return; }
    const payload = { ...form, collectionGoalCardKey: form.collectionGoalCardKey || null, collectionGoalMinutes: form.collectionGoalCardKey && form.collectionGoalMinutes ? Number(form.collectionGoalMinutes) : null, durationSeconds: replayDurationFromParts(form.durationHours, form.durationMinutes, form.durationSeconds), videoSources: form.videoSources.filter(source => source.url), description: form.description || null, thumbnailUrl: form.thumbnailUrl || null, thumbnailKey: form.thumbnailKey || null, videoKey: form.videoKey || null };
    try {
      if (editingId) await updateReplay.mutateAsync({ id: editingId, replay: payload });
      else await createReplay.mutateAsync(payload);
      toast.success(editingId ? "Rediffusion mise à jour." : "Rediffusion ajoutée.");
      setForm(emptyForm); setEditingId(null); await refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer la rediffusion."); }
  };

  const edit = (replay: NonNullable<typeof replaysQuery.data>[number]) => {
    const videoSources = getVideoSources(replay.videoUrl, replay.videoSources).filter(source => source.quality !== "Source") as FormState["videoSources"];
    const duration = replayDurationParts(replay.durationSeconds);
    setEditingId(replay.id);
    setForm({ title: replay.title, description: replay.description ?? "", thumbnailUrl: replay.thumbnailUrl ?? "", thumbnailKey: replay.thumbnailKey ?? "", videoUrl: replay.videoUrl, videoKey: replay.videoKey ?? "", videoSources, durationHours: duration.hours ? String(duration.hours) : "", durationMinutes: duration.minutes ? String(duration.minutes) : "", durationSeconds: duration.seconds ? String(duration.seconds) : "", collectionGoalCardKey: replay.collectionGoalCardKey ?? "", collectionGoalMinutes: replay.collectionGoalMinutes ? String(replay.collectionGoalMinutes) : "", status: replay.status, isPinned: replay.isPinned === 1, isFeatured: replay.isFeatured === 1, playlistIds: replay.playlistIds });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: number) => {
    if (!window.confirm("Supprimer cette rediffusion ? Cette action retire sa page publique.")) return;
    try { await deleteReplay.mutateAsync({ id }); await refresh(); toast.success("Rediffusion supprimée."); }
    catch { toast.error("Impossible de supprimer cette rediffusion."); }
  };

  const applyOrder = async (replayIds: number[]) => {
    try { await reorderReplays.mutateAsync({ replayIds }); await refresh(); toast.success("Ordre des rediffusions enregistré."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Impossible de modifier l’ordre des rediffusions."); }
  };

  const moveReplay = (index: number, direction: -1 | 1) => {
    const ids = (replaysQuery.data ?? []).map(replay => replay.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void applyOrder(ids);
  };

  const moveReplayToEdge = (index: number, edge: "first" | "last") => {
    const ids = (replaysQuery.data ?? []).map(replay => replay.id);
    const [replayId] = ids.splice(index, 1);
    if (edge === "first") ids.unshift(replayId); else ids.push(replayId);
    void applyOrder(ids);
  };

  const togglePlaylist = (playlistId: number) => setForm(current => ({ ...current, playlistIds: current.playlistIds.includes(playlistId) ? current.playlistIds.filter(id => id !== playlistId) : [...current.playlistIds, playlistId] }));
  if (loading) return <div className="min-h-screen bg-background" />;
  if (!user || user.role !== "admin") return <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground"><div className="max-w-md text-center"><p className="font-mono text-xs uppercase tracking-[.2em] text-muted-foreground">Accès restreint</p><h1 className="mt-4 text-4xl font-extrabold tracking-[-.06em]">Cet espace est réservé à l’administrateur.</h1><div className="mt-7 flex flex-wrap justify-center gap-3"><Button onClick={() => setLocation("/admin/login")}>Entrer le code</Button><Button variant="outline" onClick={() => setLocation("/")}>Retour au site</Button></div></div></main>;

  return <DashboardLayout><div className="mx-auto max-w-6xl pb-16 text-foreground">
    <header className="mb-8 border-b border-white/10 pb-7 pt-2"><p className="font-mono text-[11px] uppercase tracking-[.18em] text-muted-foreground">Luxsword_ Streaming</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-5xl">Gestion des rediffusions</h1></header>
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <form onSubmit={submit} className="order-2 space-y-6 border border-white/10 bg-card p-5 sm:p-7 lg:order-1">
        <div className="flex items-center justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">{editingId ? "Édition" : "Nouvelle entrée"}</p><h2 className="mt-1 text-xl font-bold tracking-[-.04em]">{editingId ? "Modifier la rediffusion" : "Publier une rediffusion"}</h2></div>{editingId && <button type="button" className="text-muted-foreground hover:text-white" onClick={() => { setForm(emptyForm); setEditingId(null); }} aria-label="Annuler l’édition"><X className="h-5 w-5" /></button>}</div>
        <div className="space-y-2"><Label htmlFor="title">Titre</Label><Input id="title" required minLength={3} maxLength={180} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="Titre de la rediffusion" /></div>
        <div className="space-y-2"><Label htmlFor="description">Description</Label><Textarea id="description" value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="Contexte, moments marquants, invités…" className="min-h-28" /></div>
        <fieldset className="border-y border-white/10 py-5"><legend className="pr-3 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Objectif Collection</legend><p className="mt-2 text-sm text-zinc-400">Choisissez la carte à débloquer en regardant cette rediffusion et le temps nécessaire.</p><div className="mt-4 grid gap-3 sm:grid-cols-[1fr_150px]"><select value={form.collectionGoalCardKey} onChange={event => setForm({ ...form, collectionGoalCardKey: event.target.value })} className="h-10 border border-white/15 bg-black px-3 text-sm text-white"><option value="">Aucun objectif</option>{collectionCards.map(card => <option key={`${card.rank}:${card.imageUrl}`} value={`${card.rank}:${card.imageUrl}`}>{card.name} · rang {card.rank}</option>)}</select><div className="relative"><Input type="number" min="1" max="100000" value={form.collectionGoalMinutes} onChange={event => setForm({ ...form, collectionGoalMinutes: event.target.value })} placeholder="Minutes" /><span className="absolute right-3 top-2.5 text-xs text-muted-foreground">min</span></div></div></fieldset><fieldset className="border-y border-white/10 py-5"><legend className="pr-3 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Durée de la rediffusion</legend><p className="mt-2 text-sm text-zinc-400">Facultatif : renseignez la durée en heures, minutes et secondes pour l’afficher au public.</p><div className="mt-4 grid grid-cols-3 gap-3"><DurationInput label="Heures" value={form.durationHours} onChange={value => setForm({ ...form, durationHours: value })} /><DurationInput label="Minutes" value={form.durationMinutes} onChange={value => setForm({ ...form, durationMinutes: value })} /><DurationInput label="Secondes" value={form.durationSeconds} onChange={value => setForm({ ...form, durationSeconds: value })} /></div></fieldset>
        <div className="grid gap-5 md:grid-cols-2"><MediaControl label="Vidéo ou lien de rediffusion" icon={<FileVideo className="h-4 w-4" />} accept="video/mp4,video/webm,video/quicktime" uploading={uploading === "video"} value={form.videoUrl} onFile={event => onFile(event, "video")} onUrl={value => setForm({ ...form, videoUrl: value, videoKey: "" })} helper="Collez un lien YouTube ou Twitch, ou envoyez un fichier MP4, WebM ou MOV." /><MediaControl label="Vignette" icon={<ImagePlus className="h-4 w-4" />} accept="image/jpeg,image/png,image/webp" uploading={uploading === "thumbnail"} value={form.thumbnailUrl} onFile={event => onFile(event, "thumbnail")} onUrl={value => setForm({ ...form, thumbnailUrl: value, thumbnailKey: "" })} helper="Envoyez une image depuis votre ordinateur ou collez son URL : les deux méthodes sont facultatives." optionalLink urlLabel="URL de la vignette (facultatif)" /></div>
        {externalReplay ? <div className="border border-white/15 bg-white/[.035] p-4"><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Lecture externe détectée</p><p className="mt-2 text-sm text-zinc-300">Cette rediffusion sera intégrée depuis <strong className="text-white">{externalReplay.label}</strong>.</p></div> : <div className="border-t border-white/10 pt-5"><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Versions optimisées</p><p className="mt-1 text-sm text-zinc-400">Ajoutez seulement les fichiers réellement exportés. Le public pourra choisir ces qualités.</p><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{videoQualityValues.map(quality => { const source = form.videoSources.find(item => item.quality === quality); return <QualityControl key={quality} quality={quality} value={source?.url ?? ""} uploading={uploading === quality} onFile={event => onFile(event, "video", quality)} onUrl={value => setForm(current => ({ ...current, videoSources: value ? [...current.videoSources.filter(item => item.quality !== quality), { quality, url: value, key: null }] : current.videoSources.filter(item => item.quality !== quality) }))} />; })}</div></div>}
        <fieldset className="border-t border-white/10 pt-5"><legend className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground"><ListVideo className="h-3.5 w-3.5 text-white" />Ajouter à des playlists</legend>{playlistsQuery.data?.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{playlistsQuery.data.map(playlist => <label key={playlist.id} className="flex cursor-pointer items-center gap-3 border border-white/10 bg-black/15 p-3 text-sm transition hover:border-white/35"><input type="checkbox" checked={form.playlistIds.includes(playlist.id)} onChange={() => togglePlaylist(playlist.id)} className="h-4 w-4 accent-white" /><span className="min-w-0 flex-1 truncate">{playlist.title}</span><span className="font-mono text-[9px] uppercase text-muted-foreground">{playlist.status}</span></label>)}</div> : <p className="mt-3 text-sm leading-6 text-muted-foreground">Créez une playlist dans l’onglet Playlists pour pouvoir y placer cette rediffusion.</p>}</fieldset>
        <div className="flex flex-col gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex flex-wrap gap-5"><label className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[.13em]"><input type="checkbox" checked={form.status === "published"} onChange={event => setForm({ ...form, status: event.target.checked ? "published" : "draft" })} className="h-4 w-4 accent-white" />Publier maintenant</label><label className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[.13em]"><input type="checkbox" checked={form.isPinned} onChange={event => setForm({ ...form, isPinned: event.target.checked, isFeatured: event.target.checked ? false : form.isFeatured })} className="h-4 w-4 accent-white" />Épingler en premier</label><label className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[.13em]"><input type="checkbox" checked={form.isFeatured} onChange={event => setForm({ ...form, isFeatured: event.target.checked, isPinned: event.target.checked ? false : form.isPinned })} className="h-4 w-4 accent-white" />À la une</label></div><Button type="submit" disabled={isSaving || uploading !== null} className="gap-2">{isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{editingId ? "Enregistrer" : form.status === "published" ? "Publier" : "Créer le brouillon"}</Button></div>
      </form>
      <aside className="order-1 border border-white/10 bg-white/[.035] p-5 lg:order-2"><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">État de la bibliothèque</p><div className="mt-5 grid grid-cols-2 gap-px bg-white/10"><Stat value={replaysQuery.data?.length ?? 0} label="Total" /><Stat value={replaysQuery.data?.filter(item => item.status === "published").length ?? 0} label="Publiées" /></div><p className="mt-5 text-sm leading-6 text-zinc-400">Les quatre flèches de la colonne Ordre permettent de placer une rediffusion juste avant, juste après, directement en première ou en dernière position.</p></aside>
    </div>
    <section className="mt-10"><div className="mb-4 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Bibliothèque</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Vos rediffusions</h2></div><Plus className="h-5 w-5 text-muted-foreground" /></div>{replaysQuery.isLoading ? <div className="py-12 text-center font-mono text-xs uppercase tracking-[.15em] text-muted-foreground">Chargement</div> : replaysQuery.data?.length ? <div className="overflow-x-auto border border-white/10"><table className="w-full min-w-[760px] text-left"><thead className="bg-white/[.04] font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground"><tr><th className="w-40 px-4 py-3">Ordre</th><th className="px-4 py-3">Titre</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3">Objectif</th><th className="hidden px-4 py-3 md:table-cell">Mise à jour</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody>{replaysQuery.data.map((replay, index) => <tr key={replay.id} className="border-t border-white/10"><td className="px-4 py-4"><OrderControls index={index} total={replaysQuery.data.length} title={replay.title} disabled={reorderReplays.isPending} onMove={moveReplay} onMoveToEdge={moveReplayToEdge} /></td><td className="px-4 py-4"><p className="font-semibold">{replay.title}</p></td><td className="px-4 py-4"><span className={`font-mono text-[10px] uppercase tracking-[.12em] ${replay.status === "published" ? "text-white" : "text-muted-foreground"}`}>{replay.status === "published" ? "Publié" : "Brouillon"}</span></td><td className="px-4 py-4 text-xs text-muted-foreground">{replay.collectionGoalCardKey ? `Carte · ${replay.collectionGoalMinutes ?? 0} min` : "Aucun"}</td><td className="hidden px-4 py-4 text-sm text-muted-foreground md:table-cell">{formatReplayDate(replay.updatedAt)}</td><td className="px-4 py-4"><div className="flex justify-end gap-2"><button type="button" onClick={() => edit(replay)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground transition hover:border-white hover:text-white" aria-label={`Modifier ${replay.title}`}><Pencil className="h-3.5 w-3.5" /></button><button type="button" onClick={() => void remove(replay.id)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground transition hover:border-red-300 hover:text-red-300" aria-label={`Supprimer ${replay.title}`}><Trash2 className="h-3.5 w-3.5" /></button></div></td></tr>)}</tbody></table></div> : <div className="border border-dashed border-white/20 p-9 text-center"><p className="font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">Aucune rediffusion pour le moment</p></div>}</section>
  </div></DashboardLayout>;
}

function OrderControls({ index, total, title, disabled, onMove, onMoveToEdge }: { index: number; total: number; title: string; disabled: boolean; onMove: (index: number, direction: -1 | 1) => void; onMoveToEdge: (index: number, edge: "first" | "last") => void }) {
  const isFirst = index === 0; const isLast = index === total - 1;
  const buttonClass = "grid h-7 w-7 place-items-center border border-white/15 text-muted-foreground transition hover:border-white hover:text-white disabled:cursor-not-allowed disabled:opacity-30";
  return <div className="flex items-center gap-1"><span className="w-6 font-mono text-[10px] text-muted-foreground">{index + 1}</span><button type="button" className={buttonClass} aria-label={`Mettre ${title} en premier`} title="Mettre en premier" disabled={disabled || isFirst} onClick={() => onMoveToEdge(index, "first")}><ChevronsUp className="h-3.5 w-3.5" /></button><button type="button" className={buttonClass} aria-label={`Monter ${title}`} title="Monter d’une position" disabled={disabled || isFirst} onClick={() => onMove(index, -1)}><ArrowUp className="h-3.5 w-3.5" /></button><button type="button" className={buttonClass} aria-label={`Descendre ${title}`} title="Descendre d’une position" disabled={disabled || isLast} onClick={() => onMove(index, 1)}><ArrowDown className="h-3.5 w-3.5" /></button><button type="button" className={buttonClass} aria-label={`Mettre ${title} en dernier`} title="Mettre en dernier" disabled={disabled || isLast} onClick={() => onMoveToEdge(index, "last")}><ChevronsDown className="h-3.5 w-3.5" /></button></div>;
}

function MediaControl({ label, icon, accept, uploading, value, optionalLink = false, urlLabel, onFile, onUrl, helper }: { label: string; icon: React.ReactNode; accept: string; uploading: boolean; value: string; optionalLink?: boolean; urlLabel?: string; onFile: (event: ChangeEvent<HTMLInputElement>) => void; onUrl: (value: string) => void; helper: string }) { const inputLabel = urlLabel ?? (optionalLink ? "URL facultative" : "Lien de la rediffusion"); return <div className="space-y-2"><Label>{label}</Label><label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-white/20 bg-black/20 p-3 text-center transition hover:border-white/50"><input type="file" accept={accept} className="sr-only" onChange={onFile} />{uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : icon}<span className="font-mono text-[10px] uppercase tracking-[.12em]">{uploading ? "Envoi en cours" : "Envoyer un fichier"}</span></label><div className="space-y-1.5"><Label className="font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">{inputLabel}</Label><Input name={optionalLink ? "thumbnail-url" : "replay-url"} type="text" inputMode="url" autoComplete="url" value={value} onChange={event => onUrl(event.target.value)} placeholder={optionalLink ? "https://exemple.com/vignette.jpg" : "URL YouTube, Twitch ou HTTPS"} /></div><p className="text-xs leading-5 text-muted-foreground">{helper}</p></div>; }
function DurationInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <div className="space-y-2"><Label className="font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">{label}</Label><Input type="number" min="0" inputMode="numeric" value={value} onChange={event => onChange(event.target.value)} placeholder="00" /></div>; }
function Stat({ value, label }: { value: number; label: string }) { return <div className="bg-card p-4"><p className="text-3xl font-extrabold tracking-[-.06em]">{value}</p><p className="mt-1 font-mono text-[10px] uppercase tracking-[.13em] text-muted-foreground">{label}</p></div>; }
