import { describe, expect, it } from "vitest";
import { agruparMarcas, evaluarFuentes, resumenEstado, textoHace, type LecturaFuente } from "./estadoFuentes";

const ahora = Date.parse("2026-12-08T20:00:00Z");
const hace = (min: number) => new Date(ahora - min * 60_000).toISOString();
const todas = (o: Partial<Record<string, number | null>> = {}): LecturaFuente[] =>
  (["x", "trends", "wikipedia", "snoop", "sitemap"] as const).map((id) => ({ id, marcas: [], ultima: o[id] === null ? null : hace(o[id] ?? 5) }));

describe("estado de las fuentes", () => {
  it("agrupa lecturas cercanas en una sola marca", () => {
    expect(agruparMarcas([hace(1), hace(3), hace(60), hace(62)])).toHaveLength(2);
    expect(agruparMarcas(["no es fecha"])).toEqual([]);
  });
  it("marca retraso solo si se pasa del umbral de cada fuente", () => {
    const f = evaluarFuentes(todas({ snoop: 220, x: 100, wikipedia: 600 }), ahora);
    expect(f.find((x) => x.id === "snoop")!.estado).toBe("retraso");
    expect(f.find((x) => x.id === "x")!.estado).toBe("ok");
    expect(f.find((x) => x.id === "wikipedia")!.estado).toBe("ok");
  });
  it("una fuente sin lecturas es «sin datos» y cuenta como problema", () => {
    const f = evaluarFuentes(todas({ sitemap: null }), ahora);
    expect(f.find((x) => x.id === "sitemap")!.estado).toBe("sin_datos");
    const r = resumenEstado(f);
    expect(r.ok).toBe(false);
    expect(r.texto).toMatch(/Sitemap propio sin lecturas/);
  });
  it("resumen en orden y textos de tiempo", () => {
    expect(resumenEstado(evaluarFuentes(todas(), ahora)).ok).toBe(true);
    expect(textoHace(220)).toBe("hace 3 h 40 min");
    expect(textoHace(0)).toBe("ahora mismo");
    expect(textoHace(null)).toBe("sin lecturas");
  });
});
