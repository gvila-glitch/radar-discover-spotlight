// Nuestro dominio (para saber cuándo un medio en Discover somos nosotros). No está en el código: el repositorio es público;
// se lee de la tabla config, clave «dominio_propio», y solo lo recibe quien es del equipo.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dominioDe } from "./discoverMap";

type Ctx = { supabase: { rpc: (f: "es_equipo") => PromiseLike<{ data: unknown; error: unknown }> } };

export const leerDominioPropio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<string | null> => {
    const { data: equipo, error } = await (context as unknown as Ctx).supabase.rpc("es_equipo");
    if (error || equipo !== true) throw new Error("Sin permiso");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data } = await db.from("config").select("valor").eq("clave", "dominio_propio").maybeSingle();
    return dominioDe(data?.valor ?? null);
  });
