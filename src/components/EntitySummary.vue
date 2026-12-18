<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import TruncatedList from '@/components/TruncatedList.vue';
import AccessVerdict from '@/components/widgets/AccessVerdict.vue';
import CommunicationModeIcon from '@/components/widgets/CommunicationModeIcon.vue';
import HighlightedText from '@/components/widgets/HighlightedText.vue';
import MediaTypeIcons from '@/components/widgets/MediaTypeIcons.vue';
import { ui } from '@/configuration';
import { getEntityTypeLabel, getEntityUrl } from '@/lib/tools';
import { segmentRows } from '@/segments';
import type { EntityType } from '@/services/api';

const { t } = useI18n();
const { entity } = defineProps<{ entity: EntityType }>();

// TODO: Rename this
const { searchDetails = [] } = ui.search || {};

const VISIBLE_SEGMENTS = 2;

const segments = computed(() => segmentRows(entity.id, entity.searchExtra?.segments ?? []));
const segmentsExpanded = ref(false);
const visibleSegments = computed(() =>
  segmentsExpanded.value ? segments.value : segments.value.slice(0, VISIBLE_SEGMENTS),
);
const hiddenSegmentCount = computed(() => segments.value.length - VISIBLE_SEGMENTS);
</script>

<template>
  <div><!-- Wrapping an empty div because of multiple roots with v-for-->
    <el-row>
      <el-col :xs="24" :sm="15" :md="15" :lg="17" :xl="19" :span="20">
        <el-row v-if="entity.identifiers?.shortIdentifier" :align="'middle'">
          <p class="oni-record-subtle text-sm text-gray-500">{{ entity.identifiers.shortIdentifier }}</p>
        </el-row>
        <el-row :align="'middle'">
          <h3 class="heading-item font-medium">
            <router-link :to="getEntityUrl(entity)"
              class="oni-record-link oni-record-link-hover oni-record-link-visited text-blue-600 hover:text-blue-800 visited:text-purple-600 wrap-break-word">
              {{ entity.name || entity.id }}
            </router-link>
          </h3>
        </el-row>

        <div class="text-sm">
          <el-row :align="'middle'">
            <p class="oni-record-secondary font-normal text-gray-700">
              {{ t('entity.type') }}
              <span class="m-2">{{ getEntityTypeLabel(entity.entityType, t) }}</span>
            </p>
          </el-row>

          <template v-for="special of searchDetails">
            <el-row v-if="entity[special.field as keyof EntityType]">
              <p class="oni-record-secondary font-normal text-gray-700">
                {{ special.label }}:&nbsp;
              </p>
              <TruncatedList :items="entity[special.field as keyof EntityType] as string[]" />
            </el-row>
          </template>

          <el-row align="middle" v-if="entity.memberOf">
            <p class="oni-record-secondary font-normal text-gray-700">
              {{ t('entity.memberOf') }}&nbsp;
            </p>
            <router-link class="oni-record-secondary m-2 text-gray-700 underline"
              :to="'/collection?id=' + encodeURIComponent(entity.memberOf.id)">
              {{ entity.memberOf.name || entity.memberOf.id }}
            </router-link>
          </el-row>

          <el-row align="middle"
            v-if="entity.rootCollection && entity.rootCollection?.id !== entity.memberOf?.id && entity.rootCollection?.id !== entity.id"
            class="pt-2">
            <p class="oni-record-secondary font-normal text-gray-700">
              {{ t('entity.in') }}&nbsp;
            </p>
            <router-link :to="'/collection?id=' + encodeURIComponent(entity.rootCollection.id)">
              <el-button>{{ entity.rootCollection.name || entity.rootCollection.id }}</el-button>
            </router-link>
          </el-row>

          <el-row align="middle">
            <p class="oni-record-secondary font-normal text-gray-700">
              ID: &nbsp;
            </p>
            <p class="oni-record-secondary font-normal text-gray-700">
              {{ entity.id }}
            </p>
          </el-row>
        </div>

        <el-row class="py-4 pr-4" v-if="entity.description">
          <p class="line-clamp-3">{{ entity.description }}</p>
        </el-row>

        <el-row class="gap-2 flex text-sm">
          <span class="after:content-[','] last:after:content-none" v-if="entity.counts.collections">
            {{ t('entity.collections') }} {{ entity.counts.collections }}
          </span>
          <span class="after:content-[','] last:after:content-none" v-if="entity.counts.objects">
            {{ t('entity.objects') }} {{ entity.counts.objects }}
          </span>
          <span class="after:content-[','] last:after:content-none" v-if="entity.counts.files">
            {{ t('entity.files') }} {{ entity.counts.files }}
          </span>
        </el-row>

        <el-row align="middle" v-if="segments.length">
          <ul class="w-full min-w-0">
            <li v-for="(segment, index) of visibleSegments" :key="index" class="p-1">
              <component :is="segment.url ? RouterLink : 'div'" v-bind="segment.url ? { to: segment.url } : {}"
                class="flex items-center gap-2 min-w-0" :class="segment.url ? 'group' : ''">
                <span v-if="segment.label"
                  class="oni-record-badge inline-flex items-center gap-1 shrink-0 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
                  :class="segment.url ? 'oni-record-badge-hover group-hover:bg-gray-200' : ''">
                  {{ segment.label }}
                  <template v-if="segment.tier">
                    <span>·</span>
                    <span class="max-w-[20ch] truncate" :title="segment.tier">{{ segment.tier }}</span>
                  </template>
                </span>
                <HighlightedText v-if="segment.highlight" :fragment="segment.highlight" class="line-clamp-1 min-w-0"
                  :class="segment.url ? 'group-hover:underline' : ''" />
              </component>
            </li>
            <li v-if="!segmentsExpanded && hiddenSegmentCount > 0" class="p-1">
              <el-button link type="primary" size="small" @click="segmentsExpanded = true">
                {{ t('entity.moreMatches', { n: hiddenSegmentCount }) }}
              </el-button>
            </li>
          </ul>
        </el-row>

        <el-row align="middle" v-else-if="entity.searchExtra?.highlight">
          <ul>
            <li v-for="hl of Object.values(entity.searchExtra.highlight || {}).flat()" class="p-2">
              <HighlightedText :fragment="hl" />
            </li>
          </ul>
        </el-row>

      </el-col>

      <el-col :xs="24" :sm="9" :md="9" :lg="7" :xl="5" :span="4" :offset="0">
        <AccessVerdict :entity="entity">
          <div class="-ml-2 mt-1 flex flex-wrap items-center text-[10px]">
            <CommunicationModeIcon v-for="communicationMode of entity.communicationMode" :communication-mode="communicationMode" />
            <MediaTypeIcons :mediaTypes="entity.mediaType" />
          </div>
        </AccessVerdict>
      </el-col>
    </el-row>
    <hr class="divide-y divide-gray-500" />
  </div>
</template>
