import { queryKeys } from '~/composables/queries/keys'

export function useArchiveStudentMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, is_archived }: { id: string, is_archived: boolean }) => {
      const { error } = await supabase
        .from('students')
        .update({ is_archived })
        .eq('id', id)

      if (error)
        throw error
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(variables.id) })
    },
  })
}
