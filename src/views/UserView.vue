<script setup lang="ts">
import UserDetails from '@/components/UserDetails.vue';
</script>

<template>
  <div class="min-h-screen p-6flex justify-center">
    <div class="container max-w-(--breakpoint-lg) mx-auto">
      <div>
        <h1 class="font-semibold heading-section text-gray-600">User Information</h1>
        <p class="text-gray-500 mb-6"></p>
        <UserDetails />
      </div>
    </div>
  </div>
</template>
