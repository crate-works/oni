import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(
    () => vi.importActual('@/configuration'),
    (sample) => {
      sample.ui.aggregations = [{ display: 'Date created', name: 'createdAt', type: 'date_histogram', active: true }];
    },
  );
});

import DateFacet from '@/components/DateFacet.vue';
import SearchView from '@/views/SearchView.vue';
import { fakeApi, mountView, requestBodies } from './view-harness';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

const mountSearch = async (createdAt: object[]) => {
  const fetchMock = fakeApi({
    search: { total: 0, searchTime: 0, entities: [], facets: { createdAt }, geohashGrid: {} },
  });
  globalThis.fetch = fetchMock;
  const mounted = await mountView(SearchView, '/search', { capabilities: true });

  return { ...mounted, fetchMock };
};

type Wrapper = Awaited<ReturnType<typeof mountSearch>>['wrapper'];

const dateFacet = (wrapper: Wrapper) => wrapper.findComponent(DateFacet);

const decades = (wrapper: Wrapper) =>
  dateFacet(wrapper)
    .findAll('[data-decade]')
    .map((row) => [row.attributes('data-decade'), row.find('[data-count]').text()]);

const expandDecade = async (wrapper: Wrapper, decade: string) => {
  await dateFacet(wrapper).find(`[data-decade="${decade}"] button`).trigger('click');
};

const years = (wrapper: Wrapper) =>
  dateFacet(wrapper)
    .findAll('[data-year]')
    .map((row) => [row.attributes('data-year'), row.find('[data-count]').text()]);

describe('date facet', () => {
  it('groups four-digit year buckets into decades, most recent first', async () => {
    const { wrapper } = await mountSearch([
      { name: '1965', count: 9 },
      { name: '1972', count: 6 },
    ]);

    expect(decades(wrapper)).toEqual([
      ['1970s', '6'],
      ['1960s', '9'],
    ]);

    await expandDecade(wrapper, '1970s');
    await expandDecade(wrapper, '1960s');

    expect(years(wrapper)).toEqual([
      ['1972', '6'],
      ['1965', '9'],
    ]);
  });

  it('puts a year before 1000 in its own decade, keeping its four-digit name', async () => {
    const { wrapper } = await mountSearch([
      { name: '1965', count: 9 },
      { name: '0850', count: 2 },
    ]);

    expect(decades(wrapper)).toEqual([
      ['1960s', '9'],
      ['850s', '2'],
    ]);

    await expandDecade(wrapper, '850s');

    expect(years(wrapper)).toEqual([['0850', '2']]);
  });

  it('filters on the whole of a year before 1000 when it is selected', async () => {
    const { wrapper, fetchMock } = await mountSearch([{ name: '0850', count: 2 }]);

    await expandDecade(wrapper, '850s');
    await dateFacet(wrapper).find('[data-year="0850"] input').setValue(true);
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Apply Filters')
      ?.trigger('click');
    await flushPromises();

    const bodies = requestBodies(fetchMock, '/search');
    expect(bodies[bodies.length - 1]?.filters).toEqual({ createdAt: [{ gte: '0850-01-01', lte: '0850-12-31' }] });
  });
});
