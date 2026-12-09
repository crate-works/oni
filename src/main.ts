import '@/assets/main.css';

import { createApp } from 'vue';
import StartupError from '@/components/StartupError.vue';

try {
  await import('@/app');
} catch (error) {
  createApp(StartupError, { error }).mount('#app');
}
