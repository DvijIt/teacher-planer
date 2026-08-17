import type { Student, UpdateStudentPayload } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useUpdateStudentMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateStudentPayload): Promise<Student> => {
      const { data, error } = await supabase
        .from('students')
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error)
        throw error
      return data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(data.id) })
    },
  })
}
