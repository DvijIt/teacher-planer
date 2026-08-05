import { queryKeys } from "~/composables/queries/keys";
import type { TeacherProfile } from "~~/types";

export default defineNuxtRouteMiddleware(() => {
  const user = useSupabaseUser();

  if (!user.value) return;

  const queryClient = useQueryClient();
  const profile = queryClient.getQueryData(queryKeys.profile.current()) as TeacherProfile | undefined;

  return navigateTo(profile?.subscriptionStatus === 'active' ? '/dashboard' : '/billing');
});
