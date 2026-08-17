import { queryKeys } from '../queries/keys'

export function useRestoreLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (lessonId: string): Promise<void> => {
      const { error } = await client
        .from('lessons')
        .update({ is_cancelled: false, cancelled_at: null })
        .eq('id', lessonId)

      if (error)
        throw error
    },

    onMutate: async (lessonId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      // Re-filtering against the cache filters matters here too: in a view
      // without include_cancelled a restored lesson must appear rather than
      // disappear, which is the opposite of what cancelling does.
      const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
        lessons
          .map(lesson => (lesson.id === lessonId
            ? { ...lesson, is_cancelled: false, cancelled_at: null }
            : lesson))
          .filter(lesson => matchesScheduleFilters(lesson, filters)))

      return { snapshot }
    },

    onError: (_error, _lessonId, context) => {
      restoreScheduleCaches(queryClient, context?.snapshot)
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all })
    },
  })
}
