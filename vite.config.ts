import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Inject <link rel="preload"> for the two critical Latin variable fonts
      {
        name: 'preload-critical-fonts',
        transformIndexHtml: {
          order: 'post',
          handler(html, ctx) {
            const tags: Array<{
              tag: string;
              attrs: Record<string, string | boolean>;
              injectTo: 'head';
            }> = [];

            if (ctx.bundle) {
              for (const fileName of Object.keys(ctx.bundle)) {
                if (
                  fileName.includes('bricolage-grotesque-latin-standard-normal') &&
                  fileName.endsWith('.woff2')
                ) {
                  tags.push({
                    tag: 'link',
                    attrs: {
                      rel: 'preload',
                      as: 'font',
                      type: 'font/woff2',
                      crossorigin: true,
                      href: `/${fileName}`,
                    },
                    injectTo: 'head',
                  });
                } else if (
                  fileName.includes('newsreader-latin-standard-normal') &&
                  fileName.endsWith('.woff2')
                ) {
                  tags.push({
                    tag: 'link',
                    attrs: {
                      rel: 'preload',
                      as: 'font',
                      type: 'font/woff2',
                      crossorigin: true,
                      href: `/${fileName}`,
                    },
                    injectTo: 'head',
                  });
                }
              }
            }
            return { html, tags };
          },
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'motion/react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
