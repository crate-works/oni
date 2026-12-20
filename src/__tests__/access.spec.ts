import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import CollectionView from '@/views/CollectionView.vue';
import SearchView from '@/views/SearchView.vue';
import { mountView } from './view-harness';

const id = 'arcp://name,corpus/collection';
const url = `/collection?id=${encodeURIComponent(id)}`;
const CC_BY_NC_SA = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const CUSTOM = 'https://example.test/licence/content';
const applyTo = (part: string) => `https://example.test/apply/${part}`;

const record = (overrides: object) => ({
  id,
  name: 'Record name',
  entityType: 'http://pcdm.org/models#Collection',
  memberOf: null,
  rootCollection: null,
  metadataLicenseId: CC_BY_NC_SA,
  contentLicenseId: CUSTOM,
  access: { metadata: true, content: true },
  counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
  language: ['English'],
  communicationMode: [],
  mediaType: [],
  accessControl: 'Restricted',
  ...overrides,
});

const bothRestricted = {
  metadata: false,
  content: false,
  metadataAuthorizationUrl: applyTo('metadata'),
  contentAuthorizationUrl: applyTo('content'),
};

const crate = (licence: object, reference: object | string = { '@id': CUSTOM }) => ({
  '@context': 'https://w3id.org/ro/crate/1.1/context',
  '@graph': [
    { '@id': 'ro-crate-metadata.json', '@type': 'CreativeWork', about: { '@id': id } },
    { '@id': id, '@type': 'RepositoryCollection', name: 'Crate name', license: reference },
    { '@id': CUSTOM, '@type': 'CreativeWork', ...licence },
  ],
});

const mountCollection = async (overrides: object, { loggedIn = true, licence = {} } = {}) => {
  const { wrapper } = await mountView(CollectionView, url, {
    loggedIn,
    api: { records: { [id]: record(overrides) }, crates: { [id]: crate(licence) } },
  });

  return wrapper;
};

const applyLinks = (wrapper: Awaited<ReturnType<typeof mountCollection>>) =>
  wrapper.findAll('a[href^="https://example.test/apply/"]').map((link) => [link.text(), link.attributes('href')]);

describe('Access card', () => {
  it('applies separate theme hooks to open and restricted parts', async () => {
    const wrapper = await mountCollection({ access: { metadata: true, content: false } });

    expect(wrapper.findAll('span.oni-access-open').map((item) => item.text())).toEqual(['Open']);
    expect(wrapper.findAll('span.oni-access-restricted').map((item) => item.text())).toEqual(['Restricted']);
  });

  it('links each restricted part to its own application', async () => {
    const wrapper = await mountCollection({ access: bothRestricted });

    expect(applyLinks(wrapper)).toEqual([
      ['Apply for metadata', applyTo('metadata')],
      ['Apply for content', applyTo('content')],
    ]);
  });

  it('shows both licences when the Metadata is restricted', async () => {
    const wrapper = await mountCollection({ access: bothRestricted });

    expect(wrapper.find(`a[href="${CC_BY_NC_SA}"]`).text()).toBe('CC BY-NC-SA 4.0');
    expect(wrapper.find(`a[href="${CUSTOM}"]`).text()).toBe('Licence terms');
  });

  it.each([
    ['licence', { access: bothRestricted, metadataLicenseId: CUSTOM }],
    ['application', { access: { ...bothRestricted, contentAuthorizationUrl: applyTo('metadata') } }],
  ])('offers one button when both parts share a %s', async (_, overrides) => {
    const wrapper = await mountCollection(overrides);

    expect(applyLinks(wrapper)).toEqual([['Apply for access', applyTo('metadata')]]);
  });

  it('applies only for the content when the Metadata is open', async () => {
    const wrapper = await mountCollection({
      access: { metadata: true, content: false, contentAuthorizationUrl: applyTo('content') },
    });

    expect(applyLinks(wrapper)).toEqual([['Apply for content', applyTo('content')]]);
  });

  it('asks anonymous users to log in before applying', async () => {
    const wrapper = await mountCollection({ access: bothRestricted }, { loggedIn: false });

    expect(wrapper.text()).toContain('Sign Up or Log In');
    expect(applyLinks(wrapper)).toEqual([]);
  });

  it("shows the licence's name and description", async () => {
    const wrapper = await mountCollection(
      { access: { metadata: true, content: false } },
      { licence: { name: 'Corpus licence', description: 'Email the corpus owner' } },
    );

    expect(wrapper.text()).toContain('Corpus licence');
    expect(wrapper.text()).toContain('Email the corpus owner');
  });

  it('links a licence the crate gives as plain text', async () => {
    const { wrapper } = await mountView(CollectionView, url, {
      api: { records: { [id]: record({}) }, crates: { [id]: crate({}, CUSTOM) } },
    });

    expect(wrapper.find(`a[href="${CUSTOM}"]`).text()).toBe('Licence terms');
  });

  it.each([
    ['granted to a logged-in user', { loggedIn: true, accessControl: 'Restricted' }, true],
    ['open to everyone', { loggedIn: true, accessControl: 'Public' }, false],
  ])('tells content %s apart', async (_, { loggedIn, accessControl }, isGranted) => {
    const wrapper = await mountCollection({ accessControl }, { loggedIn });

    expect(wrapper.text().includes('Granted to you')).toBe(isGranted);
  });
});

describe('search result access', () => {
  it.each([
    ['Open access', { metadata: true, content: true }, false],
    ['Access granted', { metadata: true, content: true }, true],
    ['Content restricted', { metadata: true, content: false }, false],
    ['Metadata restricted', { metadata: false, content: true }, false],
    ['Restricted', { metadata: false, content: false }, false],
  ])('says "%s"', async (verdict, access, loggedIn) => {
    const { wrapper } = await mountView(SearchView, '/search', {
      loggedIn,
      capabilities: true,
      api: { search: { total: 1, searchTime: 0, entities: [record({ access })], facets: {}, geohashGrid: {} } },
    });

    expect(wrapper.findAll('p').map((paragraph) => paragraph.text())).toContain(verdict);
  });

  it.each([
    [{ metadata: true, content: true }, 'oni-access-open-border'],
    [{ metadata: true, content: false }, 'oni-access-restricted-border'],
  ])('applies the matching verdict border theme hook', async (access, borderClass) => {
    const { wrapper } = await mountView(SearchView, '/search', {
      capabilities: true,
      api: { search: { total: 1, searchTime: 0, entities: [record({ access })], facets: {}, geohashGrid: {} } },
    });

    expect(wrapper.find(`.${borderClass}`).exists()).toBe(true);
  });
});
