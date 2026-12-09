import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchLayout from '@/components/SearchLayout.vue';
import ListView from '@/views/ListView.vue';
import SearchView from '@/views/SearchView.vue';
import { clickButton, lastRequestBody, mountView, pick, requestBodies, selectOptions } from './view-harness';

const mountSearch = (url: string) =>
  mountView(SearchView, url, {
    capabilities: true,
    attachTo: document.body,
    api: { search: { total: 500, searchTime: 0, entities: [], facets: {}, geohashGrid: {} } },
  });

const entityQueries: URLSearchParams[] = [];

const mountList = (url: string) => {
  entityQueries.length = 0;

  return mountView(ListView, url, {
    capabilities: true,
    attachTo: document.body,
    api: {
      entities: (query) => {
        entityQueries.push(query);

        return { total: 500, entities: [] };
      },
    },
  });
};

const lastSearchPage = (fetchMock: Awaited<ReturnType<typeof mountSearch>>['fetchMock']) => {
  const { offset, limit } = lastRequestBody(fetchMock, '/search') ?? {};

  return { offset, limit };
};

const lastListPage = () => {
  const query = entityQueries[entityQueries.length - 1];

  return { offset: query?.get('offset') ?? null, limit: query?.get('limit') };
};

const clickPage = async (page: number) => {
  [...document.querySelectorAll<HTMLElement>('.el-pager li.number')]
    .find((li) => li.textContent?.trim() === page.toString())
    ?.click();
  await flushPromises();
};

const pickPageSize = async (size: number) => {
  selectOptions(document.querySelector('.el-pagination__sizes input'))
    .find((item) => item.textContent?.trim().startsWith(size.toString()))
    ?.click();
  await flushPromises();
};

const activePage = () => document.querySelector('.el-pager li.is-active')?.textContent?.trim();

describe('search pagination in the URL', () => {
  it('loads the page and size from the URL', async () => {
    const { fetchMock } = await mountSearch('/search?q=fish&page=3&size=25');

    expect(lastSearchPage(fetchMock)).toEqual({ offset: 50, limit: 25 });
    expect(activePage()).toBe('3');
  });

  it('puts the chosen page in the URL', async () => {
    const { fetchMock, router } = await mountSearch('/search?q=fish');

    await clickPage(2);

    expect(router.currentRoute.value.query).toEqual({ q: 'fish', page: '2' });
    expect(lastSearchPage(fetchMock)).toEqual({ offset: 10, limit: 10 });
  });

  it('puts a chosen size in the URL and goes back to the first page', async () => {
    const { fetchMock, router } = await mountSearch('/search?q=fish&page=3');

    await pickPageSize(25);

    expect(router.currentRoute.value.query).toEqual({ q: 'fish', size: '25' });
    expect(lastSearchPage(fetchMock)).toEqual({ offset: 0, limit: 25 });
  });

  it('leaves the default page and size out of the URL', async () => {
    const { router } = await mountSearch('/search?q=fish&page=3&size=25');

    await pickPageSize(10);

    expect(router.currentRoute.value.query).toEqual({ q: 'fish' });
  });

  it('goes back to the first page but keeps the size for a new sort', async () => {
    const { router } = await mountSearch('/search?q=fish&page=3&size=25');

    await pick('Sort by', 'Title');

    expect(router.currentRoute.value.query).toEqual({ q: 'fish', size: '25', sort: 'name', order: 'asc' });
  });

  it('falls back to the defaults for an invalid page or an unconfigured size', async () => {
    const { fetchMock } = await mountSearch('/search?page=-2&size=37');

    expect(lastSearchPage(fetchMock)).toEqual({ offset: 0, limit: 10 });
  });

  it('shows the last fetchable page for a page past maxResultWindow', async () => {
    const { fetchMock } = await mountSearch('/search?q=fish&page=2000');

    expect(requestBodies(fetchMock, '/search')[0]).toMatchObject({ offset: 9990, limit: 10 });
  });

  it('keeps the size but not the page on reset', async () => {
    const { wrapper, router } = await mountSearch('/search?q=fish&page=3&size=25');

    await clickButton(wrapper, 'RESET SEARCH');

    expect(router.currentRoute.value.query).toEqual({ size: '25' });
  });

  it('applies ticked filters along with a new page', async () => {
    const { wrapper, router } = await mountSearch('/search?q=fish');

    const search = wrapper.findComponent(SearchLayout);
    search.props('updateFilter')('license', ['open']);
    await search.props('updatePages')(2);
    await flushPromises();

    const { f, page } = router.currentRoute.value.query;
    expect(page).toBe('2');
    expect(JSON.parse(decodeURIComponent(String(f)))).toEqual({ license: ['open'] });
  });

  it('leaves paging behind when switching to the map', async () => {
    const { wrapper, router } = await mountSearch('/search?q=fish&page=3&size=25');

    await clickButton(wrapper, 'Map');

    expect(router.currentRoute.value).toMatchObject({ path: '/map', query: { q: 'fish' } });
  });
});

describe('/list pagination in the URL', () => {
  it('loads the page and size from the URL', async () => {
    await mountList('/list?page=2&size=50');

    expect(lastListPage()).toEqual({ offset: '50', limit: '50' });
  });

  it('puts the chosen page in the URL', async () => {
    const { router } = await mountList('/list');

    await clickPage(4);

    expect(router.currentRoute.value.query).toEqual({ page: '4' });
    expect(lastListPage()).toEqual({ offset: '30', limit: '10' });
  });
});
