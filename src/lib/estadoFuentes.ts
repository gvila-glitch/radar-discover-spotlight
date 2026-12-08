// Estado de las fuentes de datos del radar: cuándo fue la última lectura de cada una y si va con retraso.
// Los umbrales son provisionales (unas 2,5 veces la cadencia normal); se ajustarán con datos reales.
export type IdFuente = "x" | "trends" | "wikipedia" | "snoop" | "sitemap";
export type DefFuente = { id: IdFuente; nombre: string; cadencia: string; umbralMin: number; detalle: string };

export const FUENTES: DefFuente[] = [
  { id: "x", nombre: "X (Apify)", cadencia: "cada hora", umbralMin: 150, detalle: "Tendencias de X en España" },
  { id: "trends", nombre: "Google Trends", cadencia: "cada hora", umbralMin: 150, detalle: "Tendencias de Google en España" },
  { id: "wikipedia", nombre: "Wikipedia", cadencia: "1 vez al día", umbralMin: 30 * 60, detalle: "Picos de visitas del día" },
  { id: "snoop", nombre: "Discover Snoop", cadencia: "llega solo", umbralMin: 180, detalle: "Lo normal es recibir algo cada pocas horas. Si se corta, puede haber un fallo en la entrada de datos." },
  { id: "sitemap", nombre: "Sitemap propio", cadencia: "cada 15 min", umbralMin: 45, detalle: "Piezas que publicamos" },
];

export type LecturaFuente = { id: IdFuente; ultima: string | null; marcas: string[] };
export type EstadoFuente = DefFuente & { ultima: string | null; marcas: string[]; estado: "ok" | "retraso" | "sin_datos"; minutos: number | null };

/** Junta lecturas que caen casi a la vez (p. ej. los artículos de Snoop que llegan seguidos) en una sola marca. */
export function agruparMarcas(isos: string[], ventanaMin = 10): string[] {
  const t = isos.map((i) => Date.parse(i)).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
  const out: number[] = [];
  for (const n of t) if (!out.length || n - out[out.length - 1]! > ventanaMin * 60_000) out.push(n);
  return out.map((n) => new Date(n).toISOString());
}

export function evaluarFuentes(lecturas: LecturaFuente[], ahora = Date.now()): EstadoFuente[] {
  return FUENTES.map((f) => {
    const l = lecturas.find((x) => x.id === f.id);
    const ultima = l?.ultima ?? null;
    const minutos = ultima ? Math.max(0, Math.round((ahora - Date.parse(ultima)) / 60_000)) : null;
    const estado = minutos == null ? "sin_datos" : minutos > f.umbralMin ? "retraso" : "ok";
    return { ...f, ultima, marcas: l?.marcas ?? [], estado, minutos };
  });
}

export function textoHace(min: number | null): string {
  if (min == null) return "sin lecturas";
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  if (h < 24) return m ? `hace ${h} h ${m} min` : `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
}

export function resumenEstado(fuentes: EstadoFuente[]): { ok: boolean; texto: string } {
  const mal = fuentes.filter((f) => f.estado !== "ok");
  if (!mal.length) return { ok: true, texto: `Todo en orden. Las ${fuentes.length} fuentes han leído en su hora.` };
  const nombres = mal.map((f) => (f.estado === "sin_datos" ? `${f.nombre} sin lecturas` : `${f.nombre} lleva ${textoHace(f.minutos).replace("hace ", "")} sin datos`));
  return { ok: false, texto: `${mal.length} fuente${mal.length > 1 ? "s" : ""} con retraso: ${nombres.join("; ")}. Las alertas pueden estar incompletas.` };
}
