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

  it("cabecera: nombre, qué ha pasado, etiquetas en palabras y por qué nos interesa, sin la jerga de la IA ni el ángulo", () => {
    const { container } = render(<Detalle a={YOLANDA} onValorar={nada} />);
    expect(screen.getByRole("heading", { level: 2, name: "Yolanda Díaz" })).toBeInTheDocument();
    // «Qué ha pasado» (la noticia que lo mueve) va en la cabecera, no en «Por qué ahora».
    const gancho = screen.getByLabelText("Qué ha pasado");
    expect(gancho).toHaveTextContent("Los sindicatos europeos respaldan a Yolanda Díaz");
    expect(gancho).toHaveTextContent("(Europa Press)");
    expect(screen.getByText("2 medios en Discover · vas a tiempo")).toBeInTheDocument();
    // Afinidad sin «Alta/Media» (esa escala es de la prioridad y la autoridad); la prioridad, sin puntos a la vista.
    expect(screen.getByText("Encaja con nuestra línea")).toBeInTheDocument();
    expect(screen.queryByText(/Afinidad editorial/)).not.toBeInTheDocument();
    expect(screen.getByText(/Prioridad alta/)).toBeInTheDocument();
    expect(screen.queryByText(/\d+ puntos/)).not.toBeInTheDocument();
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
      await screen.findByText(/Sale de la lista; la verás en Más filtros › Estado › Ruido/),
    ).toBeInTheDocument();
  });

  it("por qué ahora: una línea con las fuentes que suben y el detalle (con «Ver en X») a un clic", () => {
    render(<Detalle a={YOLANDA} onValorar={nada} />);
    const bloque = screen.getByRole("region", { name: "Por qué ahora" });
    expect(within(bloque).getByText(/^Sube en/)).toHaveTextContent(/^Sube en X \(4\.º desde las \d\d:\d\d\) y Google \(20\.000\+ búsquedas\)$/);
    expect(within(bloque).queryByText(/Los sindicatos europeos/)).not.toBeInTheDocument();
    expect(within(bloque).queryByRole("link", { name: /Ver en X/ })).not.toBeInTheDocument();
    fireEvent.click(within(bloque).getByRole("button", { name: /Ver el detalle/ }));
    expect(within(bloque).getByText(/desde .*Política · 12\.300 publicaciones/)).toBeInTheDocument();
    expect(within(bloque).getByRole("link", { name: /Ver en X/ })).toHaveAttribute("href", "https://x.com/search?q=Yolanda%20D%C3%ADaz");
    expect(within(bloque).queryByText(/Sin señal|Wikipedia/)).not.toBeInTheDocument();
  });

  it("prioridad media: la ⓘ dice por qué no es alta, con los puntos dentro", async () => {
    render(<Detalle a={alerta({ x_posicion: 2, trends_activo: true, trends_crecimiento: "50.000+", medios_discover: 4, medios_lista: ["a.es", "b.es", "c.es", "d.es"] })} onValorar={nada} />);
    fireEvent.click(screen.getByRole("button", { name: /puntos: ver el desglose/ }));
    expect(await screen.findByText("Por qué es prioridad media")).toBeInTheDocument();
    expect(screen.getByText("Ya hay 4 medios en Discover.")).toBeInTheDocument();
  });

  it("alerta de Wikipedia: quién es (la frase, en una línea); nadie en Discover, sin bloque de competencia", () => {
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
    // Con frase de Wikipedia, solo la frase (sin comillas); la descripción corta ya no se repite.
    expect(screen.getByText("Marcial Dorado es un empresario gallego.")).toBeInTheDocument();
    expect(screen.queryByText("Narcotraficante gallego")).not.toBeInTheDocument();
    expect(screen.queryByText(/Pico en Wikipedia/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin señal/)).not.toBeInTheDocument();
    // En la línea resumen, el salto sobre su media; las visitas exactas, en el detalle.
    expect(screen.getByText(/^Sube en/)).toHaveTextContent("Sube en Wikipedia (×6 sobre su media)");
    expect(screen.getByText("Nadie en Discover aún · vas a tiempo")).toBeInTheDocument();
    // La cabecera ya dice que no hay nadie: el bloque de competencia no sale.
    expect(
      screen.queryByRole("region", { name: "Competencia en Discover" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("(por las reglas de Configuración)")).toBeInTheDocument();
    expect(screen.getByText("Encaja con nuestra línea")).toBeInTheDocument();
  });

  it("competencia: medios por orden de entrada con su puesto; los dos primeros a la vista y el resto plegado", () => {
    render(<Detalle a={SUPER} onValorar={nada} />);
    expect(screen.getByText("4 medios en Discover · justo")).toBeInTheDocument();
    expect(screen.getByText("Encaja según el enfoque")).toBeInTheDocument();
    const bloque = screen.getByRole("region", { name: "Competencia en Discover" });
    const filas = () => within(bloque).getAllByRole("listitem").map((li) => li.textContent);
    expect(filas()).toEqual(["1.ºelmundo.esLa final de Supervivientes marca récord", "2.º20minutos.esQuién ha ganado Supervivientes"]);
    const pliegue = within(bloque).getByRole("button", { name: /Ver 2 medios más/ });
    expect(pliegue).toHaveAttribute("aria-expanded", "false");
    expect(pliegue.textContent).toContain("elconfidencial.com, huffingtonpost.es");
    fireEvent.click(pliegue);
    expect(filas()).toHaveLength(4);
    // Sin titular guardado: solo el nombre del medio.
    expect(filas()[3]).toBe("4.ºhuffingtonpost.es");
    fireEvent.click(within(bloque).getByRole("button", { name: "Ver solo los primeros" }));
    expect(filas()).toHaveLength(2);
  });

  it("sin noticia guardada, «Qué ha pasado» usa el último titular de un medio en Discover", () => {
    render(<Detalle a={SUPER} onValorar={nada} />);
    expect(screen.getByLabelText("Qué ha pasado")).toHaveTextContent("La final de Supervivientes marca récord (elmundo.es)");
  });

  it("sin noticia ni medios en Discover, no sale «Qué ha pasado»", () => {
    render(<Detalle a={alerta({ contexto: "En tendencia en X España (puesto 4) · Fuente: X", x_posicion: 4 })} onValorar={nada} />);
    expect(screen.queryByLabelText("Qué ha pasado")).not.toBeInTheDocument();
  });

  it("sin ningún contexto, busca quién es en Wikipedia al abrir la ficha", async () => {
    const buscar = vi.fn(async () => ({ descripcion: "Músico español", frase: "Roberto Iniesta fue un cantante." }));
    render(<Detalle a={alerta({ entidad: "Roberto Iniesta", contexto: "En tendencia en X España (puesto 4) · Fuente: X", x_posicion: 4 })} onValorar={nada} buscarQuienEs={buscar} />);
    expect(await screen.findByText("Roberto Iniesta fue un cantante.")).toBeInTheDocument();
    expect(buscar).toHaveBeenCalledWith("Roberto Iniesta");
  });

  it("si ya tiene contexto, no pregunta a Wikipedia", () => {
    const buscar = vi.fn(async () => null);
    render(<Detalle a={YOLANDA} onValorar={nada} buscarQuienEs={buscar} />);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("competencia: si estamos, nuestra fila dice «Nosotros», va destacada y siempre a la vista", () => {
    const a = alerta({
      medios_discover: 4,
      medios_lista: ["elpais.com", "20minutos.es", "abc.es", "ej.es"],
      titulares_seo: [{ medio: "ej.es", titular: "Nuestro titular" }],
    });
    render(<Detalle a={a} propio="ej.es" onValorar={nada} />);
    const bloque = screen.getByRole("region", { name: "Competencia en Discover" });
    const filas = within(bloque).getAllByRole("listitem");
    expect(filas.map((li) => li.textContent)).toEqual(["1.ºelpais.com", "2.º20minutos.es", "4.ºNosotrosNuestro titular"]);
    expect(filas[2]).toHaveAttribute("aria-current", "true");
    expect(within(bloque).getByRole("button", { name: /Ver 1 medio más/ }).textContent).toContain("abc.es");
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

describe("posible pieza nuestra ya publicada", () => {
  const pieza = { titulo: "Titular nuestro sobre el tema", url: "https://ej.es/pieza_1.html", publicada_en: hace(40) };
  it("sin pieza no sale el bloque", () => {
    render(<Detalle a={alerta({})} onValorar={vi.fn()} />);
    expect(screen.queryByRole("region", { name: "Posible pieza nuestra ya publicada" })).not.toBeInTheDocument();
  });
  it("con pieza, el titular es el enlace (sin «Ver pieza»), y «Es esta» la confirma como publicada con su enlace", () => {
    const onValorar = vi.fn();
    render(<Detalle a={alerta({})} pieza={pieza} onValorar={onValorar} />);
    const b = screen.getByRole("region", { name: "Posible pieza nuestra ya publicada" });
    expect(within(b).getByRole("link", { name: pieza.titulo })).toHaveAttribute("href", pieza.url);
    expect(within(b).queryByText(/Ver pieza/)).not.toBeInTheDocument();
    // El aviso «puede no ser la que buscas» va en la ⓘ del título, no a la vista.
    expect(within(b).queryByText(/puede no ser la que buscas/)).not.toBeInTheDocument();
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
