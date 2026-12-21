import { describe, expect, it, vi } from "vitest";
import {
  enlaceGoogleNoticias,
  leerFuentes,
  leerNoticiasRecientes,
  leerQueHaPasado,
  listaQueHaPasado,
  palabrasDelTema,
  type PeticionQueHaPasado,
} from "./queHaPasado";
import { actualizarQueHaPasado, leToca, pistasDe, resumirConIA } from "./queHaPasado.server";

const AHORA = new Date("2026-12-21T12:00:00Z");
const item = (
  titular: string,
  medio: string,
  horas: number,
  link = "https://news.google.com/rss/articles/abc",
) =>
  `<item><title>${titular} - ${medio}</title><link>${link}</link><pubDate>${new Date(AHORA.getTime() - horas * 3600_000).toUTCString()}</pubDate><source url="https://x">${medio}</source></item>`;
const rss = (...items: string[]) => `<rss><channel>${items.join("")}</channel></rss>`;

describe("noticias recientes de Google Noticias", () => {
  it("lee titular, medio, enlace y fecha; quita las de más de 24 h y las que no mencionan el tema", () => {
    const xml = rss(
      item("Carlos Mazón sufre una agresión en el centro de Alicante", "elpais.com", 2),
      item("La Policía Local de Alicante controlará a los gorrillas", "todoalicante.es", 5),
      item("Alicante estrena alumbrado", "informacion.es", 30),
      item("El Valencia gana en Mestalla", "marca.com", 1),
    );
    const n = leerNoticiasRecientes(xml, "Alicante", AHORA);
    expect(n.map((x) => x.medio)).toEqual(["elpais.com", "todoalicante.es"]);
    expect(n[0]).toMatchObject({
      titular: "Carlos Mazón sufre una agresión en el centro de Alicante",
      url: "https://news.google.com/rss/articles/abc",
      fecha: new Date(AHORA.getTime() - 2 * 3600_000).toISOString(),
    });
  });

  it("basta una palabra del tema para pasar el filtro (la IA decide si de verdad habla de él)", () => {
    expect(palabrasDelTema("Lotería de Navidad")).toEqual(["loteria", "navidad"]);
    const xml = rss(
      item("Treball busca desencallar antes de Navidad la huelga de El Prat", "elperiodico.com", 3),
    );
    expect(leerNoticiasRecientes(xml, "Lotería de Navidad", AHORA)).toHaveLength(1);
  });

  it("no repite el mismo titular ni acepta enlaces que no son web", () => {
    const xml = rss(
      item("Gordo de Navidad: 72.480", "rtve.es", 1, "javascript:alert(1)"),
      item("Gordo de Navidad: 72.480", "rtve.es", 1),
    );
    const n = leerNoticiasRecientes(xml, "Navidad", AHORA);
    expect(n).toHaveLength(1);
    expect(n[0]!.url).toBeNull();
  });
});

const peticion = (clave: string, tema: string, titulares: string[]): PeticionQueHaPasado => ({
  clave,
  tema,
  pistas: "",
  noticias: titulares.map((t, i) => ({
    titular: t,
    medio: `medio${i}.es`,
    url: null,
    fecha: AHORA.toISOString(),
  })),
});

describe("lo que responde la IA", () => {
  it("guarda el resumen y las noticias elegidas (como mucho 3, sin repetir)", () => {
    const p = [peticion("7", "Alicante", ["A", "B", "C", "D"])];
    const r = leerQueHaPasado(
      {
        temas: [
          { id: 1, resumen: "  Carlos Mazón  sufre una agresión. ", noticias: [2, 2, 1, 4, 3] },
        ],
      },
      p,
    );
    expect(r.get("7")).toEqual({
      resumen: "Carlos Mazón sufre una agresión.",
      fuentes: [p[0]!.noticias[1], p[0]!.noticias[0], p[0]!.noticias[3]],
    });
  });

  it("sin resumen o sin noticias válidas, «nada que contar»; un tema sin respuesta no aparece", () => {
    const p = [
      peticion("1", "Lotería de Navidad", ["Huelga en El Prat"]),
      peticion("2", "X", ["Y"]),
      peticion("3", "Z", ["W"]),
    ];
    const r = leerQueHaPasado(
      {
        temas: [
          { id: 1, resumen: "", noticias: [] },
          { id: 2, resumen: "Algo", noticias: [9] },
        ],
      },
      p,
    );
    expect(r.get("1")).toEqual({ resumen: null, fuentes: [] });
    expect(r.get("2")).toEqual({ resumen: null, fuentes: [] });
    expect(r.has("3")).toBe(false);
    expect(leerQueHaPasado("basura", p).size).toBe(0);
  });

  it("la lista para la IA lleva cuánto hace de cada noticia y no pasa de 500 caracteres de pistas", () => {
    const p = { ...peticion("1", "Alicante", ["A"]), pistas: "x".repeat(900) };
    p.noticias[0]!.fecha = new Date(AHORA.getTime() - 3 * 3600_000).toISOString();
    const texto = listaQueHaPasado([p], AHORA);
    expect(texto).toContain('"cuando": "hace 3 h"');
    expect(texto).not.toContain("x".repeat(501));
  });
});

describe("consulta a Gemini", () => {
  it("pide pensar lo mínimo y, si el modelo no lo admite (400), lo intenta de otra forma", async () => {
    const cuerpos: { generationConfig: { thinkingConfig?: unknown } }[] = [];
    const pedir = vi.fn(async (_url: string, init?: RequestInit) => {
      cuerpos.push(JSON.parse(String(init?.body)));
      if (cuerpos.length === 1) return new Response("", { status: 400 });
      const texto = JSON.stringify({
        temas: [{ id: 1, resumen: "Se celebra el sorteo.", noticias: [1] }],
      });
      return Response.json({ candidates: [{ content: { parts: [{ text: texto }] } }] });
    });
    vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash-lite");
    const r = await resumirConIA([peticion("1", "Lotería de Navidad", ["Arranca el sorteo"])], {
      clave: "k",
      pedir: pedir as never,
    });
    vi.unstubAllEnvs();
    expect(cuerpos.map((c) => c.generationConfig.thinkingConfig)).toEqual([
      { thinkingLevel: "minimal" },
      { thinkingLevel: "low" },
    ]);
    expect(r.get("1")?.resumen).toBe("Se celebra el sorteo.");
  });

  it("sin clave no pregunta", async () => {
    const pedir = vi.fn();
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await resumirConIA([peticion("1", "A", ["B"])], { pedir: pedir as never })).size).toBe(
      0,
    );
    vi.unstubAllEnvs();
    expect(pedir).not.toHaveBeenCalled();
  });
});

const fila = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  entidad: `Tema ${id}`,
  contexto: "En tendencia en X España (puesto 3 · Política) · Fuente: X",
  trends_activo: false,
  wikipedia_ratio: null,
  motivo_afinidad: "Encaja con la línea",
  titulares_seo: [{ medio: "elpais.com", titular: "Titular viejo de Discover" }],
  creada_en: new Date(AHORA.getTime() - 3600_000).toISOString(),
  que_ha_pasado: null,
  que_ha_pasado_en: null,
  ...extra,
});

function clienteFalso(filas: ReturnType<typeof fila>[]) {
  const updates: { id: unknown; cambio: Record<string, unknown> }[] = [];
  const consulta = {
    select: () => consulta,
    gte: () => consulta,
    order: () => consulta,
    limit: async () => ({ data: filas, error: null }),
  };
  const client = {
    from: () => ({
      ...consulta,
      update: (cambio: Record<string, unknown>) => ({
        eq: async (_c: string, id: unknown) => {
          updates.push({ id, cambio });
          return { error: null };
        },
      }),
    }),
  };
  return { client: client as never, updates };
}

describe("repaso de cada hora", () => {
  it("le toca a las nunca resumidas y, mientras tienen menos de 6 h, a las no repasadas en esta hora", () => {
    const hace = (h: number) => new Date(AHORA.getTime() - h * 3600_000).toISOString();
    expect(leToca({ creada_en: hace(20), que_ha_pasado_en: null }, AHORA)).toBe(true);
    expect(leToca({ creada_en: hace(2), que_ha_pasado_en: hace(1) }, AHORA)).toBe(true);
    expect(leToca({ creada_en: hace(2), que_ha_pasado_en: hace(0.2) }, AHORA)).toBe(false);
    expect(leToca({ creada_en: hace(8), que_ha_pasado_en: hace(3) }, AHORA)).toBe(false);
  });

  it("las pistas avisan de que los titulares de Discover pueden ser antiguos", () => {
    const p = pistasDe(fila(1));
    expect(p).toContain("Categoría en X: Política");
    expect(p).toContain("Titulares en Discover (pueden ser antiguos): Titular viejo de Discover");
  });

  it("resume las que tienen noticias, apunta las que no y no toca las que la IA dejó sin respuesta", async () => {
    const { client, updates } = clienteFalso([
      fila(1),
      fila(2),
      fila(3),
      fila(4, {
        que_ha_pasado: "Resumen de antes",
        que_ha_pasado_en: new Date(AHORA.getTime() - 3600_000).toISOString(),
      }),
    ]);
    const noticia = {
      titular: "Pasa algo",
      medio: "elpais.com",
      url: null,
      fecha: AHORA.toISOString(),
    };
    const noticias = vi.fn(async (t: string) => (t === "Tema 2" ? [] : [noticia]));
    const resumir = vi.fn(async (p: PeticionQueHaPasado[]) => {
      expect(p.map((x) => x.tema)).toEqual(["Tema 1", "Tema 3", "Tema 4"]);
      return new Map([
        ["1", { resumen: "Pasa algo con el tema 1.", fuentes: [noticia] }],
        ["4", { resumen: null, fuentes: [] }],
      ]);
    });
    const r = await actualizarQueHaPasado(client, AHORA, { noticias, resumir });
    expect(r).toEqual({
      que_ha_pasado_revisadas: 4,
      que_ha_pasado_resumidas: 1,
      que_ha_pasado_sin_noticias: 2,
    });
    const por = Object.fromEntries(updates.map((u) => [u.id, u.cambio]));
    expect(por[1]).toEqual({
      que_ha_pasado: "Pasa algo con el tema 1.",
      que_ha_pasado_fuentes: [noticia],
      que_ha_pasado_en: AHORA.toISOString(),
    });
    expect(por[2]).toEqual({
      que_ha_pasado: null,
      que_ha_pasado_fuentes: [],
      que_ha_pasado_en: AHORA.toISOString(),
    });
    expect(por[3]).toBeUndefined();
    // Ya tenía resumen y ahora la IA no ve nada claro: se conserva el de antes.
    expect(por[4]).toEqual({ que_ha_pasado_en: AHORA.toISOString() });
  });
});

describe("piezas para la ficha", () => {
  it("enlace a la búsqueda en Google Noticias y lectura segura de los titulares guardados", () => {
    expect(enlaceGoogleNoticias("#LoteriaDeNavidad")).toBe(
      "https://news.google.com/search?q=Loteria%20De%20Navidad&hl=es&gl=ES&ceid=ES%3Aes".replace(
        "%3A",
        ":",
      ),
    );
    expect(
      leerFuentes([{ titular: "A", medio: null, url: null, fecha: null }, { nada: 1 }]),
    ).toEqual([{ titular: "A", medio: null, url: null, fecha: null }]);
    expect(leerFuentes(null)).toEqual([]);
  });
});
