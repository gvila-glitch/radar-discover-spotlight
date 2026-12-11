import { cn } from "@/lib/utils";
import { horaOFecha } from "@/lib/fechas";
import { nombreVisible } from "@/lib/metricas";
import { llegadaAlerta } from "@/lib/llegadaNuestra";
import type { Alerta } from "@/lib/types";
import { EstadoTag, LlegadaTag, PrioridadTag } from "./ui";
import { AutoridadLista } from "./Autoridad";

/**
 * Contenido de una fila de alerta (hora, nombre y etiquetas; el contexto va en la ficha). Se usa en «Alertas» y en «Todas».
 * Como en el correo sin leer: las nuevas (sin abrir), en negrita y con un punto azul; las demás, en letra normal.
 * A la derecha, una encima de otra: prioridad, llegada y, solo si es ruido, «Ruido» (sin «Pendiente»: no es una deuda). La llegada («4.º · justo», «7.º · tarde») solo sale
 * cuando avisa de algo o ya hemos entrado: «a tiempo» es lo normal y no se repite. Sin iconos junto al nombre (la pieza
 * nuestra y los medios en Discover se ven en la ficha).
 */
export function ContenidoAlerta({ a, propio = null, nueva = false }: { a: Alerta; propio?: string | null; nueva?: boolean }) {
  const l = llegadaAlerta(a, propio);
  return (
    <>
      <span className="w-12 shrink-0 whitespace-nowrap pt-0.5 font-mono tabular-nums text-xs text-muted-foreground">
        {horaOFecha(a.creada_en)}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "flex items-center gap-1.5",
            nueva ? "font-semibold" : "font-normal",
          )}
        >
          {nueva && <span role="img" aria-label="Nueva" className="size-2 shrink-0 rounded-full bg-primary" />}
          <span className="truncate">{nombreVisible(a.entidad)}</span>
        </div>
        <AutoridadLista entidad={a.entidad} />
      </div>
      <div className="flex w-24 shrink-0 flex-col items-end gap-0.5 text-right">
        <PrioridadTag p={a.prioridad} />
        {(l.nivel !== "ok" || l.nuestra) && <LlegadaTag a={a} propio={propio} />}
        {a.estado === "ruido" && <EstadoTag e={a.estado} />}
      </div>
    </>
  );
}
