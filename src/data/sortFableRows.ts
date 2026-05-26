/** Fables with a non-empty `video_url` first; then by `created_at` descending. */
export function sortFableRowsByVideoThenRecency<
  T extends { video_url?: string | null; created_at?: string | null },
>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const ha = String(a?.video_url ?? "").trim().length > 0 ? 1 : 0;
    const hb = String(b?.video_url ?? "").trim().length > 0 ? 1 : 0;
    if (hb !== ha) return hb - ha;
    const ta = new Date(a?.created_at ?? 0).getTime();
    const tb = new Date(b?.created_at ?? 0).getTime();
    return tb - ta;
  });
}
