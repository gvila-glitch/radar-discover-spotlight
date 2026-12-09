import type { Alerta } from "./types";
import { claveDia } from "./fechas";
import { seguimientoCerrado, sinDatosDiscover } from "./metricas";
import { llegadaAlerta } from "./llegadaNuestra";

const horaMadrid = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hourCycle: "h23" });
export const horaDe = (iso: string) => Number(horaMadrid.format(new Date(iso)));

export type PuntoHora = { hora: number; alta: number; media: number };
/** Alertas emitidas hoy, hora a hora (hora de Madrid). Siempre 24 puntos. */
export function alertasPorHora(alertas: Alerta[], hoy: string = claveDia(new Date())): PuntoHora[] {
  const out: PuntoHora[] = Array.from({ length: 24 }, (_, hora) => ({ hora, alta: 0, media: 0 }));
  for (const a of alertas) {
    if (claveDia(a.creada_en) !== hoy) continue;
    out[horaDe(a.creada_en)]![a.prioridad]++;
  }
  return out;
}

export type PuntoDia = { dia: string; fecha: Date; total: number };
/** Alertas emitidas por día en los últimos `n` días, el último es hoy. */
export function alertasPorDia(alertas: Alerta[], n = 14, ahora: Date = new Date()): PuntoDia[] {
  const dias = Array.from({ length: n }, (_, i) => {
    const fecha = new Date(ahora.getTime() - (n - 1 - i) * 86_400_000);
    return { dia: claveDia(fecha), fecha, total: 0 };
  });
  const por = new Map(dias.map((d) => [d.dia, d]));
  for (const a of alertas) {
    const d = por.get(claveDia(a.creada_en));
    if (d) d.total++;
  }
  return dias;
}

const pendiente = (a: Alerta) => a.estado === "pendiente";
const conDiscover = (a: Alerta) => !sinDatosDiscover(a);

/** Altas pendientes que aún están a tiempo: 2 o menos medios en Discover y dentro de las 24 h de seguimiento. */
export const altasConVentana = (alertas: Alerta[], ahora = Date.now(), propio: string | null = null) =>
  alertas
    .filter((a) => pendiente(a) && a.prioridad === "alta" && conDiscover(a) && !llegadaAlerta(a, propio).nuestra && a.medios_discover <= 2 && !seguimientoCerrado(a.creada_en, ahora))
    .sort((a, b) => Date.parse(b.creada_en) - Date.parse(a.creada_en));

/** Altas pendientes con más de 5 medios en Discover: ya llegamos tarde. */
export const altasTarde = (alertas: Alerta[], propio: string | null = null) =>
  alertas.filter((a) => pendiente(a) && a.prioridad === "alta" && conDiscover(a) && llegadaAlerta(a, propio).nivel === "bad");

export type ResumenLlegada = { aTiempo: number; justo: number; tarde: number };
/** Pendientes con datos de Discover repartidas por llegada: ≤2 a tiempo, 3–5 justo, >5 tarde. */
export function llegadaPendientes(alertas: Alerta[], propio: string | null = null): ResumenLlegada {
  const r = { aTiempo: 0, justo: 0, tarde: 0 };
  for (const a of alertas.filter((x) => pendiente(x) && conDiscover(x))) {
    const n = llegadaAlerta(a, propio).nivel;
    if (n === "ok") r.aTiempo++;
    else if (n === "warn") r.justo++;
    else r.tarde++;
  }
  return r;
}
