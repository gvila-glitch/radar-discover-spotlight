import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { AvisoRuido } from "./AvisoRuido";

describe("AvisoRuido", () => {
  afterEach(cleanup);

  it("dice que la alerta sale de la lista, dónde verla y deja deshacer", () => {
    const onDeshacer = vi.fn();
    render(
      <AvisoRuido nombre="Supervivientes" saleDeLista onDeshacer={onDeshacer} onMotivo={vi.fn()} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "«Supervivientes» marcada como ruido. Ya no sale en la lista.",
    );
    expect(screen.getByText("Para volver a verla: Más filtros › Estado › Ruido.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    expect(onDeshacer).toHaveBeenCalledOnce();
  });

  it("si la alerta sigue en la lista (filtro «Todos» o «Ruido»), no dice que sale", () => {
    render(<AvisoRuido nombre="X" saleDeLista={false} onDeshacer={vi.fn()} onMotivo={vi.fn()} />);
    expect(screen.getByRole("status")).not.toHaveTextContent("Ya no sale en la lista");
    expect(screen.queryByText(/Para volver a verla/)).not.toBeInTheDocument();
  });

  it("el motivo se elige con un clic y otro clic en el mismo lo quita", () => {
    const onMotivo = vi.fn();
    render(<AvisoRuido nombre="X" saleDeLista onDeshacer={vi.fn()} onMotivo={onMotivo} />);
    const grupo = screen.getByRole("group", { name: "Por qué es ruido" });
    const tarde = within(grupo).getByRole("button", { name: "Llegamos tarde" });
    fireEvent.click(tarde);
    expect(onMotivo).toHaveBeenLastCalledWith("tarde");
    expect(tarde).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(tarde);
    expect(onMotivo).toHaveBeenLastCalledWith(null);
    expect(tarde).toHaveAttribute("aria-pressed", "false");
  });

  it("varias a la vez: lo dice en plural y el motivo vale para todas", () => {
    render(<AvisoRuido nombre="X" n={3} saleDeLista onDeshacer={vi.fn()} onMotivo={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("3 alertas marcadas como ruido. Ya no salen en la lista.");
    expect(screen.getByText("¿Por qué? (opcional, un clic; vale para todas)")).toBeInTheDocument();
    expect(screen.getByText("Para volver a verlas: Más filtros › Estado › Ruido.")).toBeInTheDocument();
  });

  it("con «No es nuestro tema», el administrador ve «Añadir a lo que no cubrimos» en el mismo aviso", () => {
    const onNoCubrimos = vi.fn();
    render(<AvisoRuido nombre="Gran Hermano" saleDeLista onDeshacer={vi.fn()} onMotivo={vi.fn()} onNoCubrimos={onNoCubrimos} />);
    expect(screen.queryByRole("button", { name: /Añadir a lo que no cubrimos/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Llegamos tarde" }));
    expect(screen.queryByRole("button", { name: /Añadir a lo que no cubrimos/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "No es nuestro tema" }));
    fireEvent.click(screen.getByRole("button", { name: /Añadir a lo que no cubrimos/ }));
    expect(onNoCubrimos).toHaveBeenCalledOnce();
  });

  it("sin permiso de administrador o con varias alertas a la vez, no se ofrece", () => {
    render(<AvisoRuido nombre="X" saleDeLista onDeshacer={vi.fn()} onMotivo={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "No es nuestro tema" }));
    expect(screen.queryByRole("button", { name: /Añadir a lo que no cubrimos/ })).not.toBeInTheDocument();
    cleanup();
    render(<AvisoRuido nombre="X" n={3} saleDeLista onDeshacer={vi.fn()} onMotivo={vi.fn()} onNoCubrimos={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "No es nuestro tema" }));
    expect(screen.queryByRole("button", { name: /Añadir a lo que no cubrimos/ })).not.toBeInTheDocument();
  });
});
