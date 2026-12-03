import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` makes ONE self-contained dist/index.html that runs from file:// with the network off.
// Import models with `?inline` (parse with GLTFLoader.parse), SVGs with `?raw`, fonts from @fontsource:
// everything is inlined, nothing is fetched at run time.
export default defineConfig({
  base: './',
  assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.hdr', '**/*.ktx2'],
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    // false: other files you keep in dist/ survive a build
    emptyOutDir: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 100_000,
    cssCodeSplit: false,
    target: 'esnext',
  },
  server: { port: 5173, strictPort: true },
});
