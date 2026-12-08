import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { leerSitemap, validarUrlSitemap } from '@/lib/sitemapPropio';

export const Route = createFileRoute('/api/public/sitemap-ingesta')({
  server: { handlers: {
    POST: async ({ request }) => {
      const denied = await authenticateCronRequest(request);
      if (denied) return denied;
      try {
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const db = supabaseAdmin as any;
        const cfg = await db.from('config').select('valor').eq('clave', 'sitemap_noticias').maybeSingle();
        const piezas = await leerSitemap(validarUrlSitemap(cfg.data?.valor));
        if (piezas.length) {
          const { error } = await db.from('piezas_publicadas').upsert(piezas, { onConflict: 'url', ignoreDuplicates: true });
          if (error) throw new Error('No se pudo guardar la lectura del sitemap.');
        }
        await db.from('config').upsert({ clave: 'estado_sitemap', valor: new Date().toISOString() }, { onConflict: 'clave' });
        await db.rpc('limpiar_piezas_publicadas');
        console.info(`[sitemap-ingesta] ${piezas.length} piezas leídas.`);
        return Response.json({ piezas_leidas: piezas.length, ejemplo: piezas[0]?.titulo ?? null });
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        const safe = /^(El sitemap|Falta|No se pudo)/.test(message) ? message : 'No se pudo completar la lectura del sitemap.';
        console.error(`[sitemap-ingesta] ${safe}`);
        return Response.json({ error: safe }, { status: 502 });
      }
    },
    GET: async () => new Response('Unauthorized', { status: 401 }),
  } },
});
