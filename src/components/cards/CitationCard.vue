<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

import { first, htmlToText } from '@/lib/tools';
import type { RoCrate } from '@/services/api';

const { t } = useI18n();

const { metadata } = defineProps<{
  metadata: RoCrate;
}>();

import { ui } from '@/configuration';

const {
  citeData: {
    help: { text: citeDataText },
  },
} = ui;

const dialogVisible = ref(false);

const suggestedCitations = () => (metadata.creditText ?? []).map(htmlToText);

const names = (people: RoCrate['author']) =>
  people
    ?.map((person) => first(person.name))
    .filter(Boolean)
    .join(', ');

const bibliography = () => {
  const contributor = metadata.author?.length
    ? { label: t('citation.author'), value: names(metadata.author) }
    : { label: t('citation.creator'), value: names(metadata.creator) };

  return [
    contributor,
    { label: t('citation.titleField'), value: first(metadata.name) },
    { label: t('citation.date'), value: first(metadata.datePublished) },
    { label: t('citation.publisher'), value: ui.title },
    { label: t('citation.locator'), value: decodeURIComponent(window.location.href) },
    { label: t('citation.identifier'), value: first(metadata.doi) || metadata['@id'] },
    { label: t('citation.accessDate'), value: new Date().toISOString().split('T')[0] },
  ].filter(({ value }) => value);
};
</script>

<template>
  <el-card class="mx-10">
    <h2 class="heading-section font-medium">{{ t('citation.title') }}
      <el-tooltip class="box-item" effect="light" trigger="hover" :content="t('citation.tooltip')" placement="top">
        <font-awesome-icon icon="fa-solid fa-circle-info" class="ml-2 cursor-pointer" size="xs" color="gray" />
      </el-tooltip>
    </h2>

    <hr class="divider divider-gray pt-2" />

    <div v-if="metadata.creditText?.length">
      <p v-for="citation of suggestedCitations()" :key="citation">{{ citation }}</p>
    </div>

    <el-link plain @click="dialogVisible = true" type="primary">
      {{ t('citation.showAllDetails') }}
    </el-link>

    <el-dialog v-model="dialogVisible" :title="t('citation.title')" width="40%" body-class="flex flex-col gap-4">
      <div v-if="metadata.creditText?.length" class="flex flex-col gap-4">
        <h3 class="font-medium">
          {{ t('citation.suggestedCitation') }}
        </h3>
        <p v-for="citation of suggestedCitations()" :key="citation">{{ citation }}</p>
        <hr class="divider divider-gray " />
      </div>

      <h3 class="font-medium">
        {{ t('citation.bibliographicElements') }}
      </h3>

      <div>
        <span v-for="({ label, value }, index) of bibliography()" :key="label">{{ index ? ', ' : '' }}<b>{{ label }}</b> {{ value }}</span>
      </div>

      <hr class="divider divider-gray" />

      <h3 class="font-medium">
        {{ t('citation.furtherInformation') }}
      </h3>

      <p>
        {{ t('citation.formatExplanation') }}
      </p>

      <div class="pt-4" v-html="citeDataText" v-if="citeDataText" />
    </el-dialog>
  </el-card>
</template>
