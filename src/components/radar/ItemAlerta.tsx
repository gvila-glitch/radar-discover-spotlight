import { FileCheck, Radar } from "lucide-react";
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
 * La llegada («4.º · justo», «7.º · tarde») solo sale cuando avisa de algo: «a tiempo» es lo normal y no se repite.
 */
export function ContenidoAlerta({ a, pieza = false, propio = null }: { a: Alerta; pieza?: boolean; propio?: string | null }) {
  const medios = `En Discover: ${a.medios_discover} ${a.medios_discover === 1 ? "medio" : "medios"}`;
  const pendiente = a.estado === "pendiente";
  return (
    <>
      <span className="w-12 shrink-0 whitespace-nowrap pt-0.5 font-mono tabular-nums @[600px]:pt-0 text-xs text-muted-foreground">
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
          {pieza && (
            <FileCheck aria-label="Posible pieza nuestra ya publicada" className="size-3.5 shrink-0 text-ok">
              <title>Posible pieza nuestra ya publicada</title>
            </FileCheck>
          )}
          {a.medios_discover > 0 && (
            <Radar aria-label={medios} className="size-3.5 shrink-0 text-primary">
              <title>{medios}</title>
            </Radar>
          )}
        </div>
        <AutoridadLista entidad={a.entidad} />
      </div>
      {/* Lista estrecha: etiquetas apiladas. Lista ancha (≥ 600 px): tres columnas alineadas, con los mismos textos. */}
      <div className="flex shrink-0 flex-col items-end gap-1 @[600px]:grid @[600px]:grid-cols-[58px_92px_76px] @[600px]:items-center @[600px]:justify-items-start @[600px]:gap-3">
        <PrioridadTag p={a.prioridad} />
        {llegadaAlerta(a, propio).nivel !== "ok" || llegadaAlerta(a, propio).nuestra ? (
          <LlegadaTag a={a} propio={propio} />
        ) : (
          <span aria-hidden className="hidden @[600px]:block" />
        )}
        <EstadoTag e={a.estado} />
      </div>
    </>
  );
}
