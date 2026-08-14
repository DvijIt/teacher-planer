<script setup lang="ts">
import type { Lesson } from '~~/types'
import type { GroupWithMembers } from '~~/types/extended'
import { addDays, addMonths, addWeeks, format, startOfMonth, startOfToday } from 'date-fns'
import { computed, ref } from 'vue'
import ScheduleMonthlyView from './ScheduleMonthlyView.vue'
import ScheduleWeeklyView from './ScheduleWeeklyView.vue'

interface Props {
  lessons: Lesson[]
  groups: GroupWithMembers[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  createLesson: [{ date: Date }]
  editLesson: [lesson: Lesson]
}>()

const viewMode = ref<'weekly' | 'monthly'>('weekly')
const currentDate = ref(startOfToday())

const formatCurrentPeriod = computed(() => {
  if (viewMode.value === 'weekly') {
    const end = addDays(currentDate.value, 6)
    return `${format(currentDate.value, 'd MMM')} - ${format(end, 'd MMM yyyy')}`
  }
  else {
    return format(startOfMonth(currentDate.value), 'MMMM yyyy')
  }
})

function prevPeriod() {
  if (viewMode.value === 'weekly') {
    currentDate.value = addWeeks(currentDate.value, -1)
  }
  else {
    currentDate.value = addMonths(currentDate.value, -1)
  }
}

function nextPeriod() {
  if (viewMode.value === 'weekly') {
    currentDate.value = addWeeks(currentDate.value, 1)
  }
  else {
    currentDate.value = addMonths(currentDate.value, 1)
  }
}

function today() {
  currentDate.value = startOfToday()
}

function onCellClick(info: { dayOffset: number, hour: number }) {
  const date = addDays(currentDate.value, info.dayOffset - 1)
  date.setHours(info.hour, 0, 0, 0)
  emit('createLesson', { date })
}

function onDayClick(date: Date) {
  emit('createLesson', { date })
}

function onLessonClick(lesson: Lesson) {
  emit('editLesson', lesson)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Controls -->
    <div class="flex items-center justify-between">
      <div class="flex gap-2">
        <button
          class="px-3 py-1 text-sm rounded-md"
          :class="[
            viewMode === 'weekly'
              ? 'bg-indigo-600 text-white'
              : 'border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300',
          ]"
          @click="viewMode = 'weekly'"
        >
          Тижневий
        </button>
        <button
          class="px-3 py-1 text-sm rounded-md"
          :class="[
            viewMode === 'monthly'
              ? 'bg-indigo-600 text-white'
              : 'border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300',
          ]"
          @click="viewMode = 'monthly'"
        >
          Місячний
        </button>
      </div>

      <!-- Navigation -->
      <div class="flex items-center gap-2">
        <button class="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md" @click="prevPeriod">
          ← Назад
        </button>
        <span class="text-sm font-medium min-w-[200px] text-center">
          {{ formatCurrentPeriod }}
        </span>
        <button class="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md" @click="nextPeriod">
          Вперед →
        </button>
        <button class="px-2 py-1 text-sm bg-indigo-600 text-white rounded-md" @click="today">
          Сьогодні
        </button>
      </div>
    </div>

    <!-- Calendar view -->
    <ScheduleWeeklyView
      v-if="viewMode === 'weekly'"
      :lessons="lessons"
      :groups="groups"
      :start-date="currentDate"
      @cell-click="onCellClick"
      @lesson-click="onLessonClick"
    />
    <ScheduleMonthlyView
      v-else
      :lessons="lessons"
      :date="currentDate"
      @day-click="onDayClick"
    />
  </div>
</template>
