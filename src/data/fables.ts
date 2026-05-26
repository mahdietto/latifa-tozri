import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sortFableRowsByVideoThenRecency } from "@/data/sortFableRows";

import fableFox from "@/assets/fable-fox.jpg";
import fableTortoise from "@/assets/fable-tortoise.jpg";
import fableCrow from "@/assets/fable-crow.jpg";
import fableLion from "@/assets/fable-lion.jpg";
import fableAnt from "@/assets/fable-ant.jpg";
import fableWolf from "@/assets/fable-wolf.jpg";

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
      location: "src/data/fables.ts",
      message,
      data,
      timestamp: Date.now(),
    }),
  }).catch(() => {});
};
// #endregion agent log

const fallbackImages: Record<string, string> = {
  "corbeau-renard": fableCrow,
  "cigale-fourmi": fableAnt,
  "lievre-tortue": fableTortoise,
  "lion-rat": fableLion,
  "renard-raisins": fableFox,
  "loup-agneau": fableWolf,
};

// Prefer local cover assets for fables (src/assets/fables/*) over DB image_url.
// Vite resolves these at build time and serves them as static assets.
const fableCovers = Object.fromEntries(
  Object.entries(
    import.meta.glob("../assets/fables/*.{jpg,jpeg,png,webp}", {
      eager: true,
      import: "default",
    }) as Record<string, string>
  ).map(([path, url]) => {
    const file = path.split("/").pop() || "";
    const name = file.replace(/\.(jpg|jpeg|png|webp)$/i, "");
    return [name, url] as const;
  })
) as Record<string, string>;

export interface Fable {
  id: string;
  slug: string;
  title: string;
  teaser: string;
  image: string;
  image_url?: string;
  difficulty: "Facile" | "Moyen" | "Difficile";
  duration: string;
  moral: string;
  story: string;
  videoUrl?: string;
  hasGame: boolean;
  theme: string;
  origin?: string;
}

function rowToFable(row: any): Fable {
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
        location: "src/data/fables.ts:rowToFable",
        message,
        data,
        timestamp: Date.now(),
      }),
    }).catch(() => {});
  };
  // #endregion agent log

  const slug = String(row?.slug || "");
  const dbUrlRaw = typeof row?.image_url === "string" ? row.image_url.trim() : "";
  const updatedAt = row?.updated_at || row?.created_at || "";
  const bust = updatedAt ? encodeURIComponent(String(updatedAt)) : encodeURIComponent(String(Date.now()));
  const db = dbUrlRaw ? `${dbUrlRaw}${dbUrlRaw.includes("?") ? "&" : "?"}v=${bust}` : "";
  const local = fableCovers[slug] || fallbackImages[slug] || fableFox;
  const resolved = db || local;

  // #region agent log
  __dbg("H_COVER_SOURCE", "cover:resolved", {
    slug,
    dbImageUrlLength: dbUrlRaw.length,
    hasDbImageUrl: dbUrlRaw.length > 0,
    resolvedFrom: db ? "db:image_url" : fableCovers[slug] ? "assets/fables" : fallbackImages[slug] ? "fallbackImports" : "default",
  });
  // #endregion agent log

  return {
    id: row.id,
    slug,
    title: row.title,
    teaser: row.teaser,
    // Use uploaded covers in production (db image_url), fallback to src/assets/fables.
    image: resolved,
    image_url: dbUrlRaw || undefined,
    difficulty: row.difficulty as Fable["difficulty"],
    duration: row.duration,
    moral: row.moral,
    story: row.story,
    videoUrl: row.video_url,
    hasGame: row.has_game,
    theme: row.theme || "",
    origin: row.origin || "",
  };
}

export function useFables() {
  const [fables, setFables] = useState<Fable[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFables = useCallback(async () => {
    setLoading(true);
    // #region agent log
    __dbg("H4_fables_query", "fetchFables:start", {});
    // #endregion agent log
    const { data, error } = await supabase
      .from("fables")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) {
      // #region agent log
      __dbg("H4_fables_query", "fetchFables:success", { count: data.length });
      // #endregion agent log
      setFables(sortFableRowsByVideoThenRecency(data).map(rowToFable));
    } else {
      // #region agent log
      __dbg("H4_fables_query", "fetchFables:error", {
        hasError: Boolean(error),
        errorMessage: error?.message ?? "",
      });
      // #endregion agent log
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchFables();
  }, [fetchFables]);

  return { fables, loading, refetch: fetchFables };
}
