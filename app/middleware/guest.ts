import type { TeacherProfile } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export default defineNuxtRouteMiddleware(() => {
  const user = useSupabaseUser()

  if (!user.value)
    return

  const queryClient = useQueryClient()
  const profile = queryClient.getQueryData(queryKeys.profile.current()) as TeacherProfile | undefined

  return navigateTo(profile?.subscriptionStatus === 'active' ? '/dashboard' : '/billing')
})
