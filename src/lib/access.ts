import type { EntityType } from '@/services/api';

// Content this user can open but the public can't
export const isContentGranted = ({ access, accessControl }: EntityType, isLoggedIn: boolean) =>
  isLoggedIn && access.content && !!accessControl && accessControl.toLowerCase() !== 'public';
