import type { UpdateLessonsBalancePayload } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useUpdateLessonsBalanceMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: UpdateLessonsBalancePayload) => {
      if (payload.group_student_id) {
        const { error } = await supabase
          .from('group_students')
          .update({ lessons_balance: payload.balance })
          .eq('id', payload.group_student_id)
        if (error)
          throw error
        return
      }

      if (payload.student_id) {
        const { error } = await supabase
          .from('students')
          .update({ individual_lessons_balance: payload.balance })
          .eq('id', payload.student_id)
        if (error)
          throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.all })
    },
  })
}
