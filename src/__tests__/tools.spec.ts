import { describe, expect, it } from 'vitest';

import { groupMediaTypesByIcon, isAbsoluteUrl } from '@/lib/tools';

describe('groupMediaTypesByIcon', () => {
  it('should collapse media types sharing an icon into one group', () => {
    expect(
      groupMediaTypesByIcon([
        'audio/x-wav',
        'audio/mpeg',
        'video/mp4',
        'application/mxf',
        'text/plain',
        'text/csv',
        'text/x-eaf+xml',
        'application/pdf',
      ]),
    ).toEqual([
      { icon: 'file-audio', mediaTypes: ['audio/x-wav', 'audio/mpeg'] },
      { icon: 'file-video', mediaTypes: ['video/mp4', 'application/mxf'] },
      { icon: 'file-lines', mediaTypes: ['text/plain', 'text/x-eaf+xml'] },
      { icon: 'file-csv', mediaTypes: ['text/csv'] },
      { icon: 'file-pdf', mediaTypes: ['application/pdf'] },
    ]);
  });

  it('should ignore duplicate media types', () => {
    expect(groupMediaTypesByIcon(['audio/mpeg', 'audio/mpeg'])).toEqual([
      { icon: 'file-audio', mediaTypes: ['audio/mpeg'] },
    ]);
  });
});

describe('isAbsoluteUrl', () => {
  it('accepts http and https URLs', () => {
    expect(isAbsoluteUrl('http://example.org')).toBe(true);
    expect(isAbsoluteUrl('https://example.org/path?q=1#frag')).toBe(true);
  });

  it('rejects other schemes', () => {
    expect(isAbsoluteUrl('ftp://example.org')).toBe(false);
    expect(isAbsoluteUrl('javascript:alert(1)')).toBe(false);
    expect(isAbsoluteUrl('mailto:someone@example.org')).toBe(false);
  });

  it('rejects relative, malformed and whitespace-containing values', () => {
    expect(isAbsoluteUrl('www.example.org')).toBe(false);
    expect(isAbsoluteUrl('#local-id')).toBe(false);
    expect(isAbsoluteUrl('httpfoo')).toBe(false);
    expect(isAbsoluteUrl('https://example.org/a b')).toBe(false);
    expect(isAbsoluteUrl(' https://example.org')).toBe(false);
  });

  it('rejects non-strings', () => {
    expect(isAbsoluteUrl(undefined)).toBe(false);
    expect(isAbsoluteUrl(42)).toBe(false);
    expect(isAbsoluteUrl({ '@id': 'https://example.org' })).toBe(false);
  });
});
