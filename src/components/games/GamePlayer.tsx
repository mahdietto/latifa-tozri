import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, CheckCircle2, Volume2, Star, Zap, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FableGame } from "@/hooks/use-fable-games";
import GameCompletionModal from "@/components/GameCompletionModal";
import ImageWordMatch from "./ImageWordMatch";
import FillBlanks from "./FillBlanks";
import MemoryCards from "./MemoryCards";
import TrueFalse from "./TrueFalse";
import Crossword from "./Crossword";
import ParagraphOrder from "./ParagraphOrder";
import MCQ from "./MCQ";
import VideoSoundMatch from "./VideoSoundMatch";
import ExpressionRatingTable from "./ExpressionRatingTable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { calculateTotalStars } from "@/lib/calculate-total-stars";

const GAME_LABELS: Record<string, string> = {
  image_word_match: "Images et Mots",
  fill_blanks: "Texte à trous",
  memory_cards: "Cartes Mémoire",
  true_false: "Vrai ou Faux",
  crossword: "Mots Croisés",
  paragraph_order: "Remise en ordre",
  mcq: "Questions à Choix Multiples",
  video_sound_match: "Son et Vidéo",
  expression_rating_table: "Auto-évaluation",
};

const GAME_ICONS: Record<string, string> = {
  image_word_match: "🖼️",
  fill_blanks: "📝",
  memory_cards: "🃏",
  true_false: "✅",
  crossword: "🔤",
  paragraph_order: "📖",
  mcq: "❓",
  video_sound_match: "🎧",
  expression_rating_table: "📊",
};

const GAME_DESCRIPTIONS: Record<string, string> = {
  image_word_match: "Associe chaque image au bon mot",
  fill_blanks: "Complète le texte avec les bons mots",
  memory_cards: "Retrouve les paires cachées",
  true_false: "Vrai ou Faux sur la fable",
  crossword: "Remplis la grille de mots croisés",
  paragraph_order: "Remets les événements dans l'ordre",
  mcq: "Questions sur la fable",
  video_sound_match: "Associe les sons aux images",
  expression_rating_table: "Évalue tes expressions",
};

const GAME_COLORS: Record<string, { from: string; to: string; border: string; shadow: string }> = {
  image_word_match:   { from: "from-violet-500/20", to: "to-indigo-500/10",  border: "border-violet-400/40",  shadow: "shadow-violet-500/20" },
  fill_blanks:        { from: "from-rose-500/20",   to: "to-pink-500/10",    border: "border-rose-400/40",    shadow: "shadow-rose-500/20" },
  memory_cards:       { from: "from-amber-500/20",  to: "to-orange-500/10",  border: "border-amber-400/40",   shadow: "shadow-amber-500/20" },
  true_false:         { from: "from-emerald-500/20",to: "to-teal-500/10",    border: "border-emerald-400/40", shadow: "shadow-emerald-500/20" },
  crossword:          { from: "from-sky-500/20",    to: "to-cyan-500/10",    border: "border-sky-400/40",     shadow: "shadow-sky-500/20" },
  paragraph_order:    { from: "from-fuchsia-500/20",to: "to-purple-500/10",  border: "border-fuchsia-400/40", shadow: "shadow-fuchsia-500/20" },
  mcq:                { from: "from-blue-500/20",   to: "to-indigo-500/10",  border: "border-blue-400/40",    shadow: "shadow-blue-500/20" },
  video_sound_match:  { from: "from-orange-500/20", to: "to-yellow-500/10",  border: "border-orange-400/40",  shadow: "shadow-orange-500/20" },
  expression_rating_table: { from: "from-teal-500/20", to: "to-green-500/10", border: "border-teal-400/40",  shadow: "shadow-teal-500/20" },
};

const DEFAULT_COLOR = { from: "from-primary/20", to: "to-primary/5", border: "border-primary/30", shadow: "shadow-primary/20" };

interface GamePlayerProps {
  games: FableGame[];
  fableTitle: string;
  fableVideoUrl?: string;
  completedGameIds: string[];
  onGameComplete: (gameId: string) => void;
  onBack: () => void;
  onActivityChange?: (activity: { type: "game"; fableTitle: string; gameTitle: string; gameType: string } | null) => void;
}

const GamePlayer = ({ games, fableTitle, fableVideoUrl, completedGameIds, onGameComplete, onBack, onActivityChange }: GamePlayerProps) => {
  const [selectedGame, setSelectedGame] = useState<FableGame | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalData, setModalData] = useState({ score: 0, total: 0, starsEarned: 0, totalStars: 0 });
  const [isClipPlaying, setIsClipPlaying] = useState(false);
  const { user } = useAuth();
  const clipVideoRef = useRef<HTMLVideoElement | null>(null);

  const videoSegment = useMemo(() => {
    const raw = selectedGame?.game_data?.videoSegment;
    if (!raw?.enabled) return null;
    const start = Number(raw.startSeconds ?? 0);
    const end = Number(raw.endSeconds ?? 0);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
    return { start, end, blindAudioOnly: Boolean(raw.blindAudioOnly) };
  }, [selectedGame]);

  const handleGameComplete = useCallback(async (gameId: string, score: number, total: number) => {
    const starsEarned = total === 0 ? 3 : score >= total ? 5 : score >= total * 0.75 ? 4 : score >= total * 0.5 ? 3 : score >= total * 0.25 ? 2 : 1;

    await new Promise<void>((resolve) => {
      onGameComplete(gameId);
      setTimeout(resolve, 300);
    });

    if (user && games.length > 0) {
      const fableId = games[0].fable_id;
      const { data: existing } = await supabase
        .from("student_progress")
        .select("*")
        .eq("user_id", user.id)
        .eq("fable_id", fableId)
        .maybeSingle();

      const now = new Date().toISOString();
      if (existing) {
        const gameStars = { ...((existing.game_stars as Record<string, number>) || {}) };
        const gameCompletedAt = { ...((existing.game_completed_at as Record<string, string>) || {}) };
        gameStars[gameId] = Math.max(gameStars[gameId] || 0, starsEarned);
        gameCompletedAt[gameId] = now;
        const newStars = Math.max(existing.stars || 0, starsEarned);
        await supabase.from("student_progress").update({
          stars: newStars,
          game_stars: gameStars,
          game_completed_at: gameCompletedAt,
        }).eq("user_id", user.id).eq("fable_id", fableId);
      } else {
        await supabase.from("student_progress").insert({
          user_id: user.id,
          fable_id: fableId,
          stars: starsEarned,
          game_stars: { [gameId]: starsEarned },
          game_completed_at: { [gameId]: now },
        });
      }
    }

    let totalStars = 0;
    if (user) {
      const { data } = await supabase.from("student_progress").select("stars, game_stars").eq("user_id", user.id);
      totalStars = calculateTotalStars(data || []);
    }

    if ((window as any).__refreshStars) (window as any).__refreshStars();

    setModalData({ score, total, starsEarned, totalStars });
    setModalOpen(true);
  }, [onGameComplete, user, games]);

  const renderGame = (game: FableGame) => {
    const onComplete = (score: number, total: number) => handleGameComplete(game.id, score, total);
    switch (game.game_type) {
      case "image_word_match": return <ImageWordMatch gameData={game.game_data} onComplete={onComplete} />;
      case "fill_blanks":      return <FillBlanks gameData={game.game_data} onComplete={onComplete} />;
      case "memory_cards":     return <MemoryCards gameData={game.game_data} onComplete={onComplete} />;
      case "true_false":       return <TrueFalse gameData={game.game_data} onComplete={onComplete} />;
      case "crossword":        return <Crossword gameData={game.game_data} onComplete={onComplete} />;
      case "paragraph_order":  return <ParagraphOrder gameData={game.game_data} onComplete={onComplete} />;
      case "mcq":              return <MCQ gameData={game.game_data} onComplete={onComplete} />;
      case "video_sound_match":return <VideoSoundMatch gameData={game.game_data} onComplete={onComplete} />;
      case "expression_rating_table": return <ExpressionRatingTable gameData={game.game_data} onComplete={onComplete} />;
      default: return <p className="font-body text-muted-foreground">Jeu non reconnu.</p>;
    }
  };

  const playClip  = () => { if (!clipVideoRef.current || !videoSegment) return; const v = clipVideoRef.current; if (v.currentTime < videoSegment.start || v.currentTime >= videoSegment.end) v.currentTime = videoSegment.start; v.play(); };
  const pauseClip = () => { clipVideoRef.current?.pause(); };
  const replayClip = () => { if (!clipVideoRef.current || !videoSegment) return; clipVideoRef.current.currentTime = videoSegment.start; clipVideoRef.current.play(); };

  useEffect(() => {
    if (!selectedGame) { onActivityChange?.(null); return; }
    onActivityChange?.({ type: "game", fableTitle, gameTitle: selectedGame.title || GAME_LABELS[selectedGame.game_type] || selectedGame.game_type, gameType: selectedGame.game_type });
  }, [selectedGame, fableTitle, onActivityChange]);

  const completedIdSet = useMemo(
    () => new Set(completedGameIds.map((id) => String(id).toLowerCase())),
    [completedGameIds],
  );
  const completedCount = games.filter((g) => completedIdSet.has(g.id.toLowerCase())).length;
  const totalCount = games.length;
  const progressPct = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  return (
    <div className="space-y-6 overflow-x-hidden">
      <GameCompletionModal
        open={modalOpen}
        score={modalData.score}
        total={modalData.total}
        starsEarned={modalData.starsEarned}
        totalStars={modalData.totalStars}
        onClose={() => { setModalOpen(false); setSelectedGame(null); }}
      />

      <AnimatePresence mode="wait">
        {/* ── ACTIVE GAME VIEW ───────────────────────────────────────────── */}
        {selectedGame ? (
          <motion.div key="game" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.3 }}>

            {/* Back button */}
            <button
              onClick={() => setSelectedGame(null)}
              className="mb-6 flex items-center gap-2 text-sm font-body text-muted-foreground hover:text-foreground transition-colors group"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-card border border-border group-hover:border-primary/40 transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" />
              </span>
              Retour aux jeux
            </button>

            {/* Game header card */}
            {(() => {
              const colors = GAME_COLORS[selectedGame.game_type] ?? DEFAULT_COLOR;
              return (
                <div className={`mb-6 w-full rounded-2xl border bg-gradient-to-br ${colors.from} ${colors.to} ${colors.border} p-4 md:p-5 shadow-lg ${colors.shadow}`}>
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{GAME_ICONS[selectedGame.game_type] ?? "🎮"}</span>
                    <div>
                      <h3 className="font-display text-xl font-bold text-foreground leading-tight">
                        {GAME_LABELS[selectedGame.game_type] || selectedGame.game_type}
                      </h3>
                      {selectedGame.title && (
                        <p className="font-body text-sm md:text-base text-muted-foreground mt-0.5">{selectedGame.title}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Video clip segment */}
            {videoSegment && fableVideoUrl && (
              <div className="mb-6 rounded-2xl border border-border bg-card overflow-hidden shadow-md">
                <div className="px-4 py-3 border-b border-border/60 bg-muted/30">
                  <p className="font-body text-sm font-semibold text-foreground">🎬 Extrait vidéo</p>
                  <p className="font-body text-xs text-muted-foreground">Regarde l'extrait puis réponds aux questions.</p>
                </div>
                <div className="relative w-full aspect-video bg-black">
                  {videoSegment.blindAudioOnly && selectedGame.game_type !== "video_sound_match" && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90">
                      <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                        <Volume2 className="w-7 h-7" />
                      </div>
                      <p className="text-xs font-body text-white/70">Extrait audio uniquement</p>
                    </div>
                  )}
                  <video
                    ref={clipVideoRef}
                    src={fableVideoUrl}
                    className={`absolute inset-0 h-full w-full ${videoSegment.blindAudioOnly && selectedGame.game_type !== "video_sound_match" ? "opacity-0" : "opacity-100"}`}
                    controls={false}
                    muted={selectedGame.game_type === "video_sound_match"}
                    playsInline
                    disablePictureInPicture
                    controlsList="nodownload noplaybackrate noremoteplayback"
                    onLoadedMetadata={(e) => {
                      const video = e.currentTarget;
                      if (!videoSegment) return;
                      video.muted = selectedGame.game_type === "video_sound_match";
                      video.currentTime = Math.max(0, videoSegment.start);
                    }}
                    onPlay={() => setIsClipPlaying(true)}
                    onPause={() => setIsClipPlaying(false)}
                    onSeeking={(e) => {
                      const v = e.currentTarget;
                      if (!videoSegment) return;
                      if (v.currentTime < videoSegment.start) v.currentTime = videoSegment.start;
                      if (v.currentTime > videoSegment.end)   v.currentTime = videoSegment.end;
                    }}
                    onTimeUpdate={(e) => {
                      const v = e.currentTarget;
                      if (!videoSegment) return;
                      if (v.currentTime >= videoSegment.end) { v.pause(); v.currentTime = videoSegment.end; }
                    }}
                  />
                </div>
                <div className="px-4 py-3 border-t border-border/60 flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="default"   onClick={playClip}   className="font-body min-h-[44px] rounded-full px-4">▶ Lire</Button>
                  <Button size="sm" variant="secondary" onClick={pauseClip}  className="font-body min-h-[44px] rounded-full px-4">⏸ Pause</Button>
                  <Button size="sm" variant="outline"   onClick={replayClip} className="font-body min-h-[44px] rounded-full px-4">↺ Rejouer</Button>
                  <span className="text-xs text-muted-foreground font-body md:ml-auto">
                    {videoSegment.start}s – {videoSegment.end}s {isClipPlaying ? "• ▶" : ""}
                  </span>
                </div>
              </div>
            )}

            {/* Game content */}
            <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6 shadow-sm">
              {renderGame(selectedGame)}
            </div>
          </motion.div>

        ) : (
        /* ── GAME SELECTION HUB ──────────────────────────────────────────── */
          <motion.div key="list" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.3 }}>

            {/* Back */}
            <button
              onClick={onBack}
              className="mb-6 flex items-center gap-2 text-sm font-body text-muted-foreground hover:text-foreground transition-colors group"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-card border border-border group-hover:border-primary/40 transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" />
              </span>
              Retour à la fable
            </button>

            {/* Hero header */}
            <div className="mb-8 rounded-3xl overflow-hidden border border-white/20 bg-gradient-to-br from-indigo-600/90 via-violet-600/80 to-fuchsia-600/70 p-7 shadow-2xl shadow-indigo-500/20 relative">
              {/* Decorative blobs */}
              <div className="pointer-events-none absolute -top-8 -right-8 w-48 h-48 rounded-full bg-amber-400/20 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-6 -left-6 w-36 h-36 rounded-full bg-fuchsia-400/20 blur-2xl" />

              <div className="relative z-10">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <div className="mb-1 flex items-center gap-2">
                      <Zap className="w-4 h-4 text-amber-300" />
                      <span className="text-xs font-body font-bold uppercase tracking-widest text-white/70">Mini-Jeux</span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-white leading-tight md:text-3xl">
                      {fableTitle}
                    </h3>
                  </div>

                  {/* Stars badge */}
                  <div className="flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-4 py-2 backdrop-blur-sm">
                    <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
                    <span className="font-body text-sm font-bold text-white">
                      {completedCount} / {totalCount}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-body text-xs text-white/70">Progression</span>
                    <span className="font-body text-xs font-bold text-white/90">{Math.round(progressPct)}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400"
                      initial={{ width: 0 }}
                      animate={{ width: `${progressPct}%` }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Game cards grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {games.map((game, index) => {
                const completed = completedIdSet.has(game.id.toLowerCase());
                const colors = GAME_COLORS[game.game_type] ?? DEFAULT_COLOR;
                const icon = GAME_ICONS[game.game_type] ?? "🎮";
                const label = GAME_LABELS[game.game_type] || game.game_type;
                const desc = game.title || GAME_DESCRIPTIONS[game.game_type] || "";

                return (
                  <motion.button
                    key={game.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.06, duration: 0.35 }}
                    whileHover={{ scale: 1.025, y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setSelectedGame(game)}
                    className={`
                      group relative w-full text-left rounded-2xl border bg-gradient-to-br p-5
                      transition-all duration-300 shadow-md hover:shadow-xl
                      min-h-[44px]
                      ${completed
                        ? "border-emerald-400/50 from-emerald-500/15 to-teal-500/5 shadow-emerald-500/10 hover:shadow-emerald-500/25"
                        : `${colors.border} ${colors.from} ${colors.to} ${colors.shadow} hover:shadow-lg`
                      }
                    `}
                  >
                    {/* Completed glow overlay */}
                    {completed && (
                      <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-br from-emerald-400/5 to-transparent" />
                    )}

                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        {/* Icon bubble */}
                        <div className={`
                          shrink-0 flex h-11 w-11 items-center justify-center rounded-xl text-xl
                          transition-transform duration-300 group-hover:scale-110
                          ${completed ? "bg-emerald-100/50 dark:bg-emerald-900/30" : "bg-white/40 dark:bg-white/10"}
                          border ${completed ? "border-emerald-300/40" : "border-white/30"}
                        `}>
                          {icon}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="font-display font-bold text-foreground text-sm leading-tight">
                            {label}
                          </p>
                          {desc && (
                            <p className="font-body text-xs text-muted-foreground mt-0.5 leading-relaxed line-clamp-2">
                              {desc}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Status indicator */}
                      <div className="shrink-0">
                        {completed ? (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 shadow-md shadow-emerald-500/40">
                            <CheckCircle2 className="w-4 h-4 text-white" />
                          </div>
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 border border-white/30 group-hover:bg-primary/20 group-hover:border-primary/40 transition-colors">
                            <span className="text-xs font-bold text-foreground/50 group-hover:text-primary transition-colors">▶</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bottom accent line */}
                    <div className={`
                      absolute bottom-0 left-4 right-4 h-0.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300
                      ${completed ? "bg-emerald-400/60" : "bg-primary/40"}
                    `} />
                  </motion.button>
                );
              })}
            </div>

            {/* All complete celebration */}
            {completedCount === totalCount && totalCount > 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4 }}
                className="mt-6 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/15 to-orange-500/10 p-5 text-center shadow-lg shadow-amber-500/10"
              >
                <p className="text-2xl mb-1">🏆</p>
                <p className="font-display font-bold text-foreground">Tous les jeux complétés !</p>
                <p className="font-body text-sm text-muted-foreground mt-1">Félicitations, tu as maîtrisé cette fable !</p>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GamePlayer;