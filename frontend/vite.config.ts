import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/** Origem da API quando ela fica em outro domínio (VITE_API_URL); senão, mesma origem. */
const apiOrigin = (() => {
  try {
    return process.env.VITE_API_URL ? new URL(process.env.VITE_API_URL).origin : '';
  } catch {
    return '';
  }
})();

/**
 * Content-Security-Policy do app. Scripts: só os do próprio site + o script inline do tema,
 * liberado pelo hash SHA-256 exato (sem 'unsafe-inline'). Estilos inline são necessários
 * para as animações (atributo style), mas não executam código.
 */
function csp(inlineHashes: string[]): string {
  return [
    "default-src 'self'",
    `script-src 'self' ${inlineHashes.map((h) => `'sha256-${h}'`).join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    `connect-src 'self' ${apiOrigin}`.trim(),
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
};

/** Arquivo do build com os headers que o servidor de produção envia nas páginas (lido pelo NestJS). */
const HEADERS_MANIFEST = '.security-headers.json';

/**
 * Só no build: injeta a CSP como <meta> com os hashes dos scripts inline do index.html e grava
 * dist/.security-headers.json (SECURITY_HEADERS + CSP completa), que a API usa ao servir o front.
 */
function cspMeta(): Plugin {
  let hashes: string[] = [];
  return {
    name: 'lastro-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // O navegador normaliza CRLF → LF ao ler o HTML e calcula o hash sobre o texto já
        // normalizado: sem isso, um index.html com CRLF (checkout no Windows) gera hash errado
        // e o script do tema é bloqueado pela própria CSP.
        hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) =>
          createHash('sha256').update(m[1].replace(/\r\n?/g, '\n'), 'utf8').digest('base64'),
        );
        // frame-ancestors não vale em <meta>: vem do header (preview/servidor)
        const policy = csp(hashes).replace("; frame-ancestors 'none'", '');
        const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`;
        // logo depois do <meta charset> (que precisa vir primeiro no <head>)
        return html.replace(/(<meta charset="[^"]+"\s*\/?>)/i, `$1\n    ${meta}`);
      },
    },
    writeBundle(options) {
      const headers = { ...SECURITY_HEADERS, 'Content-Security-Policy': csp(hashes) };
      writeFileSync(join(options.dir ?? 'dist', HEADERS_MANIFEST), JSON.stringify(headers, null, 2) + '\n');
    },
  };
}

export default defineConfig({
  plugins: [react(), cspMeta()],
  server: {
    port: 5173,
    strictPort: true,
    // Proxy para a API: o browser fala só com localhost:5173 (sem CORS em dev).
    proxy: {
      '/api': { target: process.env.VITE_API_PROXY ?? 'http://localhost:3000', changeOrigin: true },
    },
  },
  // `vite preview` (build de produção local) com os mesmos headers que o servidor deve enviar
  preview: {
    headers: SECURITY_HEADERS,
  },
  build: {
    sourcemap: false, // não publica o código-fonte original
    target: 'es2020',
    rollupOptions: {
      output: {
        // Separa libs pesadas do bundle inicial
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          query: ['@tanstack/react-query'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
});
