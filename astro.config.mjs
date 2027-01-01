import { defineConfig } from 'astro/config';
import fumadocs from '@fumadocs/astro';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';
// Keep work-in-progress routes out of the public build.
const extended = {
  name: 'console-preview',
  hooks: {
    'astro:config:setup'({ injectRoute }) {
      if (process.env.FULL_SITE !== '1') return;
      for (const [pattern, file] of Object.entries({
        '/[...lang]/[section]': 'Section.astro',
        '/[...lang]/docs/[...slug]': 'Docs.astro',
        '/api/mcp': 'mcp.ts',
        '/api/search': 'search.ts',
        '/[...path]': 'llms.ts',
      }))
        injectRoute({ pattern, entrypoint: './src/extended/' + file });
    },
  },
};
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [extended, fumadocs({ components: './src/components/mdx.tsx' })],
  vite: {
    plugins: [tailwindcss()],
  },
});
