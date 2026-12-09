import { computed } from 'vue';
import { type LocationQuery, useRoute } from 'vue-router';

import { useReplaceQueryFromFirstPage } from '@/composables/route-query';
import { defaultPageSize, ui } from '@/configuration';
import { useCapabilitiesStore } from '@/stores/capabilities';

const positiveInteger = (value: LocationQuery[string] | undefined) => {
  const number = Number(value?.toString());

  return Number.isInteger(number) && number > 0 ? number : undefined;
};

// The page and page size a list shows, read from ?page= and ?size= so the back button returns to
// them. Defaults are left out of the URL, and a size that isn't configured falls back.
export const useRoutePagination = () => {
  const route = useRoute();
  const capabilitiesStore = useCapabilitiesStore();
  const replaceQuery = useReplaceQueryFromFirstPage();

  const pageSize = computed(() => {
    const size = positiveInteger(route.query.size);

    return size && ui.pagination.pageSizes.includes(size) ? size : defaultPageSize;
  });
  // A page past maxResultWindow can't be fetched, so it shows the last one that can.
  const currentPage = computed(() => {
    const page = positiveInteger(route.query.page) ?? 1;
    const { maxResultWindow } = capabilitiesStore;

    return maxResultWindow === undefined
      ? page
      : Math.min(page, Math.max(1, Math.floor(maxResultWindow / pageSize.value)));
  });

  // The page and size for a URL's query, or none for the defaults.
  const pageQuery = (page: number, size = pageSize.value) => ({
    ...(page > 1 ? { page: page.toString() } : {}),
    ...(size !== defaultPageSize ? { size: size.toString() } : {}),
  });

  const updatePage = (page: number, size = pageSize.value) => replaceQuery(['size'], pageQuery(page, size));

  const updatePageSize = (size: number) => updatePage(1, size);

  return { currentPage, pageSize, pageQuery, updatePage, updatePageSize };
};
