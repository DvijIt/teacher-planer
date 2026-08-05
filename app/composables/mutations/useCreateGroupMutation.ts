import { queryKeys } from '~/composables/queries/keys'
import type { CreateGroupPayload, Group } from '~~/types'

export function useCreateGroupMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()
  const user = useSupabaseUser()

  return useMutation({
    mutationFn: async (payload: CreateGroupPayload): Promise<Group> => {
      const { data, error } = await supabase
        .from('groups')
        .insert({ ...payload, teacher_id: user.value!.sub })
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.all })
    },
  })
}
