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
import ShellView from '@/views/ShellView.vue';
import { fakeApi, mountView } from './view-harness';

vi.mock('@/services/auth', () => ({ login: vi.fn(), logout: vi.fn() }));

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

it('resets the page when changing collection ids and ignores a late response', async () => {
  const parentId = 'arcp://name,corpus/parent';
  const childId = 'arcp://name,corpus/child';
  const type = 'http://pcdm.org/models#Collection';
  const access = { metadata: false, content: false };
  const parent = { id: parentId, name: 'Parent', entityType: type, access, counts: {} };
  const child = { id: childId, name: 'Child', entityType: type, access, counts: {} };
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
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (decodeURIComponent(new URL(String(input)).pathname) === `/entity/${childId}`) {
        return delayedChild;
      }

      return api(input, init);
    }),
  );

  const { wrapper, router } = await mountView(
    { render: () => h(RouterView) },
    `/collection?id=${encodeURIComponent(parentId)}`,
    {
      capabilities: true,
      routes: [
        {
          path: '/',
          component: ShellView,
          children: [
            { path: '/collection', name: 'collection', component: CollectionView },
            { path: '/elsewhere', name: 'elsewhere', component: { template: '<div>elsewhere</div>' } },
            { path: '/:pathMatch(.*)*', name: 'NotFound', component: { template: '<div>notfound</div>' } },
          ],
        },
      ],
    },
  );
  expect(wrapper.text()).toContain('Parent');

  await wrapper.find(`a[href="/collection?id=${encodeURIComponent(childId)}"]`).trigger('click');
  await flushPromises();
  expect(router.currentRoute.value.query.id).toBe(childId);
  expect(wrapper.text()).not.toContain('Parent');
  expect(wrapper.findAll('div').some((element) => element.classes().includes('min-h-[400px]'))).toBe(true);

  await router.push(`/collection?id=${encodeURIComponent(parentId)}`);
  await flushPromises();
  expect(document.title).toContain('Parent');
  releaseChild(new Response(JSON.stringify(child), { status: 200 }));
  await flushPromises();
  expect(wrapper.text()).toContain('Parent');
  expect(router.currentRoute.value.query.id).toBe(parentId);
  expect(document.title).toContain('Parent');
  expect(document.title).not.toContain('Child');
});
