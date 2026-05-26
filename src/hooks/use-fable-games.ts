import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface FableGame {
  id: string;
  fable_id: string;
  game_type: string;
  title: string;
  game_data: Record<string, unknown>;
  sort_order: number;
}

const COLUMNS_LIST = "id, fable_id, game_type, title, sort_order";
const COLUMNS_FULL = `${COLUMNS_LIST}, game_data`;

export type FableGamesTarget = {
  id?: string;
  slug?: string;
};

export type UseFableGamesOptions = {
  /** Load game_data (heavier). Use when opening GamePlayer. */
  withGameData?: boolean;
};

function sortGames(rows: FableGame[]): FableGame[] {
  return [...rows].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

function normalizeRows(rows: unknown[], withGameData: boolean): FableGame[] {
  return rows.map((row) => {
    const r = row as FableGame;
    return {
      id: String(r.id),
      fable_id: String(r.fable_id),
      game_type: String(r.game_type || ""),
      title: String(r.title || ""),
      sort_order: Number(r.sort_order) || 0,
      game_data: withGameData && r.game_data && typeof r.game_data === "object" && !Array.isArray(r.game_data)
        ? (r.game_data as Record<string, unknown>)
        : {},
    };
  });
}

async function fetchGamesDirect(
  fableId: string,
  withGameData: boolean,
): Promise<{ games: FableGame[]; error: string | null }> {
  const columns = withGameData ? COLUMNS_FULL : COLUMNS_LIST;
  const { data, error } = await supabase
    .from("fable_games")
    .select(columns)
    .eq("fable_id", fableId)
    .order("sort_order", { ascending: true });

  if (error) return { games: [], error: error.message };
  return { games: sortGames(normalizeRows(data ?? [], withGameData)), error: null };
}

/** Load games via fables → fable_games embed (works well with RLS). */
async function fetchGamesEmbedded(
  target: FableGamesTarget,
  withGameData: boolean,
): Promise<{ games: FableGame[]; error: string | null; resolvedFableId?: string }> {
  const columns = withGameData ? COLUMNS_FULL : COLUMNS_LIST;
  let query = supabase.from("fables").select(`id, fable_games (${columns})`);

  if (target.id) {
    query = query.eq("id", target.id);
  } else if (target.slug) {
    query = query.eq("slug", target.slug);
  } else {
    return { games: [], error: null };
  }

  const { data, error } = await query.maybeSingle();

  if (error) return { games: [], error: error.message };

  const embedded = (data as { id?: string; fable_games?: unknown[] } | null)?.fable_games ?? [];
  const resolvedFableId = data?.id ? String(data.id) : target.id;

  return {
    games: sortGames(normalizeRows(embedded, withGameData)),
    error: null,
    resolvedFableId,
  };
}

async function resolveFableId(target: FableGamesTarget): Promise<string | null> {
  if (target.id) return target.id;
  if (!target.slug) return null;
  const { data } = await supabase.from("fables").select("id").eq("slug", target.slug).maybeSingle();
  return data?.id ? String(data.id) : null;
}

async function loadGames(
  target: FableGamesTarget,
  withGameData: boolean,
): Promise<{ games: FableGame[]; error: string | null }> {
  if (!target.id && !target.slug) {
    return { games: [], error: null };
  }

  // 1) Prefer embed from fables (parent row is always readable)
  const embedded = await fetchGamesEmbedded(target, withGameData);
  if (embedded.games.length > 0) {
    return { games: embedded.games, error: null };
  }

  const fableId = embedded.resolvedFableId || target.id || (await resolveFableId(target));
  if (!fableId) {
    return { games: [], error: embedded.error };
  }

  // 2) Direct query on fable_games
  const direct = await fetchGamesDirect(fableId, withGameData);
  if (direct.games.length > 0) {
    return direct;
  }

  // 3) If we skipped game_data, retry with full payload (legacy rows)
  if (!withGameData) {
    const full = await fetchGamesDirect(fableId, true);
    if (full.games.length > 0) {
      return {
        games: full.games.map(({ game_data: _gd, ...g }) => ({ ...g, game_data: {} })),
        error: null,
      };
    }
  }

  return { games: [], error: direct.error || embedded.error };
}

export function useFableGames(
  target: string | FableGamesTarget | undefined,
  options?: UseFableGamesOptions,
) {
  const withGameData = options?.withGameData ?? false;
  const normalizedTarget: FableGamesTarget | undefined =
    typeof target === "string" ? { id: target } : target;

  const [games, setGames] = useState<FableGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fableId = normalizedTarget?.id;
  const fableSlug = normalizedTarget?.slug;
  const targetKey = fableId || fableSlug || "";

  const fetchGames = useCallback(async () => {
    if (!targetKey) {
      setGames([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const result = await loadGames({ id: fableId, slug: fableSlug }, withGameData);

    if (import.meta.env.DEV && result.error) {
      console.warn("[useFableGames]", result.error, { id: fableId, slug: fableSlug, withGameData });
    }

    setGames(result.games);
    setError(result.error);
    setLoading(false);
  }, [targetKey, fableId, fableSlug, withGameData]);

  useEffect(() => {
    void fetchGames();
  }, [fetchGames]);

  return { games, loading, error, refetch: fetchGames };
}
