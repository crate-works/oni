import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(
    () => vi.importActual('@/configuration'),
    (sample) => {
      delete (sample.ui.splash as { enabled?: boolean }).enabled;
    },
  );
});

import SplashScreen from '@/components/SplashScreen.vue';
import { ui } from '@/configuration';
import { mountView } from './view-harness';

const splash = ui.splash as NonNullable<typeof ui.splash>;

const dialogShown = (wrapper: VueWrapper) => {
  const dialog = wrapper.find('[role="dialog"]');

  return dialog.exists() && dialog.isVisible();
};

afterEach(() => {
  splash.enabled = true;
});

describe('splash screen', () => {
  it('shows on first visit when enabled is not set', async () => {
    const { wrapper } = await mountView(SplashScreen, '/', { attachTo: document.body });

    expect(splash.enabled).toBe(true);
    expect(dialogShown(wrapper)).toBe(true);
  });

  it('does not show on first visit when disabled', async () => {
    splash.enabled = false;

    const { wrapper } = await mountView(SplashScreen, '/', { attachTo: document.body });

    expect(dialogShown(wrapper)).toBe(false);
  });

  it('still opens from the launcher when disabled', async () => {
    splash.enabled = false;

    const { wrapper } = await mountView(SplashScreen, '/', { attachTo: document.body });
    await wrapper.setProps({ launch: true });
    await flushPromises();

    expect(dialogShown(wrapper)).toBe(true);
  });
});
