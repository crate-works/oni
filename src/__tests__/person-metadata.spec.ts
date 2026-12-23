import { expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(
    () => vi.importActual('@/configuration'),
    (sample) => {
      Object.assign(sample.ui, { person: { meta: { mode: 'explicit', show: ['description'] } } });
    },
  );
});

import PersonView from '@/views/PersonView.vue';
import { crate, record } from './fixtures/entities';
import { fakeApi, mountView } from './view-harness';

it('shows only the explicitly configured Person metadata fields', async () => {
  const id = 'arcp://name,corpus/person';
  const metadata = crate(id, 'Person');
  Object.assign(metadata['@graph'][1], {
    description: 'Visible description',
    email: 'person@example.test',
    creator: 'Hidden creator',
  });
  globalThis.fetch = fakeApi({
    records: { [id]: record(id, 'http://schema.org/Person', { metadata: true, content: true }) },
    crates: { [id]: metadata },
  });

  const { wrapper } = await mountView(PersonView, `/person?id=${encodeURIComponent(id)}`);

  expect(wrapper.text()).toContain('Visible description');
  expect(wrapper.text()).not.toContain('person@example.test');
  expect(wrapper.text()).not.toContain('Hidden creator');
});
