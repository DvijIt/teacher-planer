import type { DeleteLessonPayload } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useDeleteLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, scope }: DeleteLessonPayload): Promise<number> => {
      // An RPC deletes, not a client-side DELETE: the head of a series cannot
      // be dropped naively — ON DELETE CASCADE would take every occurrence.
      const { data, error } = await client.rpc('delete_lesson', {
        p_lesson_id: id,
        p_scope: scope,
      })

      if (error)
        throw error

      return data ?? 0
    },

    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      const snapshot = patchScheduleCaches(queryClient, lessons =>
        withoutDeletedLessons(lessons, payload))

      return { snapshot }
    },

    onError: (_error, _payload, context) => {
      restoreScheduleCaches(queryClient, context?.snapshot)
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all })
    },
  })
}
