// Busca candidatos en Wikipedia y pide a la IA (Gemini, la misma clave que el filtro editorial) que elija el que es.
// Nunca hace fallar a quien lo llama: sin clave, con error o si tarda, devuelve «sin descripción» (mejor nada que un
// homónimo). Ver quienEsWikipedia.ts.
import { AGENTE } from "./contexto.server";
import { descubrirModelos, MODELO_POR_DEFECTO, MODELOS_RESPALDO } from "./ia.server";
import {
  ESQUEMA_QUIEN_ES,
  INSTRUCCIONES_QUIEN_ES,
  leerCandidatosWikipedia,
  leerEleccion,
  listaQuienEs,
  MAX_CANDIDATOS,
  type CandidatoWikipedia,
  type PeticionQuienEs,
} from "./quienEsWikipedia";
import type { ResumenWikipedia } from "./contexto";

const ESPERA_WIKI_MS = 3000;
const ESPERA_IA_MS = 15_000;
/** Como mucho, estos temas por consulta a la IA (y por pasada). */
export const MAX_TEMAS = 10;

/** Hasta MAX_CANDIDATOS artículos de Wikipedia en español que encajan con el tema (búsqueda, no título exacto). */
export async function buscarCandidatosWikipedia(tema: string, pedir: typeof fetch = fetch): Promise<CandidatoWikipedia[]> {
  const q = new URLSearchParams({
    action: "query", format: "json", formatversion: "2",
    generator: "search", gsrsearch: tema.trim(), gsrlimit: String(MAX_CANDIDATOS), gsrnamespace: "0",
    prop: "description|extracts|pageprops", exintro: "1", explaintext: "1", exsentences: "2", exlimit: "max",
    ppprop: "disambiguation",
  });
  try {
    const res = await pedir(`https://es.wikipedia.org/w/api.php?${q}`, {
      headers: { "User-Agent": AGENTE, Accept: "application/json" },
      signal: AbortSignal.timeout(ESPERA_WIKI_MS),
    });
    if (!res.ok) return [];
    return leerCandidatosWikipedia(await res.json());
  } catch {
    return [];
  }
}

type Opciones = { clave?: string | undefined; pedir?: typeof fetch };

/** Una consulta a Gemini con la lista; se prueba el siguiente modelo si uno no está disponible. Nada si falla. */
async function preguntarIA(peticiones: PeticionQuienEs[], opciones: Opciones): Promise<Map<string, CandidatoWikipedia | null>> {
  const clave = (opciones.clave ?? process.env["GEMINI_API_KEY"] ?? "").trim();
  if (!clave || !peticiones.length) return new Map();
  const pedir = opciones.pedir ?? fetch;
  const fijado = (process.env["GEMINI_MODEL"] ?? "").trim();
  const modelos = fijado ? [fijado] : ((await descubrirModelos(pedir, clave)) ?? [MODELO_POR_DEFECTO, ...MODELOS_RESPALDO]);
  for (const modelo of modelos.slice(0, 3)) {
    try {
      const res = await pedir(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: INSTRUCCIONES_QUIEN_ES }] },
            contents: [{ role: "user", parts: [{ text: listaQuienEs(peticiones) }] }],
            generationConfig: { temperature: 0, maxOutputTokens: 512, responseMimeType: "application/json", responseSchema: ESQUEMA_QUIEN_ES },
          }),
          signal: AbortSignal.timeout(ESPERA_IA_MS),
        },
      );
      // 403/404/429/503: este modelo no puede ahora; se prueba otro. Otro error: no se insiste.
      if ([403, 404, 429, 503].includes(res.status)) continue;
      if (!res.ok) return new Map();
      const cuerpo = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const texto = (cuerpo.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
      return leerEleccion(JSON.parse(texto || "null"), peticiones);
    } catch {
      continue;
    }
  }
  return new Map();
}

/**
 * «Quién es» de varios temas a la vez (una sola consulta a la IA). `clave` identifica cada tema en la respuesta.
 * Cada tema sale en el mapa con su resumen, o null si no hay candidatos, la IA dice que ninguno o no responde.
 */
export async function quienEsVerificado(
  temas: { clave: string; tema: string; pistas: string }[],
  opciones: Opciones = {},
): Promise<Map<string, ResumenWikipedia | null>> {
  const salida = new Map<string, ResumenWikipedia | null>();
  const lista = temas.slice(0, MAX_TEMAS);
  const conCandidatos = await Promise.all(
    lista.map(async (t) => ({ ...t, candidatos: await buscarCandidatosWikipedia(t.tema, opciones.pedir) })),
  );
  const peticiones: PeticionQuienEs[] = conCandidatos.filter((p) => p.candidatos.length);
  const elegidos = await preguntarIA(peticiones, opciones);
  for (const t of lista) {
    const c = elegidos.get(t.clave);
    salida.set(t.clave, c ? { descripcion: c.descripcion, frase: c.frase } : null);
  }
  return salida;
}
