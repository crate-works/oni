<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import logo from '@/assets/logo.svg';
import LanguageSwitcher from '@/components/LanguageSwitcher.vue';
import NavUser from '@/components/NavUser.vue';
import { ui } from '@/configuration';
import { useI18nStore } from '@/stores/i18n';

const { t } = useI18n();
const route = useRoute();
const i18nStore = useI18nStore();

const {
  login: { enabled: isLoginEnabled },
  shortTitle = 'Oni',
  logoFilename,
  logoLink,
  logoTitle,
  logoTitleClass,
  logoTitleSize,
  navHeight = '50px',
  topNavHome = '/',
  topNavItems = [],
  secondaryNavLink,
  subHelpLinks,
  showEllipsis = false,
} = ui;

const logoSrc = logoFilename || logo;

// Show language switcher only if more than one locale is available
const showLanguageSwitcher = computed(() => {
  return i18nStore.availableLocales.length > 1;
});
</script>

<template>
  <div class="flex flex-col items-center bg-white pt-3">
    <a v-if="logoLink" :href="logoLink" class="max-w-full" :style="{ height: navHeight }">
      <img class="h-full max-w-full object-contain py-2" :src="logoSrc" :alt="shortTitle || 'Oni'" />
    </a>
    <RouterLink v-else :to="topNavHome" class="max-w-full" :style="{ height: navHeight }">
      <img class="h-full max-w-full object-contain py-2" :src="logoSrc" :alt="shortTitle || 'Oni'" />
    </RouterLink>
    <p v-if="logoTitle" class="pb-2 text-center" :class="logoTitleClass" :style="{ fontSize: logoTitleSize }">
      {{ logoTitle }}
    </p>
  </div>
  <el-menu id="top_menu" mode="horizontal" :ellipsis="showEllipsis" :default-active="route.name" :router="true">
    <el-menu-item index="home" :route="topNavHome">
      <span>{{ t('nav.home') }}</span>
    </el-menu-item>

    <div class="flex-auto" />

    <el-menu-item v-for="topNavItem of topNavItems" :key="topNavItem.route" :index="topNavItem.route">
      {{ topNavItem.display }}
    </el-menu-item>

    <NavUser v-if="isLoginEnabled" />

    <el-sub-menu index="help-sub">
      <template #title>{{ t('nav.help') }}</template>

      <el-menu-item index="about" route="/about">{{ t('nav.about') }}</el-menu-item>

      <li v-for="helpLink of subHelpLinks" :key="helpLink.href" class="el-menu-item">
        <a class="w-full block" :href="helpLink.href" :target="helpLink.target">{{ helpLink.name }}</a>
      </li>
    </el-sub-menu>

    <LanguageSwitcher v-if="showLanguageSwitcher" />
  </el-menu>
  <div class="min-h-8 bg-gray-200 px-5 py-1 text-gray-800">
    <template v-if="secondaryNavLink">
      <RouterLink v-if="secondaryNavLink.href.startsWith('/')" :to="secondaryNavLink.href"
        class="hover:text-gray-600">
        {{ secondaryNavLink.label }}
      </RouterLink>
      <a v-else :href="secondaryNavLink.href" class="hover:text-gray-600">{{ secondaryNavLink.label }}</a>
    </template>
  </div>
</template>

<style>
#top_menu {
  height: auto;
}

#top_menu > .el-menu-item,
#top_menu > .el-sub-menu > .el-sub-menu__title {
  height: auto;
  line-height: normal;
  padding-block: 0.25rem;
}

.el-menu-item a {
  display: block;
}
</style>
