<script setup lang="ts">
import { ref } from 'vue';
import SplashScreen from '@/components/SplashScreen.vue';
import { footerAssets, ui } from '@/configuration';
import { getBasePathUrl, isAbsoluteUrl } from '@/lib/tools';

const {
  footer: {
    copyright,
    link: { href, text: hrefText },
    images,
  },
  terms,
  privacy,
  splash,
} = ui;

const showSplash = ref(false);

const imageUrl = (src: string) => {
  if (src.startsWith('/src/assets/footer/')) {
    const url = footerAssets[src];
    if (!url) {
      throw new Error(`Footer image is not bundled: ${src}`);
    }

    return url;
  }

  return isAbsoluteUrl(src) ? src : getBasePathUrl(src);
};
</script>

<template>
  <div class="min-h-24 text-center bg-gray-50 grid place-items-center"
    :class="images.length ? 'gap-3 py-4' : 'h-24'">
    <div v-if="images.length" class="flex w-full flex-wrap justify-start gap-4 px-4">
      <a v-for="(image, index) in images" :key="index" :href="image.href">
        <img :src="imageUrl(image.src)" :alt="image.alt"
          class="max-h-12 max-w-36 object-contain" />
      </a>
    </div>
    <el-row>
      <el-col :span="24">
        <span>{{ copyright }}</span>&nbsp;
        <a class="text-gray-600 font-semibold" :href="href">{{ hrefText }}</a>
      </el-col>
    </el-row>
    <el-row>
      <el-col :span="24">
        <div class="flex flex-wrap justify-center gap-x-4 gap-y-2">
          <el-link v-if="terms" class="text-gray-600 font-semibold" underline="never">
            <router-link :to="terms?.href">
              {{ terms?.title }}
            </router-link>
          </el-link>

          <el-link v-if="splash" class="text-gray-600 font-semibold" href="#" @click="showSplash = true"
            underline="never">
            {{ splash.launcher }}
          </el-link>

          <el-link v-if="privacy" class="text-gray-600 font-semibold" :href="privacy?.href" underline="never">
            <router-link :to="privacy?.href">
              {{ privacy?.title }}
            </router-link>
          </el-link>
        </div>
      </el-col>
    </el-row>
  </div>

  <SplashScreen :launch="showSplash" @close="showSplash = false" />
</template>
