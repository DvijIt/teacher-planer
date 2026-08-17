import type { CreateStudentPayload, Student } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export function useCreateStudentMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()
  const user = useSupabaseUser()

  return useMutation({
    mutationFn: async (payload: CreateStudentPayload): Promise<Student> => {
      const { data, error } = await supabase
        .from('students')
        .insert({ ...payload, teacher_id: user.value!.sub })
        .select()
        .single()

      if (error)
        throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
    },
  })
}
