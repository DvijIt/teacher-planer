<script setup lang="ts">
import type { Group } from '~~/types'
import type { GroupFormData } from '~~/types/forms'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'
import { groupSchema } from '~~/types/forms'
import { useCreateGroupMutation } from '~/composables/mutations/useCreateGroupMutation'
import { useUpdateGroupMutation } from '~/composables/mutations/useUpdateGroupMutation'

const props = defineProps<{
  open: boolean
  group?: Group | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'success': [group: Group]
}>()

const COLOR_PALETTE = [
  '#6366F1', // Indigo (default)
  '#EC4899', // Pink
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#0EA5E9', // Sky
  '#8B5CF6', // Violet
  '#EF4444', // Red
  '#6B7280', // Gray
]

const isEditMode = computed(() => !!props.group)

const { handleSubmit, isSubmitting, resetForm, setValues, values } = useForm<GroupFormData>({
  validationSchema: toTypedSchema(groupSchema),
})

watch(() => props.open, (isOpen) => {
  if (!isOpen)
    return

  setValues({
    name: props.group?.name ?? '',
    subject: props.group?.subject ?? '',
    description: props.group?.description ?? '',
    color: props.group?.color ?? '#6366F1',
  })
})

const { mutateAsync: createGroup } = useCreateGroupMutation()
const { mutateAsync: updateGroup } = useUpdateGroupMutation()

const onSubmit = handleSubmit(async (formValues) => {
  try {
    const result = isEditMode.value
      ? await updateGroup({
          id: props.group!.id,
          name: formValues.name,
          subject: formValues.subject || null,
          description: formValues.description || null,
          color: formValues.color,
        })
      : await createGroup({
          name: formValues.name,
          subject: formValues.subject || undefined,
          description: formValues.description || undefined,
          color: formValues.color,
        })

    toast.success(isEditMode.value ? 'Групу оновлено' : 'Групу додано')
    emit('success', result)
    emit('update:open', false)
    resetForm()
  }
  catch (error: any) {
    toast.error(error.message || 'Помилка збереження групи')
  }
})
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ isEditMode ? 'Редагувати групу' : 'Створити групу' }}</DialogTitle>
      </DialogHeader>

      <form class="space-y-4" @submit="onSubmit">
        <FormField v-slot="{ componentField }" name="name">
          <FormItem>
            <FormLabel>Назва групи<span class="text-red-500">*</span></FormLabel>
            <FormControl>
              <Input v-bind="componentField" placeholder="напр. Англійська - Група А" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="subject">
          <FormItem>
            <FormLabel>Предмет</FormLabel>
            <FormControl>
              <Input v-bind="componentField" placeholder="напр. Англійська мова" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="description">
          <FormItem>
            <FormLabel>Опис</FormLabel>
            <FormControl>
              <Textarea v-bind="componentField" placeholder="Опис групи..." rows="3" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ handleChange }" name="color">
          <FormItem>
            <FormLabel>Колір</FormLabel>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="color in COLOR_PALETTE"
                :key="color"
                type="button"
                class="w-10 h-10 rounded-lg border-2 transition-all"
                :style="{
                  backgroundColor: color,
                  borderColor: values.color === color ? '#000' : 'transparent',
                }"
                :class="{
                  'dark:border-white': values.color === color,
                }"
                :title="`Колір ${color}`"
                @click="handleChange(color)"
              />
            </div>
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
