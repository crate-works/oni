import { useRoute } from 'vue-router';

// Leaving a view also changes the query; watchers use this to skip work for a view that's going away.
export const useIsCurrentView = () => {
  const route = useRoute();
  const viewName = route.name;

  return () => route.name === viewName;
};
