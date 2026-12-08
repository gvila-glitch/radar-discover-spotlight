// Estado de las fuentes para el dashboard. Comprueba que quien pregunta es del equipo y lee con el cliente privilegiado
// SOLO las horas de lectura (nunca el contenido): las tablas de fuentes no son legibles para el panel.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { agruparMarcas, type IdFuente, type LecturaFuente } from "./estadoFuentes";

type Ctx = { supabase: { rpc: (f: "es_equipo") => PromiseLike<{ data: unknown; error: unknown }> } };
const VENTANA_H = 24;

export const leerEstadoFuentes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LecturaFuente[]> => {
    const { data: equipo, error } = await (context as unknown as Ctx).supabase.rpc("es_equipo");
    if (error || equipo !== true) throw new Error("Sin permiso");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const desde = new Date(Date.now() - VENTANA_H * 3_600_000).toISOString();

    async function tabla(id: IdFuente, nombre: "x_tendencias" | "trends" | "snoop_articulos" | "wikipedia_picos", col: "capturado_en" | "recibido_en"): Promise<LecturaFuente> {
      const q = db.from(nombre as "trends") as unknown as {
        select: (c: string) => { gte: (c: string, v: string) => { order: (c: string, o: { ascending: boolean }) => { limit: (n: number) => PromiseLike<{ data: Record<string, string>[] | null }> } };
          order: (c: string, o: { ascending: boolean }) => { limit: (n: number) => PromiseLike<{ data: Record<string, string>[] | null }> } };
      };
      const [recientes, ultima] = await Promise.all([
        q.select(col).gte(col, desde).order(col, { ascending: false }).limit(3000),
        q.select(col).order(col, { ascending: false }).limit(1),
      ]);
      return { id, ultima: ultima.data?.[0]?.[col] ?? null, marcas: agruparMarcas((recientes.data ?? []).map((r) => r[col] as string), id === "snoop" ? 10 : 1) };
    }

    const sitemap = await db.from("config").select("valor").eq("clave", "estado_sitemap").maybeSingle();
    const t = sitemap.data?.valor ? Date.parse(sitemap.data.valor) : NaN;
    const lecturaSitemap: LecturaFuente = { id: "sitemap", ultima: Number.isNaN(t) ? null : new Date(t).toISOString(), marcas: [] };
    return [
      await tabla("x", "x_tendencias", "capturado_en"),
      await tabla("trends", "trends", "capturado_en"),
      await tabla("wikipedia", "wikipedia_picos", "capturado_en"),
      await tabla("snoop", "snoop_articulos", "recibido_en"),
      lecturaSitemap,
    ];
  });
