<script setup lang="ts">
import { useGtm } from '@gtm-support/vue-gtm';
import { inject, onUpdated, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AccessActions from '@/components/AccessActions.vue';
import { formatFileSize } from '@/lib/tools';
import { type ApiService, type EntityType, type GetZipMetaResponse } from '@/services/api';

const { t } = useI18n();

const {
  id,
  name,
  asTableRow = false,
  access,
} = defineProps<{
  id: string;
  name: string;
  asTableRow: boolean;
  access: EntityType['access'];
}>();

const api = inject<ApiService>('api');
if (!api) {
  throw new Error('API instance not provided');
}

const gtm = useGtm();

const emit = defineEmits(['accessDetails']);

const zip = ref<GetZipMetaResponse>();
const loading = ref(false);

const zipName = `${name || id}.zip`;

const processZip = async () => {
  zip.value = await api.getZipMeta(id);
};

const trackEvent = () => {
  if (zip.value?.status !== 'ok') {
    return;
  }

  gtm?.trackEvent({
    event: 'object-download',
    category: 'object',
    label: 'download-zip',
    value: zip.value.url,
  });
};

const doWork = async () => {
  loading.value = true;
  await processZip();
  loading.value = false;
};

onUpdated(doWork());
doWork();
</script>

<template>
  <!-- TODO: remove this asTableRow -->
  <el-row class="py-2">
    <el-col :xs="32" :sm="asTableRow ? 10 : 32" :md="asTableRow ? 10 : 32" :lg="asTableRow ? 10 : 32"
      :xl="asTableRow ? 10 : 24">
      <p>{{ zipName }}</p>

      <p v-if="zip?.status == 'ok'">
        {{ t('downloads.files') }} {{ zip.numberOfFiles }}, {{ t('common.size') }}: {{ formatFileSize(zip.expandedSize
          || 0) }}
      </p>
    </el-col>

    <el-col :xs="24" :sm="asTableRow ? 4 : 24" :md="asTableRow ? 4 : 24" :lg="asTableRow ? 4 : 24"
      :xl="asTableRow ? 4 : 24">
      <AccessActions v-if="zip?.status === 'noAccess'" small
        :restrictions="[{ part: 'content', authorizationUrl: access.contentAuthorizationUrl }]" />

      <p v-else-if="zip?.status === 'notFound'">
        {{ t('downloads.zipNotFound', { name: zipName }) }}
      </p>
      <p v-else>
        <el-link ref="linkElement" underline="never" type="primary" :href="zip?.url" :download="zipName"
          :onClick="trackEvent">
          <el-button type="primary" circle size="large">
            <el-tooltip class="box-item" effect="light" :content="t('downloads.clickToDownload')" placement="bottom">
              <font-awesome-icon icon="fa-solid fa-download" size="lg" />
            </el-tooltip>
          </el-button>
        </el-link>
      </p>
    </el-col>
  </el-row>
</template>
