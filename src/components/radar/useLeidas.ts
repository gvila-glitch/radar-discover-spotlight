import { useCallback, useState } from "react";

// Alertas ya abiertas, como el correo leído. Se guarda solo en este navegador (no en la base de datos): sirve a quien usa
// el panel para saber qué ha visto, no para medir. Cuenta como leída al elegirla (clic, flechas o enlace directo), no
// por abrirse sola al entrar en la página.
const CLAVE = "radar.alertas_leidas";
const MAX = 1000;

function leer(): number[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
  } catch {
    return [];
  }
}

export function useLeidas() {
  const [ids, setIds] = useState<Set<number>>(() => (typeof window === "undefined" ? new Set() : new Set(leer())));
  const marcar = useCallback((id: number) => {
    setIds((prev) => {
      if (prev.has(id)) return prev;
      const lista = [...prev, id].slice(-MAX);
      try { localStorage.setItem(CLAVE, JSON.stringify(lista)); } catch { /* sin espacio o privado: solo en memoria */ }
      return new Set(lista);
    });
  }, []);
  const leida = useCallback((id: number) => ids.has(id), [ids]);
  return { leida, marcar };
}
