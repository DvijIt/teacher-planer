import type { Group, UpdateGroupPayload } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useUpdateGroupMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateGroupPayload): Promise<Group> => {
      const { data, error } = await supabase
        .from('groups')
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error)
        throw error
      return data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(data.id) })
    },
  })
}
