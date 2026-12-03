import { createHead } from '@unhead/vue/client';
import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia, setActivePinia } from 'pinia';
import { vi } from 'vitest';
import type { Component } from 'vue';
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router';

import { setupI18n } from '@/i18n';
import { ApiService } from '@/services/api';
import { useAuthStore } from '@/stores/auth';
import { useCapabilitiesStore } from '@/stores/capabilities';
import { validPayload } from './fixtures/capabilities';
import { API_ENDPOINT } from './sample-configuration';

type Responder<T> = object | ((request: T) => object);

type FakeApi = {
  records?: Record<string, object>;
  crates?: Record<string, object | 403>;
  capabilities?: object;
  search?: Responder<Record<string, unknown>>;
  entities?: Responder<URLSearchParams>;
};

const respond = <T>(responder: Responder<T>, request: T) =>
  typeof responder === 'function' ? responder(request) : responder;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

// Serves the arocapi routes the entity views touch; anything unknown is a 404.
export const fakeApi = ({
  records = {},
  crates = {},
  capabilities = validPayload,
  search = { total: 0, searchTime: 0, entities: [], facets: {}, geohashGrid: {} },
  entities = { total: 0, entities: [] },
}: FakeApi = {}) =>
  vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    if (!url.href.startsWith(API_ENDPOINT)) {
      return json({}, 404);
    }

    const path = url.pathname;
    const metadataMatch = path.match(/^\/entity\/(.+)\/metadata$/);
    if (metadataMatch) {
      const crate = crates[decodeURIComponent(metadataMatch[1] as string)];
      if (crate === 403) {
        return json({ error: { code: 'FORBIDDEN', message: 'Forbidden' } }, 403);
      }

      return crate ? json(crate) : json({}, 404);
    }

    const entityMatch = path.match(/^\/entity\/(.+)$/);
    if (entityMatch) {
      const record = records[decodeURIComponent(entityMatch[1] as string)];

      return record ? json(record) : json({}, 404);
    }

    if (path === '/capabilities') {
      return json(capabilities);
    }

    if (path === '/entities') {
      return json(respond(entities, url.searchParams));
    }

    if (path === '/files') {
      return json({ total: 0, files: [] });
    }

    if (path === '/search') {
      return json(respond(search, JSON.parse(String(init?.body ?? '{}'))));
    }

    return json({}, 404);
  });

export const requestedPaths = (fetchMock: ReturnType<typeof fakeApi>) =>
  fetchMock.mock.calls.map(([input]) => decodeURIComponent(new URL(String(input), 'http://localhost').pathname));

// The parsed JSON bodies Oni POSTed to an API path, in order.
export const requestBodies = (fetchMock: ReturnType<typeof fakeApi>, path: string) =>
  fetchMock.mock.calls
    .filter(([input]) => new URL(String(input), 'http://localhost').pathname === path)
    .map(([, init]) => JSON.parse(String(init?.body ?? 'null')));

type MountOptions = {
  loggedIn?: boolean;
  // Loads GET /capabilities before mounting, as main.ts does at startup.
  capabilities?: boolean;
  routes?: RouteRecordRaw[];
  attachTo?: HTMLElement;
};

export const mountView = async (
  view: Component,
  url: string,
  { loggedIn = false, capabilities = false, routes, attachTo }: MountOptions = {},
) => {
  const pinia = createPinia();
  setActivePinia(pinia);
  if (loggedIn) {
    const auth = useAuthStore();
    auth.isLoggedIn = true;
    auth.user = { email: 'user@example.test', name: 'Test User', accessToken: 'token' };
  }

  const router = createRouter({
    history: createMemoryHistory(),
    routes: routes ?? [
      { path: '/:view', component: view },
      { path: '/:pathMatch(.*)*', name: 'NotFound', component: { template: '<div />' } },
    ],
  });
  await router.push(url);

  const api = new ApiService();
  if (capabilities) {
    await useCapabilitiesStore().init(api);
  }

  const head = createHead();
  const i18n = await setupI18n('en');

  const wrapper = mount(view, {
    attachTo,
    global: {
      plugins: [pinia, router, head, i18n, ElementPlus],
      provide: { api },
      stubs: { 'font-awesome-icon': true },
    },
  });
  await flushPromises();
  await vi.dynamicImportSettled();
  await flushPromises();

  return { wrapper, head, router };
};
