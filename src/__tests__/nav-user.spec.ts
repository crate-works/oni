import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

const auth = vi.hoisted(() => ({ login: vi.fn(), logout: vi.fn() }));

vi.mock('@/services/auth', () => auth);
vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import AppNav from '@/components/AppNav.vue';
import { ui } from '@/configuration';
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

describe('navigation branding', () => {
  const { logoLink, logoTitle, logoTitleClass, logoTitleSize, topNavHome } = ui;

  afterEach(() => {
    Object.assign(ui, { logoLink, logoTitle, logoTitleClass, logoTitleSize, topNavHome });
  });

  it('displays the logo above the menu and navigates to the configured home', async () => {
    Object.assign(ui, { logoLink: undefined, logoTitle: undefined, topNavHome: '/object?id=abc' });
    const { wrapper, router } = await mountNav('/');
    const logo = wrapper.get('img');

    expect(logo.element.closest('#top_menu')).toBeNull();
    expect(logo.element.closest('a')?.getAttribute('href')).toBe('/object?id=abc');
    expect(logo.element.closest('a')?.nextElementSibling).toBeNull();
    await wrapper.get('a:has(img)').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe('/object?id=abc');
  });

  it('shows the configured title below a logo with an external link', async () => {
    Object.assign(ui, { logoLink: 'https://example.org', logoTitle: 'Oni', topNavHome: '/' });
    const { wrapper } = await mountNav('/');
    const link = wrapper.get('a:has(img)');

    expect(link.attributes('href')).toBe('https://example.org');
    expect(link.element.nextElementSibling?.textContent).toBe('Oni');
    expect(wrapper.get('#top_menu').text()).toContain('Home');
  });

  it('applies the configured title class and font size', async () => {
    Object.assign(ui, { logoTitle: 'Oni', logoTitleClass: 'custom-title', logoTitleSize: '24px' });
    const { wrapper } = await mountNav('/');
    const title = wrapper.get<HTMLParagraphElement>('a:has(img) + p');

    expect(title.classes()).toContain('custom-title');
    expect(title.element.style.fontSize).toBe('24px');
  });
});

describe('top navigation link', () => {
  const originalLink = ui.topNavLink;

  afterEach(() => {
    ui.topNavLink = originalLink;
  });

  it('is shown before Home and navigates to an app route', async () => {
    ui.topNavLink = { label: 'Objects', href: '/object?id=abc' };
    const { wrapper, router } = await mountNav('/');
    const items = wrapper.findAll('#top_menu > li');

    expect(items[0]?.text()).toBe('Objects');
    expect(items[1]?.text()).toBe('Home');
    await items[0]?.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe('/object?id=abc');
  });

  it('links to an external URL', async () => {
    ui.topNavLink = { label: 'Help', href: 'https://example.org/help' };
    const { wrapper } = await mountNav('/');

    expect(wrapper.get('#top_menu > li:first-child a').attributes('href')).toBe('https://example.org/help');
  });

  it('is absent when not configured', async () => {
    ui.topNavLink = undefined;
    const { wrapper } = await mountNav('/');

    expect(wrapper.get('#top_menu > li:first-child').text()).toBe('Home');
  });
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
