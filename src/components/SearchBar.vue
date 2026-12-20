<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useCapabilitiesStore } from '@/stores/capabilities';

const { t } = useI18n();
const capabilitiesStore = useCapabilitiesStore();
const emit = defineEmits(['updateSearchInput', 'doSearch', 'setSearchParams']);

const {
  searchInput,
  showAdvanced = true,
  showClear = true,
} = defineProps<{
  searchInput: string;
  showAdvanced?: boolean;
  showClear?: boolean;
}>();

// You can't bind to a prop
const localInput = ref(searchInput);

const updateSearchInput = (text: string) => {
  localInput.value = text;
  emit('updateSearchInput', text);
};

watch(
  () => searchInput,
  (newValue) => {
    localInput.value = newValue;
  },
  { immediate: true },
);
</script>

<template>
  <el-row :offset="1" :gutter="0" align="bottom" class="flex flex-wrap content-around">
    <el-col :xs="24" class="h-auto">
      <el-row justify="center" :gutter="0" align="middle">
        <label for="searchInput" class="h-14 w-full">
          <el-input v-model="localInput" @input="updateSearchInput" @keyup.enter="emit('doSearch')" type="text" :aria-label="t('common.search')"
            class="oni-search-input px-2 h-full w-full" :placeholder="t('search.placeholder')" name="searchInput" id="searchInput"
            ref="searchInput">

            <template #append>
              <button v-if="showClear && searchInput" type="button" :aria-label="t('common.clear')" @click="updateSearchInput(''); emit('doSearch')"
                class="oni-search-clear flex items-center justify-center pr-3 mr-3 border-0 border-r-[1px] border-solid">
                <font-awesome-icon icon="fa-solid fa-xmark" />
              </button>

              <button type="button" :aria-label="t('common.search')" @click="emit('doSearch')" class="oni-search-submit flex items-center justify-center rounded-sm">
                <font-awesome-icon icon="fa-solid fa-magnifying-glass" size="2xl" />
              </button>
            </template>

          </el-input>
        </label>
      </el-row>

      <el-row v-if="$slots.default || (showAdvanced && capabilitiesStore.hasAdvancedSearch)" justify="space-between" :gutter="0" align="middle" class="pt-2 pr-2 flex-nowrap">
        <div class="min-w-0 flex-1 px-2"><slot /></div>
        <el-button v-if="showAdvanced && capabilitiesStore.hasAdvancedSearch" link
          @click="emit('setSearchParams', { advancedSearchEnabled: true })" class="cursor-pointer">
          {{ t('search.advanced') }}
        </el-button>
      </el-row>
    </el-col>
  </el-row>
</template>

<style scoped>
.oni-search-input {
  --el-input-bg-color: var(--oni-search-background, var(--el-fill-color-blank));
  --el-input-text-color: var(--oni-search-text, var(--el-text-color-regular));
  --el-input-placeholder-color: var(--oni-search-placeholder, var(--oni-search-text, var(--el-text-color-placeholder)));
}

.oni-search-input :deep(.el-input-group__append) {
  background-color: var(--oni-search-icon-background, var(--oni-search-background, var(--el-fill-color-light)));
  color: var(--oni-search-icon, var(--oni-search-text, var(--el-color-info)));
}

.oni-search-submit {
  color: var(--oni-search-icon, var(--el-text-color-regular));
}

.oni-search-clear {
  border-color: var(--oni-search-divider, var(--color-gray-300, #d1d5db));
}

.oni-search-submit:hover,
.oni-search-clear:hover {
  color: var(--oni-search-icon-hover, #dc2626);
}
</style>
