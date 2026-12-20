import { getBasePathUrl } from '@/lib/tools';

export const loadThemeStylesheet = (path: string | undefined) => {
  if (!path) {
    return;
  }

  const href = getBasePathUrl(path);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.addEventListener('error', () => console.warn(`Could not load theme stylesheet: ${href}`));
  document.head.appendChild(link);
};
