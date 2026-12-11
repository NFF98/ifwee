import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('.',import.meta.url);
export default defineConfig(({ mode }) => ({
  base: process.env.IFWEE_BASE_PATH || '/',
  root: fileURLToPath(root),
  envDir: fileURLToPath(new URL('../../',import.meta.url)),
  build: {outDir:'dist',emptyOutDir:true,...(mode==='browser-verification'?{rollupOptions:{
    input:['index.html',...readdirSync(new URL('test-fixtures/',root))
      .filter(name=>name.endsWith('.html')).map(name=>'test-fixtures/'+name)].map(file=>fileURLToPath(new URL(file,root))),
  }}:{})},
  server:{host:'127.0.0.1',port:4173,strictPort:true},
  preview:{host:'127.0.0.1',port:4173,strictPort:true}
}));
