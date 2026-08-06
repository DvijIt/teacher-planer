<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import LessonForm from '~/components/schedule/LessonForm.vue'
import ScheduleCalendar from '~/components/schedule/ScheduleCalendar.vue'
import type { LessonFormData, Lesson } from '~~/types'

definePageMeta({ middleware: ['subscription'] })
useHead({ title: 'Розклад' })

const filterGroupId = ref('')
const filterStudentId = ref('')
const showLessonForm = ref(false)
const editingLesson = ref<Lesson | null>(null)
const formDate = ref<Date>(new Date())

const groups = useGroupsQuery(ref({}))
const students = useStudentsQuery(ref({}))

const dateRange = computed(() => ({
  from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
  to: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
}))

const scheduleParams = computed(() => ({
  ...dateRange.value,
  group_id: filterGroupId.value || undefined,
  student_id: filterStudentId.value || undefined,
  limit: 500,
}))

const schedule = useScheduleQuery(scheduleParams)

const createMutation = useCreateLessonMutation()
const updateMutation = useUpdateLessonMutation()

const filteredLessons = computed(() => {
  let lessons = schedule.data.value ?? []
  if (filterGroupId.value) {
    lessons = lessons.filter(l => l.group_id === filterGroupId.value)
  }
  if (filterStudentId.value) {
    lessons = lessons.filter(l => l.student_id === filterStudentId.value)
  }
  return lessons
})

const onCreateLesson = ({ date }: { date: Date }) => {
  formDate.value = date
  editingLesson.value = null
  showLessonForm.value = true
}

const onEditLesson = (lesson: any) => {
  editingLesson.value = lesson
  showLessonForm.value = true
}

const onLessonSubmit = async (formData: LessonFormData) => {
  try {
    const payload = {
      ...formData,
      start_time: typeof formData.start_time === 'string'
        ? formData.start_time
        : (formData.start_time as any).toISOString(),
      end_time: typeof formData.end_time === 'string'
        ? formData.end_time
        : (formData.end_time as any).toISOString(),
    }

    if (editingLesson.value) {
      await updateMutation.mutateAsync({
        id: editingLesson.value.id,
        title: payload.title,
        location: payload.location,
        is_online: payload.is_online,
        start_time: payload.start_time,
        end_time: payload.end_time,
      })
      toast.success('Заняття оновлено')
    } else {
      await createMutation.mutateAsync(payload as any)
      toast.success('Заняття створено')
    }
    closeForm()
  } catch (err: any) {
    toast.error(err?.message || 'Помилка при збереженні')
  }
}

const closeForm = () => {
  showLessonForm.value = false
  editingLesson.value = null
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-3xl font-bold">Розклад</h1>
      <button @click="showLessonForm = true"
        class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        + Нове заняття
      </button>
    </div>

    <!-- Filters -->
    <div class="flex gap-4">
      <div class="flex-1">
        <label class="block text-sm font-medium mb-1">Група</label>
        <select v-model="filterGroupId"
          class="w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800">
          <option value="">Всі групи</option>
          <option v-for="group in groups.data?.value || []" :key="group.id" :value="group.id">
            {{ group.name }}
          </option>
        </select>
      </div>
      <div class="flex-1">
        <label class="block text-sm font-medium mb-1">Учень</label>
        <select v-model="filterStudentId"
          class="w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800">
          <option value="">Всі учні</option>
          <option v-for="student in students.data.value?.data || []" :key="student.id" :value="student.id">
            {{ student.first_name }} {{ student.last_name }}
          </option>
        </select>
      </div>
    </div>

    <!-- Calendar -->
    <ScheduleCalendar :lessons="filteredLessons" :groups="groups.data?.value || []" @create-lesson="onCreateLesson"
      @edit-lesson="onEditLesson" />

    <!-- Lesson Form Dialog -->
    <div v-if="showLessonForm" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg p-6 w-full max-w-2xl dark:bg-gray-900 max-h-[90vh] overflow-y-auto">
        <h2 class="text-lg font-bold mb-4">
          {{ editingLesson ? 'Редагувати заняття' : 'Нове заняття' }}
        </h2>
        <LessonForm
          :initial-data="editingLesson ? {
            title: editingLesson.title ?? undefined,
            group_id: editingLesson.group_id ?? undefined,
            student_id: editingLesson.student_id ?? undefined,
            start_time: editingLesson.start_time,
            end_time: editingLesson.end_time,
            location: editingLesson.location ?? undefined,
            is_online: editingLesson.is_online,
            recurrence: editingLesson.recurrence as any,
            recurrence_end_date: editingLesson.recurrence_end_date ?? undefined,
          } : undefined"
          :is-submitting="!!(createMutation.isPending || updateMutation.isPending)"
          @submit="onLessonSubmit"
          @cancel="closeForm"
        />
      </div>
    </div>

    <!-- Loading state -->
    <div v-if="schedule.isPending" class="text-center py-8 text-gray-500">
      Завантаження розкладу...
    </div>

    <!-- Error state -->
    <div v-if="schedule.error" class="rounded-md bg-red-50 p-4 text-red-800 dark:bg-red-900 dark:text-red-200">
      Помилка: {{ ((schedule.error as any)?.message) || 'Невідома помилка' }}
    </div>
  </div>
</template>
