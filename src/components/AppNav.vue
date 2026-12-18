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
  topNavLink,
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
  <div class="oni-nav-logo flex flex-col items-center pt-3">
    <a v-if="logoLink" :href="logoLink" class="max-w-full" :style="{ height: navHeight }">
      <img class="oni-logo-image h-full max-w-full object-contain py-2" :src="logoSrc" :alt="shortTitle || 'Oni'" />
    </a>
    <RouterLink v-else :to="topNavHome" class="max-w-full" :style="{ height: navHeight }">
      <img class="oni-logo-image h-full max-w-full object-contain py-2" :src="logoSrc" :alt="shortTitle || 'Oni'" />
    </RouterLink>
    <p v-if="logoTitle" class="pb-2 text-center" :class="logoTitleClass" :style="{ fontSize: logoTitleSize }">
      {{ logoTitle }}
    </p>
  </div>
  <el-menu id="top_menu" mode="horizontal" :ellipsis="showEllipsis" :default-active="route.name" :router="true">
    <el-menu-item v-if="topNavLink?.href.startsWith('/')" key="top-nav-link" :index="topNavLink.href">
      {{ topNavLink.label }}
    </el-menu-item>
    <el-menu-item v-else-if="topNavLink" key="top-nav-link-external" index="top-nav-link" class="top-nav-link">
      <a :href="topNavLink.href" @click.stop>{{ topNavLink.label }}</a>
    </el-menu-item>

    <el-menu-item key="home" index="home" :route="topNavHome">
      <span>{{ t('nav.home') }}</span>
    </el-menu-item>

    <div key="spacer" class="flex-auto" />

    <el-menu-item v-for="topNavItem of topNavItems" :key="topNavItem.route" :index="topNavItem.route">
      {{ topNavItem.display }}
    </el-menu-item>

    <div v-if="isLoginEnabled" key="user" class="flex items-center"><NavUser /></div>

    <el-sub-menu key="help" index="help-sub">
      <template #title>{{ t('nav.help') }}</template>

      <el-menu-item index="about" route="/about">{{ t('nav.about') }}</el-menu-item>

      <li v-for="helpLink of subHelpLinks" :key="helpLink.href" class="el-menu-item">
        <a class="w-full block" :href="helpLink.href" :target="helpLink.target">{{ helpLink.name }}</a>
      </li>
    </el-sub-menu>

    <LanguageSwitcher v-if="showLanguageSwitcher" key="language" />
  </el-menu>
</template>

<style>
.oni-nav-logo {
  background-color: var(--oni-nav-logo-background, var(--color-white, #fff));
}

.oni-logo-image {
  filter: var(--oni-logo-filter, none);
}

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

/* The anchor fills the item so every click is a real navigation, not a router push. */
#top_menu > .top-nav-link {
  padding: 0;
}

#top_menu > .top-nav-link a {
  padding: 0.25rem var(--el-menu-base-level-padding, 20px);
  color: inherit;
  text-decoration: none;
}
</style>
