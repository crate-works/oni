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
  navHeight = '50px',
  topNavHome = '/',
  topNavItems = [],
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
  <el-menu id="top_menu" mode="horizontal" :ellipsis="showEllipsis" :default-active="route.name" :router="true"
    :style="{ height: navHeight }">
    <template v-if="logoLink">
      <a :href="logoLink" class="flex items-center px-5" :style="{ height: navHeight }">
        <img class="h-full object-cover py-2" :src="logoSrc" :alt="shortTitle || 'Oni'" />
      </a>
      <el-menu-item index="home" :route="topNavHome">
        <span>{{ t('nav.home') }}</span>
      </el-menu-item>
    </template>
    <el-menu-item v-else index="home" :route="topNavHome" class="gap-8">
      <img class="h-full object-cover py-2" :src="logoSrc" :alt="shortTitle || 'Oni'" />
      <span class="hidden md:inline">{{ t('nav.home') }}</span>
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
</template>

<style>
.el-menu-item a {
  display: block;
}
</style>
