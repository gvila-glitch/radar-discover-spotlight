// «Quién es» según Wikipedia, para la ficha de una alerta que no trae ni noticia ni descripción (sobre todo alertas
// antiguas o en las que la búsqueda falló al crearlas). El artículo lo elige la IA entre varios candidatos con las
// pistas de la alerta (así no sale un homónimo). Solo para usuarios del equipo; no guarda nada.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ResumenWikipedia } from "./contexto";

type Ctx = {
  supabase: { rpc: (f: "es_equipo") => PromiseLike<{ data: unknown; error: unknown }> };
};

export const buscarQuienEs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entidad?: unknown; pistas?: unknown }) => {
    const entidad = typeof d?.entidad === "string" ? d.entidad.trim() : "";
    if (!entidad || entidad.length > 200) throw new Error("Tema no válido");
    const pistas = typeof d?.pistas === "string" ? d.pistas.slice(0, 600) : "";
    return { entidad, pistas };
  })
  .handler(async ({ data, context }): Promise<ResumenWikipedia | null> => {
    const { data: equipo, error } = await (context as unknown as Ctx).supabase.rpc("es_equipo");
    if (error || equipo !== true) throw new Error("Sin permiso");
    const { sinPrefijo } = await import("./contexto");
    const { quienEsVerificado } = await import("./quienEsWikipedia.server");
    const r = await quienEsVerificado([{ clave: "1", tema: sinPrefijo(data.entidad), pistas: data.pistas }]);
    return r.get("1") ?? null;
  });
