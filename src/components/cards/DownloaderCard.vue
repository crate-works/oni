<script setup lang="ts">
import { useGtm } from '@gtm-support/vue-gtm';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { getEntityTypeName } from '@/lib/tools';
import type { EntityType } from '@/services/api';

const { entity, downloaderUrl } = defineProps<{
  entity: EntityType;
  downloaderUrl: string;
}>();

const { t } = useI18n();
const gtm = useGtm();

const href = computed(() => {
  const url = new URL(downloaderUrl);
  url.search = `id=${encodeURIComponent(entity.id)}`;

  return url.toString();
});

const linkText = computed(() =>
  getEntityTypeName(entity.entityType) === 'collection' ? t('downloader.collectionLink') : t('downloader.objectLink'),
);

const trackClick = () => {
  gtm?.trackEvent({
    event: 'downloader-link',
    category: 'downloads',
    label: 'downloader-link',
    value: entity.id,
  });
};
</script>

<template>
  <el-card :body-style="{ padding: '0px' }" class="mx-10 p-5">
    <h2 class="heading-section font-medium">{{ t('downloader.title') }}</h2>
    <hr class="divider divider-gray pt-2" />
    <el-link underline="always" type="primary" :href="href" @click="trackClick">
      {{ linkText }}
    </el-link>
    <p class="mt-2">{{ t('downloader.note') }}</p>
  </el-card>
</template>
