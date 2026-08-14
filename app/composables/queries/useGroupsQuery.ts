import type { GroupWithMembers } from '~~/types'
import { queryKeys } from './keys'

export interface GroupsQueryParams {
  search?: string
  include_archived?: boolean
}

export function useGroupsQuery(params?: Ref<GroupsQueryParams> | ComputedRef<GroupsQueryParams>) {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()

  return useQuery({
    queryKey: computed(() => queryKeys.groups.list(params?.value)),
    queryFn: async (): Promise<GroupWithMembers[]> => {
      let query = supabase
        .from('groups')
        .select(`
          *,
          members:group_students(
            id,
            student_id,
            lessons_balance,
            is_active,
            joined_at,
            left_at,
            student:students(id, first_name, last_name, phone, email)
          )
        `)
        .eq('teacher_id', user.value!.sub)
        .order('created_at', { ascending: false })

      if (params?.value?.search) {
        query = query.ilike('name', `%${params.value.search}%`)
      }

      if (!params?.value?.include_archived) {
        query = query.eq('is_archived', false)
      }

      const { data, error } = await query

      if (error)
        throw error

      // Transform data to include member_count
      const transformedData = (data ?? []).map(group => ({
        ...group,
        member_count: group.members?.length ?? 0,
      })) as GroupWithMembers[]

      return transformedData
    },
    enabled: computed(() => !!user.value?.sub),
  })
}
