<script setup lang="ts">
import { ref } from 'vue';
import SplashScreen from '@/components/SplashScreen.vue';
import { ui } from '@/configuration';

const {
  footer: {
    copyright,
    link: { href, text: hrefText },
  },
  terms,
  privacy,
  splash,
} = ui;

const showSplash = ref(false);
</script>

<template>
  <div class="oni-footer h-24 text-center bg-gray-50 grid place-items-center ">
    <el-row>
      <el-col :span="24">
        <span>{{ copyright }}</span>&nbsp;
        <a class="oni-footer-link text-gray-600 font-semibold" :href="href">{{ hrefText }}</a>
      </el-col>
    </el-row>
    <el-row>
      <el-col :span="24" class="flex space-x-4">
        <el-link v-if="terms" class="oni-footer-link text-gray-600 font-semibold" underline="never">
          <router-link :to="terms?.href">
            {{ terms?.title }}
          </router-link>
        </el-link>

        <el-link v-if="splash" class="oni-footer-link text-gray-600 font-semibold" href="#" @click="showSplash = true"
          underline="never">
          {{ splash.launcher }}
        </el-link>

        <el-link v-if="privacy" class="oni-footer-link text-gray-600 font-semibold" :href="privacy?.href" underline="never">
          <router-link :to="privacy?.href">
            {{ privacy?.title }}
          </router-link>
        </el-link>
      </el-col>
    </el-row>
  </div>

  <SplashScreen :launch="showSplash" @close="showSplash = false" />
</template>

<style scoped>
.oni-footer {
  background-color: var(--oni-footer-background, var(--color-gray-50));
  color: var(--oni-footer-text, inherit);
}

a.oni-footer-link:not(.el-link) {
  color: var(--oni-footer-link, var(--oni-footer-text, var(--color-gray-600)));
}

a.oni-footer-link:not(.el-link):hover {
  color: var(--oni-footer-link-hover, var(--oni-footer-link, var(--oni-footer-text, var(--color-gray-600))));
}

.el-link.oni-footer-link {
  --el-link-text-color: var(--oni-footer-link, var(--oni-footer-text, var(--el-text-color-regular)));
  --el-link-hover-text-color: var(--oni-footer-link-hover, var(--oni-footer-link, var(--oni-footer-text, var(--el-color-primary))));
}
</style>
