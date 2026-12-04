import type { NavigationGuardWithThis } from 'vue-router';

import { useCapabilitiesStore } from '@/stores/capabilities';

// Waits for capabilities so a pending request can't let the map through to an API without geo.
// A request that never settles lets the map through rather than blocking navigation.
export const requireGeo: NavigationGuardWithThis<undefined> = async (to) => {
  const capabilitiesStore = useCapabilitiesStore();
  await capabilitiesStore.whenSettled();

  if (capabilitiesStore.status !== 'pending' && !capabilitiesStore.mapAvailable) {
    return { path: '/search', query: to.query };
  }

  return true;
};
