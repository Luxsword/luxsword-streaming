import { ChangeEvent, FormEvent, useState } from "react";
import { Bell, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { AnnouncementImage, getAnnouncementImages } from "@shared/replays";

type AnnouncementForm = { title: string; content: string; images: AnnouncementImage[]; status: "draft" | "published"; isPinned: boolean; isFeatured: boolean };
const emptyForm: AnnouncementForm = { title: "", content: "", images: [], status: "draft", isPinned: false, isFeatured: false };

async function uploadAnnouncementImage(file: File): Promise<AnnouncementImage> {
  const response = await fetch("/api/media/upload", { method: "POST", credentials: "include", headers: { "Content-Type": file.type, "x-file-name": file.name, "x-file-type": file.type, "x-media-kind": "thumbnail" }, body: file });
  const payload = await response.json() as { url?: string; key?: string; error?: string };
  if (!response.ok || !payload.url || !payload.key) throw new Error(payload.error || "L’envoi de l’image a échoué.");
  return { url: payload.url, key: payload.key };
}

export default function AdminAnnouncements() {
  const utils = trpc.useUtils();
  const announcementsQuery = trpc.announcements.listAdmin.useQuery();
  const create = trpc.announcements.create.useMutation();
  const update = trpc.announcements.update.useMutation();
  const remove = trpc.announcements.delete.useMutation();
  const [form, setForm] = useState<AnnouncementForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const refresh = async () => { await Promise.all([utils.announcements.listAdmin.invalidate(), utils.announcements.listPublished.invalidate(), utils.featured.listPublic.invalidate()]); };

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

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try { if (editingId) await update.mutateAsync({ id: editingId, announcement: form }); else await create.mutateAsync(form); setForm(emptyForm); setEditingId(null); await refresh(); toast.success(editingId ? "Annonce mise à jour." : "Annonce publiée."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer l’annonce."); }
  };

  const edit = (announcement: NonNullable<typeof announcementsQuery.data>[number]) => { setEditingId(announcement.id); setForm({ title: announcement.title, content: announcement.content, images: getAnnouncementImages(announcement.imageUrl, announcement.imageUrls), status: announcement.status, isPinned: announcement.isPinned === 1, isFeatured: announcement.isFeatured === 1 }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const deleteAnnouncement = async (id: number) => { if (!window.confirm("Supprimer cette annonce ?")) return; try { await remove.mutateAsync({ id }); await refresh(); toast.success("Annonce supprimée."); } catch { toast.error("Impossible de supprimer cette annonce."); } };
  const saving = create.isPending || update.isPending;

  return <DashboardLayout><div className="mx-auto max-w-6xl pb-16 text-foreground"><header className="mb-8 border-b border-white/10 pb-7 pt-2"><p className="font-mono text-[11px] uppercase tracking-[.18em] text-muted-foreground">Luxsword_ Streaming</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-5xl">Annonces</h1></header><div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"><form onSubmit={submit} className="space-y-6 border border-white/10 bg-card p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">{editingId ? "Édition" : "Communication"}</p><h2 className="mt-1 text-xl font-bold tracking-[-.04em]">{editingId ? "Modifier l’annonce" : "Publier une annonce"}</h2></div>{editingId && <button type="button" onClick={() => { setForm(emptyForm); setEditingId(null); }} className="text-muted-foreground hover:text-white"><X className="h-5 w-5" /></button>}</div><div className="space-y-2"><Label>Titre</Label><Input required minLength={3} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="Ex. Live spécial ce vendredi" /></div><div className="space-y-2"><Label>Description</Label><Textarea required value={form.content} onChange={event => setForm({ ...form, content: event.target.value })} placeholder="Écrivez votre annonce pour la communauté." className="min-h-32" /></div><div className="space-y-3"><Label>Images de l’annonce</Label><label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-white/25 bg-black/20 p-4 text-center transition hover:border-white/55"><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={onImages} />{uploadingImages ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}<span className="font-mono text-[10px] uppercase tracking-[.13em]">{uploadingImages ? "Envoi des images…" : "Choisir une ou plusieurs images"}</span><span className="text-xs text-muted-foreground">JPG, PNG ou WebP — vous pouvez en ajouter autant que vous voulez</span></label>{form.images.length > 0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{form.images.map((image, index) => <div key={`${image.url}-${index}`} className="relative overflow-hidden border border-white/15"><img src={image.url} alt={`Image ${index + 1} de l’annonce`} className="aspect-square w-full object-cover" /><button type="button" onClick={() => setForm(current => ({ ...current, images: current.images.filter((_, imageIndex) => imageIndex !== index) }))} className="absolute right-1.5 top-1.5 bg-black/75 px-1.5 py-1 font-mono text-[8px] uppercase tracking-[.1em] text-white">Retirer</button></div>)}</div>}<p className="font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">{form.images.length} image{form.images.length > 1 ? "s" : ""} sélectionnée{form.images.length > 1 ? "s" : ""}</p></div><div className="flex flex-wrap gap-5 border-t border-white/10 pt-5"><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.status === "published"} onChange={event => setForm({ ...form, status: event.target.checked ? "published" : "draft" })} className="h-4 w-4 accent-white" />Publier</label><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.isPinned} onChange={event => setForm({ ...form, isPinned: event.target.checked, isFeatured: event.target.checked ? false : form.isFeatured })} className="h-4 w-4 accent-white" />Épingler en premier</label><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.isFeatured} onChange={event => setForm({ ...form, isFeatured: event.target.checked, isPinned: event.target.checked ? false : form.isPinned })} className="h-4 w-4 accent-white" />À la une</label><Button type="submit" disabled={saving || uploadingImages} className="ml-auto">{saving ? "Enregistrement…" : editingId ? "Enregistrer" : "Créer l’annonce"}</Button></div></form><aside className="border border-white/10 bg-white/[.035] p-5"><Bell className="h-6 w-6" /><p className="mt-5 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Galerie d’annonce</p><p className="mt-2 text-sm leading-6 text-zinc-400">Choisissez un seul contenu à épingler en premier et un seul contenu À la une. Ils peuvent être une annonce, une rediffusion ou une playlist.</p></aside></div><section className="mt-10"><div className="mb-4 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Communications</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Vos annonces</h2></div><Plus className="h-5 w-5 text-muted-foreground" /></div>{announcementsQuery.data?.length ? <div className="grid gap-3 md:grid-cols-2">{announcementsQuery.data.map(announcement => { const images = getAnnouncementImages(announcement.imageUrl, announcement.imageUrls); return <article key={announcement.id} className="overflow-hidden border border-white/10 bg-white/[.025]">{images.length > 0 && <div className={`grid gap-px bg-black ${images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>{images.map((image, index) => <img key={`${image.url}-${index}`} src={image.url} alt="" className="aspect-square w-full object-cover" />)}</div>}<div className="p-5"><div className="flex gap-4"><div className="min-w-0 flex-1"><p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{announcement.status === "published" ? "Publiée" : "Brouillon"}{announcement.isPinned ? " · Épinglée" : ""}{announcement.isFeatured ? " · À la une" : ""}{images.length ? ` · ${images.length} image${images.length > 1 ? "s" : ""}` : ""}</p><h3 className="mt-2 text-xl font-bold tracking-[-.04em]">{announcement.title}</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-400">{announcement.content}</p></div><div className="flex h-fit gap-2"><button type="button" onClick={() => edit(announcement)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-white"><Pencil className="h-3.5 w-3.5" /></button><button type="button" onClick={() => deleteAnnouncement(announcement.id)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button></div></div></div></article>; })}</div> : <div className="border border-dashed border-white/20 p-10 text-center font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">Aucune annonce pour le moment</div>}</section></div></DashboardLayout>;
}
