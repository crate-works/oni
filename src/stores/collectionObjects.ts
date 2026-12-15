import { defineStore } from 'pinia';

import { ui } from '@/configuration';
import { fetchAllPages } from '@/lib/fetch-all-pages';
import type { ApiService, EntityType } from '@/services/api';
import { useAuthStore } from '@/stores/auth';
import { useCapabilitiesStore } from '@/stores/capabilities';

type Listing = {
  collectionId: string;
  // What the API lists can depend on who is signed in.
  userId: string | undefined;
  sort: string;
  objects: Promise<EntityType[]>;
};

// Keeps the most recent collection's objects, for moving between objects in it.
export const useCollectionObjectsStore = defineStore('collectionObjects', () => {
  const authStore = useAuthStore();
  const capabilitiesStore = useCapabilitiesStore();

  let latest: Listing | undefined;

  // The API can't say where an object sits in its collection, so this fetches them all.
  const fetchAll = (api: ApiService, collectionId: string, sort: string) =>
    fetchAllPages(async (request) => {
      const page = await api.getEntities({
        memberOf: collectionId,
        entityType: 'http://pcdm.org/models#Object',
        sort,
        order: 'asc',
        ...request,
      });
      if ('error' in page) {
        throw new Error(page.error);
      }

      return { total: page.total, items: page.entities };
    });

  const load = async (api: ApiService, collectionId: string, currentId: string) => {
    const sort = await capabilitiesStore.resolveMemberSort(ui.object.memberSort);
    const userId = authStore.user?.id;

    if (latest?.collectionId === collectionId && latest.userId === userId && latest.sort === sort) {
      const objects = await latest.objects;
      // An object added since the list was fetched isn't in it.
      if (objects.some(({ id }) => id === currentId)) {
        return objects;
      }
    }

    const listing = { collectionId, userId, sort, objects: fetchAll(api, collectionId, sort) };
    latest = listing;

    try {
      return await listing.objects;
    } catch (e) {
      if (latest === listing) {
        latest = undefined;
      }
      throw e;
    }
  };

  return { load };
});
