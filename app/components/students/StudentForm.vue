<script setup lang="ts">
import type { Student } from '~~/types'
import type { StudentFormData } from '~~/types/forms'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'
import { studentSchema } from '~~/types/forms'
import { useCreateStudentMutation } from '~/composables/mutations/useCreateStudentMutation'
import { useUpdateStudentMutation } from '~/composables/mutations/useUpdateStudentMutation'

const props = defineProps<{
  open: boolean
  student?: Student | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'success': [student: Student]
}>()

const isEditMode = computed(() => !!props.student)

const { handleSubmit, isSubmitting, resetForm, setValues } = useForm<StudentFormData>({
  validationSchema: toTypedSchema(studentSchema),
})

watch(() => props.open, (isOpen) => {
  if (!isOpen)
    return

  setValues({
    first_name: props.student?.first_name ?? '',
    last_name: props.student?.last_name ?? '',
    phone: props.student?.phone ?? '',
    email: props.student?.email ?? '',
    parent_contact: props.student?.parent_contact ?? '',
    notes: props.student?.notes ?? '',
  })
})

const { mutateAsync: createStudent } = useCreateStudentMutation()
const { mutateAsync: updateStudent } = useUpdateStudentMutation()

const onSubmit = handleSubmit(async (values) => {
  try {
    const result = isEditMode.value
      ? await updateStudent({
          id: props.student!.id,
          first_name: values.first_name,
          last_name: values.last_name,
          // `null` (not `undefined`) so a cleared field is actually sent in the
          // PATCH body and clears the existing DB value — postgrest-js drops
          // `undefined` keys entirely, leaving the old value untouched.
          phone: values.phone || null,
          email: values.email || null,
          parent_contact: values.parent_contact || null,
          notes: values.notes || null,
        })
      : await createStudent({
          first_name: values.first_name,
          last_name: values.last_name,
          phone: values.phone || undefined,
          email: values.email || undefined,
          parent_contact: values.parent_contact || undefined,
          notes: values.notes || undefined,
        })

    toast.success(isEditMode.value ? 'Учня оновлено' : 'Учня додано')
    emit('success', result)
    emit('update:open', false)
    resetForm()
  }
  catch (error: any) {
    toast.error(error.message || 'Помилка збереження учня')
  }
})
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ isEditMode ? 'Редагувати учня' : 'Додати учня' }}</DialogTitle>
      </DialogHeader>

      <form class="space-y-4" @submit="onSubmit">
        <div class="grid grid-cols-2 gap-4">
          <FormField v-slot="{ componentField }" name="first_name">
            <FormItem>
              <FormLabel>Ім'я</FormLabel>
              <FormControl>
                <Input v-bind="componentField" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="last_name">
            <FormItem>
              <FormLabel>Прізвище</FormLabel>
              <FormControl>
                <Input v-bind="componentField" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>

        <FormField v-slot="{ componentField }" name="phone">
          <FormItem>
            <FormLabel>Телефон</FormLabel>
            <FormControl>
              <Input v-bind="componentField" placeholder="+380991234567" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="email">
          <FormItem>
            <FormLabel>Email</FormLabel>
            <FormControl>
              <Input type="email" v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="parent_contact">
          <FormItem>
            <FormLabel>Контакт батьків</FormLabel>
            <FormControl>
              <Input v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="notes">
          <FormItem>
            <FormLabel>Примітки</FormLabel>
            <FormControl>
              <Textarea v-bind="componentField" rows="3" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <DialogFooter>
          <Button type="submit" :disabled="isSubmitting">
            {{ isSubmitting ? 'Збереження...' : 'Зберегти' }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
