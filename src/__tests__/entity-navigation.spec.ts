import { createHead } from '@unhead/vue/client';
import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia, setActivePinia } from 'pinia';
import { expect, it, vi } from 'vitest';
import { h } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');
  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import { setupI18n } from '@/i18n';
import { ApiService } from '@/services/api';
import CollectionView from '@/views/CollectionView.vue';
import { record } from './fixtures/entities';
import { fakeApi, mountView } from './view-harness';

it('does not refetch or redirect when leaving a collection for another page', async () => {
  const id = 'arcp://name,corpus/collection';
  globalThis.fetch = fakeApi({
    records: {
      [id]: {
        id,
        name: 'C',
        entityType: 'http://pcdm.org/models#Collection',
        access: { metadata: false, content: false },
        counts: {},
      },
    },
  });
  setActivePinia(createPinia());
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/collection', component: CollectionView },
      { path: '/elsewhere', component: { render: () => h('div', 'elsewhere') } },
      { path: '/:pathMatch(.*)*', name: 'NotFound', component: { render: () => h('div', 'notfound') } },
    ],
  });
  await router.push(`/collection?id=${encodeURIComponent(id)}`);
  const wrapper = mount(
    { render: () => h(RouterView) },
    {
      global: {
        plugins: [createPinia(), router, createHead(), await setupI18n('en'), ElementPlus],
        provide: { api: new ApiService() },
        stubs: { 'font-awesome-icon': true },
      },
    },
  );
  await flushPromises();
  const calls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length;
  await router.push('/elsewhere');
  await flushPromises();
  expect(router.currentRoute.value.path).toBe('/elsewhere');
  expect(wrapper.text()).toContain('elsewhere');
  expect((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls);
});

it('shows loading while opening a subcollection and ignores an outdated response', async () => {
  const parentId = 'arcp://name,corpus/parent';
  const childId = 'arcp://name,corpus/child';
  const type = 'http://pcdm.org/models#Collection';
  const access = { metadata: false, content: false };
  const parent = { ...record(parentId, type, access), name: 'Parent' };
  const child = { ...record(childId, type, access), name: 'Child' };
  const api = fakeApi({
    records: { [parentId]: parent, [childId]: child },
    entities: (params) =>
      params.get('memberOf') === parentId && params.get('entityType') === type
        ? { total: 1, entities: [child] }
        : { total: 0, entities: [] },
  });
  let releaseChild!: (response: Response) => void;
  const delayedChild = new Promise<Response>((resolve) => {
    releaseChild = resolve;
  });
  let delayChild = true;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (delayChild && decodeURIComponent(new URL(String(input)).pathname) === `/entity/${childId}`) {
        return delayedChild;
      }

      return api(input, init);
    }),
  );

  const { wrapper, router } = await mountView(CollectionView, `/collection?id=${encodeURIComponent(parentId)}`, {
    capabilities: true,
  });
  expect(wrapper.text()).toContain('Parent');
  await wrapper.find(`a[href="/collection?id=${encodeURIComponent(childId)}"]`).trigger('click');
  await flushPromises();
  expect(router.currentRoute.value.query.id).toBe(childId);
  expect(wrapper.text()).not.toContain('Parent');
  expect(wrapper.find('.min-h-\\[400px\\]').exists()).toBe(true);

  await router.push(`/collection?id=${encodeURIComponent(parentId)}`);
  await flushPromises();
  releaseChild(new Response(JSON.stringify(child), { status: 200 }));
  await flushPromises();
  expect(wrapper.text()).toContain('Parent');

  delayChild = false;
  await wrapper.find(`a[href="/collection?id=${encodeURIComponent(childId)}"]`).trigger('click');
  await flushPromises();
  expect(wrapper.text()).toContain('Child');
});
