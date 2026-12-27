import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const extensions: Record<string, string> = {
  es: 'es.js',
  umd: 'umd.js',
  cjs: 'cjs',
};

export default defineConfig({
  plugins: [vue()],
  build: {
    copyPublicDir: false,
    lib: {
      entry: fileURLToPath(
        new URL('./src/plugins/vue3-columns-resizable/index.ts', import.meta.url)
      ),
      name: 'Vue3ColumnsResizable',
      formats: ['es', 'umd', 'cjs'],
      fileName: (format) => `vue3-columns-resizable.${extensions[format]}`,
    },
  },
});
