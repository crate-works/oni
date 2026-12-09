import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import StartupError from '@/components/StartupError.vue';
import { ConfigurationError } from '@/configuration-error';

describe('StartupError', () => {
  it('shows configuration problems in the page', () => {
    const wrapper = mount(StartupError, {
      props: { error: new ConfigurationError('configuration.json is invalid:\n✖ Invalid input\n  → at ui.title') },
    });

    expect(wrapper.text()).toContain('configuration file has problems');
    expect(wrapper.find('pre').text()).toContain('at ui.title');
  });

  it('shows other startup failures with their message', () => {
    const wrapper = mount(StartupError, { props: { error: new Error('chunk failed') } });

    expect(wrapper.text()).toContain('Something went wrong while loading');
    expect(wrapper.find('pre').text()).toBe('chunk failed');
  });

  it('renders error text as text, not HTML', () => {
    const wrapper = mount(StartupError, { props: { error: new Error('<img src=x onerror=alert(1)>') } });

    expect(wrapper.find('img').exists()).toBe(false);
  });
});
