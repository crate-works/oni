<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { ui } from '@/configuration';
import { login } from '@/services/auth';
import { useAuthStore } from '@/stores/auth';

type Restriction = { part: 'metadata' | 'content'; authorizationUrl?: string; licenseId?: string };

const {
  restrictions,
  stretch = false,
  small = false,
} = defineProps<{ restrictions: Restriction[]; stretch?: boolean; small?: boolean }>();

const { t } = useI18n();
const { isLoggedIn } = storeToRefs(useAuthStore());

const needsLogin = computed(() => !isLoggedIn.value && ui.login.enabled);

const applications = computed(() => {
  const available = restrictions.filter(({ authorizationUrl }) => authorizationUrl);
  const [one, other] = available;
  const isShared =
    one &&
    other &&
    (one.authorizationUrl === other.authorizationUrl || (!!one.licenseId && one.licenseId === other.licenseId));

  if (isShared) {
    return [{ label: t('access.applyForAccess'), url: one.authorizationUrl }];
  }

  return available.map(({ part, authorizationUrl }) => ({
    label: part === 'metadata' ? t('access.applyForMetadata') : t('access.applyForContent'),
    url: authorizationUrl,
  }));
});

const buttonClass = computed(() => [
  'rounded-md bg-slate-800 text-center font-medium text-white hover:bg-slate-700',
  small ? 'px-3 py-1 text-xs' : 'px-4 py-2 text-sm',
  stretch ? 'grow basis-0 whitespace-nowrap' : '',
]);
</script>

<template>
  <div v-if="needsLogin" class="flex">
    <button type="button" class="cursor-pointer" :class="buttonClass" @click="login()">
      {{ t('auth.signUpOrLogin') }}
    </button>
  </div>
  <div v-else-if="applications.length" class="flex flex-wrap gap-2">
    <a v-for="{ label, url } of applications" :key="label" :href="url" target="_blank" rel="noopener" :class="buttonClass">
      {{ label }}
      <font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" size="xs" class="ml-1" />
    </a>
  </div>
  <p v-else class="text-sm text-gray-600">{{ t('access.contactArchive') }}</p>
</template>
