import type { Lesson } from '~~/types'
import { queryKeys } from '../queries/keys'

interface UpdateLessonPayload {
  id: string
  title?: string
  location?: string | null
  is_online?: boolean
  start_time?: string
  end_time?: string
}

export function useUpdateLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: UpdateLessonPayload): Promise<Lesson> => {
      const updateData = {
        ...(payload.title !== undefined && { title: payload.title || null }),
        ...(payload.location !== undefined && { location: payload.location }),
        ...(payload.is_online !== undefined && { is_online: payload.is_online }),
        ...(payload.start_time !== undefined && { start_time: new Date(payload.start_time).toISOString() }),
        ...(payload.end_time !== undefined && { end_time: new Date(payload.end_time).toISOString() }),
      }

      const { data, error } = await client
        .from('lessons')
        .update(updateData)
        .eq('id', payload.id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all })
    },
  })
}