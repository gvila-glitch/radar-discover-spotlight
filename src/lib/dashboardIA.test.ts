import { describe, expect, it } from "vitest";
import { descartesPorSemana, tokensPorDia } from "./dashboardIA";

const ahora = new Date("2026-12-08T12:00:00Z");
describe("dashboard · IA", () => {
  it("reparte los descartes por semana y calcula el % de «debería haber pasado»", () => {
    const p = descartesPorSemana([
      { dia: "2026-12-08", veredicto: null }, { dia: "2026-12-05", veredicto: "deberia_pasar" }, { dia: "2026-12-04", veredicto: null }, { dia: "2026-12-03", veredicto: null },
      { dia: "2026-11-28", veredicto: null }, { dia: "2026-10-01", veredicto: null },
    ], ahora);
    expect(p).toHaveLength(4);
    expect(p[3]).toMatchObject({ total: 4, rescatados: 1, pct: 25 });
    expect(p[2]).toMatchObject({ total: 1, rescatados: 0, pct: 0 });
    expect(p[0]!.pct).toBeNull();
  });
  it("suma tokens por día y rellena con 0", () => {
    const t = tokensPorDia([{ creado_en: "2026-12-08T09:00:00Z", tokens_entrada: 100, tokens_salida: 20 }, { creado_en: "2026-12-08T10:00:00Z", tokens_entrada: null, tokens_salida: 5 }, { creado_en: null, tokens_entrada: 9, tokens_salida: 9 }], 14, ahora);
    expect(t).toHaveLength(14);
    expect(t[13]!.tokens).toBe(125);
    expect(t[0]!.tokens).toBe(0);
  });
});
