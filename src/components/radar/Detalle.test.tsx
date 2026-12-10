import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Detalle } from "./Detalle";
import type { Alerta } from "@/lib/types";

const hace = (min: number) => new Date(Date.now() - min * 60000).toISOString();
const alerta = (o: Partial<Alerta>): Alerta => ({
  id: 1,
  creada_en: hace(25),
  entidad: "Tema",
  contexto: "",
  prioridad: "media",
  x_posicion: null,
  x_desde: null,
  trends_activo: false,
  trends_crecimiento: null,
  wikipedia_visitas: null,
  wikipedia_ratio: null,
  medios_discover: 0,
  medios_lista: [],
  titulares_seo: [],
  angulo: "Pendiente: aún sin IA",
  seccion_sugerida: "Sin sugerir",
  motivo_afinidad: "",
  estado: "pendiente",
  pieza_url: null,
  estado_actualizado_en: null,
  estado_por: null,
  ...o,
});

const YOLANDA = alerta({
  entidad: "Yolanda Díaz",
  prioridad: "alta",
  x_posicion: 4,
  x_desde: hace(32),
  trends_activo: true,
  trends_crecimiento: "20.000+",
  medios_discover: 2,
  medios_lista: ["elpais.com", "elmundo.es"],
  titulares_seo: [
    { medio: "elpais.com", titular: "Yolanda Díaz, a un paso de dirigir la OIT" },
    { medio: "elmundo.es", titular: "La candidatura de Yolanda Díaz suma apoyos" },
  ],
  contexto:
    "Se habla de: «Los sindicatos europeos respaldan a Yolanda Díaz» (Europa Press) · En tendencia en X España (puesto 4 · Política · 12.300 publicaciones) · Fuente: X",
  motivo_afinidad: "Encaja (IA, alto): vicepresidenta del Gobierno; política nacional.",
  seccion_sugerida: "Política",
});

const SUPER = alerta({
  id: 3,
  entidad: "Supervivientes",
  x_posicion: 7,
  x_desde: hace(160),
  medios_discover: 4,
  medios_lista: ["elmundo.es", "20minutos.es", "elconfidencial.com", "huffingtonpost.es"],
  titulares_seo: [
    { medio: "elmundo.es", titular: "La final de Supervivientes marca récord" },
    { medio: "20minutos.es", titular: "Quién ha ganado Supervivientes" },
    { medio: "elconfidencial.com", titular: "Telecinco gana el jueves con la final" },
  ],
  contexto: "En tendencia en X España (puesto 7 · Entretenimiento) · Fuente: X",
  motivo_afinidad: "Encaja (IA, medio): reality de televisión.",
  seccion_sugerida: "Televisión",
});

const nada = () => {};

describe("Detalle (ficha de la alerta)", () => {
  afterEach(cleanup);

  it("cabecera: nombre, etiquetas en palabras y por qué nos interesa, sin la jerga de la IA ni el ángulo", () => {
    const { container } = render(<Detalle a={YOLANDA} onValorar={nada} />);
    expect(screen.getByRole("heading", { level: 2, name: "Yolanda Díaz" })).toBeInTheDocument();
    expect(screen.getByText("2 medios en Discover · vas a tiempo")).toBeInTheDocument();
    expect(screen.getByText("Afinidad editorial: Alta")).toBeInTheDocument();
    expect(screen.getByText(/vicepresidenta del Gobierno/)).toBeInTheDocument();
    expect(screen.getByText("Política")).toBeInTheDocument();
    expect(screen.queryByText(/Encaja \(IA/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Ángulo sugerido|Pendiente: aún sin IA/)).not.toBeInTheDocument();
    // «hace…» a la vista; la fecha completa, al pasar el ratón.
    const hora = container.querySelector("time");
    expect(hora?.textContent).toBe("hace 25 min");
    expect(hora?.getAttribute("title")).toBeTruthy();
    // Cada bloque lleva su icono junto al título (sin datos de autoridad, «Nuestro historial» no sale).
    expect(container.querySelectorAll("section h3 svg")).toHaveLength(2);
  });

  it("cada etiqueta y bloque tiene su ⓘ con una explicación corta (no hay leyenda larga)", async () => {
    render(<Detalle a={YOLANDA} onValorar={nada} />);
    for (const tema of [
      "Medios en Discover",
      "Por qué nos interesa",
      "Por qué ahora",
      "Competencia en Discover",
      "¿Te sirve esta alerta?",
    ]) {
      expect(screen.getByRole("button", { name: `Qué es: ${tema}` })).toBeInTheDocument();
    }
    // Se abre al pulsar; la de los medios enseña la escala con sus colores.
    fireEvent.click(screen.getByRole("button", { name: "Qué es: Medios en Discover" }));
    expect(await screen.findByText("3–5 · justo")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Qué es: ¿Te sirve esta alerta?" }));
    expect(
      await screen.findByText(/Sale de la lista; la verás en Estado › Ruido/),
    ).toBeInTheDocument();
  });

  it("por qué ahora (desplegado): titular y solo las fuentes con señal (las que no tienen no se nombran)", () => {
    render(<Detalle a={YOLANDA} onValorar={nada} />);
    const bloque = screen.getByRole("region", { name: "Por qué ahora" });
    expect(within(bloque).getByText(/Los sindicatos europeos respaldan/)).toBeInTheDocument();
    expect(within(bloque).getByText("(Europa Press)")).toBeInTheDocument();
    expect(
      within(bloque).getByText(/desde .*Política · 12\.300 publicaciones/),
    ).toBeInTheDocument();
    expect(within(bloque).getByText("20.000+")).toBeInTheDocument();
    expect(within(bloque).getByRole("link", { name: /Ver en X/ })).toHaveAttribute(
      "href",
      "https://x.com/search?q=Yolanda%20D%C3%ADaz",
    );
    expect(within(bloque).queryByText(/Sin señal|Wikipedia/)).not.toBeInTheDocument();
    // Desplegado siempre: el único botón es la ⓘ del título, no un pliegue.
    expect(
      within(bloque)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Qué es: Por qué ahora"]);
  });

  it("alerta de Wikipedia: qué es y la frase salen del contexto; nadie en Discover, sin bloque de competencia", () => {
    render(
      <Detalle
        a={alerta({
          entidad: "Marcial Dorado",
          wikipedia_ratio: 6,
          wikipedia_visitas: 19000,
          contexto:
            "Narcotraficante gallego · «Marcial Dorado es un empresario gallego.» · Pico en Wikipedia: 9.000 visitas, ×6 sobre su media de 7 días · Fuente: Wikipedia",
          motivo_afinidad: "Encaja por reglas: «narcotráfico»",
        })}
        onValorar={nada}
      />,
    );
    expect(screen.getByText("Narcotraficante gallego")).toBeInTheDocument();
    expect(screen.getByText("«Marcial Dorado es un empresario gallego.»")).toBeInTheDocument();
    expect(screen.queryByText(/Pico en Wikipedia/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin señal/)).not.toBeInTheDocument();
    expect(screen.getByText("19.000")).toBeInTheDocument();
    expect(screen.getByText("Nadie en Discover aún · vas a tiempo")).toBeInTheDocument();
    // La cabecera ya dice que no hay nadie: el bloque de competencia no sale.
    expect(
      screen.queryByRole("region", { name: "Competencia en Discover" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("(por las reglas de Configuración)")).toBeInTheDocument();
  });

  it("competencia: dos titulares a la vista y el resto plegado, diciendo qué hay dentro", () => {
    render(<Detalle a={SUPER} onValorar={nada} />);
    expect(screen.getByText("4 medios en Discover · justo")).toBeInTheDocument();
    expect(screen.getByText("Afinidad editorial: Media")).toBeInTheDocument();
    const bloque = screen.getByRole("region", { name: "Competencia en Discover" });
    expect(within(bloque).getAllByRole("listitem")).toHaveLength(2);
    const pliegue = within(bloque).getByRole("button", { name: /Ver 2 medios más/ });
    expect(pliegue).toHaveAttribute("aria-expanded", "false");
    expect(pliegue.textContent).toContain("elconfidencial.com, huffingtonpost.es");
    fireEvent.click(pliegue);
    expect(within(bloque).getAllByRole("listitem")).toHaveLength(3);
    expect(within(bloque).getByText("Sin titular todavía: huffingtonpost.es")).toBeInTheDocument();
    fireEvent.click(within(bloque).getByRole("button", { name: "Ver solo los dos primeros" }));
    expect(within(bloque).getAllByRole("listitem")).toHaveLength(2);
  });

  it("sin datos de Discover lo dice en la etiqueta y en la competencia", () => {
    render(
      <Detalle a={alerta({ entidad: "[SIN DISCOVER] Pedri", x_posicion: 2 })} onValorar={nada} />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Pedri" })).toBeInTheDocument();
    expect(screen.getByText("Sin datos de Discover todavía")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Competencia en Discover" }),
    ).not.toBeInTheDocument();
  });

  it("pasadas 24 horas, dice que Discover se midió en las 24 horas siguientes a la alerta", () => {
    render(
      <Detalle
        a={alerta({
          entidad: "maría tardón",
          creada_en: hace(30 * 60),
          medios_discover: 2,
          medios_lista: ["elpais.com", "abc.es"],
        })}
        onValorar={nada}
      />,
    );
    expect(
      screen.getByText("2 medios en Discover en sus primeras 24 h · a tiempo"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/en Discover · vas a tiempo/)).not.toBeInTheDocument();
    expect(screen.getByText(/Medido en las 24 horas siguientes a la alerta/)).toBeInTheDocument();
  });

  it("los botones valoran y «La publicamos» abre el hueco para el enlace solo al pulsarlo", () => {
    const onValorar = vi.fn();
    const { rerender } = render(<Detalle a={YOLANDA} onValorar={onValorar} />);
    expect(screen.getByText("¿Te sirve esta alerta?")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Enlace a nuestra pieza/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar como pendiente" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sí, útil" }));
    expect(onValorar).toHaveBeenLastCalledWith("util");
    fireEvent.click(screen.getByRole("button", { name: "La publicamos" }));
    expect(onValorar).toHaveBeenLastCalledWith("publicada", null);
    rerender(
      <Detalle
        a={{
          ...YOLANDA,
          estado: "publicada",
          estado_actualizado_en: hace(3),
          estado_por: "Equipo",
        }}
        onValorar={onValorar}
      />,
    );
    expect(screen.getByLabelText(/Enlace a nuestra pieza/)).toBeInTheDocument();
    expect(screen.getByText("Valorada hace 3 min por Equipo")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Marcar como pendiente" }));
    expect(onValorar).toHaveBeenLastCalledWith("pendiente");
  });

  it("tras «No, es ruido» pregunta por qué (opcional); pulsar otra vez el mismo motivo lo quita", () => {
    const onMotivo = vi.fn();
    const { rerender } = render(
      <Detalle a={{ ...YOLANDA, estado: "ruido" }} onValorar={nada} onMotivo={onMotivo} />,
    );
    const grupo = screen.getByRole("group", { name: "Por qué es ruido" });
    expect(within(grupo).getAllByRole("button")).toHaveLength(4);
    fireEvent.click(within(grupo).getByRole("button", { name: "No es nuestro tema" }));
    expect(onMotivo).toHaveBeenLastCalledWith("no_es_tema");
    rerender(
      <Detalle
        a={{ ...YOLANDA, estado: "ruido", motivo_ruido: "no_es_tema" }}
        onValorar={nada}
        onMotivo={onMotivo}
      />,
    );
    const pulsado = screen.getByRole("button", { name: "No es nuestro tema" });
    expect(pulsado).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(pulsado);
    expect(onMotivo).toHaveBeenLastCalledWith(null);
    // Quien no es administrador no ve «Añadir a lo que no cubrimos».
    expect(screen.queryByText(/Añadir a lo que no cubrimos/)).not.toBeInTheDocument();
    // Si no es ruido, no se pregunta.
    rerender(<Detalle a={YOLANDA} onValorar={nada} onMotivo={onMotivo} />);
    expect(screen.queryByRole("group", { name: "Por qué es ruido" })).not.toBeInTheDocument();
  });

  it("si no es nuestro tema, el administrador puede añadirlo a lo que no cubrimos", async () => {
    const onNoCubrimos = vi.fn(async () => true);
    const ruido = { ...YOLANDA, estado: "ruido" as const, motivo_ruido: "no_es_tema" as const };
    const { rerender } = render(
      <Detalle a={ruido} onValorar={nada} onMotivo={vi.fn()} esAdmin onNoCubrimos={onNoCubrimos} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Añadir a lo que no cubrimos/ }));
    const seccion = screen.getByRole("region", { name: "Añadir a lo que no cubrimos" });
    expect(within(seccion).getByLabelText("Criterio de lo que no cubrimos")).toHaveValue(
      "No cubrimos temas como «Yolanda Díaz»: explica aquí por qué no nos interesan.",
    );
    fireEvent.click(within(seccion).getByRole("button", { name: "Guardar" }));
    expect(onNoCubrimos).toHaveBeenLastCalledWith(
      "criterio",
      "No cubrimos temas como «Yolanda Díaz»: explica aquí por qué no nos interesan.",
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Añadir a lo que no cubrimos" }),
      ).not.toBeInTheDocument(),
    );
    // Ya añadido: se dice quién y qué, y no se ofrece otra vez.
    rerender(
      <Detalle
        a={{
          ...ruido,
          no_cubrimos: "Temas de prueba",
          no_cubrimos_por: "Audiencias",
          no_cubrimos_en: hace(2),
        }}
        onValorar={nada}
        onMotivo={vi.fn()}
        esAdmin
        onNoCubrimos={onNoCubrimos}
      />,
    );
    expect(screen.getByText(/Añadido a lo que no cubrimos por Audiencias/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Añadir a lo que no cubrimos/ }),
    ).not.toBeInTheDocument();
  });

  it("la opción de nombre avisa de que descarta cualquier noticia futura con ese nombre", () => {
    const onNoCubrimos = vi.fn(async () => true);
    render(
      <Detalle
        a={{ ...YOLANDA, estado: "ruido", motivo_ruido: "no_es_tema" }}
        onValorar={nada}
        onMotivo={vi.fn()}
        esAdmin
        onNoCubrimos={onNoCubrimos}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Añadir a lo que no cubrimos/ }));
    fireEvent.click(screen.getByRole("radio", { name: /No avisar nunca de «Yolanda Díaz»/ }));
    expect(screen.getByText(/descarta también cualquier noticia futura/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onNoCubrimos).toHaveBeenLastCalledWith("nombre", expect.any(String));
  });

  it("sin ninguna fuente con señal no lo anuncia: enseña tal cual el contexto que no reconoce", () => {
    render(<Detalle a={alerta({ contexto: "Aviso manual: revisar portada" })} onValorar={nada} />);
    const bloque = screen.getByRole("region", { name: "Por qué ahora" });
    expect(within(bloque).getByText("Aviso manual: revisar portada")).toBeInTheDocument();
    expect(within(bloque).queryByText(/Sin señal/)).not.toBeInTheDocument();
    expect(within(bloque).queryByRole("list")).not.toBeInTheDocument();
  });

  it("sin señal ni contexto, el bloque «Por qué ahora» no sale", () => {
    render(<Detalle a={alerta({ contexto: "" })} onValorar={nada} />);
    expect(screen.queryByRole("region", { name: "Por qué ahora" })).not.toBeInTheDocument();
  });
});

describe("cronología de «Por qué ahora»", () => {
  afterEach(cleanup);
  it("con X antes de la alerta: tres puntos (entra en X, alerta, ahora) con su hora", () => {
    render(<Detalle a={YOLANDA} onValorar={() => {}} />);
    const c = screen.getByRole("group", { name: "Cronología" });
    expect(within(c).getByText("entra en X")).toBeInTheDocument();
    expect(within(c).getByText("alerta")).toBeInTheDocument();
    expect(within(c).getByText("ahora")).toBeInTheDocument();
  });
  it("sin señal en X no sale", () => {
    render(
      <Detalle
        a={alerta({
          x_posicion: null,
          x_desde: null,
          trends_activo: true,
          trends_crecimiento: "1000+",
        })}
        onValorar={() => {}}
      />,
    );
    expect(screen.queryByRole("group", { name: "Cronología" })).not.toBeInTheDocument();
  });
  it("pasadas las 24 h de seguimiento se quita «ahora»", () => {
    render(
      <Detalle
        a={alerta({ creada_en: hace(60 * 30), x_posicion: 5, x_desde: hace(60 * 31) })}
        onValorar={() => {}}
      />,
    );
    const c = screen.getByRole("group", { name: "Cronología" });
    expect(within(c).queryByText("ahora")).not.toBeInTheDocument();
    expect(within(c).getByText("alerta")).toBeInTheDocument();
  });
});

describe("posible pieza nuestra ya publicada", () => {
  const pieza = { titulo: "Titular nuestro sobre el tema", url: "https://ej.es/pieza_1.html", publicada_en: hace(40) };
  it("sin pieza no sale el bloque", () => {
    render(<Detalle a={alerta({})} onValorar={vi.fn()} />);
    expect(screen.queryByRole("region", { name: "Posible pieza nuestra ya publicada" })).not.toBeInTheDocument();
  });
  it("con pieza enseña titular y enlace, y «Es esta» la confirma como publicada con su enlace", () => {
    const onValorar = vi.fn();
    render(<Detalle a={alerta({})} pieza={pieza} onValorar={onValorar} />);
    const b = screen.getByRole("region", { name: "Posible pieza nuestra ya publicada" });
    expect(within(b).getByText(pieza.titulo)).toBeInTheDocument();
    expect(within(b).getByRole("link", { name: /Ver pieza/ })).toHaveAttribute("href", pieza.url);
    fireEvent.click(within(b).getByRole("button", { name: /Es esta/ }));
    expect(onValorar).toHaveBeenCalledWith("publicada", pieza.url);
  });
  it("si la alerta ya está publicada, no se vuelve a sugerir", () => {
    render(<Detalle a={alerta({ estado: "publicada", pieza_url: "https://ej.es/x" })} pieza={pieza} onValorar={vi.fn()} />);
    expect(screen.queryByRole("region", { name: "Posible pieza nuestra ya publicada" })).not.toBeInTheDocument();
  });
});

describe("llegada cuando ya estamos en Discover", () => {
  const a = alerta({ medios_discover: 7, medios_lista: ["ej.es", "a.com", "b.com", "c.com", "d.com", "e.com", "f.com"] });
  it("con nuestro dominio: «Hemos sido los primeros», sin «tarde», y cuenta los que llegaron después", () => {
    render(<Detalle a={a} propio="ej.es" onValorar={vi.fn()} />);
    expect(screen.getByText(/Hemos sido los primeros en Discover · 6 medios después/)).toBeInTheDocument();
    expect(screen.queryByText(/tarde/)).not.toBeInTheDocument();
  });
  it("sin dominio configurado se comporta como antes", () => {
    render(<Detalle a={a} onValorar={vi.fn()} />);
    expect(screen.getByText(/7 medios en Discover/)).toBeInTheDocument();
    expect(screen.getAllByText(/tarde/).length).toBeGreaterThan(0);
  });
});
