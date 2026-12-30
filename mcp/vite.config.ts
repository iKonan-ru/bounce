import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Сервер MCP одним файлом со всеми зависимостями: в образе нужен только Node.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: false,
  resolve: {
    alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) },
  },
  ssr: { noExternal: true },
  build: {
    ssr: 'main.ts',
    outDir: '../dist-mcp',
    emptyOutDir: true,
    target: 'node22',
    minify: true,
  },
});
