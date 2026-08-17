import type { GroupWithMembers } from '~~/types'
import { queryKeys } from './keys'

export function useGroupDetailQuery(groupId: Ref<string>) {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()

  return useQuery({
    queryKey: computed(() => queryKeys.groups.detail(groupId.value)),
    queryFn: async (): Promise<GroupWithMembers> => {
      const { data, error } = await supabase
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
        .eq('id', groupId.value)
        .eq('teacher_id', user.value!.sub)
        .single()

      if (error)
        throw error

      return data as GroupWithMembers
    },
    enabled: computed(() => !!groupId.value && !!user.value?.sub),
  })
}
