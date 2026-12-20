<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import HomeMap from '@/components/HomeMap.vue';
import SearchBar from '@/components/SearchBar.vue';
import { ui } from '@/configuration';
import { useCapabilitiesStore } from '@/stores/capabilities';

const { t } = useI18n();
const router = useRouter();

const { home, shortTitle, topNavItems } = ui;

const homeEnabled = home?.enabled ?? false;
if (!homeEnabled) {
  const defaultRoute = topNavItems?.[0]?.route ?? '/search';
  router.replace(defaultRoute.startsWith('/') ? defaultRoute : `/${defaultRoute}`);
}

const heroTitle = home?.hero?.title ?? `Welcome to ${shortTitle || 'Oni'}`;
const heroSubtitle = home?.hero?.subtitle ?? '';
const backgroundImage = home?.hero?.backgroundImage
  ? new URL(`../assets/${home.hero.backgroundImage}`, import.meta.url).href
  : undefined;
const backgroundClass = home?.hero?.backgroundClass ?? 'bg-gray-100';

const contentHtml = home?.content ?? '';

const capabilitiesStore = useCapabilitiesStore();
const showMap = computed(() => homeEnabled && !!home?.map?.enabled && capabilitiesStore.mapAvailable);

const searchQuery = ref('');

const search = (q: string) => router.push({ path: '/search', query: q ? { q } : {} });
</script>

<template>
  <div class="home-view">
    <section class="oni-home-hero hero-section flex flex-col items-center px-8 pt-8 pb-6" :class="backgroundClass"
      :style="backgroundImage ? `background-image: url(${backgroundImage}); background-size: cover; background-position: center;` : ''">
      <div class="text-center max-w-4xl mx-auto">
        <h1 class="text-4xl md:text-5xl font-bold mb-4">{{ heroTitle }}</h1>
        <p v-if="heroSubtitle" class="text-xl md:text-2xl mb-6 text-gray-600">
          {{ heroSubtitle }}
        </p>

        <div class="quick-search max-w-2xl mx-auto flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <SearchBar class="w-full min-w-0 sm:flex-1" :searchInput="searchQuery" :showAdvanced="false" :showClear="false"
            @update-search-input="searchQuery = $event" @do-search="search(searchQuery.trim())" />
          <el-button size="large" class="oni-home-browse" @click="search('')">
            <font-awesome-icon icon="fa-solid fa-list" class="mr-2" />
            {{ t('home.browse') }}
          </el-button>
        </div>
      </div>
    </section>

    <HomeMap v-if="showMap" />

    <section v-if="contentHtml" class="content-section max-w-3xl mx-auto px-8 py-6 text-center" v-html="contentHtml"></section>
  </div>
</template>

<style scoped>
.oni-home-browse {
  --el-button-bg-color: var(--oni-home-browse-background, var(--el-fill-color-blank));
  --el-button-text-color: var(--oni-home-browse-text, var(--el-text-color-regular));
  --el-button-border-color: var(--oni-home-browse-background, var(--el-border-color));
  --el-button-hover-bg-color: var(--oni-home-browse-hover-background, var(--el-color-primary-light-9));
  --el-button-hover-text-color: var(--oni-home-browse-hover-text, var(--el-color-primary));
  --el-button-hover-border-color: var(--oni-home-browse-hover-background, var(--el-color-primary-light-7));
  --el-button-active-bg-color: var(--oni-home-browse-hover-background, var(--el-color-primary-light-9));
  --el-button-active-text-color: var(--oni-home-browse-hover-text, var(--el-color-primary));
  --el-button-active-border-color: var(--oni-home-browse-hover-background, var(--el-color-primary));
  height: 3.5rem;
}
</style>
