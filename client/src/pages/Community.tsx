import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { Expand, ImagePlus, Loader2, MessageCircle, ShieldCheck, Upload, X } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import PublicHeader from "@/components/PublicHeader";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";

const emojis = ["❤️", "😂", "🔥", "👏", "😮", "🎨"] as const;
async function uploadCommunityImage(file: File) {
  const response = await fetch("/api/media/upload", { method: "POST", credentials: "include", headers: { "Content-Type": file.type, "x-file-name": encodeURIComponent(file.name), "x-file-type": file.type, "x-media-kind": "community" }, body: file });
  const payload = await response.json() as { url?: string; key?: string; error?: string };
  if (!response.ok || !payload.url || !payload.key) throw new Error(payload.error || "L’envoi de l’image a échoué.");
  return payload;
}

export default function CommunityPage() {
  const utils = trpc.useUtils();
  const postsQuery = trpc.community.listPublished.useQuery();
  const create = trpc.community.create.useMutation();
  const updateByAuthor = trpc.community.updateByAuthor.useMutation();
  const deleteByAuthor = trpc.community.deleteByAuthor.useMutation();
  const react = trpc.community.react.useMutation();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<{ src: string; alt: string } | null>(null);
  const [animatedReaction, setAnimatedReaction] = useState<string | null>(null);
  const [ownerTokens, setOwnerTokens] = useState<Record<number, string>>({});
  const [editingPost, setEditingPost] = useState<{ id: number; caption: string; imageUrl?: string; imageKey?: string } | null>(null);
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editPreview, setEditPreview] = useState("");
  const posts = postsQuery.data ?? [];
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved: Record<number, string> = {};
    for (const post of posts) { const token = window.localStorage.getItem(`luxsword:community-owner:${post.id}`); if (token) saved[post.id] = token; }
    setOwnerTokens(saved);
  }, [posts]);
  useEffect(() => { if (!fullscreenImage) return; const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setFullscreenImage(null); }; document.addEventListener("keydown", onKeyDown); document.body.style.overflow = "hidden"; return () => { document.removeEventListener("keydown", onKeyDown); document.body.style.overflow = ""; }; }, [fullscreenImage]);
  const onFile = (event: ChangeEvent<HTMLInputElement>) => { const selected = event.target.files?.[0]; if (!selected) return; if (selected.size > 12 * 1024 * 1024) { toast.error("L’image doit faire 12 Mo ou moins."); return; } setFile(selected); setPreview(URL.createObjectURL(selected)); };
  const submit = async (event: FormEvent) => { event.preventDefault(); if (!file) { toast.error("Choisissez une image avant d’envoyer."); return; } setUploading(true); try { const uploaded = await uploadCommunityImage(file); const result = await create.mutateAsync({ imageUrl: uploaded.url!, imageKey: uploaded.key!, caption: caption.trim() || null });
    window.localStorage.setItem(`luxsword:community-owner:${result.id}`, result.ownerToken);
    setOwnerTokens(current => ({ ...current, [result.id]: result.ownerToken }));
    setFile(null); setPreview(""); setCaption(""); if (result.moderation === "blocked") toast.error("Le bot a bloqué ce message car il ressemble à une insulte ou à du spam."); else if (result.moderation === "published") toast.success("Image publiée directement : le bot l’a validée."); else toast.success("Image reçue. Une validation administrateur est nécessaire car le bot n’a pas pu conclure."); await utils.community.listPublished.invalidate(); } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’envoyer l’image."); } finally { setUploading(false); } };
  const addReaction = async (postId: number, emoji: string) => { const reactionKey = `${postId}-${emoji}`; setAnimatedReaction(reactionKey); window.setTimeout(() => setAnimatedReaction(current => current === reactionKey ? null : current), 420); try { const result = await react.mutateAsync({ postId, emoji: emoji as typeof emojis[number] }); if (!result.added) toast.info("Tu as déjà utilisé cette réaction sur cette création."); else await utils.community.listPublished.invalidate(); } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’ajouter la réaction."); } };
  const startEditing = (post: (typeof posts)[number]) => {
    if (!ownerTokens[post.id]) { toast.info("Cette publication ne peut être modifiée que depuis l’appareil qui l’a créée."); return; }
    setEditingPost({ id: post.id, caption: post.caption ?? "", imageUrl: post.imageUrl, imageKey: post.imageKey });
    setEditFile(null);
    setEditPreview("");
  };
  const saveEdit = async () => {
    if (!editingPost) return;
    const ownerToken = ownerTokens[editingPost.id];
    if (!ownerToken) return;
    setUploading(true);
    try {
      let imageUrl: string | undefined;
      let imageKey: string | undefined;
      if (editFile) { const uploaded = await uploadCommunityImage(editFile); imageUrl = uploaded.url; imageKey = uploaded.key; }
      await updateByAuthor.mutateAsync({ postId: editingPost.id, ownerToken, ...(imageUrl ? { imageUrl, imageKey } : {}), caption: editingPost.caption.trim() || null });
      setEditingPost(null); setEditFile(null); setEditPreview("");
      await utils.community.listPublished.invalidate();
      toast.success("Publication modifiée.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible de modifier la publication."); } finally { setUploading(false); }
  };
  const removePost = async (postId: number) => {
    const ownerToken = ownerTokens[postId];
    if (!ownerToken) { toast.info("Cette publication ne peut être supprimée que depuis l’appareil qui l’a créée."); return; }
    if (!window.confirm("Supprimer définitivement cette publication ?")) return;
    try { await deleteByAuthor.mutateAsync({ postId, ownerToken }); window.localStorage.removeItem(`luxsword:community-owner:${postId}`); setOwnerTokens(current => { const next = { ...current }; delete next[postId]; return next; }); if (editingPost?.id === postId) setEditingPost(null); await utils.community.listPublished.invalidate(); toast.success("Publication supprimée."); } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible de supprimer la publication."); }
  };
  return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="container pb-20 pt-10 sm:pt-14"><div className="relative border-b border-white/10 pb-8"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">Espace communautaire</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-6xl">La communauté</h1><p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">Partage tes dessins, tes photos et tes créations avec les autres membres de Luxsword_. Un petit salon visuel, dans l’esprit Discord.</p></div><section className="mt-9 grid gap-8 lg:grid-cols-[minmax(0,340px)_1fr]"><aside className="h-fit border border-white/10 bg-white/[.035] p-5"><div className="flex items-center gap-3"><MessageCircle className="h-5 w-5" /><div><p className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">Nouveau partage</p><h2 className="mt-1 text-xl font-bold">Publier une image</h2></div></div><form onSubmit={submit} className="mt-6 space-y-4"><label className="flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 border border-dashed border-white/25 bg-black/20 p-4 text-center transition hover:border-white/60">{preview ? <img src={preview} alt="Aperçu" className="max-h-40 w-full object-contain" /> : <><ImagePlus className="h-7 w-7" /><span className="font-mono text-[10px] uppercase tracking-[.12em]">Choisir une photo ou un dessin</span><span className="text-xs text-muted-foreground">JPG, PNG ou WebP · 12 Mo max.</span></>}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} /></label><Textarea value={caption} onChange={event => setCaption(event.target.value)} maxLength={500} placeholder="Ajoute un petit message (facultatif)…" className="min-h-24" /><button type="submit" disabled={uploading || create.isPending} className="flex h-11 w-full items-center justify-center gap-2 bg-white font-mono text-[10px] uppercase tracking-[.13em] text-black transition hover:bg-zinc-200 disabled:opacity-50">{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {uploading ? "Envoi…" : "Envoyer à la communauté"}</button><p className="flex gap-2 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Le bot publie automatiquement les partages sûrs et bloque les insultes ou le spam.</p></form></aside><section><div className="mb-4 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Galerie validée</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Les créations de la communauté</h2></div><span className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{posts.length} partage{posts.length > 1 ? "s" : ""}</span></div>{posts.length ? <div className="grid gap-4 sm:grid-cols-2">{posts.map(post => <article key={post.id} className="overflow-hidden border border-white/10 bg-black/20"><button type="button" className="group relative block aspect-square w-full cursor-zoom-in bg-zinc-900" onClick={() => setFullscreenImage({ src: post.imageUrl, alt: post.caption || `Création de ${post.authorName}` })} aria-label="Ouvrir la photo en plein écran"><img src={post.imageUrl} alt={post.caption || `Création de ${post.authorName}`} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]" loading="lazy" /><span className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center bg-black/70 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"><Expand className="h-4 w-4" /></span></button><div className="p-4"><p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{post.authorName}</p>{post.caption && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{post.caption}</p>}{ownerTokens[post.id] && <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => startEditing(post)} className="border border-white/20 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[.12em] text-zinc-200 transition hover:border-white hover:bg-white hover:text-black">Modifier</button><button type="button" onClick={() => void removePost(post.id)} disabled={deleteByAuthor.isPending} className="border border-red-300/30 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[.12em] text-red-200 transition hover:border-red-200 hover:bg-red-200 hover:text-black disabled:opacity-50">Supprimer</button></div>}{editingPost?.id === post.id && <div className="mt-4 space-y-3 border border-white/15 bg-white/[.035] p-3"><label className="block cursor-pointer border border-dashed border-white/20 p-3 text-center text-xs text-zinc-300 hover:border-white/60">{editPreview ? <img src={editPreview} alt="Nouvel aperçu" className="max-h-36 w-full object-contain" /> : "Remplacer l’image (facultatif)"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={event => { const selected = event.target.files?.[0]; if (!selected) return; if (selected.size > 12 * 1024 * 1024) { toast.error("L’image doit faire 12 Mo ou moins."); return; } setEditFile(selected); setEditPreview(URL.createObjectURL(selected)); }} /></label><Textarea value={editingPost.caption} onChange={event => setEditingPost(current => current ? { ...current, caption: event.target.value } : current)} maxLength={500} placeholder="Modifier le message…" /><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void saveEdit()} disabled={uploading || updateByAuthor.isPending} className="bg-white px-3 py-2 font-mono text-[9px] uppercase tracking-[.12em] text-black transition hover:bg-zinc-200 disabled:opacity-50">{uploading ? "Enregistrement…" : "Enregistrer"}</button><button type="button" onClick={() => { setEditingPost(null); setEditFile(null); setEditPreview(""); }} className="border border-white/20 px-3 py-2 font-mono text-[9px] uppercase tracking-[.12em] text-zinc-300 transition hover:border-white hover:text-white">Annuler</button></div></div>}<div className="mt-4 flex flex-wrap gap-1.5">{emojis.map(emoji => <button key={emoji} type="button" onClick={() => void addReaction(post.id, emoji)} className={`border border-white/10 px-2 py-1 text-sm transition hover:border-white/40 hover:bg-white/10 active:scale-95 ${animatedReaction === `${post.id}-${emoji}` ? "animate-pulse border-white bg-white text-black shadow-[0_0_8px_#fff,0_0_22px_rgba(255,255,255,.9),0_0_44px_rgba(255,255,255,.55)]" : ""}`} aria-label={`Réagir ${emoji}`}>{emoji} <span className="ml-1 text-[10px] text-zinc-400">{post.reactions?.[emoji] ?? 0}</span></button>)}</div></div></article>)}</div> : <div className="border border-dashed border-white/20 p-10 text-center"><p className="font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">La galerie est encore vide</p><p className="mt-3 text-sm text-zinc-400">Sois le premier à partager une création.</p></div>}</section></section><p className="mt-10 text-center text-xs text-muted-foreground">Les contenus doivent rester respectueux et adaptés à toute la communauté. <Link href="/" className="text-white underline underline-offset-4">Retour à l’accueil</Link></p></main>{fullscreenImage && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 sm:p-10" role="dialog" aria-modal="true" aria-label="Photo en plein écran" onClick={() => setFullscreenImage(null)}><button type="button" onClick={() => setFullscreenImage(null)} className="absolute right-4 top-4 grid h-11 w-11 place-items-center border border-white/20 bg-black/60 text-white transition hover:bg-white hover:text-black" aria-label="Fermer le plein écran"><X className="h-5 w-5" /></button><img src={fullscreenImage.src} alt={fullscreenImage.alt} className="max-h-full max-w-full object-contain" onClick={event => event.stopPropagation()} /></div>}</div>;
}
