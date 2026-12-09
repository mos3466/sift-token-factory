import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In LIVE mode the frontend calls POST /api/scan; Vite forwards it to your Python server.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
});
