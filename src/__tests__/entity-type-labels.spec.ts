import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import SearchMapView from '@/views/SearchMapView.vue';
import SearchView from '@/views/SearchView.vue';
import { mountView, type Wrapper } from './view-harness';

const entityOfType = (entityType: string) => ({
  id: `https://example.test/${encodeURIComponent(entityType)}`,
  name: `A ${entityType}`,
  entityType,
  access: { metadata: true, content: true },
  counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
  mediaType: [],
});

const searchResponse = (entityTypes: string[], geohashGrid = {}) => ({
  total: entityTypes.length,
  searchTime: 0,
  entities: entityTypes.map(entityOfType),
  facets: {},
  geohashGrid,
});

const searchFor = (entityTypes: string[], locales?: Record<string, object>) =>
  mountView(SearchView, '/search', { capabilities: true, api: { search: searchResponse(entityTypes), locales } });

const resultTypes = (wrapper: Wrapper) =>
  wrapper
    .findAll('p')
    .map((p) => p.text())
    .filter((text) => text.startsWith('Type:'))
    .map((text) => text.replace(/^Type:\s*/, ''));

describe('entity type labels', () => {
  it('shows a known type by its name rather than its URI', async () => {
    const { wrapper } = await searchFor([
      'http://pcdm.org/models#Collection',
      'http://pcdm.org/models#Object',
      'http://schema.org/MediaObject',
      'http://schema.org/Person',
    ]);

    expect(resultTypes(wrapper)).toEqual(['Collection', 'Object', 'File', 'Person']);
  });

  it('shows an unknown type by the last part of its URI', async () => {
    const { wrapper } = await searchFor(['http://example.test/vocab#Thing', 'https://schema.org/Place', 'Dataset']);

    expect(resultTypes(wrapper)).toEqual(['Thing', 'Place', 'Dataset']);
  });

  it('follows a site that renames a type in its locale override', async () => {
    const { wrapper } = await searchFor(['http://pcdm.org/models#Object'], { en: { object: { title: 'Item' } } });

    expect(resultTypes(wrapper)).toEqual(['Item']);
  });

  it('still lists a result that has no type', async () => {
    const { wrapper } = await mountView(SearchView, '/search', {
      capabilities: true,
      api: { search: { ...searchResponse([]), total: 1, entities: [{ ...entityOfType(''), entityType: undefined }] } },
    });

    expect(resultTypes(wrapper)).toEqual(['']);
  });

  it('shows the type by its name in a map cell pop-up', async () => {
    const popup = await openMapPopup(entityOfType('http://pcdm.org/models#Object'));

    expect(popup?.querySelector('h3 + p')?.textContent).toBe('Type: Object');
  });

  it('shows markup in a map cell pop-up as text', async () => {
    const popup = await openMapPopup({
      ...entityOfType('http://example.test/vocab#<b>Thing'),
      name: '<img src=x>',
      memberOf: { id: 'https://example.test/collection', name: '<i>Collection</i>' },
    });

    expect(popup?.querySelector('h3')?.textContent?.trim()).toBe('<img src=x>');
    expect(popup?.querySelector('h3 + p')?.textContent).toBe('Type: <b>Thing');
    expect(popup?.textContent).toContain('<i>Collection</i>');
    expect(popup?.querySelectorAll('img, b, i')).toHaveLength(0);
  });
});

const openMapPopup = async (entity: object) => {
  await mountView(SearchMapView, '/map', {
    capabilities: true,
    attachTo: document.body,
    api: { search: { ...searchResponse([], { r3gx: 1 }), total: 1, entities: [entity] } },
  });

  document.querySelector<HTMLElement>('.leaflet-marker-icon')?.click();
  await flushPromises();

  return document.querySelector('.leaflet-popup-content');
};
