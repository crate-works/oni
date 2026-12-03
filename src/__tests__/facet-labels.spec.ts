import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchView from '@/views/SearchView.vue';
import { fakeApi, mountView, requestBodies } from './view-harness';

const bislama = { name: 'iso639-3:bis', label: 'Bislama (bis) · ISO 639-3', count: 3 };
const unlabelled = { name: 'iso639-3:xyz', count: 1 };

const searchResponse = (inLanguage: object[]) => ({
  total: 0,
  searchTime: 0,
  entities: [],
  facets: { inLanguage },
  geohashGrid: {},
});

const filterUrl = (filters: Record<string, string[]>) =>
  `/search?f=${encodeURIComponent(encodeURIComponent(JSON.stringify(filters)))}`;

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

const mountSearch = async (inLanguage: object[], url = '/search') => {
  const fetchMock = fakeApi({ search: searchResponse(inLanguage) });
  globalThis.fetch = fetchMock;
  const mounted = await mountView(SearchView, url, { capabilities: true });

  return { ...mounted, fetchMock };
};

const lastSearchFilters = (fetchMock: ReturnType<typeof fakeApi>) => {
  const bodies = requestBodies(fetchMock, '/search');

  return bodies[bodies.length - 1]?.filters;
};

const facetLabels = (wrapper: Awaited<ReturnType<typeof mountSearch>>['wrapper']) =>
  wrapper.findAll('label[for^="inLanguage_"]').map((label) => label.text().replace(/\s*\d+$/, ''));

describe('facet labels', () => {
  it('shows a value by its label, or its name when it has none', async () => {
    const { wrapper } = await mountSearch([bislama, unlabelled]);

    expect(facetLabels(wrapper)).toEqual(['Bislama (bis) · ISO 639-3', 'iso639-3:xyz']);
  });

  it('filters on the name of a labelled value', async () => {
    const { wrapper, fetchMock } = await mountSearch([bislama, unlabelled]);

    await wrapper.find('input[value="iso639-3:bis"]').setValue(true);
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Apply Filters')
      ?.trigger('click');
    await flushPromises();

    expect(lastSearchFilters(fetchMock)).toEqual({ inLanguage: ['iso639-3:bis'] });
  });

  it('shows the label of a selected value in its filter chip, or its name when it is not in the response', async () => {
    const gone = 'https://catalog.example.test/gone_item';
    const { wrapper } = await mountSearch([bislama], filterUrl({ inLanguage: ['iso639-3:bis', gone] }));

    const chips = wrapper.findAll('.el-button').map((button) => button.text());
    expect(chips).toContain('Bislama (bis) · ISO 639-3');
    expect(chips).toContain(gone);
  });

  it('finds a value by typing part of its label into the filter box', async () => {
    const english = { name: 'iso639-3:eng', label: 'English (eng) · ISO 639-3', count: 5 };
    const { wrapper } = await mountSearch([bislama, english]);

    await wrapper.find('input[placeholder="Filter"]').setValue('Bislama');

    expect(facetLabels(wrapper)).toEqual(['Bislama (bis) · ISO 639-3']);
  });

  it('keeps two values with the same label as separate selections', async () => {
    const first = { name: 'https://example.test/a', label: 'Same title', count: 2 };
    const second = { name: 'https://example.test/b', label: 'Same title', count: 1 };
    const { wrapper, fetchMock } = await mountSearch([first, second]);

    await wrapper.find('input[value="https://example.test/b"]').setValue(true);
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Apply Filters')
      ?.trigger('click');
    await flushPromises();

    expect(facetLabels(wrapper)).toEqual(['Same title', 'Same title']);
    expect(lastSearchFilters(fetchMock)).toEqual({ inLanguage: ['https://example.test/b'] });
    expect(wrapper.find<HTMLInputElement>('input[value="https://example.test/a"]').element.checked).toBe(false);
  });
});
