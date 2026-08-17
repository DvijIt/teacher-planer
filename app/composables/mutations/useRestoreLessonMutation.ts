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

      // Фільтр за фільтрами кеша обов'язковий і тут: у вкладці без
      // include_cancelled відновлене заняття має, навпаки, з'явитися —
      // а не зникнути, як при скасуванні.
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
