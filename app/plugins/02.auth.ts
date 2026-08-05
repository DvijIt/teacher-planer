import { queryKeys } from "~/composables/queries/keys";
import { fetchTeacherProfile } from "~/composables/shared/useProfile";

export default defineNuxtPlugin({
  dependsOn: ['nuxt-query'],
  async setup() {
    const supabase = useSupabaseClient();
    const user = useSupabaseUser();
    const queryClient = useQueryClient();

    if (user.value) {
      try {
        const cachedProfile = queryClient.getQueryData(queryKeys.profile.current());

        if (!cachedProfile) {
          const profile = await fetchTeacherProfile(supabase, user.value.sub);
          queryClient.setQueryData(queryKeys.profile.current(), profile);
        }
      } catch (error) {
        console.error('❌ Failed to prefetch profile:', error);
      }
    }
  },
});
