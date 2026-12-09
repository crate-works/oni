import { ConfigurationError } from '@/configuration-error';

const element = (tag: string, className: string, text: string) => {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;

  return el;
};

export const showStartupError = (error: unknown) => {
  console.error(error);

  const summary =
    error instanceof ConfigurationError
      ? 'Its configuration file has problems. The site administrator needs to fix them, then reload the page.'
      : 'Something went wrong while loading. Try reloading the page; if that does not help, contact the site administrator.';
  const detail = error instanceof Error ? error.message : String(error);

  const page = document.createElement('main');
  page.className = 'mx-auto my-16 max-w-3xl px-6 text-gray-800';
  page.setAttribute('role', 'alert');
  page.append(
    element('h1', 'mb-4 text-2xl font-semibold', 'This site could not start'),
    element('p', 'mb-6', summary),
    element('pre', 'overflow-x-auto rounded border border-red-300 bg-red-50 p-4 text-sm whitespace-pre-wrap', detail),
  );

  (document.querySelector('#app') ?? document.body).replaceChildren(page);
};
