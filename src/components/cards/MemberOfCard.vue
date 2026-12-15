<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { EntityType } from '@/services/api';

const { t } = useI18n();
const { entity, routePath } = defineProps<{
  entity: EntityType;
  routePath: string;
}>();

const link = computed(() => `/${routePath}?id=${encodeURIComponent(entity.memberOf?.id || '')}`);
const rootLink = computed(() =>
  entity.rootCollection ? `/collection?id=${encodeURIComponent(entity.rootCollection.id)}` : '',
);
</script>

<template>
  <el-card v-if="entity.memberOf" :body-style="{ padding: '0px' }" class="mx-10 mb-5 p-5">
    <h2 class="heading-section font-medium">{{ t('memberOf.title') }}
      <el-tooltip class="box-item" effect="light" trigger="hover" :content="t('memberOf.tooltip')" placement="top">
        <font-awesome-icon icon="fa-solid fa-circle-info" class="ml-2 cursor-pointer" size="xs" color="gray" />
      </el-tooltip>
    </h2>
    <hr class="divider divider-gray pt-2" />
    <ul>
      <li class="font-semibold">
        <template v-if="entity.rootCollection && entity.memberOf?.id !== entity.rootCollection.id">
          <el-link type="primary">
            <router-link :to="rootLink">
              {{ entity.rootCollection.name || entity.rootCollection.id }}
            </router-link>
          </el-link>
          <span>&nbsp;:&nbsp;</span>
        </template>

        <el-link type="primary">
          <router-link :to="link">
            {{ entity.memberOf?.name || entity.memberOf?.id }}
          </router-link>
        </el-link>
      </li>
    </ul>
  </el-card>
</template>
