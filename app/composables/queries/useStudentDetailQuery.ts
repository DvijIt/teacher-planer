import type { StudentWithGroups } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useStudentDetailQuery(studentId: Ref<string>) {
  const supabase = useSupabaseClient()

  return useQuery({
    queryKey: computed(() => queryKeys.students.detail(studentId.value)),
    queryFn: async (): Promise<StudentWithGroups> => {
      const { data, error } = await supabase
        .from('students')
        .select('*, group_students(*, group:groups(*))')
        .eq('id', studentId.value)
        .single()

      if (error)
        throw error

      const { group_students, ...student } = data
      return { ...student, groups: group_students ?? [] }
    },
    enabled: computed(() => !!studentId.value),
  })
}
