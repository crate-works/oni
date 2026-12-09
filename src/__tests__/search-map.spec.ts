import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchMapView from '@/views/SearchMapView.vue';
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
});
