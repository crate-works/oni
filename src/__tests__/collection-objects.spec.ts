import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/configuration', async () => {
  const { loadSampleConfiguration } = await import('./sample-configuration');

  return loadSampleConfiguration(() => vi.importActual('@/configuration'));
});

import { useAuthStore } from '@/stores/auth';
import ObjectView from '@/views/ObjectView.vue';
import { crate, record } from './fixtures/entities';
import { type FakeApi, type FetchMock, mountView, requestedPaths, scrollToBottom } from './view-harness';

const OBJECT = 'http://pcdm.org/models#Object';

const object = (id: string, collection = 'one') => ({
  ...record(id, OBJECT, { metadata: true, content: true }),
  name: `Object ${id}`,
  memberOf: { id: collection, name: `Collection ${collection}` },
});

const url = (id: string) => `/object?id=${id}`;

const card = (wrapper: VueWrapper) =>
  wrapper.findAll('.el-card').find((el) => el.text().includes('Other Objects in this Collection'));

const overlaysOutsideCard = (wrapper: VueWrapper) =>
  wrapper
    .findAll('.el-loading-mask')
    .filter((mask) => !card(wrapper)?.element.contains(mask.element) && mask.isVisible());

const mountObject = (id: string, { records = {}, ...api }: FakeApi, loggedIn = false) =>
  mountView(ObjectView, url(id), {
    capabilities: true,
    loggedIn,
    api: {
      records,
      crates: Object.fromEntries(Object.keys(records).map((each) => [each, crate(each, 'RepositoryObject')])),
      ...api,
    },
  });

const entityRequests = (fetchMock: FetchMock) =>
  requestedPaths(fetchMock).filter((path) => path === '/entities').length;

const highlighted = (wrapper: VueWrapper) => card(wrapper)?.find('.current-member').text();

const neighbours = (wrapper: VueWrapper) =>
  Object.fromEntries(
    (card(wrapper)?.findAll('a') ?? [])
      .filter((link) => link.find('button').exists())
      .map((link) => [link.text(), link.attributes('href')]),
  );

const file = {
  id: 'file-1',
  filename: 'interview.wav',
  mediaType: 'audio/wav',
  size: 1,
  access: { metadata: true, content: true },
};

describe('the other objects in the collection', () => {
  it('do not hold up the metadata and files', async () => {
    const { wrapper } = await mountObject('a', {
      records: { a: object('a') },
      files: { total: 1, files: [file] },
      entities: () => new Promise<object>(() => {}),
    });
    await scrollToBottom();

    expect(wrapper.text()).toContain('Crate-only description');
    expect(wrapper.text()).toContain('interview.wav');
    await vi.waitFor(() => expect(overlaysOutsideCard(wrapper)).toEqual([]));
  });

  it('are not requested until their card is near the viewport', async () => {
    const { wrapper, fetchMock } = await mountObject('a', {
      records: { a: object('a') },
      entities: { total: 2, entities: [object('a'), object('b')] },
    });

    expect(card(wrapper)?.text()).toBe('Other Objects in this Collection');
    expect(requestedPaths(fetchMock)).not.toContain('/entities');

    await scrollToBottom();

    expect(card(wrapper)?.text()).toContain('Other Objects in this Collection (2)');
    expect(card(wrapper)?.text()).toContain('Object b');
  });

  describe('once loaded', () => {
    const ids = Array.from({ length: 1500 }, (_, i) => `o${i + 1}`);
    const collection = (query: URLSearchParams) => {
      const offset = Number(query.get('offset'));

      return {
        total: ids.length,
        entities: ids.slice(offset, offset + Number(query.get('limit'))).map((id) => object(id)),
      };
    };
    const mountLarge = async (id: string) => {
      const view = await mountObject(id, {
        records: Object.fromEntries(['o10', 'o11', 'o1201'].map((each) => [each, object(each)])),
        entities: collection,
      });
      await scrollToBottom();

      return view;
    };

    it('open at the current object, with its neighbours either side', async () => {
      const { wrapper } = await mountLarge('o1201');

      expect(card(wrapper)?.text()).toContain('(1500)');
      expect(highlighted(wrapper)).toBe('Object o1201');
      expect(neighbours(wrapper)).toEqual({ Previous: url('o1200'), Next: url('o1202') });
    });

    it('are reused for another object in the same collection', async () => {
      const { wrapper, router, fetchMock } = await mountLarge('o10');
      expect(entityRequests(fetchMock)).toBe(2);

      await router.push(url('o11'));
      await flushPromises();

      expect(entityRequests(fetchMock)).toBe(2);
      expect(highlighted(wrapper)).toBe('Object o11');
      expect(neighbours(wrapper)).toEqual({ Previous: url('o10'), Next: url('o12') });
    });
  });

  describe('when moving between collections', () => {
    const records = { a: object('a'), b: object('b'), c: object('c', 'two') };
    const collections: Record<string, object> = {
      one: { total: 2, entities: [records.a, records.b] },
      two: { total: 1, entities: [records.c] },
    };

    it('ignore a late response for the collection left behind', async () => {
      let respondLate = () => {};
      const late = new Promise<void>((resolve) => {
        respondLate = resolve;
      });
      const { wrapper, router } = await mountObject('a', {
        records,
        entities: async (query) => {
          const collection = query.get('memberOf') as string;
          if (collection === 'one') {
            await late;
          }

          return collections[collection] as object;
        },
      });
      await scrollToBottom();

      await router.push(url('c'));
      await flushPromises();
      await scrollToBottom();
      respondLate();
      await flushPromises();

      expect(card(wrapper)?.text()).toContain('(1)');
      expect(highlighted(wrapper)).toBe('Object c');
      expect(card(wrapper)?.text()).not.toContain('Object b');
    });

    it('are requested again after a failure, which only their card reports', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      let failing = true;
      const { wrapper, router } = await mountObject('a', {
        records,
        entities: () => {
          if (failing) {
            throw new TypeError('Failed to fetch');
          }

          return collections.one as object;
        },
      });
      await scrollToBottom();

      expect(card(wrapper)?.text()).toContain('could not be loaded');
      expect(wrapper.text()).toContain('Crate-only description');

      failing = false;
      await router.push(url('b'));
      await flushPromises();

      expect(card(wrapper)?.text()).not.toContain('could not be loaded');
      expect(highlighted(wrapper)).toBe('Object b');
    });

    it('are requested again after the sign-in changes', async () => {
      const { wrapper, router, fetchMock } = await mountObject('a', { records, entities: collections.one }, true);
      await scrollToBottom();
      expect(entityRequests(fetchMock)).toBe(1);

      useAuthStore().reset();
      await router.push(url('b'));
      await flushPromises();
      await scrollToBottom();

      expect(entityRequests(fetchMock)).toBe(2);
      expect(highlighted(wrapper)).toBe('Object b');
    });

    it('are requested again when someone without an email signs out', async () => {
      const { fetchMock } = await mountObject('a', { records, entities: collections.one }, true);
      useAuthStore().user = { id: 'user-2', accessToken: 'token' };
      await flushPromises();
      await scrollToBottom();
      const whileSignedIn = entityRequests(fetchMock);

      useAuthStore().reset();
      await flushPromises();
      await scrollToBottom();

      expect(entityRequests(fetchMock)).toBe(whileSignedIn + 1);
    });
  });

  it('are cleared on sign-out, and a late signed-in response does not bring them back', async () => {
    const pending: ((page: object) => void)[] = [];
    const { wrapper } = await mountObject(
      'a',
      { records: { a: object('a') }, entities: () => new Promise<object>((resolve) => pending.push(resolve)) },
      true,
    );
    await scrollToBottom();

    useAuthStore().reset();
    await flushPromises();
    await scrollToBottom();
    expect(pending).toHaveLength(2);

    pending[1]?.({ total: 1, entities: [object('a')] });
    await flushPromises();
    pending[0]?.({ total: 2, entities: [object('a'), object('restricted')] });
    await flushPromises();

    expect(card(wrapper)?.text()).toContain('(1)');
    expect(card(wrapper)?.text()).not.toContain('Object restricted');
  });

  it('are requested again for an object missing from the loaded list', async () => {
    const entities = [object('a')];
    const { wrapper, router } = await mountObject('a', {
      records: { a: object('a'), b: object('b') },
      entities: () => ({ total: entities.length, entities }),
    });
    await scrollToBottom();
    expect(card(wrapper)?.text()).toContain('(1)');

    entities.push(object('b'));
    await router.push(url('b'));
    await flushPromises();

    expect(card(wrapper)?.text()).toContain('(2)');
    expect(highlighted(wrapper)).toBe('Object b');
  });

  it('are requested again when a later page fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let failing = true;
    const { wrapper, router } = await mountObject('a', {
      records: { a: object('a'), b: object('b') },
      entities: (query) => {
        if (query.get('offset') === '0') {
          return { total: 1001, entities: [object('a')] };
        }
        if (failing) {
          throw new TypeError('Failed to fetch');
        }

        return { total: 1001, entities: [object('b')] };
      },
    });
    await scrollToBottom();
    expect(card(wrapper)?.text()).toContain('could not be loaded');

    failing = false;
    await router.push(url('b'));
    await flushPromises();

    expect(highlighted(wrapper)).toBe('Object b');
  });

  it('have no card and no request when the object is in no collection', async () => {
    const { wrapper, fetchMock } = await mountObject('a', { records: { a: { ...object('a'), memberOf: null } } });
    await scrollToBottom();

    expect(wrapper.text()).toContain('Crate-only description');
    expect(card(wrapper)).toBeUndefined();
    expect(requestedPaths(fetchMock)).not.toContain('/entities');
  });
});
