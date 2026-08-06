import { queryKeys } from './keys'
import type { Lesson, ScheduleQueryParams } from '~~/types'

export function useScheduleQuery(params: Ref<ScheduleQueryParams>) {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()

  return useQuery({
    queryKey: computed(() => queryKeys.schedule.list(params.value)),
    queryFn: async (): Promise<Lesson[]> => {
      const { group_id, student_id, from, to, include_cancelled, limit } = params.value

      let query = supabase
        .from('lessons')
        .select('*')
        .eq('teacher_id', user.value!.sub)
        .order('start_time', { ascending: true })

      if (group_id) query = query.eq('group_id', group_id)
      if (student_id) query = query.eq('student_id', student_id)
      if (from) query = query.gte('start_time', from)
      if (to) query = query.lte('start_time', to)
      if (!include_cancelled) query = query.eq('is_cancelled', false)
      if (limit) query = query.limit(limit)

      const { data, error } = await query
      if (error) throw error

      return data ?? []
    },
    enabled: computed(() => !!user.value?.sub && (!!params.value.group_id || !!params.value.student_id)),
  })
}
