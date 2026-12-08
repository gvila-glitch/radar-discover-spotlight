import { describe, expect, it } from 'vitest';
import { parseSitemapNoticias, validarUrlSitemap, leerSitemap } from './sitemapPropio';
const ahora = new Date('2026-12-08T20:00:00Z');
const xml = `<?xml version="1.0"?><urlset xmlns="x" xmlns:news="n">
<url><loc>https://ej.es/a_1.html</loc><news:news><news:title>Tema A &amp; B</news:title><news:publication_date>2026-12-08T19:57:50+01:00</news:publication_date></news:news></url>
<url><loc>https://ej.es/b_2.html</loc><news:news><news:title>Nuevo</news:title><news:publication_date>2026-12-08T19:00:00Z</news:publication_date></news:news></url>
<url><loc>https://ej.es/vieja.html</loc><news:news><news:title>Vieja</news:title><news:publication_date>2026-11-01T10:00:00Z</news:publication_date></news:news></url>
<url><loc>http://ej.es/http.html</loc><news:news><news:title>Sin https</news:title><news:publication_date>2026-12-08T19:00:00Z</news:publication_date></news:news></url></urlset>`;
describe('sitemap propio', () => {
  it('lee piezas recientes, ordenadas, y descarta viejas o sin https', () => {
    const r = parseSitemapNoticias(xml, ahora);
    expect(r.map(p => p.titulo)).toEqual(['Nuevo', 'Tema A & B']);
  });
  it('rechaza DOCTYPE y estructuras raras', () => {
    expect(() => parseSitemapNoticias('<!DOCTYPE x><urlset/>', ahora)).toThrow();
    expect(() => parseSitemapNoticias('<rss/>', ahora)).toThrow(/estructura/);
  });
  it('valida la URL configurada', () => {
    expect(() => validarUrlSitemap(undefined)).toThrow(/Falta/);
    expect(() => validarUrlSitemap('http://a.es/x.xml')).toThrow(/https/);
    expect(validarUrlSitemap(' https://a.es/x.xml ')).toBe('https://a.es/x.xml');
  });
  it('traduce errores HTTP', async () => {
    await expect(leerSitemap('https://a.es/x', (async () => new Response('', { status: 500 })) as typeof fetch)).rejects.toThrow(/HTTP 500/);
  });
});
