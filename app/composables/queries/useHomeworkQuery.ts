import type { Homework, HomeworkQueryParams } from '~~/types'
import { queryKeys } from './keys'

export function useHomeworkQuery(params: Ref<HomeworkQueryParams>) {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()

  return useQuery({
    queryKey: computed(() => queryKeys.homework.list(params.value)),
    queryFn: async (): Promise<Homework[]> => {
      const { group_id, student_id, limit } = params.value

      let query = supabase
        .from('homework')
        .select('*')
        .eq('teacher_id', user.value!.sub)
        .order('due_date', { ascending: true, nullsFirst: false })

      if (group_id)
        query = query.eq('group_id', group_id)
      if (student_id)
        query = query.eq('student_id', student_id)
      if (limit)
        query = query.limit(limit)

      const { data, error } = await query
      if (error)
        throw error

      return data ?? []
    },
    enabled: computed(() => !!user.value?.sub && (!!params.value.group_id || !!params.value.student_id)),
  })
}
