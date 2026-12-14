import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const fuente = readFileSync(resolve(process.cwd(), "src/lib/usuarios.functions.ts"), "utf8");

describe("gestión segura de usuarios", () => {
  it("cambia el rol solo del email exacto, sin interpretar comodines", () => {
    expect(fuente).toContain('db.from("equipo_roles").delete().eq("email", data.email).eq("rol", "admin")');
  });

  it("cambia el resumen solo del email exacto, sin interpretar comodines", () => {
    expect(fuente).toContain('db.from("equipo").update({ recibe_resumen: data.recibe }).eq("email", data.email)');
  });

  it("da de baja solo al email exacto en equipo y roles", () => {
    expect(fuente).toContain('db.from("equipo_roles").delete().eq("email", data.email)');
    expect(fuente).toContain('db.from("equipo").delete().eq("email", data.email)');
    expect(fuente).not.toContain('.ilike("email", data.email)');
  });
});
