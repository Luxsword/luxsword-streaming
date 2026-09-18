import { ChangeEvent, FormEvent, useState } from "react";
import { ImagePlus, Loader2, MessageCircle, ShieldCheck, Upload } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import PublicHeader from "@/components/PublicHeader";
import { startLogin } from "@/const";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

async function uploadCommunityImage(file: File) {
  const response = await fetch("/api/media/upload", { method: "POST", credentials: "include", headers: { "Content-Type": file.type, "x-file-name": file.name, "x-file-type": file.type, "x-media-kind": "community" }, body: file });
  const payload = await response.json() as { url?: string; key?: string; error?: string };
  if (!response.ok || !payload.url || !payload.key) throw new Error(payload.error || "L’envoi de l’image a échoué.");
  return payload;
}

export default function CommunityPage() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const postsQuery = trpc.community.listPublished.useQuery();
  const create = trpc.community.create.useMutation();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const posts = postsQuery.data ?? [];

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (selected.size > 12 * 1024 * 1024) { toast.error("L’image doit faire 12 Mo ou moins."); return; }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) { toast.error("Choisissez une image avant d’envoyer."); return; }
    setUploading(true);
    try {
      const uploaded = await uploadCommunityImage(file);
      await create.mutateAsync({ imageUrl: uploaded.url!, imageKey: uploaded.key!, caption: caption.trim() || null });
      setFile(null); setPreview(""); setCaption("");
      toast.success("Image envoyée. Elle sera visible après validation.");
      await utils.community.listPublished.invalidate();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’envoyer l’image."); }
    finally { setUploading(false); }
  };
  return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="container pb-20 pt-10 sm:pt-14"><div className="relative border-b border-white/10 pb-8"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">Espace communautaire</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-6xl">La communauté</h1><p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">Partage tes dessins, tes photos et tes créations avec les autres membres de Luxsword_. Un petit salon visuel, dans l’esprit Discord.</p></div><section className="mt-9 grid gap-8 lg:grid-cols-[minmax(0,340px)_1fr]"><aside className="h-fit border border-white/10 bg-white/[.035] p-5"><div className="flex items-center gap-3"><MessageCircle className="h-5 w-5" /><div><p className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">Nouveau partage</p><h2 className="mt-1 text-xl font-bold">Publier une image</h2></div></div>{user ? <form onSubmit={submit} className="mt-6 space-y-4"><label className="flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 border border-dashed border-white/25 bg-black/20 p-4 text-center transition hover:border-white/60">{preview ? <img src={preview} alt="Aperçu" className="max-h-40 w-full object-contain" /> : <><ImagePlus className="h-7 w-7" /><span className="font-mono text-[10px] uppercase tracking-[.12em]">Choisir une photo ou un dessin</span><span className="text-xs text-muted-foreground">JPG, PNG ou WebP · 12 Mo max.</span></>}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} /></label><Textarea value={caption} onChange={event => setCaption(event.target.value)} maxLength={500} placeholder="Ajoute un petit message (facultatif)…" className="min-h-24" /><button type="submit" disabled={uploading || create.isPending} className="flex h-11 w-full items-center justify-center gap-2 bg-white font-mono text-[10px] uppercase tracking-[.13em] text-black transition hover:bg-zinc-200 disabled:opacity-50">{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {uploading ? "Envoi…" : "Envoyer à la communauté"}</button><p className="flex gap-2 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Chaque partage est vérifié avant publication.</p></form> : <div className="mt-6 border border-white/10 p-4"><p className="text-sm leading-6 text-zinc-400">Connecte-toi pour envoyer une photo ou un dessin.</p><button onClick={() => startLogin()} className="mt-4 w-full border border-white/25 px-4 py-3 font-mono text-[10px] uppercase tracking-[.13em] transition hover:bg-white hover:text-black">Se connecter</button></div>}</aside><section><div className="mb-4 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Galerie validée</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Les créations de la communauté</h2></div><span className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{posts.length} partage{posts.length > 1 ? "s" : ""}</span></div>{posts.length ? <div className="grid gap-4 sm:grid-cols-2">{posts.map(post => <article key={post.id} className="overflow-hidden border border-white/10 bg-black/20"><div className="aspect-square bg-zinc-900"><img src={post.imageUrl} alt={post.caption || `Création de ${post.authorName}`} className="h-full w-full object-cover" loading="lazy" /></div><div className="p-4"><p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{post.authorName}</p>{post.caption && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{post.caption}</p>}</div></article>)}</div> : <div className="border border-dashed border-white/20 p-10 text-center"><p className="font-mono text-xs uppercase tracking-[.14em] text-muted-foreground">La galerie est encore vide</p><p className="mt-3 text-sm text-zinc-400">Sois le premier à partager une création.</p></div>}</section></section><p className="mt-10 text-center text-xs text-muted-foreground">Les contenus doivent rester respectueux et adaptés à toute la communauté. <Link href="/" className="text-white underline underline-offset-4">Retour à l’accueil</Link></p></main></div>;
}
