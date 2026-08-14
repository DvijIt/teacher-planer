import type { Lesson, UpdateLessonPayload } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useUpdateLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...fields }: UpdateLessonPayload): Promise<Lesson> => {
      const { data, error } = await client
        .from('lessons')
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()

      if (error)
        throw error
      return data
    },

    onMutate: async ({ id, ...fields }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
        lessons
          .map(lesson => (lesson.id === id ? { ...lesson, ...fields } : lesson))
          .filter(lesson => matchesScheduleFilters(lesson, filters))
          .sort(byStartTime))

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
