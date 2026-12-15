import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import CollectionView from '@/views/CollectionView.vue';
import { mountView } from './view-harness';

const id = 'https://catalog.example.test/repository/AA1/sub';

const collection = (rootCollection: object | null, communicationMode = 'Song') => ({
  id,
  name: 'Collection name',
  entityType: 'http://pcdm.org/models#Collection',
  memberOf: null,
  rootCollection,
  access: { metadata: true, content: true },
  counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
  communicationMode: [communicationMode],
  mediaType: ['audio/x-wav'],
});

const crate = {
  '@context': 'https://w3id.org/ro/crate/1.1/context',
  '@graph': [
    { '@id': 'ro-crate-metadata.json', '@type': 'CreativeWork', about: { '@id': id } },
    { '@id': id, '@type': 'RepositoryCollection', name: 'Collection name' },
  ],
};

const summaryLinks = async (record: object) => {
  const { wrapper } = await mountView(CollectionView, `/collection?id=${encodeURIComponent(id)}`, {
    api: { records: { [id]: record }, crates: { [id]: crate } },
  });

  return wrapper.findAll('a[href^="/search?f="]').map((link) => ({
    text: link.text(),
    filters: JSON.parse(
      decodeURIComponent(new URL(String(link.attributes('href')), 'http://localhost').searchParams.get('f') ?? ''),
    ),
  }));
};

const summaryFilters = async (rootCollection: object | null) =>
  (await summaryLinks(collection(rootCollection))).map(({ filters }) => filters);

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

  it('show a communication mode by its short name and filter by its URL', async () => {
    const spoken = 'https://w3id.org/ldac/terms#SpokenLanguage';

    expect(await summaryLinks(collection(null, spoken))).toContainEqual({
      text: 'SpokenLanguage',
      filters: { communicationMode: [spoken] },
    });
  });
});
