import type { CreateLessonPayload, Lesson } from "~~/types";
import { queryKeys } from "../queries/keys";

export function useCreateLessonMutation() {
  const client = useSupabaseClient()
  const user = useSupabaseUser()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateLessonPayload): Promise<Lesson> => {
      if ((!payload.group_id && !payload.student_id) || (payload.group_id && payload.student_id)) {
        throw new Error('Either group_id or student_id requred, not both')
      }

      const insertData = {
        teacher_id: user.value!.sub,
        title: payload.title,
        group_id: payload.group_id || null,
        student_id: payload.student_id || null,
        start_time: new Date(payload.start_time).toISOString(),
        end_time: new Date(payload.end_time).toISOString(),
        location: payload.location || null,
        is_online: payload.is_online ?? true,
        recurrence: payload.recurrence || 'none',
        recurrence_end_date: payload.recurrence_end_date || null,
        is_cancelled: false,
      }

      const { data, error } = await client
        .from('lessons')
        .insert(insertData)
        .select()
        .single()

      if (error) throw error

      // If recurrence != 'none', call /api/schedule/generate
      if (payload.recurrence && payload.recurrence !== 'none') {
        await $fetch('/api/schedule/generate', {
          method: 'POST',
          body: { lesson_id: data.id },
        }).catch(err => {
          console.error('Recurrence generation failed:', err)
          throw new Error('Failed to generate recurring lessons')
        })
      }

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all })
    }
  })
}