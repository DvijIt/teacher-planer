<script setup lang="ts">
import type { Lesson } from '~~/types'
import type { GroupWithMembers } from '~~/types/extended'
import { addDays, format, startOfWeek } from 'date-fns'
import LessonCard from './LessonCard.vue'

interface Props {
  lessons: Lesson[]
  groups: GroupWithMembers[]
  startDate: Date
}

const props = defineProps<Props>()

const emit = defineEmits<{
  cellClick: [{ dayOffset: number, hour: number }]
  lessonClick: [lesson: Lesson]
}>()

const weekStart = startOfWeek(props.startDate)

const weekDays = Array.from({ length: 7 }).map((_, i) => {
  const date = addDays(weekStart, i)
  return format(date, 'EEEEEE d MMM')
})

function getLessonsForCell(dayOffset: number, hour: number) {
  const cellDate = addDays(weekStart, dayOffset - 1)
  const cellStart = new Date(cellDate.setHours(hour, 0, 0, 0))
  const cellEnd = new Date(cellDate.setHours(hour + 1, 0, 0, 0))

  return props.lessons.filter((lesson) => {
    const lessonStart = new Date(lesson.start_time)
    const lessonEnd = new Date(lesson.end_time)
    return lessonStart < cellEnd && lessonEnd > cellStart && !lesson.is_cancelled
  })
}

function getGroupColor(lesson: Lesson) {
  if (!lesson.group_id)
    return undefined
  const group = props.groups.find(g => g.id === lesson.group_id)
  return group?.color
}
</script>

<template>
  <div class="overflow-x-auto rounded-md border border-gray-300 dark:border-gray-600">
    <!-- Header: days of week -->
    <div
      class="grid gap-0 border-b border-gray-300 dark:border-gray-600"
      style="grid-template-columns: 60px repeat(7, 1fr)"
    >
      <div class="p-2 font-medium text-xs text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800" />
      <div
        v-for="day in weekDays"
        :key="day"
        class="p-2 font-medium text-xs text-center bg-gray-50 dark:bg-gray-800 border-r border-gray-300 dark:border-gray-600"
      >
        {{ day }}
      </div>
    </div>

    <!-- Grid: 24 hours × 7 days -->
    <div
      class="grid gap-0"
      :style="{
        gridTemplateColumns: '60px repeat(7, 1fr)',
        gridAutoRows: '60px',
      }"
    >
      <!-- Time labels + cells -->
      <template v-for="hour in 24" :key="`hour-${hour}`">
        <!-- Hour label -->
        <div
          class="p-1 text-xs font-medium text-gray-600 dark:text-gray-400 border-b border-r border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800"
        >
          {{ String(hour).padStart(2, '0') }}:00
        </div>

        <!-- 7 cells for this hour -->
        <div
          v-for="dayOffset in 7"
          :key="`${hour}-${dayOffset}`"
          class="p-1 border-b border-r border-gray-300 dark:border-gray-600 dark:bg-gray-900 overflow-hidden hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors"
          :data-day="dayOffset"
          :data-hour="hour"
          @click="$emit('cellClick', { dayOffset, hour })"
        >
          <!-- Lessons in this cell -->
          <div v-for="lesson in getLessonsForCell(dayOffset, hour)" :key="lesson.id" class="mb-1">
            <LessonCard
              :lesson="lesson"
              :group-color="getGroupColor(lesson)"
              @click.stop="$emit('lessonClick', lesson)"
            />
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
