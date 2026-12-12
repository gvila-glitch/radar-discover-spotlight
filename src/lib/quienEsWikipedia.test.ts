import { describe, expect, it, vi } from "vitest";
import { leerCandidatosWikipedia, leerEleccion, listaQuienEs, type PeticionQuienEs } from "./quienEsWikipedia";
import { quienEsVerificado } from "./quienEsWikipedia.server";

// Respuesta de la API de Wikipedia (generator=search) para «Alves»: el rapero sale antes que el futbolista.
const busquedaAlves = {
  query: {
    pages: [
      { title: "Dani Alves", index: 2, description: "futbolista brasileño", extract: "Daniel Alves da Silva es un exfutbolista brasileño. Jugó en el Barcelona." },
      { title: "Alves (rapero)", index: 1, description: "rapero español", extract: "Alves es un rapero español." },
      { title: "Alves", index: 3, description: "página de desambiguación", pageprops: { disambiguation: "" } },
    ],
  },
};

describe("quién es, con el artículo de Wikipedia correcto", () => {
  it("lee los candidatos en orden de relevancia y descarta las desambiguaciones", () => {
    const c = leerCandidatosWikipedia(busquedaAlves);
    expect(c.map((x) => x.titulo)).toEqual(["Alves (rapero)", "Dani Alves"]);
    expect(c[1]).toEqual({ titulo: "Dani Alves", descripcion: "Futbolista brasileño", frase: "Daniel Alves da Silva es un exfutbolista brasileño." });
    expect(leerCandidatosWikipedia({})).toEqual([]);
  });

  it("la elección de la IA se lee por número; 0 o fuera de rango = sin descripción", () => {
    const candidatos = leerCandidatosWikipedia(busquedaAlves);
    const peticiones: PeticionQuienEs[] = [
      { clave: "a", tema: "Alves", pistas: "Deportes · fichaje", candidatos },
      { clave: "b", tema: "Emilio Delgado", pistas: "Política", candidatos },
      { clave: "c", tema: "Otro", pistas: "", candidatos },
    ];
    const texto = listaQuienEs(peticiones);
    expect(texto).toContain('"pistas": "Deportes · fichaje"');
    const m = leerEleccion({ elegidos: [{ id: 1, n: 2 }, { id: 2, n: 0 }, { id: 3, n: 9 }] }, peticiones);
    expect(m.get("a")?.titulo).toBe("Dani Alves");
    expect(m.get("b")).toBeNull();
    expect(m.get("c")).toBeNull();
    expect(leerEleccion("basura", peticiones).size).toBe(0);
  });

  it("busca candidatos, pregunta a la IA y devuelve el elegido; sin clave de IA, nada (mejor nada que un homónimo)", async () => {
    const pedir = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("wikipedia.org")) return new Response(JSON.stringify(busquedaAlves));
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ elegidos: [{ id: 1, n: 2 }] }) }] } }] }));
    }) as unknown as typeof fetch;
    const r = await quienEsVerificado([{ clave: "x", tema: "Alves", pistas: "Deportes" }], { clave: "k", pedir });
    expect(r.get("x")).toEqual({ descripcion: "Futbolista brasileño", frase: "Daniel Alves da Silva es un exfutbolista brasileño." });
    const sinClave = await quienEsVerificado([{ clave: "x", tema: "Alves", pistas: "" }], { clave: "", pedir });
    expect(sinClave.get("x")).toBeNull();
  });
});
