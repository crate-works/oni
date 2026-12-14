import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import AppFooter from '@/components/AppFooter.vue';
import { footerAssets, ui } from '@/configuration';
import { mountView } from './view-harness';

describe('footer images', () => {
  const originalImages = ui.footer.images;

  afterEach(() => {
    ui.footer.images = originalImages;
    vi.unstubAllEnvs();
  });

  it('renders no images when the list is empty', async () => {
    ui.footer.images = [];
    const { wrapper } = await mountView(AppFooter, '/');

    expect(wrapper.findAll('a > img')).toHaveLength(0);
    expect(wrapper.text()).toContain(ui.footer.copyright);
  });

  it('renders linked images in order and resolves local paths under the base URL', async () => {
    vi.stubEnv('BASE_URL', '/portal/');
    ui.footer.images = [
      { src: '/footer/first.svg', alt: 'First partner', href: 'https://example.com' },
      { src: 'https://example.org/second.png', alt: 'Second partner', href: 'https://example.org' },
    ];
    const { wrapper } = await mountView(AppFooter, '/');
    const images = wrapper.findAll('a > img');

    expect(images.map((image) => [image.attributes('src'), image.attributes('alt')])).toEqual([
      ['/portal/footer/first.svg', 'First partner'],
      ['https://example.org/second.png', 'Second partner'],
    ]);
    expect(images.map((image) => image.element.closest('a')?.getAttribute('href'))).toEqual([
      'https://example.com',
      'https://example.org',
    ]);
  });

  it('uses the bundled URL for an image in src/assets/footer', async () => {
    const src = '/src/assets/footer/example-partner.svg';
    ui.footer.images = [{ src, alt: 'Partner', href: 'https://example.com' }];
    const { wrapper } = await mountView(AppFooter, '/');

    expect(footerAssets[src]).toBeDefined();
    expect(wrapper.get('a > img').attributes('src')).toBe(footerAssets[src]);
  });
});
