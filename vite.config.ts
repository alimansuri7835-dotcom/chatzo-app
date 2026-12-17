import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

/**
 * Stamps a unique build timestamp into the emitted dist/sw.js so every
 * published Chatzo release is automatically detected by installed PWAs
 * and cleans up older Cache Storage versions.
 */
function stampBuildArtifactsPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'chatzo-stamp-build-artifacts',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir || 'dist';
    },
    closeBundle() {
      const buildStamp = new Date()
        .toISOString()
        .replace(/[-:TZ.]/g, '')
        .slice(0, 14);

      const swDistPath = path.resolve(__dirname, outDir, 'sw.js');
      if (fs.existsSync(swDistPath)) {
        const rawSw = fs.readFileSync(swDistPath, 'utf8');
        const stampedSw = rawSw.replace(/__CHATZO_SW_BUILD_VERSION__/g, buildStamp);
        if (stampedSw !== rawSw) {
          fs.writeFileSync(swDistPath, stampedSw, 'utf8');
        }
      }

      const indexDistPath = path.resolve(__dirname, outDir, 'index.html');
      if (fs.existsSync(indexDistPath)) {
        const rawHtml = fs.readFileSync(indexDistPath, 'utf8');
        const stampedHtml = rawHtml.replace(/__CHATZO_PAGE_BUILD_ID__/g, buildStamp);
        if (stampedHtml !== rawHtml) {
          fs.writeFileSync(indexDistPath, stampedHtml, 'utf8');
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: '/',
    plugins: [react(), tailwindcss(), stampBuildArtifactsPlugin()],
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
            if (id.includes('lottie-web') || id.includes('svgaplayerweb')) {
              return 'vendor-anim';
            }
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
            return 'vendor-misc';
          },
        },
      },
    },
    resolve: {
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
