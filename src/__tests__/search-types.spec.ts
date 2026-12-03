import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { RouterView } from 'vue-router';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchAdvanced from '@/components/SearchAdvanced.vue';
import { requireGeo } from '@/router/map-guard';
import ListView from '@/views/ListView.vue';
import SearchMapView from '@/views/SearchMapView.vue';
import SearchView from '@/views/SearchView.vue';
import { basicOnlyPayload, validPayload } from './fixtures/capabilities';
import { findButton, lastRequestBody, mountView, searchUrl, selectOptions } from './view-harness';

const line = (field: string, searchInput: string, operation = 'AND') => ({
  field,
  operation,
  operator: 'AND',
  type: 'phrase',
  searchInput,
});

const mount = (view: typeof SearchView, url: string, capabilities: object = validPayload) =>
  mountView(view, url, { capabilities: true, attachTo: document.body, api: { capabilities } });

describe('advanced search', () => {
  it('lists the advanced fields the API declares, with their labels', async () => {
    const { wrapper } = await mount(SearchView, '/search');

    await findButton(wrapper, 'Advanced')?.trigger('click');
    const fieldPicker = wrapper.findComponent(SearchAdvanced).find('input[role="combobox"]');
    await fieldPicker.trigger('click');
    await flushPromises();

    const options = selectOptions(fieldPicker.element).map((o) => o.textContent?.trim());
    // The sample configuration has a metadata mapping file, so an unlabelled field keeps its name.
    expect(options).toEqual(['All Fields', 'Title', 'Description', 'text']);
  });

  it('hides the advanced search toggle when the API declares no advanced search', async () => {
    const { wrapper } = await mount(SearchView, '/search', basicOnlyPayload);

    expect(findButton(wrapper, 'Advanced')).toBeUndefined();
  });

  it('sends an empty advanced line as an empty query', async () => {
    const { fetchMock } = await mount(SearchView, searchUrl({ a: [line('all_fields', '')] }));

    expect(lastRequestBody(fetchMock, '/search')?.query).toBe('');
  });

  it('sends advanced lines in the query grammar, leaving out empty ones', async () => {
    const { fetchMock } = await mount(
      SearchView,
      searchUrl({ a: [line('name', 'West Alor', 'NOT'), line('all_fields', ''), line('all_fields', 'draft')] }),
    );

    expect(lastRequestBody(fetchMock, '/search')?.query).toBe('name: (West Alor) AND NOT (draft)');
  });

  it('ignores an advanced search link when the API declares no advanced search', async () => {
    const { wrapper, fetchMock } = await mount(
      SearchView,
      searchUrl({ a: [line('name', 'West Alor')] }),
      basicOnlyPayload,
    );

    expect(lastRequestBody(fetchMock, '/search')).toMatchObject({ query: '', searchType: 'basic' });
    expect(wrapper.findComponent(SearchAdvanced).isVisible()).toBe(false);
  });
});

describe('basic search', () => {
  it('sends an empty query to match everything', async () => {
    const { fetchMock } = await mount(SearchView, '/search');

    expect(lastRequestBody(fetchMock, '/search')).toMatchObject({ query: '', searchType: 'basic' });
  });
});

describe('map search', () => {
  it.each([
    ['search', SearchView, '/search'],
    ['list', ListView, '/list'],
  ])('is offered from the %s page when the API supports geo', async (_, view, url) => {
    const { wrapper } = await mount(view, url);

    expect(findButton(wrapper, 'Map View')).toBeDefined();
  });

  it.each([
    ['search', SearchView, '/search'],
    ['list', ListView, '/list'],
  ])('is not offered from the %s page when the API does not support geo', async (_, view, url) => {
    const { wrapper } = await mount(view, url, basicOnlyPayload);

    expect(findButton(wrapper, 'Map View')).toBeUndefined();
  });

  it('sends a visit to the map page to the search page when the API does not support geo', async () => {
    const { wrapper, router } = await mountView(RouterView, '/map?q=alor', {
      capabilities: true,
      api: { capabilities: basicOnlyPayload },
      routes: [
        { path: '/map', component: SearchMapView, beforeEnter: requireGeo },
        { path: '/search', component: { render: () => null } },
      ],
    });

    expect(router.currentRoute.value.fullPath).toBe('/search?q=alor');
    expect(wrapper.findComponent(SearchMapView).exists()).toBe(false);
  });
});
