import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listPiezas } from "@/lib/piezasRepo";
import { piezasPorAlerta } from "@/lib/piezas";
import type { Alerta } from "@/lib/types";

/** Posible pieza nuestra de cada alerta. Si falla la lectura, no se enseña nada (no es imprescindible). */
export function usePiezasPorAlerta(alertas: Alerta[]) {
  const q = useQuery({ queryKey: ["piezas"], queryFn: listPiezas, refetchInterval: 5 * 60_000, retry: 1 });
  const mapa = useMemo(() => (q.data ? piezasPorAlerta(alertas, q.data) : new Map()), [alertas, q.data]);
  return { piezas: mapa, disponible: !!q.data };
}
