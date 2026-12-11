import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { conBloqueoRadar } from "./jobLock.server";
import { guardarAlertasWikipedia, leerAlertasParaTrends } from "./alertasRepo";
import { leerReglas } from "./reglasRepo";
import { calcularPicos, diasUTC, planificarAlertasWikipedia, topSchema, type Top } from "./wikipediaPicos";
import { conNoticia, conResumen, sinPrefijo } from "./contexto";
import { AGENTE, buscarNoticiaGoogle, buscarResumenWikipedia } from "./contexto.server";
import { clasificarConIA, informeIA, leerPerfilIA } from "./ia.server";
import { filasDescartesWikipedia } from "./descartes";
import { guardarDescartes } from "./descartes.server";

const API = "https://wikimedia.org/api/rest_v1/metrics/pageviews/top/es.wikipedia/all-access/";

async function leerTop(dia: string): Promise<Top | null> {
  const res = await fetch(API + dia.replace(/-/g, "/"), {
    headers: { "User-Agent": AGENTE, Accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Wikipedia respondió con HTTP ${res.status}.`);
  const parsed = topSchema.safeParse(await res.json());
  if (!parsed.success) throw new Error("Wikipedia devolvió un formato inesperado.");
  return parsed.data.items[0]!.articles;
}

export async function wikipediaAAlertas(client: SupabaseClient<Database>, now = new Date()) {
  return conBloqueoRadar(client, "wikipedia-a-alertas", () => ejecutar(client, now));
}

async function ejecutar(client: SupabaseClient<Database>, now: Date) {
  const [dia, ...previos] = diasUTC(now, 8);
  const { count, error: countError } = await client.from("wikipedia_picos").select("id", { count: "exact", head: true }).eq("dia", dia!);
  if (countError) throw new Error("No se pudieron leer los picos de Wikipedia.");
  let picosGuardados = 0;
  if (!count) {
    const top = await leerTop(dia!);
    if (!top) return { saltada: true, motivo: "sin_datos", mensaje: `Wikipedia aún no ha publicado el día ${dia}.`, alertas_creadas: 0 };
    const tops = (await Promise.all(previos.map(leerTop))).filter((t): t is Top => t !== null);
    const picos = calcularPicos(top, tops);
    if (picos.length) {
      const { error } = await client.from("wikipedia_picos").upsert(picos.map((p) => ({ ...p, dia: dia! })), { onConflict: "dia,articulo", ignoreDuplicates: true });
      if (error) throw new Error("No se pudieron guardar los picos de Wikipedia.");
    }
    picosGuardados = picos.length;
  }
  const { data: picos, error } = await client.from("wikipedia_picos").select("articulo,visitas,media_previa,ratio").eq("dia", dia!);
  if (error) throw new Error("No se pudieron leer los picos de Wikipedia.");
  const { data: excl, error: exclError } = await client.from("exclusiones").select("valor").eq("tipo", "tema").eq("activo", true).limit(1000);
  if (exclError) throw new Error("No se pudieron leer las exclusiones.");
  const reglas = await leerReglas(client);
  // 24 h: la misma ventana que usa la base de datos para combinar alertas sobre lo mismo.
  const recientes = await leerAlertasParaTrends(client, new Date(now.getTime() - 24 * 3600000), now);
  // Criterio editorial con IA (una llamada con todos los picos del día). Si falla, deciden las reglas.
  const ia = await clasificarConIA(
    (picos ?? []).map((p) => ({ tema: p.articulo, fuentes: `Wikipedia en español: ${Number(p.visitas).toLocaleString("es-ES")} visitas en un día, ×${Number(p.ratio).toLocaleString("es-ES")} sobre su media` })),
    await leerPerfilIA(client),
  );
  const plan = planificarAlertasWikipedia({ picos: picos ?? [], exclusiones: (excl ?? []).map((e) => e.valor), entidadesRecientes: recientes.map((a) => a.entidad), reglas, ia: ia.clasificaciones });
  // Contexto: descripción corta y primera frase del artículo; si no hay, el último titular en Google Noticias para saber
  // de qué se habla (3 s cada consulta; si fallan, la alerta se guarda con el contexto de siempre).
  const nuevas = await Promise.all(plan.nuevas.map(async (a) => {
    const resumen = await buscarResumenWikipedia(sinPrefijo(a.entidad));
    if (resumen) return { ...a, contexto: conResumen(a.contexto, resumen) };
    const noticia = await buscarNoticiaGoogle(sinPrefijo(a.entidad));
    return noticia ? { ...a, contexto: conNoticia(a.contexto, noticia) } : a;
  }));
  const contextoResumenes = nuevas.filter((a, i) => a !== plan.nuevas[i]).length;
  const guardado = await guardarAlertasWikipedia(client, [...nuevas, ...plan.fusiones]);
  // Lo que la IA dejó fuera se guarda para revisarlo en el panel.
  const revision = await guardarDescartes(client, filasDescartesWikipedia({ ahora: now, picos: (picos ?? []).map((p) => ({ articulo: p.articulo, visitas: Number(p.visitas), ratio: Number(p.ratio) })), ia: ia.clasificaciones, descartadas: plan.descartadas, modelo: ia.modelo }), now);
  return { dia, picos_guardados: picosGuardados, picos_del_dia: picos?.length ?? 0, ...guardado, descartadas: [...plan.descartadas, ...guardado.descartadas], alertas_creadas: guardado.creadas.length, ...informeIA(ia), ...revision, contexto_resumenes: contextoResumenes };
}
