import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { alertasPorDia, alertasPorHora } from "@/lib/dashboard";
import { BarraLlegada, GraficoDias, GraficoHoras } from "./GraficosDashboard";

describe("gráficos del dashboard", () => {
  it("el gráfico por hora describe el total y no falla sin alertas", () => {
    render(<GraficoHoras datos={alertasPorHora([])} horaActual={10} />);
    expect(screen.getByRole("img", { name: /0 en total/ })).toBeInTheDocument();
  });
  it("el gráfico por día pinta un bloque por día con título", () => {
    const { container } = render(<GraficoDias datos={alertasPorDia([], 14)} />);
    expect(container.querySelectorAll("rect title")).toHaveLength(14);
  });
  it("la barra de llegada muestra los números y avisa si no hay datos", () => {
    const { rerender } = render(<BarraLlegada datos={{ aTiempo: 4, justo: 2, tarde: 1 }} />);
    expect(screen.getByRole("img", { name: "4 a tiempo, 2 justo, 1 tarde" })).toBeInTheDocument();
    rerender(<BarraLlegada datos={{ aTiempo: 0, justo: 0, tarde: 0 }} />);
    expect(screen.getByText(/No hay pendientes/)).toBeInTheDocument();
  });
});
