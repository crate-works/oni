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

const contentHtml = home?.content ?? '';

const capabilitiesStore = useCapabilitiesStore();
const showMap = computed(() => homeEnabled && !!home?.map?.enabled && capabilitiesStore.mapAvailable);

const searchQuery = ref('');

const search = (q: string) => router.push({ path: '/search', query: q ? { q } : {} });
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

        <div class="quick-search max-w-2xl mx-auto flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <el-input v-model="searchQuery" size="large" :placeholder="t('search.placeholder')"
            @keyup.enter="search(searchQuery.trim())" class="w-full sm:flex-1">
            <template #append>
              <el-button @click="search(searchQuery.trim())" type="primary" :aria-label="t('common.search')">
                <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
              </el-button>
            </template>
          </el-input>
          <el-button size="large" @click="search('')">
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
