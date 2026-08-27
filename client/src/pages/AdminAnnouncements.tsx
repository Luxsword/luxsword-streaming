import { ChangeEvent, FormEvent, useState } from "react";
import { Bell, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";

type AnnouncementForm = { title: string; content: string; imageUrl: string; imageKey: string; status: "draft" | "published"; isPinned: boolean };
const emptyForm: AnnouncementForm = { title: "", content: "", imageUrl: "", imageKey: "", status: "draft", isPinned: false };

async function uploadAnnouncementImage(file: File) {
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
  const [uploadingImage, setUploadingImage] = useState(false);
  const refresh = async () => { await Promise.all([utils.announcements.listAdmin.invalidate(), utils.announcements.listPublished.invalidate()]); };

  const onImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const image = await uploadAnnouncementImage(file);
      setForm(current => ({ ...current, imageUrl: image.url, imageKey: image.key }));
      toast.success("Image d’annonce ajoutée. Aucune URL n’est nécessaire.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "L’envoi de l’image a échoué."); }
    finally { setUploadingImage(false); event.target.value = ""; }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const payload = { ...form, imageUrl: form.imageUrl || null, imageKey: form.imageKey || null };
    try { if (editingId) await update.mutateAsync({ id: editingId, announcement: payload }); else await create.mutateAsync(payload); setForm(emptyForm); setEditingId(null); await refresh(); toast.success(editingId ? "Annonce mise à jour." : "Annonce publiée."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer l’annonce."); }
  };

  const edit = (announcement: NonNullable<typeof announcementsQuery.data>[number]) => { setEditingId(announcement.id); setForm({ title: announcement.title, content: announcement.content, imageUrl: announcement.imageUrl ?? "", imageKey: announcement.imageKey ?? "", status: announcement.status, isPinned: announcement.isPinned === 1 }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const deleteAnnouncement = async (id: number) => { if (!window.confirm("Supprimer cette annonce ?")) return; try { await remove.mutateAsync({ id }); await refresh(); toast.success("Annonce supprimée."); } catch { toast.error("Impossible de supprimer cette annonce."); } };
  const saving = create.isPending || update.isPending;

  return <DashboardLayout><div className="mx-auto max-w-6xl pb-16 text-foreground"><header className="mb-8 border-b border-white/10 pb-7 pt-2"><p className="font-mono text-[11px] uppercase tracking-[.18em] text-muted-foreground">Luxsword_ Streaming</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-5xl">Annonces</h1></header><div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"><form onSubmit={submit} className="space-y-6 border border-white/10 bg-card p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">{editingId ? "Édition" : "Communication"}</p><h2 className="mt-1 text-xl font-bold tracking-[-.04em]">{editingId ? "Modifier l’annonce" : "Publier une annonce"}</h2></div>{editingId && <button type="button" onClick={() => { setForm(emptyForm); setEditingId(null); }} className="text-muted-foreground hover:text-white"><X className="h-5 w-5" /></button>}</div><div className="space-y-2"><Label>Titre</Label><Input required minLength={3} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="Ex. Live spécial ce vendredi" /></div><div className="space-y-2"><Label>Description</Label><Textarea required value={form.content} onChange={event => setForm({ ...form, content: event.target.value })} placeholder="Écrivez votre annonce pour la communauté." className="min-h-32" /></div><div className="space-y-3"><Label>Image de l’annonce</Label><label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-white/25 bg-black/20 p-4 text-center transition hover:border-white/55"><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onImage} />{uploadingImage ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}<span className="font-mono text-[10px] uppercase tracking-[.13em]">{uploadingImage ? "Envoi de l’image…" : "Choisir une image"}</span><span className="text-xs text-muted-foreground">JPG, PNG ou WebP — facultatif, aucune URL nécessaire</span></label>{form.imageUrl && <div className="relative overflow-hidden border border-white/15"><img src={form.imageUrl} alt="Aperçu de l’annonce" className="aspect-[16/7] w-full object-cover" /><button type="button" onClick={() => setForm({ ...form, imageUrl: "", imageKey: "" })} className="absolute right-2 top-2 bg-black/75 px-2 py-1 font-mono text-[9px] uppercase tracking-[.12em] text-white">Retirer</button></div>}<input type="text" value={form.imageUrl} onChange={event => setForm({ ...form, imageUrl: event.target.value, imageKey: "" })} placeholder="Optionnel : collez l’URL d’une image" className="flex h-10 w-full rounded-none border border-white/15 bg-transparent px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-white" /></div><div className="flex flex-wrap gap-5 border-t border-white/10 pt-5"><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.status === "published"} onChange={event => setForm({ ...form, status: event.target.checked ? "published" : "draft" })} className="h-4 w-4 accent-white" />Publier</label><label className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.12em]"><input type="checkbox" checked={form.isPinned} onChange={event => setForm({ ...form, isPinned: event.target.checked })} className="h-4 w-4 accent-white" />Épingler</label><Button type="submit" disabled={saving || uploadingImage} className="ml-auto">{saving ? "Enregistrement…" : editingId ? "Enregistrer" : "Créer l’annonce"}</Button></div></form><aside className="border border-white/10 bg-white/[.035] p-5"><Bell className="h-6 w-6" /><p className="mt-5 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Format de carte</p><p className="mt-2 text-sm leading-6 text-zinc-400">Ajoutez une image, un titre et une description. Les annonces publiées apparaissent sur l’accueil dans un format visuel inspiré des publications Discord.</p></aside></div><section className="mt-10"><div className="mb-4 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Communications</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Vos annonces</h2></div><Plus className="h-5 w-5 text-muted-foreground" /></div>{announcementsQuery.data?.length ? <div className="grid gap-3 md:grid-cols-2">{announcementsQuery.data.map(announcement => <article key={announcement.id} className="overflow-hidden border border-white/10 bg-white/[.025]">{announcement.imageUrl && <img src={announcement.imageUrl} alt="" className="aspect-[16/7] w-full object-cover" />}<div className="p-5"><div className="flex gap-4"><div className="min-w-0 flex-1"><p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{announcement.status === "published" ? "Publiée" : "Brouillon"}{announcement.isPinned ? " · Épinglée" : ""}</p><h3 className="mt-2 text-xl font-bold tracking-[-.04em]">{announcement.title}</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-400">{announcement.content}</p></div><div className="flex h-fit gap-2"><button type="button" onClick={() => edit(announcement)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-white"><Pencil className="h-3.5 w-3.5" /></button><button type="button" onClick={() => deleteAnnouncement(announcement.id)} className="grid h-8 w-8 place-items-center border border-white/15 text-muted-foreground hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button></div></div></div></article>)}</div> : <div className="border border-dashed border-white/20 p-10 text-center font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">Aucune annonce pour le moment</div>}</section></div></DashboardLayout>;
}
