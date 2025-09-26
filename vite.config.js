import { defineConfig } from 'vite';

export default defineConfig({
  // DELETE or COMMENT OUT the 'root: "src"' line entirely.
  // The default behavior (project root) is correct for your file structure.
  build: {
    outDir: '../dist',
    emptyOutDir: true
  },
  server: {
    port: 3000
  }
});