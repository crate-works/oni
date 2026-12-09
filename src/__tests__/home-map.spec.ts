import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isRef, nextTick } from 'vue';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import { ui } from '@/configuration';
import HomeView from '@/views/HomeView.vue';
import { basicOnlyPayload } from './fixtures/capabilities';
import { clusterCounts, type fakeApi, lastRequestBody, mountView, requestBodies } from './view-harness';

const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/map', name: 'map', component: { template: '<div />' } },
  { path: '/:pathMatch(.*)*', component: { template: '<div />' } },
];

const mountHome = (api: Parameters<typeof fakeApi>[0] = {}) =>
  mountView(HomeView, '/', { api, capabilities: true, routes });

const mapLink = (wrapper: Awaited<ReturnType<typeof mountHome>>['wrapper']) => wrapper.find('a[href="/map"]');

type HomeMapConfig = NonNullable<typeof ui.home>['map'];

const configureHomeMap = (map: HomeMapConfig) => {
  if (ui.home) {
    ui.home.map = map;
  }
};

describe('home page map preview', () => {
  beforeEach(() => configureHomeMap({ enabled: true }));

  it('links to the map with the default caption', async () => {
    const { wrapper } = await mountHome();

    expect(mapLink(wrapper).exists()).toBe(true);
    expect(mapLink(wrapper).text()).toContain('Explore the collection on the map');
  });

  it('uses the configured caption', async () => {
    configureHomeMap({ enabled: true, caption: 'Where our recordings come from' });
    const { wrapper } = await mountHome();

    expect(mapLink(wrapper).text()).toContain('Where our recordings come from');
  });

  it('is hidden when not configured', async () => {
    configureHomeMap(undefined);
    const { wrapper } = await mountHome();

    expect(mapLink(wrapper).exists()).toBe(false);
  });

  it('is hidden when disabled', async () => {
    configureHomeMap({ enabled: false });
    const { wrapper } = await mountHome();

    expect(mapLink(wrapper).exists()).toBe(false);
  });

  it('is hidden when the API has no geo search', async () => {
    const { wrapper } = await mountHome({ capabilities: basicOnlyPayload });

    expect(mapLink(wrapper).exists()).toBe(false);
  });

  it('is hidden when maps are disabled', async () => {
    ui.features = { ...ui.features, disableMaps: true };
    try {
      const { wrapper } = await mountHome();

      expect(mapLink(wrapper).exists()).toBe(false);
    } finally {
      ui.features.disableMaps = false;
    }
  });

  it('asks for clusters across the whole catalogue, sized for the zoom it is shown at', async () => {
    // At 1000x600 the sample area fits at zoom 4, so precision 2.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
    const { fetchMock } = await mountHome();

    expect(lastRequestBody(fetchMock, '/search')).toEqual({
      query: '',
      limit: 0,
      boundingBox: {
        topRight: { lat: -11.523088, lng: 162.649886 },
        bottomLeft: { lat: -42.811522, lng: 108.64901 },
      },
      geohashPrecision: 2,
    });
    vi.restoreAllMocks();
  });

  it('shows how much material each area holds', async () => {
    const { wrapper } = await mountHome({
      search: { total: 0, searchTime: 0, entities: [], facets: {}, geohashGrid: { r3gx: 12, r1r0: 3 } },
    });

    expect(clusterCounts(wrapper)).toEqual(['12', '3']);
  });

  it('still links to the map when the clusters cannot be loaded', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { wrapper } = await mountHome({
      search: () => {
        throw new Error('search is down');
      },
    });

    expect(mapLink(wrapper).exists()).toBe(true);
    expect(wrapper.findAll('.leaflet-marker-icon')).toHaveLength(0);
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('leaves the home page address alone', async () => {
    const { router } = await mountHome({
      search: { total: 0, searchTime: 0, entities: [], facets: {}, geohashGrid: { r3gx: 12 } },
    });

    expect(router.currentRoute.value.fullPath).toBe('/');
  });

  it('is a single stop when tabbing through the page', async () => {
    const { wrapper } = await mountHome({
      search: { total: 0, searchTime: 0, entities: [], facets: {}, geohashGrid: { r3gx: 12 } },
    });

    expect(clusterCounts(wrapper)).toEqual(['12']);
    expect(mapLink(wrapper).findAll('[tabindex], .leaflet-interactive')).toHaveLength(0);
  });

  it('follows the chosen language', async () => {
    const { wrapper, i18n } = await mountHome();

    i18n.global.setLocaleMessage('de', { common: { exploreMap: 'Die Sammlung auf der Karte erkunden' } });
    const { locale } = i18n.global;
    if (isRef(locale)) {
      locale.value = 'de';
    }
    await nextTick();

    expect(mapLink(wrapper).text()).toContain('Die Sammlung auf der Karte erkunden');
  });

  it('is not built when the home page is disabled', async () => {
    const home = ui.home;
    if (home) {
      home.enabled = false;
    }
    try {
      const { fetchMock } = await mountHome();

      expect(requestBodies(fetchMock, '/search')).toHaveLength(0);
    } finally {
      if (home) {
        home.enabled = true;
      }
    }
  });
});
