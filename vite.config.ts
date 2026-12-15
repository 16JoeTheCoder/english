import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
// In dev, /api goes to `wrangler pages dev dist --port 8788` (Functions + local D1).
export default defineConfig({ plugins: [preact()], build: { target: 'es2022' }, server: { proxy: { '/api': 'http://localhost:8788' } } });
