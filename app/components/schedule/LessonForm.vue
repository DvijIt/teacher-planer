<script setup lang="ts">
import type { LessonFormData } from '~~/types'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { ref } from 'vue'
import { LessonFormSchema } from '~~/types'

interface Props {
  initialData?: Partial<LessonFormData>
  isSubmitting?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isSubmitting: false,
})

const emit = defineEmits<{
  submit: [payload: LessonFormData]
  cancel: []
}>()

const groups = useGroupsQuery(ref({}))
const students = useStudentsQuery(ref({}))

const lessonType = ref<'group' | 'student'>(props.initialData?.group_id ? 'group' : 'student')

const { values, errors, isFieldTouched, setFieldTouched, handleSubmit } = useForm({
  validationSchema: toTypedSchema(LessonFormSchema),
  initialValues: {
    title: props.initialData?.title ?? '',
    group_id: props.initialData?.group_id ?? null,
    student_id: props.initialData?.student_id ?? null,
    start_time: props.initialData?.start_time?.toString() ?? '',
    end_time: props.initialData?.end_time?.toString() ?? '',
    location: props.initialData?.location ?? null,
    is_online: props.initialData?.is_online ?? true,
    recurrence: props.initialData?.recurrence ?? 'none',
    recurrence_end_date: props.initialData?.recurrence_end_date ?? null,
  },
})

const onSubmit = handleSubmit((formData) => {
  const payload: LessonFormData = {
    ...formData,
    group_id: lessonType.value === 'group' ? formData.group_id : null,
    student_id: lessonType.value === 'student' ? formData.student_id : null,
  }

  emit('submit', payload)
})
</script>

<template>
  <div class="space-y-4">
    <form class="space-y-4" @submit.prevent="onSubmit">
      <!-- Group/Student selector (XOR) -->
      <div class="space-y-2">
        <label class="block text-sm font-medium">Тип заняття</label>
        <div class="flex gap-2">
          <label class="flex items-center gap-2">
            <input
              v-model="lessonType"
              type="radio"
              value="group"
              class="rounded border-gray-300"
            >
            <span>Групове</span>
          </label>
          <label class="flex items-center gap-2">
            <input
              v-model="lessonType"
              type="radio"
              value="student"
              class="rounded border-gray-300"
            >
            <span>Індивідуальне</span>
          </label>
        </div>
      </div>

      <!-- Group selector (conditional) -->
      <div v-if="lessonType === 'group'" class="space-y-1">
        <label for="group" class="block text-sm font-medium">Група</label>
        <select
          id="group"
          v-model="values.group_id"
          class="block w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
          @blur="setFieldTouched('group_id', true)"
        >
          <option value="">
            Виберіть групу
          </option>
          <option v-for="group in groups.data?.value || []" :key="group.id" :value="group.id">
            {{ group.name }}
          </option>
        </select>
        <span v-if="errors.group_id && isFieldTouched('group_id')" class="text-sm text-red-500">
          {{ errors.group_id }}
        </span>
      </div>

      <!-- Student selector (conditional) -->
      <div v-if="lessonType === 'student'" class="space-y-1">
        <label for="student" class="block text-sm font-medium">Учень</label>
        <select
          id="student"
          v-model="values.student_id"
          class="block w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
          @blur="setFieldTouched('student_id', true)"
        >
          <option value="">
            Виберіть учня
          </option>
          <option v-for="student in students.data?.value?.data || []" :key="student.id" :value="student.id">
            {{ student.first_name }} {{ student.last_name }}
          </option>
        </select>
        <span v-if="errors.student_id && isFieldTouched('student_id')" class="text-sm text-red-500">
          {{ errors.student_id }}
        </span>
      </div>

      <!-- Title (optional) -->
      <div class="space-y-1">
        <label for="title" class="block text-sm font-medium">Тема (опційно)</label>
        <input
          id="title"
          v-model="values.title"
          type="text"
          class="block w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
          placeholder="Наприклад: граматика"
          @blur="setFieldTouched('title', true)"
        >
        <span v-if="errors.title && isFieldTouched('title')" class="text-sm text-red-500">
          {{ errors.title }}
        </span>
      </div>

      <!-- Start time -->
      <div class="space-y-1">
        <label for="start_time" class="block text-sm font-medium">Час початку</label>
        <input
          id="start_time"
          v-model="values.start_time"
          type="datetime-local"
          class="block w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
          @blur="setFieldTouched('start_time', true)"
        >
        <span v-if="errors.start_time && isFieldTouched('start_time')" class="text-sm text-red-500">
          {{ errors.start_time }}
        </span>
      </div>

      <!-- End time -->
      <div class="space-y-1">
        <label for="end_time" class="block text-sm font-medium">Час завершення</label>
        <input
          id="end_time"
          v-model="values.end_time"
          type="datetime-local"
          class="block w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
          @blur="setFieldTouched('end_time', true)"
        >
        <span v-if="errors.end_time && isFieldTouched('end_time')" class="text-sm text-red-500">
          {{ errors.end_time }}
        </span>
      </div>

      <!-- Location (optional) -->
      <div class="space-y-1">
        <label for="location" class="block text-sm font-medium">Локація (опційно)</label>
        <input
          id="location"
          v-model="values.location"
          type="text"
          class="block w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
          placeholder="Адреса або посилання (Zoom, Meet)"
          @blur="setFieldTouched('location', true)"
        >
      </div>

      <!-- Online toggle -->
      <div class="flex items-center gap-2">
        <input
          id="is_online"
          v-model="values.is_online"
          type="checkbox"
          class="rounded border-gray-300"
        >
        <label for="is_online" class="text-sm">Онлайн</label>
      </div>

      <!-- Recurrence -->
      <div class="space-y-1">
        <label for="recurrence" class="block text-sm font-medium">Повторення</label>
        <select
          id="recurrence"
          v-model="values.recurrence"
          class="block w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
        >
          <option value="none">
            Немає
          </option>
          <option value="daily">
            Щодня
          </option>
          <option value="weekly">
            Щотижня
          </option>
          <option value="biweekly">
            Раз на два тижні
          </option>
          <option value="monthly">
            Щомісяця
          </option>
        </select>
      </div>

      <!-- Recurrence end date (conditional) -->
      <div v-if="values.recurrence !== 'none'" class="space-y-1">
        <label for="recurrence_end_date" class="block text-sm font-medium">Дата завершення повторення (опційно)</label>
        <input
          id="recurrence_end_date"
          v-model="values.recurrence_end_date"
          type="date"
          class="block w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
        >
      </div>

      <!-- Actions -->
      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 dark:border-gray-600 dark:text-gray-300"
          @click="$emit('cancel')"
        >
          Скасувати
        </button>
        <button
          type="submit"
          :disabled="isSubmitting"
          class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {{ isSubmitting ? 'Збереження...' : 'Зберегти' }}
        </button>
      </div>
    </form>
  </div>
</template>
