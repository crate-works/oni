<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import MemberTable from '@/components/MemberTable.vue';
import { usePagination } from '@/composables/usePagination';
import { ui } from '@/configuration';
import { getEntityUrl } from '@/lib/tools';
import type { ApiService, EntityType } from '@/services/api';
import { useCollectionObjectsStore } from '@/stores/collectionObjects';

const { collectionId, currentId } = defineProps<{
  collectionId: string;
  currentId: string;
}>();

const api = inject<ApiService>('api');
if (!api) {
  throw new Error('API instance not provided');
}

const { t } = useI18n();
const store = useCollectionObjectsStore();

const objects = shallowRef<EntityType[]>();
const hasFailed = ref(false);

const total = computed(() => objects.value?.length ?? 0);
const currentIndex = computed(() => objects.value?.findIndex(({ id }) => id === currentId) ?? -1);
const previousObject = computed(() => objects.value?.[currentIndex.value - 1]);
const nextObject = computed(() => (currentIndex.value >= 0 ? objects.value?.[currentIndex.value + 1] : undefined));

const { currentPage, pageSize, pageItems } = usePagination(() => objects.value ?? []);

const showCurrent = () => {
  currentPage.value = Math.floor(Math.max(currentIndex.value, 0) / pageSize.value) + 1;
};

const load = async () => {
  hasFailed.value = false;

  try {
    objects.value = await store.load(api, collectionId, currentId);
    showCurrent();
  } catch (e) {
    objects.value = undefined;
    hasFailed.value = true;
    console.warn(`Could not load the objects in ${collectionId}`, e);
  }
};

const isNearViewport = ref(false);
watch([isNearViewport, () => currentId], () => {
  if (isNearViewport.value) {
    load();
  }
});

const headingElement = useTemplateRef('heading');
const observer = new IntersectionObserver(
  (entries) => {
    if (entries.some(({ isIntersecting }) => isIntersecting)) {
      observer.disconnect();
      isNearViewport.value = true;
    }
  },
  { rootMargin: '300px' },
);
onMounted(() => headingElement.value && observer.observe(headingElement.value));
onBeforeUnmount(() => observer.disconnect());
</script>

<template>
  <el-card v-if="!objects || total" :body-style="{ padding: '0px' }" class="mx-10 p-5">
    <h2 ref="heading" class="heading-section font-medium">
      {{ t('object.otherObjectsInCollection') }}<template v-if="objects"> ({{ total }})</template>
    </h2>
    <hr class="divider divider-gray pt-2" />
    <p v-if="hasFailed" class="mt-4">{{ t('object.otherObjectsFailed') }}</p>
    <div v-else-if="!objects" v-loading="true" class="min-h-32" />
    <template v-else>
      <div v-if="total > 1" class="flex justify-between items-center mt-4">
        <router-link v-if="previousObject" :to="getEntityUrl(previousObject)">
          <el-button size="small">{{ t('common.previous') }}</el-button>
        </router-link>
        <span v-else />
        <router-link v-if="nextObject" :to="getEntityUrl(nextObject)">
          <el-button size="small">{{ t('common.next') }}</el-button>
        </router-link>
        <span v-else />
      </div>
      <MemberTable class="mt-4" :items="pageItems" :currentId="currentId" />
      <el-pagination v-if="total > pageSize" class="mt-4" background layout="sizes, prev, pager, next"
        :total="total" :page-sizes="ui.pagination.pageSizes" v-model:page-size="pageSize"
        v-model:current-page="currentPage" />
    </template>
  </el-card>
</template>
