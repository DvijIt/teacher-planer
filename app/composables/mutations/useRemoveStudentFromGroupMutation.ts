import type { RemoveStudentFromGroupPayload } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useRemoveStudentFromGroupMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: RemoveStudentFromGroupPayload) => {
      const { error } = await supabase
        .from('group_students')
        .update({
          is_active: false,
          left_at: new Date().toISOString(),
        })
        .eq('group_id', payload.group_id)
        .eq('student_id', payload.student_id)

      if (error)
        throw error
    },
    onSuccess: (_data, variables) => {
      // Invalidate both group detail and student detail caches
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(variables.group_id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(variables.student_id) })
      // Also invalidate list caches to reflect changes
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
    },
  })
}
