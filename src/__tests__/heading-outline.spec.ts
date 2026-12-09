import type { VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import CollectionView from '@/views/CollectionView.vue';
import ListView from '@/views/ListView.vue';
import ObjectView from '@/views/ObjectView.vue';
import PersonView from '@/views/PersonView.vue';
import SearchMapView from '@/views/SearchMapView.vue';
import SearchView from '@/views/SearchView.vue';
import { crate, record } from './fixtures/entities';
import { mountView } from './view-harness';

const granted = { metadata: true, content: true };

const headings = (wrapper: VueWrapper, level: number) =>
  wrapper.findAll(`h${level}`).map((heading) => heading.text().replace(/\s+/g, ' ').trim());

const expectNoMinorHeadings = (wrapper: VueWrapper) => {
  expect(headings(wrapper, 4)).toEqual([]);
  expect(headings(wrapper, 5)).toEqual([]);
  expect(headings(wrapper, 6)).toEqual([]);
};

const entityViews = [
  {
    name: 'object',
    view: ObjectView,
    entityType: 'http://pcdm.org/models#Object',
    crateType: 'RepositoryObject',
    cards: ['Access', 'Retrieve Metadata (JSON)', 'Citation', 'Member Of', 'Takedown Request'],
  },
  {
    name: 'collection',
    view: CollectionView,
    entityType: 'http://pcdm.org/models#Collection',
    crateType: 'RepositoryCollection',
    cards: ['Access'],
  },
  { name: 'person', view: PersonView, entityType: 'http://schema.org/Person', crateType: 'Person', cards: ['Access'] },
];

describe.each(entityViews)('$name page', ({ name, view, entityType, crateType, cards }) => {
  const id = `arcp://name,corpus/${name}`;

  it('has the entity name as its only h1 and its cards as h2s', async () => {
    const { wrapper } = await mountView(view, `/${name}?id=${encodeURIComponent(id)}`, {
      api: { records: { [id]: record(id, entityType, granted) }, crates: { [id]: crate(id, crateType) } },
    });

    const [h1, ...otherH1s] = headings(wrapper, 1);
    expect(otherH1s).toEqual([]);
    expect(h1).toContain('Crate name');
    expect(headings(wrapper, 2)).toEqual(expect.arrayContaining(cards));
    expectNoMinorHeadings(wrapper);
  });
});

const searchEntities = [
  record('arcp://name,corpus/one', 'http://pcdm.org/models#Object', granted),
  { ...record('arcp://name,corpus/two', 'http://pcdm.org/models#Object', granted), name: 'Second record' },
];
const searchApi = { search: { total: 2, searchTime: 0, entities: searchEntities, facets: {}, geohashGrid: {} } };

describe.each([
  { name: 'search', view: SearchView, url: '/search', title: 'Search', resultTitles: ['Record name', 'Second record'] },
  // Map result names only render once a marker popup is opened.
  { name: 'map', view: SearchMapView, url: '/map', title: 'Map', resultTitles: [] },
])('$name page', ({ view, url, title, resultTitles }) => {
  it('has a single hidden h1, the results count as an h2 and result names as h3s', async () => {
    const { wrapper } = await mountView(view, url, { capabilities: true, attachTo: document.body, api: searchApi });

    expect(wrapper.findAll('h1').map((h1) => [h1.text(), h1.classes('sr-only')])).toEqual([[title, true]]);
    expect(headings(wrapper, 2)).toEqual(expect.arrayContaining([expect.stringMatching(/^Total:? 2/)]));
    expect(headings(wrapper, 3)).toEqual(resultTitles);
    expectNoMinorHeadings(wrapper);
  });
});

it('has a hidden h1 on the list page and each entity name as an h3', async () => {
  const { wrapper } = await mountView(ListView, '/list', {
    capabilities: true,
    api: { entities: { total: 2, entities: searchEntities } },
  });

  expect(wrapper.findAll('h1').map((h1) => h1.classes('sr-only'))).toEqual([true]);
  expect(headings(wrapper, 3)).toEqual(['Record name', 'Second record']);
  expectNoMinorHeadings(wrapper);
});
