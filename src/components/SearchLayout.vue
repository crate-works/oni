<script setup lang="ts">
import { CloseBold } from '@element-plus/icons-vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { pageableTotal, type SortOrder } from '@/capabilities';
import DateFacet from '@/components/DateFacet.vue';
import SearchAdvanced from '@/components/SearchAdvanced.vue';
import SearchBar from '@/components/SearchBar.vue';
import SearchFacet from '@/components/SearchFacet.vue';
import TypeFilters from '@/components/TypeFilters.vue';
import type { AdvancedSearchLine, FacetType, SetSearchParamsOptions } from '@/composables/search';
import { booleanText, facetValueText, ordering } from '@/composables/search';
import { ui } from '@/configuration';
import type { EntityType } from '@/services/api';
import { useCapabilitiesStore } from '@/stores/capabilities';

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const capabilitiesStore = useCapabilitiesStore();

const {
  searchInput,
  advancedSearchLines,
  filters,
  advancedSearchEnabled,
  sortOptions,
  entities,
  totals,
  isMap,
  selectedSort,
  selectedOrder,
  pageSize,
  currentPage,
  isLoading,
  errorDialogText,
  facets,
  loadingFacets,

  updateRoutes,
  onInputChange,
  updateFilter,
  loadFullFacet,
  filtersChanged,
  clearFilter,
  resetSearch,
  sortResults,
  orderResults,
  updatePages,
  updatePageSize,
  setSearchParams,
} = defineProps<{
  isLoading: boolean;
  advancedSearchLines: AdvancedSearchLine[];
  errorDialogText: string | undefined;
  searchInput: string;
  totals: number | undefined;
  isMap: boolean;
  facets: FacetType[] | undefined;
  loadingFacets: string[];
  entities: EntityType[];
  filters: Record<string, string[]>;
  filtersChanged: boolean;
  advancedSearchEnabled: boolean;
  sortOptions: { value: string; label: string }[];
  selectedSort: string;
  selectedOrder: SortOrder;
  pageSize: number;
  currentPage: number;
  updateRoutes: () => void;
  onInputChange: (value: string) => void;
  updateFilter: (name: string, selectedValues: string[]) => void;
  loadFullFacet: (name: string, automatic?: boolean) => void;
  clearFilter: (f: string, filterKey: string) => void;
  clearFilters: () => void;
  sortResults: (by: string) => void;
  orderResults: (by: SortOrder) => void;
  updatePages: (page: number) => void;
  updatePageSize: (size: number) => void;
  resetSearch: () => void;
  setSearchParams: (options: SetSearchParamsOptions) => void;
}>();

const hasResults = computed(() => totals !== undefined);
const pagedTotal = computed(() => pageableTotal(totals ?? 0, pageSize, capabilitiesStore.maxResultWindow));

// The map has no pagination, so paging isn't carried between the views.
const toggleView = () => {
  const { page: _page, size: _size, ...query } = route.query;

  if (advancedSearchEnabled && !query.a) {
    delete query.q;
    query.a = encodeURIComponent(JSON.stringify(advancedSearchLines));
  } else if (!advancedSearchEnabled && query.a) {
    delete query.a;
    if (searchInput) {
      query.q = searchInput;
    } else {
      delete query.q;
    }
  }

  return router.push({ path: isMap ? '/search' : '/map', query });
};

const clean = (value: string) => booleanText(value, t) ?? value.replace(/@|_|(\..*)/g, '');

const valueLabels = computed(
  () =>
    new Map(
      (facets ?? []).flatMap((facet) =>
        facet.type === 'standard' ? [[facet.name, new Map(facet.buckets.map(({ name, label }) => [name, label]))]] : [],
      ),
    ),
);

const filterValueLabel = (filterKey: string, value: string) =>
  valueLabels.value.get(filterKey)?.get(value) ?? facetValueText(t, value);

const typeFilters = ui.search?.typeFilters ?? [];
const typeFilterFields = [...new Set(typeFilters.map(({ field }) => field))];
type TypeFilter = (typeof typeFilters)[number];
const isTypeSelected = ({ field, values }: TypeFilter) => values.every((value) => filters[field]?.includes(value));
const isTypePartial = (option: TypeFilter) =>
  option.values.some((value) => filters[option.field]?.includes(value)) && !isTypeSelected(option);
const showAllTypes = computed(() => typeFilterFields.every((field) => !filters[field]?.length));
const typeFilterSupported = (field: string) => capabilitiesStore.capabilities?.search.filters[field]?.type === 'string';
const typeFilterBlocked = (option: TypeFilter) =>
  !isTypeSelected(option) && typeFilterFields.some((field) => field !== option.field && filters[field]?.length);
const typeFiltersUnavailable = computed(
  () => capabilitiesStore.status !== 'pending' && typeFilters.some(({ field }) => !typeFilterSupported(field)),
);
const typeFieldsRestricted = computed(() =>
  typeFilters.some((option) => typeFilterSupported(option.field) && typeFilterBlocked(option)),
);
const isTypeDisabled = (option: TypeFilter) => !typeFilterSupported(option.field) || typeFilterBlocked(option);
const selectAllTypes = (event: Event) => {
  if (showAllTypes.value) {
    if (event.target instanceof HTMLInputElement) {
      event.target.checked = true;
    }
    return;
  }
  for (const field of typeFilterFields) {
    if (filters[field]?.length) {
      updateFilter(field, []);
    }
  }
  updateRoutes();
};
const toggleType = (option: TypeFilter) => {
  const current = filters[option.field] ?? [];
  const values = isTypeSelected(option)
    ? current.filter((value) => !option.values.includes(value))
    : [...new Set([...current, ...option.values])];
  updateFilter(option.field, values);
  updateRoutes();
};
</script>

<template>
  <h1 class="sr-only">{{ t(isMap ? 'common.map' : 'common.search') }}</h1>
  <el-row :gutter="0" :offset="0" style="" class="pb-4 pt-0">
    <el-col :span="24" :offset="0" class="oni-search-area relative mb-6 px-3 py-4" data-scroll-to-top>
      <div v-show="!advancedSearchEnabled" class="mx-auto my-4 w-2/3">
        <SearchBar ref="searchBar" :searchInput="searchInput" class="grow justify-items-center items-center m-4"
          @set-search-params="setSearchParams" @update-search-input="onInputChange" @do-search="updateRoutes"
          searchPath="search">
          <TypeFilters v-if="typeFilters.length" :options="typeFilters" :showAll="showAllTypes"
            :restricted="typeFieldsRestricted" :unavailable="typeFiltersUnavailable" :isSelected="isTypeSelected"
            :isPartial="isTypePartial" :isDisabled="isTypeDisabled" @select-all="selectAllTypes"
            @toggle="toggleType" />
        </SearchBar>
      </div>
      <div v-show="advancedSearchEnabled" class="mx-auto my-4 w-2/3">
        <SearchAdvanced :advancedSearch="advancedSearchEnabled" :advancedSearchLines="advancedSearchLines"
          :setSearchParams="setSearchParams">
          <TypeFilters v-if="typeFilters.length" :options="typeFilters" :showAll="showAllTypes"
            :restricted="typeFieldsRestricted" :unavailable="typeFiltersUnavailable" :isSelected="isTypeSelected"
            :isPartial="isTypePartial" :isDisabled="isTypeDisabled" @select-all="selectAllTypes"
            @toggle="toggleType" />
        </SearchAdvanced>
      </div>
      <svg class="oni-search-area-wave pointer-events-none absolute left-0 top-full h-6 w-full"
        viewBox="0 376 1440 30" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M6.21997 377.869C13 380.091 17.75 381.661 24.9301 380.19C37.9301 377.548 49.98 376.52 63.16 378.046C76.3401 379.571 90.2799 382.833 103.71 385.972C171.48 401.815 240.33 394.386 309.92 392.893C381.17 391.357 450.17 391.412 521.1 386.713C588.23 382.269 658.41 394.297 725.14 402.888C762.26 407.664 804.44 398.145 841.92 396.575C882.24 394.883 922.59 394.065 962.95 394.109C1017.93 394.176 1072.91 395.867 1127.8 399.306C1185.79 402.932 1243.96 408.515 1302.07 404.745C1358.52 401.075 1416.05 389.035 1471.68 377.924L1471.68 376.995L1472 376.995L1472 0L0 0L0 376.995C0.0100124 376.089 2.96997 376.807 6.21997 377.88L6.21997 377.869Z" />
      </svg>
    </el-col>

    <el-col :xs="24" :sm="9" :md="9" :lg="7" :xl="7" :offset="0"
      class="oni-sidebar order-1 sm:order-2 flex flex-col p-2">
      <div class="mt-4 flex items-center justify-between px-2">
        <h2 class="oni-facet-heading heading-section font-semibold">{{ t('search.filters') }}</h2>
        <el-button link @click="resetSearch">{{ t('search.resetSearch') }}</el-button>
      </div>
      <div v-if="!isMap" class="oni-facet-surface w-full mt-2 mb-1 p-2">
        <el-select :model-value="selectedSort" @change="sortResults" class="my-1 w-full">
          <template #prefix>{{ t('search.sortBy') }}:</template>
          <el-option v-for="item in sortOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
        <el-select :model-value="selectedOrder" @change="orderResults" class="my-1 w-full">
          <template #prefix>{{ t('search.orderBy') }}</template>
          <el-option v-for="item in ordering" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </div>

      <div class="oni-facet-surface flex-1 w-full min-w-full mt-1 mb-1">
        <div class="flex flex-wrap items-center gap-2 py-1 px-2">
          <el-button-group v-show="filtersChanged">
            <el-button type="warning" @click="updateRoutes()">
              {{ t('search.applyFilters') }}
            </el-button>
          </el-button-group>

          <span v-show="!filtersChanged" v-if="Object.keys(filters || {}).length > 0">
            {{ t('search.filteringBy') }}
          </span>

          <el-button-group v-show="!filtersChanged" v-for="(filter, filterKey) of filters"
            :key="filterKey">
            <el-button plain>{{ clean(filterKey) }}</el-button>
            <el-button v-if="filter && filter.length > 0" v-for="f of filter" :key="f" class="oni-filter-chip" plain
              @click="clearFilter(f, filterKey)">
              {{ filterValueLabel(filterKey, f) }}
              <el-icon class="el-icon--right">
                <CloseBold />
              </el-icon>
            </el-button>
          </el-button-group>

          <el-button-group v-show="Object.keys(filters || {}).length > 0">
            <el-button @click="clearFilters()">{{ t('search.clearFilters') }}</el-button>
          </el-button-group>
        </div>
      </div>

      <div class="transition-opacity" :class="{ 'opacity-50': isLoading && hasResults }" :aria-busy="isLoading"
        data-facets>
        <div v-if="isLoading && !hasResults" data-facets-placeholder>
          <el-skeleton v-for="n in 3" :key="n" :rows="2" animated
            class="oni-facet-surface p-4 mb-4 shadow-md border" />
        </div>
        <div class="flex w-full" v-for="facet of facets" :key="facet.name">
          <ul v-if="facet.buckets.length > 0"
            class="oni-facet-surface flex-1 w-full min-w-full p-2 mb-4 shadow-md border">
            <li @click="facet.active = !facet.active"
              class="hover:cursor-pointer py-3 flex md:flex md:grow flex-row justify-between space-x-1">
              <h3 class="oni-facet-heading heading-facet py-1 px-2">
                {{ facet.display }}
                <el-tooltip v-if="facet.help" class="box-item" effect="light" trigger="hover" :content="facet.help"
                  placement="top">
                  <el-button link>
                    <font-awesome-icon icon="fa-solid fa-circle-info" />
                  </el-button>
                </el-tooltip>
              </h3>
              <span class="py-1 px-2">
                <font-awesome-icon v-if="facet.active" icon="fa fa-chevron-down" />
                <span v-else>
                  <span class="oni-facet-count text-xs rounded-full w-32 h-32 p-1">
                    {{ facet.buckets.length }}
                  </span>
                  &nbsp;
                  <font-awesome-icon icon="fa fa-chevron-right" />
                </span>
              </span>
            </li>

            <li v-if="facet.buckets.length <= 0" class="w-full min-w-full">&nbsp;</li>

            <DateFacet v-if="facet.type === 'hierarchical'" :buckets="facet.buckets" :facetName="facet.name"
              :ref="facet.name" v-show="facet.active" :initialSelectedFacetValues="filters[facet.name]"
              @is-active="facet.active = true" @updated="updateFilter" />
            <SearchFacet v-else :buckets="facet.buckets" :facetName="facet.name" :ref="facet.name" v-show="facet.active"
              :initialSelectedFacetValues="filters[facet.name]" :incomplete="facet.incomplete" :cappedAt="facet.cappedAt"
              :loadingAll="loadingFacets.includes(facet.name)" @is-active="facet.active = true" @updated="updateFilter"
              @show-all="loadFullFacet" />
          </ul>
        </div>
      </div>
    </el-col>

    <el-col :xs="24" :sm="15" :md="15" :lg="17" :xl="17" :offset="0"
      class="order-2 sm:order-1 p-2 px-3" data-scroll-to-top>

      <div v-if="errorDialogText" width="100%" center class="mt-4 mb-4">
        <el-alert :title="t('common.message')" type="warning" :closable="false">
          <p class="break-normal">{{ errorDialogText }}</p>
        </el-alert>
      </div>

      <div class="pr-0">
        <div class="oni-results-header top-20 z-10 pb-3">
          <el-row :align="'middle'" class="oni-results-divider mt-4 pb-2 border-0 border-b-2 border-solid">
            <el-col :xs="24" :sm="24" :md="18" :lg="18" :xl="16">
              <h2 id="total_results" class="mr-2 heading-section" v-if="hasResults">
                {{ t('search.total') }}
                <span>{{ totals }} {{ t('search.indexEntriesDescription') }}</span>
              </h2>
            </el-col>

            <el-col v-if="capabilitiesStore.mapAvailable" :xs="24" :sm="24" :md="6" :lg="6" :xl="6">
              <el-button size="large" @click="toggleView">
                <span>
                  <font-awesome-icon :icon="`fa-solid fa-${isMap ? 'map-location' : 'list'}`" />
                  &nbsp;
                  {{ t(`common.${isMap ? 'list' : 'map'}`) }} {{ t('common.view') }}
                  <el-tooltip
                    :content="t('search.viewToggleTooltip', { view: isMap ? t('common.list') : t('common.map') })"
                    placement="bottom-end" effect="light">
                    <font-awesome-icon icon="fa fa-circle-question" />
                  </el-tooltip>
                </span>
              </el-button>
            </el-col>
            <el-col v-if="isMap">
              <p class="text-sm">
                <font-awesome-icon icon="fa fa-triangle-exclamation" />
                {{ t('search.mapViewWarning') }}
              </p>
            </el-col>
          </el-row>
        </div>

        <div class="py-0 w-full pb-2" v-if="!isMap">
          <el-pagination class="items-center w-full" background layout="sizes, prev, pager, next" :total="pagedTotal"
            :page-sizes="ui.pagination.pageSizes" :page-size="pageSize" :currentPage="currentPage"
            @current-change="updatePages($event)" @size-change="updatePageSize($event)" />
        </div>

        <slot />

        <div v-loading="isLoading" v-if="!entities.length">
          <el-row class="pb-4 items-center">
            <p class="mb-2 text-lg tracking-tight">
              <span v-if="!isLoading">{{ t('search.noItemsFound') }}</span>
            </p>
          </el-row>
          <el-row>
            <p class="text-center">
              <el-button type="primary" v-on:click="resetSearch">{{ t('search.resetSearch') }}</el-button>
            </p>
          </el-row>
        </div>

        <div class="py-2 w-full" v-if="!isMap">
          <el-pagination class="items-center w-full" background layout="sizes, prev, pager, next" :total="pagedTotal"
            :page-sizes="ui.pagination.pageSizes" :page-size="pageSize" :currentPage="currentPage"
            @current-change="updatePages($event)" @size-change="updatePageSize($event)" />
        </div>
      </div>
    </el-col>
  </el-row>

  <el-row v-show="filtersChanged" class="oni-facet-surface rounded-sm p-4 px-8 shadow-md border" role="alert"
    style="bottom: 16px; left: 50%; transform: translateX(-50%); z-index: 2044; position: fixed">
    <el-row class="p-2">
      <div class="w-full">
        <el-button-group class="self-center">
          <el-button @click="clearFilters()">{{ t('search.clearFilters') }}</el-button>
          <el-button type="warning" @click="updateRoutes()">{{ t('search.applyFilters') }}</el-button>
        </el-button-group>
      </div>
    </el-row>
  </el-row>

  <el-row></el-row>
</template>

<style scoped>
.oni-search-area {
  background-color: var(--oni-search-area-background, var(--color-gray-100));
  color: var(--oni-search-area-text, inherit);
}

.oni-search-area :deep(.el-button.is-link) {
  --el-button-text-color: var(--oni-search-area-text, var(--el-text-color-regular));
  --el-button-hover-link-text-color: var(--oni-search-area-text, var(--el-text-color-secondary));
  --el-button-active-color: var(--oni-search-area-text, var(--el-text-color-primary));
}

.oni-search-area-wave {
  fill: var(--oni-search-area-background, var(--color-gray-100));
}

.oni-facet-surface {
  background-color: var(--oni-facet-background, var(--color-white));
  border-color: var(--oni-facet-border, var(--color-gray-200));
}

.oni-facet-heading {
  color: var(--oni-facet-heading, var(--color-gray-600));
}

.oni-filter-chip.is-plain {
  --oni-filter-chip-base: var(--oni-filter-chip-color, #626aef);
  --el-button-text-color: var(--oni-filter-chip-base);
  --el-button-bg-color: var(--oni-filter-chip-background, color-mix(in srgb, var(--oni-filter-chip-base), white 90%));
  --el-button-border-color: var(--oni-filter-chip-border, color-mix(in srgb, var(--oni-filter-chip-base), white 50%));
  --el-button-hover-text-color: var(--oni-filter-chip-hover-text, var(--color-white));
  --el-button-hover-bg-color: var(--oni-filter-chip-base);
  --el-button-hover-border-color: var(--oni-filter-chip-base);
  --el-button-active-text-color: var(--oni-filter-chip-hover-text, var(--color-white));
  --el-button-active-bg-color: color-mix(in srgb, var(--oni-filter-chip-base), #141414 20%);
  --el-button-active-border-color: color-mix(in srgb, var(--oni-filter-chip-base), #141414 20%);
}

.oni-results-divider {
  border-color: var(--oni-results-divider, var(--color-red-700));
}

.oni-results-header {
  background-color: var(--oni-results-background, var(--color-white));
}
</style>
