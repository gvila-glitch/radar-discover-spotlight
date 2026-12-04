import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { fechaLarga, hace, horaOFecha } from "@/lib/fechas";
import { enlaceX } from "@/lib/contexto";
import { fuerzaSenal, sugerenciaExcepcion, UMBRAL_FUERTE, type Descarte } from "@/lib/descartes";
import { anadirExcepcion, marcarDescarte } from "@/lib/descartes.functions";
import type { Alerta, Estado } from "@/lib/types";
import type { MotivoRuido } from "@/lib/ruido";
import { Bot, ExternalLink, TrendingUp } from "lucide-react";
import { Detalle, Fuente } from "./Detalle";
import { BloqueFicha, Etiqueta } from "./ui";
import { ContenidoAlerta } from "./ItemAlerta";
import { DesglosePuntos } from "./Puntos";

export type Vista = "alertas" | "descartes" | "todas";

/**
 * «Alertas (12) | Descartes IA (7) | Todas (19)»: pestañas en la cabecera de la caja de la lista (cambian lo que se
 * lista), con la elegida subrayada.
 */
export function SelectorVistas({
  vista,
  onCambio,
  cuentas,
}: {
  vista: Vista;
  onCambio: (v: Vista) => void;
  cuentas: Record<Vista, number | null>;
}) {
  const opciones: { v: Vista; t: string }[] = [
    { v: "alertas", t: "Alertas" },
    { v: "descartes", t: "Descartes IA" },
    { v: "todas", t: "Todas" },
  ];
  return (
    <div role="tablist" aria-label="Qué ver" className="flex flex-wrap px-1 text-sm">
      {opciones.map((o) => (
        <button
          key={o.v}
          type="button"
          role="tab"
          aria-selected={vista === o.v}
          onClick={() => onCambio(o.v)}
          className={cn(
            "-mb-px border-b-2 px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-ring",
            vista === o.v
              ? "border-primary font-semibold text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {o.t} <span className="font-normal tabular-nums">({cuentas[o.v] ?? "…"})</span>
        </button>
      ))}
    </div>
  );
}

/** «● Señal fuerte» (en color: conviene revisarlos primero) o «● Poca señal» (en gris). */
export function SenalTag({ fuerte }: { fuerte: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap text-xs",
        fuerte ? "font-semibold text-warn" : "text-muted-foreground",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-block size-1.5 rounded-full",
          fuerte ? "bg-warn" : "bg-muted-foreground/40",
        )}
      />
      {fuerte ? "Señal fuerte" : "Poca señal"}
    </span>
  );
}

/** Aviso que explica la vista de descartes y qué significa cada color (franja bajo los filtros, dentro de la lista). */
export function AvisoDescartes() {
  return (
    <div className="border-b bg-muted/40 px-3 py-2.5 text-sm">
      <p>
        Temas que la IA dejó fuera por no encajar con la línea editorial o por ser noticia de
        agencia, ordenados por día y por puntos.
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
        <SenalTag fuerte />
        <span>(puesto alto en X, mucho volumen o varias fuentes): revísalos primero. ·</span>
        <SenalTag fuerte={false} />
        <span>: difícilmente habrían llegado a alerta.</span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Marca los que deberían haber pasado. No cuentan en los indicadores ni en el tope diario.
      </p>
    </div>
  );
}

function ContenidoDescarte({ d, gris = false }: { d: Descarte; gris?: boolean }) {
  const senal = [
    d.x_posicion ? `X #${d.x_posicion}` : null,
    d.trends_crecimiento ? `Trends ${d.trends_crecimiento}` : null,
    d.wikipedia_ratio ? `Wikipedia ×${Number(d.wikipedia_ratio).toLocaleString("es-ES")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <span className="w-12 shrink-0 pt-0.5 tabular-nums text-xs text-muted-foreground">
        {horaOFecha(d.creada_en)}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "truncate font-semibold tracking-tight",
            (gris || !d.fuerte) && "text-muted-foreground",
          )}
        >
          {d.tema}
        </div>
        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
          {d.motivo_ia || "Sin motivo"}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
        {gris && <span className="font-medium text-bad">Descartada por la IA</span>}
        <SenalTag fuerte={d.fuerte} />
        <span className="tabular-nums text-muted-foreground">
          {d.puntos} pts{senal ? ` · ${senal}` : ""}
        </span>
        {d.veredicto && <span className="font-medium text-bad">Debería haber pasado</span>}
      </div>
    </>
  );
}

const fila = (on: boolean) =>
  cn(
    "flex w-full cursor-pointer gap-3 px-3 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    on ? "bg-accent shadow-[inset_3px_0_0_var(--primary)]" : "hover:bg-muted",
  );

/** Ficha de un descarte: por qué lo dejó fuera la IA, la señal y la revisión («Debería haber pasado» y la excepción). */
export function FichaDescarte({ d, esAdmin }: { d: Descarte; esAdmin: boolean }) {
  const qc = useQueryClient();
  const marcar = useServerFn(marcarDescarte);
  const excepcion = useServerFn(anadirExcepcion);
  const [nota, setNota] = useState("");
  const [tipo, setTipo] = useState<"criterio" | "nombre">("criterio");
  const [criterio, setCriterio] = useState(() => sugerenciaExcepcion(d.tema, d.nota));
  const [oculto, setOculto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const fuerza = fuerzaSenal({
    creada_en: d.creada_en,
    x_posicion: d.x_posicion,
    x_desde: d.x_desde,
    trends_crecimiento: d.trends_crecimiento,
    wikipedia_ratio: d.wikipedia_ratio,
  });
  const actualizar = (nueva: Descarte) =>
    qc.setQueriesData<Descarte[]>({ queryKey: ["descartes"] }, (l) =>
      l?.map((x) => (x.id === nueva.id ? nueva : x)),
    );
  async function revisar(marcarlo: boolean) {
    setOcupado(true);
    try {
      const nueva = await marcar({ data: { id: d.id, marcar: marcarlo, nota } });
      actualizar(nueva);
      setCriterio(sugerenciaExcepcion(nueva.tema, nueva.nota));
      setNota("");
    } catch {
      toast.error("No se pudo guardar la revisión. Inténtalo de nuevo.");
    } finally {
      setOcupado(false);
    }
  }
  async function guardarExcepcion() {
    setOcupado(true);
    try {
      actualizar(await excepcion({ data: { id: d.id, tipo, texto: criterio } }));
      toast.success("Excepción guardada. Se aplica desde la próxima tanda.");
    } catch (e) {
      toast.error(
        e instanceof Error && e.message.includes("caracteres")
          ? e.message
          : "No se pudo guardar la excepción.",
      );
    } finally {
      setOcupado(false);
    }
  }
  const hayTrends = !!d.trends_crecimiento;
  const conSenal = !!d.x_posicion || hayTrends || !!d.wikipedia_ratio;
  return (
    <article className="break-words border border-caja bg-card" aria-label={`Descarte: ${d.tema}`}>
      <div className="px-6 pt-5 pb-4">
        <time
          dateTime={d.creada_en}
          title={fechaLarga(d.creada_en)}
          className="tabular-nums text-xs text-muted-foreground underline decoration-dotted underline-offset-4"
        >
          {hace(d.creada_en)}
        </time>
        <h2 className="mt-1.5 tracking-tight text-3xl font-semibold leading-tight">{d.tema}</h2>
        {d.contexto && <p className="mt-1 text-muted-foreground">{d.contexto}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Etiqueta punto="bg-bad">Descartada por la IA</Etiqueta>
          <Etiqueta punto={d.fuerte ? "bg-warn" : "bg-muted-foreground/40"}>
            {d.fuerte ? "Señal fuerte" : "Poca señal"} ·
            <DesglosePuntos
              p={fuerza}
              titulo="Fuerza de la señal"
              nota={`Sin contar la línea editorial ni Discover. Señal fuerte: ${UMBRAL_FUERTE} puntos o más.`}
            />
          </Etiqueta>
        </div>
      </div>

      <BloqueFicha titulo="Por qué la IA lo dejó fuera" icono={Bot}>
        <p className="text-sm">
          <b>{d.agencia ? "Noticia de agencia" : "Fuera de línea"}</b>: {d.motivo_ia || "sin motivo"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Sección que sugería: {d.seccion_ia || "—"}
          {d.modelo ? ` · Modelo: ${d.modelo}` : ""}
        </p>
      </BloqueFicha>

      <BloqueFicha titulo="Por qué ahora" icono={TrendingUp}>
        {conSenal ? (
          <ul className="grid grid-cols-[max-content_minmax(0,1fr)_auto] gap-x-3">
            {d.x_posicion ? (
              <Fuente
                nombre="X"
                enlace={
                  <a
                    href={enlaceX(d.tema)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary underline underline-offset-4"
                  >
                    Ver en X <ExternalLink aria-hidden className="size-3" />
                  </a>
                }
              >
                puesto <span className="tabular-nums">{d.x_posicion}</span>
              </Fuente>
            ) : null}
            {hayTrends && (
              <Fuente nombre="Google">
                <span className="tabular-nums">{d.trends_crecimiento}</span> búsquedas
              </Fuente>
            )}
            {d.wikipedia_ratio ? (
              <Fuente nombre="Wikipedia">
                <span className="tabular-nums">×{Number(d.wikipedia_ratio).toLocaleString("es-ES")}</span>{" "}
                sobre su media
              </Fuente>
            ) : null}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Sin señal en X, Google ni Wikipedia.</p>
        )}
      </BloqueFicha>

      <div className="sticky bottom-0 z-10 border-t bg-card px-6 py-3 shadow-[0_-6px_12px_-10px_rgba(0,0,0,0.35)]">
        {!d.veredicto ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-[15px] font-semibold max-lg:basis-full">
                ¿Debería haber pasado?
              </span>
              <Button variant="outline" disabled={ocupado} onClick={() => revisar(true)}>
                Debería haber pasado
              </Button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Si te parece bien descartada, no hace falta hacer nada.
            </p>
            <label className="mt-3 block text-xs text-muted-foreground" htmlFor={`nota-${d.id}`}>
              Nota (opcional): por qué nos interesaba
            </label>
            <Textarea
              id={`nota-${d.id}`}
              className="mt-1"
              rows={2}
              maxLength={500}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Por ejemplo: hay dinero público en juego"
            />
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-primary bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
                Debería haber pasado ✓
              </span>
              {!d.excepcion && (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => revisar(false)}
                  className="text-sm text-primary underline-offset-2 hover:underline"
                >
                  Quitar la marca
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Marcado por {d.veredicto_por || "alguien del equipo"}
              {d.veredicto_en ? ` · ${hace(d.veredicto_en)}` : ""}
              {d.nota ? ` · «${d.nota}»` : ""}
            </p>
            {d.excepcion ? (
              <p className="mt-4 border bg-accent p-3 text-sm">
                Excepción añadida{d.excepcion_por ? ` por ${d.excepcion_por}` : ""}
                {d.excepcion_en ? ` (${hace(d.excepcion_en)})` : ""}:{" "}
                {d.excepcion_tipo === "nombre" ? (
                  <>avisar siempre de «{d.excepcion}»</>
                ) : (
                  <>«{d.excepcion}»</>
                )}
              </p>
            ) : esAdmin && !oculto ? (
              <section className="mt-4 border bg-accent p-4" aria-label="Añadir como excepción">
                <h3 className="text-sm font-semibold">
                  Añadir como excepción{" "}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    (solo administradores)
                  </span>
                </h3>
                <div className="mt-3 space-y-3 text-sm">
                  <label className="flex items-start gap-2">
                    <input
                      type="radio"
                      name={`tipo-${d.id}`}
                      checked={tipo === "criterio"}
                      onChange={() => setTipo("criterio")}
                      className="mt-1"
                    />
                    <span>
                      <span className="font-medium">Añadir un criterio a las excepciones</span>{" "}
                      <span className="text-xs text-muted-foreground">
                        (recomendado: sirve también para casos parecidos)
                      </span>
                    </span>
                  </label>
                  {tipo === "criterio" && (
                    <Textarea
                      className="bg-card"
                      rows={2}
                      maxLength={300}
                      value={criterio}
                      onChange={(e) => setCriterio(e.target.value)}
                      aria-label="Criterio de la excepción"
                    />
                  )}
                  <label className="flex items-start gap-2">
                    <input
                      type="radio"
                      name={`tipo-${d.id}`}
                      checked={tipo === "nombre"}
                      onChange={() => setTipo("nombre")}
                      className="mt-1"
                    />
                    <span>
                      <span className="font-medium">Avisar siempre de «{d.tema}»</span>{" "}
                      <span className="text-xs text-muted-foreground">
                        (regla de «sí»: solo este nombre)
                      </span>
                    </span>
                  </label>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Button size="sm" disabled={ocupado} onClick={guardarExcepcion}>
                    Guardar excepción
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setOculto(true)}>
                    Ahora no
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    Se aplica desde la próxima tanda; queda registrado quién la añadió.
                  </span>
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </article>
  );
}

function EstadoLista({
  cargando,
  error,
  vacio,
  texto,
}: {
  cargando: boolean;
  error: boolean;
  vacio: boolean;
  texto: string;
}) {
  if (error)
    return (
      <p role="alert" className="p-4 text-sm text-destructive">
        No se pudieron cargar los descartes. Inténtalo de nuevo.
      </p>
    );
  if (cargando) return <p className="p-4 text-sm text-muted-foreground">Cargando…</p>;
  if (vacio) return <p className="p-4 text-sm text-muted-foreground">{texto}</p>;
  return null;
}

/**
 * Vista «Descartes IA»: lista a la izquierda y ficha a la derecha. `cabecera` (pestañas y filtros) va dentro de la caja
 * de la lista, arriba, igual que en «Alertas».
 */
export function VistaDescartes({
  descartes,
  cargando,
  error,
  esAdmin,
  cabecera,
}: {
  descartes: Descarte[];
  cargando: boolean;
  error: boolean;
  esAdmin: boolean;
  cabecera?: ReactNode;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const actual = descartes.find((d) => d.id === sel) ?? descartes[0];
  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,9fr)_minmax(0,11fr)]">
      <div className="min-w-0 self-start border border-caja bg-card">
        {cabecera}
        <AvisoDescartes />
        <EstadoLista
          cargando={cargando}
          error={error}
          vacio={!descartes.length}
          texto="No hay descartes con estos filtros."
        />
        {!cargando && !error && descartes.length > 0 && (
          <ul aria-label="Descartes" className="divide-y">
            {descartes.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  aria-pressed={d.id === actual?.id}
                  onClick={() => setSel(d.id)}
                  className={fila(d.id === actual?.id)}
                >
                  <ContenidoDescarte d={d} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="min-w-0">
        {actual ? <FichaDescarte key={actual.id} d={actual} esAdmin={esAdmin} /> : null}
      </div>
    </div>
  );
}

/** Vista «Todas»: alertas y descartes mezclados por hora; cada uno abre su ficha. */
export function VistaTodas({
  alertas,
  descartes,
  esAdmin,
  onValorar,
  onMotivo,
  onNoCubrimos,
  cabecera,
}: {
  alertas: Alerta[];
  descartes: Descarte[];
  esAdmin: boolean;
  onValorar: (a: Alerta, e: Estado, url?: string | null) => void;
  onMotivo?: (a: Alerta, motivo: MotivoRuido | null) => void;
  onNoCubrimos?: (a: Alerta, tipo: "criterio" | "nombre", texto: string) => Promise<boolean>;
  /** Pestañas y filtros, dentro de la caja de la lista. */
  cabecera?: ReactNode;
}) {
  type Item = { k: string; ms: number } & (
    { tipo: "alerta"; a: Alerta } | { tipo: "descarte"; d: Descarte }
  );
  const items: Item[] = [
    ...alertas.map((a) => ({
      k: `a${a.id}`,
      ms: Date.parse(a.creada_en),
      tipo: "alerta" as const,
      a,
    })),
    ...descartes.map((d) => ({
      k: `d${d.id}`,
      ms: Date.parse(d.creada_en),
      tipo: "descarte" as const,
      d,
    })),
  ].sort((x, y) => y.ms - x.ms);
  const [sel, setSel] = useState<string | null>(null);
  const actual = items.find((i) => i.k === sel) ?? items[0];
  return (
    <>
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,9fr)_minmax(0,11fr)]">
        <div className="min-w-0 self-start border border-caja bg-card">
          {cabecera}
          <p className="border-b px-3 py-2 text-xs text-muted-foreground">
            Alertas y descartes de la IA, por hora.
          </p>
          {!items.length ? (
            <p className="p-4 text-sm text-muted-foreground">No hay nada con estos filtros.</p>
          ) : (
            <ul aria-label="Alertas y descartes" className="divide-y">
              {items.map((i) => (
                <li key={i.k}>
                  <button
                    type="button"
                    aria-pressed={i.k === actual?.k}
                    onClick={() => setSel(i.k)}
                    className={fila(i.k === actual?.k)}
                  >
                    {i.tipo === "alerta" ? (
                      <ContenidoAlerta a={i.a} />
                    ) : (
                      <ContenidoDescarte d={i.d} gris />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          {actual?.tipo === "alerta" ? (
            <Detalle
              a={actual.a}
              onValorar={(e, u) => onValorar(actual.a, e, u)}
              esAdmin={esAdmin}
              onMotivo={onMotivo && ((m) => onMotivo(actual.a, m))}
              onNoCubrimos={onNoCubrimos && ((t, x) => onNoCubrimos(actual.a, t, x))}
            />
          ) : actual?.tipo === "descarte" ? (
            <FichaDescarte key={actual.d.id} d={actual.d} esAdmin={esAdmin} />
          ) : null}
        </div>
      </div>
    </>
  );
}
