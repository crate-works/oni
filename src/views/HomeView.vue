<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import HomeMap from '@/components/HomeMap.vue';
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

const searchPlaceholder = t('search.placeholder');
const contentHtml = home?.content ?? '';

const capabilitiesStore = useCapabilitiesStore();
const showMap = computed(() => homeEnabled && !!home?.map?.enabled && capabilitiesStore.mapAvailable);

const searchQuery = ref('');

const handleSearch = () => {
  if (searchQuery.value.trim()) {
    router.push({ path: '/search', query: { q: searchQuery.value } });
  } else {
    router.push({ path: '/search' });
  }
};
</script>

<template>
  <div class="home-view">
    <section class="hero-section flex flex-col items-center px-8 pt-8 pb-6" :class="backgroundClass"
      :style="backgroundImage ? `background-image: url(${backgroundImage}); background-size: cover; background-position: center;` : ''">
      <div class="text-center max-w-4xl mx-auto">
        <h1 class="text-4xl md:text-5xl font-bold mb-4">{{ heroTitle }}</h1>
        <p v-if="heroSubtitle" class="text-xl md:text-2xl mb-6 text-gray-600">
          {{ heroSubtitle }}
        </p>

        <div class="quick-search max-w-2xl mx-auto">
          <el-input v-model="searchQuery" size="large" :placeholder="searchPlaceholder" @keyup.enter="handleSearch"
            class="w-full">
            <template #append>
              <el-button @click="handleSearch" type="primary">
                <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
              </el-button>
            </template>
          </el-input>
        </div>
      </div>
    </section>

    <HomeMap v-if="showMap" />

    <section v-if="contentHtml" class="content-section max-w-3xl mx-auto px-8 py-6 text-center" v-html="contentHtml"></section>
  </div>
</template>
