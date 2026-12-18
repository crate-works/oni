<script setup lang="ts">
import Fuse from 'fuse.js';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FacetValue } from '@/composables/search';

const { t } = useI18n();
const filter = ref<string | undefined>(undefined);

const { facetName, buckets, initialSelectedFacetValues, incomplete, cappedAt, loadingAll } = defineProps<{
  facetName: string;
  buckets: FacetValue[];
  initialSelectedFacetValues: string[] | undefined;
  incomplete: boolean;
  cappedAt?: number;
  loadingAll: boolean;
}>();

const selectedFacetValues = ref<string[]>(initialSelectedFacetValues || []);

const emit = defineEmits(['isActive', 'updated', 'showAll']);

watch(
  () => initialSelectedFacetValues,
  (newValue) => {
    selectedFacetValues.value = newValue || [];
  },
);

const FILTER_DEBOUNCE_MS = 300;
let filterTimer: ReturnType<typeof setTimeout> | undefined;

watch(filter, (value) => {
  clearTimeout(filterTimer);
  if (value?.trim() && incomplete) {
    filterTimer = setTimeout(() => emit('showAll', facetName, true), FILTER_DEBOUNCE_MS);
  }
});

onBeforeUnmount(() => clearTimeout(filterTimer));

const fuse = computed(
  () =>
    new Fuse(buckets, {
      keys: ['label'],
      threshold: 0.4,
      includeScore: true,
    }),
);

const filteredValues = computed(() => {
  let results = buckets;

  // Apply fuzzy search if filter is provided
  if (filter.value && filter.value.trim() !== '') {
    results = fuse.value.search(filter.value).map((result) => result.item);
  }

  const selected = results.filter((v) => selectedFacetValues.value.includes(v.name));
  const unselected = results.filter((v) => !selectedFacetValues.value.includes(v.name));

  return [...selected, ...unselected];
});

const updateFacet = () => {
  emit('updated', facetName, selectedFacetValues.value);

  if (selectedFacetValues.value.length > 0) {
    emit('isActive');
  }
};
</script>

<template>
  <div class="border-t-2">
    <el-input class="pt-1" v-model="filter" :placeholder="t('facets.filterPlaceholder')" clearable />

    <div class="overflow-y-auto" style="max-height: 200px;">
      <li class="m-2 mt-4 cursor-pointer" v-for="facetValue in filteredValues">
        <div class="form-check form-check-inline cursor-pointer">
          <input
            class="oni-facet-checkbox cursor-pointer form-check-input h-4 w-4 border rounded-xs focus:outline-hidden transition duration-200 mt-1 align-top bg-no-repeat bg-center bg-contain float-left mr-2"
            :id="facetName + '_' + facetValue.name" :name="facetName + '_' + facetValue.name" type="checkbox"
            :value="facetValue.name" v-model="selectedFacetValues" v-on:change="updateFacet">
          <label class="oni-facet-label cursor-pointer form-check-label" :for="facetName + '_' + facetValue.name">
            {{ facetValue.label }}
            <span class="oni-facet-count text-xs rounded-full w-32 h-32 p-1">{{ facetValue.count }}</span>
          </label>
        </div>
      </li>
    </div>

    <p v-if="loadingAll" class="oni-facet-muted m-2 text-sm" :data-loading-all="facetName">
      {{ t('facets.loadingAll') }}
    </p>
    <el-button v-else-if="incomplete" link type="primary" class="m-2" :data-show-all="facetName"
      @click="emit('showAll', facetName)">
      {{ t('facets.showAll') }}
    </el-button>
    <p v-else-if="cappedAt" class="oni-facet-muted m-2 text-sm" :data-capped="facetName">
      {{ t('facets.cappedAt', { max: cappedAt }) }}
    </p>
  </div>
</template>

<style scoped>
.oni-facet-checkbox {
  background-color: var(--oni-facet-checkbox-background, var(--color-white));
  border-color: var(--oni-facet-checkbox-border, var(--color-gray-300));
  accent-color: var(--oni-facet-checkbox-accent, auto);
}

.oni-facet-checkbox:checked {
  background-color: var(--oni-facet-checkbox-accent, var(--color-blue-600));
  border-color: var(--oni-facet-checkbox-accent, var(--color-blue-600));
}

.oni-facet-label {
  color: var(--oni-facet-text, var(--color-gray-800));
}

.oni-facet-muted {
  color: var(--oni-facet-muted, var(--color-gray-500));
}
</style>
