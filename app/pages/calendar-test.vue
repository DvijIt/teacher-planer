<script setup lang="ts">
import LessonCalendar from '@/components/schedule/LessonCalendar.vue'

useHead({ title: 'Календар' })

const filterGroupId = ref('')
const filterStudentId = ref('')
</script>

<template>
  <LessonCalendar
    :group-id="filterGroupId || undefined"
    :student-id="filterStudentId || undefined"
    locale="uk-UA"
  />
</template>
