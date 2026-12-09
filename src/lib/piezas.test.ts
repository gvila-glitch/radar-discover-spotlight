import { describe, expect, it } from "vitest";
import type { Alerta } from "./types";
import { normalizar, piezaPara, piezasPorAlerta, titularHablaDe, type PiezaPublicada } from "./piezas";

const al = (o: Partial<Alerta> = {}): Alerta =>
  ({ id: 1, creada_en: "2026-12-08T12:00:00Z", entidad: "Yolanda Díaz", estado: "pendiente", prioridad: "alta", medios_discover: 1, ...o }) as Alerta;
const pz = (titulo: string, publicada_en = "2026-12-08T13:00:00Z", url = "https://ej.es/a"): PiezaPublicada => ({ titulo, publicada_en, url });
const ahora = Date.parse("2026-12-08T20:00:00Z");

describe("cruce alerta ↔ pieza publicada", () => {
  it("normaliza tildes, mayúsculas y signos", () => expect(normalizar("«Díaz», Yolanda!")).toBe("diaz yolanda"));
  it("acepta la frase completa o todas las palabras, sin tildes", () => {
    expect(titularHablaDe("Yolanda Díaz", "Yolanda Diaz anuncia una reforma")).toBe(true);
    expect(titularHablaDe("Yolanda Díaz", "Díaz, la ministra Yolanda, anuncia")).toBe(true);
    expect(titularHablaDe("Yolanda Díaz", "Yolanda cambia de gobierno")).toBe(false);
  });
  it("no cruza hashtags ni nombres muy cortos, y respeta palabras enteras", () => {
    expect(titularHablaDe("#GHVIP19N", "Todo sobre GHVIP19N")).toBe(false);
    expect(titularHablaDe("PP", "El PP vuelve")).toBe(false);
    expect(titularHablaDe("Tarajal", "Sentencia del Tarajalito")).toBe(false);
    expect(titularHablaDe("[SIN DISCOVER] Tarajal", "Sentencia del Tarajal: reacciones")).toBe(true);
  });
  it("solo cuenta piezas de entre 24 h antes de la alerta y ahora, y elige la más reciente", () => {
    const a = al();
    const p = piezaPara(a, [pz("Yolanda Díaz A", "2026-12-08T13:00:00Z", "u1"), pz("Yolanda Díaz B", "2026-12-08T15:00:00Z", "u2"), pz("Yolanda Díaz vieja", "2026-12-06T10:00:00Z", "u3"), pz("Yolanda Díaz futura", "2026-12-09T10:00:00Z", "u4")], ahora);
    expect(p?.url).toBe("u2");
    expect(piezaPara(a, [pz("Otra cosa")], ahora)).toBeNull();
  });
  it("no marca las ya publicadas ni las de ruido", () => {
    const m = piezasPorAlerta([al({ id: 1 }), al({ id: 2, estado: "publicada" }), al({ id: 3, estado: "ruido" }), al({ id: 4, estado: "util" })], [pz("Yolanda Díaz habla")], ahora);
    expect([...m.keys()]).toEqual([1, 4]);
  });
});
