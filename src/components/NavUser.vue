<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import { login } from '@/services/auth';
import { useAuthStore } from '@/stores/auth';

const { t } = useI18n();
const authStore = useAuthStore();
const { isLoggedIn, user } = storeToRefs(authStore);
</script>

<template>
  <el-dropdown v-if="isLoggedIn" trigger="click" @command="authStore.logout()">
    <span class="flex items-center cursor-pointer px-4">
      <font-awesome-icon icon="fa-solid fa-user" class="mr-2" />
      <span>{{ user?.name || user?.email || 'No email supplied' }}</span>
      <font-awesome-icon icon="chevron-down" class="ml-2 text-xs" />
    </span>
    <template #dropdown>
      <el-dropdown-menu>
        <li v-if="user?.name || user?.email" role="none"
          class="max-w-[min(20rem,calc(100vw-2rem))] px-4 py-2 text-sm wrap-anywhere">
          <p v-if="user.name" class="font-semibold">{{ user.name }}</p>
          <p v-if="user.email" class="oni-nav-user-email">{{ user.email }}</p>
        </li>
        <el-dropdown-item>{{ t('auth.logout') }}</el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>

  <el-tooltip v-else effect="light" :content="t('auth.loginTooltip')" placement="bottom">
    <button type="button" class="cursor-pointer px-4" @click="login()">
      {{ t('auth.login') }}
    </button>
  </el-tooltip>
</template>

<style scoped>
.el-dropdown,
button {
  align-self: stretch;
  display: flex;
  align-items: center;
  color: var(--el-menu-text-color);
  font-size: var(--el-menu-item-font-size);
}

.el-dropdown {
  align-items: stretch;
}

.el-dropdown:hover,
button:hover {
  color: var(--el-menu-hover-text-color);
}

.oni-nav-user-email {
  color: var(--oni-nav-user-email, var(--color-gray-600, #4b5563));
}
</style>
