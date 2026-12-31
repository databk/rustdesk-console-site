import type { APIRoute } from 'astro';
export const prerender = true;
export const GET: APIRoute = ({ site }) =>
  new Response(
    site
      ? 'User-agent: *\nAllow: /\nSitemap: ' + new URL('/sitemap.xml', site).href + '\n'
      : 'User-agent: *\nDisallow: /\n',
    { headers: { 'Content-Type': 'text/plain' } },
  );
