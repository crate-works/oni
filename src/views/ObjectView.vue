<script setup lang="ts">
import { useGtm } from '@gtm-support/vue-gtm';
import { injectHead } from '@unhead/vue';
import { computed, inject, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AccessCard from '@/components/cards/AccessCard.vue';
import CitationCard from '@/components/cards/CitationCard.vue';
import CollectionObjectsCard from '@/components/cards/CollectionObjectsCard.vue';
import DownloaderCard from '@/components/cards/DownloaderCard.vue';
import ManagementCard from '@/components/cards/ManagementCard.vue';
import MemberOfCard from '@/components/cards/MemberOfCard.vue';
import RetrieveDataMetadata from '@/components/cards/RetrieveDataMetadata.vue';
import TakedownCard from '@/components/cards/TakedownCard.vue';
import MetaField from '@/components/MetaField.vue';
import MediaTypeIcons from '@/components/widgets/MediaTypeIcons.vue';
import MemberOfLink from '@/components/widgets/MemberOfLink.vue';
import { useEntityView } from '@/composables/useEntityView';
import { ui } from '@/configuration';
import { fetchAllPages } from '@/lib/fetch-all-pages';
import { formatFileSize, joinAll } from '@/lib/tools';
import type { ApiService, EntityType, FileType, RoCrate } from '@/services/api';
import { useAuthStore } from '@/stores/auth';

const { t } = useI18n();
const { object: config } = ui;

const api = inject<ApiService>('api');
if (!api) {
  throw new Error('API instance not provided');
}

const authStore = useAuthStore();
const route = useRoute();
const head = injectHead();
const gtm = useGtm();

const { name, meta, populate, handleMissingEntity } = useEntityView(config, head);

const files = ref<FileType[]>([]);
const mediaTypes = computed(() => files.value.map((f) => f.mediaType));
const isLoading = ref(false);
const metadata = ref<RoCrate | undefined>();
const entity = ref<EntityType | undefined>();

const fetchFiles = async (id: string) => {
  files.value = await fetchAllPages(async (request) => {
    const page = await api.getFiles({ memberOf: id, ...request });

    return 'error' in page ? { total: 0, items: [] } : { total: page.total, items: page.files };
  });
};

const fetchdata = async () => {
  const id = route.query.id?.toString();
  if (!id) {
    handleMissingEntity();

    return;
  }

  isLoading.value = true;

  try {
    const result = await api.getEntityWithMetadata(id);
    if ('error' in result) {
      handleMissingEntity();

      return;
    }

    gtm?.trackEvent({
      event: '/object',
      category: 'object',
      label: 'loaded-object',
      value: id,
    });

    metadata.value = result.metadata;
    entity.value = result.entity;
    populate(result.entity, result.metadata);

    await fetchFiles(id);
  } catch (e) {
    // 'Not authorised' from the API's 401-retry path triggers a login redirect;
    // swallow it so the (about-to-unload) view doesn't surface an uncaught rejection.
    if (!(e instanceof Error && e.message === 'Not authorised')) {
      throw e;
    }
  } finally {
    isLoading.value = false;
  }
};

watch(() => route.query.id, fetchdata);

fetchdata();
</script>

<template>
  <div v-if="isLoading && !entity" v-loading="true" class="min-h-[400px] w-full" />
  <div v-if="entity" class="px-10 pt-10 pb-7 bg-white">
    <el-row :align="'middle'" class="mb-2">
      <h1 class="heading-page font-medium">
        <MemberOfLink :entity="entity" />
        {{ name }}
      </h1>
    </el-row>
    <hr class="divider divider-gray pt-2" />
  </div>

  <el-row :justify="'center'" v-if="entity" class="m-5 px-10" v-loading="isLoading">
    <el-col :xs="24" :sm="24" :md="24" :lg="16" :xl="16">
      <el-row>
        <el-col v-for="m of meta">
          <MetaField :meta="m" />
        </el-col>
      </el-row>

      <div v-if="files.length" class="mt-4 pt-3 border-0 border-t-2 border-solid border-red-700">
        <h2 class="heading-section tracking-tight">
          {{ t('object.files') }} {{ files.length }}
          <MediaTypeIcons :mediaTypes="mediaTypes" />
        </h2>
      </div>

      <el-row class="px-5 pb-5 pt-3">
        <el-col :span="24">
          <el-table :data="files" stripe style="width: 100%" class="files-table">
            <el-table-column prop="filename" :label="t('object.filename')" min-width="200">
            </el-table-column>

            <el-table-column prop="size" :label="t('common.size')" width="120">
              <template #default="scope">
                {{ formatFileSize(scope.row.size) }}
              </template>
            </el-table-column>

            <el-table-column prop="mediaType" :label="t('object.mediaType')" min-width="180">
            </el-table-column>

            <el-table-column :label="t('common.actions')" width="120">
              <template #default="scope">
                <router-link :to="`/file?id=${encodeURIComponent(scope.row.id)}`">
                  <el-button type="primary" size="small" :disabled="!scope.row.access.metadata">
                    {{ t('common.view') }}
                  </el-button>
                </router-link>
              </template>
            </el-table-column>
          </el-table>
        </el-col>
      </el-row>
    </el-col>

    <el-col :xs="24" :sm="24" :md="24" :lg="8" :xl="8">
      <el-row v-if="ui.management" :gutter="20" class="pb-5">
        <el-col>
          <ManagementCard :entity="entity" />
        </el-col>
      </el-row>

      <AccessCard :entity="entity" :metadata="metadata" />

      <el-row v-if="ui.downloader" :gutter="20" class="pb-5">
        <el-col>
          <DownloaderCard :entity="entity" :downloaderUrl="ui.downloader.url" />
        </el-col>
      </el-row>

      <el-row v-if="metadata" :gutter="20" class="pb-5">
        <el-col>
          <el-card :body-style="{ padding: '0px' }" class="mx-10 p-5">
            <h2 class="heading-section font-medium">{{ t('object.retrieveMetadata') }}
              <el-tooltip class="box-item" effect="light" trigger="hover"
                :content="t('metadata.retrieveMetadataTooltip')" placement="top">
                <font-awesome-icon icon="fa-solid fa-circle-info" class="ml-2 cursor-pointer" size="xs" color="gray" />
              </el-tooltip>
            </h2>
            <hr class="divider divider-gray pt-2" />
            <RetrieveDataMetadata :id="String(route.query.id ?? '')" :identifier="metadata.identifier" />
            <template v-if="metadata.metadataLicense?.length">
              <hr class="divider divider-gray mt-4 pb-2" />
              <p class="font-medium">
                {{ t('object.metadataLicensedAs') }}
                <el-link underline="always" type="primary" :href="metadata.metadataLicense[0]['@id']" target="_blank"
                  class="mx-1">
                  {{ joinAll(metadata.metadataLicense[0].name) || metadata.metadataLicense[0]['@id'] }}
                </el-link>
              </p>
            </template>
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="20" class="pb-5" v-if="metadata">
        <el-col>
          <CitationCard :metadata="metadata" />
        </el-col>
      </el-row>

      <el-row :gutter="20" class="pb-5">
        <el-col v-if="entity">
          <MemberOfCard routePath="collection" :entity="entity" />
        </el-col>
      </el-row>

      <el-row v-if="entity.memberOf">
        <el-col>
          <CollectionObjectsCard :key="`${entity.memberOf.id} ${authStore.user?.email}`" :collectionId="entity.memberOf.id" :currentId="entity.id" />
        </el-col>
      </el-row>

      <el-row :gutter="20" class="pb-5">
        <el-col>
          <TakedownCard />
        </el-col>
      </el-row>
    </el-col>
  </el-row>

</template>

<style scoped>
/* Match the file list font size to the page's body text (Element Plus
   defaults el-table to 14px, smaller than the surrounding metadata). */
.files-table :deep(.cell) {
  font-size: 1rem;
}
</style>
