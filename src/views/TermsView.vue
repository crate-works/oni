<script setup lang="ts">
import { ui } from '@/configuration';

const { terms } = ui;
</script>

<template>
  <div class="min-w-full pb-4 pt-0 px-2 pl-4">
    <div class="bg-white" />

    <el-row :gutter="40" :offset="1" class="flex flex-row h-[calc(100vh-220px)] overflow-auto">
      <div class="p-4">
        <div class="text-gray-600">
          <div class="p-2">
            <h1 class="font-medium heading-section">{{ terms?.title || 'No T&C Configured' }}</h1>
          </div>
          <div class="p-2" v-html="terms?.text"></div>
        </div>
      </div>
    </el-row>
  </div>
</template>
