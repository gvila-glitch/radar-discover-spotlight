import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import type { PuntoDia, PuntoHora, ResumenLlegada } from "@/lib/dashboard";

/** Caja con título para un gráfico. */
export function CajaGrafico({ titulo, detalle, children, className }: { titulo: string; detalle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 border border-caja border-t-2 border-t-editorial-rule bg-card", className)}>
      <h3 className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-3.5 pt-2.5 text-sm font-bold">
        {titulo}
        {detalle && <span className="text-xs font-normal text-muted-foreground">{detalle}</span>}
      </h3>
      {children}
    </section>
  );
}

export function Leyenda({ items }: { items: { color: string; texto: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3.5 gap-y-1 px-3.5 pb-2.5 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.texto} className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-[2px]" style={{ background: i.color }} />
          {i.texto}
        </li>
      ))}
    </ul>
  );
}

const GRIS = "color-mix(in oklab, var(--muted-foreground) 45%, white)";
const AZUL = "var(--primary)";
export const COLORES = { alta: AZUL, media: GRIS };

type Ejes = { W: number; H: number; l: number; b: number; t: number };
const E: Ejes = { W: 420, H: 172, l: 22, b: 18, t: 6 };

function Rejilla({ e, max, marcas, sufijo = "" }: { e: Ejes; max: number; marcas: number[]; sufijo?: string }) {
  const y = (v: number) => e.H - e.b - (v / max) * (e.H - e.b - e.t);
  return (
    <>
      {marcas.map((v) => (
        <g key={v}>
          <line x1={e.l} x2={e.W} y1={y(v)} y2={y(v)} stroke="var(--border)" />
          <text x={e.l - 5} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">{v}{sufijo}</text>
        </g>
      ))}
    </>
  );
}

/** Alertas emitidas hoy, hora a hora: altas (azul) y medias (gris) apiladas. */
export function GraficoHoras({ datos, horaActual }: { datos: PuntoHora[]; horaActual: number }) {
  const e = E;
  const max = Math.max(4, ...datos.map((d) => d.alta + d.media));
  const marca = max <= 5 ? [0, 2, 4] : [0, Math.round(max / 2), max];
  const bw = (e.W - e.l) / 24;
  const alto = (v: number) => (v / max) * (e.H - e.b - e.t);
  const total = datos.reduce((s, d) => s + d.alta + d.media, 0);
  return (
    <div className="px-3.5 py-1.5">
      <svg viewBox={`0 0 ${e.W} ${e.H}`} role="img" aria-label={`Alertas emitidas hoy hora a hora: ${total} en total`} className="block h-auto w-full overflow-visible">
        <Rejilla e={e} max={max} marcas={marca} />
        {datos.slice(0, horaActual + 1).map((d) => {
          const x = e.l + d.hora * bw + 1.5;
          const hm = alto(d.media), ha = alto(d.alta), y0 = e.H - e.b;
          return (
            <g key={d.hora}>
              {d.media > 0 && <rect x={x} y={y0 - hm} width={bw - 3} height={hm} rx={2} fill={GRIS}><title>{`${d.hora}:00 · ${d.media} media${d.media > 1 ? "s" : ""}`}</title></rect>}
              {d.alta > 0 && <rect x={x} y={y0 - hm - ha - (hm ? 2 : 0)} width={bw - 3} height={ha} rx={2} fill={AZUL}><title>{`${d.hora}:00 · ${d.alta} alta${d.alta > 1 ? "s" : ""}`}</title></rect>}
            </g>
          );
        })}
        {[0, 6, 12, 18].map((h) => (
          <text key={h} x={e.l + h * bw + bw / 2} y={e.H - 4} textAnchor="middle" className="fill-muted-foreground text-[10px]">{h}:00</text>
        ))}
      </svg>
    </div>
  );
}

/** Alertas por día en los últimos 14 días, con la franja objetivo de 3 a 8. */
export function GraficoDias({ datos, objetivo = [3, 8] }: { datos: PuntoDia[]; objetivo?: [number, number] }) {
  const e = E;
  const max = Math.max(10, ...datos.map((d) => d.total));
  const y = (v: number) => e.H - e.b - (v / max) * (e.H - e.b - e.t);
  const bw = (e.W - e.l) / datos.length;
  const fmt = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short" });
  return (
    <div className="px-3.5 py-1.5">
      <svg viewBox={`0 0 ${e.W} ${e.H}`} role="img" aria-label={`Alertas emitidas por día, últimos ${datos.length} días`} className="block h-auto w-full overflow-visible">
        <rect x={e.l} y={y(objetivo[1])} width={e.W - e.l} height={y(objetivo[0]) - y(objetivo[1])} fill="color-mix(in oklab, var(--ok) 10%, transparent)" />
        <text x={e.W} y={y(objetivo[1]) - 3} textAnchor="end" className="fill-muted-foreground text-[10px]">objetivo {objetivo[0]}–{objetivo[1]}</text>
        <Rejilla e={e} max={max} marcas={[0, Math.round(max / 2), max]} />
        {datos.map((d, i) => (
          <rect key={d.dia} x={e.l + i * bw + 2} y={y(d.total)} width={bw - 4} height={y(0) - y(d.total)} rx={2} fill={AZUL}>
            <title>{`${fmt.format(d.fecha)} · ${d.total} alerta${d.total === 1 ? "" : "s"}`}</title>
          </rect>
        ))}
        {[0, Math.floor(datos.length / 2), datos.length - 1].map((i) => (
          <text key={i} x={e.l + i * bw + bw / 2} y={e.H - 4} textAnchor="middle" className="fill-muted-foreground text-[10px]">
            {i === datos.length - 1 ? "hoy" : fmt.format(datos[i]!.fecha)}
          </text>
        ))}
      </svg>
    </div>
  );
}

/** Barra única con a tiempo / justo / tarde; los números van debajo para no depender del color. */
export function BarraLlegada({ datos }: { datos: ResumenLlegada }) {
  const total = datos.aTiempo + datos.justo + datos.tarde;
  if (!total) return <p className="px-3.5 py-3 text-sm text-muted-foreground">No hay pendientes con datos de Discover.</p>;
  const tramos = [
    { k: "a tiempo", n: datos.aTiempo, c: "bg-ok", sub: "2 o menos medios" },
    { k: "justo", n: datos.justo, c: "bg-warn", sub: "3 a 5 medios" },
    { k: "tarde", n: datos.tarde, c: "bg-bad", sub: "más de 5" },
  ];
  return (
    <div className="px-3.5 pb-1 pt-3">
      <div className="flex h-5 gap-0.5" role="img" aria-label={tramos.map((t) => `${t.n} ${t.k}`).join(", ")}>
        {tramos.filter((t) => t.n).map((t) => <div key={t.k} className={cn("min-w-1 rounded-t-[3px]", t.c)} style={{ flex: t.n }} />)}
      </div>
      <div className="mt-1.5 flex gap-0.5">
        {tramos.filter((t) => t.n).map((t) => (
          <div key={t.k} style={{ flex: t.n }} className="min-w-0 text-xs leading-tight">
            <b className="block text-xl font-semibold tabular-nums">{t.n}</b>
            {t.k}
            <span className="block text-muted-foreground">{t.sub}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Tarjeta de dato que lleva a la pantalla correspondiente. */
export function TarjetaDato({ titulo, valor, unidad, aviso, to }: { titulo: string; valor: number | string; unidad?: string; aviso?: boolean; to: "/" }) {
  return (
    <Link to={to} className="block border border-caja border-t-2 border-t-primary bg-card px-3.5 py-2.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
      <span className="block text-xs leading-snug text-muted-foreground">{titulo}</span>
      <span className={cn("mt-0.5 block text-3xl font-bold leading-tight tabular-nums", aviso && "text-warn")}>
        {valor}
        {unidad && <small className="ml-1.5 text-sm font-normal tracking-normal text-muted-foreground">{unidad}</small>}
      </span>
    </Link>
  );
}

/** Línea semanal del % de descartes marcados «Debería haber pasado», con el objetivo del 10 %. */
export function GraficoSemanas({ datos, objetivo = 10 }: { datos: { semana: number; total: number; rescatados: number; pct: number | null }[]; objetivo?: number }) {
  const W = 640, H = 150, l = 30, b = 18, t = 8, r = 12;
  const max = Math.max(15, objetivo + 5, ...datos.map((d) => d.pct ?? 0));
  const x = (i: number) => l + (datos.length === 1 ? 0 : (i * (W - l - r)) / (datos.length - 1));
  const y = (v: number) => H - b - (v / max) * (H - b - t);
  const con = datos.map((d, i) => ({ d, i })).filter((p) => p.d.pct != null);
  return (
    <div className="px-3.5 py-1.5">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Porcentaje semanal de descartes marcados Debería haber pasado, objetivo máximo ${objetivo} %`} className="block h-auto w-full overflow-visible">
        {[0, Math.round(max / 3), Math.round((2 * max) / 3), max].map((v) => (
          <g key={v}>
            <line x1={l} x2={W} y1={y(v)} y2={y(v)} stroke="var(--border)" />
            <text x={l - 5} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">{v} %</text>
          </g>
        ))}
        <line x1={l} x2={W} y1={y(objetivo)} y2={y(objetivo)} stroke="var(--foreground)" strokeDasharray="4 3" />
        <text x={W} y={y(objetivo) - 4} textAnchor="end" className="fill-foreground text-[10px]">objetivo ≤ {objetivo} %</text>
        {con.length > 1 && <polyline fill="none" stroke={AZUL} strokeWidth={2} strokeLinejoin="round" points={con.map((p) => `${x(p.i)},${y(p.d.pct!)}`).join(" ")} />}
        {con.map((p) => (
          <circle key={p.i} cx={x(p.i)} cy={y(p.d.pct!)} r={4} fill={AZUL} stroke="var(--card)" strokeWidth={2}>
            <title>{`${p.i === datos.length - 1 ? "Esta semana" : `Hace ${datos.length - 1 - p.i} sem`} · ${Math.round(p.d.pct!)} % (${p.d.rescatados} de ${p.d.total})`}</title>
          </circle>
        ))}
        {datos.map((d, i) => (
          <text key={d.semana} x={x(i)} y={H - 4} textAnchor="middle" className="fill-muted-foreground text-[10px]">{i === datos.length - 1 ? "esta" : `hace ${datos.length - 1 - i} sem`}</text>
        ))}
      </svg>
    </div>
  );
}

/** Miles de tokens por día. */
export function GraficoTokens({ datos }: { datos: { dia: string; tokens: number }[] }) {
  const W = 640, H = 150, l = 30, b = 18, t = 6;
  const max = Math.max(1000, ...datos.map((d) => d.tokens));
  const y = (v: number) => H - b - (v / max) * (H - b - t);
  const bw = (W - l) / datos.length;
  const k = (v: number) => `${Math.round(v / 1000)} k`;
  return (
    <div className="px-3.5 py-1.5">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Miles de tokens gastados por día" className="block h-auto w-full overflow-visible">
        {[0, max / 2, max].map((v) => (
          <g key={v}>
            <line x1={l} x2={W} y1={y(v)} y2={y(v)} stroke="var(--border)" />
            <text x={l - 5} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">{k(v)}</text>
          </g>
        ))}
        {datos.map((d, i) => (
          <rect key={d.dia} x={l + i * bw + 2} y={y(d.tokens)} width={bw - 4} height={y(0) - y(d.tokens)} rx={2} fill={AZUL}>
            <title>{`${d.dia} · ${d.tokens.toLocaleString("es-ES")} tokens`}</title>
          </rect>
        ))}
        <text x={l + bw / 2} y={H - 4} textAnchor="middle" className="fill-muted-foreground text-[10px]">hace {datos.length - 1} d</text>
        <text x={l + (datos.length - 1) * bw + bw / 2} y={H - 4} textAnchor="middle" className="fill-muted-foreground text-[10px]">hoy</text>
      </svg>
    </div>
  );
}
