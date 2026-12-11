import { cn } from "@/lib/utils";
import { horaOFecha } from "@/lib/fechas";
import { nombreVisible } from "@/lib/metricas";
import { llegadaAlerta } from "@/lib/llegadaNuestra";
import type { Alerta } from "@/lib/types";
import { EstadoTag, LlegadaTag, PrioridadTag } from "./ui";
import { AutoridadLista } from "./Autoridad";

/**
 * Contenido de una fila de alerta (hora, nombre y etiquetas; el contexto va en la ficha). Se usa en «Alertas» y en «Todas».
 * Como en el correo sin leer: las pendientes, con el nombre en negrita; las ya valoradas, en letra normal y gris.
 * A la derecha, una encima de otra: prioridad, estado y llegada. La llegada («4.º · justo», «7.º · tarde») solo sale
 * cuando avisa de algo o ya hemos entrado: «a tiempo» es lo normal y no se repite. Sin iconos junto al nombre (la pieza
 * nuestra y los medios en Discover se ven en la ficha).
 */
export function ContenidoAlerta({ a, propio = null }: { a: Alerta; propio?: string | null }) {
  const pendiente = a.estado === "pendiente";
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
            pendiente ? "font-semibold" : "font-normal text-foreground/70",
          )}
        >
          <span className="truncate">{nombreVisible(a.entidad)}</span>
        </div>
        <AutoridadLista entidad={a.entidad} />
      </div>
      <div className="flex w-24 shrink-0 flex-col items-end gap-0.5 text-right">
        <PrioridadTag p={a.prioridad} />
        <EstadoTag e={a.estado} />
        {(l.nivel !== "ok" || l.nuestra) && <LlegadaTag a={a} propio={propio} />}
      </div>
    </>
  );
}
