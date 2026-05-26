import { supabase } from "@/integrations/supabase/client";

export const DEFAULT_ORIGINS = [
  { value: "africain", label: "Africain" },
  { value: "chinoise", label: "Chinoise" },
  { value: "canadienne", label: "Canadienne" },
] as const;

export interface OriginOption {
  value: string;
  label: string;
}

export interface OriginRow extends OriginOption {
  is_hidden: boolean;
}

export function normalizeOriginValue(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).replace(/-/g, " ");
}

export function buildOriginOptions(extraValues: string[], rows: OriginRow[]): OriginOption[] {
  const existing = new Map(rows.map((r) => [normalizeOriginValue(r.value), r]));
  const extras = extraValues
    .map((v) => normalizeOriginValue(v))
    .filter((v) => v && !existing.has(v))
    .map((v) => ({ value: v, label: toLabel(v), is_hidden: false } satisfies OriginRow));

  return [...rows, ...extras]
    .filter((r) => !r.is_hidden)
    .map((r) => ({ value: r.value, label: r.label }));
}

export async function fetchOriginRows(): Promise<OriginRow[]> {
  const { data, error } = await supabase
    .from("fable_origins")
    .select("value, label, is_hidden")
    .order("label", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    value: normalizeOriginValue(row.value),
    label: row.label || toLabel(row.value),
    is_hidden: Boolean(row.is_hidden),
  }));
}

export async function upsertOrigin(value: string): Promise<void> {
  const normalized = normalizeOriginValue(value);
  if (!normalized) return;
  const label = toLabel(normalized);
  const { error } = await supabase
    .from("fable_origins")
    .upsert({ value: normalized, label, is_hidden: false }, { onConflict: "value" });
  if (error) throw error;
}

export async function hideOrigin(value: string): Promise<void> {
  const normalized = normalizeOriginValue(value);
  if (!normalized) return;
  const { error } = await supabase
    .from("fable_origins")
    .update({ is_hidden: true })
    .eq("value", normalized);
  if (error) throw error;
}

