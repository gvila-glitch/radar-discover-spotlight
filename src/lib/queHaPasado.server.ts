// «Qué ha pasado» de las alertas recientes: busca en Google Noticias lo publicado en las últimas 24 horas y pide a la
// IA (Gemini, la misma clave que el filtro editorial) un resumen de 1 o 2 frases con la historia que más se repite.
// Va en la tarea de cada hora que crea las alertas: las nuevas se resumen en la misma pasada y, mientras tienen menos
// de HORAS_REFRESCO, se vuelve a mirar cada hora por si ya hay más noticias. Nunca hace fallar la tarea: ante cualquier
// error no cambia nada y se reintenta en la pasada siguiente. Ver queHaPasado.ts.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { leerContexto, sinPrefijo, textoDeBusqueda } from "./contexto";
import { AGENTE } from "./contexto.server";
import {
  descubrirModelos,
  formasDePensar,
  MODELO_POR_DEFECTO,
  MODELOS_RESPALDO,
} from "./ia.server";
import {
  ESQUEMA_QUE_HA_PASADO,
  HORAS_RECIENTES,
  INSTRUCCIONES_QUE_HA_PASADO,
  leerNoticiasRecientes,
  leerQueHaPasado,
  listaQueHaPasado,
  type NoticiaReciente,
  type PeticionQueHaPasado,
  type QueHaPasado,
} from "./queHaPasado";

const ESPERA_NOTICIAS_MS = 4000;
const ESPERA_IA_MS = 20_000;
/** Temas por consulta a la IA, y como mucho estas alertas por pasada (las nunca resumidas, primero). */
export const TEMAS_POR_CONSULTA = 10;
export const MAX_POR_PASADA = 20;
/** Mientras la alerta tiene menos de estas horas, se vuelve a resumir en cada pasada; luego queda como está. */
export const HORAS_REFRESCO = 6;
/** Para no repetir en la misma hora (la tarea corre a las :15; margen por si se lanza a mano). */
const MINUTOS_ENTRE_REPASOS = 50;

/** Noticias de las últimas 24 horas sobre el tema en Google Noticias (España). Vacío si falla o tarda. */
export async function buscarNoticiasRecientes(
  tema: string,
  pedir: typeof fetch = fetch,
  ahora = new Date(),
): Promise<NoticiaReciente[]> {
  const consulta = `${textoDeBusqueda(tema)} when:1d`;
  try {
    const res = await pedir(
      `https://news.google.com/rss/search?q=${encodeURIComponent(consulta)}&hl=es&gl=ES&ceid=ES:es`,
      {
        headers: { "User-Agent": AGENTE, Accept: "application/rss+xml, application/xml" },
        signal: AbortSignal.timeout(ESPERA_NOTICIAS_MS),
      },
    );
    if (!res.ok) return [];
    return leerNoticiasRecientes((await res.text()).slice(0, 800_000), tema, ahora);
  } catch {
    return [];
  }
}

type Opciones = { clave?: string | undefined; pedir?: typeof fetch; ahora?: Date };

/** Una consulta a Gemini con varios temas; prueba otro modelo u otra forma de «pensar» si uno no puede. */
export async function resumirConIA(
  peticiones: PeticionQueHaPasado[],
  opciones: Opciones = {},
): Promise<Map<string, QueHaPasado>> {
  const clave = (opciones.clave ?? process.env["GEMINI_API_KEY"] ?? "").trim();
  if (!clave || !peticiones.length) return new Map();
  const pedir = opciones.pedir ?? fetch;
  const fijado = (process.env["GEMINI_MODEL"] ?? "").trim();
  const modelos = fijado
    ? [fijado]
    : ((await descubrirModelos(pedir, clave)) ?? [MODELO_POR_DEFECTO, ...MODELOS_RESPALDO]);
  const texto = listaQueHaPasado(peticiones, opciones.ahora);
  for (const modelo of modelos.slice(0, 3)) {
    // Resumir titulares no necesita pensar mucho: se pide lo mínimo (lo que piensa también se paga).
    for (const pensar of formasDePensar(modelo)) {
      try {
        const res = await pedir(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: INSTRUCCIONES_QUE_HA_PASADO }] },
              contents: [{ role: "user", parts: [{ text: texto }] }],
              generationConfig: {
                temperature: 0,
                maxOutputTokens: 4096,
                responseMimeType: "application/json",
                responseSchema: ESQUEMA_QUE_HA_PASADO,
                ...(pensar ? { thinkingConfig: pensar } : {}),
              },
            }),
            signal: AbortSignal.timeout(ESPERA_IA_MS),
          },
        );
        // 400: el modelo no admite esta forma de pensar; se prueba la siguiente.
        if (res.status === 400 && pensar) continue;
        // 403/404/429/503: este modelo no puede ahora; se prueba otro. Otro error: no se insiste.
        if ([403, 404, 429, 503].includes(res.status)) break;
        if (!res.ok) return new Map();
        const cuerpo = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
        };
        const salida = (cuerpo.candidates?.[0]?.content?.parts ?? [])
          .filter((p) => !p.thought)
          .map((p) => p.text ?? "")
          .join("");
        return leerQueHaPasado(JSON.parse(salida || "null"), peticiones);
      } catch {
        break;
      }
    }
  }
  return new Map();
}

type Fila = {
  id: number;
  entidad: string;
  contexto: string;
  trends_activo: boolean;
  wikipedia_ratio: number | null;
  motivo_afinidad: string | null;
  titulares_seo: unknown;
  creada_en: string;
  que_ha_pasado: string | null;
  que_ha_pasado_en: string | null;
};

/** Pistas para que la IA sepa de qué tema se trata: por qué interesa, de qué va en X y titulares ya vistos. */
export function pistasDe(a: Fila): string {
  const c = leerContexto(a);
  const discover = Array.isArray(a.titulares_seo)
    ? (a.titulares_seo as { titular?: unknown }[])
        .map((t) => (typeof t?.titular === "string" ? t.titular : ""))
        .filter(Boolean)
        .slice(0, 3)
    : [];
  return [
    a.motivo_afinidad ? `Por qué interesa: ${a.motivo_afinidad}` : "",
    c.x?.categoria ? `Categoría en X: ${c.x.categoria}` : "",
    c.seHabla ? `Titular asociado a la tendencia (puede ser antiguo): ${c.seHabla.titular}` : "",
    discover.length ? `Titulares en Discover (pueden ser antiguos): ${discover.join(" | ")}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Le toca: nunca resumida (en las últimas 24 h) o, si tiene menos de HORAS_REFRESCO, sin repasar en esta hora. */
export function leToca(a: Pick<Fila, "creada_en" | "que_ha_pasado_en">, ahora: Date): boolean {
  if (!a.que_ha_pasado_en) return true;
  const edad = ahora.getTime() - Date.parse(a.creada_en);
  const desde = ahora.getTime() - Date.parse(a.que_ha_pasado_en);
  return edad < HORAS_REFRESCO * 3600_000 && desde >= MINUTOS_ENTRE_REPASOS * 60_000;
}

type Buscadores = {
  noticias: (tema: string) => Promise<NoticiaReciente[]>;
  resumir: (peticiones: PeticionQueHaPasado[]) => Promise<Map<string, QueHaPasado>>;
};

export async function actualizarQueHaPasado(
  client: SupabaseClient<Database>,
  ahora = new Date(),
  buscar: Buscadores = {
    noticias: (t) => buscarNoticiasRecientes(t, fetch, ahora),
    resumir: (p) => resumirConIA(p, { ahora }),
  },
): Promise<{
  que_ha_pasado_revisadas: number;
  que_ha_pasado_resumidas: number;
  que_ha_pasado_sin_noticias: number;
}> {
  const vacio = {
    que_ha_pasado_revisadas: 0,
    que_ha_pasado_resumidas: 0,
    que_ha_pasado_sin_noticias: 0,
  };
  try {
    const { data, error } = await client
      .from("alertas")
      .select(
        "id,entidad,contexto,trends_activo,wikipedia_ratio,motivo_afinidad,titulares_seo,creada_en,que_ha_pasado,que_ha_pasado_en",
      )
      .gte("creada_en", new Date(ahora.getTime() - HORAS_RECIENTES * 3600_000).toISOString())
      .order("creada_en", { ascending: false })
      .limit(200);
    if (error) return vacio;
    const filas = ((data ?? []) as Fila[]).filter((a) => leToca(a, ahora));
    // Primero las que nunca se han resumido; luego las que llevan más tiempo sin repasar.
    filas.sort(
      (x, y) =>
        (x.que_ha_pasado_en ? Date.parse(x.que_ha_pasado_en) : 0) -
        (y.que_ha_pasado_en ? Date.parse(y.que_ha_pasado_en) : 0),
    );
    const candidatas = filas.slice(0, MAX_POR_PASADA);
    if (!candidatas.length) return vacio;

    const conNoticias = await Promise.all(
      candidatas.map(async (a) => ({ a, noticias: await buscar.noticias(sinPrefijo(a.entidad)) })),
    );
    const peticiones: PeticionQueHaPasado[] = conNoticias
      .filter((x) => x.noticias.length)
      .map((x) => ({
        clave: String(x.a.id),
        tema: sinPrefijo(x.a.entidad),
        pistas: pistasDe(x.a),
        noticias: x.noticias,
      }));
    const grupos: PeticionQueHaPasado[][] = [];
    for (let i = 0; i < peticiones.length; i += TEMAS_POR_CONSULTA)
      grupos.push(peticiones.slice(i, i + TEMAS_POR_CONSULTA));
    const respuestas = new Map<string, QueHaPasado>();
    for (const r of await Promise.all(grupos.map((g) => buscar.resumir(g))))
      for (const [k, v] of r) respuestas.set(k, v);

    const en = ahora.toISOString();
    let resumidas = 0;
    let sinNoticias = 0;
    await Promise.all(
      conNoticias.map(async ({ a, noticias }) => {
        let cambio: Database["public"]["Tables"]["alertas"]["Update"];
        if (!noticias.length) {
          // Sin noticias de hoy: se apunta que se miró. Si ya tenía un resumen de una pasada anterior, se conserva.
          sinNoticias++;
          cambio = a.que_ha_pasado
            ? { que_ha_pasado_en: en }
            : { que_ha_pasado: null, que_ha_pasado_fuentes: [], que_ha_pasado_en: en };
        } else {
          const r = respuestas.get(String(a.id));
          if (!r) return; // la IA no respondió: se reintenta en la pasada siguiente
          if (r.resumen) resumidas++;
          else sinNoticias++;
          cambio =
            r.resumen || !a.que_ha_pasado
              ? { que_ha_pasado: r.resumen, que_ha_pasado_fuentes: r.fuentes, que_ha_pasado_en: en }
              : { que_ha_pasado_en: en };
        }
        await client.from("alertas").update(cambio).eq("id", a.id);
      }),
    );
    return {
      que_ha_pasado_revisadas: candidatas.length,
      que_ha_pasado_resumidas: resumidas,
      que_ha_pasado_sin_noticias: sinNoticias,
    };
  } catch {
    return vacio;
  }
}
