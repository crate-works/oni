import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import { ui } from '@/configuration';
import CollectionView from '@/views/CollectionView.vue';
import ObjectView from '@/views/ObjectView.vue';
import { crate, record } from './fixtures/entities';
import { mountView, type Wrapper } from './view-harness';

const downloader = ui.downloader;

afterEach(() => {
  ui.downloader = downloader;
});

const views = [
  {
    name: 'collection',
    view: CollectionView,
    entityType: 'http://pcdm.org/models#Collection',
    crateType: 'RepositoryCollection',
    id: 'arcp://name,corpus/collection',
    href: 'https://downloader.example.com/?id=arcp%3A%2F%2Fname%2Ccorpus%2Fcollection',
  },
  {
    name: 'object',
    view: ObjectView,
    entityType: 'http://pcdm.org/models#Object',
    crateType: 'RepositoryObject',
    id: 'arcp://name,corpus/collection/object 1',
    href: 'https://downloader.example.com/?id=arcp%3A%2F%2Fname%2Ccorpus%2Fcollection%2Fobject%201',
  },
];

const downloaderLink = (wrapper: Wrapper) =>
  wrapper.findAll('a').find((link) => link.attributes('href')?.startsWith('https://downloader.example.com/'));

describe.each(views)('$name view', ({ name, view, entityType, crateType, id, href }) => {
  const visit = (access: object, options: { loggedIn?: boolean } = {}) =>
    mountView(view, `/${name}?id=${encodeURIComponent(id)}`, {
      ...options,
      api: {
        records: { [id]: record(id, entityType, access) },
        crates: { [id]: crate(id, crateType) },
      },
    });

  it(`links to the Downloader showing just this ${name}`, async () => {
    const { wrapper } = await visit({ metadata: true, content: true }, { loggedIn: true });

    const link = downloaderLink(wrapper);
    expect(link?.attributes('href')).toBe(href);
    expect(link?.attributes('target')).not.toBe('_blank');
    expect(link?.text()).toBe(`Download files from this ${name}`);
    expect(wrapper.text()).toContain('sign in');
  });

  it('shows the link to signed-out visitors of restricted material', async () => {
    const { wrapper } = await visit({ metadata: false, content: false });

    expect(downloaderLink(wrapper)?.attributes('href')).toBe(href);
  });

  it('has no Downloads card without a Downloader', async () => {
    ui.downloader = undefined;

    const { wrapper } = await visit({ metadata: true, content: true });

    expect(downloaderLink(wrapper)).toBeUndefined();
    expect(wrapper.text()).not.toContain('Downloads');
  });
});
