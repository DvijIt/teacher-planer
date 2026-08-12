<script setup lang="ts">
import TeacherCalendarClient from '../components/TeacherCalendar.client.vue'



const filterGroupId = ref('')
const filterStudentId = ref('')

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

const { data: lessons } = useScheduleQuery(scheduleParams)
console.log({ lessons: lessons.value })
</script>
<template>
  <div>
    <TeacherCalendarClient :lessons="lessons ?? []" />
  </div>
</template>