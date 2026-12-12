// Segunda oportunidad de contexto. Las alertas muy tempranas (sobre todo las que vienen solo de X) se crean antes de
// que nadie haya publicado nada: ni Google Noticias ni Wikipedia tienen aún de qué hablar. Cada hora, con la tarea que
// crea las alertas, se vuelve a buscar para las de las últimas 6 horas que siguen sin «qué ha pasado» ni «quién es».
// Solo Google Noticias y Wikipedia (gratis); nada de Apify. Nunca hace fallar la tarea: ante un error, no cambia nada.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { conNoticia, conResumen, leerContexto, sinPrefijo, type Noticia, type ResumenWikipedia } from "./contexto";
import { buscarNoticiaGoogle, buscarResumenWikipedia } from "./contexto.server";
import { quienEsVerificado } from "./quienEsWikipedia.server";

export const HORAS_REINTENTO = 6;
/** Como mucho, estas alertas por pasada (cada una, hasta 2 consultas de 3 s, todas a la vez). */
export const MAX_REINTENTOS = 8;
// Las recién creadas ya se buscaron en esta misma pasada: se esperan al menos 30 minutos.
const ESPERA_MIN = 30;

type Buscadores = {
  noticia: (tema: string) => Promise<Noticia | null>;
  /** Alertas nacidas en Wikipedia: el tema ES el título del artículo, así que vale buscarlo tal cual. */
  resumen: (titulo: string) => Promise<ResumenWikipedia | null>;
  /** Alertas de X: el artículo lo elige la IA entre varios candidatos, con las pistas de la alerta (homónimos). */
  quienEs: (tema: string, pistas: string) => Promise<ResumenWikipedia | null>;
};
type Fila = { id: number; entidad: string; contexto: string; trends_activo: boolean; wikipedia_ratio: number | null; motivo_afinidad?: string | null };

/**
 * Solo las alertas nacidas en X o en Wikipedia (su contexto acaba en «Fuente: X» o «Fuente: Wikipedia»): en las de
 * Google Trends el texto ya es el titular y añadirle nada lo estropearía al leerlo.
 */
export function necesitaContexto(a: Fila): boolean {
  if (!/ · Fuente: (?:X|Wikipedia)\b/.test(a.contexto)) return false;
  const c = leerContexto(a);
  return !c.seHabla && !c.queEs && !c.frase;
}

export async function completarContexto(
  client: SupabaseClient<Database>,
  now = new Date(),
  buscar: Buscadores = {
    noticia: (t) => buscarNoticiaGoogle(t),
    resumen: (t) => buscarResumenWikipedia(t),
    quienEs: (t, pistas) => quienEsVerificado([{ clave: "1", tema: t, pistas }]).then((m) => m.get("1") ?? null),
  },
): Promise<{ contexto_reintentos: number; contexto_completado: number }> {
  try {
    const { data, error } = await client
      .from("alertas")
      .select("id,entidad,contexto,trends_activo,wikipedia_ratio,motivo_afinidad")
      .gte("creada_en", new Date(now.getTime() - HORAS_REINTENTO * 3600000).toISOString())
      .lte("creada_en", new Date(now.getTime() - ESPERA_MIN * 60000).toISOString())
      .order("creada_en", { ascending: false })
      .limit(100);
    if (error) return { contexto_reintentos: 0, contexto_completado: 0 };
    const candidatas = ((data ?? []) as Fila[]).filter(necesitaContexto).slice(0, MAX_REINTENTOS);
    const hechas = await Promise.all(
      candidatas.map(async (a) => {
        const tema = sinPrefijo(a.entidad);
        const noticia = await buscar.noticia(tema);
        const deX = / · Fuente: X\b/.test(a.contexto);
        const resumen = noticia ? null : deX ? await buscar.quienEs(tema, `${a.motivo_afinidad ?? ""} · ${a.contexto}`) : await buscar.resumen(tema);
        const nuevo = noticia ? conNoticia(a.contexto, noticia) : resumen ? conResumen(a.contexto, resumen) : null;
        if (!nuevo || nuevo === a.contexto) return false;
        // Solo si nadie lo ha cambiado mientras tanto (p. ej., al combinarla con otra alerta).
        const { error: e } = await client.from("alertas").update({ contexto: nuevo }).eq("id", a.id).eq("contexto", a.contexto);
        return !e;
      }),
    );
    return { contexto_reintentos: candidatas.length, contexto_completado: hechas.filter(Boolean).length };
  } catch {
    return { contexto_reintentos: 0, contexto_completado: 0 };
  }
}
