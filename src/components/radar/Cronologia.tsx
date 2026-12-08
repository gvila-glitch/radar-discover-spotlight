import { cn } from "@/lib/utils";
import { esHoy, fechaLarga, hora24 } from "@/lib/fechas";
import { seguimientoCerrado } from "@/lib/metricas";

// Cronología corta de «Por qué ahora»: entra en X → alerta del radar → ahora. Una línea de tres puntos, con la distancia
// proporcional al tiempo (así se ve de un vistazo cuánto antes de la alerta empezó a subir). Solo sale si el tema entró en
// X antes de la alerta; pasadas las 24 h de seguimiento se quita «ahora» (ya no es un presente).
const SEPARACION_MINIMA = 22; // % entre puntos, para que las etiquetas no se pisen

const horaCorta = (iso: string) => (esHoy(iso) ? hora24(iso) : fechaLarga(iso));

export function Cronologia({ xDesde, creada }: { xDesde: string | null; creada: string }) {
  if (!xDesde) return null;
  const t0 = Date.parse(xDesde);
  const ta = Date.parse(creada);
  if (!(t0 < ta)) return null;
  const ahora = Date.now();
  const conAhora = !seguimientoCerrado(creada, ahora) && ahora > ta;
  const puntos = [
    { clave: "x", t: t0, iso: xDesde, texto: "entra en X" },
    { clave: "alerta", t: ta, iso: creada, texto: "alerta" },
    ...(conAhora
      ? [{ clave: "ahora", t: ahora, iso: new Date(ahora).toISOString(), texto: "ahora" }]
      : []),
  ];
  const fin = puntos.at(-1)?.t ?? ta;
  const pos: number[] = [];
  puntos.forEach((p, i) => {
    const prop = 8 + ((p.t - t0) / (fin - t0)) * 84;
    pos.push(i === 0 ? prop : Math.max(prop, (pos[i - 1] ?? 0) + SEPARACION_MINIMA));
  });
  return (
    <div role="group" aria-label="Cronología" className="relative mx-2.5 mt-4 h-12">
      <div aria-hidden className="absolute inset-x-0 top-[7px] h-0.5 bg-input" />
      {puntos.map((p, i) => (
        <div
          key={p.clave}
          style={{ left: `${pos[i]}%` }}
          className="absolute top-0 -translate-x-1/2 text-center"
        >
          <span
            aria-hidden
            className={cn(
              "mx-auto block size-3.5 rounded-full border-2",
              p.clave === "alerta" && "border-primary bg-primary ring-[3px] ring-primary/20",
              p.clave === "ahora" && "border-foreground bg-foreground",
              p.clave === "x" && "border-muted-foreground bg-card",
            )}
          />
          <span className="mt-1 block whitespace-nowrap text-xs leading-tight text-muted-foreground">
            <b className="block font-semibold tabular-nums text-foreground">{horaCorta(p.iso)}</b>
            {p.texto}
          </span>
        </div>
      ))}
    </div>
  );
}
