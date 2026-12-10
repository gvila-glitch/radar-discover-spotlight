import { createContext, useContext, useState } from "react";
import { ChevronDown, ExternalLink, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { Etiqueta } from "./ui";
import { InfoAyuda } from "./InfoAyuda";
import { AyudaAutoridad } from "./textosAyuda";
import {
  mesCorto,
  nombreMes,
  textoPeriodo,
  type Autoridad,
  type NivelAutoridad,
  type ResultadoAutoridad,
} from "@/lib/autoridad";

// Autoridad en Discover (datos de Search Console). La página de Alertas la pide una vez para todas sus alertas y la
// reparte con este contexto; sin datos (o sin proveedor) no se enseña nada.
const Ctx = createContext<Autoridad | null>(null);
export const AutoridadProvider = Ctx.Provider;

function useAutoridad(
  entidad: string,
): { r: ResultadoAutoridad; periodo: { desde: string; hasta: string } } | null {
  const a = useContext(Ctx);
  const r = a?.temas[entidad];
  return a?.periodo && r ? { r, periodo: a.periodo } : null;
}

const n = (x: number) => x.toLocaleString("es-ES");

export function AutoridadTag({ nivel }: { nivel: NivelAutoridad }) {
  if (nivel === "nuevo") {
    return (
      <span className="whitespace-nowrap text-xs font-semibold text-muted-foreground">
        Tema nuevo para nosotros
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold",
        nivel === "alta" ? "text-ok" : "text-warn",
      )}
    >
      <span
        aria-hidden
        className={cn("inline-block size-1.5 rounded-full", nivel === "alta" ? "bg-ok" : "bg-warn")}
      />
      Autoridad {nivel}
    </span>
  );
}

/** En la lista de alertas: solo si hay autoridad (alta o media), para no llenar la lista de «tema nuevo». */
export function AutoridadLista({ entidad }: { entidad: string }) {
  const a = useAutoridad(entidad);
  if (!a || a.r.nivel === "nuevo") return null;
  return (
    <div className="mt-1">
      <AutoridadTag nivel={a.r.nivel} />
    </div>
  );
}

/**
 * Etiqueta de la cabecera de la ficha: «Autoridad alta · 6 piezas». Solo con autoridad alta o media: sin historial
 * («tema nuevo») o sin datos, nada, para no llenar la cabecera (el filtro de Autoridad sigue permitiendo buscarlos).
 */
export function EtiquetaAutoridad({ entidad }: { entidad: string }) {
  const a = useAutoridad(entidad);
  if (!a || a.r.nivel === "nuevo") return null;
  const { nivel, total } = a.r;
  const ayuda = (
    <InfoAyuda tema="Autoridad">
      <AyudaAutoridad />
    </InfoAyuda>
  );
  return (
    <Etiqueta punto={nivel === "alta" ? "bg-ok" : "bg-warn"}>
      Autoridad {nivel} · {n(total)} {total === 1 ? "pieza" : "piezas"} {ayuda}
    </Etiqueta>
  );
}

/**
 * Bloque «Nuestro historial en Discover» de la ficha: piezas ANTERIORES nuestras que tuvieron tráfico de Discover
 * (Search Console), no lo conseguido con la alerta. La mejor pieza con su enlace y, plegadas, las demás. El nivel va
 * en la etiqueta de la cabecera; los umbrales, en su ⓘ. Sin historial («tema nuevo»), el bloque no sale.
 */
export function BloqueAutoridad({ entidad }: { entidad: string }) {
  const a = useAutoridad(entidad);
  const [todas, setTodas] = useState(false);
  if (!a || a.r.nivel === "nuevo") return null;
  const { r, periodo } = a;
  const nombre = entidad.replace(/^\[(SIN DISCOVER|PRUEBA)\]\s*/i, "");
  const resumen = [
    `${n(r.total)} ${r.total === 1 ? "pieza" : "piezas"}`,
    `${n(r.clics)} clics`,
    r.ultimoMes && `la última, en ${nombreMes(r.ultimoMes)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section aria-label="Nuestro historial en Discover" className="border-t border-border/70 px-6 py-4">
      {/* Plegado por defecto: el nivel ya va en la etiqueta de la cabecera; aquí solo el detalle, a un clic. */}
      <button
        type="button"
        aria-expanded={todas}
        onClick={() => setTodas((t) => !t)}
        className="flex w-full items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Trophy aria-hidden strokeWidth={2.25} className="size-[18px] shrink-0 text-primary" />
        <span className="text-[15px] font-semibold leading-snug">Nuestro historial en Discover</span>
        <span className="min-w-0 truncate text-xs text-muted-foreground">{resumen}</span>
        <ChevronDown aria-hidden className={cn("ml-auto size-4 shrink-0 text-muted-foreground transition-transform", todas && "rotate-180")} />
      </button>
      {todas && (
        <div className="mt-2.5">
          <p className="mb-1 text-xs text-muted-foreground">Tráfico {textoPeriodo(periodo)} · Search Console</p>
          {/* Tabla (subgrid): la columna de secciones mide lo que la más larga, así el título queda cerca. */}
          <ul className="grid grid-cols-[max-content_minmax(0,1fr)_auto] gap-x-3">
            {r.piezas.map((p) => (
              <li key={p.url} className="col-span-full grid grid-cols-subgrid items-baseline py-1.5 text-sm">
                <span className="max-w-32 truncate text-xs text-muted-foreground">{p.seccion}</span>
                <a
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={p.titulo}
                  className="inline-flex min-w-0 items-baseline gap-1.5 text-primary underline-offset-4 hover:underline"
                >
                  <span className="truncate">{p.titulo}</span>
                  <ExternalLink aria-hidden className="size-3.5 shrink-0 self-center" />
                </a>
                <span className="text-right tabular-nums text-xs text-muted-foreground">
                  {n(p.clics)}
                  {p.mes && ` · ${mesCorto(p.mes)}`}
                </span>
              </li>
            ))}
          </ul>
          {r.unaPalabra && (
            <p className="mt-2 text-xs text-warn">
              «{nombre}» es una sola palabra: comprueba que las piezas hablan de la misma persona.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
