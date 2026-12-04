import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import type { RouteRecordRaw } from 'vue-router';
import { ApiService } from '@/services/api';
import { useCapabilitiesStore } from '@/stores/capabilities';
import ListView from '@/views/ListView.vue';
import SearchMapView from '@/views/SearchMapView.vue';
import SearchView from '@/views/SearchView.vue';
import { validPayload } from './fixtures/capabilities';
import { lastRequestBody, mountView, requestBodies, selectOptions } from './view-harness';

const searchResponse = (total: number) => ({ total, searchTime: 0, entities: [], facets: {}, geohashGrid: {} });

const mountSearch = (
  url = '/search',
  { total = 0, capabilities = validPayload as object, loadCapabilities = true } = {},
) =>
  mountView(SearchView, url, {
    capabilities: loadCapabilities,
    attachTo: document.body,
    api: { capabilities, search: searchResponse(total) },
  });

const entityQueries: URLSearchParams[] = [];

const mountList = async (
  url = '/list',
  {
    total = 0,
    capabilities = validPayload as object,
    loadCapabilities = true,
    routes = undefined as RouteRecordRaw[] | undefined,
  } = {},
) => {
  entityQueries.length = 0;

  return mountView(ListView, url, {
    capabilities: loadCapabilities,
    routes,
    attachTo: document.body,
    api: {
      capabilities,
      entities: (query) => {
        entityQueries.push(query);

        return { total, entities: [] };
      },
    },
  });
};

const lastSearch = (fetchMock: Awaited<ReturnType<typeof mountSearch>>['fetchMock']) => {
  const { sort, order } = lastRequestBody(fetchMock, '/search') ?? {};

  return { sort, order };
};

const lastList = () => {
  const query = entityQueries[entityQueries.length - 1];

  return { sort: query?.get('sort'), order: query?.get('order') };
};

// A select is found by its prefix text.
const menuItems = (prefix: string) => {
  const select = [...document.querySelectorAll('.el-select')].find((el) =>
    el.querySelector('.el-select__prefix')?.textContent?.includes(prefix),
  );

  return selectOptions(select?.querySelector('input'));
};

const menuLabels = (prefix: string) => menuItems(prefix).map((item) => item.textContent?.trim());

const pick = async (prefix: string, label: string) => {
  menuItems(prefix)
    .find((item) => item.textContent?.trim() === label)
    ?.click();
  await flushPromises();
};

const SORT = 'Sort by';
const ORDER = 'Order by';

const lastPage = () => {
  const pages = [...document.querySelectorAll('.el-pager li.number')].map((li) => Number(li.textContent));

  return Math.max(...pages);
};

describe('search page sorting', () => {
  it('offers Relevance then the declared sorts, labelled by the API', async () => {
    await mountSearch();

    expect(menuLabels(SORT)).toEqual(['Relevance', 'Title', 'Date originated']);
  });

  it('defaults to relevance, descending', async () => {
    const { fetchMock } = await mountSearch();

    expect(lastSearch(fetchMock)).toEqual({ sort: 'relevance', order: 'desc' });
  });

  it('starts another sort ascending, and lets the order be flipped', async () => {
    const { fetchMock } = await mountSearch();

    await pick(SORT, 'Title');
    expect(lastSearch(fetchMock)).toEqual({ sort: 'name', order: 'asc' });

    await pick(ORDER, 'Descending');
    expect(lastSearch(fetchMock)).toEqual({ sort: 'name', order: 'desc' });
  });

  it('loads a declared sort and order from the URL', async () => {
    const { fetchMock } = await mountSearch('/search?sort=originatedOn&order=desc');

    expect(lastSearch(fetchMock)).toEqual({ sort: 'originatedOn', order: 'desc' });
  });

  it('falls back to the default for an undeclared sort in the URL', async () => {
    const { fetchMock } = await mountSearch('/search?sort=createdAt&order=asc');

    expect(lastSearch(fetchMock)).toEqual({ sort: 'relevance', order: 'desc' });
  });

  it('falls back to the default for a sort that only /list offers', async () => {
    const { fetchMock } = await mountSearch('/search?sort=id&order=asc');

    expect(lastSearch(fetchMock)).toEqual({ sort: 'relevance', order: 'desc' });
  });

  it('offers only Relevance when the API declares no search sorts', async () => {
    await mountSearch('/search', {
      capabilities: { ...validPayload, search: { ...validPayload.search, sorts: {} } },
    });

    expect(menuLabels(SORT)).toEqual(['Relevance']);
  });

  it('lists Relevance once when the API also declares it as a sort', async () => {
    await mountSearch('/search', {
      capabilities: {
        ...validPayload,
        search: { ...validPayload.search, sorts: { relevance: { label: 'Score' }, ...validPayload.search.sorts } },
      },
    });

    expect(menuLabels(SORT)).toEqual(['Relevance', 'Title', 'Date originated']);
  });

  it('trusts the URL while capabilities is pending, then searches again with the fallback', async () => {
    const { fetchMock } = await mountSearch('/search?sort=createdAt&order=asc', { loadCapabilities: false });
    expect(lastSearch(fetchMock)).toEqual({ sort: 'createdAt', order: 'asc' });

    await useCapabilitiesStore().init(new ApiService());
    await flushPromises();

    expect(lastSearch(fetchMock)).toEqual({ sort: 'relevance', order: 'desc' });
    expect(requestBodies(fetchMock, '/search')).toHaveLength(2);
  });

  it('does not search again when capabilities loads and nothing it governs changed', async () => {
    const { fetchMock } = await mountSearch('/search?sort=name&order=desc', { loadCapabilities: false });

    await useCapabilitiesStore().init(new ApiService());
    await flushPromises();

    expect(requestBodies(fetchMock, '/search')).toHaveLength(1);
  });

  it('keeps a request within a result window smaller than a page, still showing the first page', async () => {
    const capabilities = { ...validPayload, search: { ...validPayload.search, maxResultWindow: 5 } };
    const { fetchMock } = await mountSearch('/search', { total: 50, capabilities });

    expect(lastRequestBody(fetchMock, '/search')).toMatchObject({ offset: 0, limit: 5 });
    expect(lastPage()).toBe(1);
  });

  it('stops pagination at maxResultWindow', async () => {
    await mountSearch('/search', { total: 50000 });

    expect(lastPage()).toBe(1000);
  });

  it('pages over the whole total when maxResultWindow is undeclared', async () => {
    const { maxResultWindow: _, ...search } = validPayload.search;
    await mountSearch('/search', { total: 50000, capabilities: { ...validPayload, search } });

    expect(lastPage()).toBe(5000);
  });
});

describe('map page sorting', () => {
  it('falls back to the default for a sort in the URL that only /list offers', async () => {
    const { fetchMock } = await mountView(SearchMapView, '/map?sort=id&order=asc', {
      capabilities: true,
      attachTo: document.body,
      api: { search: searchResponse(0) },
    });

    expect(lastSearch(fetchMock)).toEqual({ sort: 'relevance', order: 'desc' });
  });
});

describe('/list sorting', () => {
  it('offers only the declared sorts, labelled by the API', async () => {
    await mountList();

    expect(menuLabels(SORT)).toEqual(['Identifier', 'Title']);
  });

  it('defaults to id, ascending', async () => {
    await mountList();

    expect(lastList()).toEqual({ sort: 'id', order: 'asc' });
  });

  it('starts another sort ascending, and lets the order be flipped', async () => {
    await mountList();

    await pick(ORDER, 'Descending');
    expect(lastList()).toEqual({ sort: 'id', order: 'desc' });

    await pick(SORT, 'Title');
    expect(lastList()).toEqual({ sort: 'name', order: 'asc' });
  });

  it('falls back to the default for relevance or an undeclared sort in the URL', async () => {
    await mountList('/list?sort=relevance&order=desc');
    expect(lastList()).toEqual({ sort: 'id', order: 'asc' });

    await mountList('/list?sort=createdAt');
    expect(lastList()).toEqual({ sort: 'id', order: 'asc' });
  });

  it('falls back to the default for a sort that only search offers', async () => {
    await mountList('/list?sort=originatedOn&order=desc');

    expect(lastList()).toEqual({ sort: 'id', order: 'asc' });
  });

  it('never offers relevance, even when the API declares it', async () => {
    await mountList('/list', {
      capabilities: { ...validPayload, entities: { sorts: { relevance: {}, ...validPayload.entities.sorts } } },
    });

    expect(menuLabels(SORT)).toEqual(['Identifier', 'Title']);
  });

  it('stops pagination at maxResultWindow', async () => {
    await mountList('/list', { total: 50000 });

    expect(lastPage()).toBe(1000);
  });

  it('keeps a request within a result window smaller than a page', async () => {
    const capabilities = { ...validPayload, search: { ...validPayload.search, maxResultWindow: 5 } };
    await mountList('/list', { total: 50, capabilities });

    expect(entityQueries[entityQueries.length - 1]?.get('limit')).toBe('5');
  });

  it('leaves the default sort out of the URL', async () => {
    const { router } = await mountList();

    await pick(ORDER, 'Descending');
    expect(router.currentRoute.value.query).toEqual({ sort: 'id', order: 'desc' });

    await pick(ORDER, 'Ascending');
    expect(router.currentRoute.value.query).toEqual({});
  });

  it('trusts the URL while capabilities is pending, then falls back from an undeclared sort', async () => {
    await mountList('/list?sort=createdAt', { loadCapabilities: false });
    expect(lastList()).toEqual({ sort: 'createdAt', order: 'asc' });

    await useCapabilitiesStore().init(new ApiService());
    await flushPromises();

    expect(lastList()).toEqual({ sort: 'id', order: 'asc' });
  });

  it('does not fetch again when navigating away', async () => {
    const { router } = await mountList('/list', {
      routes: [
        { path: '/list', name: 'list', component: ListView },
        { path: '/search', name: 'search', component: { render: () => null } },
      ],
    });
    const fetched = entityQueries.length;

    await router.push('/search?sort=name&order=desc');
    await flushPromises();

    expect(entityQueries).toHaveLength(fetched);
  });
});
