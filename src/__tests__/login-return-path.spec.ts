import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const signinRedirect = vi.hoisted(() => vi.fn());

vi.mock('oidc-client-ts', () => ({
  UserManager: class {
    events = {
      addUserLoaded: vi.fn(),
      addUserUnloaded: vi.fn(),
      addAccessTokenExpired: vi.fn(),
      addSilentRenewError: vi.fn(),
    };
    signinRedirect = signinRedirect;
  },
  WebStorageStateStore: class {},
}));
vi.mock('@/configuration');

// login() latches after a redirect starts, so each case needs a fresh module.
const returnPathFor = async (base: string, url: string) => {
  vi.stubEnv('BASE_URL', base);
  window.history.replaceState(null, '', url);
  vi.resetModules();
  const { login } = await import('@/services/auth');

  await login();

  return signinRedirect.mock.lastCall?.[0].state.returnUrl;
};

beforeEach(() => {
  setActivePinia(createPinia());
  signinRedirect.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([
  ['/', '/object?id=abc#files', '/object?id=abc#files'],
  ['/', '/', '/'],
  ['/oni/', '/oni/object?id=abc', '/object?id=abc'],
  ['/oni/', '/oni/', '/'],
  ['/oni/', '/oni', '/'],
  ['/oni/', '/oni?id=abc', '/?id=abc'],
])('with base %s, signing in from %s returns to %s', async (base, url, expected) => {
  expect(await returnPathFor(base, url)).toBe(expected);
});
