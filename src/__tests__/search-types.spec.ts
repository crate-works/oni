import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
import { validPayload } from './fixtures/capabilities';
import { fakeApi, mountView, requestBodies } from './view-harness';

const basicOnly = {
  ...validPayload,
  search: { ...validPayload.search, searchTypes: { basic: {} }, geo: { supported: false } },
};

const advancedUrl = (lines: object[]) => `/search?a=${encodeURIComponent(encodeURIComponent(JSON.stringify(lines)))}`;

const line = (field: string, searchInput: string, operation = 'AND') => ({
  field,
  operation,
  operator: 'AND',
  type: 'phrase',
  searchInput,
});

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
  document.body.innerHTML = '';
});

const mount = async (view: typeof SearchView, url: string, capabilities: object = validPayload) => {
  const fetchMock = fakeApi({ capabilities });
  globalThis.fetch = fetchMock;
  const mounted = await mountView(view, url, { capabilities: true, attachTo: document.body });

  return { ...mounted, fetchMock };
};

const button = (wrapper: Awaited<ReturnType<typeof mount>>['wrapper'], text: string) =>
  wrapper.findAll('button').find((b) => b.text().startsWith(text));

const lastQuery = (fetchMock: ReturnType<typeof fakeApi>) => requestBodies(fetchMock, '/search').slice(-1)[0]?.query;

describe('advanced search', () => {
  it('lists the advanced fields the API declares, with their labels', async () => {
    const { wrapper } = await mount(SearchView, '/search');

    await button(wrapper, 'Advanced')?.trigger('click');
    const fieldPicker = wrapper.findComponent(SearchAdvanced).find('input[role="combobox"]');
    await fieldPicker.trigger('click');
    await flushPromises();

    const listbox = document.getElementById(fieldPicker.attributes('aria-controls') ?? '');
    const options = [...(listbox?.querySelectorAll('.el-select-dropdown__item') ?? [])].map((o) =>
      o.textContent?.trim(),
    );
    // The sample configuration has a metadata mapping file, so an unlabelled field keeps its name.
    expect(options).toEqual(['All Fields', 'Title', 'Description', 'text']);
  });

  it('hides the advanced search toggle when the API declares no advanced search', async () => {
    const { wrapper } = await mount(SearchView, '/search', basicOnly);

    expect(button(wrapper, 'Advanced')).toBeUndefined();
  });

  it('sends an empty advanced line as an empty query', async () => {
    const { fetchMock } = await mount(SearchView, advancedUrl([line('all_fields', '')]));

    expect(lastQuery(fetchMock)).toBe('');
  });

  it('sends advanced lines in the query grammar, leaving out empty ones', async () => {
    const { fetchMock } = await mount(
      SearchView,
      advancedUrl([line('name', 'West Alor', 'NOT'), line('all_fields', ''), line('all_fields', 'draft')]),
    );

    expect(lastQuery(fetchMock)).toBe('name: (West Alor) AND NOT (draft)');
  });

  it('ignores an advanced search link when the API declares no advanced search', async () => {
    const { wrapper, fetchMock } = await mount(SearchView, advancedUrl([line('name', 'West Alor')]), basicOnly);

    expect(requestBodies(fetchMock, '/search').slice(-1)[0]).toMatchObject({ query: '', searchType: 'basic' });
    expect(wrapper.findComponent(SearchAdvanced).isVisible()).toBe(false);
  });
});

describe('basic search', () => {
  it('sends an empty query to match everything', async () => {
    const { fetchMock } = await mount(SearchView, '/search');

    expect(requestBodies(fetchMock, '/search').slice(-1)[0]).toMatchObject({ query: '', searchType: 'basic' });
  });
});

describe('map search', () => {
  it.each([
    ['search', SearchView, '/search'],
    ['list', ListView, '/list'],
  ])('is offered from the %s page when the API supports geo', async (_, view, url) => {
    const { wrapper } = await mount(view, url);

    expect(button(wrapper, 'Map View')).toBeDefined();
  });

  it.each([
    ['search', SearchView, '/search'],
    ['list', ListView, '/list'],
  ])('is not offered from the %s page when the API does not support geo', async (_, view, url) => {
    const { wrapper } = await mount(view, url, basicOnly);

    expect(button(wrapper, 'Map View')).toBeUndefined();
  });

  it('sends a visit to the map page to the search page when the API does not support geo', async () => {
    const fetchMock = fakeApi({ capabilities: basicOnly });
    globalThis.fetch = fetchMock;
    const { wrapper, router } = await mountView(RouterView, '/map?q=alor', {
      capabilities: true,
      routes: [
        { path: '/map', component: SearchMapView, beforeEnter: requireGeo },
        { path: '/search', component: { render: () => null } },
      ],
    });

    expect(router.currentRoute.value.fullPath).toBe('/search?q=alor');
    expect(wrapper.findComponent(SearchMapView).exists()).toBe(false);
  });
});
