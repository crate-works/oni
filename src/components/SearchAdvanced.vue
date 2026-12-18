<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import SearchAdvancedHelp from '@/components/SearchAdvancedHelp.vue';
import {
  type AdvancedSearchLine,
  ALL_FIELDS,
  blankAdvancedSearchLine,
  generateQueryString,
  type SetSearchParamsOptions,
} from '@/composables/search';
import { useCapabilitiesStore } from '@/stores/capabilities';

const { t } = useI18n();
const capabilitiesStore = useCapabilitiesStore();

const { setSearchParams, advancedSearchLines } = defineProps<{
  advancedSearchLines: AdvancedSearchLine[];
  setSearchParams: (params: SetSearchParamsOptions) => void;
}>();

const advancedSearchFields = computed(() => [
  { label: t('searchAdvanced.allFields'), value: ALL_FIELDS },
  ...capabilitiesStore.advancedFields,
]);

const localAdvancedSearchLines = ref<AdvancedSearchLine[]>(advancedSearchLines);
const advancedSearchQuery = ref('');
const showQueryString = ref(false);
const showHelp = ref(false);

const toggleShowQueryString = () => {
  // generateQueryString();
  showQueryString.value = !showQueryString.value;
};

const addNewLine = () => {
  localAdvancedSearchLines.value.push({ ...blankAdvancedSearchLine });
};

const removeLine = (index: number) => {
  localAdvancedSearchLines.value.splice(index, 1);
};

const doAdvancedSearch = () => {
  // generateQueryString();
  setSearchParams({ advancedSearchLines: localAdvancedSearchLines.value });
};

const clearSearch = () => {
  localAdvancedSearchLines.value = [{ ...blankAdvancedSearchLine }];
  advancedSearchQuery.value = generateQueryString(localAdvancedSearchLines.value);
};

watch(
  () => advancedSearchLines,
  (lines) => {
    localAdvancedSearchLines.value = lines.map((line) => ({ ...line }));
  },
);

watch(
  localAdvancedSearchLines,
  (newVal) => {
    advancedSearchQuery.value = generateQueryString(newVal);
  },
  { deep: true, immediate: true },
);
</script>

<template>
  <el-row :offset="1" :gutter="10" :align="'bottom'" class="flex flex-wrap content-around p-3">
    <el-col class="h-auto">
      <el-row class="p-2" :gutter="10" :justify="'space-between'">
        <p>{{ t('searchAdvanced.title') }}</p>
        <el-button link @click="showHelp = !showHelp" :aria-expanded="showHelp" class="cursor-pointer">
          {{ showHelp ? t('searchAdvanced.hideSearchHelp') : t('searchAdvanced.searchHelp') }}&nbsp;<font-awesome-icon icon="fa fa-circle-question" />
        </el-button>
      </el-row>
      <el-row class="p-2 px-8" :gutter="10" v-if="showHelp">
        <SearchAdvancedHelp />
      </el-row>
      <el-row class="px-2 pb-2" :gutter="10" v-for="(as, index) in localAdvancedSearchLines" :key="index">
        <el-col :xs="24" :sm="24" :md="8" :lg="8" :xl="8" class="h-auto">
          <el-select class="w-full m-2" :placeholder="t('searchAdvanced.selectField')" :default-first-option="true" v-model="as.field"
            @change="as.field === ALL_FIELDS || as.field === '@id' ? as.type = 'phrase' : as.type">
            <el-option v-for="field in advancedSearchFields" :key="field.value" :label="field.label"
              :value="field.value">
            </el-option>
          </el-select>
        </el-col>
        <el-col :xs="24" :sm="24" :md="14" :lg="14" :xl="14" class="h-auto">
          <el-input class="w-full m-2" v-model="as.searchInput" />
        </el-col>
        <el-col :xs="24" :sm="24" :md="1" :lg="1" :xl="1" class="h-auto">
          <el-button v-show="localAdvancedSearchLines.length > 1" class="w-full m-2" type="warning"
            @click="removeLine(index)">
            <font-awesome-icon icon="fa fa-minus" />
          </el-button>
        </el-col>
        <el-col :xs="24" :sm="24" :md="24" :lg="24" :xl="24" class="h-auto">
          <el-select v-if="index < localAdvancedSearchLines.length - 1" class="w-20 m-2 mt-4" v-model="as.operation"
            :default-first-option="true">
            <el-option :label="t('searchAdvanced.operatorAnd')" value="AND" />
            <el-option :label="t('searchAdvanced.operatorOr')" value="OR" />
            <el-option :label="t('searchAdvanced.operatorNot')" value="NOT" />
          </el-select>
        </el-col>
      </el-row>
      <el-row v-if="showQueryString" class="p-2" :gutter="10" :justify="'start'">
        <el-input v-model="advancedSearchQuery" :rows="2" type="textarea" :autosize="true" disabled />
      </el-row>
      <el-row class="p-2 gap-y-2" :gutter="10" :justify="'space-between'" :align="'middle'">
        <el-button-group>
          <el-button @click="addNewLine" class="cursor-pointer">
            <font-awesome-icon icon="fa fa-plus" />&nbsp;{{ t('searchAdvanced.addNewLine') }}
          </el-button>
          <el-button @click="clearSearch" class="cursor-pointer">
            <font-awesome-icon icon="fa fa-rotate-left" />&nbsp;{{ t('common.clear') }}
          </el-button>
        </el-button-group>
        <el-button @click="doAdvancedSearch" type="primary" class="oni-advanced-search-submit cursor-pointer">
          {{ t('common.search') }} &nbsp;<font-awesome-icon icon="fa fa-search" />
        </el-button>
        <el-tooltip class="box-item" effect="light" trigger="hover"
          :content="t('searchAdvanced.queryStringTooltip')"
          placement="top-end">
          <el-button link @click="toggleShowQueryString()" class="cursor-pointer">
            {{ showQueryString ? t('searchAdvanced.hideQuery') : t('searchAdvanced.showQuery') }}&nbsp;
            <font-awesome-icon icon="fa-solid fa-circle-info" />
          </el-button>
        </el-tooltip>
      </el-row>
      <el-row class="p-2 flex-nowrap" :justify="'space-between'" :gutter="10" :align="'middle'">
        <div class="min-w-0 flex-1 pr-2"><slot /></div>
        <el-button link @click="setSearchParams({ advancedSearchEnabled: false })" class="cursor-pointer">
          {{ t('searchAdvanced.switchToBasic') }}
        </el-button>
      </el-row>
    </el-col>
  </el-row>
</template>

<style scoped>
.oni-advanced-search-submit {
  --el-button-text-color: var(--oni-search-icon, var(--el-color-white));
  --el-button-bg-color: var(--oni-search-icon-background, var(--el-color-primary));
  --el-button-border-color: var(--oni-search-icon-background, var(--el-color-primary));
  --el-button-hover-text-color: var(--oni-search-icon-hover, var(--el-color-white));
  --el-button-hover-bg-color: var(--oni-search-icon-background, var(--el-color-primary-light-3));
  --el-button-hover-border-color: var(--oni-search-icon-background, var(--el-color-primary-light-3));
  --el-button-active-text-color: var(--oni-search-icon-hover, var(--el-color-white));
  --el-button-active-bg-color: var(--oni-search-icon-background, var(--el-color-primary-dark-2));
  --el-button-active-border-color: var(--oni-search-icon-background, var(--el-color-primary-dark-2));
}
</style>
