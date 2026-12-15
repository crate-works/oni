import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, expect, it, vi } from 'vitest';

const getUser = vi.hoisted(() => vi.fn());

vi.mock('oidc-client-ts', () => ({
  UserManager: class {
    events = {
      addUserLoaded: vi.fn(),
      addUserUnloaded: vi.fn(),
      addAccessTokenExpired: vi.fn(),
      addSilentRenewError: vi.fn(),
    };
    getUser = getUser;
  },
  WebStorageStateStore: class {},
}));
vi.mock('@/configuration');

import { initAuth } from '@/services/auth';
import { useAuthStore } from '@/stores/auth';

const signInWith = async (profile: object) => {
  getUser.mockResolvedValue({ expired: false, access_token: 'token', profile });
  await initAuth();

  return useAuthStore().user;
};

beforeEach(() => {
  setActivePinia(createPinia());
});

it('leaves the email out when the provider supplies none', async () => {
  const user = await signInWith({ sub: 'user-1', name: 'Test User' });

  expect(user).toMatchObject({ id: 'user-1', name: 'Test User' });
  expect(user?.email).toBeUndefined();
});

it('still identifies someone as signed in when the provider sends no profile', async () => {
  const user = await signInWith({});

  expect(user?.id).toBeDefined();
});
