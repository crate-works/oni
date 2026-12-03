import type { NavigationGuardWithThis } from 'vue-router';

import { useCapabilitiesStore } from '@/stores/capabilities';

// Waits for capabilities so a pending request can't let the map through to an API without geo.
export const requireGeo: NavigationGuardWithThis<undefined> = async (to) => {
  const capabilitiesStore = useCapabilitiesStore();
  await capabilitiesStore.whenSettled();

  if (capabilitiesStore.status === 'loaded' && !capabilitiesStore.geoSupported) {
    return { path: '/search', query: to.query };
  }

  return true;
};
