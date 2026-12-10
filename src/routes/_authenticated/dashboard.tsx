import { CabeceraApp } from "@/components/radar/Nav";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";
import { listAlertas } from "@/lib/alertasRepo";
import { hora24 } from "@/lib/fechas";
import { nombreVisible } from "@/lib/metricas";
import { alertasPorDia, alertasPorHora, altasConVentana, altasTarde, horaDe, llegadaPendientes } from "@/lib/dashboard";
import { esAdmin } from "@/lib/configRepo";
import { listarDescartes } from "@/lib/descartes.functions";
import { diaMadrid } from "@/lib/descartes";
import { descartesPorSemana, SEMANAS } from "@/lib/dashboardIA";
import { leerTokensPorDia } from "@/lib/usoLlm.functions";
import { Indicadores } from "@/components/radar/Indicadores";
import { usePiezasPorAlerta } from "@/components/radar/usePiezas";
import { useDominioPropio } from "@/components/radar/useDominioPropio";
import { llegadaAlerta } from "@/lib/llegadaNuestra";
import { leerEstadoFuentes } from "@/lib/estadoFuentes.functions";
import { evaluarFuentes } from "@/lib/estadoFuentes";
import { EstadoFuentes, FranjaEstado } from "@/components/radar/EstadoFuentes";
import { BarraLlegada, CajaGrafico, COLORES, GraficoDias, GraficoHoras, GraficoSemanas, GraficoTokens, Leyenda, TarjetaDato } from "@/components/radar/GraficosDashboard";

export const Route = createFileRoute("/_authenticated/dashboard")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Dashboard · Radar Discover" },
      { name: "description", content: "Qué necesita atención y cómo está el radar." },
      { property: "og:title", content: "Dashboard · Radar Discover" },
      { property: "og:description", content: "Qué necesita atención y cómo está el radar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

const DIAS = 14;

export function Dashboard() {
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["alertas", `${DIAS}d`],
    queryFn: () => listAlertas(new Date(Date.now() - (DIAS + 1) * 86_400_000)),
  });
  const pedirFuentes = useServerFn(leerEstadoFuentes);
  const fuentesQ = useQuery({ queryKey: ["estado-fuentes"], queryFn: () => pedirFuentes(), refetchInterval: 5 * 60_000 });
  const pedirDescartes = useServerFn(listarDescartes);
  const descartesQ = useQuery({
    queryKey: ["descartes", "dashboard"],
    queryFn: () => pedirDescartes({ data: { desde: diaMadrid(new Date(Date.now() - SEMANAS * 7 * 86_400_000)), todos: true } }),
  });
  const adminQ = useQuery({ queryKey: ["es-admin"], queryFn: esAdmin });
  const pedirTokens = useServerFn(leerTokensPorDia);
  const tokensQ = useQuery({ queryKey: ["tokens-dia"], queryFn: () => pedirTokens(), enabled: adminQ.data === true });
  const semanas = useMemo(() => (descartesQ.data ? descartesPorSemana(descartesQ.data) : null), [descartesQ.data]);
  const fuertesSemana = useMemo(() => {
    const desde = diaMadrid(new Date(Date.now() - 7 * 86_400_000));
    return (descartesQ.data ?? []).filter((x) => x.fuerte && x.veredicto == null && x.dia >= desde).length;
  }, [descartesQ.data]);
  const { piezas, disponible: hayPiezas } = usePiezasPorAlerta(data);
  const ahora = Date.now();
  const fuentes = useMemo(() => (fuentesQ.data ? evaluarFuentes(fuentesQ.data) : null), [fuentesQ.data]);
  const propio = useDominioPropio();
  const d = useMemo(() => {
    const ventana = altasConVentana(data, Date.now(), propio);
    return {
      ventana,
      tarde: altasTarde(data, propio),
      pendientes: data.filter((a) => a.estado === "pendiente").length,
      horas: alertasPorHora(data),
      dias: alertasPorDia(data, DIAS),
      llegada: llegadaPendientes(data, propio),
    };
  }, [data, propio]);
  const horaActual = horaDe(new Date().toISOString());
  return (
    <div className="min-h-screen">
      <CabeceraApp />
      <main className="w-full px-4 py-5 lg:px-6">
        <h2 className="border-b-2 border-editorial-rule pb-3 text-3xl font-bold">Dashboard</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Lo que necesita atención y cómo está el radar.</p>
        {fuentes && <FranjaEstado fuentes={fuentes} />}
        {isError ? (
          <p role="alert" className="mt-5 text-sm text-destructive">No se pudieron cargar las alertas. Inténtalo de nuevo.</p>
        ) : isLoading ? (
          <p className="mt-5 text-sm text-muted-foreground">Cargando…</p>
        ) : (
          <>
            <h3 className="mb-3 mt-5 border-b border-caja pb-2 text-xs font-bold uppercase text-foreground">Requiere atención</h3>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <TarjetaDato to="/" titulo="Altas por valorar con ventana abierta" valor={d.ventana.length} />
              <TarjetaDato to="/" titulo="Altas que se han quedado «tarde»" valor={d.tarde.length} aviso={d.tarde.length > 0} />
              {hayPiezas && <TarjetaDato to="/" titulo="Posibles piezas nuestras ya publicadas" valor={data.filter((a) => a.estado === "pendiente" && piezas.has(a.id)).length} unidad="por confirmar" />}
              {descartesQ.data && <TarjetaDato to="/" titulo="Descartes de la IA con señal fuerte (7 días)" valor={fuertesSemana} />}
              <TarjetaDato to="/" titulo="Pendientes de valorar en total" valor={d.pendientes} />
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-[5fr_5fr_4fr]">
              <CajaGrafico titulo="Alertas emitidas por hora" detalle="hoy">
                <GraficoHoras datos={d.horas} horaActual={horaActual} />
                <Leyenda items={[{ color: COLORES.alta, texto: "Alta" }, { color: COLORES.media, texto: "Media" }]} />
              </CajaGrafico>
              <CajaGrafico titulo="Alertas emitidas por día" detalle={`últimos ${DIAS} días`}>
                <GraficoDias datos={d.dias} />
                <Leyenda items={[{ color: "color-mix(in oklab, var(--ok) 25%, white)", texto: "Franja objetivo (3–8 al día)" }]} />
              </CajaGrafico>
              <CajaGrafico titulo="Llegada de las pendientes">
                <BarraLlegada datos={d.llegada} />
                <h4 className="px-3.5 pt-3 text-sm font-semibold">Altas con ventana abierta</h4>
                {d.ventana.length ? (
                  <ul className="mt-1 pb-2 text-sm">
                    {d.ventana.slice(0, 4).map((a) => (
                      <li key={a.id}>
                        <Link to="/" className="flex items-baseline gap-2 border-t px-3.5 py-1.5 hover:bg-muted">
                          <b className="min-w-0 truncate">{nombreVisible(a.entidad)}</b>
                          <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                            <span className="text-ok">{llegadaAlerta(a, propio).label}</span> · {hora24(a.creada_en)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-3.5 pb-3 pt-1 text-sm text-muted-foreground">Ahora mismo no hay ninguna.</p>
                )}
              </CajaGrafico>
            </div>
            <h3 className="mb-3 mt-5 border-b border-caja pb-2 text-xs font-bold uppercase text-foreground">¿Está el radar sano?</h3>
            {fuentes ? (
              <div className="grid gap-3 lg:grid-cols-2">
                <EstadoFuentes fuentes={fuentes} ahora={ahora} />
                {semanas && (
                  <CajaGrafico titulo="Descartes de la IA marcados «Debería haber pasado»" detalle={`últimas ${SEMANAS} semanas`}>
                    <GraficoSemanas datos={semanas} />
                    <Leyenda items={[{ color: COLORES.alta, texto: "% de los descartes de cada semana" }]} />
                  </CajaGrafico>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{fuentesQ.isError ? "No se pudo leer el estado de las fuentes." : "Cargando el estado de las fuentes…"}</p>
            )}
            {adminQ.data === true && (
              <details className="mt-6 border border-caja bg-card">
                <summary className="cursor-pointer px-3.5 py-2 text-sm font-medium text-muted-foreground">
                  Indicadores del piloto <span className="text-xs font-normal">· solo administradores</span>
                </summary>
                <div className="space-y-3 border-t p-3.5">
                  <Indicadores alertas={data} />
                  {tokensQ.data && (
                    <CajaGrafico titulo="Consumo de la IA" detalle="miles de tokens por día" className="max-w-3xl">
                      <GraficoTokens datos={tokensQ.data} />
                    </CajaGrafico>
                  )}
                </div>
              </details>
            )}
          </>
        )}
      </main>
    </div>
  );
}
