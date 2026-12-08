import { describe, expect, it } from "vitest";
import type { Alerta } from "./types";
import { alertasPorDia, alertasPorHora, altasConVentana, altasTarde, llegadaPendientes } from "./dashboard";

const base = { id: 1, contexto: "", x_posicion: null, x_desde: null, trends_activo: false, trends_crecimiento: null, medios_lista: [], titulares_seo: [],
  angulo: "", seccion_sugerida: "", motivo_afinidad: "", pieza_url: null, estado_actualizado_en: null, estado_por: null } as const;
const al = (o: Partial<Alerta>): Alerta => ({ ...base, creada_en: "2026-12-08T10:00:00Z", entidad: "Tema", prioridad: "alta", medios_discover: 0, estado: "pendiente", ...o }) as Alerta;
const ahora = Date.parse("2026-12-08T12:00:00Z");

describe("dashboard", () => {
  it("cuenta por hora de Madrid solo las de hoy, separando alta y media", () => {
    const p = alertasPorHora([al({ creada_en: "2026-12-08T10:30:00Z" }), al({ creada_en: "2026-12-08T10:40:00Z", prioridad: "media" }), al({ creada_en: "2026-12-07T10:30:00Z" })], "08/12/2026");
    expect(p).toHaveLength(24);
    expect(p[11]).toEqual({ hora: 11, alta: 1, media: 1 });
    expect(p.reduce((s, x) => s + x.alta + x.media, 0)).toBe(2);
  });
  it("cuenta por día, 14 días terminando hoy", () => {
    const d = alertasPorDia([al({}), al({ creada_en: "2026-12-07T09:00:00Z" }), al({ creada_en: "2026-11-01T09:00:00Z" })], 14, new Date(ahora));
    expect(d).toHaveLength(14);
    expect(d[13]!.total).toBe(1);
    expect(d[12]!.total).toBe(1);
    expect(d.reduce((s, x) => s + x.total, 0)).toBe(2);
  });
  it("altas con ventana: pendientes, ≤2 medios, con datos y dentro de 24 h", () => {
    const r = altasConVentana([al({ id: 1, medios_discover: 2 }), al({ id: 2, medios_discover: 3 }), al({ id: 3, prioridad: "media" }), al({ id: 4, entidad: "[SIN DISCOVER] X" }),
      al({ id: 5, estado: "util" }), al({ id: 6, creada_en: "2026-12-06T10:00:00Z" })], ahora);
    expect(r.map((a) => a.id)).toEqual([1]);
  });
  it("altas tarde y reparto de llegada", () => {
    const l = [al({ medios_discover: 6 }), al({ medios_discover: 3 }), al({ medios_discover: 0 }), al({ medios_discover: 9, prioridad: "media" }), al({ entidad: "[SIN DISCOVER] Y", medios_discover: 0 })];
    expect(altasTarde(l)).toHaveLength(1);
    expect(llegadaPendientes(l)).toEqual({ aTiempo: 1, justo: 1, tarde: 2 });
  });
});
