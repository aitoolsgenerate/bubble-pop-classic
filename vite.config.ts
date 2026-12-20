import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function collectPrecacheAssets(dir: string, rootDir: string, out: string[] = []): string[] {
  const allowedExts = new Set([
    '.html',
    '.js',
    '.css',
    '.png',
    '.svg',
    '.webp',
    '.woff',
    '.woff2',
    '.webmanifest',
  ]);
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(rootDir, full).replace(/\\/g, '/');
    // Skip reference screenshots and service-worker.js itself
    if (rel.startsWith('assets/aistudio') || rel.startsWith('src/assets')) continue;
    if (rel === 'service-worker.js') continue;
    if (entry.isDirectory()) {
      collectPrecacheAssets(full, rootDir, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (allowedExts.has(ext)) {
        out.push(`./${rel}`);
      }
    }
  }
  return out;
}

export default defineConfig(() => {
  return {
    // Relative base works on ANY GitHub Pages repository subpath
    // (https://<user>.github.io/<repo>/), custom domains, and root hosting.
    base: './',
    plugins: [
      react(),
      tailwindcss(),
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
      // Inject exact hashed Vite build output list + unique version into dist/service-worker.js
      {
        name: 'inject-pwa-precache',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const swPath = path.join(distDir, 'service-worker.js');
          if (!fs.existsSync(swPath)) {
            return;
          }
          const assets = Array.from(new Set(['./', ...collectPrecacheAssets(distDir, distDir)])).sort();
          const hash = crypto
            .createHash('sha256')
            .update(assets.join('|'))
            .digest('hex')
            .slice(0, 10);
          let swContent = fs.readFileSync(swPath, 'utf8');
          swContent = swContent.replace(
            /const CACHE_VERSION = '[^']+';/,
            `const CACHE_VERSION = 'bubble-pop-classic-${hash}';`
          );
          swContent = swContent.replace(
            /const PRECACHE_ASSETS = \/\*__PRECACHE_ASSETS__\*\/ \[[\s\S]*?\];/,
            `const PRECACHE_ASSETS = ${JSON.stringify(assets, null, 2)};`
          );
          fs.writeFileSync(swPath, swContent, 'utf8');
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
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
