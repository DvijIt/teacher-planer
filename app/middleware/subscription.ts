import { queryKeys } from "~/composables/queries/keys";
import type { TeacherProfile } from "~~/types";

export default defineNuxtRouteMiddleware((to) => {
  if (to.path.startsWith('/billing')) return;

  const queryClient = useQueryClient();
  const profile = queryClient.getQueryData(queryKeys.profile.current()) as TeacherProfile | undefined;

  if (profile?.subscriptionStatus !== 'active') {
    return navigateTo('/billing');
  }
});
