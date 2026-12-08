// Uso de la IA (tokens por llamada). Solo para administradores: comprueba es_admin y lee con el cliente privilegiado.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { tokensPorDia, type PuntoTokens } from "./dashboardIA";

type Ctx = { supabase: { rpc: (f: "es_admin") => PromiseLike<{ data: unknown; error: unknown }> } };
const DIAS = 14;

export const leerTokensPorDia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PuntoTokens[]> => {
    const { data: admin, error } = await (context as unknown as Ctx).supabase.rpc("es_admin");
    if (error || admin !== true) throw new Error("Sin permiso");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const desde = new Date(Date.now() - (DIAS + 1) * 86_400_000).toISOString();
    const { data, error: e } = await db.from("uso_llm").select("creado_en,tokens_entrada,tokens_salida").gte("creado_en", desde).limit(10000);
    if (e) throw new Error("No se pudo leer el uso de la IA.");
    return tokensPorDia(data ?? [], DIAS);
  });
