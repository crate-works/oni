<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useLogout } from '@/composables/useLogout';
import { login } from '@/services/auth';
import { useAuthStore } from '@/stores/auth';

const { t } = useI18n();
const router = useRouter();
const logout = useLogout();
const { isLoggedIn, user } = storeToRefs(useAuthStore());

const onCommand = (command: 'user' | 'logout') => (command === 'logout' ? logout() : router.push('/user'));
</script>

<template>
  <el-dropdown v-if="isLoggedIn" trigger="click" @command="onCommand">
    <span class="flex items-center cursor-pointer hover:text-blue-500 px-4">
      <font-awesome-icon icon="fa-solid fa-user" class="mr-2" />
      <span>{{ user?.name || user?.email }}</span>
      <font-awesome-icon icon="chevron-down" class="ml-2 text-xs" />
    </span>
    <template #dropdown>
      <el-dropdown-menu>
        <el-dropdown-item command="user">{{ t('auth.userInformation') }}</el-dropdown-item>
        <el-dropdown-item command="logout">{{ t('auth.logout') }}</el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>

  <el-tooltip v-else effect="light" :content="t('auth.loginTooltip')" placement="bottom">
    <button type="button" class="cursor-pointer hover:text-blue-500 px-4" @click="login()">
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
</style>
