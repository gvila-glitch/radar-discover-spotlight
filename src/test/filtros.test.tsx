import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Index } from "@/routes/_authenticated/index";
import { listAlertas, valorar } from "@/lib/alertasRepo";
import { toast } from "sonner";

import { crearDemoAlertas } from '@/data/demoAlertas';
import { esHoy } from "@/lib/fechas";
vi.mock('@/lib/alertasRepo', () => ({ listAlertas: vi.fn(async () => crearDemoAlertas()), valorar: vi.fn() }));
// Los avisos se comprueban sin pintarlos (el de ruido se pinta aparte para pulsar «Deshacer»).
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), custom: vi.fn(), dismiss: vi.fn(), success: vi.fn() }) }));
// Datos de ejemplo: 8 alertas en los últimos 7 días (la más antigua, hace 65 h).
// estado "ruido" -> 1 (Comparecencia en el Congreso), que por defecto no se ve («Todos menos ruido»); prioridad "alta" -> 4.
// Las leídas se guardan en el navegador: cada prueba empieza sin ninguna.
beforeEach(() => localStorage.clear());

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Index />
    </QueryClientProvider>,
  );
}

async function alertasVisibles() {
  const lista = await screen.findByRole("listbox", { name: "Alertas" });
  return within(lista).queryAllByRole("option");
}

const selector = (nombre: string) => screen.getByLabelText(nombre) as HTMLSelectElement;

// Con «Hoy» por defecto, cuántas alertas de ejemplo son de hoy depende de la hora a la que se ejecute la prueba: las
// pruebas que cuentan alertas pasan antes a «Últimos 7 días» (las 8 de ejemplo).
async function panelSieteDias() {
  renderPanel();
  fireEvent.change(await screen.findByLabelText("Periodo"), { target: { value: "7d" } });
  await waitFor(() => expect(screen.getByText("7 de 8")).toBeInTheDocument());
}
// Estado va plegado en «Más filtros»: lo abre si está cerrado.
function abrirMasFiltros() {
  const mas = screen.getByRole("button", { name: /Más filtros/ });
  if (mas.getAttribute("aria-expanded") === "false") fireEvent.click(mas);
}
const haceDias = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

describe("selectores de filtros", () => {
  it("a la vista, Ver, Periodo Hoy y Prioridad Todas; Estado («Todos menos ruido»), en «Más filtros»", async () => {
    renderPanel();
    await screen.findByLabelText("Periodo");
    expect(selector("Periodo").value).toBe("hoy");
    expect(selector("Prioridad").value).toBe("todas");
    const orden = screen.getAllByRole("combobox").map((c) => c.id);
    expect(orden).toEqual(["f-ver", "f-periodo", "f-prioridad"]);
    abrirMasFiltros();
    expect(selector("Estado").value).toBe("sin_ruido");
    expect(screen.queryByText("Restablecer filtros")).not.toBeInTheDocument();
  });

  it("si hoy aún no hay alertas lo dice arriba y en la lista", async () => {
    vi.mocked(listAlertas).mockResolvedValueOnce(
      crearDemoAlertas().map((a) => ({ ...a, creada_en: haceDias(3) })),
    );
    renderPanel();
    expect(
      await screen.findByText("Hoy todavía no hay alertas. Cambia el periodo para ver las anteriores."),
    ).toBeInTheDocument();
    expect(screen.getByText("Hoy todavía no hay alertas.")).toBeInTheDocument();
  });

  it("Estado Ruido deja solo la alerta de ruido", async () => {
    await panelSieteDias();
    abrirMasFiltros();
    fireEvent.change(selector("Estado"), { target: { value: "ruido" } });
    await waitFor(() => expect(screen.getByText("1 de 8")).toBeInTheDocument());
    const visibles = await alertasVisibles();
    expect(visibles).toHaveLength(1);
    expect(visibles[0]?.textContent).toContain("Comparecencia en el Congreso");
  });

  it("Prioridad Alta deja las 4 alertas altas", async () => {
    await panelSieteDias();
    fireEvent.change(selector("Prioridad"), { target: { value: "alta" } });
    await waitFor(() => expect(screen.getByText("4 de 8")).toBeInTheDocument());
    expect(await alertasVisibles()).toHaveLength(4);
  });

  it("Restablecer filtros vuelve a los valores por defecto y solo aparece si algo está filtrado", async () => {
    renderPanel();
    await screen.findByLabelText("Periodo");
    expect(screen.queryByText("Restablecer filtros")).not.toBeInTheDocument();
    abrirMasFiltros();
    fireEvent.change(selector("Estado"), { target: { value: "publicada" } });
    fireEvent.change(selector("Periodo"), { target: { value: "30d" } });
    fireEvent.click(await screen.findByText("Restablecer filtros"));
    await waitFor(() => expect(selector("Periodo").value).toBe("hoy"));
    abrirMasFiltros();
    expect(selector("Estado").value).toBe("sin_ruido");
    expect(selector("Prioridad").value).toBe("todas");
    expect(screen.queryByText("Restablecer filtros")).not.toBeInTheDocument();
  });

  it("por defecto la alerta de ruido no sale; con Estado «Todos», sí", async () => {
    await panelSieteDias();
    const textos = async () => (await alertasVisibles()).map((o) => o.textContent ?? "");
    expect((await textos()).some((t) => t.includes("Comparecencia en el Congreso"))).toBe(false);
    abrirMasFiltros();
    fireEvent.change(selector("Estado"), { target: { value: "todos" } });
    await waitFor(() => expect(screen.getByText("8 de 8")).toBeInTheDocument());
    expect((await textos()).some((t) => t.includes("Comparecencia en el Congreso"))).toBe(true);
  });

  it("Fuente (en «Más filtros»): «X» es tener señal en X; «Varias fuentes», dos o más", async () => {
    await panelSieteDias();
    fireEvent.click(screen.getByRole("button", { name: /Más filtros/ }));
    expect(selector("Fuente").value).toBe("todas");
    fireEvent.change(selector("Fuente"), { target: { value: "varias" } });
    await waitFor(() => expect(screen.getByText("4 de 8")).toBeInTheDocument());
    fireEvent.change(selector("Fuente"), { target: { value: "google" } });
    await waitFor(() => expect(screen.getByText("5 de 8")).toBeInTheDocument());
    fireEvent.change(selector("Fuente"), { target: { value: "wikipedia" } });
    await waitFor(() => expect(screen.getByText("No hay alertas con estos filtros.")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Restablecer filtros"));
    await waitFor(() => expect(selector("Fuente").value).toBe("todas"));
  });

  it("sin datos de Search Console no sale el filtro de Autoridad", async () => {
    renderPanel();
    await screen.findByLabelText("Periodo");
    fireEvent.click(screen.getByRole("button", { name: /Más filtros/ }));
    expect(screen.getByLabelText("Fuente")).toBeInTheDocument();
    expect(screen.queryByLabelText("Autoridad")).not.toBeInTheDocument();
  });

  it("Estado, Autoridad y Fuente van plegadas en «Más filtros»", async () => {
    renderPanel();
    await screen.findByLabelText("Periodo");
    expect(screen.queryByLabelText("Fuente")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Estado")).not.toBeInTheDocument();
    const mas = screen.getByRole("button", { name: /Más filtros/ });
    expect(mas).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(mas);
    expect(mas).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Fuente")).toBeInTheDocument();
    expect(screen.getByLabelText("Estado")).toBeInTheDocument();
  });

  it("arriba, lo nuevo de hoy (sin «por valorar»); al elegir una alerta deja de ser nueva", async () => {
    // Nuevas: pendientes de hoy, de menos de 24 h y sin abrir (depende de la hora a la que se ejecute la prueba).
    const nuevas = crearDemoAlertas().filter((a) => a.estado === "pendiente" && esHoy(a.creada_en) && Date.now() - Date.parse(a.creada_en) < 24 * 3600000);
    await panelSieteDias();
    const frase = (n: number) => (n === 0 ? "Nada nuevo desde la última vez que miraste." : `${n} ${n === 1 ? "alerta nueva" : "alertas nuevas"} hoy.`);
    expect(screen.getByText((_, el) => el?.tagName === "SPAN" && el.textContent === frase(nuevas.length))).toBeInTheDocument();
    expect(screen.queryByText(/por valorar/)).not.toBeInTheDocument();
    expect(screen.queryByText("Pendiente")).not.toBeInTheDocument();
    if (!nuevas.length) return;
    const fila = () => screen.getByRole("option", { name: new RegExp(nuevas[0]!.entidad) });
    expect(within(fila()).getByRole("img", { name: "Nueva" })).toBeInTheDocument();
    fireEvent.click(fila());
    await waitFor(() => expect(within(fila()).queryByRole("img", { name: "Nueva" })).not.toBeInTheDocument());
    expect(screen.getByText((_, el) => el?.tagName === "SPAN" && el.textContent === frase(nuevas.length - 1))).toBeInTheDocument();
  });

});

// Descarte rápido: la alerta marcada como ruido sale de la lista, se selecciona la siguiente y sale un aviso con
// «Deshacer». Orden de ejemplo (de la más reciente): Negociación (pendiente), IPC (pendiente), Ley de vivienda (útil)…
describe("marcar como ruido desde la lista", () => {
  beforeEach(() => {
    vi.mocked(toast).mockClear();
    vi.mocked(toast.custom).mockClear();
    vi.mocked(valorar).mockClear();
    vi.mocked(valorar).mockImplementation(async (id, cambios) => ({
      ...crearDemoAlertas().find((a) => a.id === id)!,
      ...cambios,
    }));
  });
  const ficha = (nombre: string) => screen.getByRole("heading", { level: 2, name: nombre });

  it("«Es ruido» en la ficha: sale de la lista, pasa a la siguiente y «Deshacer» la recupera", async () => {
    await panelSieteDias();
    expect(ficha("Negociación de los Presupuestos")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Es ruido" }));
    await waitFor(() => expect(screen.getByText("6 de 8")).toBeInTheDocument());
    expect(ficha("IPC adelantado")).toBeInTheDocument();
    await waitFor(() => expect(vi.mocked(toast.custom)).toHaveBeenCalledOnce());
    // El aviso: se pinta y se pulsa «Deshacer».
    const pintar = vi.mocked(toast.custom).mock.calls[0]![0] as (id: string) => React.ReactElement;
    render(pintar("aviso"));
    expect(screen.getByRole("status")).toHaveTextContent("Ya no sale en la lista");
    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(screen.getByText("7 de 8")).toBeInTheDocument());
    expect(vi.mocked(valorar)).toHaveBeenLastCalledWith(8, expect.objectContaining({ estado: "pendiente" }));
    expect(ficha("Negociación de los Presupuestos")).toBeInTheDocument();
  });

  it("el botón «Es ruido» de una fila la quita sin cambiar la alerta abierta", async () => {
    await panelSieteDias();
    fireEvent.click(screen.getByRole("button", { name: "Marcar «IPC adelantado» como ruido" }));
    await waitFor(() => expect(screen.getByText("6 de 8")).toBeInTheDocument());
    expect(vi.mocked(valorar)).toHaveBeenCalledWith(7, expect.objectContaining({ estado: "ruido" }));
    expect(ficha("Negociación de los Presupuestos")).toBeInTheDocument();
    // Solo las pendientes tienen el botón: «Ley de vivienda» ya está valorada como útil.
    expect(screen.queryByRole("button", { name: /Marcar «Ley de vivienda/ })).not.toBeInTheDocument();
  });

  it("la tecla R marca la seleccionada y pasa a la siguiente; en una ya valorada, solo avisa", async () => {
    await panelSieteDias();
    const lista = screen.getByRole("listbox", { name: "Alertas" });
    fireEvent.keyDown(lista, { key: "r" });
    await waitFor(() => expect(screen.getByText("6 de 8")).toBeInTheDocument());
    expect(ficha("IPC adelantado")).toBeInTheDocument();
    // Baja dos (a «Ley de vivienda», útil) y pulsa R: no cambia nada y lo dice.
    fireEvent.keyDown(lista, { key: "ArrowDown" });
    expect(ficha("Ley de vivienda: topes al alquiler")).toBeInTheDocument();
    vi.mocked(valorar).mockClear();
    fireEvent.keyDown(lista, { key: "R" });
    expect(vi.mocked(toast)).toHaveBeenLastCalledWith(expect.stringContaining("Ya está valorada como «Útil»"));
    expect(vi.mocked(valorar)).not.toHaveBeenCalled();
    expect(screen.getByText("6 de 8")).toBeInTheDocument();
  });
});

// Valorar varias a la vez: casillas en las pendientes, barra de acciones en el sitio de los filtros y un solo aviso.
// Pendientes en los últimos 7 días: Negociación (8), IPC (7) y Selectividad (3).
describe("valorar varias a la vez", () => {
  beforeEach(() => {
    vi.mocked(toast).mockClear();
    vi.mocked(toast.custom).mockClear();
    vi.mocked(valorar).mockClear();
    vi.mocked(valorar).mockImplementation(async (id, cambios) => ({
      ...crearDemoAlertas().find((a) => a.id === id)!,
      ...cambios,
    }));
  });
  const casilla = (nombre: string) => screen.getByRole("checkbox", { name: `Marcar «${nombre}»` });

  it("solo las pendientes tienen casilla; al marcar, la barra sustituye a los filtros y la ficha enseña las marcadas", async () => {
    await panelSieteDias();
    expect(screen.getAllByRole("checkbox", { name: /^Marcar «/ })).toHaveLength(3);
    expect(screen.queryByRole("checkbox", { name: "Marcar «Ley de vivienda: topes al alquiler»" })).not.toBeInTheDocument();
    fireEvent.click(casilla("IPC adelantado"));
    const barra = screen.getByRole("toolbar", { name: "Acciones con las alertas marcadas" });
    expect(barra).toHaveTextContent("1 marcada");
    const resumen = screen.getByRole("region", { name: "Alertas marcadas" });
    expect(within(resumen).getByText("IPC adelantado")).toBeInTheDocument();
    // «Quitar» vuelve a los filtros, con lo mismo elegido.
    fireEvent.click(within(barra).getByRole("button", { name: "Quitar" }));
    expect(screen.queryByRole("toolbar", { name: "Acciones con las alertas marcadas" })).not.toBeInTheDocument();
    expect(selector("Periodo").value).toBe("7d");
  });

  it("Mayúsculas + clic marca todas las pendientes entre dos; «Marcar como ruido» las valora y avisa una vez", async () => {
    await panelSieteDias();
    fireEvent.click(casilla("Negociación de los Presupuestos"));
    fireEvent.click(casilla("Selectividad: cambios en la PAU"), { shiftKey: true });
    const barra = screen.getByRole("toolbar", { name: "Acciones con las alertas marcadas" });
    expect(barra).toHaveTextContent("3 marcadas");
    fireEvent.click(within(barra).getByRole("button", { name: "Marcar como ruido" }));
    await waitFor(() => expect(screen.getByText("4 de 8")).toBeInTheDocument());
    expect(vi.mocked(valorar)).toHaveBeenCalledTimes(3);
    [8, 7, 3].forEach((id) => expect(vi.mocked(valorar)).toHaveBeenCalledWith(id, expect.objectContaining({ estado: "ruido" })));
    await waitFor(() => expect(vi.mocked(toast.custom)).toHaveBeenCalledOnce());
    // El aviso: en plural, y «Deshacer» las devuelve todas a pendientes.
    const pintar = vi.mocked(toast.custom).mock.calls[0]![0] as (id: string) => React.ReactElement;
    render(pintar("aviso"));
    expect(screen.getByRole("status")).toHaveTextContent("3 alertas marcadas como ruido");
    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(screen.getByText("7 de 8")).toBeInTheDocument());
    [8, 7, 3].forEach((id) => expect(vi.mocked(valorar)).toHaveBeenCalledWith(id, expect.objectContaining({ estado: "pendiente" })));
  });

  it("teclado: X marca la abierta y R marca como ruido las marcadas", async () => {
    await panelSieteDias();
    const lista = screen.getByRole("listbox", { name: "Alertas" });
    fireEvent.keyDown(lista, { key: "x" });
    fireEvent.keyDown(lista, { key: "ArrowDown" });
    fireEvent.keyDown(lista, { key: "x" });
    expect(screen.getByRole("toolbar", { name: "Acciones con las alertas marcadas" })).toHaveTextContent("2 marcadas");
    expect(screen.queryByRole("button", { name: /útiles/ })).not.toBeInTheDocument();
    fireEvent.keyDown(lista, { key: "r" });
    await waitFor(() => expect(vi.mocked(valorar)).toHaveBeenCalledTimes(2));
    [8, 7].forEach((id) => expect(vi.mocked(valorar)).toHaveBeenCalledWith(id, expect.objectContaining({ estado: "ruido" })));
    // La U ya no hace nada.
    vi.mocked(valorar).mockClear();
    fireEvent.keyDown(lista, { key: "u" });
    expect(vi.mocked(valorar)).not.toHaveBeenCalled();
  });
});

// En el móvil (menos de 1024 px), la ficha se abre a pantalla completa y el botón de atrás vuelve a la lista.
describe("en el móvil", () => {
  const normal = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = ((q: string) => ({
      matches: true, media: q, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    vi.mocked(toast.custom).mockClear();
    vi.mocked(valorar).mockImplementation(async (id, cambios) => ({
      ...crearDemoAlertas().find((a) => a.id === id)!,
      ...cambios,
    }));
  });
  afterEach(() => {
    window.matchMedia = normal;
    window.history.replaceState(null, "", "/");
  });
  const estadoFicha = () => document.querySelector("[data-ficha-movil]")?.getAttribute("data-ficha-movil");
  const ficha = (nombre: string) => screen.getByRole("heading", { level: 2, name: nombre });
  const pulsar = (nombre: string) =>
    fireEvent.click(within(screen.getByRole("listbox", { name: "Alertas" })).getByText(nombre));

  it("al pulsar una alerta, la ficha ocupa la pantalla; ‹ › cambian de alerta y «← Alertas» vuelve a la lista", async () => {
    await panelSieteDias();
    expect(estadoFicha()).toBe("cerrada");
    pulsar("IPC adelantado");
    expect(estadoFicha()).toBe("abierta");
    expect(ficha("IPC adelantado")).toBeInTheDocument();
    expect(window.location.search).toBe("?alerta=7");
    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByText("2 de 7")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Alerta siguiente" }));
    expect(ficha("Ley de vivienda: topes al alquiler")).toBeInTheDocument();
    expect(window.location.search).toBe("?alerta=6");
    // «← Alertas» hace lo mismo que el botón de atrás del móvil: vuelve a la lista.
    fireEvent.click(screen.getByRole("button", { name: "Volver a la lista" }));
    await waitFor(() => expect(estadoFicha()).toBe("cerrada"));
    expect(window.location.search).toBe("");
    expect(document.body.style.overflow).toBe("");
  });

  it("al marcar «Es ruido» vuelve a la lista, con el aviso de «Deshacer»", async () => {
    await panelSieteDias();
    pulsar("IPC adelantado");
    fireEvent.click(screen.getByRole("button", { name: "Es ruido" }));
    await waitFor(() => expect(estadoFicha()).toBe("cerrada"));
    await waitFor(() => expect(screen.getByText("6 de 8")).toBeInTheDocument());
    expect(vi.mocked(toast.custom)).toHaveBeenCalledOnce();
  });

  it("los filtros quedan tras el botón «Filtros», con un resumen al lado", async () => {
    await panelSieteDias();
    const boton = screen.getByRole("button", { name: /^Filtros/ });
    expect(boton).toHaveAttribute("aria-expanded", "false");
    expect(boton).toHaveTextContent("Filtros (1)"); // el periodo ya no es «Hoy»
    expect(screen.getByText("Últimos 7 días · Todos menos ruido · 7 de 8")).toBeInTheDocument();
    fireEvent.click(boton);
    expect(boton).toHaveAttribute("aria-expanded", "true");
  });
});

