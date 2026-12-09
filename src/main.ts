import '@/assets/main.css';

import { showStartupError } from '@/startup-error';

try {
  await import('@/app');
} catch (error) {
  showStartupError(error);
}
