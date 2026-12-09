import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { leerDominioPropio } from "@/lib/dominioPropio.functions";

/** Nuestro dominio, o null si no está configurado o falla la lectura (entonces todo se calcula como antes). */
export function useDominioPropio(): string | null {
  const pedir = useServerFn(leerDominioPropio);
  const { data } = useQuery({ queryKey: ["dominio-propio"], queryFn: () => pedir(), staleTime: 60 * 60_000, retry: 1 });
  return data ?? null;
}
