import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const NM = path.join(ROOT, 'node_modules');

let removedBytes = 0;
let removedCount = 0;

function removePath(target) {
  try {
    const stat = fs.lstatSync(target);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(target)) {
        removePath(path.join(target, entry));
      }
      fs.rmdirSync(target);
    } else {
      removedBytes += stat.size;
      removedCount += 1;
      fs.unlinkSync(target);
    }
  } catch {
    // Missing or already removed
  }
}

function walkAndPrune(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(NM, full).split(path.sep).join('/');

    if (entry.isSymbolicLink()) continue;

    if (entry.isDirectory()) {
      // Remove build cache and non-runtime test/docs/example folders inside node_modules
      if (
        rel === '.vite' ||
        rel === '.cache' ||
        /^(test|tests|__tests__|docs|doc|example|examples)$/.test(entry.name)
      ) {
        removePath(full);
        continue;
      }

      // Remove unused Zego extension modules (only core WebRTC audio is imported)
      if (
        /^zego-express-engine-webrtc\/(background-process|copyrighted-music|voice-changer|aidenoise|stream-compositor)$/.test(
          rel
        )
      ) {
        removePath(full);
        continue;
      }

      // Remove unused lucide-react legacy UMD/CJS bundles (Vite resolves dist/esm)
      if (/^lucide-react\/dist\/(umd|cjs)$/.test(rel)) {
        removePath(full);
        continue;
      }

      // Remove unused Tailwind WASM fallback on Linux x64 (native oxide-linux-x64-gnu is used)
      if (rel === '@tailwindcss/oxide-wasm32-wasi') {
        removePath(full);
        continue;
      }

      // Remove unused Capacitor CLI and its CLI-only dependencies (not imported at build or runtime)
      if (
        /^(@capacitor\/cli|native-run|xml2js|plist|xmlbuilder|sax|@ionic)$/.test(rel)
      ) {
        removePath(full);
        continue;
      }

      // Remove unused @google/genai browser/tokenizer/vertex builds (server.ts imports Node ESM only)
      if (/^@google\/genai\/dist\/(web|tokenizer|vertex_internal)$/.test(rel)) {
        removePath(full);
        continue;
      }

      // Remove unused Firebase compat / non-browser platform directories & unused Firebase products
      if (
        /^@firebase\/(ai|analytics|app-check|data-connect|functions|installations|messaging|performance|remote-config|storage|auth-compat|database-compat|firestore-compat|app-compat)$/.test(
          rel
        ) ||
        /^firebase\/(ai|analytics|app-check|data-connect|functions|installations|messaging|performance|remote-config|storage|compat)$/.test(
          rel
        ) ||
        /^@firebase\/(auth|firestore|database)\/dist\/(rn|cordova|node|web-extension-cjs|web-extension-esm)$/.test(
          rel
        ) ||
        /^@firebase\/firestore\/dist\/(lite|pipelines|intermediate|firestore)$/.test(rel)
      ) {
        // Keep package.json metadata minimal for unused @firebase subpackages to preserve module resolution if queried
        if (/^@firebase\/[^/]+$/.test(rel) || /^firebase\/[^/]+$/.test(rel)) {
          try {
            for (const sub of fs.readdirSync(full)) {
              if (sub !== 'package.json') removePath(path.join(full, sub));
            }
          } catch {
            // ignore
          }
          continue;
        }
        removePath(full);
        continue;
      }

      walkAndPrune(full);
      continue;
    }

    // Files: skip LICENSE files
    if (/license/i.test(entry.name)) continue;

    // 1. Source maps (never needed at build or runtime)
    if (entry.name.endsWith('.map')) {
      removePath(full);
      continue;
    }

    // 2. Non-license markdown / changelog / readme files
    if (/\.(md|markdown)$/i.test(entry.name)) {
      removePath(full);
      continue;
    }

    // 3. Unused lottie-web player builds (main entry uses build/player/lottie.js)
    if (
      rel.startsWith('lottie-web/build/player/') &&
      entry.name !== 'lottie.js' &&
      entry.name !== 'lottie.min.js'
    ) {
      removePath(full);
      continue;
    }

    // 4. Unused lucide-react duplicate declaration files
    if (
      rel === 'lucide-react/dynamic.d.ts' ||
      rel === 'lucide-react/dynamicIconImports.d.ts' ||
      rel === 'lucide-react/dist/lucide-react.prefixed.d.ts' ||
      rel === 'lucide-react/dist/lucide-react.suffixed.d.ts'
    ) {
      removePath(full);
      continue;
    }

    // 4b. Unused @google/genai CJS / generic bundles (server.ts uses Node ESM dist/node/index.mjs)
    if (
      rel === '@google/genai/dist/index.cjs' ||
      rel === '@google/genai/dist/index.mjs' ||
      rel === '@google/genai/dist/node/index.cjs'
    ) {
      removePath(full);
      continue;
    }

    // 5. Unused @firebase/firestore React Native / Node / CJS / pipelines runtime bundles & unused pipeline declarations
    if (
      rel.startsWith('@firebase/firestore/dist/') &&
      ((!entry.name.endsWith('.d.ts') &&
        (/\.(rn|node)\.(js|mjs|cjs)$/.test(entry.name) ||
          /\.node\.(cjs\.js|mjs)$/.test(entry.name) ||
          /\.cjs\.js$/.test(entry.name) ||
          entry.name.startsWith('pipelines.') ||
          entry.name === 'pipelines_extra_lib.txt')) ||
        entry.name === 'internal.pipelines.d.ts' ||
        entry.name === 'private.pipelines.d.ts' ||
        entry.name === 'pipelines.d.ts')
    ) {
      removePath(full);
      continue;
    }

    // 5b. Unused root Firebase CDN global scripts (Vite resolves firebase/{app,auth,database,firestore} subpaths)
    if (/^firebase\/firebase-.*\.js$/.test(rel)) {
      removePath(full);
      continue;
    }

    // 6. Unused @firebase/auth React Native / Node / Cordova bundles
    if (
      rel.startsWith('@firebase/auth/dist/') &&
      !entry.name.endsWith('.d.ts') &&
      /\.(rn|node)\.(js|mjs|cjs)$/.test(entry.name)
    ) {
      removePath(full);
      continue;
    }

    // 7. Unused @firebase/database Node/standalone bundles
    if (
      rel.startsWith('@firebase/database/dist/') &&
      !entry.name.endsWith('.d.ts') &&
      (entry.name.includes('.node.') || entry.name.includes('.standalone.'))
    ) {
      removePath(full);
      continue;
    }
  }
}

if (fs.existsSync(NM)) {
  walkAndPrune(NM);
}

console.log(
  `[prune-build] Removed ${removedCount} non-runtime files from node_modules (${(
    removedBytes /
    1024 /
    1024
  ).toFixed(2)} MB freed)`
);
