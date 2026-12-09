import { describe, expect, it } from "vitest";
import { llegadaAlerta } from "./llegadaNuestra";

const a = (lista: string[], total = lista.length) => ({ medios_lista: lista, medios_discover: total });
describe("llegada con nuestro dominio", () => {
  it("si somos los primeros, no es «tarde» aunque lleguen muchos después", () => {
    const l = llegadaAlerta(a(["ej.es", "a.com", "b.com", "c.com", "d.com", "e.com", "f.com"]), "ej.es");
    expect(l).toMatchObject({ nuestra: true, puesto: 1, antes: 0, despues: 6, nivel: "ok", label: "Los primeros" });
  });
  it("reconoce el dominio con www o con la dirección completa", () => {
    expect(llegadaAlerta(a(["a.com", "ej.es"]), "https://www.ej.es/").nuestra).toBe(true);
  });
  it("si entramos tarde, sí cuenta: más de 5 por delante", () => {
    const l = llegadaAlerta(a(["a", "b", "c", "d", "e", "f", "ej.es"].map((m) => (m === "ej.es" ? m : `${m}.com`))), "ej.es");
    expect(l).toMatchObject({ nuestra: true, puesto: 7, nivel: "bad", label: "Nosotros 7.º" });
  });
  it("sin nosotros en la lista (o sin dominio) se calcula como antes", () => {
    expect(llegadaAlerta(a(["a.com", "b.com", "c.com"]), "ej.es")).toMatchObject({ nuestra: false, nivel: "warn", puesto: 4 });
    expect(llegadaAlerta(a(["ej.es", "a.com"]), null).nuestra).toBe(false);
  });
});
