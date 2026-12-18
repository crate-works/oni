<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { isContentGranted } from '@/lib/access';
import type { EntityType } from '@/services/api';
import { useAuthStore } from '@/stores/auth';

const { entity } = defineProps<{ entity: EntityType }>();

const { t } = useI18n();
const { isLoggedIn } = storeToRefs(useAuthStore());

const verdict = computed(() => {
  const { metadata, content } = entity.access;

  if (metadata && content) {
    return {
      title: isContentGranted(entity, isLoggedIn.value) ? t('access.accessGranted') : t('access.openAccess'),
      detail: t('access.metadataAndContent'),
      border: 'oni-access-open-border border-emerald-600',
    };
  }

  const border = 'oni-access-restricted-border border-amber-500';
  if (metadata) {
    return { title: t('access.contentRestricted'), detail: t('access.metadataOpen'), border };
  }
  if (content) {
    return { title: t('access.metadataRestricted'), detail: t('access.contentOpen'), border };
  }

  return { title: t('access.restricted'), detail: t('access.metadataAndContent'), border };
});
</script>

<template>
  <div class="my-3 ml-auto w-full max-w-52 border-l-4 py-1 pl-4 text-sm" :class="verdict.border">
    <p class="text-base font-semibold text-gray-900">{{ verdict.title }}</p>
    <p class="text-gray-500">{{ verdict.detail }}</p>
    <slot />
  </div>
</template>
