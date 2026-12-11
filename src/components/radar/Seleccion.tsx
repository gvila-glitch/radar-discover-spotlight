import { horaOFecha } from "@/lib/fechas";
import { nombreVisible } from "@/lib/metricas";
import type { Alerta } from "@/lib/types";
import { leerContexto } from "@/lib/contexto";

// Valorar varias alertas a la vez (solo pendientes, solo en el ordenador). Mientras hay alguna marcada, la barra de
// acciones ocupa el sitio de los filtros (como en Gmail: así no se filtra con alertas marcadas que dejarían de verse) y
// la ficha enseña la lista de las marcadas, para saber a cuáles afecta la acción.

const plural = (n: number, uno: string, varios: string) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

const BTN = "rounded-md border bg-card px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring";

/** Barra de acciones: «3 marcadas · Marcar como útiles · Marcar como ruido · Quitar». La casilla marca o desmarca todas. */
export function BarraSeleccion({ n, total, onTodas, onUtil, onRuido, onQuitar }: {
  n: number; total: number; onTodas: () => void; onUtil: () => void; onRuido: () => void; onQuitar: () => void;
}) {
  const todas = n === total;
  return (
    <div role="toolbar" aria-label="Acciones con las alertas marcadas"
      className="flex flex-wrap items-center gap-2 border-t bg-accent px-3 py-2 shadow-[inset_0_-2px_0_var(--primary)] max-lg:hidden">
      <label className="mr-auto inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
        <input type="checkbox" checked={todas} onChange={onTodas}
          ref={(el) => { if (el) el.indeterminate = !todas; }}
          aria-label={todas ? "Desmarcar todas" : "Marcar todas las pendientes"}
          className="size-4 cursor-pointer accent-primary" />
        <span className="tabular-nums">{plural(n, "marcada", "marcadas")}</span>
      </label>
      <button type="button" onClick={onUtil} className={BTN}>Marcar como útiles</button>
      <button type="button" onClick={onRuido} className={BTN}>Marcar como ruido</button>
      <button type="button" onClick={onQuitar} className="px-1 text-sm text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">Quitar</button>
    </div>
  );
}

/** En lugar de la ficha, mientras hay alertas marcadas: cuáles son, con los mismos botones y «Quitar» en cada una. */
export function ResumenSeleccion({ alertas, onQuitar, onUtil, onRuido }: {
  alertas: Alerta[]; onQuitar: (id: number) => void; onUtil: () => void; onRuido: () => void;
}) {
  return (
    <section aria-label="Alertas marcadas" className="border border-caja bg-card px-6 py-5">
      <h2 className="text-2xl font-semibold tracking-tight">{plural(alertas.length, "alerta marcada", "alertas marcadas")}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Lo que hagas ahora se aplica a todas.</p>
      <ul className="mt-4 divide-y border">
        {alertas.map((a) => {
          const c = leerContexto(a);
          return (
            <li key={a.id} className="flex items-baseline gap-3 px-3 py-2 text-sm">
              <span className="w-12 shrink-0 font-mono text-xs tabular-nums text-muted-foreground">{horaOFecha(a.creada_en)}</span>
              <span className="shrink-0 font-semibold">{nombreVisible(a.entidad)}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{c.queEs ?? c.frase ?? ""}</span>
              <button type="button" onClick={() => onQuitar(a.id)} aria-label={`Quitar «${nombreVisible(a.entidad)}» de la selección`}
                className="shrink-0 text-xs text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">Quitar</button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onUtil} className={BTN}>Marcar como útiles</button>
        <button type="button" onClick={onRuido} className={BTN}>Marcar como ruido</button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Cuentan igual que valorarlas una a una: queda quién las valoró y cuándo.</p>
    </section>
  );
}
