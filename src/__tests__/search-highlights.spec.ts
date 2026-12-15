import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchView from '@/views/SearchView.vue';
import { mountView } from './view-harness';

const searchResult = async (searchExtra: object) => {
  const entity = {
    id: 'arcp://name,corpus/item',
    name: 'An item',
    entityType: 'http://pcdm.org/models#Object',
    access: { metadata: true, content: true },
    counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
    mediaType: [],
    searchExtra: { score: 1, ...searchExtra },
  };
  const { wrapper } = await mountView(SearchView, '/search', {
    capabilities: true,
    api: { search: { total: 1, searchTime: 0, entities: [entity], facets: {}, geohashGrid: {} } },
  });

  return wrapper;
};

const sources: [string, (fragment: string) => object][] = [
  ['a field match', (fragment) => ({ highlight: { description: [fragment] } })],
  ['a segment match', (fragment) => ({ segments: [{ type: 'page', page: 4, highlight: [fragment] }] })],
];

describe.each(sources)('%s in a search result', (_name, searchExtra) => {
  it.each([
    ['mark', 'the <mark class="font-bold">tomato</mark> story'],
    ['em', 'the <em>tomato</em> story'],
  ])('keeps the matched term in <%s>', async (tag, fragment) => {
    const wrapper = await searchResult(searchExtra(fragment));

    expect(wrapper.find(tag).text()).toBe('tomato');
    expect(wrapper.text()).toContain('...the tomato story...');
  });

  it('shows any other markup as text', async () => {
    const wrapper = await searchResult(searchExtra('<img src=x> <i>the</i> <mark onclick="go()">tomato</mark>'));

    expect(wrapper.find('img[src="x"]').exists()).toBe(false);
    expect(wrapper.find('mark').attributes('onclick')).toBeUndefined();
    expect(wrapper.text()).toContain('...<img src=x> <i>the</i> tomato...');
  });

  it('copes with a marker the text cuts short', async () => {
    const wrapper = await searchResult(searchExtra('the</mark> <mark>tomato'));

    expect(wrapper.find('mark').text()).toBe('tomato');
    expect(wrapper.text()).toContain('...the tomato...');
  });
});
