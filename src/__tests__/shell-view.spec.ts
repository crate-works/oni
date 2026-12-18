import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/auth', () => ({ login: vi.fn(), logout: vi.fn() }));
vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import ShellView from '@/views/ShellView.vue';
import { mountView } from './view-harness';

const page = { template: '<div />' };
const routes = [
  { path: '/', name: 'home', component: page },
  ...['search', 'map', 'collection', 'object', 'file', 'person', 'entity', 'list', 'about'].map((name) => ({
    path: `/${name}`,
    name,
    component: page,
  })),
];

describe('shell spacer', () => {
  it('appears outside home and search views, and follows navigation', async () => {
    const { wrapper, router } = await mountView(ShellView, '/', { routes });

    for (const name of [
      'home',
      'search',
      'map',
      'collection',
      'object',
      'file',
      'person',
      'entity',
      'list',
      'about',
      'home',
    ]) {
      await router.push({ name, query: name === 'collection' ? { id: 'example' } : {} });
      const spacer = wrapper.find('.oni-shell-spacer');
      expect(spacer.exists(), name).toBe(!['home', 'search', 'map'].includes(name));
      if (spacer.exists()) {
        expect(spacer.attributes('aria-hidden')).toBe('true');
        expect(spacer.element.nextElementSibling?.tagName).toBe('MAIN');
      }
    }
  });
});
