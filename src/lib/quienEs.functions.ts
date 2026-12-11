// «Quién es» según Wikipedia, para la ficha de una alerta que no trae ni noticia ni descripción (sobre todo alertas
// antiguas o en las que la búsqueda falló al crearlas). Solo para usuarios del equipo; la consulta a Wikipedia la hace
// el servidor, con la identificación genérica y un límite de 3 s. No guarda nada.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ResumenWikipedia } from "./contexto";

type Ctx = {
  supabase: { rpc: (f: "es_equipo") => PromiseLike<{ data: unknown; error: unknown }> };
};

export const buscarQuienEs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entidad?: unknown }) => {
    const entidad = typeof d?.entidad === "string" ? d.entidad.trim() : "";
    if (!entidad || entidad.length > 200) throw new Error("Tema no válido");
    return { entidad };
  })
  .handler(async ({ data, context }): Promise<ResumenWikipedia | null> => {
    const { data: equipo, error } = await (context as unknown as Ctx).supabase.rpc("es_equipo");
    if (error || equipo !== true) throw new Error("Sin permiso");
    const { sinPrefijo } = await import("./contexto");
    const { buscarResumenWikipedia } = await import("./contexto.server");
    return buscarResumenWikipedia(sinPrefijo(data.entidad));
  });
