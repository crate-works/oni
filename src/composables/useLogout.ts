import { useRoute, useRouter } from 'vue-router';

import { useAuthStore } from '@/stores/auth';

export const useLogout = () => {
  const authStore = useAuthStore();
  const route = useRoute();
  const router = useRouter();

  return async () => {
    await authStore.logout();

    if (route.meta.requiresAuth) {
      await router.push({ name: 'home' });
    }
  };
};
