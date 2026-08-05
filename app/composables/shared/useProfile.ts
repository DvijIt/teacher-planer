import type { SupabaseClient } from '@supabase/supabase-js';
import { queryKeys } from '~/composables/queries/keys';
import type { Database, TeacherProfile } from '~~/types';

export async function fetchTeacherProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<TeacherProfile> {
  const { data, error } = await supabase
    .from('teachers')
    .select('*, subscriptions(status)')
    .eq('id', userId)
    .single();

  if (error) throw error;

  const { subscriptions, ...teacher } = data;

  return {
    ...teacher,
    subscriptionStatus: subscriptions?.status ?? 'expired',
  };
}

/**
 * Централізований composable для роботи з поточним вчителем.
 * Використовує TanStack Query для кешування профілю разом зі статусом підписки.
 */
export const useProfile = () => {
  const supabase = useSupabaseClient();
  const user = useSupabaseUser();

  const profileQuery = useQuery({
    queryKey: queryKeys.profile.current(),
    queryFn: () => fetchTeacherProfile(supabase, user.value!.sub),
    enabled: computed(() => !!user.value),
    staleTime: 5 * 60 * 1000,
  });

  const teacher = computed(() => profileQuery.data.value);
  const subscriptionStatus = computed(() => teacher.value?.subscriptionStatus ?? 'expired');
  const isSubscriptionActive = computed(() => subscriptionStatus.value === 'active');
  const isAuthenticated = computed(() => !!user.value);
  const isLoading = computed(() => profileQuery.isLoading.value);

  return {
    user,
    teacher,
    subscriptionStatus,
    isSubscriptionActive,
    isAuthenticated,
    isLoading,
    refetch: profileQuery.refetch,
  };
};
