import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  authReady: Promise.resolve(),
  getUser: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('@/services/auth', () => auth);

const loadRouter = async ({ loginEnabled = true } = {}) => {
  vi.resetModules();
  vi.doMock('@/configuration', async () => {
    const { loadSampleConfiguration } = await import('./sample-configuration');

    return loadSampleConfiguration(
      () => vi.importActual('@/configuration'),
      (sample) => {
        sample.ui.login.enabled = loginEnabled;
      },
    );
  });

  const { default: router } = await import('@/router');
  await router.push('/about');

  return router;
};

const signedIn = { id: 'user-1', email: 'user@example.test', accessToken: 'token' };

beforeEach(() => {
  setActivePinia(createPinia());
  auth.getUser.mockReset();
  auth.login.mockReset();
});

describe('/login', () => {
  it('starts sign-in without leaving the current page when signed out', async () => {
    const router = await loadRouter();

    await router.push('/login');

    expect(auth.login).toHaveBeenCalledWith('/login');
    expect(router.currentRoute.value.path).toBe('/about');
  });

  it('sends a signed-in user to the home page', async () => {
    const router = await loadRouter();
    auth.getUser.mockResolvedValue(signedIn);

    await router.push('/login');

    expect(auth.login).not.toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe('home');
  });

  it('is not a page when login is disabled', async () => {
    const router = await loadRouter({ loginEnabled: false });

    await router.push('/login');

    expect(auth.login).not.toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe('NotFound');
  });
});

describe('/user', () => {
  it.each([
    ['out', undefined],
    ['in', signedIn],
  ])('is not a page when signed %s', async (_state, user) => {
    const router = await loadRouter();
    auth.getUser.mockResolvedValue(user);

    await router.push('/user');

    expect(auth.login).not.toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe('NotFound');
  });
});
