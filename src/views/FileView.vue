<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AccessCard from '@/components/cards/AccessCard.vue';
import FileResolve from '@/components/FileResolve.vue';
import MetaField from '@/components/MetaField.vue';
import { useEntityView } from '@/composables/useEntityView';
import { ui } from '@/configuration';
import { getEntityUrl } from '@/lib/tools';
import type { AnnotationRef, ApiService, EntityType, RoCrate } from '@/services/api';

const api = inject<ApiService>('api');
if (!api) {
  throw new Error('API instance not provided');
}

const route = useRoute();

const { name, meta, populate, handleMissingEntity } = useEntityView(ui.file);

type FileRoCrate = RoCrate['hasPart'][number] & Pick<RoCrate, 'license' | 'metadataLicense'>;

const id = computed(() => route.query.id?.toString() ?? '');

const parentTitle = ref<string>();
const parentUrl = ref<string>();
const metadata = ref<FileRoCrate | undefined>();
const entity = ref<EntityType | undefined>();
const annotations = ref<AnnotationRef[]>([]);
const isLoading = ref(true);

const populateData = (md: RoCrate | undefined, e: EntityType) => {
  const file = md as unknown as FileRoCrate | undefined;
  parentTitle.value = e.memberOf?.name || e.memberOf?.id;
  populate(e, md, file?.['@id']);

  if (file?.hasAnnotation) {
    annotations.value = file.hasAnnotation;
  }

  metadata.value = file;
  entity.value = e;
};

const getFileMetadata = async () => {
  if (!id.value) {
    handleMissingEntity();

    return;
  }

  isLoading.value = true;
  parentUrl.value = undefined;
  annotations.value = [];

  try {
    const result = await api.getEntityWithMetadata(id.value);
    if ('error' in result) {
      handleMissingEntity();

      return;
    }

    const { entity: fileEntity, metadata: md } = result;
    populateData(md, fileEntity);

    if (fileEntity.memberOf?.id) {
      try {
        const parentEntity = await api.getEntity(fileEntity.memberOf.id);
        if (!('error' in parentEntity)) {
          parentUrl.value = getEntityUrl(parentEntity.entity);
        }
      } catch {
        // fall back to entity default
      }
    }

    if (!parentUrl.value && fileEntity.memberOf?.id) {
      parentUrl.value = `/entity?id=${encodeURIComponent(fileEntity.memberOf.id)}`;
    }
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

watch(id, getFileMetadata);

getFileMetadata();
</script>

<template>
  <div v-if="isLoading && !entity" v-loading="true" class="min-h-[400px] w-full" />
  <el-row :justify="'center'" class="w-full" v-if="entity">
    <el-col :span="24">
      <div class="container mx-auto">
        <el-row>
          <el-col :xs="24" :sm="15" :md="24" :lg="24" :xl="24">
            <h1 class="relative space-x-3 font-bold p-3 heading-section select-none text-left">
              <router-link v-if="parentUrl" :to="parentUrl"
                class="oni-record-link oni-record-link-hover oni-record-link-visited wrap-break-word no-underline text-blue-600 hover:text-blue-800 visited:text-purple-600">
                <font-awesome-icon icon="fa fa-arrow-left" />
                {{ parentTitle }}
              </router-link>
              >&nbsp;<span>{{ name || id }}</span>
            </h1>
          </el-col>
        </el-row>
        <AccessCard :entity="entity" :metadata="metadata" />
        <template v-if="metadata">
          <el-row>
            <el-col :xs="24" :sm="15" :md="24" :lg="24" :xl="24">
              <ul>
                <li v-for="m of meta">
                  <MetaField :meta="m" />
                </li>
              </ul>
            </el-col>
          </el-row>
          <el-row v-if="entity.access.content">
            <el-col :xs="24" :sm="24" :md="24" :lg="24" :xl="24" class="flex justify-center h-screen overflow-auto">
              <FileResolve :key="entity.id" :entity="entity" :metadata="metadata" :annotations="annotations" />
            </el-col>
          </el-row>
        </template>
      </div>
    </el-col>
  </el-row>
</template>
