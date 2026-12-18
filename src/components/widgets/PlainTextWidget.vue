<script setup lang="ts">
import { ref } from 'vue';

const { src, limitText } = defineProps<{
  src: string;
  limitText?: number;
}>();

const content = ref('');

const download = async () => {
  const response = await fetch(src);
  if (!response.ok) {
    return;
  }

  const data = await response.text();

  content.value = limitText ? data.slice(0, limitText) : data;
};

download();
</script>

<template>
  <div class="oni-plain-text whitespace-pre-wrap bg-slate-50">{{ content }}</div>
</template>

<style scoped>
.oni-plain-text {
  background-color: var(--oni-media-text-background, var(--color-slate-50));
  color: var(--oni-media-text-color, inherit);
}
</style>
