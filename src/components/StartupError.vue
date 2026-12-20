<script setup lang="ts">
import { ConfigurationError } from '@/configuration-error';

const { error } = defineProps<{ error: unknown }>();

const summary =
  error instanceof ConfigurationError
    ? 'Its configuration file has problems. The site administrator needs to fix them, then reload the page.'
    : 'Something went wrong while loading. Try reloading the page; if that does not help, contact the site administrator.';
const detail = error instanceof Error ? error.message : String(error);
</script>

<template>
  <main role="alert" class="oni-startup-error mx-auto my-16 max-w-3xl px-6 text-gray-800">
    <h1 class="mb-4 text-2xl font-semibold">This site could not start</h1>
    <p class="mb-6">{{ summary }}</p>
    <pre class="oni-startup-error-detail overflow-x-auto rounded border border-red-300 bg-red-50 p-4 text-sm whitespace-pre-wrap">{{ detail }}</pre>
  </main>
</template>
