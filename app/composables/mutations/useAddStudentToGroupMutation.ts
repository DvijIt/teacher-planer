import type { AddStudentToGroupPayload, GroupStudent } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useAddStudentToGroupMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: AddStudentToGroupPayload): Promise<GroupStudent> => {
      const { data, error } = await supabase
        .from('group_students')
        .insert({
          group_id: payload.group_id,
          student_id: payload.student_id,
          lessons_balance: payload.lessons_balance ?? 0,
        })
        .select()
        .single()

      if (error)
        throw error
      return data
    },
    onSuccess: (data) => {
      // Invalidate both group detail and student detail caches
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(data.group_id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(data.student_id) })
      // Also invalidate list caches to reflect changes
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
    },
  })
}
