import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

// El enrutador y la consulta de administrador, simulados: la prueba cambia «ruta» para navegar.
let ruta = "/";
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    onClick,
    className,
    title,
  }: {
    children: ReactNode;
    to: string;
    onClick?: () => void;
    className?: string;
    title?: string;
  }) => (
    <a
      href={to}
      className={className}
      title={title}
      onClick={(e) => {
        e.preventDefault();
        onClick?.();
      }}
    >
      {children}
    </a>
  ),
  useLocation: ({ select }: { select: (l: { pathname: string }) => unknown }) =>
    select({ pathname: ruta }),
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: true }) }));
vi.mock("@/lib/configRepo", () => ({ esAdmin: vi.fn() }));

const { MenuHamburguesa, CabeceraApp } = await import("./Nav");
const abrir = () => fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
const abierto = () => screen.queryByRole("complementary", { name: "Menú principal" }) !== null;

describe("Menú hamburguesa", () => {
  beforeEach(() => {
    ruta = "/";
  });
  afterEach(() => {
    cleanup();
  });

  it("sale cerrado y se abre con el botón ☰", () => {
    render(<MenuHamburguesa />);
    expect(abierto()).toBe(false);
    expect(screen.queryByText("Discover ahora")).not.toBeInTheDocument();
    abrir();
    expect(abierto()).toBe(true);
    expect(screen.getByRole("link", { name: "Alertas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Discover ahora" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Resultados" })).not.toBeInTheDocument();
  });

  it("para administradores, enseña Configuración con todos sus apartados", () => {
    render(<MenuHamburguesa />);
    abrir();
    expect(screen.getByRole("link", { name: "Configuración" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Perfil editorial" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Usuarios" })).toBeInTheDocument();
  });

  it("se cierra con ✕, con Esc y pulsando fuera", () => {
    const { container } = render(<MenuHamburguesa />);
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar menú" }));
    expect(abierto()).toBe(false);
    abrir();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(abierto()).toBe(false);
    abrir();
    fireEvent.click(container.ownerDocument.querySelector("div[aria-hidden].fixed") as Element);
    expect(abierto()).toBe(false);
  });

  it("al elegir una sección se cierra", () => {
    render(<MenuHamburguesa />);
    abrir();
    fireEvent.click(screen.getByRole("link", { name: "Discover ahora" }));
    expect(abierto()).toBe(false);
  });

  it("la cabecera lleva el logo, el botón del menú y lo que ponga cada página", () => {
    render(
      <CabeceraApp>
        <span>Usuario: ana</span>
      </CabeceraApp>,
    );
    expect(screen.getByRole("img", { name: "RadarDiscover" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir menú" })).toBeInTheDocument();
    expect(screen.getByText("Usuario: ana")).toBeInTheDocument();
  });
});
