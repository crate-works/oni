import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import AccessCard from '@/components/cards/AccessCard.vue';
import FileResolve from '@/components/FileResolve.vue';
import MetaField from '@/components/MetaField.vue';
import { ui } from '@/configuration';
import CollectionView from '@/views/CollectionView.vue';
import FileView from '@/views/FileView.vue';
import ObjectView from '@/views/ObjectView.vue';
import PersonView from '@/views/PersonView.vue';
import { crate, record } from './fixtures/entities';
import { fakeApi, mountView, requestedPaths } from './view-harness';

const denied = {
  metadata: false,
  content: false,
  metadataAuthorizationUrl: 'https://example.test/apply/metadata',
};
const granted = { metadata: true, content: true };

const views = [
  { name: 'object', view: ObjectView, entityType: 'http://pcdm.org/models#Object', crateType: 'RepositoryObject' },
  {
    name: 'collection',
    view: CollectionView,
    entityType: 'http://pcdm.org/models#Collection',
    crateType: 'RepositoryCollection',
  },
  { name: 'person', view: PersonView, entityType: 'http://schema.org/Person', crateType: 'Person' },
  { name: 'file', view: FileView, entityType: 'http://schema.org/MediaObject', crateType: 'File' },
] as const;

const realFetch = globalThis.fetch;

beforeEach(() => {
  document.title = '';
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe.each(views)('$name view', ({ name, view, entityType, crateType }) => {
  const id = `arcp://name,corpus/${name}`;
  const url = `/${name}?id=${encodeURIComponent(id)}`;

  describe('when Metadata access is denied', () => {
    beforeEach(() => {
      globalThis.fetch = fakeApi({ records: { [id]: record(id, entityType, denied) } });
    });

    it('renders the Record name and the restriction without requesting Metadata', async () => {
      const { wrapper } = await mountView(view, url);

      expect(wrapper.text()).toContain('Record name');
      expect(wrapper.text()).toContain('Restricted');
      expect(wrapper.text()).not.toContain('Crate-only description');
      expect(wrapper.text()).not.toContain('Download metadata');
      expect(wrapper.text()).not.toContain('Elements for a Bibliographic Reference');
      expect(requestedPaths(vi.mocked(globalThis.fetch))).not.toContain(`/entity/${id}/metadata`);
    });

    it('offers login to anonymous users', async () => {
      const { wrapper } = await mountView(view, url);

      expect(wrapper.text()).toContain('Sign Up or Log In');
    });

    it('links logged-in users to the metadata authorisation URL', async () => {
      const { wrapper } = await mountView(view, url, { loggedIn: true });

      const link = wrapper.find('a[href="https://example.test/apply/metadata"]');
      expect(link.exists()).toBe(true);
    });

    it('tells logged-in users when there is no authorisation URL', async () => {
      globalThis.fetch = fakeApi({
        records: { [id]: record(id, entityType, { metadata: false, content: false }) },
      });
      const { wrapper } = await mountView(view, url, { loggedIn: true });

      expect(wrapper.text()).toContain('Contact the archive to ask for access.');
    });
  });

  it('falls back to the restricted page when the Metadata request is Denied', async () => {
    globalThis.fetch = fakeApi({ records: { [id]: record(id, entityType, granted) }, crates: { [id]: 403 } });
    const { wrapper } = await mountView(view, url);

    expect(wrapper.text()).toContain('Record name');
    expect(wrapper.text()).toContain('Restricted');
  });

  it('renders Metadata as before when access is granted', async () => {
    globalThis.fetch = fakeApi({
      records: { [id]: record(id, entityType, granted) },
      crates: { [id]: crate(id, crateType) },
    });
    const { wrapper } = await mountView(view, url);

    expect(wrapper.text()).toContain('Crate name');
    expect(wrapper.text()).toContain('Crate-only description');
    expect(wrapper.text()).not.toContain('Restricted');
  });
});

describe.each([views[0], views[1], views[3]])(
  '$name access card configuration',
  ({ name, view, entityType, crateType }) => {
    const id = `arcp://name,corpus/${name}/access-card`;
    const url = `/${name}?id=${encodeURIComponent(id)}`;
    const original = ui[name].showAccessCard;

    afterEach(() => {
      ui[name].showAccessCard = original;
    });

    it.each([true, false])('sets access card visibility to %s', async (showAccessCard) => {
      ui[name].showAccessCard = showAccessCard;
      globalThis.fetch = fakeApi({
        records: { [id]: record(id, entityType, granted) },
        crates: { [id]: crate(id, crateType) },
      });

      const { wrapper } = await mountView(view, url);

      expect(wrapper.findComponent(AccessCard).exists()).toBe(showAccessCard);
      expect(wrapper.text()).toContain('Crate-only description');
    });

    it('does not request restricted metadata when the access card is hidden', async () => {
      ui[name].showAccessCard = false;
      const fetchMock = fakeApi({ records: { [id]: record(id, entityType, denied) } });
      globalThis.fetch = fetchMock;

      const { wrapper } = await mountView(view, url);

      expect(wrapper.findComponent(AccessCard).exists()).toBe(false);
      expect(requestedPaths(fetchMock)).not.toContain(`/entity/${id}/metadata`);
    });
  },
);

describe('person metadata configuration', () => {
  const originalPerson = ui.person;
  const originalObjectMeta = ui.object.meta;
  const id = 'arcp://name,corpus/person/configured';
  const url = `/person?id=${encodeURIComponent(id)}`;

  beforeEach(() => {
    globalThis.fetch = fakeApi({
      records: { [id]: record(id, 'http://schema.org/Person', granted) },
      crates: { [id]: crate(id, 'Person') },
    });
  });

  afterEach(() => {
    ui.person = originalPerson;
    ui.object.meta = originalObjectMeta;
  });

  it('uses the person explicit fields independently of the object configuration', async () => {
    ui.person = { ...originalPerson, meta: { mode: 'explicit', show: ['description'] } };
    ui.object.meta = { mode: 'explicit', show: ['name'] };

    const { wrapper } = await mountView(PersonView, url);

    expect(wrapper.findAllComponents(MetaField).map((field) => field.props('meta').name)).toEqual(['description']);
  });

  it('honours the person filter mode and ordering', async () => {
    ui.person = {
      ...originalPerson,
      meta: { mode: 'filter', top: [{ name: 'description', display: 'Description' }], hide: ['name'] },
    };

    const { wrapper } = await mountView(PersonView, url);
    const names = wrapper.findAllComponents(MetaField).map((field) => field.props('meta').name);

    expect(names[0]).toBe('description');
    expect(names).not.toContain('name');
  });

  it.each([true, false])('sets access card visibility to %s', async (showAccessCard) => {
    ui.person = { ...originalPerson, showAccessCard };

    const { wrapper } = await mountView(PersonView, url);

    expect(wrapper.findComponent(AccessCard).exists()).toBe(showAccessCard);
    expect(wrapper.findAllComponents(MetaField).length).toBeGreaterThan(0);
  });

  it('does not request restricted metadata when the access card is hidden', async () => {
    ui.person = { ...originalPerson, showAccessCard: false };
    const fetchMock = fakeApi({ records: { [id]: record(id, 'http://schema.org/Person', denied) } });
    globalThis.fetch = fetchMock;

    const { wrapper } = await mountView(PersonView, url);

    expect(wrapper.findComponent(AccessCard).exists()).toBe(false);
    expect(requestedPaths(fetchMock)).not.toContain(`/entity/${id}/metadata`);
  });
});

describe('page title', () => {
  it('uses the Record name on a restricted page', async () => {
    const id = 'arcp://name,corpus/object';
    globalThis.fetch = fakeApi({ records: { [id]: record(id, 'http://pcdm.org/models#Object', denied) } });
    await mountView(ObjectView, `/object?id=${encodeURIComponent(id)}`);

    expect(document.title).toBe('Record name');
  });

  describe('file view layout', () => {
    it('shows translated file details and relationship labels', async () => {
      const id = 'arcp://name,corpus/file-labels';
      globalThis.fetch = fakeApi({
        records: { [id]: record(id, 'http://schema.org/MediaObject', granted) },
        crates: { [id]: crate(id, 'File') },
      });
      const { wrapper } = await mountView(FileView, `/file?id=${encodeURIComponent(id)}`);

      const headings = wrapper.findAll('h2').map((heading) => heading.text());
      expect(headings).toContain('Details');
      expect(headings).toContain('Relationships');
      expect(wrapper.text()).toContain('Collection');
    });

    it('places the file preview above the title and metadata inside Details', async () => {
      const id = 'arcp://name,corpus/file-layout';
      globalThis.fetch = fakeApi({
        records: { [id]: record(id, 'http://schema.org/MediaObject', granted) },
        crates: { [id]: crate(id, 'File') },
      });
      const { wrapper } = await mountView(FileView, `/file?id=${encodeURIComponent(id)}`);

      expect(wrapper.findComponent(FileResolve).exists()).toBe(true);
      expect(wrapper.findComponent(FileResolve).element.compareDocumentPosition(wrapper.find('h1').element)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(wrapper.find('h1').text()).toBe('Crate name');
      const findSection = (title: string) =>
        wrapper.findAll('section').find((section) => {
          const heading = section.find('h2');
          return heading.exists() && heading.text() === title;
        });
      const detailsSection = findSection('Details');
      const relationshipsSection = findSection('Relationships');

      expect(detailsSection?.find('ul').exists()).toBe(true);
      expect(relationshipsSection?.text()).toContain('Collection');
      expect(relationshipsSection?.text()).toContain('Parent collection');
    });
  });

  it('drops crate meta tags from the previous page when navigating to a restricted page', async () => {
    const grantedId = 'arcp://name,corpus/person/granted';
    const deniedId = 'arcp://name,corpus/person/denied';
    globalThis.fetch = fakeApi({
      records: {
        [grantedId]: record(grantedId, 'http://schema.org/Person', granted),
        [deniedId]: record(deniedId, 'http://schema.org/Person', denied),
      },
      crates: { [grantedId]: crate(grantedId, 'Person') },
    });
    const { router } = await mountView(PersonView, `/person?id=${encodeURIComponent(grantedId)}`);
    expect(document.head.querySelector('meta[name="DC.description"]')).not.toBeNull();

    await router.push(`/person?id=${encodeURIComponent(deniedId)}`);
    await flushPromises();

    expect(document.title).toBe('Record name');
    expect(document.head.querySelector('meta[name="DC.description"]')).toBeNull();
  });

  it('loads the subcollection when navigating from its parent collection', async () => {
    const parentId = 'arcp://name,corpus/collection/parent';
    const childId = 'arcp://name,corpus/collection/child';
    const pcdmCollection = 'http://pcdm.org/models#Collection';
    globalThis.fetch = fakeApi({
      records: {
        [parentId]: { ...record(parentId, pcdmCollection, denied), name: 'Parent' },
        [childId]: { ...record(childId, pcdmCollection, denied), name: 'Child' },
      },
    });
    const { router, wrapper } = await mountView(CollectionView, `/collection?id=${encodeURIComponent(parentId)}`);
    expect(document.title).toBe('Parent');

    await router.push(`/collection?id=${encodeURIComponent(childId)}`);
    await flushPromises();

    expect(document.title).toBe('Child');
    expect(wrapper.find('h1').text()).toContain('Child');
  });
});
