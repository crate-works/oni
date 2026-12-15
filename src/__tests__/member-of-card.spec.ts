import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import CollectionView from '@/views/CollectionView.vue';
import ObjectView from '@/views/ObjectView.vue';
import { crate, record } from './fixtures/entities';
import { mountView, type Wrapper } from './view-harness';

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

const sidebar = (wrapper: Wrapper) => {
  const access = wrapper.findAll('section').find((section) => section.find('h2').text() === 'Access');

  return [...(access?.element.parentElement?.children ?? [])].map((card) => card.textContent?.trim());
};

describe.each(views)('$name view', ({ name, view, entityType, crateType }) => {
  const visit = (memberOf: object | null) =>
    mountView(view, `/${name}?id=NT1`, {
      api: {
        records: { NT1: { ...record('NT1', entityType, { metadata: true, content: true }), memberOf } },
        crates: { NT1: crate('NT1', crateType) },
      },
    });

  it(`links to the collection the ${name} is in`, async () => {
    const { wrapper } = await visit({ id: 'parent', name: 'Parent collection' });

    const card = wrapper.findAll('.el-card').find((el) => el.find('h2').text() === 'Member Of');
    expect(card?.find('a[href="/collection?id=parent"]').text()).toBe('Parent collection');
  });

  it(`leaves no gap in the sidebar when the ${name} is in no collection`, async () => {
    const { wrapper } = await visit(null);

    expect(sidebar(wrapper)).toContainEqual(expect.stringContaining('Access'));
    expect(sidebar(wrapper)).not.toContain('');
  });
});
