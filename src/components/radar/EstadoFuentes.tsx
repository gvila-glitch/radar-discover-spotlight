import { cn } from "@/lib/utils";
import { resumenEstado, textoHace, type EstadoFuente } from "@/lib/estadoFuentes";

/** Franja de estado: una línea con «todo en orden» o con qué fuente va con retraso. */
export function FranjaEstado({ fuentes }: { fuentes: EstadoFuente[] }) {
  const r = resumenEstado(fuentes);
  return (
    <div
      role={r.ok ? "status" : "alert"}
      className={cn("mt-3 flex items-center gap-3 border border-caja border-l-4 bg-card px-3.5 py-2 text-sm", r.ok ? "border-l-ok" : "border-l-warn bg-warn-soft")}
    >
      <span>
        <b className="font-semibold">{r.texto.split(". ")[0]}.</b> {r.texto.split(". ").slice(1).join(". ")}
      </span>
      <a href="#fuentes" className="ml-auto whitespace-nowrap text-xs text-primary underline underline-offset-4">Ver estado</a>
    </div>
  );
}

const VENTANA_MS = 24 * 3_600_000;

/** Una marca por lectura en las últimas 24 h: los huecos son lecturas que faltan. */
function Tira({ marcas, ahora, aviso }: { marcas: string[]; ahora: number; aviso: boolean }) {
  return (
    <svg viewBox="0 0 240 16" preserveAspectRatio="none" aria-hidden className="block h-4 w-full">
      <line x1={0} x2={240} y1={15.5} y2={15.5} stroke="var(--border)" />
      {aviso && <rect x={0} y={1} width={240} height={14} fill="color-mix(in oklab, var(--warn) 14%, transparent)" />}
      {marcas.map((m) => {
        const x = ((Date.parse(m) - (ahora - VENTANA_MS)) / VENTANA_MS) * 240;
        return x < 0 || x > 240 ? null : <rect key={m} x={x - 1} y={2} width={2} height={12} rx={1} fill="var(--primary)" />;
      })}
    </svg>
  );
}

export function EstadoFuentes({ fuentes, ahora }: { fuentes: EstadoFuente[]; ahora: number }) {
  return (
    <section id="fuentes" aria-label="Estado de las fuentes" className="min-w-0 border border-caja bg-card">
      <h3 className="flex items-baseline gap-2 px-3.5 pb-1.5 pt-2.5 text-sm font-semibold">
        Fuentes de datos <span className="text-xs font-normal text-muted-foreground">últimas 24 horas</span>
      </h3>
      <ul>
        {fuentes.map((f) => (
          <li key={f.id} className="grid grid-cols-[10px_112px_minmax(0,1fr)_92px] items-center gap-2.5 border-t px-3.5 py-2">
            <span aria-hidden className={cn("size-2.5 rounded-full", f.estado === "ok" ? "bg-ok" : "bg-warn")} />
            <span className="text-sm font-semibold leading-tight">
              {f.nombre}
              <small className="block text-[11px] font-normal text-muted-foreground">{f.cadencia}</small>
            </span>
            {f.marcas.length || f.estado === "retraso" ? (
              <Tira marcas={f.marcas} ahora={ahora} aviso={f.estado === "retraso"} />
            ) : (
              <span className="truncate text-xs text-muted-foreground">{f.detalle}</span>
            )}
            <span className={cn("whitespace-nowrap text-right text-xs", f.estado === "ok" ? "text-muted-foreground" : "font-semibold text-warn")}>
              {f.estado !== "ok" && <span className="sr-only">Con retraso: </span>}
              {textoHace(f.minutos)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
