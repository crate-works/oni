import { mount } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import EafTimelineView from '@/components/widgets/EafTimelineView.vue';

afterEach(() => vi.unstubAllGlobals());

it('repeats the tier palette after eight tiers and seeks when an annotation is clicked', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  const tiers = Array.from({ length: 9 }, (_, i) => ({
    tierId: `tier-${i}`,
    annotations: [{ id: `annotation-${i}`, startMs: 1000, endMs: 2000, value: `value ${i}` }],
  }));
  const wrapper = mount(EafTimelineView, { props: { tiers, currentTimeMs: 0, duration: 30000 } });
  const annotations = wrapper.findAll<HTMLElement>('.eaf-annotation');
  const firstColor = annotations[0]?.element.style.getPropertyValue('--ann-bg');

  expect(firstColor).toBeTruthy();
  expect(annotations[7]?.element.style.getPropertyValue('--ann-bg')).not.toBe(firstColor);
  expect(annotations[8]?.element.style.getPropertyValue('--ann-bg')).toBe(firstColor);
  await annotations[8]?.trigger('click');
  expect(wrapper.emitted('seek')).toEqual([[1]]);
  wrapper.unmount();
});
