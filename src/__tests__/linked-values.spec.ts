import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import MetaField from '@/components/MetaField.vue';
import FileView from '@/views/FileView.vue';
import { record } from './fixtures/entities';
import { mountView } from './view-harness';

const id = 'arcp://name,corpus/file.csv';

const showLinkedValue = async (field: string, linked: { '@id': string; name?: string }) => {
  const crate = {
    '@context': ['https://w3id.org/ro/crate/1.1/context', { '@vocab': 'http://schema.org/' }],
    '@graph': [
      { '@id': 'ro-crate-metadata.json', '@type': 'CreativeWork', about: { '@id': id } },
      { '@id': id, '@type': 'File', name: 'file.csv', [field]: [{ '@id': linked['@id'] }] },
      ...(linked.name ? [{ '@type': 'DefinedTerm', ...linked }] : []),
    ],
  };
  const { wrapper } = await mountView(FileView, `/file?id=${encodeURIComponent(id)}`, {
    api: {
      records: { [id]: record(id, 'http://schema.org/MediaObject', { metadata: true, content: true }) },
      crates: { [id]: crate },
    },
  });
  const value = wrapper
    .findAllComponents(MetaField)
    .find((metaField) => metaField.props('meta').name === field)
    ?.find('a, p');

  return { text: value?.text(), href: value?.attributes('href') };
};

describe('a linked metadata value', () => {
  it.each([
    ['ldac:annotationType', 'https://w3id.org/ldac/terms#Transcription', 'Transcription'],
    ['conformsTo', 'https://w3id.org/ldac/profile#Object', 'Object'],
  ])('without a name shows the short name of its URL in %s', async (field, url, text) => {
    expect(await showLinkedValue(field, { '@id': url })).toEqual({ text, href: url });
  });

  it('with a name shows that name', async () => {
    const url = 'https://w3id.org/ldac/terms#SpokenLanguage';

    expect(await showLinkedValue('ldac:communicationMode', { '@id': url, name: 'Spoken Language' })).toEqual({
      text: 'Spoken Language',
      href: url,
    });
  });

  it.each([
    ['license', 'https://creativecommons.org/licenses/by/4.0/'],
    ['encodingFormat', 'https://www.nationalarchives.gov.uk/PRONOM/x-fmt/18'],
  ])('without a name or a # shows its full URL in %s', async (field, url) => {
    expect(await showLinkedValue(field, { '@id': url })).toEqual({ text: url, href: url });
  });

  it('without a name shows an arcp ID in full', async () => {
    const arcpId = 'arcp://name,corpus/terms#Local';

    expect(await showLinkedValue('ldac:annotationOf', { '@id': arcpId })).toEqual({ text: arcpId, href: undefined });
  });
});
