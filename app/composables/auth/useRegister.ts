import type { RegisterFormData } from '~~/types/forms'

export function useRegister() {
  const supabase = useSupabaseClient()

  async function register(data: RegisterFormData) {
    const { error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          first_name: data.first_name,
          last_name: data.last_name,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error)
      throw error
  }

  return {
    register,
  }
}
