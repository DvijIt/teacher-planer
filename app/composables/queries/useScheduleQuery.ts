import type { LessonWithTarget, ScheduleQueryParams } from '~~/types'
import { queryKeys } from './keys'

export function useScheduleQuery(params: Ref<ScheduleQueryParams>) {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()

  return useQuery({
    queryKey: computed(() => queryKeys.schedule.list(params.value)),
    queryFn: async (): Promise<LessonWithTarget[]> => {
      const { group_id, student_id, from, to, include_cancelled, limit } = params.value
      let query = supabase
        .from('lessons')
        .select('*, group:groups(id, name, color), student:students(id, first_name, last_name)')
        .eq('teacher_id', user.value!.sub)
        .order('start_time', { ascending: true })

      if (group_id)
        query = query.eq('group_id', group_id)
      if (student_id)
        query = query.eq('student_id', student_id)
      if (from)
        query = query.gte('start_time', from)
      if (to)
        query = query.lte('start_time', to)
      if (!include_cancelled)
        query = query.eq('is_cancelled', false)
      if (limit)
        query = query.limit(limit)

      const { data, error } = await query
      if (error)
        throw error

      // Supabase повертає null для відсутнього embed-а, а LessonWithTarget
      // очікує undefined — нормалізуємо, а не послаблюємо тип
      return (data ?? []).map(lesson => ({
        ...lesson,
        group: lesson.group ?? undefined,
        student: lesson.student ?? undefined,
      }))
    },
    enabled: computed(() => !!user.value?.sub),
  })
}
