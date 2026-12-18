<script setup lang="ts">
import { useI18n } from 'vue-i18n';

type Option = { label: string; field: string; values: string[] };

const { t } = useI18n();

defineProps<{
  options: Option[];
  showAll: boolean;
  restricted: boolean;
  unavailable: boolean;
  isSelected: (option: Option) => boolean;
  isPartial: (option: Option) => boolean;
  isDisabled: (option: Option) => boolean;
}>();

const emit = defineEmits<{ selectAll: [event: Event]; toggle: [option: Option] }>();
</script>

<template>
  <div>
    <div role="group" :aria-label="t('search.typeFilter')" class="flex flex-wrap justify-start gap-x-4 gap-y-1 text-sm font-medium">
      <label class="inline-flex items-center gap-1 cursor-pointer">
        <input type="checkbox" value="all-types" :checked="showAll" @change="emit('selectAll', $event)" />
        {{ t('search.showAll') }}
      </label>
      <label v-for="(option, index) in options" :key="index" class="inline-flex items-center gap-1">
        <input type="checkbox" :value="option.label" :checked="isSelected(option)" :indeterminate="isPartial(option)"
          :disabled="isDisabled(option)" @change="emit('toggle', option)" />
        {{ option.label }}
      </label>
    </div>
    <p v-if="restricted" class="text-sm text-gray-600">{{ t('search.typeFieldsRestricted') }}</p>
    <p v-if="unavailable" role="alert" class="text-sm text-red-700">
      {{ t('search.typeFiltersUnavailable') }}
    </p>
  </div>
</template>
