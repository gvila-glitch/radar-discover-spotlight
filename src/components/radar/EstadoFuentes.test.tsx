import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { evaluarFuentes, type LecturaFuente } from "@/lib/estadoFuentes";
import { EstadoFuentes, FranjaEstado } from "./EstadoFuentes";

const ahora = Date.parse("2026-12-08T20:00:00Z");
const hace = (min: number) => new Date(ahora - min * 60_000).toISOString();
const lect = (snoop: number): LecturaFuente[] => [
  { id: "x", ultima: hace(10), marcas: [hace(10)] }, { id: "trends", ultima: hace(20), marcas: [hace(20)] },
  { id: "wikipedia", ultima: hace(200), marcas: [] }, { id: "snoop", ultima: hace(snoop), marcas: [hace(snoop)] },
  { id: "sitemap", ultima: hace(5), marcas: [] },
];

describe("estado de las fuentes en pantalla", () => {
  it("todo en orden: avisa con role status", () => {
    render(<FranjaEstado fuentes={evaluarFuentes(lect(15), ahora)} />);
    expect(screen.getByRole("status")).toHaveTextContent("Todo en orden");
  });
  it("con retraso: avisa con role alert y nombra la fuente, también para lector de pantalla", () => {
    const f = evaluarFuentes(lect(220), ahora);
    render(<><FranjaEstado fuentes={f} /><EstadoFuentes fuentes={f} ahora={ahora} /></>);
    expect(screen.getByRole("alert")).toHaveTextContent("Discover Snoop lleva 3 h 40 min sin datos");
    expect(screen.getByText("Con retraso:")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
  });
});
