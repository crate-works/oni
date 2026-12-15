import type { EntityType } from '@/services/api';

export const formatFileSize = (bytes: number, locales = 'en') => {
  if (!bytes || bytes === 0) {
    return 'N/A';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const threshold = 1024;

  if (bytes < threshold) {
    return `${bytes} B`;
  }

  const i = Math.floor(Math.log(bytes) / Math.log(threshold));
  const value = bytes / threshold ** i;

  const formatter = new Intl.NumberFormat(locales, { maximumFractionDigits: 2 });

  return `${formatter.format(value)} ${units[i]}`;
};

export const joinAll = (arr: string | string[] | undefined, separator = ' | '): string => {
  if (!arr) {
    return '';
  }

  if (!Array.isArray(arr)) {
    return arr;
  }

  return arr.filter(Boolean).join(separator);
};

export const shortenText = (input: string, { minLength = 0, maxLength = 24 } = {}) => {
  if (!input) {
    return input;
  }

  if (input.length <= minLength) {
    return input; // Don't shorten if it's too short
  }

  return input.length > maxLength ? `${input.slice(0, maxLength)}...` : input;
};

export const isAbsoluteUrl = (value: unknown) => {
  if (typeof value !== 'string' || /\s/.test(value)) {
    return false;
  }

  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

// Only a fragment is a term's name: the last path segment of a licence or PRONOM URL means nothing alone.
export const getTermName = (value: string) => (isAbsoluteUrl(value) && value.slice(value.indexOf('#') + 1)) || value;

export const getBasePathUrl = (path: string) => {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base === '/' ? '' : base.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  return `${normalizedBase}${normalizedPath}`;
};

// Each name is both the entity's route and the prefix of its `<name>.title` locale key.
const entityTypeNames = new Map([
  ['http://pcdm.org/models#Collection', 'collection'],
  ['http://pcdm.org/models#Object', 'object'],
  ['http://schema.org/MediaObject', 'file'],
  ['http://schema.org/Person', 'person'],
]);

export const getEntityTypeName = (entityType: string) => entityTypeNames.get(entityType);

export const getEntityUrl = (entity: EntityType) =>
  `/${getEntityTypeName(entity.entityType) ?? 'entity'}?id=${encodeURIComponent(entity.id)}`;

export const getEntityTypeLabel = (entityType: string | undefined, t: (key: string) => string) => {
  if (!entityType) {
    return '';
  }

  const name = getEntityTypeName(entityType);

  return name ? t(`${name}.title`) : entityType.split(/[#/]/).pop() || entityType;
};

const htmlEntities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => htmlEntities[char] as string);

// The result can still contain markup characters, so render it as text, never as HTML.
export const htmlToText = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';

type HighlightPart = { text: string; tag?: 'mark' | 'em' };

// Search servers mark matches with <mark> or <em> but don't escape the text around them, so any
// other markup in a fragment is content.
export const highlightParts = (fragment: string) => {
  const parts: HighlightPart[] = [];
  let tag: HighlightPart['tag'];
  for (const token of fragment.split(/(<\/?(?:mark|em)(?:\s[^>]*)?>)/i)) {
    const marker = token.match(/^<(\/?)(mark|em)(?:\s[^>]*)?>$/i);
    if (marker) {
      tag = marker[1] ? undefined : (marker[2]?.toLowerCase() as HighlightPart['tag']);
    } else if (token) {
      parts.push({ text: token, tag });
    }
  }

  return parts;
};

// NOTE: This assumes the array is never empty from a type perspective
export const first = <T>(arr: T | T[]) => {
  if (!Array.isArray(arr)) {
    return arr;
  }

  return arr[0] as T;
};

export const formatDuration = (seconds: number) => {
  if (seconds < 0) {
    return '0s';
  }

  const units = [
    { label: 'd', value: 86400 },
    { label: 'h', value: 3600 },
    { label: 'm', value: 60 },
    { label: 's', value: 1 },
  ];

  const parts: string[] = [];
  let remaining = Math.floor(seconds);

  for (const unit of units) {
    if (remaining >= unit.value) {
      const count = Math.floor(remaining / unit.value);
      parts.push(`${count}${unit.label}`);
      remaining %= unit.value;
    }
  }

  return parts.length > 0 ? parts.join(' ') : '0s';
};

const exactMediaTypeIcons: Record<string, string> = {
  'text/csv': 'file-csv',
  'application/zip': 'file-zipper',
  'application/pdf': 'file-pdf',
  'application/msword': 'file-word',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'file-word',
  'application/x-ipynb+json': 'clipboard',
  'application/mp4': 'file-video',
  'application/mxf': 'file-video',
  'application/json': 'file-code',
};

const mediaTypeIcon = (mediaType: string) => {
  const exact = exactMediaTypeIcons[mediaType];
  if (exact) {
    return exact;
  }

  if (mediaType.startsWith('video')) {
    return 'file-video';
  }

  if (mediaType.startsWith('audio')) {
    return 'file-audio';
  }

  if (mediaType.startsWith('image')) {
    return 'file-image';
  }

  if (mediaType.startsWith('text')) {
    return 'file-lines';
  }

  if (mediaType.includes('xml')) {
    return 'file-code';
  }

  console.log(`Need mediaType icon for ${mediaType}`);

  return 'file';
};

export const groupMediaTypesByIcon = (mediaTypes: string[]) => {
  const groups = new Map<string, string[]>();
  for (const mediaType of new Set(mediaTypes)) {
    const icon = mediaTypeIcon(mediaType);
    const group = groups.get(icon);
    if (group) {
      group.push(mediaType);
    } else {
      groups.set(icon, [mediaType]);
    }
  }

  return [...groups].map(([icon, types]) => ({ icon, mediaTypes: types }));
};
