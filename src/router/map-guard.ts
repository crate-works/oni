import type { NavigationGuardWithThis } from 'vue-router';

import { useCapabilitiesStore } from '@/stores/capabilities';

const SETTLE_TIMEOUT_MS = 3000;

// Waits for capabilities so a pending request can't let the map through to an API without geo.
// A request that never settles lets the map through rather than blocking navigation.
export const requireGeo: NavigationGuardWithThis<undefined> = async (to) => {
  const capabilitiesStore = useCapabilitiesStore();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), SETTLE_TIMEOUT_MS);
  });
  const settled = await Promise.race([capabilitiesStore.whenSettled().then(() => true), timedOut]);
  clearTimeout(timer);

  if (settled && !capabilitiesStore.mapAvailable) {
    return { path: '/search', query: to.query };
  }

  return true;
};
