import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ cookies, request }) => {
  const saved = cookies.get('language')?.value;
  const lang =
    saved === 'en' || saved === 'zh'
      ? saved
      : /^zh\b/i.test(request.headers.get('accept-language') ?? '')
        ? 'zh'
        : 'en';
  return new Response(null, {
    status: 302,
    headers: { Location: '/' + lang + '/', 'Cache-Control': 'private, no-store' },
  });
};
