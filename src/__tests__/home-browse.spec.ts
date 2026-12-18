import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(
    () => vi.importActual('@/configuration'),
    (sample) => {
      sample.ui.i18n = { availableLocales: ['en', 'de'], defaultLocale: 'en' };
    },
  );
});

import HomeView from '@/views/HomeView.vue';
import { clickButton, mountView } from './view-harness';

const mountHome = (capabilities = false) =>
  mountView(HomeView, '/', {
    capabilities,
    routes: [
      { path: '/', component: HomeView },
      { path: '/search', component: { template: '<div />' } },
    ],
  });

const clickSearch = async (wrapper: VueWrapper) => {
  await wrapper.find('button[aria-label="Search"]').trigger('click');
  await flushPromises();
};

describe('home page search box', () => {
  it('uses the basic search control without type filters or advanced search', async () => {
    const { wrapper } = await mountHome(true);

    expect(wrapper.find('.oni-search-input').exists()).toBe(true);
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Advanced Search');
  });

  it('does not navigate or show a clear button while typing', async () => {
    const { wrapper, router } = await mountHome();

    await wrapper.find('input').setValue('tok pisin');

    expect(wrapper.find('.oni-search-clear').exists()).toBe(false);
    expect(router.currentRoute.value.fullPath).toBe('/');
  });

  it('browses the whole repository from an empty search box', async () => {
    const { wrapper, router } = await mountHome();

    await clickButton(wrapper, 'Browse all');

    expect(router.currentRoute.value.fullPath).toBe('/search');
  });

  it('ignores typed text when browsing', async () => {
    const { wrapper, router } = await mountHome();

    await wrapper.find('input').setValue('tok pisin');
    await clickButton(wrapper, 'Browse all');

    expect(router.currentRoute.value.fullPath).toBe('/search');
  });

  it('searches for the typed text, trimmed, from the search button', async () => {
    const { wrapper, router } = await mountHome();

    await wrapper.find('input').setValue('  tok pisin ');
    await clickSearch(wrapper);

    expect(router.currentRoute.value.fullPath).toBe('/search?q=tok+pisin');
  });

  it('searches for the typed text on Enter', async () => {
    const { wrapper, router } = await mountHome();

    const input = wrapper.find('input');
    await input.setValue('tok pisin');
    await input.trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(router.currentRoute.value.fullPath).toBe('/search?q=tok+pisin');
  });

  it('browses when searching with an empty box', async () => {
    const { wrapper, router } = await mountHome();

    await clickSearch(wrapper);

    expect(router.currentRoute.value.fullPath).toBe('/search');
  });

  it('translates the placeholder when the language changes', async () => {
    const { wrapper } = await mountHome();

    wrapper.vm.$i18n.locale = 'de';
    await flushPromises();

    expect(wrapper.find('input').attributes('placeholder')).toBe('Suchen...');
  });
});
