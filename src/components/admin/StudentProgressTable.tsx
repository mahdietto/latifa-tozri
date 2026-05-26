import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BookOpen, Calendar, CheckCircle2, CircleDashed, Star } from "lucide-react";

interface FableGameRow {
  id: string;
  fable_id: string;
  title: string;
  game_type: string;
  sort_order: number;
}

interface ProgressRow {
  id: string;
  fable_id: string;
  created_at: string;
  games_completed: string[];
  game_stars: Record<string, number>;
  game_completed_at: Record<string, string>;
  fables: { title: string } | null;
}

export interface StudentProgressTableRow {
  fableId: string;
  fableTitle: string;
  games: { id: string; title: string; completed: boolean; stars: number }[];
  activityDate: string | null;
}

const GAME_TYPE_LABELS: Record<string, string> = {
  image_word_match: "Images et mots",
  fill_blanks: "Texte à trous",
  memory_cards: "Cartes mémoire",
  true_false: "Vrai ou faux",
  crossword: "Mots croisés",
  paragraph_order: "Remise en ordre",
  mcq: "Choix multiples",
  video_sound_match: "Son et vidéo",
  expression_rating_table: "Auto-évaluation",
};

function parseJsonRecord<T extends Record<string, unknown>>(value: unknown): T {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as T;
  return {} as T;
}

function formatDateFr(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/** Strip noisy wording; prefer exercise name over generic "Jeu" labels. */
export function formatExerciseTitle(title: string, gameType: string): string {
  let t = (title || "")
    .replace(/\bquestions?\b/gi, "")
    .replace(/\bà choix multiples\b/gi, "")
    .replace(/\bchoix multiples\b/gi, "")
    .replace(/\s*[-–—]\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!t || /^jeu\s*\d*$/i.test(t)) {
    t = GAME_TYPE_LABELS[gameType] || gameType;
  }
  return t;
}

/** Use per-game completion dates only (updated_at is auto-set to now() by DB trigger). */
function latestActivityDate(
  rowCreatedAt: string,
  gameCompletedAt: Record<string, string>,
  gameIds: string[],
): string | null {
  const dates = gameIds
    .map((id) => gameCompletedAt[id])
    .filter(Boolean)
    .map((iso) => new Date(iso).getTime())
    .filter((t) => !Number.isNaN(t));
  if (dates.length > 0) return new Date(Math.max(...dates)).toISOString();
  const created = new Date(rowCreatedAt).getTime();
  return !Number.isNaN(created) ? rowCreatedAt : null;
}

function StarRating({ count, max = 5 }: { count: number; max?: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${count} sur ${max} étoiles`}>
      {Array.from({ length: max }).map((_, i) => (
        <Star
          key={i}
          className={`w-4 h-4 ${i < count ? "text-amber-400 fill-amber-400" : "text-muted-foreground/25"}`}
        />
      ))}
    </div>
  );
}

interface StudentProgressTableProps {
  userId: string;
}

const StudentProgressTable = ({ userId }: StudentProgressTableProps) => {
  const [rows, setRows] = useState<StudentProgressTableRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      const { data: progress, error } = await supabase
        .from("student_progress")
        .select("id, fable_id, created_at, games_completed, game_stars, game_completed_at, fables(title)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (error || !progress?.length) {
        setRows([]);
        setLoading(false);
        return;
      }

      const fableIds = [...new Set(progress.map((p) => p.fable_id))];
      const { data: allGames } = await supabase
        .from("fable_games")
        .select("id, fable_id, title, game_type, sort_order")
        .in("fable_id", fableIds)
        .order("sort_order", { ascending: true });

      if (cancelled) return;

      const gamesByFable = new Map<string, FableGameRow[]>();
      (allGames || []).forEach((g) => {
        const list = gamesByFable.get(g.fable_id) || [];
        list.push(g);
        gamesByFable.set(g.fable_id, list);
      });

      const built: StudentProgressTableRow[] = (progress as ProgressRow[]).map((p) => {
        const completedIds = Array.isArray(p.games_completed) ? p.games_completed : [];
        const gameStars = parseJsonRecord<Record<string, number>>(p.game_stars);
        const gameCompletedAt = parseJsonRecord<Record<string, string>>(p.game_completed_at);
        const fableGames = gamesByFable.get(p.fable_id) || [];

        const completedSet = new Set(completedIds.map((id) => String(id).toLowerCase()));
        const games = fableGames.map((g) => {
          const gid = String(g.id).toLowerCase();
          const completed = completedSet.has(gid);
          const starKey = Object.keys(gameStars).find((k) => k.toLowerCase() === gid);
          const stars = completed ? (starKey ? gameStars[starKey] : 0) : 0;
          return {
            id: g.id,
            title: formatExerciseTitle(g.title, g.game_type),
            completed,
            stars,
          };
        });

        return {
          fableId: p.fable_id,
          fableTitle: p.fables?.title || "—",
          games,
          activityDate: latestActivityDate(
            p.created_at,
            gameCompletedAt,
            fableGames.map((g) => g.id),
          ),
        };
      });

      setRows(built);
      setLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const summary = useMemo(() => {
    const exercises = rows.flatMap((r) => r.games);
    const completed = exercises.filter((g) => g.completed).length;
    const stars = rows.reduce((s, r) => {
      const fromGames = r.games.filter((g) => g.completed).reduce((a, g) => a + g.stars, 0);
      return s + fromGames;
    }, 0);
    return { fables: rows.length, completed, total: exercises.length, stars };
  }, [rows]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-14 gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <p className="text-sm text-muted-foreground font-body">Chargement de la progression…</p>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-12 text-center">
        <BookOpen className="w-10 h-10 text-muted-foreground/50 mx-auto mb-3" />
        <p className="font-body text-muted-foreground">Aucune fable ouverte pour cet élève.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 font-body">
      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Fables", value: summary.fables },
          { label: "Exercices faits", value: `${summary.completed}/${summary.total}` },
          { label: "Étoiles gagnées", value: summary.stars },
          {
            label: "Dernière activité",
            value: formatDateFr(
              rows.reduce<string | null>((latest, r) => {
                if (!r.activityDate) return latest;
                if (!latest) return r.activityDate;
                return new Date(r.activityDate) > new Date(latest) ? r.activityDate : latest;
              }, null),
            ),
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl bg-gradient-to-br from-primary/8 to-primary/3 border border-primary/15 px-4 py-3"
          >
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
              {item.label}
            </p>
            <p className="text-lg font-display font-bold text-foreground mt-0.5">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Fable cards */}
      <div className="space-y-4">
        {rows.map((row, index) => (
          <article
            key={row.fableId}
            className="rounded-2xl border border-border/80 bg-card shadow-sm overflow-hidden transition-shadow hover:shadow-md"
          >
            <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-4 bg-gradient-to-r from-slate-800 to-slate-700 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center text-sm font-bold">
                  {index + 1}
                </span>
                <h3 className="font-display text-lg font-semibold truncate">{row.fableTitle}</h3>
              </div>
              <div className="flex items-center gap-1.5 text-white/80 text-xs sm:text-sm flex-shrink-0">
                <Calendar className="w-3.5 h-3.5" />
                <span>{formatDateFr(row.activityDate)}</span>
              </div>
            </header>

            <ul className="divide-y divide-border/60">
              {row.games.length === 0 ? (
                <li className="px-5 py-4 text-sm text-muted-foreground">Aucun exercice configuré.</li>
              ) : (
                row.games.map((game) => (
                  <li
                    key={game.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 px-5 py-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground leading-snug">{game.title}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 sm:flex-shrink-0">
                      {game.completed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 px-3 py-1 text-xs font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complété
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-muted text-muted-foreground px-3 py-1 text-xs font-semibold">
                          <CircleDashed className="w-3.5 h-3.5" />
                          Incomplet
                        </span>
                      )}
                      {game.completed && <StarRating count={game.stars} />}
                    </div>
                  </li>
                ))
              )}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
};

export default StudentProgressTable;
