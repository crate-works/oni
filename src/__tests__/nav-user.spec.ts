import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

const auth = vi.hoisted(() => ({ login: vi.fn(), logout: vi.fn() }));

vi.mock('@/services/auth', () => auth);
vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import AppNav from '@/components/AppNav.vue';
import { mountView } from './view-harness';

const page = (name: string) => ({ render: () => h('div', name) });

const routes = [
  { path: '/', name: 'home', component: page('home') },
  { path: '/object', name: 'object', component: page('object') },
  { path: '/user', name: 'user', component: page('user'), meta: { requiresAuth: true } },
  { path: '/:pathMatch(.*)*', name: 'NotFound', component: page('notfound') },
];

const mountNav = (url: string, { loggedIn = false } = {}) =>
  mountView(AppNav, url, { loggedIn, routes, attachTo: document.body });

// Dropdown items are teleported to <body>, so search the whole document.
const clickText = async (text: string) => {
  const target = await vi.waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('li, button, span')].find(
      (el) => el.textContent?.trim() === text,
    );
    if (!found) {
      throw new Error(`Nothing labelled "${text}"`);
    }

    return found;
  });
  target.click();
  await flushPromises();
};

const openUserMenu = () => clickText('Test User');

beforeEach(() => {
  document.body.innerHTML = '';
  auth.login.mockReset();
  auth.logout.mockReset();
});

describe('nav Login', () => {
  it('starts sign-in for the current page without navigating', async () => {
    const { router } = await mountNav('/object?id=abc');

    await clickText('Login');

    expect(auth.login).toHaveBeenCalledWith();
    expect(router.currentRoute.value.fullPath).toBe('/object?id=abc');
  });
});

describe('nav User Information', () => {
  it('opens the user page without signing out', async () => {
    const { router } = await mountNav('/object?id=abc', { loggedIn: true });

    await openUserMenu();
    await clickText('User Information');

    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/user');
  });
});

describe('nav Logout', () => {
  it('stays on a public page', async () => {
    const { router } = await mountNav('/object?id=abc', { loggedIn: true });

    await openUserMenu();
    await clickText('Logout');

    expect(auth.logout).toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/object?id=abc');
  });

  it('leaves a page that needs sign-in for the home page', async () => {
    const { router } = await mountNav('/user', { loggedIn: true });

    await openUserMenu();
    await clickText('Logout');

    expect(auth.logout).toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe('home');
  });
});
