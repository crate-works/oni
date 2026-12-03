import { useGtm } from '@gtm-support/vue-gtm';
import { computed, inject, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { resolveSort, type SortOrder, startingOrder, toRequestFilters, yearFromFilterValue } from '@/capabilities';
import { defaultPageSize, ui } from '@/configuration';
import type { ApiService, EntityType, GetSearchResponse, SearchParams } from '@/services/api';
import { useCapabilitiesStore } from '@/stores/capabilities';

const { mapConfig } = ui;

export type Bucket = {
  name: string;
  label?: string;
  count: number;
};

export type HierarchicalBucket = {
  name: string;
  count: number;
  children: Bucket[];
};

export type FacetType = {
  buckets: Bucket[] | HierarchicalBucket[];
  display: string;
  order: number;
  name: string;
  active: boolean;
  help?: string;
  type?: 'standard' | 'hierarchical';
  // The response cut the value list short and the full list can be fetched.
  incomplete: boolean;
  loadingAll: boolean;
};

export type AdvancedSearchLine = {
  field: string;
  operation: string;
  operator: string;
  type: string;
  searchInput: string;
};

export type SetSearchParamsOptions = {
  zoomLevel?: number;
  boundingBox?: { topRight: { lat: number; lng: number }; bottomLeft: { lat: number; lng: number } };
  advancedSearchLines?: AdvancedSearchLine[];
  advancedSearchEnabled?: boolean;
};

export const blankAdvancedSearchLine: AdvancedSearchLine = {
  field: 'all_fields',
  operation: 'AND',
  operator: 'AND',
  type: 'phrase',
  searchInput: '',
};

export const ordering: { value: SortOrder; label: string }[] = [
  { value: 'asc', label: 'Ascending' },
  { value: 'desc', label: 'Descending' },
];

// Blank lines are left out, so an all-blank search is "", which matches everything. The grammar
// has no binary NOT, so a NOT joining two lines is sent as AND NOT.
export const generateQueryString = (lines: AdvancedSearchLine[]) => {
  const filled = lines.filter(({ searchInput }) => searchInput.trim());

  return filled.reduce((query, { field, searchInput }, index) => {
    const term = field === 'all_fields' ? `(${searchInput})` : `${field}: (${searchInput})`;
    const operation = filled[index - 1]?.operation;
    if (!operation) {
      return term;
    }

    return `${query} ${operation === 'NOT' ? 'AND NOT' : operation} ${term}`;
  }, '');
};

export const useSearch = (searchType: 'list' | 'map') => {
  const router = useRouter();
  const route = useRoute();
  const gtm = useGtm();

  const api = inject<ApiService>('api');
  if (!api) {
    throw new Error('API instance not provided');
  }

  const isMap = searchType === 'map';

  const capabilitiesStore = useCapabilitiesStore();

  // Search state
  const searchInput = ref('');
  const advancedSearchLines = ref<AdvancedSearchLine[]>([{ ...blankAdvancedSearchLine }]);
  const advancedSearchRequested = ref(false);
  // An old ?a= link mustn't send an advanced query to an API that doesn't declare it. Pending
  // trusts the URL, as sorts do.
  const advancedSearchOffered = computed(
    () => capabilitiesStore.status === 'pending' || capabilitiesStore.hasAdvancedSearch,
  );
  const advancedSearchEnabled = computed(() => advancedSearchOffered.value && advancedSearchRequested.value);
  const filters = ref<Record<string, string[]>>({});

  // Pagination
  const pageSize = ref(defaultPageSize);
  const currentPage = ref(1);
  const totals = ref(0);

  // Other
  const facets = ref<FacetType[]>();
  const isLoading = ref(false);
  const filtersChanged = ref(false);
  const errorDialogText = ref<string | undefined>();
  const entities = ref<EntityType[]>([]);

  const more = ref(false);
  const filterButton = ref([]);
  const isBrowse = ref(false);

  const defaultSort = 'relevance';
  const selectedSort = ref(defaultSort);
  const selectedOrder = ref(startingOrder(defaultSort));
  const sortOptions = computed(() => capabilitiesStore.searchSortOptions);

  // Map Stuff
  const zoomLevel = ref(mapConfig.zoom);
  const boundingBox = ref(mapConfig.boundingBox);
  const geohashGrid = ref<Record<string, number>>({});

  const clearFilter = async (f: string, filterKey: string) => {
    if (filters.value[filterKey]) {
      filters.value[filterKey].splice(filters.value[filterKey].indexOf(f), 1);

      if (filters.value[filterKey].length === 0) {
        delete filters.value[filterKey];
      }

      await syncStateToUrlAndNavigate();
    }
  };

  const syncStateFromUrl = () => {
    searchInput.value = route.query.q?.toString() || '';

    const offered = capabilitiesStore.status === 'loaded' ? sortOptions.value.map(({ value }) => value) : null;
    const { sort, order } = resolveSort(
      { sort: route.query.sort?.toString(), order: route.query.order?.toString() },
      offered,
      defaultSort,
    );
    selectedSort.value = sort;
    selectedOrder.value = order;

    filters.value = {};

    if (route.query.f) {
      const filterQuery = JSON.parse(decodeURIComponent(route.query.f.toString())) as Record<string, string[]>;
      for (const [key, val] of Object.entries(filterQuery)) {
        const values = capabilitiesStore.dateFilters.has(key) ? val.flatMap((v) => yearFromFilterValue(v) ?? []) : val;
        filters.value[key] = values;
        if (filters.value[key].length === 0) {
          delete filters.value[key];
        }
      }
    }

    if (route.query.a && advancedSearchOffered.value) {
      // TODO: We should really use zod to validate
      advancedSearchLines.value = JSON.parse(decodeURIComponent(route.query.a.toString())) as AdvancedSearchLine[];
      advancedSearchRequested.value = true;
    }

    zoomLevel.value = route.query.z ? Number.parseInt(route.query.z.toString(), 10) : mapConfig.zoom;

    boundingBox.value = route.query.bb
      ? (JSON.parse(decodeURIComponent(route.query.bb.toString())) as typeof mapConfig.boundingBox)
      : mapConfig.boundingBox;
  };

  const syncStateToUrlAndNavigate = async () => {
    const query: {
      q?: string;
      f?: string;
      a?: string;
      z?: string;
      p?: string;
      bb?: string;
      sort?: string;
      order?: string;
    } = {};

    if (selectedSort.value !== defaultSort || selectedOrder.value !== startingOrder(defaultSort)) {
      query.sort = selectedSort.value;
      query.order = selectedOrder.value;
    }

    if (Object.keys(filters.value).length > 0) {
      query.f = encodeURIComponent(JSON.stringify(filters.value));
    }

    if (advancedSearchEnabled.value) {
      query.a = encodeURIComponent(JSON.stringify(advancedSearchLines.value));
      currentPage.value = 1;
    } else {
      query.q = searchInput.value ? searchInput.value.toString() : undefined;
    }

    if (isMap) {
      query.z = zoomLevel.value.toString();
      query.bb = encodeURIComponent(JSON.stringify(boundingBox.value));
    }

    await router.push({ path: isMap ? 'map' : 'search', query, replace: true });
  };

  const setSearchParams = (options: SetSearchParamsOptions) => {
    if (options.zoomLevel) {
      zoomLevel.value = options.zoomLevel;
    }

    if (options.boundingBox) {
      boundingBox.value = options.boundingBox;
    }

    if (options.advancedSearchLines) {
      advancedSearchLines.value = options.advancedSearchLines;
      syncStateToUrlAndNavigate();
    }

    if ('advancedSearchEnabled' in options) {
      advancedSearchRequested.value = !!options.advancedSearchEnabled;
      if (advancedSearchRequested.value) {
        searchInput.value = '';
      } else {
        advancedSearchLines.value = [blankAdvancedSearchLine];
      }
    }
  };

  const calculatePrecision = (zoomLevel: number) => {
    // This is a way to match zoom levels in leaflet vs precision levels in elastic/opensearch geoHashGridAggregation
    let precision = Math.floor(zoomLevel / 2);

    if (precision < 1) {
      precision = 1;
    } else if (precision > 7) {
      precision = 7;
    }

    return precision;
  };

  const search = async () => {
    filtersChanged.value = false;

    isLoading.value = true;

    const query = advancedSearchEnabled.value
      ? generateQueryString(advancedSearchLines.value)
      : searchInput.value.toString();

    try {
      const params: SearchParams = {
        query,
        searchType: advancedSearchEnabled.value ? 'advanced' : 'basic',
        filters: toRequestFilters(filters.value, capabilitiesStore.dateFilters),
        limit: pageSize.value,
        offset: (currentPage.value - 1) * pageSize.value,
        sort: selectedSort.value,
        order: selectedOrder.value,
      };

      if (isMap) {
        params.geohashPrecision = calculatePrecision(zoomLevel.value);
        params.boundingBox = { ...boundingBox.value };
      }

      const results = await api.search(params);
      if ('error' in results) {
        errorDialogText.value = results.error;
        isLoading.value = false;

        return;
      }

      entities.value = [];

      if (results.entities) {
        totals.value = results.total;

        for (const entity of results.entities) {
          entities.value.push(entity);
        }

        more.value = true;
      } else {
        more.value = false;
      }

      if (results.facets) {
        rawFacets.value = results.facets;
        incompleteFacets.value = results.incompleteFacets ?? [];
        facetsSearch = params;
      }

      geohashGrid.value = results.geohashGrid;

      isLoading.value = false;

      gtm?.trackEvent({
        event: '/search',
        category: 'search',
        label: 'search',
      });
    } catch (e) {
      const err = e as Error;
      errorDialogText.value = err.message;
      isLoading.value = false;
    }
  };

  const aggregateIntoDecades = (yearBuckets: Array<{ name: string; count: number }>): HierarchicalBucket[] => {
    const decadeMap = new Map<string, { count: number; years: Array<{ name: string; count: number }> }>();

    // A date bucket's name is its four-digit UTC year, kept as sent: the year-range filter needs all four digits.
    for (const bucket of yearBuckets) {
      if (!/^\d{4}$/.test(bucket.name)) {
        continue;
      }

      const year = Number.parseInt(bucket.name, 10);
      const decadeStart = Math.floor(year / 10) * 10;
      const decadeName = `${decadeStart}s`;

      const decade = decadeMap.get(decadeName);
      const yearBucket = { name: bucket.name, count: bucket.count };

      if (decade) {
        decade.count += bucket.count;
        decade.years.push(yearBucket);
      } else {
        decadeMap.set(decadeName, { count: bucket.count, years: [yearBucket] });
      }
    }

    const hierarchicalBuckets: HierarchicalBucket[] = [];

    for (const [decadeName, data] of decadeMap.entries()) {
      hierarchicalBuckets.push({
        name: decadeName,
        count: data.count,
        children: data.years.sort((a, b) => Number.parseInt(a.name, 10) - Number.parseInt(b.name, 10)),
      });
    }

    return hierarchicalBuckets;
  };

  // The facet panel derives from the last search response plus the facet
  // definitions, which can change after the response lands: when
  // ui.aggregations is not configured they come from GET /capabilities, which
  // loads in parallel with the first search. This watch is the only writer of
  // facets; populateFacets isn't a pure derivation because it preserves each
  // facet's expanded state across searches.
  const rawFacets = ref<GetSearchResponse['facets']>();
  const incompleteFacets = ref<string[]>([]);
  const loadingFacets = ref<string[]>([]);
  // The search the shown facets came from, repeated to fetch a facet's full list.
  let facetsSearch: SearchParams | undefined;

  watch([rawFacets, incompleteFacets, loadingFacets, () => capabilitiesStore.facetConfig], () => {
    if (rawFacets.value) {
      facets.value = populateFacets(rawFacets.value);
    }
  });

  const populateFacets = (newFacets: GetSearchResponse['facets']) => {
    const a: FacetType[] = [];
    const aggInfo = capabilitiesStore.facetConfig;

    for (const facet of Object.keys(newFacets)) {
      const order = aggInfo.findIndex((a) => a.name === facet);
      if (order < 0) {
        continue;
      }

      // biome-ignore lint/style/noNonNullAssertion: impossible for it to not exist
      const info = aggInfo[order]!;
      const display = info.display;
      const name = info.name;
      const help = info.help;
      const type = info.type;
      const hasSelectedValues = !!filters.value[facet] && filters.value[facet].length > 0;
      const existingFacet = facets.value?.find((f) => f.name === name);
      const active = Boolean(hasSelectedValues || existingFacet?.active || info.active);

      // biome-ignore lint/style/noNonNullAssertion: impossible for it to not exist
      const rawBuckets = newFacets[facet]!;

      // Process date histogram facets into hierarchical decade structure
      const buckets = type === 'date_histogram' ? aggregateIntoDecades(rawBuckets) : rawBuckets;

      a.push({
        buckets,
        display: display || facet,
        order,
        name,
        help,
        active,
        type: type === 'date_histogram' ? 'hierarchical' : 'standard',
        incomplete: !!capabilitiesStore.facetSize && incompleteFacets.value.includes(facet),
        loadingAll: loadingFacets.value.includes(facet),
      });
    }

    return a.sort((a, b) => a.order - b.order);
  };

  // Replaces only this facet's values: results and the other facets stay as they are.
  const loadFullFacet = async (name: string) => {
    const max = capabilitiesStore.facetSize?.max;
    const searchedWith = facetsSearch;
    if (!max || !searchedWith || !incompleteFacets.value.includes(name) || loadingFacets.value.includes(name)) {
      return;
    }

    loadingFacets.value = [...loadingFacets.value, name];
    // The map's geohash grid isn't needed for a facet list; its bounding box still scopes it.
    const { geohashPrecision: _, ...params } = searchedWith;
    try {
      const results = await api.search({ ...params, limit: 0, facetSize: { [name]: max } });
      const values = 'error' in results ? undefined : results.facets?.[name];
      if (values && rawFacets.value && searchedWith === facetsSearch) {
        rawFacets.value = { ...rawFacets.value, [name]: values };
        incompleteFacets.value = incompleteFacets.value.filter((f) => f !== name);
      }
    } catch (e) {
      console.warn(`Could not load every value of the ${name} facet`, e);
    } finally {
      loadingFacets.value = loadingFacets.value.filter((f) => f !== name);
    }
  };

  const onInputChange = (value: string) => {
    searchInput.value = value;
  };

  const resetSearch = async () => {
    scrollToTop();

    searchInput.value = '';
    filters.value = {};

    advancedSearchLines.value = [blankAdvancedSearchLine];

    selectedSort.value = defaultSort;
    selectedOrder.value = startingOrder(defaultSort);
    filterButton.value = [];
    isBrowse.value = false;
    currentPage.value = 1;
    filters.value = {};

    zoomLevel.value = mapConfig.zoom;
    boundingBox.value = mapConfig.boundingBox;

    await router.push({ path: isMap ? 'map' : 'search' });
  };

  const scrollToTop = () => {
    setTimeout(() => {
      window.scrollTo(0, 0);
      const scrollable = document.querySelectorAll('[data-scroll-to-top]');

      for (const el of scrollable) {
        if (el.scrollTop > 0) {
          el.scrollTo({ top: 0 });
        }
      }
    }, 100);
  };

  const sortResults = async (sort: string) => {
    selectedSort.value = sort;
    selectedOrder.value = startingOrder(sort);
    await syncStateToUrlAndNavigate();
  };

  const orderResults = async (order: SortOrder) => {
    selectedOrder.value = order;
    await syncStateToUrlAndNavigate();
  };

  const updatePages = async (page: number) => {
    currentPage.value = page;
    await search();
    scrollToTop();
  };

  const updatePageSize = async (size: number) => {
    pageSize.value = size;
    currentPage.value = 1;
    await search();
    scrollToTop();
  };

  const clearFilters = async () => {
    filters.value = {};
    await syncStateToUrlAndNavigate();
  };

  const updateFilter = (name: string, values: string[]) => {
    if (values.length === 0) {
      delete filters.value[name];
    } else {
      filters.value[name] = values;
    }

    filtersChanged.value = true;
  };

  const doWork = async () => {
    syncStateFromUrl();

    search();
  };

  const routeName = route.name;
  watch(
    () => route.query,
    async () => {
      // Leaving the view also changes the query; don't search for a view that's going away.
      if (route.name !== routeName) {
        return;
      }

      currentPage.value = 1;

      doWork();
    },
  );

  // The map drives its own first search from SearchMapView once the view has
  // been fitted (so the geohash precision matches the displayed zoom). Running
  // an extra search here would race that one and can clobber the results.
  if (!isMap) {
    onMounted(() => doWork());
  }

  syncStateFromUrl();

  return {
    advancedSearchEnabled,
    searchInput,
    advancedSearchLines,
    errorDialogText,
    sortOptions,
    facets,
    geohashGrid,
    entities,
    filters,
    isLoading,
    totals,
    isMap,
    selectedOrder,
    selectedSort,
    pageSize,
    currentPage,

    onInputChange,
    updateRoutes: syncStateToUrlAndNavigate,
    updateFilter,
    loadFullFacet,
    filtersChanged,
    clearFilter,
    clearFilters,
    resetSearch,
    sortResults,
    orderResults,
    updatePages,
    updatePageSize,
    setSearchParams,
  };
};
