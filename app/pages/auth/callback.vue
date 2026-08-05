<script setup lang="ts">
import { toast } from 'vue-sonner';
import { queryKeys } from '~/composables/queries/keys';
import { fetchTeacherProfile } from '~/composables/shared/useProfile';

definePageMeta({
  layout: 'auth',
})

const supabase = useSupabaseClient()
const queryClient = useQueryClient()
const { user } = useProfile()

onMounted(async () => {
  try {
    // Check for errors in hash first (before Vue Router tries to parse it)
    if (window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1))
      const error = hashParams.get('error')

      if (error) {
        const errorCode = hashParams.get('error_code')
        const errorDescription = hashParams.get('error_description')

        // Clear hash to prevent Vue Router warning
        window.history.replaceState(null, '', window.location.pathname + window.location.search)

        // Handle specific error cases
        if (errorCode === 'otp_expired') {
          toast.error('Посилання недійсне або прострочене. Будь ласка, запросіть нове підтвердження.')
          navigateTo('/auth/login?error=expired_token')
          return
        }

        if (errorCode === 'access_denied') {
          toast.error(errorDescription || 'Доступ заборонено')
          navigateTo('/auth/login?error=access_denied')
          return
        }

        // Generic error handling
        toast.error(errorDescription || 'Помилка підтвердження email')
        navigateTo('/auth/login?error=callback_failed')
        return
      }
    }

    // Parse URL hash for tokens (email confirmation, password reset)
    if (window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1))
      const type = hashParams.get('type')
      const accessToken = hashParams.get('access_token')
      const refreshToken = hashParams.get('refresh_token')

      // Handle password reset - redirect to reset-password page
      if (type === 'recovery' && accessToken && refreshToken) {
        navigateTo(`/auth/reset-password${window.location.hash}`)
        return
      }

      // Handle email confirmation (type=signup in hash)
      if (type === 'signup' && accessToken && refreshToken) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        })

        if (sessionError) {
          console.error('Session error:', sessionError)
          toast.error('Помилка при підтвердженні email. Посилання може бути прострочене.')

          // Clear hash
          window.history.replaceState(null, '', window.location.pathname + window.location.search)

          navigateTo('/auth/login?error=invalid_token')
          return
        }

        // Clear hash after successful session set
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }

    // Get current session (works for all callback types)
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()

    if (sessionError || !session) {
      console.error('No session found:', sessionError)
      toast.error('Сесію не знайдено')
      navigateTo('/auth/login?error=callback_failed')
      return
    }
  } catch (error) {
    console.error('Callback error:', error)
    toast.error('Помилка при обробці запиту')
    navigateTo('/auth/login?error=callback_failed')
  }
})

watch(user, async (newUser) => {
  if (newUser) {
    const profile = await queryClient.fetchQuery({
      queryKey: queryKeys.profile.current(),
      queryFn: () => fetchTeacherProfile(supabase, newUser.sub),
    })
    navigateTo(profile.subscriptionStatus === 'active' ? '/dashboard' : '/billing')
  }
}, { immediate: true })
</script>

<template>
  <div class="flex items-center justify-center min-h-[50vh]">
    <div class="text-center">
      <div class="animate-spin w-8 h-8 border-r-transparent rounded-full mx-auto mb-4" />
      <p>Завантаження...</p>
    </div>
  </div>
</template>