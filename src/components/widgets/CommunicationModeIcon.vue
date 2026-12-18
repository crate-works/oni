<script setup lang="ts">
import { computed } from 'vue';
import { getTermName } from '@/lib/tools';

const { communicationMode } = defineProps<{ communicationMode: string }>();

const icons = new Map<string, { name: string; manku?: boolean }>([
  ['SpokenLanguage', { name: 'SpokenLanguage', manku: true }],
  ['WrittenLanguage', { name: 'WrittenLanguage', manku: true }],
  ['SignedLanguage', { name: 'fa-hands-asl-interpreting' }],
  ['Gesture', { name: 'fa-hand' }],
  ['Song', { name: 'fa-music' }],
  ['WhistledLanguage', { name: 'fa-face-kiss' }],
]);

const mode = computed(() => getTermName(communicationMode));
const icon = computed(() => icons.get(mode.value));
</script>

<template>
  <span v-if="icon" class="p-1 m-1">
    <span class="justify-center">
      <el-tooltip class="box-item" effect="light" :content="`CommunicationMode: ${mode}`"
        placement="bottom">
        <manku-icon v-if="icon.manku" :name="icon.name" size="40" color="var(--oni-media-icon, #737373)" />
        <font-awesome-icon v-else :icon="['fa-solid', icon.name]" size="2x" class="oni-media-icon" />
      </el-tooltip>
    </span>
  </span>
</template>

<style scoped>
.oni-media-icon {
  color: var(--oni-media-icon, rgba(0, 0, 0, 0.55));
}
</style>
