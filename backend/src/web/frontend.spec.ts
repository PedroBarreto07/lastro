import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cacheControlFor, DEFAULT_FRONTEND_DIST, HEADERS_MANIFEST, isApiPath, loadFrontend, shouldServeIndex } from './frontend';

describe('frontend (um serviço só)', () => {
  it('separa a API do front pelo prefixo /api', () => {
    expect(isApiPath('/api')).toBe(true);
    expect(isApiPath('/api/health')).toBe(true);
    expect(isApiPath('/api/docs')).toBe(true);
    expect(isApiPath('/apis')).toBe(false);
    expect(isApiPath('/')).toBe(false);
    expect(isApiPath('/carteira')).toBe(false);
  });

  it('fallback do React Router só para GET/HEAD de rotas sem extensão fora da API', () => {
    expect(shouldServeIndex('GET', '/')).toBe(true);
    expect(shouldServeIndex('GET', '/carteira')).toBe(true);
    expect(shouldServeIndex('HEAD', '/ativo/PETR4')).toBe(true);
    expect(shouldServeIndex('POST', '/carteira')).toBe(false);
    expect(shouldServeIndex('GET', '/api/rota-inexistente')).toBe(false);
    expect(shouldServeIndex('GET', '/assets/index-velho.js')).toBe(false);
    expect(shouldServeIndex('GET', '/favicon.ico')).toBe(false);
  });

  it('cache longo só para assets com hash', () => {
    expect(cacheControlFor('/assets/index-abc123.js')).toContain('immutable');
    expect(cacheControlFor('/')).toBe('no-cache');
    expect(cacheControlFor('/carteira')).toBe('no-cache');
  });

  it('caminho padrão aponta para frontend/dist do repositório', () => {
    const pkg = JSON.parse(readFileSync(join(DEFAULT_FRONTEND_DIST, '..', 'package.json'), 'utf8')) as { name: string };
    expect(pkg.name).toBe('lastro-frontend');
  });

  describe('loadFrontend', () => {
    let dir: string;
    beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'lastro-web-'))));
    afterEach(() => rmSync(dir, { recursive: true, force: true }));

    it('sem build → null (API sobe sozinha)', () => {
      expect(loadFrontend(dir)).toBeNull();
    });

    it('build sem manifesto de headers → erro (não serve páginas sem CSP)', () => {
      writeFileSync(join(dir, 'index.html'), '<!doctype html>');
      expect(() => loadFrontend(dir)).toThrow(HEADERS_MANIFEST);
    });

    it('lê os headers gerados pelo vite.config', () => {
      writeFileSync(join(dir, 'index.html'), '<!doctype html>');
      const headers = { 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'" };
      writeFileSync(join(dir, HEADERS_MANIFEST), JSON.stringify(headers));
      const web = loadFrontend(dir)!;
      expect(web.headers).toEqual(headers);
      expect(web.indexHtml).toBe(join(dir, 'index.html'));
    });
  });
});
