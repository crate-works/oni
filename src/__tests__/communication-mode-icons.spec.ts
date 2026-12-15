import { expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchView from '@/views/SearchView.vue';
import { record } from './fixtures/entities';
import { mountView } from './view-harness';

const resultWith = (communicationMode: string) => ({
  ...record('https://example.test/object', 'http://pcdm.org/models#Object', { metadata: true, content: true }),
  communicationMode: [communicationMode],
});

it.each([
  ['SpokenLanguage', 'SpokenLanguage', 'manku-icon-stub[name="SpokenLanguage"]'],
  ['https://w3id.org/ldac/terms#SpokenLanguage', 'SpokenLanguage', 'manku-icon-stub[name="SpokenLanguage"]'],
  ['https://w3id.org/ldac/terms#Song', 'Song', 'font-awesome-icon-stub[icon="fa-solid,fa-music"]'],
])('shows the icon of a search result with the communication mode %s', async (communicationMode, shortName, icon) => {
  const { wrapper } = await mountView(SearchView, '/search', {
    capabilities: true,
    api: {
      search: { total: 1, searchTime: 0, entities: [resultWith(communicationMode)], facets: {}, geohashGrid: {} },
    },
  });

  expect(wrapper.find(icon).exists()).toBe(true);

  await wrapper.find(icon).trigger('mouseenter');
  await vi.waitFor(() =>
    expect([...document.querySelectorAll('[role="tooltip"]')].map((tooltip) => tooltip.textContent?.trim())).toContain(
      `CommunicationMode: ${shortName}`,
    ),
  );
});
