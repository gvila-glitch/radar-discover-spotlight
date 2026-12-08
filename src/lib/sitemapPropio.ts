import { XMLParser, XMLValidator } from 'fast-xml-parser';

export const SITEMAP_TIMEOUT_MS = 10_000;
export const VENTANA_HORAS = 72;
export type PiezaPublicada = { url: string; titulo: string; publicada_en: string };

// La URL del sitemap NO está en el código (el repositorio es público): vive en la tabla config, clave «sitemap_noticias».
export function validarUrlSitemap(valor: unknown): string {
  if (typeof valor !== 'string') throw new Error('Falta configurar el sitemap de noticias.');
  let url: URL;
  try { url = new URL(valor.trim()); } catch { throw new Error('El sitemap de noticias configurado no es una URL válida.'); }
  if (url.protocol !== 'https:') throw new Error('El sitemap de noticias debe usar https.');
  return url.toString();
}

export function parseSitemapNoticias(xml: string, ahora: Date = new Date()): PiezaPublicada[] {
  if (XMLValidator.validate(xml) !== true || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('El sitemap devolvió un XML no válido.');
  const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: true,
    isArray: (_n, path) => path === 'urlset.url' });
  const doc = parser.parse(xml) as { urlset?: { url?: Record<string, any>[] } };
  const urls = doc.urlset?.url;
  if (!urls) throw new Error('El sitemap no tiene la estructura esperada de noticias.');
  const limite = ahora.getTime() - VENTANA_HORAS * 3_600_000;
  const out: PiezaPublicada[] = [];
  for (const u of urls) {
    const news = u['news:news'] ?? u['news'] ?? {};
    const titulo = String(news['news:title'] ?? news.title ?? '').trim();
    const fecha = new Date(String(news['news:publication_date'] ?? news.publication_date ?? u['lastmod'] ?? ''));
    const loc = String(u['loc'] ?? '').trim();
    if (!titulo || !loc.startsWith('https://') || Number.isNaN(fecha.getTime()) || fecha.getTime() < limite) continue;
    out.push({ url: loc, titulo, publicada_en: fecha.toISOString() });
  }
  return out.sort((a, b) => b.publicada_en.localeCompare(a.publicada_en));
}

export async function leerSitemap(url: string, fetchFn: typeof fetch = fetch): Promise<PiezaPublicada[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SITEMAP_TIMEOUT_MS);
  try {
    const r = await fetchFn(url, { headers: { 'User-Agent': 'rss-reader/1.0' }, signal: controller.signal });
    if (!r.ok) throw new Error(`El sitemap respondió con HTTP ${r.status}.`);
    return parseSitemapNoticias(await r.text());
  } catch (e) {
    if (controller.signal.aborted) throw new Error('El sitemap excedió el tiempo de espera de 10 segundos.');
    if (e instanceof Error && /^El sitemap/.test(e.message)) throw e;
    throw new Error('No se pudo leer el sitemap de noticias.');
  } finally { clearTimeout(timer); }
}
