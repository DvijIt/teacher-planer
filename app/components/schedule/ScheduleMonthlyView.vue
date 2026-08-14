<script setup lang="ts">
import type { Lesson } from '~~/types'
import { eachDayOfInterval, endOfMonth, endOfWeek, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'

interface Props {
  lessons: Lesson[]
  date: Date
}

const props = defineProps<Props>()

const emit = defineEmits<{
  dayClick: [date: Date]
}>()

const monthStart = startOfMonth(props.date)
const monthEnd = endOfMonth(props.date)
const calendarStart = startOfWeek(monthStart)
const calendarEnd = endOfWeek(monthEnd)

const calendarDays = eachDayOfInterval({
  start: calendarStart,
  end: calendarEnd,
})

const isCurrentMonth = (date: Date) => isSameMonth(date, props.date)

function getLessonsForDay(date: Date) {
  const dayStart = new Date(date.setHours(0, 0, 0, 0))
  const dayEnd = new Date(date.setHours(23, 59, 59, 999))

  return props.lessons.filter((lesson) => {
    const lessonDate = new Date(lesson.start_time)
    return lessonDate >= dayStart && lessonDate <= dayEnd && !lesson.is_cancelled
  })
}
</script>

<template>
  <div class="overflow-x-auto rounded-md border border-gray-300 dark:border-gray-600">
    <div class="grid gap-0 border-b border-gray-300 dark:border-gray-600" style="grid-template-columns: repeat(7, 1fr)">
      <div
        v-for="day in ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']"
        :key="day"
        class="p-2 font-medium text-center text-xs bg-gray-50 dark:bg-gray-800 border-r border-gray-300 dark:border-gray-600"
      >
        {{ day }}
      </div>
    </div>

    <div class="grid gap-0" style="grid-template-columns: repeat(7, 1fr); grid-auto-rows: 100px">
      <div
        v-for="(date, i) in calendarDays"
        :key="i"
        class="p-1 border border-gray-300 dark:border-gray-600 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
        :class="!isCurrentMonth(date) && 'bg-gray-50 dark:bg-gray-800 opacity-50'"
        @click="$emit('dayClick', date)"
      >
        <div class="font-medium text-sm mb-1">
          {{ date.getDate() }}
        </div>
        <div class="text-xs space-y-1 overflow-y-auto max-h-[70px]">
          <div
            v-for="lesson in getLessonsForDay(date)"
            :key="lesson.id"
            class="truncate text-indigo-600 dark:text-indigo-400"
          >
            {{ lesson.title || 'Без назви' }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
