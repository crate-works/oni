import '@/assets/main.css';

import { createApp } from 'vue';
import StartupError from '@/components/StartupError.vue';

try {
  await import('@/app');
} catch (error) {
  console.error(error);
  createApp(StartupError, { error }).mount('#app');
}
