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

      // Sync whenever the payload carries a recurrence, 'none' included.
      // Turning repetition off needs a rebuild too: without the call the
      // untouched future lessons of the series would stay in the schedule
      // forever.
      if (fields.recurrence !== undefined) {
        await $fetch('/api/schedule/sync-series', {
          method: 'POST',
          body: { lesson_id: id },
        }).catch((err) => {
          console.error('Series sync failed:', err)
          throw new Error('Заняття збережено, але серію не перебудовано')
        })
      }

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
