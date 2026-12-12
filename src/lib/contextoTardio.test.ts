import { describe, expect, it, vi } from "vitest";
import { completarContexto, necesitaContexto } from "./contextoTardio.server";
import { leerContexto } from "./contexto";

const soloX = "En tendencia en X España (puesto 3 · Música) · Fuente: X";
const fila = (id: number, contexto: string) => ({ id, entidad: `Tema ${id}`, contexto, trends_activo: false, wikipedia_ratio: null });

// Cliente falso: devuelve las filas dadas y apunta las actualizaciones.
function clienteFalso(filas: ReturnType<typeof fila>[]) {
  const updates: { contexto: string; id: unknown; antes: unknown }[] = [];
  const consulta = { select: () => consulta, gte: () => consulta, lte: () => consulta, order: () => consulta, limit: async () => ({ data: filas, error: null }) };
  const client = {
    from: () => ({
      ...consulta,
      update: (v: { contexto: string }) => ({ eq: (_c: string, id: unknown) => ({ eq: async (_c2: string, antes: unknown) => { updates.push({ contexto: v.contexto, id, antes }); return { error: null }; } }) }),
    }),
  };
  return { client: client as never, updates };
}

describe("segunda oportunidad de contexto", () => {
  it("solo busca en alertas de X o Wikipedia que siguen sin noticia ni descripción", () => {
    expect(necesitaContexto(fila(1, soloX))).toBe(true);
    expect(necesitaContexto(fila(2, `Se habla de: «Algo» (elpais.com) · ${soloX}`))).toBe(false);
    expect(necesitaContexto(fila(3, "Tendencia en Google España · Fuente: Google Trends"))).toBe(false);
    expect(necesitaContexto(fila(4, "Pico en Wikipedia: 9.000 visitas, ×6 sobre su media de 7 días · Fuente: Wikipedia"))).toBe(true);
  });

  it("primero la noticia; si no hay, quién es (elegido entre candidatos, con pistas); y guarda solo si el contexto no ha cambiado", async () => {
    const { client, updates } = clienteFalso([fila(1, soloX), fila(2, soloX), fila(3, soloX)]);
    const noticia = vi.fn(async (t: string) => (t === "Tema 1" ? { titular: "Pasa algo con el tema 1", medio: "elpais.com" } : null));
    const resumen = vi.fn(async () => null);
    const quienEs = vi.fn(async (t: string) => (t === "Tema 2" ? { descripcion: "Músico español", frase: null } : null));
    const r = await completarContexto(client, new Date(), { noticia, resumen, quienEs });
    // Las alertas de X no buscan por el nombre exacto (homónimos): pasan por la elección entre candidatos, con pistas.
    expect(resumen).not.toHaveBeenCalled();
    expect(quienEs).toHaveBeenCalledWith("Tema 2", expect.stringContaining("Fuente: X"));
    expect(r).toEqual({ contexto_reintentos: 3, contexto_completado: 2 });
    expect(updates.map((u) => u.id)).toEqual([1, 2]);
    expect(updates.every((u) => u.antes === soloX)).toBe(true);
    expect(leerContexto({ contexto: updates[0]!.contexto, trends_activo: false }).seHabla).toEqual({ titular: "Pasa algo con el tema 1", medio: "elpais.com" });
    expect(leerContexto({ contexto: updates[1]!.contexto, trends_activo: false }).queEs).toBe("Músico español");
  });

  it("si falla la lectura, no rompe la tarea", async () => {
    const client = { from: () => { throw new Error("caída"); } } as never;
    expect(await completarContexto(client, new Date(), { noticia: vi.fn(), resumen: vi.fn(), quienEs: vi.fn() })).toEqual({ contexto_reintentos: 0, contexto_completado: 0 });
  });

  it("las alertas nacidas en Wikipedia sí buscan por el título exacto (el tema es el artículo)", async () => {
    const pico = "Pico en Wikipedia: 9.000 visitas, ×6 sobre su media de 7 días · Fuente: Wikipedia";
    const { client, updates } = clienteFalso([fila(4, pico)]);
    const resumen = vi.fn(async () => ({ descripcion: "Narcotraficante gallego", frase: null }));
    const quienEs = vi.fn(async () => null);
    await completarContexto(client, new Date(), { noticia: vi.fn(async () => null), resumen, quienEs });
    expect(resumen).toHaveBeenCalledWith("Tema 4");
    expect(quienEs).not.toHaveBeenCalled();
    expect(updates).toHaveLength(1);
  });
});
