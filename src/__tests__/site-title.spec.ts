import { createHead } from '@unhead/vue/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import { siteHead } from '@/composables/head';

const renderTitle = (pageTitle?: string) => {
  const head = createHead({ init: [siteHead] });
  if (pageTitle) {
    head.push({ title: pageTitle });
  }

  return head.render().headTags.match(/<title>(.*)<\/title>/)?.[1];
};

describe('document title', () => {
  it('is the site title once on a page without its own title', () => {
    expect(renderTitle()).toBe('Oni Discovery Portal');
  });

  it('puts the page title before the site title', () => {
    expect(renderTitle('Recording 42')).toBe('Recording 42 | Oni Discovery Portal');
  });
});
