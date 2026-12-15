import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import CitationCard from '@/components/cards/CitationCard.vue';
import type { RoCrate } from '@/services/api';
import { mountView } from './view-harness';

const openCitation = async (metadata: Partial<RoCrate>) => {
  const view = {
    components: { CitationCard },
    setup: () => ({ metadata: { '@id': 'arcp://name,corpus/item', name: ['An item'], ...metadata } }),
    template: '<CitationCard :metadata="metadata" />',
  };
  const { wrapper } = await mountView(view, '/object');
  await wrapper.find('.el-link').trigger('click');
  await flushPromises();

  return { card: wrapper, dialog: wrapper.find('.el-dialog') };
};

afterEach(() => {
  window.history.replaceState({}, '', '/');
});

describe('citation details', () => {
  it('lists the bibliographic elements with their labels', async () => {
    const { dialog } = await openCitation({
      author: [{ name: ['Ana Lee'] }, { name: ['Bo Tran'] }] as RoCrate['author'],
      datePublished: ['2018'],
      doi: ['10.1234/abc'],
    });

    const text = dialog.text().replace(/\s+/g, ' ');
    expect(text).toContain('Author: Ana Lee, Bo Tran, Title: An item, Date: 2018, Publisher:');
    expect(text).toContain('Identifier: 10.1234/abc, Access Date:');
  });

  it('leaves out elements the item has no value for', async () => {
    const { dialog } = await openCitation({});

    expect(dialog.text()).not.toContain('Author:');
    expect(dialog.text()).not.toContain('Date: ,');
    expect(dialog.text()).not.toContain('undefined');
    expect(dialog.text()).toContain('arcp://name,corpus/item');
  });

  it('shows the page address as text', async () => {
    window.history.replaceState({}, '', '/object#%3Cimg%20src=x%3E');

    const { dialog } = await openCitation({});

    expect(dialog.find('img').exists()).toBe(false);
    expect(dialog.text()).toContain('/object#<img src=x>');
  });

  it('shows metadata values as text', async () => {
    const { dialog } = await openCitation({
      name: ['<img src=x>'],
      creator: [{ name: ['<img src=y>'] }] as RoCrate['creator'],
      doi: ['<img src=z>'],
    });

    expect(dialog.find('img').exists()).toBe(false);
  });
});

describe('suggested citation', () => {
  it.each([
    ['decodes escaped characters', 'Legende d&#39; Erakor', "Legende d' Erakor"],
    ['drops formatting tags', 'Lee. <i>Songs</i>. 2018', 'Lee. Songs. 2018'],
    ['keeps escaped markup as text', '&lt;img src=x&gt;', '<img src=x>'],
  ])('%s', async (_name, creditText, expected) => {
    const { card, dialog } = await openCitation({ creditText: [creditText] });

    expect(card.find('p').text()).toBe(expected);
    expect(dialog.text()).toContain(expected);
    expect(card.find('img, i:not(.el-icon)').exists()).toBe(false);
  });

  it('gives each citation its own paragraph', async () => {
    const { card } = await openCitation({ creditText: ['First citation', 'Second citation'] });

    expect(
      card
        .findAll('p')
        .slice(0, 2)
        .map((p) => p.text()),
    ).toEqual(['First citation', 'Second citation']);
  });
});
