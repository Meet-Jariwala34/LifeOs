import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { resolveApiUrl } from './src/config/apiUrl.mjs';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  if (command === 'build' && mode === 'production') {
    resolveApiUrl(env.VITE_API_BACKEND_URL, { production: true });
  }
  return { plugins: [react(), tailwindcss()] };
});
