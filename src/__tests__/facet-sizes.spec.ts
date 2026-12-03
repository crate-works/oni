import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchFacet from '@/components/SearchFacet.vue';
import SearchView from '@/views/SearchView.vue';
import { validPayload } from './fixtures/capabilities';
import { facetLabels, mountView, requestBodies, searchUrl } from './view-harness';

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
  access: { metadata: true, content: true },
  counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
  mediaType: [],
};

type Body = { limit?: number; facetSize?: Record<string, number> };

const searchResponse = (body: Body, incompleteFacets: string[], fullListIncomplete: string[]) =>
  body.limit === 0
    ? {
        total: 1,
        searchTime: 0,
        entities: [],
        facets: { inLanguage: allLanguages, license: [] },
        incompleteFacets: fullListIncomplete,
        geohashGrid: {},
      }
    : {
        total: 1,
        searchTime: 0,
        entities: [entity],
        facets: { inLanguage: topLanguages, license: licenses },
        incompleteFacets,
        geohashGrid: {},
      };

// fullListGate holds back the response to a full-list request until it resolves; a full-list
// request fails outright when fullListFails is set.
const mountSearch = ({
  url = '/search',
  incompleteFacets = ['inLanguage'],
  fullListGate = Promise.resolve(),
  fullListFails = false,
  fullListIncomplete = [] as string[],
} = {}) =>
  mountView(SearchView, url, {
    capabilities: true,
    api: {
      capabilities,
      search: async (body) => {
        if (body.limit === 0) {
          await fullListGate;
          if (fullListFails) {
            throw new Error('network error');
          }
        }

        return searchResponse(body as Body, incompleteFacets, fullListIncomplete);
      },
    },
  });

type Wrapper = Awaited<ReturnType<typeof mountSearch>>['wrapper'];

const showAllButton = (wrapper: Wrapper, facet = 'inLanguage') => wrapper.find(`[data-show-all="${facet}"]`);

const filterBox = (wrapper: Wrapper, facet: string) =>
  // biome-ignore lint/style/noNonNullAssertion: the facet is rendered
  wrapper
    .findAllComponents(SearchFacet)
    .find((component) => component.props('facetName') === facet)!
    .find('input');

const fullListRequests = (fetchMock: Awaited<ReturnType<typeof mountSearch>>['fetchMock']) =>
  requestBodies(fetchMock, '/search').filter((body) => body.limit === 0);

// The filter box waits for typing to pause before fetching a full list.
const typeInFilter = async (wrapper: Wrapper, facet: string, text: string, { pause = true } = {}) => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await filterBox(wrapper, facet).setValue(text);
  if (pause) {
    await vi.advanceTimersByTimeAsync(1000);
  }
  vi.useRealTimers();
  await flushPromises();
};

afterEach(() => {
  vi.useRealTimers();
});

describe('facet value order', () => {
  it('lists values in count order, highest first', async () => {
    const { wrapper } = await mountSearch();

    expect(facetLabels(wrapper, 'inLanguage')).toEqual(['English', 'Bislama', 'Acehnese']);
  });

  it('pins selected values at the top, then the rest in count order', async () => {
    const { wrapper } = await mountSearch({ url: searchUrl({ f: { inLanguage: ['ace'] } }) });

    expect(facetLabels(wrapper, 'inLanguage')).toEqual(['Acehnese', 'English', 'Bislama']);
  });
});

describe('show all', () => {
  it('is offered for a facet the response lists as incomplete, and not for a complete one', async () => {
    const { wrapper } = await mountSearch();

    expect(showAllButton(wrapper).exists()).toBe(true);
    expect(showAllButton(wrapper, 'license').exists()).toBe(false);
  });

  it('fetches the current search again with no results and the full size for that facet only', async () => {
    const { wrapper, fetchMock } = await mountSearch({ url: searchUrl({ f: { license: ['CC-BY'] } }) });
    const [firstSearch] = requestBodies(fetchMock, '/search');

    await showAllButton(wrapper).trigger('click');
    await flushPromises();

    expect(fullListRequests(fetchMock)).toEqual([{ ...firstSearch, limit: 0, facetSize: { inLanguage: 10000 } }]);
  });

  it('then lists every value in count order, with selected values first, and stops offering show all', async () => {
    const { wrapper } = await mountSearch({ url: searchUrl({ f: { inLanguage: ['ace'] } }) });

    await showAllButton(wrapper).trigger('click');
    await flushPromises();

    expect(facetLabels(wrapper, 'inLanguage')).toEqual(['Acehnese', 'English', 'Bislama', 'Zaza']);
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
    expect(facetLabels(wrapper, 'inLanguage')).toEqual(['English', 'Bislama', 'Acehnese']);

    release();
    await flushPromises();

    expect(wrapper.find('[data-loading-all="inLanguage"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('An item');
    expect(facetLabels(wrapper, 'license')).toEqual(['CC-BY']);
  });

  it('notes a full list still cut short at the maximum, without offering show all or fetching again', async () => {
    const { wrapper, fetchMock } = await mountSearch({ fullListIncomplete: ['inLanguage'] });

    await showAllButton(wrapper).trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-capped="inLanguage"]').text()).toBe('Showing the top 10000 values');
    expect(showAllButton(wrapper).exists()).toBe(false);

    await typeInFilter(wrapper, 'inLanguage', 'Za');
    expect(fullListRequests(fetchMock)).toHaveLength(1);
  });

  it('keeps offering show all after a failed full list, retrying on a click', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { wrapper, fetchMock } = await mountSearch({ fullListFails: true });

    await showAllButton(wrapper).trigger('click');
    await flushPromises();
    await showAllButton(wrapper).trigger('click');
    await flushPromises();

    expect(fullListRequests(fetchMock)).toHaveLength(2);
  });
});

describe('facet filter box', () => {
  it('fetches the full list of an incomplete facet once, then filters across every value', async () => {
    const { wrapper, fetchMock } = await mountSearch();

    await typeInFilter(wrapper, 'inLanguage', 'Za');
    await typeInFilter(wrapper, 'inLanguage', 'Zaz');

    expect(fullListRequests(fetchMock)).toHaveLength(1);
    expect(facetLabels(wrapper, 'inLanguage')).toEqual(['Zaza']);
  });

  it('waits for typing to pause before fetching the full list', async () => {
    const { wrapper, fetchMock } = await mountSearch();

    await typeInFilter(wrapper, 'inLanguage', 'Z', { pause: false });

    expect(fullListRequests(fetchMock)).toEqual([]);
  });

  it('does not fetch the full list again from the filter box once it has failed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { wrapper, fetchMock } = await mountSearch({ fullListFails: true });

    await typeInFilter(wrapper, 'inLanguage', 'Z');
    await typeInFilter(wrapper, 'inLanguage', 'Za');
    await typeInFilter(wrapper, 'inLanguage', 'Zaz');

    expect(fullListRequests(fetchMock)).toHaveLength(1);
    expect(showAllButton(wrapper).exists()).toBe(true);
  });

  it('sends no request when typing in a complete facet', async () => {
    const { wrapper, fetchMock } = await mountSearch();

    await typeInFilter(wrapper, 'license', 'CC');

    expect(fullListRequests(fetchMock)).toEqual([]);
    expect(facetLabels(wrapper, 'license')).toEqual(['CC-BY']);
  });
});
