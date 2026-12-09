import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfigurationError } from '@/configuration-error';
import { showStartupError } from '@/startup-error';

describe('showStartupError', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('shows configuration problems in the page', () => {
    showStartupError(new ConfigurationError('configuration.json is invalid:\n✖ Invalid input\n  → at ui.title'));

    const page = document.querySelector('#app [role="alert"]');
    expect(page?.textContent).toContain('configuration file has problems');
    expect(page?.querySelector('pre')?.textContent).toContain('at ui.title');
  });

  it('shows other startup failures with their message', () => {
    showStartupError(new Error('chunk failed'));

    const page = document.querySelector('#app [role="alert"]');
    expect(page?.textContent).toContain('Something went wrong while loading');
    expect(page?.querySelector('pre')?.textContent).toBe('chunk failed');
  });

  it('renders error text as text, not HTML', () => {
    showStartupError(new Error('<img src=x onerror=alert(1)>'));

    expect(document.querySelector('#app img')).toBeNull();
  });
});
