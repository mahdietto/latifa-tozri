/** One row from student_progress (stars fields only). */
export type ProgressStarsRow = {
  stars?: number | null;
  game_stars?: Record<string, unknown> | null;
};

/** Sum stars from per-exercise game_stars JSON. */
export function sumGameStars(gameStars: Record<string, unknown> | null | undefined): number {
  if (!gameStars || typeof gameStars !== "object" || Array.isArray(gameStars)) return 0;
  return Object.values(gameStars).reduce((s, v) => s + (Number(v) || 0), 0);
}

/**
 * Total star balance for a student.
 * Uses sum of all game_stars (per completed exercise); falls back to row.stars if empty.
 */
export function calculateTotalStars(progress: ProgressStarsRow[]): number {
  return progress.reduce((total, row) => {
    const fromGames = sumGameStars(row.game_stars as Record<string, unknown> | null);
    if (fromGames > 0) return total + fromGames;
    return total + (row.stars || 0);
  }, 0);
}
