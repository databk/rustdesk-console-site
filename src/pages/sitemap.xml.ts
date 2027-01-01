import type { APIRoute } from 'astro';
import { source } from '@/lib/source';
export const prerender = true;
export const GET: APIRoute = ({ site }) => {
  const urls = process.env.FULL_SITE !== '1' ? ['/zh/','/en/','/zh/features/','/en/features/'] : source
    .getLanguages()
    .flatMap(({ language, pages }) => [
      ...['', 'features/', 'community/', 'changelog/', 'download/', 'deploy/'].map(
        (path) => '/' + language + '/' + path,
      ),
      ...pages.map((p) => p.url.replace(/\/?$/, '/')),
    ]);
  const entries = site
    ? urls.map((url) => '<url><loc>' + new URL(url, site).href + '</loc></url>').join('')
    : '';
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      entries +
      '</urlset>',
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
