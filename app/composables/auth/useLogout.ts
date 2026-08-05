export const useLogout = () => {
  const supabase = useSupabaseClient();
  const router = useRouter();
  const queryClient = useQueryClient();

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    mutationKey: ['logout'],
    onSuccess: () => {
      queryClient.clear();
      router.push('/auth/login');
    },
  });

  return {
    logout: logoutMutation.mutateAsync,
    logoutSync: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
    logoutError: logoutMutation.error,
  };
};