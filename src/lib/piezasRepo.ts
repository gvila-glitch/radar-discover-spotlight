// Piezas que hemos publicado (leídas del sitemap propio). El panel las lee con su sesión: RLS deja leer solo al equipo.
import { supabase } from "@/integrations/supabase/client";
import type { PiezaPublicada } from "./piezas";

type Lector = {
  from: (t: "piezas_publicadas") => {
    select: (c: string) => { gte: (c: string, v: string) => { order: (c: string, o: { ascending: boolean }) => { limit: (n: number) => PromiseLike<{ data: PiezaPublicada[] | null; error: unknown }> } } };
  };
};

/** Piezas de los últimos 4 días (el sitemap guarda 72 h; algo de margen para alertas anteriores). */
export async function listPiezas(): Promise<PiezaPublicada[]> {
  const desde = new Date(Date.now() - 4 * 86_400_000).toISOString();
  const { data, error } = await (supabase as unknown as Lector)
    .from("piezas_publicadas").select("url,titulo,publicada_en").gte("publicada_en", desde).order("publicada_en", { ascending: false }).limit(2000);
  if (error) throw new Error("No se pudieron leer las piezas publicadas.");
  return data ?? [];
}
