import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  base: process.env.IFWEE_BASE_PATH || '/',
  root: fileURLToPath(new URL('.',import.meta.url)),
  envDir: fileURLToPath(new URL('../../',import.meta.url)),
  build: {outDir:'dist',emptyOutDir:true},
  server:{host:'127.0.0.1',port:4173,strictPort:true},
  preview:{host:'127.0.0.1',port:4173,strictPort:true}
});
