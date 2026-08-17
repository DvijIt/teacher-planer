export function usePasswordReset() {
  const supabase = useSupabaseClient()
  const router = useRouter()

  const requestResetMutation = useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      })

      if (error)
        throw error
    },
  })

  const updatePasswordMutation = useMutation({
    mutationFn: async (newPassword: string) => {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      })

      if (error)
        throw error
    },
    onSuccess: () => {
      router.push('/dashboard')
    },
  })

  return {
    resetPassword: requestResetMutation.mutateAsync,
    updatePassword: updatePasswordMutation.mutateAsync,
  }
}
