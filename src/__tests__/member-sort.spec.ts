import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import { ApiService } from '@/services/api';
import { useCapabilitiesStore } from '@/stores/capabilities';
import CollectionView from '@/views/CollectionView.vue';
import ObjectView from '@/views/ObjectView.vue';
import { validPayload } from './fixtures/capabilities';
import { crate, record } from './fixtures/entities';
import { mountView } from './view-harness';

const id = 'arcp://name,corpus/entity';
const idOnlyPayload = { ...validPayload, entities: { sorts: { id: {} } } };

const pages = [
  { page: 'collection', view: CollectionView, entityType: 'http://pcdm.org/models#Collection' },
  { page: 'object', view: ObjectView, entityType: 'http://pcdm.org/models#Object' },
];

describe.each(pages)('members on the $page page', ({ page, view, entityType }) => {
  const sorts = new Set<string | null>();

  beforeEach(() => sorts.clear());
  afterEach(() => vi.useRealTimers());

  const mountPage = (capabilities: object, loadCapabilities = true) =>
    mountView(view, `/${page}?id=${encodeURIComponent(id)}`, {
      capabilities: loadCapabilities,
      api: {
        capabilities,
        records: { [id]: record(id, entityType, { metadata: true, content: true }) },
        crates: { [id]: crate(id, 'Dataset') },
        entities: (query) => {
          sorts.add(query.get('sort'));

          return { total: 0, entities: [] };
        },
      },
    });

  it('are sorted by memberSort when the API declares it', async () => {
    await mountPage(validPayload);

    expect([...sorts]).toEqual(['name']);
  });

  it('are sorted by id when the API does not declare memberSort', async () => {
    await mountPage(idOnlyPayload);

    expect([...sorts]).toEqual(['id']);
  });

  it('are sorted by memberSort when capabilities failed', async () => {
    await mountPage({});

    expect([...sorts]).toEqual(['name']);
  });

  it('never use an undeclared memberSort when capabilities loads after the page', async () => {
    await mountPage(idOnlyPayload, false);

    await useCapabilitiesStore().init(new ApiService());
    await flushPromises();

    expect([...sorts]).toEqual(['id']);
  });

  it('are sorted by id when capabilities takes too long to settle', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mountPage(idOnlyPayload, false);
    expect([...sorts]).toEqual([]);

    await vi.advanceTimersByTimeAsync(5000);
    await flushPromises();

    expect([...sorts]).toEqual(['id']);
  });
});
