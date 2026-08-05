import { queryKeys } from '~/composables/queries/keys';
import { fetchTeacherProfile } from '~/composables/shared/useProfile';
import type { LoginFormData } from '~~/types/forms';

export const useLogin = () => {
  const supabase = useSupabaseClient();
  const router = useRouter();
  const queryClient = useQueryClient();

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginFormData) => {
      const { data, error } = await supabase.auth.signInWithPassword(credentials);
      if (error) throw error;

      return fetchTeacherProfile(supabase, data.user.id);
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.profile.current(), profile);
      router.push(profile.subscriptionStatus === 'active' ? '/dashboard' : '/billing');
    },
  });

  async function loginWithProvider(provider: 'google') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) throw error
  }

  async function resendConfirmationEmail(email: string) {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) throw error
  }

  return {
    login: loginMutation.mutateAsync,
    loginWithProvider,
    resendConfirmationEmail,
  };
}
