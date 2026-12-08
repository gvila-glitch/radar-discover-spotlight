import { diaMadrid } from "./descartes";

export const SEMANAS = 4; // los descartes se conservan 30 días
export type PuntoSemana = { semana: number; total: number; rescatados: number; pct: number | null };

/** Descartes por semana (la última, terminando hoy) y cuántos se marcaron «Debería haber pasado». */
export function descartesPorSemana(descartes: { dia: string; veredicto: string | null }[], ahora = new Date()): PuntoSemana[] {
  const hoy = Date.parse(`${diaMadrid(ahora)}T12:00:00Z`);
  const out: PuntoSemana[] = Array.from({ length: SEMANAS }, (_, i) => ({ semana: i, total: 0, rescatados: 0, pct: null }));
  for (const d of descartes) {
    const atras = Math.floor((hoy - Date.parse(`${d.dia}T12:00:00Z`)) / 86_400_000);
    if (!Number.isFinite(atras) || atras < 0 || atras >= SEMANAS * 7) continue;
    const p = out[Math.floor(atras / 7)]!;
    p.total++;
    if (d.veredicto === "deberia_pasar") p.rescatados++;
  }
  for (const p of out) p.pct = p.total ? (p.rescatados / p.total) * 100 : null;
  return out.reverse(); // de la más antigua a la actual
}

export type PuntoTokens = { dia: string; tokens: number };
/** Suma tokens por día (Madrid) en los últimos `n` días; los días sin uso salen con 0. */
export function tokensPorDia(filas: { creado_en: string | null; tokens_entrada: number | null; tokens_salida: number | null }[], n = 14, ahora = new Date()): PuntoTokens[] {
  const dias = Array.from({ length: n }, (_, i) => ({ dia: diaMadrid(new Date(ahora.getTime() - (n - 1 - i) * 86_400_000)), tokens: 0 }));
  const por = new Map(dias.map((d) => [d.dia, d]));
  for (const f of filas) {
    if (!f.creado_en) continue;
    const d = por.get(diaMadrid(new Date(f.creado_en)));
    if (d) d.tokens += (f.tokens_entrada ?? 0) + (f.tokens_salida ?? 0);
  }
  return dias;
}
