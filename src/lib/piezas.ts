import type { Alerta } from "./types";
import { nombreVisible } from "./metricas";

export type PiezaPublicada = { url: string; titulo: string; publicada_en: string };

/** Minúsculas, sin tildes ni signos: «Díaz, Yolanda» → «diaz yolanda». */
export const normalizar = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "y", "e", "en", "a", "un", "una", "por", "para", "con", "al", "lo"]);
/** Una pieza solo cuenta si salió desde 24 h antes de la alerta (el tema puede haber empezado antes) hasta ahora. */
export const MARGEN_PREVIO_MS = 24 * 3_600_000;

const contiene = (titulo: string, frase: string) => ` ${titulo} `.includes(` ${frase} `);

/** ¿Habla este titular del tema de la alerta? Sin hashtags ni nombres muy cortos; frase completa o todas las palabras. */
export function titularHablaDe(entidad: string, titulo: string): boolean {
  const nombre = nombreVisible(entidad).trim();
  if (!nombre || nombre.startsWith("#")) return false;
  const frase = normalizar(nombre);
  const t = normalizar(titulo);
  if (frase.length < 5) return false;
  if (contiene(t, frase)) return true;
  const palabras = frase.split(" ").filter((p) => p.length >= 3 && !VACIAS.has(p));
  return palabras.length >= 2 && palabras.every((p) => contiene(t, p));
}

/** La pieza nuestra más reciente que parece hablar del tema de la alerta, o null. */
export function piezaPara(a: Alerta, piezas: PiezaPublicada[], ahora = Date.now()): PiezaPublicada | null {
  const desde = Date.parse(a.creada_en) - MARGEN_PREVIO_MS;
  let mejor: PiezaPublicada | null = null;
  for (const p of piezas) {
    const t = Date.parse(p.publicada_en);
    if (Number.isNaN(t) || t < desde || t > ahora) continue;
    if (!titularHablaDe(a.entidad, p.titulo)) continue;
    if (!mejor || t > Date.parse(mejor.publicada_en)) mejor = p;
  }
  return mejor;
}

/** Para cada alerta no publicada ni descartada como ruido, su posible pieza. */
export function piezasPorAlerta(alertas: Alerta[], piezas: PiezaPublicada[], ahora = Date.now()): Map<number, PiezaPublicada> {
  const out = new Map<number, PiezaPublicada>();
  if (!piezas.length) return out;
  for (const a of alertas) {
    if (a.estado === "publicada" || a.estado === "ruido") continue;
    const p = piezaPara(a, piezas, ahora);
    if (p) out.set(a.id, p);
  }
  return out;
}
