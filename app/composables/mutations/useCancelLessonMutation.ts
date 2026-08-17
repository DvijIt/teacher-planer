import { queryKeys } from '../queries/keys'

export function useCancelLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (lessonId: string): Promise<void> => {
      const { error } = await client
        .from('lessons')
        .update({ is_cancelled: true, cancelled_at: new Date().toISOString() })
        .eq('id', lessonId)

      if (error)
        throw error
    },

    onMutate: async (lessonId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
        lessons
          .map(lesson => (lesson.id === lessonId
            ? { ...lesson, is_cancelled: true, cancelled_at: new Date().toISOString() }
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
