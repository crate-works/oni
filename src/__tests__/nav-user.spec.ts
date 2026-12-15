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
import { useAuthStore } from '@/stores/auth';
import { mountView } from './view-harness';

const page = (name: string) => ({ render: () => h('div', name) });

const routes = [
  { path: '/', name: 'home', component: page('home') },
  { path: '/object', name: 'object', component: page('object') },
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

const menu = () => {
  const found = document.querySelector<HTMLElement>('.el-dropdown-menu');
  if (!found) {
    throw new Error('No account menu');
  }

  return found;
};
const texts = (selector: string) => [...menu().querySelectorAll(selector)].map((el) => el.textContent?.trim());
const menuLines = () => texts('p, [role="menuitem"]');
const menuItems = () => texts('[role="menuitem"]');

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

describe('nav account dropdown', () => {
  it('shows the name and email above Logout', async () => {
    await mountNav('/object?id=abc', { loggedIn: true });

    await openUserMenu();

    expect(menuLines()).toEqual(['Test User', 'user@example.test', 'Logout']);
    expect(menuItems()).toEqual(['Logout']);
  });

  it('does nothing when the name or email is clicked', async () => {
    const { router } = await mountNav('/object?id=abc', { loggedIn: true });

    await openUserMenu();
    for (const line of menu().querySelectorAll('p')) {
      line.click();
    }
    await flushPromises();

    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/object?id=abc');
  });

  it.each([
    [
      'only the email when there is no name',
      { email: 'user@example.test' },
      'user@example.test',
      ['user@example.test'],
    ],
    ['only the name when no email was supplied', { name: 'Test User' }, 'Test User', ['Test User']],
    ['only Logout when there is no name or email', {}, 'No email supplied', []],
  ])('shows %s', async (_case, details, button, lines) => {
    await mountNav('/object?id=abc', { loggedIn: true });
    useAuthStore().user = { id: 'user-1', accessToken: 'token', ...details };
    await flushPromises();

    await clickText(button);

    expect(menuLines()).toEqual([...lines, 'Logout']);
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
});
