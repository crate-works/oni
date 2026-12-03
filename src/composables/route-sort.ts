import { computed, type MaybeRefOrGetter, toValue } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { resolveSort, type SortOrder, startingOrder } from '@/capabilities';
import { useCapabilitiesStore } from '@/stores/capabilities';

// The sort and order a page shows, read from ?sort= and ?order=. The default is left out of the
// URL. Until capabilities loads the URL is trusted; after that an undeclared sort falls back.
export const useRouteSort = (defaultSort: string, options: MaybeRefOrGetter<{ value: string }[]>) => {
  const route = useRoute();
  const router = useRouter();
  const capabilitiesStore = useCapabilitiesStore();

  const resolved = computed(() =>
    resolveSort(
      { sort: route.query.sort?.toString(), order: route.query.order?.toString() },
      capabilitiesStore.status === 'loaded' ? toValue(options).map(({ value }) => value) : null,
      defaultSort,
    ),
  );
  const selectedSort = computed(() => resolved.value.sort);
  const selectedOrder = computed(() => resolved.value.order);

  const isDefault = (sort: string, order: SortOrder) => sort === defaultSort && order === startingOrder(defaultSort);

  // The sort and order for a URL's query, or none for the default.
  const sortQuery = (sort = selectedSort.value, order = selectedOrder.value) =>
    isDefault(sort, order) ? {} : { sort, order };

  const navigateToSort = (sort: string, order: SortOrder) => {
    const { sort: _sort, order: _order, ...query } = route.query;

    return router.push({ query: { ...query, ...sortQuery(sort, order) }, replace: true });
  };

  const sortResults = (sort: string) => navigateToSort(sort, startingOrder(sort));

  const orderResults = (order: SortOrder) => navigateToSort(selectedSort.value, order);

  return { selectedSort, selectedOrder, sortQuery, sortResults, orderResults };
};
