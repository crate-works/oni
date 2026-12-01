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

// Sub-menu items are teleported to <body>, so search the whole document.
const findItem = (text: string) => [...document.querySelectorAll('li')].find((li) => li.textContent?.trim() === text);

const clickItem = async (text: string) => {
  const item = await vi.waitFor(() => {
    const found = findItem(text);
    if (!found) {
      throw new Error(`No menu item "${text}"`);
    }

    return found;
  });
  item.click();
  await flushPromises();
};

const openUserMenu = () => document.querySelector('.el-sub-menu')?.dispatchEvent(new MouseEvent('mouseenter'));

beforeEach(() => {
  document.body.innerHTML = '';
  auth.login.mockReset();
  auth.logout.mockReset();
});

describe('nav Login', () => {
  it('starts sign-in for the current page without navigating', async () => {
    const { router } = await mountNav('/object?id=abc');

    await clickItem('Login');

    expect(auth.login).toHaveBeenCalledWith();
    expect(router.currentRoute.value.fullPath).toBe('/object?id=abc');
  });
});

describe('nav Logout', () => {
  it('stays on a public page', async () => {
    const { router } = await mountNav('/object?id=abc', { loggedIn: true });

    openUserMenu();
    await clickItem('Logout');

    expect(auth.logout).toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/object?id=abc');
  });

  it('leaves a page that needs sign-in for the home page', async () => {
    const { router } = await mountNav('/user', { loggedIn: true });

    openUserMenu();
    await clickItem('Logout');

    expect(auth.logout).toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe('home');
  });
});
