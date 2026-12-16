import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterView } from 'vue-router';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchMapView from '@/views/SearchMapView.vue';
import SearchView from '@/views/SearchView.vue';
import {
  clickButton,
  clusterCounts,
  type FetchMock,
  facetLabels,
  mountView,
  requestBodies,
  type Wrapper,
} from './view-harness';

type Body = Record<string, unknown>;

const entity = (name: string) => ({
  id: `https://example.test/${name}`,
  name,
  entityType: 'http://pcdm.org/models#Object',
  access: { metadata: true, content: true },
  counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
  mediaType: [],
});

const response = (name: string, { total = 7, grid = { r3gx: 3 } as Record<string, number> } = {}) => ({
  total,
  searchTime: 0,
  entities: [entity(name)],
  facets: { inLanguage: [{ name, label: name, count: 1 }] },
  geohashGrid: grid,
});

// Each /search waits until the test releases it.
const heldSearches = () => {
  const held: { body: Body; release: (reply: object) => void; fail: (error: Error) => void }[] = [];
  const search = (body: Body) =>
    new Promise<object>((resolve, reject) => {
      held.push({ body, release: resolve, fail: reject });
    });

  return { held, search };
};

const isMapSearch = (body: Body) => 'geohashPrecision' in body;
// Signals of the /search requests that ask for no geohash grid: list searches and map cell popups.
const searchSignals = (fetchMock: FetchMock) =>
  fetchMock.mock.calls
    .filter(([input]) => new URL(String(input), 'http://localhost').pathname === '/search')
    .filter(([, init]) => !isMapSearch(JSON.parse(String(init?.body))))
    .map(([, init]) => init?.signal);

const mapLoading = (wrapper: Wrapper) => wrapper.find('[data-map-loading]');
const totalHeading = (wrapper: Wrapper) => wrapper.find('#total_results');
const totalShown = (wrapper: Wrapper) => totalHeading(wrapper).text().match(/\d+/)?.[0];
const facetPlaceholder = (wrapper: Wrapper) => wrapper.find('[data-facets-placeholder]');
const facetPanel = (wrapper: Wrapper) => wrapper.find('[data-facets]');
const popupContent = () => document.querySelector('.leaflet-popup-content');

enableAutoUnmount(afterEach);

afterEach(() => {
  vi.useRealTimers();
});

describe('map loading indicator', () => {
  it('starts a new map search when returning from the list with unchanged map bounds', async () => {
    const { held, search } = heldSearches();
    const { wrapper, router } = await mountView(RouterView, '/search?q=fish', {
      api: { search },
      capabilities: true,
      attachTo: document.body,
      routes: [
        { path: '/search', name: 'search', component: SearchView },
        { path: '/map', name: 'map', component: SearchMapView },
      ],
    });

    held[0]?.release(response('list'));
    await flushPromises();
    await clickButton(wrapper, 'Map View');
    await vi.dynamicImportSettled();
    await flushPromises();
    expect(held).toHaveLength(2);
    held[1]?.release(response('first-map'));
    await flushPromises();
    expect(mapLoading(wrapper).exists()).toBe(false);
    const mapQuery = { ...router.currentRoute.value.query };

    await clickButton(wrapper, 'List View');
    expect(held).toHaveLength(3);
    held[2]?.release(response('list-again'));
    await flushPromises();
    await clickButton(wrapper, 'Map View');
    await vi.dynamicImportSettled();
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual(mapQuery);
    expect(mapLoading(wrapper).exists()).toBe(true);
    expect(held).toHaveLength(4);
    expect(held[3]?.body).toMatchObject({ query: 'fish', searchType: 'basic' });
    expect(isMapSearch(held[3]?.body ?? {})).toBe(true);
    held[3]?.release(response('second-map'));
    await flushPromises();
    expect(mapLoading(wrapper).exists()).toBe(false);
    expect(totalShown(wrapper)).toBe('7');
  });

  it('shows while the map search runs and goes once it returns', async () => {
    const { held, search } = heldSearches();
    const { wrapper } = await mountView(SearchMapView, '/map', { api: { search }, attachTo: document.body });

    expect(wrapper.find('[aria-live="polite"] [data-map-loading]').text()).toContain('Loading');

    held[0]?.release(response('first'));
    await flushPromises();

    expect(mapLoading(wrapper).exists()).toBe(false);
  });

  it('stays until the latest search returns, ignoring a superseded one that returns late', async () => {
    const { held, search } = heldSearches();
    const { wrapper, router } = await mountView(SearchMapView, '/map', { api: { search }, attachTo: document.body });
    held[0]?.release(response('first', { total: 11, grid: { r1r0: 1 } }));
    await flushPromises();

    await router.push({ path: '/map', query: { ...router.currentRoute.value.query, q: 'a' } });
    await flushPromises();
    await router.push({ path: '/map', query: { ...router.currentRoute.value.query, q: 'b' } });
    await flushPromises();

    held[1]?.release(response('stale', { total: 22, grid: { r3gx: 99 } }));
    await flushPromises();
    expect(mapLoading(wrapper).exists()).toBe(true);
    expect(clusterCounts(wrapper)).toEqual(['1']);
    expect(facetLabels(wrapper, 'inLanguage')).toEqual(['first']);
    expect(totalShown(wrapper)).toBe('11');

    held[2]?.release(response('latest', { total: 33, grid: { r3gx: 5 } }));
    await flushPromises();
    expect(mapLoading(wrapper).exists()).toBe(false);
    expect(clusterCounts(wrapper)).toEqual(['5']);
    expect(facetLabels(wrapper, 'inLanguage')).toEqual(['latest']);
    expect(totalShown(wrapper)).toBe('33');
  });

  it('keeps the clusters already drawn while the next search runs', async () => {
    const { held, search } = heldSearches();
    const { wrapper, router } = await mountView(SearchMapView, '/map', { api: { search }, attachTo: document.body });
    held[0]?.release(response('first', { grid: { r1r0: 4 } }));
    await flushPromises();

    await router.push({ path: '/map', query: { ...router.currentRoute.value.query, q: 'a' } });
    await flushPromises();

    expect(mapLoading(wrapper).exists()).toBe(true);
    expect(clusterCounts(wrapper)).toEqual(['4']);
  });
});

describe('cancelling superseded searches', () => {
  it('cancels the previous request when a new search starts, without showing an error', async () => {
    const { held, search } = heldSearches();
    const { wrapper, router, fetchMock } = await mountView(SearchView, '/search', { api: { search } });

    await router.push('/search?q=next');
    await flushPromises();

    const [first, second] = searchSignals(fetchMock);
    expect(first?.aborted).toBe(true);
    expect(second?.aborted).toBe(false);

    held[1]?.release(response('next'));
    await flushPromises();
    expect(wrapper.text()).toContain('next');
    expect(wrapper.find('.el-alert').exists()).toBe(false);
  });

  it('still shows the error when a search fails', async () => {
    const { held, search } = heldSearches();
    const { wrapper } = await mountView(SearchView, '/search', { api: { search } });

    held[0]?.fail(new Error('network error'));
    await flushPromises();

    expect(wrapper.find('.el-alert').text()).toContain('network error');
  });

  it('clears the error once a later search succeeds', async () => {
    const { held, search } = heldSearches();
    const { wrapper, router } = await mountView(SearchView, '/search', { api: { search } });
    held[0]?.fail(new Error('network error'));
    await flushPromises();

    await router.push('/search?q=next');
    await flushPromises();
    held[1]?.release(response('next'));
    await flushPromises();

    expect(wrapper.find('.el-alert').exists()).toBe(false);
  });
});

describe('facets and total while loading', () => {
  for (const [name, view, url] of [
    ['list', SearchView, '/search'],
    ['map', SearchMapView, '/map'],
  ] as const) {
    it(`shows placeholders and no total before the first ${name} results`, async () => {
      const { held, search } = heldSearches();
      const { wrapper } = await mountView(view, url, { api: { search }, attachTo: document.body });

      expect(facetPlaceholder(wrapper).exists()).toBe(true);
      expect(totalHeading(wrapper).exists()).toBe(false);

      held[0]?.release(response('first'));
      await flushPromises();

      expect(facetPlaceholder(wrapper).exists()).toBe(false);
      expect(totalShown(wrapper)).toBe('7');
      expect(facetLabels(wrapper, 'inLanguage')).toEqual(['first']);
    });
  }

  it('shows the total for a response without entities', async () => {
    const { held, search } = heldSearches();
    const { wrapper } = await mountView(SearchView, '/search', { api: { search } });

    held[0]?.release({ total: 0, searchTime: 0, facets: {}, geohashGrid: {} });
    await flushPromises();

    expect(totalShown(wrapper)).toBe('0');
  });

  it('keeps the facets and total, marked busy, while a later search runs', async () => {
    const { held, search } = heldSearches();
    const { wrapper, router } = await mountView(SearchView, '/search', { api: { search } });
    held[0]?.release(response('first'));
    await flushPromises();
    expect(facetPanel(wrapper).attributes('aria-busy')).toBe('false');

    await router.push('/search?q=next');
    await flushPromises();

    expect(facetPanel(wrapper).attributes('aria-busy')).toBe('true');
    expect(facetPlaceholder(wrapper).exists()).toBe(false);
    expect(facetLabels(wrapper, 'inLanguage')).toEqual(['first']);
    expect(totalShown(wrapper)).toBe('7');
  });
});

describe('map moves', () => {
  it('searches once, 300 ms after a burst of zooms stops', async () => {
    const { held, search } = heldSearches();
    const { wrapper, fetchMock } = await mountView(SearchMapView, '/map', { api: { search }, attachTo: document.body });
    held[0]?.release(response('first'));
    await flushPromises();
    const mapSearches = () => requestBodies(fetchMock, '/search').filter(isMapSearch).length;
    const zoomIn = wrapper.find('.leaflet-control-zoom-in');

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await zoomIn.trigger('click');
    await vi.advanceTimersByTimeAsync(200);
    await zoomIn.trigger('click');
    await vi.advanceTimersByTimeAsync(299);
    await flushPromises();
    expect(mapSearches()).toBe(1);

    await vi.advanceTimersByTimeAsync(1);
    vi.useRealTimers();
    await flushPromises();
    expect(mapSearches()).toBe(2);
  });

  it('lets the user leave the map before a pending search fires', async () => {
    const { held, search } = heldSearches();
    // Leave guards only register for a view rendered by a router-view.
    const { wrapper, router } = await mountView(RouterView, '/map', {
      api: { search },
      attachTo: document.body,
      routes: [
        { path: '/map', component: SearchMapView },
        { path: '/search', component: { template: '<div />' } },
      ],
    });
    held[0]?.release(response('first'));
    await flushPromises();
    let allowNavigation = () => {};
    const navigationAllowed = new Promise<void>((resolve) => {
      allowNavigation = resolve;
    });
    router.beforeEach(() => navigationAllowed);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await wrapper.find('.leaflet-control-zoom-in').trigger('click');
    const leaving = router.push('/search');
    await vi.advanceTimersByTimeAsync(300);
    vi.useRealTimers();
    allowNavigation();
    await leaving;
    await flushPromises();

    expect(router.currentRoute.value.path).toBe('/search');
  });
});

describe('map cell popup', () => {
  const clickCell = async (wrapper: Wrapper, index = 0) => {
    await wrapper.findAll('.leaflet-marker-icon')[index]?.trigger('click');
    await flushPromises();
  };

  it('opens straight away with a loading state, then shows what the cell holds', async () => {
    const { held, search } = heldSearches();
    const { wrapper } = await mountView(SearchMapView, '/map', { api: { search }, attachTo: document.body });
    held[0]?.release(response('first'));
    await flushPromises();

    await clickCell(wrapper);

    expect(popupContent()?.textContent).toContain('Loading');

    held[1]?.release(response('cellitem'));
    await flushPromises();

    expect(popupContent()?.textContent).toContain('cellitem');
    expect(popupContent()?.textContent).not.toContain('Loading');
  });

  it("cancels a cell's search when another cell is clicked", async () => {
    const { held, search } = heldSearches();
    const { wrapper, fetchMock } = await mountView(SearchMapView, '/map', { api: { search }, attachTo: document.body });
    held[0]?.release(response('first', { grid: { r3gx: 3, r1r0: 2 } }));
    await flushPromises();

    await clickCell(wrapper, 0);
    await clickCell(wrapper, 1);

    const cellSearches = searchSignals(fetchMock);
    expect(cellSearches).toHaveLength(2);
    expect(cellSearches[0]?.aborted).toBe(true);
    expect(cellSearches[1]?.aborted).toBe(false);

    held[1]?.release(response('stalecell'));
    held[2]?.release(response('latestcell'));
    await flushPromises();
    expect(popupContent()?.textContent).toContain('latestcell');
    expect(popupContent()?.textContent).not.toContain('stalecell');
  });

  it("cancels a cell's search when its popup is closed", async () => {
    const { held, search } = heldSearches();
    const { wrapper, fetchMock } = await mountView(SearchMapView, '/map', { api: { search }, attachTo: document.body });
    held[0]?.release(response('first'));
    await flushPromises();

    await clickCell(wrapper);
    document.querySelector<HTMLElement>('.leaflet-popup-close-button')?.click();
    await flushPromises();

    expect(searchSignals(fetchMock)[0]?.aborted).toBe(true);
  });

  it("says so when a cell's search fails", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { held, search } = heldSearches();
    const { wrapper } = await mountView(SearchMapView, '/map', { api: { search }, attachTo: document.body });
    held[0]?.release(response('first'));
    await flushPromises();

    await clickCell(wrapper);
    held[1]?.release({ error: 'Not found' });
    await flushPromises();

    expect(popupContent()?.textContent).toContain('Something went wrong');
  });
});
