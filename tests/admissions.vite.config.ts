// Browser smoke-test server only. Production builds never import these fixtures.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  plugins: [react()],
  resolve: { alias: [
    { find: '@/lib/supabase', replacement: fileURLToPath(new URL('./admissions-browser-fixture.ts', import.meta.url)) },
    { find: '@', replacement: fileURLToPath(new URL('../src', import.meta.url)) },
  ] },
  server: { host: '127.0.0.1', port: 8082, strictPort: true },
});
