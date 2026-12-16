import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import {
  Expand,
  ImagePlus,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import PublicHeader from "@/components/PublicHeader";
import { usePublicTranslation } from "@/hooks/usePublicTranslation";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import "@/community-modern.css";

const emojis = ["❤️", "😂", "🔥", "👏", "😮", "🎨"] as const;
async function uploadCommunityImage(file: File) {
  const response = await fetch("/api/media/upload", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": file.type,
      "x-file-name": encodeURIComponent(file.name),
      "x-file-type": file.type,
      "x-media-kind": "community",
    },
    body: file,
  });
  const payload = (await response.json()) as {
    url?: string;
    key?: string;
    error?: string;
  };
  if (!response.ok || !payload.url || !payload.key)
    throw new Error(payload.error || "L’envoi de l’image a échoué.");
  return payload;
}

export default function CommunityPage() {
  const t = usePublicTranslation();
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
  const [fullscreenImage, setFullscreenImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);
  const [animatedReaction, setAnimatedReaction] = useState<string | null>(null);
  const [ownerTokens, setOwnerTokens] = useState<Record<number, string>>({});
  const [editingPost, setEditingPost] = useState<{
    id: number;
    caption: string;
    imageUrl?: string;
    imageKey?: string;
  } | null>(null);
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editPreview, setEditPreview] = useState("");
  const posts = postsQuery.data ?? [];
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved: Record<number, string> = {};
    for (const post of posts) {
      const token = window.localStorage.getItem(
        `luxsword:community-owner:${post.id}`
      );
      if (token) saved[post.id] = token;
    }
    setOwnerTokens(saved);
  }, [posts]);
  useEffect(() => {
    if (!fullscreenImage) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreenImage(null);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [fullscreenImage]);
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (selected.size > 12 * 1024 * 1024) {
      toast.error("L’image doit faire 12 Mo ou moins.");
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) {
      toast.error("Choisissez une image avant d’envoyer.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadCommunityImage(file);
      const result = await create.mutateAsync({
        imageUrl: uploaded.url!,
        imageKey: uploaded.key!,
        caption: caption.trim() || null,
      });
      window.localStorage.setItem(
        `luxsword:community-owner:${result.id}`,
        result.ownerToken
      );
      setOwnerTokens(current => ({
        ...current,
        [result.id]: result.ownerToken,
      }));
      setFile(null);
      setPreview("");
      setCaption("");
      if (result.moderation === "blocked")
        toast.error(
          "Le bot a bloqué ce message car il ressemble à une insulte ou à du spam."
        );
      else if (result.moderation === "published")
        toast.success("Image publiée directement : le bot l’a validée.");
      else
        toast.success(
          "Image reçue. Une validation administrateur est nécessaire car le bot n’a pas pu conclure."
        );
      await utils.community.listPublished.invalidate();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Impossible d’envoyer l’image."
      );
    } finally {
      setUploading(false);
    }
  };
  const addReaction = async (postId: number, emoji: string) => {
    const reactionKey = `${postId}-${emoji}`;
    setAnimatedReaction(reactionKey);
    window.setTimeout(
      () =>
        setAnimatedReaction(current =>
          current === reactionKey ? null : current
        ),
      420
    );
    try {
      const result = await react.mutateAsync({
        postId,
        emoji: emoji as (typeof emojis)[number],
      });
      if (!result.added)
        toast.info("Tu as déjà utilisé cette réaction sur cette création.");
      else await utils.community.listPublished.invalidate();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible d’ajouter la réaction."
      );
    }
  };
  const startEditing = (post: (typeof posts)[number]) => {
    if (!ownerTokens[post.id]) {
      toast.info(
        "Cette publication ne peut être modifiée que depuis l’appareil qui l’a créée."
      );
      return;
    }
    setEditingPost({
      id: post.id,
      caption: post.caption ?? "",
      imageUrl: post.imageUrl,
      imageKey: post.imageKey,
    });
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
      if (editFile) {
        const uploaded = await uploadCommunityImage(editFile);
        imageUrl = uploaded.url;
        imageKey = uploaded.key;
      }
      await updateByAuthor.mutateAsync({
        postId: editingPost.id,
        ownerToken,
        ...(imageUrl ? { imageUrl, imageKey } : {}),
        caption: editingPost.caption.trim() || null,
      });
      setEditingPost(null);
      setEditFile(null);
      setEditPreview("");
      await utils.community.listPublished.invalidate();
      toast.success("Publication modifiée.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible de modifier la publication."
      );
    } finally {
      setUploading(false);
    }
  };
  const removePost = async (postId: number) => {
    const ownerToken = ownerTokens[postId];
    if (!ownerToken) {
      toast.info(
        "Cette publication ne peut être supprimée que depuis l’appareil qui l’a créée."
      );
      return;
    }
    if (!window.confirm("Supprimer définitivement cette publication ?")) return;
    try {
      await deleteByAuthor.mutateAsync({ postId, ownerToken });
      window.localStorage.removeItem(`luxsword:community-owner:${postId}`);
      setOwnerTokens(current => {
        const next = { ...current };
        delete next[postId];
        return next;
      });
      if (editingPost?.id === postId) setEditingPost(null);
      await utils.community.listPublished.invalidate();
      toast.success("Publication supprimée.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible de supprimer la publication."
      );
    }
  };
  return (
    <div className="community-page min-h-screen text-foreground">
      <PublicHeader />
      <main tabIndex={-1} id="contenu" className="community-main container">
        <header className="community-intro">
          <div className="community-intro-copy">
            <p className="community-eyebrow">
              <MessageCircle aria-hidden="true" /> {t("public.communityTitle")}
            </p>
            <h1>{t("public.communityTitle")}</h1>
            <p className="community-description">
              {t("public.communityDescription")}
            </p>
            <div
              className="community-topics"
              aria-label={t("public.communityGallery")}
            >
              <span>{t("public.drawings")}</span>
              <span>{t("public.photos")}</span>
              <span>{t("public.creations")}</span>
            </div>
          </div>
          <div className="community-intro-note">
            <span className="community-icon-tile">
              <ImagePlus aria-hidden="true" />
            </span>
            <div>
              <p>{t("public.communityNote")}</p>
              <span>{t("public.communityNoteText")}</span>
            </div>
          </div>
        </header>

        <section
          className="community-layout"
          aria-label={t("public.communityGallery")}
        >
          <aside
            className="community-composer"
            aria-labelledby="community-composer-title"
          >
            <div className="community-composer-heading">
              <span className="community-icon-tile">
                <MessageCircle aria-hidden="true" />
              </span>
              <div>
                <p className="community-kicker">{t("public.yourTurn")}</p>
                <h2 id="community-composer-title">
                  {t("public.publishImage")}
                </h2>
              </div>
            </div>
            <p className="community-composer-description">
              {t("public.communityComposer")}
            </p>
            <form onSubmit={submit} className="community-form">
              <label className="community-upload">
                {preview ? (
                  <>
                    <img
                      src={preview}
                      alt="Aperçu"
                      className="community-upload-preview"
                    />
                    <span className="community-upload-title">
                      {t("public.changeImage")}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="community-upload-icon">
                      <ImagePlus aria-hidden="true" />
                    </span>
                    <span className="community-upload-title">
                      {t("public.chooseImage")}
                    </span>
                  </>
                )}
                <span className="community-upload-hint">
                  JPG, PNG ou WebP · 12 Mo max.
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={onFile}
                  aria-label="Choisir l’image à publier"
                />
              </label>
              <div className="community-field">
                <label htmlFor="community-caption">
                  {t("public.message")} <span>({t("public.optional")})</span>
                </label>
                <Textarea
                  id="community-caption"
                  value={caption}
                  onChange={event => setCaption(event.target.value)}
                  maxLength={500}
                  placeholder={t("public.messagePlaceholder")}
                  className="community-textarea"
                  aria-label="Message accompagnant ton image"
                  aria-describedby="community-caption-count"
                />
                <p
                  id="community-caption-count"
                  className="community-character-count"
                >
                  {caption.length} / 500 {t("public.characters")}
                </p>
              </div>
              <button
                type="submit"
                disabled={uploading || create.isPending}
                className="community-button community-button-primary community-submit"
              >
                {uploading ? (
                  <Loader2 className="community-spinner" aria-hidden="true" />
                ) : (
                  <Upload aria-hidden="true" />
                )}
                {uploading ? "Envoi…" : t("public.send")}
              </button>
              <p className="community-moderation">
                <ShieldCheck aria-hidden="true" />
                <span>
                  Le bot publie automatiquement les partages sûrs et bloque les
                  insultes ou le spam.
                </span>
              </p>
            </form>
          </aside>

          <section
            className="community-gallery"
            aria-labelledby="community-gallery-title"
          >
            <div className="community-gallery-heading">
              <div>
                <p className="community-kicker">{t("public.gallery")}</p>
                <h2 id="community-gallery-title">
                  {t("public.communityGallery")}
                </h2>
              </div>
              {!postsQuery.isLoading && !postsQuery.isError && (
                <span className="community-count">
                  {posts.length} partage{posts.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
            {postsQuery.isLoading ? (
              <div className="community-gallery-state" role="status">
                <Loader2 className="community-spinner" aria-hidden="true" />
                <h3>La galerie arrive…</h3>
                <p>Chargement des créations de la communauté.</p>
              </div>
            ) : posts.length ? (
              <div className="community-post-grid">
                {posts.map(post => (
                  <article key={post.id} className="community-post">
                    <button
                      type="button"
                      className="community-post-media"
                      onClick={() =>
                        setFullscreenImage({
                          src: post.imageUrl,
                          alt: post.caption || `Création de ${post.authorName}`,
                        })
                      }
                      aria-label="Ouvrir la photo en plein écran"
                    >
                      <img
                        src={post.imageUrl}
                        alt={post.caption || `Création de ${post.authorName}`}
                        className="community-post-image"
                        loading="lazy"
                      />
                      <span className="community-expand">
                        <Expand aria-hidden="true" />
                      </span>
                    </button>
                    <div className="community-post-body">
                      <div className="community-author">
                        <span className="community-author-icon">
                          <ImagePlus aria-hidden="true" />
                        </span>
                        <div>
                          <p className="community-author-name">
                            {post.authorName}
                          </p>
                          <p className="community-author-context">
                            {t("public.communityShared")}
                          </p>
                        </div>
                      </div>
                      {post.caption && (
                        <p className="community-post-caption">{post.caption}</p>
                      )}
                      {ownerTokens[post.id] && (
                        <div className="community-owner-actions">
                          <button
                            type="button"
                            onClick={() => startEditing(post)}
                            className="community-button community-button-secondary"
                          >
                            {t("public.edit")}
                          </button>
                          <button
                            type="button"
                            onClick={() => void removePost(post.id)}
                            disabled={deleteByAuthor.isPending}
                            className="community-button community-button-danger"
                          >
                            {t("public.delete")}
                          </button>
                        </div>
                      )}
                      {editingPost?.id === post.id && (
                        <div className="community-editor">
                          <p className="community-kicker">
                            Modifier ta publication
                          </p>
                          <label className="community-upload community-upload-edit">
                            {editPreview ? (
                              <img
                                src={editPreview}
                                alt="Nouvel aperçu"
                                className="community-upload-preview"
                              />
                            ) : (
                              "Remplacer l’image (facultatif)"
                            )}
                            <span className="community-upload-hint">
                              JPG, PNG ou WebP · 12 Mo max.
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="sr-only"
                              onChange={event => {
                                const selected = event.target.files?.[0];
                                if (!selected) return;
                                if (selected.size > 12 * 1024 * 1024) {
                                  toast.error(
                                    "L’image doit faire 12 Mo ou moins."
                                  );
                                  return;
                                }
                                setEditFile(selected);
                                setEditPreview(URL.createObjectURL(selected));
                              }}
                              aria-label="Remplacer l’image de cette publication"
                            />
                          </label>
                          <Textarea
                            value={editingPost.caption}
                            onChange={event =>
                              setEditingPost(current =>
                                current
                                  ? { ...current, caption: event.target.value }
                                  : current
                              )
                            }
                            maxLength={500}
                            placeholder="Modifier le message…"
                            className="community-textarea"
                            aria-label="Modifier le message de cette publication"
                          />
                          <p className="community-character-count">
                            {editingPost.caption.length} / 500 caractères
                          </p>
                          <div className="community-editor-actions">
                            <button
                              type="button"
                              onClick={() => void saveEdit()}
                              disabled={uploading || updateByAuthor.isPending}
                              className="community-button community-button-primary"
                            >
                              {uploading ? "Enregistrement…" : t("public.save")}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPost(null);
                                setEditFile(null);
                                setEditPreview("");
                              }}
                              className="community-button community-button-secondary"
                            >
                              {t("public.cancel")}
                            </button>
                          </div>
                        </div>
                      )}
                      <div
                        className="community-reactions"
                        aria-label="Réactions à cette création"
                      >
                        {emojis.map(emoji => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => void addReaction(post.id, emoji)}
                            className={`community-reaction ${animatedReaction === `${post.id}-${emoji}` ? "is-animated" : ""}`}
                            aria-label={`Réagir ${emoji}`}
                          >
                            <span className="community-reaction-emoji">
                              {emoji}
                            </span>
                            <span className="community-reaction-count">
                              {post.reactions?.[emoji] ?? 0}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : postsQuery.isError ? (
              <div className="community-gallery-state" role="status">
                <MessageCircle aria-hidden="true" />
                <h3>La galerie est indisponible</h3>
                <p>
                  Les créations n’ont pas pu être chargées. Réessaie un peu plus
                  tard.
                </p>
              </div>
            ) : (
              <div className="community-gallery-state">
                <span className="community-empty-icon">
                  <ImagePlus aria-hidden="true" />
                </span>
                <h3>La galerie est encore vide</h3>
                <p>
                  Sois le premier à partager une création.
                  <br />
                  Une image et quelques mots suffisent.
                </p>
              </div>
            )}
          </section>
        </section>
        <p className="community-footer-note">
          Les contenus doivent rester respectueux et adaptés à toute la
          communauté.{" "}
          <Link href="/" className="community-home-link">
            Retour à l’accueil
          </Link>
        </p>
      </main>
      {fullscreenImage && (
        <div
          className="community-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Photo en plein écran"
          onClick={() => setFullscreenImage(null)}
        >
          <button
            type="button"
            onClick={() => setFullscreenImage(null)}
            className="community-lightbox-close"
            aria-label="Fermer le plein écran"
          >
            <X aria-hidden="true" />
          </button>
          <img
            src={fullscreenImage.src}
            alt={fullscreenImage.alt}
            className="community-lightbox-image"
            onClick={event => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
