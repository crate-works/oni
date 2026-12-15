import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import { ui } from '@/configuration';
import { useAuthStore } from '@/stores/auth';
import CollectionView from '@/views/CollectionView.vue';
import ObjectView from '@/views/ObjectView.vue';
import { crate, record } from './fixtures/entities';
import { mountView, type Wrapper } from './view-harness';

const { editUrl } = ui.management;

afterEach(() => {
  ui.management.editUrl = editUrl;
});

const views = [
  {
    name: 'collection',
    view: CollectionView,
    entityType: 'http://pcdm.org/models#Collection',
    crateType: 'RepositoryCollection',
  },
  {
    name: 'object',
    view: ObjectView,
    entityType: 'http://pcdm.org/models#Object',
    crateType: 'RepositoryObject',
  },
];

const headings = (wrapper: Wrapper) => wrapper.findAll('h2').map((heading) => heading.text());

describe.each(views)('$name view', ({ name, view, entityType, crateType }) => {
  const visit = (options: { loggedIn: boolean }) =>
    mountView(view, `/${name}?id=NT1`, {
      ...options,
      api: {
        records: { NT1: record('NT1', entityType, { metadata: true, content: true }) },
        crates: { NT1: crate('NT1', crateType) },
      },
    });

  it('links to the edit page until the user signs out', async () => {
    ui.management.editUrl = 'https://catalogue.example.com/{id}/edit';

    const { wrapper } = await visit({ loggedIn: true });

    expect(headings(wrapper)).toContain('Management');
    const editLink = wrapper.findAll('a').find((link) => link.text() === 'Edit');
    expect(editLink?.attributes('href')).toBe('https://catalogue.example.com/NT1/edit');

    useAuthStore().reset();
    await flushPromises();

    expect(headings(wrapper)).not.toContain('Management');
  });

  it.each([
    { state: 'signed in, without an edit link', loggedIn: true, url: undefined },
    { state: 'signed out, without an edit link', loggedIn: false, url: undefined },
    { state: 'signed out, with an edit link', loggedIn: false, url: 'https://catalogue.example.com/{id}/edit' },
  ])('has no Management card, or gap in its place, when $state', async ({ loggedIn, url }) => {
    ui.management.editUrl = url;

    const { wrapper } = await visit({ loggedIn });

    expect(headings(wrapper)[0]).toBe('Access');
    const access = wrapper.findAll('section').find((section) => section.find('h2').text() === 'Access');
    expect(access?.element.previousElementSibling).toBeNull();
  });
});
