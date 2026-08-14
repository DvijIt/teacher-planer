import type { CreateLessonPayload, Lesson } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useCreateLessonMutation() {
  const client = useSupabaseClient()
  const user = useSupabaseUser()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateLessonPayload): Promise<Lesson> => {
      if (Boolean(payload.group_id) === Boolean(payload.student_id))
        throw new Error('Заняття має належати або групі, або учню')

      const { data, error } = await client
        .from('lessons')
        .insert({
          teacher_id: user.value!.sub,
          title: payload.title,
          group_id: payload.group_id,
          student_id: payload.student_id,
          start_time: payload.start_time,
          end_time: payload.end_time,
          location: payload.location,
          is_online: payload.is_online,
          recurrence: payload.recurrence,
          recurrence_end_date: payload.recurrence_end_date,
          is_cancelled: false,
        })
        .select()
        .single()

      if (error)
        throw error

      if (payload.recurrence !== 'none') {
        // Заняття вже в БД: окреме повідомлення, щоб користувач не тиснув
        // «зберегти» вдруге й не отримав дубль.
        await $fetch('/api/schedule/generate', {
          method: 'POST',
          body: { lesson_id: data.id },
        }).catch((err) => {
          console.error('Recurrence generation failed:', err)
          throw new Error('Заняття створено, але серію не згенеровано')
        })
      }

      return data
    },

    onMutate: async (payload) => {
      // Серію генерує сервер — вгадувати її склад на клієнті марно.
      if (payload.recurrence !== 'none')
        return { snapshot: null }

      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      const optimistic: Lesson = {
        id: crypto.randomUUID(),
        teacher_id: user.value!.sub,
        title: payload.title,
        group_id: payload.group_id,
        student_id: payload.student_id,
        start_time: payload.start_time,
        end_time: payload.end_time,
        location: payload.location,
        is_online: payload.is_online,
        recurrence: payload.recurrence,
        recurrence_end_date: payload.recurrence_end_date,
        is_cancelled: false,
        cancelled_at: null,
        parent_lesson_id: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
        matchesScheduleFilters(optimistic, filters)
          ? [...lessons, optimistic].sort(byStartTime)
          : lessons)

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
