import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchMapView from '@/views/SearchMapView.vue';
import { record } from './fixtures/entities';
import { clusterCounts, mountView } from './view-harness';

describe('map search', () => {
  it('shows how much material each area holds', async () => {
    const { wrapper } = await mountView(SearchMapView, '/map', {
      api: { search: { total: 0, searchTime: 0, entities: [], facets: {}, geohashGrid: { r3gx: 12, r1r0: 3 } } },
      capabilities: true,
      attachTo: document.body,
    });

    expect(clusterCounts(wrapper)).toEqual(['12', '3']);
    wrapper.unmount();
  });

  it('assigns the correct theme hook at each count boundary', async () => {
    const { wrapper } = await mountView(SearchMapView, '/map', {
      api: {
        search: {
          total: 0,
          searchTime: 0,
          entities: [],
          facets: {},
          geohashGrid: { r3gx: 1, r1r0: 2, r3gw: 10, r3gv: 11, r3gu: 30, r3gt: 31 },
        },
      },
      capabilities: true,
      attachTo: document.body,
    });

    expect(wrapper.findAll('.oni-map-cell-single')).toHaveLength(1);
    expect(wrapper.findAll('.oni-map-cell-small')).toHaveLength(2);
    expect(wrapper.findAll('.oni-map-cell-medium')).toHaveLength(2);
    expect(wrapper.findAll('.oni-map-cell-large')).toHaveLength(1);
    wrapper.unmount();
  });

  it('themes popup links without changing their navigation', async () => {
    const entity = record('https://example.test/object', 'http://pcdm.org/models#Object', {
      metadata: true,
      content: true,
    });
    const { wrapper, router } = await mountView(SearchMapView, '/map', {
      api: { search: { total: 1, searchTime: 0, entities: [entity], facets: {}, geohashGrid: { r3gx: 1 } } },
      capabilities: true,
      attachTo: document.body,
    });

    await wrapper.find('.leaflet-marker-icon').trigger('click');
    await flushPromises();
    const links = wrapper.findAll('.leaflet-popup-content a.oni-map-popup-link');
    expect(links.map((link) => link.text())).toEqual(['Record name', 'Parent collection', 'See more']);
    expect(links[0]?.attributes('href')).toBe(links[2]?.attributes('href'));
    await links[1]?.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe('/collection?id=arcp%3A%2F%2Fname%2Ccorpus%2Fcollection');
    wrapper.unmount();
  });
});
