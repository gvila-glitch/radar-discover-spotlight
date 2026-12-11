import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink, FileCheck, Newspaper, TrendingUp } from "lucide-react";
import type { PiezaPublicada } from "@/lib/piezas";
import type { ResumenWikipedia } from "@/lib/contexto";
import { cn } from "@/lib/utils";
import type { Alerta, Estado } from "@/lib/types";
import { fechaLarga, hace, hora24, esHoy } from "@/lib/fechas";
import { llegadaAlerta } from "@/lib/llegadaNuestra";
import { HORAS_SEGUIMIENTO, nombreVisible, seguimientoCerrado, sinDatosDiscover } from "@/lib/metricas";
import { BloqueFicha, ENLACE_SUAVE, Etiqueta, Pliegue } from "./ui";
import { puntuarAlerta, UMBRAL_ALTA } from "@/lib/prioridad";
import { DesglosePuntos } from "./Puntos";
import { InfoAyuda } from "./InfoAyuda";
import { AYUDA_COMPETENCIA, AYUDA_INTERESA, AYUDA_PIEZA_SUGERIDA, AYUDA_POR_QUE_AHORA, AyudaMedios, AyudaValoracion } from "./textosAyuda";
import { BloqueAutoridad, EtiquetaAutoridad } from "./Autoridad";
import { dominioDe } from "@/lib/discoverMap";
import { enlaceX, leerContexto } from "@/lib/contexto";
import { MOTIVOS_RUIDO, sugerenciaNoCubrimos, type MotivoRuido } from "@/lib/ruido";

// Ficha de una alerta. Arriba, la cabecera: nombre, quién es (una línea de Wikipedia), qué ha pasado (la noticia que lo
// mueve), por qué nos interesa (afinidad) y las etiquetas con los datos. Debajo, «Por qué ahora», la competencia y nuestras piezas, con lo largo plegado; al pie,
// los botones de valoración, siempre a la vista. Los titulares que se pueden abrir van con ENLACE_SUAVE, sin iconos.
const LLEGADA_TEXTO = { ok: "vas a tiempo", warn: "justo", bad: "tarde" } as const;
// Pasadas las 24 h de seguimiento, la llegada es historia: sin «vas».
const LLEGADA_PASADA = { ok: "a tiempo", warn: "justo", bad: "tarde" } as const;
const LLEGADA_PUNTO = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad" } as const;
const GRIS = "bg-muted-foreground/40";

/** Presenta la afinidad con vocabulario editorial; conserva el motivo original y los valores almacenados. */
function motivoLegible(m: string): ReactNode {
  const ia = /^Encaja \(IA, (alto|medio)\):\s*([\s\S]*)$/.exec(m);
  // Sin «Alta/Media»: así no se confunde con la prioridad ni con la autoridad, que sí usan esa escala.
  if (ia) return <><b>{ia[1] === "alto" ? "Encaja con nuestra línea" : "Encaja según el enfoque"}</b> · {ia[2]}</>;
  const reglas = /^Encaja por reglas:\s*([\s\S]*)$/.exec(m);
  if (reglas) return <><b>Encaja con nuestra línea</b> <span className="text-muted-foreground">(por las reglas de Configuración)</span>: {reglas[1]}</>;
  return m;
}

export function Detalle({ a, onValorar, esAdmin = false, onMotivo, onNoCubrimos, pieza = null, propio = null, buscarQuienEs }: {
  a: Alerta; onValorar: (estado: Estado, pieza_url?: string | null) => void;
  /** Si la alerta no trae ni noticia ni descripción, busca quién es en Wikipedia al abrir la ficha (no se guarda). */
  buscarQuienEs?: (entidad: string) => Promise<ResumenWikipedia | null>;
  /** Posible pieza nuestra ya publicada sobre este tema (del sitemap propio). Solo se sugiere; confirmarla es pulsar «Es esta». */
  pieza?: PiezaPublicada | null;
  /** Nuestro dominio: si ya estamos entre los medios en Discover, la llegada cuenta nuestro puesto. */
  propio?: string | null;
  /** Para «Añadir a lo que no cubrimos», solo administradores. */
  esAdmin?: boolean;
  /** Motivo del ruido; sin esta función no se pregunta. */
  onMotivo?: ((motivo: MotivoRuido | null) => void) | undefined;
  onNoCubrimos?: ((tipo: "criterio" | "nombre", texto: string) => Promise<boolean>) | undefined;
}) {
  const [editUrl, setEditUrl] = useState(false);
  const [url, setUrl] = useState("");
  const urlValida = url === "" || /^https:\/\/\S+$/.test(url);
  useEffect(() => { setEditUrl(false); setUrl(a.pieza_url ?? ""); }, [a.id, a.pieza_url]);

  const c = leerContexto(a);
  const puntos = puntuarAlerta(a);
  // «Qué ha pasado»: la noticia que guardó la alerta; si no tiene, el último titular de un medio en Discover.
  const gancho = c.seHabla ?? (a.titulares_seo[0] ? { titular: a.titulares_seo[0].titular, medio: a.titulares_seo[0].medio } : null);
  // Sin noticia, sin titulares en Discover y sin descripción: se pregunta a Wikipedia al abrirla.
  const faltaContexto = !gancho && !c.queEs && !c.frase;
  const [wiki, setWiki] = useState<{ id: number; r: ResumenWikipedia } | null>(null);
  useEffect(() => {
    if (!faltaContexto || !buscarQuienEs) return;
    let vigente = true;
    buscarQuienEs(a.entidad).then((r) => { if (vigente && r) setWiki({ id: a.id, r }); }).catch(() => {});
    return () => { vigente = false; };
  }, [a.id, a.entidad, faltaContexto, buscarQuienEs]);
  const deWiki = wiki?.id === a.id ? wiki.r : null;
  const quienEs = c.frase ?? c.queEs ?? deWiki?.frase ?? deWiki?.descripcion ?? null;
  const l = llegadaAlerta(a, propio);
  const hayTrends = a.trends_activo && !!a.trends_crecimiento;
  // Solo se enseñan las fuentes con señal: las que no tienen no se nombran.
  const conSenal = !!a.x_posicion || hayTrends || !!a.wikipedia_ratio;
  // Competencia: el bloque solo sale si algún medio está ya en Discover (si no, la cabecera ya dice «Nadie en Discover aún»).
  const hayCompetencia = !sinDatosDiscover(a) && a.medios_discover > 0;
  const seccion = a.seccion_sugerida && a.seccion_sugerida !== "Sin sugerir" ? a.seccion_sugerida : null;
  const cerrado = seguimientoCerrado(a.creada_en);
  const medios = a.medios_discover === 0 ? "Nadie" : `${a.medios_discover} ${a.medios_discover === 1 ? "medio" : "medios"}`;
  const ayudaMedios = <InfoAyuda tema="Medios en Discover"><AyudaMedios /></InfoAyuda>;

  // En el móvil, los tres botones del mismo ancho en una fila, fáciles de pulsar con el dedo.
  const btn = (estado: Estado, label: string, onClick?: () => void) => (
    <button aria-pressed={a.estado === estado} onClick={onClick ?? (() => onValorar(estado))}
      className={cn("rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring max-lg:flex-1 max-lg:basis-0 max-lg:whitespace-nowrap max-lg:px-2 max-lg:py-2",
        a.estado === estado ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
      {label}
    </button>
  );

  return (
    <article className="break-words border border-caja bg-card" aria-label={`Detalle: ${a.entidad}`}>
      <div className="px-6 pt-5 pb-4">
        <time dateTime={a.creada_en} title={fechaLarga(a.creada_en)} className="tabular-nums text-xs text-muted-foreground underline decoration-dotted underline-offset-4">{hace(a.creada_en)}</time>
        <h2 className="mt-1.5 tracking-tight text-3xl font-semibold leading-tight">{nombreVisible(a.entidad)}</h2>
        {quienEs && <QuienEs key={a.id} texto={quienEs} />}
        {gancho && (
          <p aria-label="Qué ha pasado" className="mt-3 border-l-[3px] border-caja bg-muted px-3 py-2 text-[15px]">
            <span className="block text-xs font-semibold uppercase leading-snug tracking-wide text-muted-foreground">Qué ha pasado</span>
            {gancho.titular}{gancho.medio && <span className="text-sm text-muted-foreground"> ({gancho.medio})</span>}
          </p>
        )}
        {(a.motivo_afinidad || seccion) && (
          <p className="mt-3 text-sm">
            {motivoLegible(a.motivo_afinidad)}
            {seccion && <>{a.motivo_afinidad && <span className="text-muted-foreground"> · </span>}<span className="text-muted-foreground">Sección sugerida:</span> <span className="font-medium">{seccion}</span></>}
            <InfoAyuda tema="Por qué nos interesa" className="ml-1.5 align-[-2px]">{AYUDA_INTERESA}</InfoAyuda>
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Etiqueta punto={a.prioridad === "alta" ? "bg-primary" : GRIS}>
            Prioridad {a.prioridad}
            <DesglosePuntos soloIcono p={puntos} titulo={`Por qué es prioridad ${a.prioridad}`}
              nota={<>{a.prioridad === "media" && puntos.porQueMedia.length > 0 && <span className="mb-1 block text-foreground">{puntos.porQueMedia.join(" ")}</span>}Para ser alta: {UMBRAL_ALTA} puntos o más, que encaje con la línea o venga de 2 fuentes, y como mucho 2 medios en Discover.</>} />
          </Etiqueta>
          {sinDatosDiscover(a)
            ? <Etiqueta punto={GRIS}>Sin datos de Discover todavía {ayudaMedios}</Etiqueta>
            : l.nuestra
              ? <Etiqueta punto={LLEGADA_PUNTO[l.nivel]}>{l.antes === 0 ? "Hemos sido los primeros en Discover" : `Entramos los ${l.puesto}.º en Discover`}{l.despues > 0 ? ` · ${l.despues} ${l.despues === 1 ? "medio" : "medios"} después` : ""} {ayudaMedios}</Etiqueta>
            : cerrado
              ? <Etiqueta punto={LLEGADA_PUNTO[l.nivel]}>{medios} en Discover en sus primeras {HORAS_SEGUIMIENTO} h · {LLEGADA_PASADA[l.nivel]} {ayudaMedios}</Etiqueta>
              : <Etiqueta punto={LLEGADA_PUNTO[l.nivel]}>{a.medios_discover === 0 ? "Nadie en Discover aún" : `${medios} en Discover`} · {LLEGADA_TEXTO[l.nivel]} {ayudaMedios}</Etiqueta>}
          <EtiquetaAutoridad entidad={a.entidad} />
        </div>
      </div>

      {pieza && a.estado !== "publicada" && (
        <BloqueFicha titulo="Posible pieza nuestra ya publicada" icono={FileCheck} derecha={hace(pieza.publicada_en)} ayuda={AYUDA_PIEZA_SUGERIDA}>
          <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
            <a href={pieza.url} target="_blank" rel="noopener noreferrer" title="Abrir la pieza en otra pestaña" className={cn("min-w-0 flex-1 text-sm", ENLACE_SUAVE)}>{pieza.titulo}</a>
            <button type="button" onClick={() => onValorar("publicada", pieza.url)}
              className="shrink-0 rounded-md border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
              Es esta: «La publicamos»
            </button>
          </div>
        </BloqueFicha>
      )}

      {(c.resto || conSenal) && <BloqueFicha titulo="Por qué ahora" icono={TrendingUp} ayuda={AYUDA_POR_QUE_AHORA}>
        {c.resto && !conSenal && <p className="text-sm text-muted-foreground">{c.resto}</p>}
        {conSenal && <PorQueAhora key={a.id} a={a} c={c} />}
      </BloqueFicha>}

      {hayCompetencia && <BloqueFicha titulo="Competencia en Discover" icono={Newspaper} ayuda={AYUDA_COMPETENCIA}>
        <Competencia key={a.id} a={a} propio={propio} />
        {cerrado && <p className="mt-2 text-xs text-muted-foreground">Medido en las {HORAS_SEGUIMIENTO} horas siguientes a la alerta, hasta el {fechaLarga(new Date(Date.parse(a.creada_en) + HORAS_SEGUIMIENTO * 3_600_000).toISOString())}. Si ha vuelto a Discover, lo verás en «Discover ahora».</p>}
      </BloqueFicha>}

      <BloqueAutoridad key={a.id} entidad={a.entidad} />

      <div className="sticky bottom-0 z-10 border-t bg-card px-6 py-3 shadow-[0_-6px_12px_-10px_rgba(0,0,0,0.35)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto inline-flex items-center gap-1.5 text-[15px] font-semibold max-lg:basis-full">¿Te sirve esta alerta?<InfoAyuda tema="¿Te sirve esta alerta?"><AyudaValoracion /></InfoAyuda></span>
          {btn("util", "Sí, útil")}
          {btn("ruido", "No, es ruido")}
          {btn("publicada", "La publicamos", () => { onValorar("publicada", a.estado === "publicada" ? a.pieza_url : null); setEditUrl(true); })}
        </div>
        {a.estado === "ruido" && onMotivo && <SeccionRuido key={a.id} a={a} esAdmin={esAdmin} onMotivo={onMotivo} onNoCubrimos={onNoCubrimos} />}
        {a.estado === "publicada" && editUrl && (
          <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!urlValida) return; onValorar("publicada", url || null); setEditUrl(false); }}>
            <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm">
              Enlace a nuestra pieza (opcional)
              <input autoFocus type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://"
                aria-invalid={!urlValida} className="rounded-md border border-input bg-background px-3 py-1.5 tabular-nums text-sm focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-destructive" />
            </label>
            <button type="submit" disabled={!urlValida} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50">Guardar</button>
            <button type="button" onClick={() => setEditUrl(false)} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">Cancelar</button>
            {!urlValida && <p className="w-full text-xs text-destructive">El enlace debe empezar por https://</p>}
          </form>
        )}
        {a.estado === "publicada" && !editUrl && (
          <p className="mt-3 text-sm">
            {a.pieza_url ? <a href={a.pieza_url} target="_blank" rel="noreferrer" className="tabular-nums text-primary underline">{a.pieza_url}</a> : <span className="text-muted-foreground">Sin enlace a la pieza.</span>}
            {" "}<button onClick={() => setEditUrl(true)} className="text-primary hover:underline">{a.pieza_url ? "Editar" : "Añadir enlace"}</button>
          </p>
        )}
        {a.estado !== "pendiente" && (
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {a.estado_actualizado_en && <span>Valorada {hace(a.estado_actualizado_en)} por {a.estado_por}</span>}
            <button onClick={() => onValorar("pendiente")} className="text-primary underline-offset-2 hover:underline">Marcar como pendiente</button>
          </p>
        )}
      </div>
    </article>
  );
}

/** Medios que ya están en Discover: los dos primeros titulares a la vista y el resto plegado. */
/**
 * Tras «No, es ruido»: por qué (opcional, un clic) y, si no es nuestro tema, «Añadir a lo que no cubrimos» para los
 * administradores (lo simétrico de «Añadir como excepción» en los descartes).
 */
function SeccionRuido({ a, esAdmin, onMotivo, onNoCubrimos }: {
  a: Alerta; esAdmin: boolean; onMotivo: (motivo: MotivoRuido | null) => void;
  onNoCubrimos?: ((tipo: "criterio" | "nombre", texto: string) => Promise<boolean>) | undefined;
}) {
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<"criterio" | "nombre">("criterio");
  const [texto, setTexto] = useState(() => sugerenciaNoCubrimos(nombreVisible(a.entidad)));
  const [ocupado, setOcupado] = useState(false);
  async function guardar() {
    if (!onNoCubrimos) return;
    setOcupado(true);
    try { if (await onNoCubrimos(tipo, texto)) setAbierto(false); } finally { setOcupado(false); }
  }
  return (
    <div className="mt-3">
      <div role="group" aria-label="Por qué es ruido" className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">¿Por qué? (opcional)</span>
        {MOTIVOS_RUIDO.map((m) => (
          <button key={m.id} type="button" aria-pressed={a.motivo_ruido === m.id} onClick={() => onMotivo(a.motivo_ruido === m.id ? null : m.id)}
            className={cn("rounded-full border px-2.5 py-1 focus-visible:outline-2 focus-visible:outline-ring", a.motivo_ruido === m.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
            {m.label}
          </button>
        ))}
      </div>
      {a.motivo_ruido === "no_es_tema" && (a.no_cubrimos ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Añadido a lo que no cubrimos{a.no_cubrimos_por ? ` por ${a.no_cubrimos_por}` : ""}{a.no_cubrimos_en ? ` (${hace(a.no_cubrimos_en)})` : ""}: «{a.no_cubrimos}»
        </p>
      ) : esAdmin && onNoCubrimos ? (abierto ? (
        <section aria-label="Añadir a lo que no cubrimos" className="mt-3 border bg-accent p-3 text-sm">
          <h4 className="font-semibold">Añadir a lo que no cubrimos <span className="ml-1 text-xs font-normal text-muted-foreground">(solo administradores)</span></h4>
          <div className="mt-2 space-y-2">
            <label className="flex items-start gap-2">
              <input type="radio" name={`no-${a.id}`} checked={tipo === "criterio"} onChange={() => setTipo("criterio")} className="mt-1" />
              <span><span className="font-medium">Añadir un criterio para la IA</span> <span className="text-xs text-muted-foreground">(recomendado: lo aplica también a casos parecidos)</span></span>
            </label>
            {tipo === "criterio" && (
              <textarea rows={2} maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Criterio de lo que no cubrimos"
                className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
            )}
            <label className="flex items-start gap-2">
              <input type="radio" name={`no-${a.id}`} checked={tipo === "nombre"} onChange={() => setTipo("nombre")} className="mt-1" />
              <span><span className="font-medium">No avisar nunca de «{nombreVisible(a.entidad)}»</span> <span className="text-xs text-muted-foreground">(regla de «no»: descarta también cualquier noticia futura con este nombre)</span></span>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" disabled={ocupado} onClick={guardar} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50">Guardar</button>
            <button type="button" onClick={() => setAbierto(false)} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">Ahora no</button>
            <span className="text-xs text-muted-foreground">Se aplica desde la próxima tanda; queda registrado quién lo añadió.</span>
          </div>
        </section>
      ) : (
        <button type="button" onClick={() => setAbierto(true)} className="mt-2 text-xs text-primary underline-offset-2 hover:underline">
          Añadir a lo que no cubrimos (solo administradores)
        </button>
      )) : null)}
    </div>
  );
}

/**
 * Medios en Discover por orden de entrada (así viene `medios_lista`), con su puesto. Nuestra fila, si estamos, destacada
 * en azul y siempre a la vista; de los demás, los dos primeros a la vista y el resto plegado. El titular sale cuando lo
 * tenemos guardado (de momento, los tres más recientes).
 */
function Competencia({ a, propio }: { a: Alerta; propio: string | null }) {
  const [abierto, setAbierto] = useState(false);
  const titular = new Map(a.titulares_seo.map((t) => [t.medio, t.titular]));
  if (!a.medios_lista.length) {
    // Datos antiguos sin la lista ordenada: solo los titulares, sin puesto.
    if (!a.titulares_seo.length) return <p className="text-sm">{a.medios_discover} {a.medios_discover === 1 ? "medio" : "medios"}<span className="text-muted-foreground"> · sin titulares todavía</span></p>;
    return (
      <ul className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3">
        {a.titulares_seo.map((t, i) => <li key={i} className="col-span-full grid grid-cols-subgrid py-1.5 text-sm"><span className="max-w-40 truncate text-xs leading-5 text-muted-foreground" title={t.medio}>{t.medio}</span><span>{t.titular}</span></li>)}
      </ul>
    );
  }
  const d = dominioDe(propio);
  const filas = a.medios_lista.map((medio, i) => ({ medio, puesto: i + 1, titular: titular.get(medio) ?? null, nuestra: !!d && dominioDe(medio) === d }));
  const aLaVista = (f: (typeof filas)[number]) => f.puesto <= 2 || f.nuestra;
  const ocultos = filas.filter((f) => !aLaVista(f));
  const sinDetalle = Math.max(0, a.medios_discover - a.medios_lista.length);
  return (
    <>
      <ol aria-label="Medios por orden de entrada" className="-mx-2 grid grid-cols-[max-content_max-content_minmax(0,1fr)] gap-x-3">
        {filas.filter((f) => abierto || aLaVista(f)).map((f) => (
          <li key={f.medio} aria-current={f.nuestra || undefined}
            className={cn("col-span-full grid grid-cols-subgrid items-baseline px-2 py-1.5 text-sm", f.nuestra && "bg-accent shadow-[inset_3px_0_0_var(--primary)]")}>
            <span className={cn("tabular-nums text-xs", f.nuestra ? "font-semibold text-primary" : "text-muted-foreground")}>{f.puesto}.º</span>
            <span title={f.medio} className={cn("max-w-36 truncate text-xs leading-5", f.nuestra ? "font-semibold text-primary" : "text-muted-foreground")}>{f.nuestra ? "Nosotros" : f.medio}</span>
            {/* Sin titular guardado (solo guardamos los más recientes): solo el nombre del medio. */}
            {f.titular ? <span className={cn(f.nuestra && "font-medium")}>{f.titular}</span> : <span />}
          </li>
        ))}
      </ol>
      {sinDetalle > 0 && abierto && <p className="mt-1 text-xs text-muted-foreground">Y {sinDetalle} {sinDetalle === 1 ? "medio" : "medios"} más, sin detalle.</p>}
      {ocultos.length > 0 && (
        <Pliegue abierto={abierto} onCambio={() => setAbierto((v) => !v)} abrir={`Ver ${ocultos.length} ${ocultos.length === 1 ? "medio" : "medios"} más`} cerrar="Ver solo los primeros" resumen={ocultos.map((f) => f.medio).join(", ")} />
      )}
    </>
  );
}

/**
 * Quién es, en una línea (la primera frase de Wikipedia o, si no hay, su descripción corta). Si no cabe, se corta con «…»
 * y, justo detrás, «más» la abre entera; abierta, «menos» la vuelve a cerrar.
 */
function QuienEs({ texto }: { texto: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [cortado, setCortado] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || abierto) return;
    const medir = () => setCortado(el.scrollWidth > el.clientWidth + 1);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [texto, abierto]);
  const boton = (t: string) => (
    <button type="button" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}
      className="text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">{t}</button>
  );
  if (abierto) return <p className="mt-1 text-muted-foreground">{texto} {boton("menos")}</p>;
  return (
    <div className="relative mt-1">
      <p ref={ref} className={cn("truncate text-muted-foreground", cortado && "pr-12")}>{texto}</p>
      {cortado && <span className="absolute top-0 right-0 bg-card pl-1">{boton("más")}</span>}
    </div>
  );
}

/** Lista «A, B y C». */
const enumerar = (xs: ReactNode[]) => xs.flatMap((x, i) => (i === 0 ? [x] : [i === xs.length - 1 ? " y " : ", ", x]));

/**
 * «Por qué ahora» en una línea («Sube en X (2.º desde las 11:43), Google (50.000+ búsquedas) y Wikipedia (×31 sobre su
 * media)»); el detalle por fuentes, con «Ver en X», a un clic.
 */
function PorQueAhora({ a, c }: { a: Alerta; c: ReturnType<typeof leerContexto> }) {
  const [abierto, setAbierto] = useState(false);
  const hayTrends = a.trends_activo && !!a.trends_crecimiento;
  const desde = a.x_desde ? (esHoy(a.x_desde) ? ` desde las ${hora24(a.x_desde)}` : ` desde el ${fechaLarga(a.x_desde)}`) : "";
  const partes: ReactNode[] = [];
  if (a.x_posicion) partes.push(<span key="x"><span className="font-medium">X</span> ({a.x_posicion}.º{desde})</span>);
  if (hayTrends) partes.push(<span key="g"><span className="font-medium">Google</span> ({a.trends_crecimiento} búsquedas)</span>);
  if (a.wikipedia_ratio) partes.push(<span key="w"><span className="font-medium">Wikipedia</span> (×{Number(a.wikipedia_ratio).toLocaleString("es-ES")} sobre su media)</span>);
  return (
    <>
      <p className="text-sm tabular-nums">Sube en {enumerar(partes)}</p>
      {abierto && (
        <ul className="mt-2 grid grid-cols-[max-content_minmax(0,1fr)_auto] gap-x-3">
          {a.x_posicion ? (
            <Fuente nombre="X" enlace={<a href={enlaceX(nombreVisible(a.entidad))} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary underline underline-offset-4">Ver en X <ExternalLink aria-hidden className="size-3" /></a>}>
              puesto <span className="tabular-nums">{a.x_posicion}</span>
              {a.x_desde && (esHoy(a.x_desde) ? <> desde las <span className="tabular-nums">{hora24(a.x_desde)}</span></> : <> desde el <span className="tabular-nums">{fechaLarga(a.x_desde)}</span></>)}
              {c.x?.categoria && <> · {c.x.categoria}</>}
              {c.x?.publicaciones && <> · {c.x.publicaciones}</>}
            </Fuente>
          ) : null}
          {hayTrends && <Fuente nombre="Google"><span className="tabular-nums">{a.trends_crecimiento}</span> búsquedas</Fuente>}
          {a.wikipedia_ratio ? (
            <Fuente nombre="Wikipedia">
              <span className="tabular-nums">{(a.wikipedia_visitas ?? 0).toLocaleString("es-ES")}</span> visitas en un día, <span className="tabular-nums">×{Number(a.wikipedia_ratio).toLocaleString("es-ES")}</span> sobre su media
            </Fuente>
          ) : null}
        </ul>
      )}
      <Pliegue abierto={abierto} onCambio={() => setAbierto((v) => !v)} abrir="Ver el detalle" cerrar="Ocultar el detalle" />
    </>
  );
}

/**
 * Una fuente con señal: el nombre a la izquierda y el dato al lado. La lista es una tabla (subgrid): la columna de los
 * nombres mide lo que el más largo de esa ficha, así el dato queda cerca y las filas, alineadas.
 */
export function Fuente({ nombre, enlace, children }: { nombre: string; enlace?: ReactNode; children: ReactNode }) {
  return (
    <li className="col-span-full grid grid-cols-subgrid items-baseline py-1.5 text-sm">
      <span className="text-xs text-muted-foreground">{nombre}</span>
      <span className="min-w-0">{children}</span>
      {enlace && <span>{enlace}</span>}
    </li>
  );
}
