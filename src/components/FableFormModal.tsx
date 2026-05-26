import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import type { Fable } from "@/data/fables";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { X, Upload, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useFableGames } from "@/hooks/use-fable-games";
import GameEditorVisual from "@/components/admin/GameEditorVisual";
import { buildThemeOptions } from "@/data/themes";
import { buildOriginOptions, fetchOriginRows, type OriginOption, type OriginRow } from "@/data/origins";
import { useAuth } from "@/contexts/AuthContext";
import { useNavOverlay } from "@/contexts/NavOverlayContext";

interface FableFormModalProps {
  fable?: Fable | null;
  onClose: () => void;
  onSaved: () => void;
}

const FableFormModal = ({ fable, onClose, onSaved }: FableFormModalProps) => {
  // #region agent log
  const __dbg = (hypothesisId: string, message: string, data: Record<string, unknown>) => {
    if (!import.meta.env.DEV) return;
    fetch("http://127.0.0.1:7421/ingest/c6053bea-9487-4841-81bf-5bdbee3fc35f", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "f7f7b3" },
      body: JSON.stringify({
        sessionId: "f7f7b3",
        runId: "pre-fix",
        hypothesisId,
        location: "src/components/FableFormModal.tsx",
        message,
        data,
        timestamp: Date.now(),
      }),
    }).catch(() => {});
  };
  // #endregion agent log

  const { isAdmin } = useAuth();
  const { setHeaderSuppressed } = useNavOverlay();
  const isEdit = !!fable;

  useEffect(() => {
    setHeaderSuppressed(true);
    return () => setHeaderSuppressed(false);
  }, [setHeaderSuppressed]);
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);
  const [title, setTitle] = useState(fable?.title || "");
  const [slug, setSlug] = useState(fable?.slug || "");
  const [teaser, setTeaser] = useState(fable?.teaser || "");
  const [moral, setMoral] = useState(fable?.moral || "");
  const [story, setStory] = useState(fable?.story || "");
  const [difficulty, setDifficulty] = useState<string>(fable?.difficulty || "Facile");
  const [duration, setDuration] = useState(fable?.duration || "3 min");
  const [hasGame, setHasGame] = useState(fable?.hasGame || false);
  const [videoUrl, setVideoUrl] = useState(fable?.videoUrl || "");
  const [theme, setTheme] = useState(fable?.theme || "");
  const [origin, setOrigin] = useState(fable?.origin || "");
  const [originRows, setOriginRows] = useState<OriginRow[]>([]);
  const [originOptions, setOriginOptions] = useState<OriginOption[]>([]);
  const [imagePreview, setImagePreview] = useState(fable?.image || "");
  const [imageUrlToSave, setImageUrlToSave] = useState<string>(() => {
    const raw = typeof fable?.image_url === "string" ? fable.image_url.trim() : "";
    if (raw) return raw;
    // If legacy data came only through `image`, keep remote URL instead of clearing DB image_url on edit.
    const preview = typeof fable?.image === "string" ? fable.image.trim() : "";
    return preview.startsWith("http") ? preview.split("?v=")[0] : "";
  });
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [savedFableId, setSavedFableId] = useState<string | null>(fable?.id || null);
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const { toast } = useToast();
  const { games, refetch: refetchGames } = useFableGames(
    savedFableId ? { id: savedFableId, slug } : slug ? { slug } : undefined,
    { withGameData: true },
  );
  const themeOptions = buildThemeOptions([]);

  useEffect(() => {
    const loadOrigins = async () => {
      try {
        const rows = await fetchOriginRows();
        setOriginRows(rows);
      } catch (err: any) {
        toast({
          title: "Erreur origines",
          description: err?.message || "Impossible de charger les origines.",
          variant: "destructive",
        });
      }
    };
    loadOrigins();
  }, [toast]);

  useEffect(() => {
    setOriginOptions(buildOriginOptions([], originRows));
  }, [originRows]);

  useEffect(() => {
    // #region agent log
    __dbg("H_FORM_INIT", "form:init", {
      isEdit,
      fableId: fable?.id ?? null,
      fableImagePreview: fable?.image || "",
      fableImageUrlRaw: typeof (fable as any)?.image_url === "string" ? (fable as any).image_url : null,
      initialImageUrlToSaveLength: imageUrlToSave.length,
      initialVideoUrlLength: (fable?.videoUrl || "").length,
      initialTitleLength: (fable?.title || "").length,
      initialTeaserLength: (fable?.teaser || "").length,
      initialTheme: fable?.theme || "",
      initialOrigin: fable?.origin || "",
      hasGameInitial: Boolean(fable?.hasGame),
    });
    // #endregion agent log
  }, [fable?.id, fable?.image, fable?.videoUrl, fable?.title, fable?.teaser, fable?.theme, fable?.hasGame, imageUrlToSave.length, isEdit]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    // Instant preview
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = URL.createObjectURL(file);
    setImagePreview(objectUrlRef.current);

    const ext = file.name.includes(".") ? file.name.split(".").pop() : "jpg";
    const path = `${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}.${ext}`;

    try {
      setIsUploadingImage(true);
      const { error } = await supabase.storage.from("fable-images").upload(path, file, {
        upsert: true,
        contentType: file.type || `image/${ext}`,
      });
      if (!error) {
        const { data: urlData } = supabase.storage.from("fable-images").getPublicUrl(path);
        const finalUrl = `${urlData.publicUrl}${urlData.publicUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;
        setImageUrlToSave(finalUrl);
        setImagePreview(finalUrl);
      } else {
        console.warn("[FableFormModal] storage upload:", error);
        toast({
          title: "Envoi Supabase impossible",
          description: `${error.message} — aperçu local utilisé ; vérifie les droits storage (admin).`,
          variant: "destructive",
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast({ title: "Erreur d’upload", description: msg, variant: "destructive" });
    } finally {
      setIsUploadingImage(false);
      // Allow choosing the same file again (otherwise onChange does not fire)
      input.value = "";
    }
  };

  const openFilePicker = () => {
    const el = fileRef.current;
    if (el) el.value = "";
    el?.click();
  };

  const generateSlug = (t: string) =>
    t.toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, "-").replace(/^-|-$/g, "");

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isEdit && !savedFableId) setSlug(generateSlug(val));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingImage) {
      toast({ title: "Upload en cours", description: "Attends la fin de l’upload de l’image.", variant: "destructive" });
      return;
    }
    try {
      const fableData = {
        title,
        slug: slug || generateSlug(title),
        teaser,
        moral,
        story,
        difficulty,
        duration,
        has_game: hasGame,
        video_url: videoUrl || null,
        image_url: imageUrlToSave || "",
        theme,
        origin: origin || null,
      };
      // #region agent log
      __dbg("H_SAVE_PAYLOAD", "save:submit", {
        mode: isEdit ? "edit" : savedFableId ? "edit-after-create" : "create",
        targetFableId: fable?.id || savedFableId || null,
        payload: {
          title,
          slug: fableData.slug,
          teaserLength: teaser.length,
          moralLength: moral.length,
          storyLength: story.length,
          difficulty,
          duration,
          has_game: hasGame,
          video_url_length: (videoUrl || "").length,
          has_image_url: Boolean(imageUrlToSave),
          image_url_length: imageUrlToSave.length,
          theme,
          origin,
        },
      });
      // #endregion agent log

      if (isEdit && fable) {
        const { error, count } = await supabase.from("fables").update(fableData).eq("id", fable.id);
        // #region agent log
        __dbg("H_UPDATE_RESULT", "save:update-result", {
          branch: "isEdit",
          fableId: fable.id,
          error: error ? { message: error.message, code: error.code } : null,
          count: count ?? null,
        });
        // #endregion agent log
        toast({ title: "Fable modifiée !" });
      } else if (savedFableId) {
        const { error, count } = await supabase.from("fables").update(fableData).eq("id", savedFableId);
        // #region agent log
        __dbg("H_UPDATE_RESULT", "save:update-result", {
          branch: "savedFableId",
          fableId: savedFableId,
          error: error ? { message: error.message, code: error.code } : null,
          count: count ?? null,
        });
        // #endregion agent log
        toast({ title: "Fable modifiée !" });
      } else {
        const { data, error } = await supabase.from("fables").insert(fableData).select().single();
        // #region agent log
        __dbg("H_INSERT_RESULT", "save:insert-result", {
          error: error ? { message: error.message, code: error.code } : null,
          createdFableId: data?.id ?? null,
        });
        // #endregion agent log
        if (error) throw error;
        setSavedFableId(data.id);
        toast({ title: "Fable créée ! Vous pouvez maintenant ajouter des jeux." });
        return;
      }
      onSaved();
    } catch (err: any) {
      // #region agent log
      __dbg("H_SAVE_THROW", "save:throw", {
        message: err?.message || String(err),
      });
      // #endregion agent log
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/50 backdrop-blur-sm p-4" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-card rounded-lg border border-border shadow-xl w-[90vw] max-w-3xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between p-6 border-b border-border">
          <h2 className="font-display text-2xl font-bold text-foreground ">
            {isEdit || savedFableId ? "Modifier la fable" : "Ajouter une fable"}
          </h2>
          <Button size="icon" variant="ghost" onClick={onClose} className="h-11 w-11 min-h-[44px] min-w-[44px]">
            <X className="w-5 h-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <Label className="font-body">Image (couverture)</Label>
            <button
              type="button"
              className="mt-2 w-full border-2 border-dashed border-border rounded-lg p-4 text-center cursor-pointer hover:border-primary transition-colors"
              onClick={(e) => {
                e.preventDefault();
                openFilePicker();
              }}
            >
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Aperçu"
                  className="pointer-events-none mx-auto h-40 w-full max-w-full select-none rounded-md object-cover"
                  draggable={false}
                />
              ) : (
                <div className="py-8">
                  <Upload className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground font-body">Cliquer pour télécharger une image</p>
                </div>
              )}
              {imagePreview && (
                <p className="mt-2 text-xs text-muted-foreground font-body">
                  {isUploadingImage ? "Upload en cours..." : "Cliquer pour changer l’image"}
                </p>
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="font-body">Titre</Label>
              <Input value={title} onChange={(e) => handleTitleChange(e.target.value)} required placeholder="Le Corbeau et le Renard" className="text-base min-h-[44px]" />
            </div>
            <div className="space-y-2">
              <Label className="font-body">Slug</Label>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} required placeholder="corbeau-renard" className="text-base min-h-[44px]" />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="font-body">Accroche</Label>
            <Input value={teaser} onChange={(e) => setTeaser(e.target.value)} required placeholder="Un renard rusé..." className="text-base min-h-[44px]" />
          </div>

          <div className="space-y-2">
            <Label className="font-body">Morale</Label>
            <Input value={moral} onChange={(e) => setMoral(e.target.value)} required placeholder="Tout flatteur vit aux dépens..." className="text-base min-h-[44px]" />
          </div>

          {isAdmin && (
            <div className="space-y-2">
              <Label className="font-body">Histoire</Label>
              <Textarea value={story} onChange={(e) => setStory(e.target.value)} required rows={6} placeholder="Maître Corbeau, sur un arbre perché..." className="text-base" />
            </div>
          )}

          <div className="space-y-2">
            <Label className="font-body">URL Vidéo (Cloudinary)</Label>
            <Input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://res.cloudinary.com/..." className="text-base min-h-[44px]" />
          </div>

          <div className="space-y-2">
            <Label className="font-body">Thème</Label>
            <select value={theme} onChange={(e) => setTheme(e.target.value)} className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 py-2 text-sm font-body">
              <option value="">— Choisir un thème —</option>
              {themeOptions.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label className="font-body">Origine</Label>
            <select value={origin} onChange={(e) => setOrigin(e.target.value)} className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 py-2 text-sm font-body">
              <option value="">— Choisir une origine —</option>
              {originOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="font-body">Difficulté</Label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 py-2 text-sm font-body">
                <option value="Facile">Facile</option>
                <option value="Moyen">Moyen</option>
                <option value="Difficile">Difficile</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label className="font-body">Durée</Label>
              <Input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="3 min" className="text-base min-h-[44px]" />
            </div>
            <div className="flex items-end pb-1 gap-2">
              <input type="checkbox" id="hasGame" checked={hasGame} onChange={(e) => setHasGame(e.target.checked)} className="w-4 h-4" />
              <Label htmlFor="hasGame" className="font-body">Mini-jeu</Label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={onClose} className="min-h-[44px] min-w-[44px] font-body text-base">Annuler</Button>
            <Button type="submit" className="min-h-[44px] min-w-[44px] gap-2 font-body text-base font-semibold" disabled={isUploadingImage}>
              <Save className="w-4 h-4" />
              {isEdit || savedFableId ? "Modifier" : "Créer et ajouter des jeux"}
            </Button>
          </div>
        </form>

        {savedFableId && (
          <div className="px-6 pb-6 border-t border-border pt-4">
            <GameEditorVisual fableId={savedFableId} games={games} onRefresh={refetchGames} />
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default FableFormModal;
