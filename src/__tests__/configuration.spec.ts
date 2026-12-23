import { describe, expect, it, vi } from 'vitest';

import { loadSampleConfiguration } from './sample-configuration';

const loadWithRocrate = (rocrate: Record<string, unknown>) => {
  vi.resetModules();

  return loadSampleConfiguration(
    () => import('@/configuration'),
    (sample) => {
      Object.assign(sample.api.rocrate, rocrate);
    },
  );
};

describe('api.rocrate token cookie settings', () => {
  it('leaves the token cookie off by default', async () => {
    const { api } = await loadWithRocrate({});

    expect(api.rocrate.usesTokenCookie).toBeFalsy();
  });

  it('names the cookie oni_access_token when no name is given', async () => {
    const { api } = await loadWithRocrate({ usesTokenCookie: true });

    expect(api.rocrate.tokenCookieName).toBe('oni_access_token');
  });

  it('accepts a custom cookie name', async () => {
    const { api } = await loadWithRocrate({ usesTokenCookie: true, tokenCookieName: 'catalog_token' });

    expect(api.rocrate.tokenCookieName).toBe('catalog_token');
  });

  it.each(['', 'oni token', 'oni;token', 'oni=token'])('rejects the cookie name %j', async (tokenCookieName) => {
    await expect(loadWithRocrate({ usesTokenCookie: true, tokenCookieName })).rejects.toThrow();
  });
});

describe('ui.search', () => {
  const loadWithSearch = (search: Record<string, unknown>) => {
    vi.resetModules();

    return loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        Object.assign(sample.ui, { search: { searchDetails: [], ...search } });
      },
    );
  };

  it('accepts searchDetails alone', async () => {
    const { ui } = await loadWithSearch({ searchDetails: [{ field: 'Language', label: 'Language' }] });

    expect(ui.search).toEqual({ searchDetails: [{ field: 'Language', label: 'Language' }] });
  });

  it('accepts configured type filters with exact values', async () => {
    const typeFilters = [{ label: 'Images', field: 'mediaType', values: ['image/jpeg', 'image/png'] }];
    const { ui } = await loadWithSearch({ typeFilters });

    expect(ui.search?.typeFilters).toEqual(typeFilters);
  });

  it('rejects type filters without values', async () => {
    await expect(
      loadWithSearch({ typeFilters: [{ label: 'Images', field: 'mediaType', values: [] }] }),
    ).rejects.toThrow();
  });

  it('rejects duplicate values in a type filter', async () => {
    await expect(
      loadWithSearch({ typeFilters: [{ label: 'Images', field: 'mediaType', values: ['image/png', 'image/png'] }] }),
    ).rejects.toThrow();
  });

  it('rejects overlapping options for the same field', async () => {
    await expect(
      loadWithSearch({
        typeFilters: [
          { label: 'Images', field: 'mediaType', values: ['image/png', 'image/jpeg'] },
          { label: 'PNGs', field: 'mediaType', values: ['image/png'] },
        ],
      }),
    ).rejects.toThrow();
  });

  it('rejects sorting, now read from the API', async () => {
    await expect(loadWithSearch({ sorting: [{ value: 'relevance', label: 'Relevance' }] })).rejects.toThrow();
  });

  it('rejects default, now fixed per page', async () => {
    await expect(loadWithSearch({ default: { sorting: 'relevance', ordering: 'desc' } })).rejects.toThrow();
  });
});

describe('ui.person', () => {
  const loadWithPerson = (person: unknown) => {
    vi.resetModules();

    return loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        if (person === undefined) {
          delete sample.ui.person;
        } else {
          Object.assign(sample.ui, { person });
        }
      },
    );
  };

  it('is optional', async () => {
    const { ui } = await loadWithPerson(undefined);

    expect(ui.person).toBeUndefined();
  });

  it('accepts explicit metadata display settings', async () => {
    const { ui } = await loadWithPerson({ meta: { mode: 'explicit', show: ['name', 'description'] } });

    expect(ui.person?.meta).toEqual({ mode: 'explicit', show: ['name', 'description'] });
  });
});

describe('ui.logoTitle', () => {
  const loadWithTitle = (logoTitle: unknown) => {
    vi.resetModules();

    return loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        Object.assign(sample.ui, { logoTitle });
      },
    );
  };

  it('accepts an optional title', async () => {
    const { ui } = await loadWithTitle('Oni');

    expect(ui.logoTitle).toBe('Oni');
  });

  describe('ui.themeStylesheet', () => {
    const loadWithTheme = (themeStylesheet: unknown) => {
      vi.resetModules();

      return loadSampleConfiguration(
        () => import('@/configuration'),
        (sample) => {
          Object.assign(sample.ui, { themeStylesheet });
        },
      );
    };

    it('is optional', async () => {
      const { ui } = await loadWithTheme(undefined);

      expect(ui.themeStylesheet).toBeUndefined();
    });

    it('accepts a relative CSS path', async () => {
      const { ui } = await loadWithTheme('themes/site.css');

      expect(ui.themeStylesheet).toBe('themes/site.css');
    });

    it.each(['', '/theme.css', '../theme.css', 'https://example.test/theme.css', 'theme.js', 'theme.css?x=1'])(
      'rejects invalid stylesheet path %j',
      async (path) => {
        await expect(loadWithTheme(path)).rejects.toThrow();
      },
    );
  });

  it('rejects a non-string title', async () => {
    await expect(loadWithTitle(42)).rejects.toThrow();
  });
});

describe('logo title styling', () => {
  const loadWithStyle = (logoTitleClass: unknown, logoTitleSize: unknown) => {
    vi.resetModules();

    return loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        Object.assign(sample.ui, { logoTitleClass, logoTitleSize });
      },
    );
  };

  it('accepts a class and CSS font size', async () => {
    const { ui } = await loadWithStyle('custom-title', '1.5rem');

    expect(ui.logoTitleClass).toBe('custom-title');
    expect(ui.logoTitleSize).toBe('1.5rem');
  });

  it.each([
    [42, '1rem'],
    ['custom-title', 42],
  ])('rejects non-string styling %#', async (titleClass, titleSize) => {
    await expect(loadWithStyle(titleClass, titleSize)).rejects.toThrow();
  });
});

describe('ui.topNavLink', () => {
  const loadWithLink = (topNavLink: unknown) => {
    vi.resetModules();

    return loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        Object.assign(sample.ui, { topNavLink });
      },
    );
  };

  it.each(['/about', 'https://example.org/help'])('accepts a link to %s', async (href) => {
    const { ui } = await loadWithLink({ label: 'Help', href });

    expect(ui.topNavLink).toEqual({ label: 'Help', href });
  });

  it.each([
    { label: '', href: '/about' },
    { label: 'Help', href: '//example.org' },
    { label: 'Help', href: 'javascript:alert(1)' },
  ])('rejects invalid link %#', async (link) => {
    await expect(loadWithLink(link)).rejects.toThrow();
  });
});

describe('ui.searchFields', () => {
  it('is rejected, as advanced search fields come from the API', async () => {
    vi.resetModules();
    const load = loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        Object.assign(sample.ui, { searchFields: { name: 'Name' } });
      },
    );

    await expect(load).rejects.toThrow();
  });
});

describe('ui.home.map', () => {
  const loadWithHomeMap = (map: unknown) => {
    vi.resetModules();

    return loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        Object.assign(sample.ui.home ?? {}, { map });
      },
    );
  };

  it('is optional', async () => {
    const { ui } = await loadWithHomeMap(undefined);

    expect(ui.home?.map).toBeUndefined();
  });

  it('accepts enabled with a caption', async () => {
    const { ui } = await loadWithHomeMap({ enabled: true, caption: 'See where it comes from' });

    expect(ui.home?.map).toEqual({ enabled: true, caption: 'See where it comes from' });
  });

  it('rejects unknown keys', async () => {
    await expect(loadWithHomeMap({ enabled: true, zoom: 4 })).rejects.toThrow();
  });
});

describe('ui.downloader', () => {
  const loadWithUi = (ui: Record<string, unknown>) => {
    vi.resetModules();

    return loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        Object.assign(sample.ui, ui);
      },
    );
  };

  it('is optional', async () => {
    const { ui } = await loadWithUi({ downloader: undefined });

    expect(ui.downloader).toBeUndefined();
  });

  it('accepts a URL', async () => {
    const { ui } = await loadWithUi({ downloader: { url: 'https://downloader.example.test/' } });

    expect(ui.downloader?.url).toBe('https://downloader.example.test/');
  });

  it.each(['', 'not a url', 'downloader.example.test', 'javascript:alert(1)'])('rejects the URL %j', async (url) => {
    await expect(loadWithUi({ downloader: { url } })).rejects.toThrow();
  });

  it('rejects features.hasZipDownload, which it replaces', async () => {
    await expect(loadWithUi({ features: { hasZipDownload: true } })).rejects.toThrow();
  });
});

describe('load failures', () => {
  it('names each invalid field', async () => {
    vi.resetModules();
    const load = loadSampleConfiguration(
      () => import('@/configuration'),
      (sample) => {
        Object.assign(sample.ui, { title: 42 });
      },
    );

    await expect(load).rejects.toMatchObject({
      name: 'ConfigurationError',
      message: expect.stringMatching(/configuration\.json is invalid:[\s\S]*at ui\.title/),
    });
  });

  it('reports a configuration.json that is not JSON', async () => {
    vi.resetModules();
    const realFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response('{ not json');
    try {
      await expect(import('@/configuration')).rejects.toMatchObject({
        name: 'ConfigurationError',
        message: expect.stringContaining('configuration.json is not valid JSON'),
      });
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('reports an HTTP failure', async () => {
    vi.resetModules();
    const realFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response('', { status: 404, statusText: 'Not Found' });
    try {
      await expect(import('@/configuration')).rejects.toMatchObject({
        name: 'ConfigurationError',
        message: expect.stringContaining('HTTP 404 Not Found'),
      });
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
