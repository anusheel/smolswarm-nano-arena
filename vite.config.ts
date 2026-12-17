import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { compileSwarmDeterministic, extractRequestInput } from './src/lib/swarmCore.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function localSwarmApiPlugin(): Plugin {
  return {
    name: 'local-swarm-api',
    configureServer(server) {
      server.middlewares.use('/api/swarm', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          const startedAt = Date.now();
          try {
            const { prompt, studentId } = extractRequestInput(body);
            if (!prompt) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'A non-empty problem prompt is required.' }));
              return;
            }
            const compiled = compileSwarmDeterministic(prompt, { studentId });
            const latencyMs = Math.max(2, Date.now() - startedAt);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ...compiled,
                engine: 'deterministic-fallback',
                latencyMs,
              })
            );
          } catch {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localSwarmApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
