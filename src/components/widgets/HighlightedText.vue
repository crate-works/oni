<script setup lang="ts">
import { computed } from 'vue';

import { highlightParts } from '@/lib/tools';

const { fragment } = defineProps<{ fragment: string }>();

const parts = computed(() => highlightParts(fragment));
</script>

<template>
  <span>...<template v-for="({ text, tag }, index) of parts" :key="index"><component :is="tag" v-if="tag" :class="{ 'font-bold': tag === 'mark' }">{{ text }}</component><template v-else>{{ text }}</template></template>...</span>
</template>
