import type { UpdateGroupStudentBalancePayload } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useUpdateGroupStudentBalanceMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: UpdateGroupStudentBalancePayload) => {
      const { error } = await supabase
        .from('group_students')
        .update({ lessons_balance: payload.balance })
        .eq('group_id', payload.group_id)
        .eq('student_id', payload.student_id)

      if (error)
        throw error
    },
    onSuccess: (_data, variables) => {
      // Invalidate only the group detail cache per requirements
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(variables.group_id) })
    },
  })
}
