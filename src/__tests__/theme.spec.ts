import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadThemeStylesheet } from '@/lib/theme';

afterEach(() => {
  for (const link of document.head.querySelectorAll('link[href="/oni/themes/site.css"], link[href="/theme.css"]')) {
    link.remove();
  }
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('deployment theme stylesheet', () => {
  it('does not add a stylesheet when none is configured', () => {
    loadThemeStylesheet(undefined);

    expect(document.head.querySelector('link[rel="stylesheet"]')).toBeNull();
  });

  it('loads the stylesheet under the app base path', () => {
    vi.stubEnv('BASE_URL', '/oni/');
    loadThemeStylesheet('themes/site.css');

    expect(document.head.querySelector('link[rel="stylesheet"]')?.getAttribute('href')).toBe('/oni/themes/site.css');
  });

  it('reports stylesheet load failures', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    loadThemeStylesheet('theme.css');
    document.head.querySelector('link[rel="stylesheet"]')?.dispatchEvent(new Event('error'));

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('theme.css'));
  });
});
