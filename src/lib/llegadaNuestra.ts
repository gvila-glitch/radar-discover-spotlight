import type { Alerta } from "./types";
import { llegada } from "./metricas";
import { dominioDe } from "./discoverMap";

export type LlegadaAlerta = {
  /** ¿Ya estamos nosotros entre los medios que la publicaron en Discover? */
  nuestra: boolean;
  /** Puesto en Discover: el nuestro si ya estamos; si no, el que tendríamos al llegar ahora. */
  puesto: number;
  /** Medios que llegaron antes que nosotros (si ya estamos) o que ya están (si no). */
  antes: number;
  /** Otros medios que han llegado después de nosotros. */
  despues: number;
  nivel: "ok" | "warn" | "bad";
  label: string;
};

/**
 * Llegada de una alerta teniendo en cuenta nuestro dominio. `medios_lista` va por orden de aparición en Discover, así que
 * la posición de nuestro dominio es nuestro puesto. Si ya estamos, «tarde» solo si entramos con más de 5 medios por delante;
 * los que llegan después no nos hacen tardar. Sin dominio configurado o sin nosotros en la lista, se calcula como siempre.
 */
export function llegadaAlerta(a: Pick<Alerta, "medios_discover" | "medios_lista">, propio: string | null | undefined): LlegadaAlerta {
  const d = dominioDe(propio ?? null);
  const i = d ? a.medios_lista.findIndex((m) => dominioDe(m) === d) : -1;
  if (i < 0) {
    const l = llegada(a.medios_discover);
    return { nuestra: false, puesto: l.puesto, antes: a.medios_discover, despues: 0, nivel: l.nivel, label: l.label };
  }
  const nivel = i <= 2 ? "ok" : i <= 5 ? "warn" : "bad";
  return {
    nuestra: true,
    puesto: i + 1,
    antes: i,
    despues: Math.max(0, a.medios_discover - i - 1),
    nivel,
    label: i === 0 ? "Los primeros" : `Nosotros ${i + 1}.º`,
  };
}
