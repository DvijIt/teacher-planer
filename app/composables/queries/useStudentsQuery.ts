import type { PaginatedResponse, StudentsQueryParams, StudentWithGroups } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useStudentsQuery(params: Ref<StudentsQueryParams>) {
  const supabase = useSupabaseClient()

  return useQuery({
    queryKey: computed(() => queryKeys.students.list(params.value)),
    queryFn: async (): Promise<PaginatedResponse<StudentWithGroups>> => {
      const { page = 1, limit = 20, search, include_archived } = params.value
      const offset = (page - 1) * limit

      let query = supabase
        .from('students')
        .select('*, group_students(*, group:groups(*))', { count: 'exact' })
        .order('last_name', { ascending: true })
        .range(offset, offset + limit - 1)

      if (!include_archived) {
        query = query.eq('is_archived', false)
      }
      if (search) {
        query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%`)
      }

      const { data, error, count } = await query
      if (error)
        throw error

      const total = count ?? 0

      return {
        data: (data ?? []).map((row) => {
          const { group_students, ...student } = row
          return { ...student, groups: group_students ?? [] }
        }),
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.max(1, Math.ceil(total / limit)),
          has_next: offset + limit < total,
          has_prev: page > 1,
        },
      }
    },
  })
}
