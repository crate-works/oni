import { describe, expect, it } from 'vitest';

const locales = import.meta.glob<string>('../i18n/locales/*.json', { eager: true, query: '?raw', import: 'default' });

describe('built-in locales', () => {
  it.each(Object.entries(locales))('%s names no particular archive', (_path, text) => {
    expect(text).not.toMatch(/paradisec|ldaca/i);
  });
});
