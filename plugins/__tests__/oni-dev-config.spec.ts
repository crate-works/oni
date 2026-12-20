import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import vueDevTools from 'vite-plugin-vue-devtools';
import { describe, expect, it } from 'vitest';
import { applyOverrides, oniDevConfig } from '../oni-dev-config.ts';

const base = {
  api: { rocrate: { endpoint: 'https://base.example.test' }, oidc: { scope: 'openid' } },
  ui: { title: 'Oni', sentry: { dsn: 'https://key@sentry.example.test/1', tracesSampleRate: 0.1 } },
};

describe('applyOverrides', () => {
  it('leaves the configuration unchanged when no overrides are set', () => {
    expect(applyOverrides(base, {})).toEqual(base);
  });

  describe('development assets', () => {
    it('serves a CSS theme from the configured assets directory', async () => {
      const cacheDir = await mkdtemp(path.join(tmpdir(), 'oni-theme-vite-'));
      let server: ViteDevServer | undefined;

      try {
        server = await createServer({
          configFile: false,
          cacheDir,
          publicDir: false,
          plugins: [oniDevConfig({ ONI_ASSETS_PATH: path.resolve('public') })],
          server: { host: '127.0.0.1', port: 0 },
        });
        await server.listen();
        const address = server.httpServer?.address();
        if (!address || typeof address === 'string') {
          throw new Error('Vite server did not bind to a TCP port');
        }

        const response = await fetch(`http://127.0.0.1:${address.port}/theme.example.css`);
        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toContain('text/css');
        expect(await response.text()).toContain('--oni-search-area-background');
      } finally {
        await server?.close();
        await rm(cacheDir, { recursive: true, force: true });
      }
    });

    it.each(['/', '/oni/'])('leaves Vite virtual stylesheets to Vite under base %s', async (basePath) => {
      const requestedPaths: string[] = [];
      const assetsServer = createHttpServer((req, res) => {
        requestedPaths.push(req.url ?? '');
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<html>Asset server fallback</html>');
      });
      await new Promise<void>((resolve) => assetsServer.listen(0, '127.0.0.1', resolve));
      const cacheDir = await mkdtemp(path.join(tmpdir(), 'oni-devtools-vite-'));
      let server: ViteDevServer | undefined;

      try {
        const assetsAddress = assetsServer.address();
        if (!assetsAddress || typeof assetsAddress === 'string') {
          throw new Error('Asset server did not bind to a TCP port');
        }
        server = await createServer({
          configFile: false,
          cacheDir,
          base: basePath,
          plugins: [vueDevTools(), oniDevConfig({ ONI_ASSETS_PATH: `http://127.0.0.1:${assetsAddress.port}/` })],
          server: { host: '127.0.0.1', port: 0 },
        });
        await server.listen();
        const address = server.httpServer?.address();
        if (!address || typeof address === 'string') {
          throw new Error('Vite server did not bind to a TCP port');
        }

        const response = await fetch(
          `http://127.0.0.1:${address.port}${basePath}@id/virtual:vue-devtools-path:overlay/devtools-overlay.css`,
          { headers: { Accept: 'text/css,*/*;q=0.1' } },
        );
        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toContain('text/css');
        expect(await response.text()).toContain('.vue-devtools-');
        expect(requestedPaths).not.toContain('/@id/virtual:vue-devtools-path:overlay/devtools-overlay.css');
      } finally {
        await server?.close();
        await new Promise<void>((resolve, reject) => assetsServer.close((err) => (err ? reject(err) : resolve())));
        await rm(cacheDir, { recursive: true, force: true });
      }
    });
  });

  it('ignores empty overrides', () => {
    expect(applyOverrides(base, { ONI_API_ENDPOINT: '' })).toEqual(base);
  });

  it('overrides each mapped key', () => {
    const merged = applyOverrides(base, {
      ONI_API_ENDPOINT: 'https://api.example.test',
      ONI_OIDC_ENDPOINT: 'https://auth.example.test',
      ONI_OIDC_CLIENT_ID: 'client-123',
      ONI_SENTRY_DSN: 'https://other@sentry.example.test/2',
      ONI_SENTRY_ENVIRONMENT: 'staging',
      ONI_GA_MEASUREMENT_ID: 'G-TEST',
      ONI_DOWNLOADER_URL: 'https://downloader.example.test/',
    });

    expect(merged).toEqual({
      api: {
        rocrate: { endpoint: 'https://api.example.test' },
        oidc: { scope: 'openid', endpoint: 'https://auth.example.test', clientId: 'client-123' },
      },
      ui: {
        title: 'Oni',
        sentry: { dsn: 'https://other@sentry.example.test/2', tracesSampleRate: 0.1, environment: 'staging' },
        analytics: { gaMeasurementId: 'G-TEST' },
        downloader: { url: 'https://downloader.example.test/' },
      },
    });
  });

  it('fills in sections absent from the configuration', () => {
    const merged = applyOverrides(
      { api: { rocrate: { endpoint: 'https://base.example.test' } } },
      {
        ONI_OIDC_CLIENT_ID: 'client-123',
        ONI_SENTRY_ENVIRONMENT: 'staging',
      },
    );

    expect(merged).toEqual({
      api: { rocrate: { endpoint: 'https://base.example.test' }, oidc: { clientId: 'client-123' } },
      ui: { sentry: { environment: 'staging' } },
    });
  });

  it('does not modify the original configuration', () => {
    const original = structuredClone(base);
    applyOverrides(base, { ONI_API_ENDPOINT: 'https://api.example.test' });

    expect(base).toEqual(original);
  });
});
