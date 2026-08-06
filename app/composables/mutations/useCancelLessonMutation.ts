import { queryKeys } from '../queries/keys'

export function useCancelLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (lessonId: string) => {
      const { error } = await client
        .from('lessons')
        .update({
          is_cancelled: true,
          cancelled_at: new Date().toISOString(),
        })
        .eq('id', lessonId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all })
    },
  })
}