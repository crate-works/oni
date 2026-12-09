import { type LocationQueryRaw, useRoute, useRouter } from 'vue-router';

// Replaces keys in the current URL's query without adding a history entry. Any change that
// doesn't set ?page= starts again at the first page.
export const useReplaceQueryFromFirstPage = () => {
  const route = useRoute();
  const router = useRouter();

  return (keys: string[], values: LocationQueryRaw) => {
    const query: LocationQueryRaw = { ...route.query };
    for (const key of ['page', ...keys]) {
      delete query[key];
    }

    return router.push({ query: { ...query, ...values }, replace: true });
  };
};
