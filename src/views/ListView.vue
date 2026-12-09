<script setup lang="ts">
import * as Sentry from '@sentry/vue';
import { computed, inject, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

import { pageableTotal, windowedLimit } from '@/capabilities';
import EntitySummary from '@/components/EntitySummary.vue';
import { useIsCurrentView } from '@/composables/current-view';
import { useRouteSort } from '@/composables/route-sort';
import { ordering } from '@/composables/search';
import { defaultPageSize, ui } from '@/configuration';
import type { ApiService, GetEntitiesParams, GetEntitiesResponse } from '@/services/api';
import { useCapabilitiesStore } from '@/stores/capabilities';

const { t } = useI18n();
const router = useRouter();

const route = useRoute();
const api = inject<ApiService>('api');
if (!api) {
  throw new Error('API instance not provided');
}

const capabilitiesStore = useCapabilitiesStore();

const sortOptions = computed(() => capabilitiesStore.entitySortOptions);
const { selectedSort, selectedOrder, sortResults, orderResults } = useRouteSort('id', sortOptions);

const currentPage = ref(1);
const pageSize = ref(defaultPageSize);
const total = ref(0);
const loading = ref(false);
const errorDialogText = ref<string | undefined>(undefined);
const entities = ref<GetEntitiesResponse['entities']>([]);
const pagedTotal = computed(() => pageableTotal(total.value, pageSize.value, capabilitiesStore.maxResultWindow));

const fetchEntities = async () => {
  loading.value = true;

  const offset = (currentPage.value - 1) * pageSize.value;
  const params: GetEntitiesParams = {
    limit: windowedLimit(offset, pageSize.value, capabilitiesStore.maxResultWindow),
    sort: selectedSort.value,
    order: selectedOrder.value,
  };

  if (route.query.entityType) {
    params.entityType = route.query.entityType.toString();
  }
  if (offset) {
    params.offset = offset;
  }

  try {
    const response = await api.getEntities(params);
    if ('error' in response) {
      errorDialogText.value = response.error;
      loading.value = false;

      return;
    }

    total.value = response.total;
    entities.value = response.entities;
  } catch (e) {
    const err = e as Error;
    errorDialogText.value = err.message;
    if (ui.sentry?.dsn) {
      Sentry.captureException(err);
    }
  }

  loading.value = false;
};

const updatePages = async (page: number, scrollTo: string) => {
  currentPage.value = page;
  await fetchEntities();
  document.querySelector(`#${scrollTo}`)?.scrollIntoView();
};

const updatePageSize = async (size: number) => {
  pageSize.value = size;
  currentPage.value = 1;
  await fetchEntities();
};

const showMap = () => {
  router.push('/map');
};

const isCurrentView = useIsCurrentView();
watch([() => route.query.entityType, selectedSort, selectedOrder], () => {
  if (!isCurrentView()) {
    return;
  }

  currentPage.value = 1;
  fetchEntities();
});

fetchEntities();
</script>

<template>
  <h1 class="sr-only">{{ t('common.list') }}</h1>
  <el-row :gutter="0" :offset="0" style="" class="pb-4 pt-0 p-2 px-3">
    <div class="pr-0 w-full">
      <div class="top-20 z-10 bg-white pb-3">
        <el-row :align="'middle'" class="mt-4 pb-2 border-0 border-b-2 border-solid border-red-700">
          <el-col>
            <h2 id="total_results" class="mr-2 heading-section" v-show="total">Total:
              <span>{{ total }} entries</span></h2>
          </el-col>
          <el-col v-if="capabilitiesStore.mapAvailable">
            <el-button size="large" @click="showMap()">
              <span>
                <font-awesome-icon icon="fa-solid fa-map-location" />&nbsp;Map View
                <el-tooltip
                  content="View the results as a map. Note that current search and filter options will be reset."
                  placement="bottom-end" effect="light">
                  <font-awesome-icon icon="fa fa-circle-question" />
                </el-tooltip>
              </span>
            </el-button>
          </el-col>
        </el-row>
      </div>
      <el-row class="pt-2">
        <el-col class="flex space-x-4 pb-2">
          <el-select :model-value="selectedSort" @change="sortResults" class="my-1">
            <template #prefix>Sort by:</template>
            <el-option v-for="item in sortOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-select :model-value="selectedOrder" @change="orderResults" class="my-1">
            <template #prefix>Order by:</template>
            <el-option v-for="item in ordering" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-col>
      </el-row>
      <div class="py-0 w-full pb-2">
        <el-pagination class="items-center w-full" background layout="sizes, prev, pager, next" :total="pagedTotal"
          :page-sizes="ui.pagination.pageSizes" v-model:page-size="pageSize" v-model:currentPage="currentPage"
          @current-change="updatePages($event, 'top_menu')" @size-change="updatePageSize($event)" />
      </div>
      <div v-for="entity of entities" :key="entity.id" class="z-0 mt-0 mb-4 w-full" v-loading="loading">
        <EntitySummary :entity="entity" />
      </div>

      <div v-loading="loading" v-if="!entities.length">
        <el-row class="pb-4 items-center">
          <p class="mb-2 text-lg tracking-tight">
            <span v-if="!loading">No entities found</span>
          </p>
        </el-row>
      </div>
      <div class="py-2 w-full">
        <el-pagination class="items-center w-full" background layout="sizes, prev, pager, next" :total="pagedTotal"
          :page-sizes="ui.pagination.pageSizes" v-model:page-size="pageSize" v-model:currentPage="currentPage"
          @current-change="updatePages($event, 'total_results')" @size-change="updatePageSize($event)" />
      </div>
    </div>
  </el-row>
  <el-dialog v-model="errorDialogText" width="40%" center>
    <el-alert title="Error" type="warning" :closable="false">
      <p class="break-normal">{{ errorDialogText }}</p>
    </el-alert>
    <template #footer>
      <span class="dialog-footer">
        <el-button type="primary" @click="errorDialogText = undefined">Close</el-button>
      </span>
    </template>
  </el-dialog>
  <el-row></el-row>
</template>
