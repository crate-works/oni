import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchFacet from '@/components/SearchFacet.vue';
import SearchView from '@/views/SearchView.vue';
import { validPayload } from './fixtures/capabilities';
import { fakeApi, mountView, requestBodies } from './view-harness';

const capabilities = {
  ...validPayload,
  search: {
    ...validPayload.search,
    filters: { ...validPayload.search.filters, license: { type: 'string' } },
    facets: { ...validPayload.search.facets, license: {} },
  },
};

const topLanguages = [
  { name: 'eng', label: 'English', count: 9 },
  { name: 'bis', label: 'Bislama', count: 5 },
  { name: 'ace', label: 'Acehnese', count: 2 },
];
const allLanguages = [...topLanguages, { name: 'zzz', label: 'Zaza', count: 1 }];
const licenses = [{ name: 'CC-BY', count: 4 }];
const entity = {
  id: 'https://example.test/item',
  name: 'An item',
  entityType: 'http://pcdm.org/models#Object',
  counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
  mediaType: [],
};

type Body = { limit?: number; facetSize?: Record<string, number> };

const searchResponse = (body: Body, incompleteFacets: string[]) =>
  body.limit === 0
    ? { total: 1, searchTime: 0, entities: [], facets: { inLanguage: allLanguages, license: [] }, geohashGrid: {} }
    : {
        total: 1,
        searchTime: 0,
        entities: [entity],
        facets: { inLanguage: topLanguages, license: licenses },
        incompleteFacets,
        geohashGrid: {},
      };

const filterUrl = (filters: Record<string, string[]>) =>
  `/search?f=${encodeURIComponent(encodeURIComponent(JSON.stringify(filters)))}`;

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

// fullListGate holds back the response to a full-list request until it resolves.
const mountSearch = async ({
  url = '/search',
  incompleteFacets = ['inLanguage'],
  fullListGate = Promise.resolve(),
} = {}) => {
  const fetchMock = fakeApi({ capabilities, search: (body) => searchResponse(body as Body, incompleteFacets) });
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = fetchMock(input, init);
    if (JSON.parse(String(init?.body ?? '{}')).limit === 0) {
      await fullListGate;
    }

    return response;
  };
  const mounted = await mountView(SearchView, url, { capabilities: true });

  return { ...mounted, fetchMock };
};

type Wrapper = Awaited<ReturnType<typeof mountSearch>>['wrapper'];

const facetLabels = (wrapper: Wrapper, facet = 'inLanguage') =>
  wrapper.findAll(`label[for^="${facet}_"]`).map((label) => label.text().replace(/\s*\d+$/, ''));

const showAllButton = (wrapper: Wrapper, facet = 'inLanguage') => wrapper.find(`[data-show-all="${facet}"]`);

const filterBox = (wrapper: Wrapper, facet: string) =>
  // biome-ignore lint/style/noNonNullAssertion: the facet is rendered
  wrapper
    .findAllComponents(SearchFacet)
    .find((component) => component.props('facetName') === facet)!
    .find('input');

const fullListRequests = (fetchMock: ReturnType<typeof fakeApi>) =>
  requestBodies(fetchMock, '/search').filter((body) => body.limit === 0);

describe('facet value order', () => {
  it('lists values in count order, highest first', async () => {
    const { wrapper } = await mountSearch();

    expect(facetLabels(wrapper)).toEqual(['English', 'Bislama', 'Acehnese']);
  });

  it('pins selected values at the top, then the rest in count order', async () => {
    const { wrapper } = await mountSearch({ url: filterUrl({ inLanguage: ['ace'] }) });

    expect(facetLabels(wrapper)).toEqual(['Acehnese', 'English', 'Bislama']);
  });
});

describe('show all', () => {
  it('is offered for a facet the response lists as incomplete, and not for a complete one', async () => {
    const { wrapper } = await mountSearch();

    expect(showAllButton(wrapper).exists()).toBe(true);
    expect(showAllButton(wrapper, 'license').exists()).toBe(false);
  });

  it('fetches the current search again with no results and the full size for that facet only', async () => {
    const { wrapper, fetchMock } = await mountSearch({ url: filterUrl({ license: ['CC-BY'] }) });
    const [firstSearch] = requestBodies(fetchMock, '/search');

    await showAllButton(wrapper).trigger('click');
    await flushPromises();

    expect(fullListRequests(fetchMock)).toEqual([{ ...firstSearch, limit: 0, facetSize: { inLanguage: 10000 } }]);
  });

  it('then lists every value in count order, with selected values first, and stops offering show all', async () => {
    const { wrapper } = await mountSearch({ url: filterUrl({ inLanguage: ['ace'] }) });

    await showAllButton(wrapper).trigger('click');
    await flushPromises();

    expect(facetLabels(wrapper)).toEqual(['Acehnese', 'English', 'Bislama', 'Zaza']);
    expect(showAllButton(wrapper).exists()).toBe(false);
  });

  it('shows a loading state and leaves the results and other facets alone while the full list loads', async () => {
    let release = () => {};
    const fullListGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { wrapper } = await mountSearch({ fullListGate });

    await showAllButton(wrapper).trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-loading-all="inLanguage"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('An item');
    expect(facetLabels(wrapper)).toEqual(['English', 'Bislama', 'Acehnese']);

    release();
    await flushPromises();

    expect(wrapper.find('[data-loading-all="inLanguage"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('An item');
    expect(facetLabels(wrapper, 'license')).toEqual(['CC-BY']);
  });
});

describe('facet filter box', () => {
  it('fetches the full list of an incomplete facet once, then filters across every value', async () => {
    const { wrapper, fetchMock } = await mountSearch();

    await filterBox(wrapper, 'inLanguage').setValue('Za');
    await flushPromises();
    await filterBox(wrapper, 'inLanguage').setValue('Zaz');
    await flushPromises();

    expect(fullListRequests(fetchMock)).toHaveLength(1);
    expect(facetLabels(wrapper)).toEqual(['Zaza']);
  });

  it('sends no request when typing in a complete facet', async () => {
    const { wrapper, fetchMock } = await mountSearch();

    await filterBox(wrapper, 'license').setValue('CC');
    await flushPromises();

    expect(fullListRequests(fetchMock)).toEqual([]);
    expect(facetLabels(wrapper, 'license')).toEqual(['CC-BY']);
  });
});
