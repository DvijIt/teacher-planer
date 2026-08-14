import { queryKeys } from '~/composables/queries/keys'

export function useArchiveGroupMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, is_archived }: { id: string, is_archived: boolean }) => {
      const { error } = await supabase
        .from('groups')
        .update({ is_archived })
        .eq('id', id)

      if (error)
        throw error
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(variables.id) })
    },
  })
}
