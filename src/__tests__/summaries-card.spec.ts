import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import CollectionView from '@/views/CollectionView.vue';
import { fakeApi, mountView } from './view-harness';

const id = 'https://catalog.example.test/repository/AA1/sub';

const collection = (rootCollection: object | null) => ({
  id,
  name: 'Collection name',
  entityType: 'http://pcdm.org/models#Collection',
  memberOf: null,
  rootCollection,
  access: { metadata: true, content: true },
  counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
  communicationMode: ['Song'],
  mediaType: ['audio/x-wav'],
});

const crate = {
  '@context': 'https://w3id.org/ro/crate/1.1/context',
  '@graph': [
    { '@id': 'ro-crate-metadata.json', '@type': 'CreativeWork', about: { '@id': id } },
    { '@id': id, '@type': 'RepositoryCollection', name: 'Collection name' },
  ],
};

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

const summaryFilters = async (rootCollection: object | null) => {
  globalThis.fetch = fakeApi({ records: { [id]: collection(rootCollection) }, crates: { [id]: crate } });
  const { wrapper } = await mountView(CollectionView, `/collection?id=${encodeURIComponent(id)}`);

  return wrapper
    .findAll('a[href^="/search?f="]')
    .map((link) =>
      JSON.parse(
        decodeURIComponent(new URL(String(link.attributes('href')), 'http://localhost').searchParams.get('f') ?? ''),
      ),
    );
};

describe('collection summary links', () => {
  it('filter by the root collection ID', async () => {
    const filters = await summaryFilters({ id: 'https://catalog.example.test/repository/AA1', name: 'AA1 - Title' });

    expect(filters).toEqual([
      { rootCollection: ['https://catalog.example.test/repository/AA1'], communicationMode: ['Song'] },
      { rootCollection: ['https://catalog.example.test/repository/AA1'], encodingFormat: ['audio/x-wav'] },
    ]);
  });

  it('send no root collection filter on a top-level collection', async () => {
    const filters = await summaryFilters(null);

    expect(filters).toEqual([{ communicationMode: ['Song'] }, { encodingFormat: ['audio/x-wav'] }]);
  });
});
