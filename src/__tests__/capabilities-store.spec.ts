import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration');
vi.mock('@sentry/vue', () => ({ captureMessage: vi.fn() }));

import { captureMessage } from '@sentry/vue';
import { ui } from '@/configuration';
import type { ApiService } from '@/services/api';
import { useCapabilitiesStore } from '@/stores/capabilities';
import { basicOnlyPayload, validPayload } from './fixtures/capabilities';

const stubApi = (getCapabilities: () => Promise<object>) => ({ getCapabilities }) as unknown as ApiService;

const aggregation = (name: string) => ({ display: name, name, type: 'standard' as const, active: false });

// 'shape' is typed with something a later spec revision added; 'orphan' is
// declared as a facet the archive never backed with a filter.
const unrenderablePayload = {
  ...validPayload,
  search: {
    ...validPayload.search,
    filters: { ...validPayload.search.filters, shape: { type: 'geo' } },
    facets: { ...validPayload.search.facets, shape: { label: 'Shape' }, orphan: { label: 'Orphan' } },
  },
};

const load = async (store: ReturnType<typeof useCapabilitiesStore>) => {
  await store.init(stubApi(async () => validPayload));
};

const fail = async (store: ReturnType<typeof useCapabilitiesStore>) => {
  await store.init(
    stubApi(async () => {
      throw new Error('network error');
    }),
  );
};

beforeEach(() => {
  setActivePinia(createPinia());
  vi.restoreAllMocks();
  vi.clearAllMocks();
  ui.aggregations = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('capabilities store', () => {
  it('starts pending', () => {
    const store = useCapabilitiesStore();

    expect(store.status).toBe('pending');
  });

  it('transitions to loaded with the parsed payload on a valid response', async () => {
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.status).toBe('loaded');
    expect(store.capabilities).toEqual(validPayload);
  });

  it('transitions to failed, warning and reporting to Sentry, when the fetch throws', async () => {
    const store = useCapabilitiesStore();

    await fail(store);

    expect(store.status).toBe('failed');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('GET /capabilities'));
    expect(captureMessage).toHaveBeenCalledWith(expect.stringContaining('GET /capabilities'), 'error');
  });

  it('transitions to failed on a 404 error response', async () => {
    const store = useCapabilitiesStore();

    await store.init(stubApi(async () => ({ error: 'Not found' })));

    expect(store.status).toBe('failed');
    expect(console.warn).toHaveBeenCalledOnce();
    expect(captureMessage).toHaveBeenCalledOnce();
  });

  it('transitions to failed on a malformed payload', async () => {
    const store = useCapabilitiesStore();

    await store.init(stubApi(async () => ({ apiVersion: '0.1.0' })));

    expect(store.status).toBe('failed');
    expect(console.warn).toHaveBeenCalledOnce();
    expect(captureMessage).toHaveBeenCalledOnce();
  });
});

describe('capabilities store getters', () => {
  describe('hasExtension', () => {
    it('is false while pending', () => {
      expect(useCapabilitiesStore().hasExtension('segments')).toBe(false);
    });

    it('is false when failed', async () => {
      const store = useCapabilitiesStore();
      await fail(store);

      expect(store.hasExtension('segments')).toBe(false);
    });

    it('is true only for declared extensions when loaded', async () => {
      const store = useCapabilitiesStore();
      await load(store);

      expect(store.hasExtension('segments')).toBe(true);
      expect(store.hasExtension('announcements')).toBe(false);
    });
  });

  describe('facetSize', () => {
    it('is undefined while pending', () => {
      expect(useCapabilitiesStore().facetSize).toBeUndefined();
    });

    it('is undefined when failed', async () => {
      const store = useCapabilitiesStore();
      await fail(store);

      expect(store.facetSize).toBeUndefined();
    });

    it('is the declared default and maximum when loaded', async () => {
      const store = useCapabilitiesStore();
      await load(store);

      expect(store.facetSize).toEqual({ default: 10, max: 10000 });
    });
  });

  describe('supportedFilters', () => {
    it('is null while pending', () => {
      expect(useCapabilitiesStore().supportedFilters).toBe(null);
    });

    it('is null when failed', async () => {
      const store = useCapabilitiesStore();
      await fail(store);

      expect(store.supportedFilters).toBe(null);
    });

    it('is the set of declared filter names when loaded, including filter-only fields', async () => {
      const store = useCapabilitiesStore();
      await load(store);

      expect(store.supportedFilters).toEqual(new Set(['inLanguage', 'mediaType', 'createdAt']));
    });
  });

  describe('sanitiseFilters', () => {
    it('passes filters through untouched while pending', () => {
      const filters = { bogusFacet: ['whatever'] };

      expect(useCapabilitiesStore().sanitiseFilters(filters)).toBe(filters);
    });

    it('drops undeclared keys once loaded', async () => {
      const store = useCapabilitiesStore();
      await load(store);

      const sanitised = store.sanitiseFilters({ inLanguage: ['English'], bogusFacet: ['whatever'] });

      expect(sanitised).toEqual({ inLanguage: ['English'] });
    });

    it('keeps filter-only fields that are not facets', async () => {
      const store = useCapabilitiesStore();
      await load(store);

      const filters = { createdAt: ['2020'] };

      expect(store.sanitiseFilters(filters)).toBe(filters);
    });

    it('warns once per dropped key across repeated requests', async () => {
      const store = useCapabilitiesStore();
      await load(store);

      store.sanitiseFilters({ bogusFacet: ['a'] });
      store.sanitiseFilters({ bogusFacet: ['a'], anotherBogus: ['b'] });
      store.sanitiseFilters({ anotherBogus: ['b'] });

      expect(console.warn).toHaveBeenCalledTimes(2);
      expect(vi.mocked(console.warn).mock.calls[0]?.[0]).toContain('bogusFacet');
      expect(vi.mocked(console.warn).mock.calls[1]?.[0]).toContain('anotherBogus');
    });
  });
});

describe('capabilities store sort options', () => {
  const loadSorts = async (sorts: object) => {
    const store = useCapabilitiesStore();
    await store.init(stubApi(async () => ({ ...validPayload, sorts })));

    return store;
  };

  it('offers Relevance then the declared sorts on the search page, labelled by the API', async () => {
    const store = await loadSorts({ id: { label: 'Identifier' }, name: { label: 'Title' } });

    expect(store.searchSortOptions).toEqual([
      { value: 'relevance', label: 'Relevance' },
      { value: 'id', label: 'Identifier' },
      { value: 'name', label: 'Title' },
    ]);
  });

  it('offers only the declared sorts on /list', async () => {
    const store = await loadSorts({ id: { label: 'Identifier' }, name: { label: 'Title' } });

    expect(store.listSortOptions).toEqual([
      { value: 'id', label: 'Identifier' },
      { value: 'name', label: 'Title' },
    ]);
  });

  it('labels a sort without a label by its start-cased key', async () => {
    const store = await loadSorts({ originatedOn: {} });

    expect(store.listSortOptions).toEqual([{ value: 'originatedOn', label: 'Originated On' }]);
  });

  it('declares no sorts while pending or when failed, leaving the search page Relevance alone', async () => {
    const pending = useCapabilitiesStore();
    expect(pending.listSortOptions).toEqual([]);
    expect(pending.searchSortOptions).toEqual([{ value: 'relevance', label: 'Relevance' }]);

    setActivePinia(createPinia());
    const failed = useCapabilitiesStore();
    await fail(failed);
    expect(failed.listSortOptions).toEqual([]);
    expect(failed.searchSortOptions).toEqual([{ value: 'relevance', label: 'Relevance' }]);
  });
});

describe('capabilities store maxResultWindow', () => {
  it('is the declared search.maxResultWindow once loaded', async () => {
    const store = useCapabilitiesStore();
    await load(store);

    expect(store.maxResultWindow).toBe(10000);
  });

  it('is undefined while pending or when undeclared', async () => {
    expect(useCapabilitiesStore().maxResultWindow).toBeUndefined();

    setActivePinia(createPinia());
    const store = useCapabilitiesStore();
    const { maxResultWindow: _, ...search } = validPayload.search;
    await store.init(stubApi(async () => ({ ...validPayload, search })));

    expect(store.maxResultWindow).toBeUndefined();
  });
});

describe('capabilities store facet mismatch check', () => {
  it('records configured facets the API does not declare', async () => {
    ui.aggregations = [aggregation('inLanguage'), aggregation('bogusFacet')];
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.unsupportedFacets).toEqual(['bogusFacet']);
  });

  it('warns once on the console naming all offending facets', async () => {
    ui.aggregations = [aggregation('bogusFacet'), aggregation('anotherBogus')];
    const store = useCapabilitiesStore();

    await load(store);

    expect(console.warn).toHaveBeenCalledOnce();
    expect(vi.mocked(console.warn).mock.calls[0]?.[0]).toContain('bogusFacet, anotherBogus');
  });

  it('raises one Sentry error naming the offending facets', async () => {
    ui.aggregations = [aggregation('bogusFacet')];
    const store = useCapabilitiesStore();

    await load(store);

    expect(captureMessage).toHaveBeenCalledOnce();
    expect(vi.mocked(captureMessage).mock.calls[0]?.[0]).toContain('bogusFacet');
    expect(vi.mocked(captureMessage).mock.calls[0]?.[1]).toBe('error');
  });

  it('produces nothing when the configuration only uses declared facets', async () => {
    ui.aggregations = [aggregation('inLanguage'), aggregation('mediaType')];
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.unsupportedFacets).toEqual([]);
    expect(console.warn).not.toHaveBeenCalled();
    expect(captureMessage).not.toHaveBeenCalled();
  });

  it('skips the check entirely when capabilities failed', async () => {
    ui.aggregations = [aggregation('bogusFacet')];
    const store = useCapabilitiesStore();

    await fail(store);

    expect(store.unsupportedFacets).toEqual([]);
    expect(captureMessage).not.toHaveBeenCalledWith(expect.stringContaining('bogusFacet'), 'error');
  });

  it('skips the check when aggregations are not configured', async () => {
    ui.aggregations = undefined;
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.unsupportedFacets).toEqual([]);
  });
});

describe('capabilities store facetConfig', () => {
  beforeEach(() => {
    ui.aggregations = undefined;
  });

  it('returns configured aggregations verbatim when the configuration declares them', async () => {
    ui.aggregations = [aggregation('inLanguage')];
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.facetConfig).toEqual([aggregation('inLanguage')]);
  });

  it('drops a configured facet whose filter type it does not recognise', async () => {
    ui.aggregations = [aggregation('inLanguage'), aggregation('shape')];
    const store = useCapabilitiesStore();

    await store.init(stubApi(async () => unrenderablePayload));

    expect(store.facetConfig).toEqual([aggregation('inLanguage')]);
  });

  it('drops a configured facet the archive never declared as a filter', async () => {
    ui.aggregations = [aggregation('inLanguage'), aggregation('orphan')];
    const store = useCapabilitiesStore();

    await store.init(stubApi(async () => unrenderablePayload));

    expect(store.facetConfig.map((f) => f.name)).toEqual(['inLanguage']);
  });

  it('keeps a renderable configured facet exactly as authored', async () => {
    const authored = { display: 'Year', name: 'createdAt', type: 'date_histogram' as const, active: true };
    ui.aggregations = [authored];
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.facetConfig).toEqual([authored]);
  });

  it('shows the configured panel in full while capabilities is still pending', () => {
    ui.aggregations = [aggregation('inLanguage'), aggregation('shape')];

    expect(useCapabilitiesStore().facetConfig).toEqual([aggregation('inLanguage'), aggregation('shape')]);
  });

  it('shows the configured panel in full when capabilities failed', async () => {
    ui.aggregations = [aggregation('inLanguage'), aggregation('shape')];
    const store = useCapabilitiesStore();

    await fail(store);

    expect(store.facetConfig).toEqual([aggregation('inLanguage'), aggregation('shape')]);
  });

  it('honours a deliberately empty configured list even once capabilities loads', async () => {
    ui.aggregations = [];
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.facetConfig).toEqual([]);
  });

  it('derives facets from capabilities when aggregations are not configured', async () => {
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.facetConfig).toEqual([
      { name: 'inLanguage', display: 'Language', type: 'standard' },
      { name: 'mediaType', display: 'Media Type', type: 'standard' },
    ]);
  });

  it('types a derived facet as a date histogram when its filter is a date', async () => {
    const store = useCapabilitiesStore();

    await store.init(
      stubApi(async () => ({
        ...validPayload,
        search: { ...validPayload.search, facets: { createdAt: { label: 'Date created' } } },
      })),
    );

    expect(store.facetConfig).toEqual([{ name: 'createdAt', display: 'Date created', type: 'date_histogram' }]);
  });

  it('hides a derived facet whose filter type it does not recognise', async () => {
    const store = useCapabilitiesStore();

    await store.init(
      stubApi(async () => ({
        ...validPayload,
        search: {
          ...validPayload.search,
          filters: { ...validPayload.search.filters, shape: { type: 'geo' } },
          facets: { inLanguage: { label: 'Language' }, shape: { label: 'Shape' } },
        },
      })),
    );

    expect(store.facetConfig).toEqual([{ name: 'inLanguage', display: 'Language', type: 'standard' }]);
  });

  it('hides a derived facet the archive never declared as a filter', async () => {
    const store = useCapabilitiesStore();

    await store.init(
      stubApi(async () => ({
        ...validPayload,
        search: { ...validPayload.search, facets: { inLanguage: {}, orphan: {} } },
      })),
    );

    expect(store.facetConfig.map((f) => f.name)).toEqual(['inLanguage']);
  });

  it('is empty while pending when aggregations are not configured', () => {
    expect(useCapabilitiesStore().facetConfig).toEqual([]);
  });

  it('is empty when capabilities failed and aggregations are not configured', async () => {
    const store = useCapabilitiesStore();

    await fail(store);

    expect(store.facetConfig).toEqual([]);
  });
});

describe('capabilities store dateFilters', () => {
  it("takes the archive's date filter declarations", async () => {
    const store = useCapabilitiesStore();

    await load(store);

    expect([...store.dateFilters]).toEqual(['createdAt']);
  });

  it('unions in configured date_histogram facets so encoding survives a failure', async () => {
    ui.aggregations = [{ display: 'Year', name: 'dateCreated', type: 'date_histogram', active: false }];
    const store = useCapabilitiesStore();

    await fail(store);

    expect([...store.dateFilters]).toEqual(['dateCreated']);
  });

  it('is empty while pending with nothing configured', () => {
    expect([...useCapabilitiesStore().dateFilters]).toEqual([]);
  });
});

describe('capabilities store hiddenFacets', () => {
  it('records configured facets it cannot render', async () => {
    ui.aggregations = [aggregation('inLanguage'), aggregation('shape'), aggregation('orphan')];
    const store = useCapabilitiesStore();

    await store.init(stubApi(async () => unrenderablePayload));

    expect(store.hiddenFacets).toEqual(['shape', 'orphan']);
  });

  it('warns on the console and reports to Sentry naming the offenders', async () => {
    ui.aggregations = [aggregation('shape')];
    const store = useCapabilitiesStore();

    await store.init(stubApi(async () => unrenderablePayload));

    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('shape'));
    expect(captureMessage).toHaveBeenCalledWith(expect.stringContaining('shape'), 'error');
  });

  it('leaves a facet the archive does not declare at all to unsupportedFacets', async () => {
    ui.aggregations = [aggregation('bogusFacet')];
    const store = useCapabilitiesStore();

    await store.init(stubApi(async () => unrenderablePayload));

    expect(store.unsupportedFacets).toEqual(['bogusFacet']);
    expect(store.hiddenFacets).toEqual([]);
  });

  it('is empty when every configured facet is renderable', async () => {
    ui.aggregations = [aggregation('inLanguage')];
    const store = useCapabilitiesStore();

    await load(store);

    expect(store.hiddenFacets).toEqual([]);
  });

  it('is empty while capabilities is pending', () => {
    ui.aggregations = [aggregation('shape')];

    expect(useCapabilitiesStore().hiddenFacets).toEqual([]);
  });
});

describe('capabilities store search types and geo', () => {
  it('lists the declared advanced fields with their labels, start-casing a field without one', async () => {
    const store = useCapabilitiesStore();
    await load(store);

    expect(store.advancedFields).toEqual([
      { value: 'name', label: 'Title' },
      { value: 'description', label: 'Description' },
      { value: 'text', label: 'Text' },
    ]);
    expect(store.hasAdvancedSearch).toBe(true);
    expect(store.geoSupported).toBe(true);
  });

  it('offers no advanced search or geo when the archive declares neither', async () => {
    const store = useCapabilitiesStore();
    await store.init(stubApi(async () => basicOnlyPayload));

    expect(store.advancedFields).toEqual([]);
    expect(store.hasAdvancedSearch).toBe(false);
    expect(store.geoSupported).toBe(false);
  });

  it.each([
    ['missing', undefined],
    ['malformed', 'yes'],
  ])('offers no advanced search, geo or result window when those blocks are %s', async (_, value) => {
    const store = useCapabilitiesStore();
    const search = { ...validPayload.search, searchTypes: value, geo: value, maxResultWindow: value };
    await store.init(stubApi(async () => ({ ...validPayload, search })));

    expect(store.status).toBe('loaded');
    expect(store.advancedFields).toEqual([]);
    expect(store.hasAdvancedSearch).toBe(false);
    expect(store.geoSupported).toBe(false);
    expect(store.mapAvailable).toBe(false);
    expect(store.maxResultWindow).toBeUndefined();
  });

  it('offers no advanced search or geo while pending', () => {
    const store = useCapabilitiesStore();

    expect(store.advancedFields).toEqual([]);
    expect(store.hasAdvancedSearch).toBe(false);
    expect(store.geoSupported).toBe(false);
  });

  it('offers no advanced search or geo when capabilities failed', async () => {
    const store = useCapabilitiesStore();
    await fail(store);

    expect(store.advancedFields).toEqual([]);
    expect(store.hasAdvancedSearch).toBe(false);
    expect(store.geoSupported).toBe(false);
  });
});
