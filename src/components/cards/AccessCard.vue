<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import AccessActions from '@/components/AccessActions.vue';
import TruncateText from '@/components/TruncateText.vue';
import { isContentGranted } from '@/lib/access';
import { joinAll } from '@/lib/tools';
import type { EntityType, RoCrate } from '@/services/api';
import { useAuthStore } from '@/stores/auth';

type Licence = { '@id': string; name?: string[]; description?: string[] };

const { entity, metadata } = defineProps<{
  entity: EntityType;
  metadata?: Pick<RoCrate, 'license' | 'metadataLicense'>;
}>();

const { t } = useI18n();
const { isLoggedIn } = storeToRefs(useAuthStore());

const licenceName = ({ '@id': id, name }: Licence) => {
  const creativeCommons = id.match(/creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)(?:\/([a-z]{2})\b)?/);

  return (
    joinAll(name) ||
    (creativeCommons && ['CC', ...creativeCommons.slice(1)].filter(Boolean).join(' ').toUpperCase()) ||
    t('access.licenceTerms')
  );
};

const describeLicence = (id?: string, references: (Licence | string)[] = []) => {
  const licences = references.map((reference) => (typeof reference === 'string' ? { '@id': reference } : reference));
  const licence =
    licences.find((candidate) => candidate['@id'] === id) ?? licences[0] ?? (id ? { '@id': id } : undefined);

  return (
    licence && {
      name: licenceName(licence),
      url: /^https?:/.test(licence['@id']) ? licence['@id'] : undefined,
      description: joinAll(licence.description, '\n\n'),
    }
  );
};

const parts = computed(() => [
  {
    part: 'metadata' as const,
    title: t('access.metadata'),
    hint: t('access.metadataHint'),
    // The server can refuse Metadata the Record says is open
    isAllowed: entity.access.metadata && !!metadata,
    openLabel: t('access.open'),
    authorizationUrl: entity.access.metadataAuthorizationUrl,
    licenseId: entity.metadataLicenseId,
    licence: describeLicence(entity.metadataLicenseId, metadata?.metadataLicense),
  },
  {
    part: 'content' as const,
    title: t('access.content'),
    hint: t('access.contentHint'),
    isAllowed: entity.access.content,
    openLabel: isContentGranted(entity, isLoggedIn.value) ? t('access.grantedToYou') : t('access.open'),
    authorizationUrl: entity.access.contentAuthorizationUrl,
    licenseId: entity.contentLicenseId,
    licence: describeLicence(entity.contentLicenseId, metadata?.license),
  },
]);

const restrictions = computed(() => parts.value.filter(({ isAllowed }) => !isAllowed));
</script>

<template>
  <section class="oni-sidebar-card @container mx-10 mb-5 border border-gray-200 bg-white shadow-sm">
    <h2 class="px-5 pt-4 pb-3 heading-section font-medium">{{ t('common.access') }}</h2>
    <div class="@2xl:grid @2xl:grid-cols-2">
      <div v-for="{ part, title, hint, isAllowed, openLabel, licence } of parts" :key="part"
        class="flex gap-3 border-t border-gray-200 px-5 py-3">
        <font-awesome-icon :icon="isAllowed ? 'fa-solid fa-lock-open' : 'fa-solid fa-lock'" class="mt-1 w-4 shrink-0"
          :class="isAllowed ? 'oni-access-open text-emerald-700' : 'oni-access-restricted text-amber-700'" />
        <div class="min-w-0 grow">
          <div class="flex justify-between gap-2">
            <span class="font-semibold">{{ title }}</span>
            <span class="text-sm font-medium" :class="isAllowed ? 'oni-access-open text-emerald-700' : 'oni-access-restricted text-amber-700'">
              {{ isAllowed ? openLabel : t('access.restricted') }}
            </span>
          </div>
          <p class="text-sm text-gray-500">{{ hint }}</p>
          <div v-if="licence" class="mt-1 text-sm wrap-break-word text-gray-700">
            <a v-if="licence.url" :href="licence.url" target="_blank" rel="noopener"
              class="underline underline-offset-2 hover:text-black">{{ licence.name }}</a>
            <span v-else>{{ licence.name }}</span>
            <TruncateText v-if="licence.description" :text="licence.description" :lines="3" class="mt-1" />
          </div>
        </div>
      </div>
    </div>
    <div v-if="restrictions.length" class="oni-sidebar-card-footer border-t border-gray-200 bg-gray-50 px-5 py-4">
      <AccessActions :restrictions="restrictions" stretch class="@2xl:w-fit" />
    </div>
  </section>
</template>
