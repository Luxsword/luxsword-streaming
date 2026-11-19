import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { Bell, FileVideo, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { AnnouncementImage, getAnnouncementImages, getExternalReplay } from "@shared/replays";
import JSZip from "jszip";

type AnnouncementMedia = { url: string; key?: string | null; thumbnailUrl?: string | null };
type AnnouncementForm = { title: string; content: string; images: AnnouncementImage[]; videos: AnnouncementMedia[]; status: "draft" | "published"; isPinned: boolean; isFeatured: boolean; isActive: boolean; scheduledAt: string };
const emptyForm: AnnouncementForm = { title: "", content: "", images: [], videos: [], status: "draft", isPinned: false, isFeatured: false, isActive: true, scheduledAt: "" };
const announcementDraftKey = "luxsword:admin:announcement-draft";
const announcementHistoryKey = "luxsword:admin:announcement-history";

async function uploadAnnouncementImage(file: File): Promise<AnnouncementImage> {
  const response = await fetch("/api/media/upload", { method: "POST", credentials: "include", headers: { "Content-Type": file.type, "x-file-name": encodeURIComponent(file.name), "x-file-type": file.type, "x-media-kind": "thumbnail" }, body: file });
  const payload = await response.json() as { url?: string; key?: string; error?: string };
  if (!response.ok || !payload.url || !payload.key) throw new Error(payload.error || "L’envoi de l’image a échoué.");
  return { url: payload.url, key: payload.key };
}

async function uploadAnnouncementVideo(file: File): Promise<AnnouncementMedia> {
  const response = await fetch("/api/media/upload", { method: "POST", credentials: "include", headers: { "Content-Type": file.type, "x-file-name": encodeURIComponent(file.name), "x-file-type": file.type, "x-media-kind": "video" }, body: file });
  const payload = await response.json() as { url?: string; key?: string; error?: string };
  if (!response.ok || !payload.url || !payload.key) throw new Error(payload.error || "L’envoi de la vidéo a échoué.");
  return { url: payload.url, key: payload.key };
}

async function uploadAnnouncementThumbnail(file: File): Promise<{ url: string; key: string }> {
  const response = await fetch("/api/media/upload", { method: "POST", credentials: "include", headers: { "Content-Type": file.type, "x-file-name": encodeURIComponent(file.name), "x-file-type": file.type, "x-media-kind": "thumbnail" }, body: file });
  const payload = await response.json() as { url?: string; key?: string; error?: string };
  if (!response.ok || !payload.url || !payload.key) throw new Error(payload.error || "L’envoi de la miniature a échoué.");
  return { url: payload.url, key: payload.key };
}

const supportedVideoExtensions = /\.(mp4|webm|mov|m4v)$/i;

async function extractAnnouncementVideos(file: File): Promise<File[]> {
  const archive = await JSZip.loadAsync(file);
  const entries = Object.values(archive.files).filter(entry => !entry.dir && supportedVideoExtensions.test(entry.name));
  if (!entries.length) throw new Error("Le ZIP ne contient aucune vidéo compatible (MP4, WebM, MOV ou M4V).");
  if (entries.length > 20) throw new Error("Le ZIP peut contenir au maximum 20 vidéos par annonce.");
  return Promise.all(entries.map(async entry => {
    const blob = await entry.async("blob");
    const name = entry.name.split("/").pop() || "video.mp4";
    const extension = name.split(".").pop()?.toLowerCase();
    const type = extension === "webm" ? "video/webm" : extension === "mov" ? "video/quicktime" : "video/mp4";
    return new File([blob], name, { type });
  }));
}

export default function AdminAnnouncements() {
  const utils = trpc.useUtils();
  const announcementsQuery = trpc.announcements.listAdmin.useQuery();
  const historyQuery = trpc.announcements.history.useQuery();
  const create = trpc.announcements.create.useMutation();
  const update = trpc.announcements.update.useMutation();
  const recordHistory = trpc.announcements.recordHistory.useMutation();
  const remove = trpc.announcements.delete.useMutation();
  const [form, setForm] = useState<AnnouncementForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingVideos, setUploadingVideos] = useState(false);
  const [uploadingZip, setUploadingZip] = useState(false);
  const [uploadingThumbnailIndex, setUploadingThumbnailIndex] = useState<number | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [history, setHistory] = useState<AnnouncementForm[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const refresh = async () => { await Promise.all([utils.announcements.listAdmin.invalidate(), utils.announcements.listPublished.invalidate(), utils.featured.listPublic.invalidate()]); };
  useEffect(() => {
    try {
      const draft = JSON.parse(window.localStorage.getItem(announcementDraftKey) ?? "null") as AnnouncementForm | null;
      if (draft?.title || draft?.content || draft?.images?.length || draft?.videos?.length) { setForm(draft); setDraftRestored(true); }
      const savedHistory = JSON.parse(window.localStorage.getItem(announcementHistoryKey) ?? "[]") as AnnouncementForm[];
      if (Array.isArray(savedHistory)) setHistory(savedHistory.slice(0, 5));
    } catch { /* Le brouillon local reste facultatif. */ }
  }, []);
  useEffect(() => {
    try { window.localStorage.setItem(announcementDraftKey, JSON.stringify(form)); } catch { /* stockage facultatif */ }
  }, [form]);
  useEffect(() => {
    if (!historyQuery.data?.length) return;
    setHistory(historyQuery.data.map(item => ({
      title: item.title,
      content: item.content,
      images: item.imagesJson ? JSON.parse(item.imagesJson) : [],
      videos: item.videosJson ? JSON.parse(item.videosJson) : [],
      status: item.status,
      isPinned: item.isPinned === 1,
      isFeatured: item.isFeatured === 1,
      isActive: item.isActive !== 0,
      scheduledAt: item.scheduledAt ? new Date(item.scheduledAt).toISOString().slice(0, 16) : "",
    })));
  }, [historyQuery.data]);
  useEffect(() => {
    const beforeLeave = (event: BeforeUnloadEvent) => {
      if (form.title.trim() || form.content.trim() || form.images.length || form.videos.length) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", beforeLeave);
    return () => window.removeEventListener("beforeunload", beforeLeave);
  }, [form]);

  const onImages = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    setUploadingImages(true);
    try {
      const uploaded = await Promise.all(files.map(uploadAnnouncementImage));
      setForm(current => ({ ...current, images: [...current.images, ...uploaded] }));
      toast.success(`${uploaded.length} image${uploaded.length > 1 ? "s" : ""} ajoutée${uploaded.length > 1 ? "s" : ""}.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "L’envoi des images a échoué."); }
    finally { setUploadingImages(false); event.target.value = ""; }
  };

  const onVideos = async (event: ChangeEvent<HTMLInputElement>) => { const files = Array.from(event.target.files ?? []); if (!files.length) return; setUploadingVideos(true); try { const uploaded = await Promise.all(files.map(uploadAnnouncementVideo)); setForm(current => ({ ...current, videos: [...current.videos, ...uploaded] })); toast.success(`${uploaded.length} vidéo${uploaded.length > 1 ? "s" : ""} ajoutée${uploaded.length > 1 ? "s" : ""}.`); } catch (error) { toast.error(error instanceof Error ? error.message : "L’envoi des vidéos a échoué."); } finally { setUploadingVideos(false); event.target.value = ""; } };
  const onVideoZip = async (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; setUploadingZip(true); try { const extracted = await extractAnnouncementVideos(file); const uploaded: AnnouncementMedia[] = []; for (const video of extracted) uploaded.push(await uploadAnnouncementVideo(video)); setForm(current => ({ ...current, videos: [...current.videos, ...uploaded] })); toast.success(`${uploaded.length} vidéo${uploaded.length > 1 ? "s" : ""} extraite${uploaded.length > 1 ? "s" : ""} et ajoutée${uploaded.length > 1 ? "s" : ""} à l’annonce.`); } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible de lire ce ZIP vidéo."); } finally { setUploadingZip(false); event.target.value = ""; } };
  const onVideoThumbnail = async (event: ChangeEvent<HTMLInputElement>, index: number) => { const file = event.target.files?.[0]; if (!file) return; setUploadingThumbnailIndex(index); try { const uploaded = await uploadAnnouncementThumbnail(file); setForm(current => ({ ...current, videos: current.videos.map((item, itemIndex) => itemIndex === index ? { ...item, thumbnailUrl: uploaded.url, key: item.key } : item) })); toast.success("Miniature ajoutée à la vidéo."); } catch (error) { toast.error(error instanceof Error ? error.message : "L’envoi de la miniature a échoué."); } finally { setUploadingThumbnailIndex(null); event.target.value = ""; } };

  const addVideoUrl = () => { const url = videoUrl.trim(); if (!/^https:\/\//i.test(url) || (!getExternalReplay(url) && !/\.(mp4|webm|mov)(\?.*)?$/i.test(url))) { toast.error("Utilise un lien YouTube, Twitch ou une URL HTTPS de fichier vidéo direct."); return; } setForm(current => ({ ...current, videos: [...current.videos, { url, thumbnailUrl: null }] })); setVideoUrl(""); };
  const moveImage = (index: number, direction: -1 | 1) => setForm(current => { const next = [...current.images]; const target = index + direction; if (target < 0 || target >= next.length) return current; [next[index], next[target]] = [next[target], next[index]]; return { ...current, images: next }; });
  const moveVideo = (index: number, direction: -1 | 1) => setForm(current => { const next = [...current.videos]; const target = index + direction; if (target < 0 || target >= next.length) return current; [next[index], next[target]] = [next[target], next[index]]; return { ...current, videos: next }; });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try { const payload = { ...form, scheduledAt: form.scheduledAt ? form.scheduledAt : null }; if (editingId) await update.mutateAsync({ id: editingId, announcement: payload }); else await create.mutateAsync(payload); await recordHistory.mutateAsync(payload); const nextHistory = [form, ...history].slice(0, 5); setHistory(nextHistory); window.localStorage.setItem(announcementHistoryKey, JSON.stringify(nextHistory)); window.localStorage.removeItem(announcementDraftKey); setDraftRestored(false); setForm(emptyForm); setEditingId(null); await refresh(); await historyQuery.refetch(); toast.success(editingId ? "Annonce mise à jour." : "Annonce publiée."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer l’annonce."); }
  };

  const edit = (announcement: NonNullable<typeof announcementsQuery.data>[number]) => { let videos: AnnouncementMedia[] = []; try { videos = announcement.videoUrls ? JSON.parse(announcement.videoUrls) : []; } catch { videos = []; } setEditingId(announcement.id); setForm({ title: announcement.title, content: announcement.content, images: getAnnouncementImages(announcement.imageUrl, announcement.imageUrls), videos, status: announcement.status, isPinned: announcement.isPinned === 1, isFeatured: announcement.isFeatured === 1, isActive: announcement.isActive !== 0, scheduledAt: announcement.scheduledAt ? new Date(announcement.scheduledAt).toISOString().slice(0, 16) : "" }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const deleteAnnouncement = async (id: number) => { if (!window.confirm("Supprimer cette annonce ?")) return; try { await remove.mutateAsync({ id }); await refresh(); toast.success("Annonce supprimée."); } catch { toast.error("Impossible de supprimer cette annonce."); } };
  const saving = create.isPending || update.isPending;

  return <DashboardLayout><div className="mx-auto max-w-6xl pb-16 text-foreground"><header className="mb-8 border-b border-white/10 pb-7 pt-2"><p className="font-mono text-[11px] uppercase tracking-[.18em] text-muted-foreground">Luxsword Streaming</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-5xl">Annonces</h1></header><div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"><form onSubmit={submit} className="space-y-6 border border-white/10 bg-card p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">{editingId ? "Édition" : "Communication"}</p><h2 className="mt-1 text-xl font-bold tracking-[-.04em]">{editingId ? "Modifier l’annonce" : "Publier une annonce"}</h2></div>{editingId && <button type="button" onClick={() => { setForm(emptyForm); setEditingId(null); }} className="text-muted-foreground hover:text-white"><X className="h-5 w-5" /></button>}</div><div className="space-y-2"><Label>Titre</Label><Input required minLength={3} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="Ex. Live spécial ce vendredi" /></div><div className="space-y-2"><Label>Description</Label><Textarea required value={form.content} onChange={event => setForm({ ...form, content: event.target.value })} placeholder="Écrivez votre annonce pour la communauté." className="min-h-32" /></div><div className="space-y-3"><Label>Images de l’annonce</Label><label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-white/25 bg-black/20 p-4 text-center transition hover:border-white/55"><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={onImages} />{uploadingImages ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}<span className="font-mono text-[10px] uppercase tracking-[.13em]">{uploadingImages ? "Envoi des images…" : "Choisir une ou plusieurs images"}</span><span className="text-xs text-muted-foreground">JPG, PNG ou WebP — vous pouvez en ajouter autant que vous voulez</span></label>{form.images.length > 0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{form.images.map((image, index) => <div key={`${image.url}-${index}`} className="relative overflow-hidden border border-white/15"><img src={image.url} alt={`Image ${index + 1} de l’annonce`} className="aspect-square w-full object-cover" /><div className="absolute right-1.5 top-1.5 flex gap-1"><button type="button" onClick={() => moveImage(index, -1)} disabled={index === 0} className="bg-black/75 px-1.5 py-1 font-mono text-[10px] text-white disabled:opacity-30" aria-label="Image précédente">↑</button><button type="button" onClick={() => moveImage(index, 1)} disabled={index === form.images.length - 1} className="bg-black/75 px-1.5 py-1 font-mono text-[10px] text-white disabled:opacity-30" aria-label="Image suivante">↓</button><button type="button" onClick={() => setForm(current => ({ ...current, images: current.images.filter((_, imageIndex) => imageIndex !== index) }))} className="bg-black/75 px-1.5 py-1 font-mono text-[8px] uppercase tracking-[.1em] text-white">Retirer</button></div></div>)}</div>}<p className="font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">{form.images.length} image{form.images.length > 1 ? "s" : ""} sélectionnée{form.images.length > 1 ? "s" : ""}</p></div><div className="space-y-3"><Label>Vidéos de l’annonce</Label><label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-white/25 bg-black/20 p-4 text-center transition hover:border-white/55"><input type="file" accept="video/mp4,video/webm,video/quicktime" multiple className="sr-only" onChange={onVideos} />{uploadingVideos ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileVideo className="h-5 w-5" />}<span className="font-mono text-[10px] uppercase tracking-[.13em]">{uploadingVideos ? "Envoi des vidéos…" : "Ajouter une ou plusieurs vidéos"}</span><span className="text-xs text-muted-foreground">MP4, WebM ou MOV</span></label><label className="flex cursor-pointer items-center justify-between gap-3 border border-white/15 bg-white/[.03] p-3 transition hover:border-white/45"><span><span className="block font-mono text-[10px] uppercase tracking-[.12em]">Importer un ZIP de vidéos</span><span className="mt-1 block text-xs text-muted-foreground">Les vidéos MP4, WebM, MOV ou M4V sont extraites et ajoutées automatiquement.</span></span><span className="shrink-0 border border-white/25 px-3 py-2 font-mono text-[9px] uppercase tracking-[.1em]">{uploadingZip ? "Extraction…" : "Choisir un ZIP"}</span><input type="file" accept=".zip,application/zip" className="sr-only" onChange={onVideoZip} disabled={uploadingZip || uploadingVideos} /></label><div className="flex gap-2"><Input value={videoUrl} onChange={event => setVideoUrl(event.target.value)} placeholder="URL HTTPS d’une vidéo directe (facultatif)" /><Button type="button" variant="outline" onClick={addVideoUrl}>Ajouter l’URL</Button></div>{form.videos.length > 0 && <div className="space-y-2">{form.videos.map((video, index) => <div key={`${video.url}-${index}`} className="flex flex-col gap-2 border border-white/15 p-2 sm:flex-row sm:items-center"><video src={video.url} poster={video.thumbnailUrl ?? undefined} className="h-16 w-28 shrink-0 bg-black object-cover" controls preload="metadata" /><div className="min-w-0 flex-1"><p className="truncate text-xs text-zinc-300">{video.url}</p><div className="mt-2 flex flex-wrap gap-2"><Input value={video.thumbnailUrl ?? ""} onChange={event => setForm(current => ({ ...current, videos: current.videos.map((item, itemIndex) => itemIndex === index ? { ...item, thumbnailUrl: event.target.value || null } : item) }))} placeholder="URL de miniature (facultatif)" className="h-8 min-w-0 flex-1 text-xs" /><label className="flex cursor-pointer items-center border border-white/20 px-2 py-1 font-mono text-[9px] uppercase tracking-[.08em] hover:border-white"><span>{uploadingThumbnailIndex === index ? "Envoi…" : "Choisir une image"}</span><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={event => onVideoThumbnail(event, index)} disabled={uploadingThumbnailIndex !== null} /></label></div></div><div className="flex gap-1"><button type="button" onClick={() => moveVideo(index, -1)} disabled={index === 0} className="border border-white/20 px-2 py-1 text-xs disabled:opacity-30" aria-label="Vidéo précédente">↑</button><button type="button" onClick={() => moveVideo(index, 1)} disabled={index === form.videos.length - 1} className="border border-white/20 px-2 py-1 text-xs disabled:opacity-30" aria-label="Vidéo suivante">↓</button><button type="button" onClick={() => setForm(current => ({ ...current, videos: current.videos.filter((_, videoIndex) => videoIndex !== index) }))} className="border border-white/20 px-2 py-1 font-mono text-[8px] uppercase tracking-[.1em] text-white">Retirer</button></div></div>)}</div>}<p className="font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">{form.videos.length} vidéo{form.videos.length > 1 ? "s" : ""} sélectionnée{form.videos.length > 1 ? "s" : ""}</p></div><div className="grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-2"><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.isActive} onChange={event => setForm({ ...form, isActive: event.target.checked })} className="h-4 w-4 accent-white" />Annonce active</label><label className="space-y-2"><span className="font-mono text-[10px] uppercase tracking-[.12em]">Publication programmée</span><Input type="datetime-local" value={form.scheduledAt} onChange={event => setForm({ ...form, scheduledAt: event.target.value })} /></label></div><div className="flex flex-wrap gap-5 border-t border-white/10 pt-5"><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.status === "published"} onChange={event => setForm({ ...form, status: event.target.checked ? "published" : "draft" })} className="h-4 w-4 accent-white" />Publier</label><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.isPinned} onChange={event => setForm({ ...form, isPinned: event.target.checked, isFeatured: event.target.checked ? false : form.isFeatured })} className="h-4 w-4 accent-white" />Épingler en premier</label><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.isFeatured} onChange={event => setForm({ ...form, isFeatured: event.target.checked, isPinned: event.target.checked ? false : form.isPinned })} className="h-4 w-4 accent-white" />À la une</label><Button type="submit" disabled={saving || uploadingImages || uploadingVideos || uploadingZip} className="ml-auto">{saving ? "Enregistrement…" : editingId ? "Enregistrer" : "Créer l’annonce"}</Button></div></form><aside className="border border-white/10 bg-white/[.035] p-5"><div className="flex items-center justify-between gap-3"><Bell className="h-6 w-6" /><button type="button" onClick={() => setShowPreview(current => !current)} className="border border-white/25 px-3 py-2 font-mono text-[9px] uppercase tracking-[.1em] text-white hover:border-white">{showPreview ? "Fermer l’aperçu" : "Voir l’aperçu"}</button></div>{draftRestored && <p className="mt-3 text-xs text-amber-200">Brouillon automatique restauré.</p>}{showPreview && <div className="mt-5 overflow-hidden border border-white/20 bg-black"><div className="p-4">{form.images[0] && <img src={form.images[0].url} alt="" className="max-h-48 w-full object-cover" />}{form.videos[0] && <p className="mt-3 truncate text-xs text-zinc-400">Vidéo : {form.videos[0].url}</p>}<p className="mt-4 font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">Aperçu de l’annonce</p><h3 className="mt-2 text-xl font-bold">{form.title || "Titre de l’annonce"}</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{form.content || "Le contenu de votre annonce apparaîtra ici."}</p></div></div>}<p className="mt-5 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Galerie d’annonce</p><p className="mt-2 text-sm leading-6 text-zinc-400">Choisissez un seul contenu à épingler en premier et un seul contenu À la une. Ils peuvent être une annonce, une rediffusion ou une playlist.</p>{history.length > 0 && <div className="mt-6 border-t border-white/10 pt-4"><p className="font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">Historique récent</p><div className="mt-2 space-y-2">{history.map((item, index) => <button type="button" key={`${item.title}-${index}`} onClick={() => { setForm(item); setEditingId(null); }} className="block w-full truncate border border-white/10 px-3 py-2 text-left text-xs text-zinc-300 hover:border-white">{item.title || "Annonce sans titre"}</button>)}</div></div>}</aside></div><section className="mt-10"><div className="mb-4 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Communications</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Vos annonces</h2></div><Plus className="h-5 w-5 text-muted-foreground" /></div>{announcementsQuery.data?.length ? <div className="grid gap-3 md:grid-cols-2">{announcementsQuery.data.map(announcement => { const images = getAnnouncementImages(announcement.imageUrl, announcement.imageUrls); return <article key={announcement.id} className="overflow-hidden border border-white/10 bg-white/[.025]">{images.length > 0 && <div className={`grid gap-px bg-black ${images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>{images.map((image, index) => <img key={`${image.url}-${index}`} src={image.url} alt="" className="aspect-square w-full object-cover" />)}</div>}<div className="p-5"><div className="flex gap-4"><div className="min-w-0 flex-1"><p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{announcement.status === "published" ? "Publiée" : "Brouillon"}{announcement.isPinned ? " · Épinglée" : ""}{announcement.isFeatured ? " · À la une" : ""}{images.length ? ` · ${images.length} image${images.length > 1 ? "s" : ""}` : ""}</p><h3 className="mt-2 text-xl font-bold tracking-[-.04em]">{announcement.title}</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-400">{announcement.content}</p></div><div className="flex h-fit gap-2"><button type="button" onClick={() => edit(announcement)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-white"><Pencil className="h-3.5 w-3.5" /></button><button type="button" onClick={() => deleteAnnouncement(announcement.id)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button></div></div></div></article>; })}</div> : <div className="border border-dashed border-white/20 p-10 text-center font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">Aucune annonce pour le moment</div>}</section></div></DashboardLayout>;
}
