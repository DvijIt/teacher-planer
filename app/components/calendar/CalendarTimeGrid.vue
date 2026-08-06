<script setup lang="ts">
import { computed } from 'vue'
import type { CalendarGridConfig } from '~/types/calendar'
import { useCalendarGrid } from '~/composables/calendar/useCalendarGrid'
import CalendarTimeGutter from './CalendarTimeGutter.vue'

interface Props {
  config: CalendarGridConfig
  /**
   * Height of each 30-min slot in pixels (default 60)
   */
  slotHeightPx?: number
}

const props = withDefaults(defineProps<Props>(), {
  slotHeightPx: 60,
})

const emit = defineEmits<{
  cellClick: [{ dayOffset: number; slotIndex: number }]
}>()

const { columns } = useCalendarGrid(props.config)

const totalSlotHeight = computed(() => {
  const slotsPerDay = 48 // 24 hours × 2 (30-min intervals)
  return slotsPerDay * props.slotHeightPx
})

const headerHeight = 48 // px, for day labels

const handleCellClick = (dayOffset: number, slotIndex: number) => {
  emit('cellClick', { dayOffset, slotIndex })
}
</script>

<template>
  <div class="flex overflow-auto rounded-lg border border-gray-200 dark:border-gray-700">
    <!-- Time gutter (sticky left) -->
    <CalendarTimeGutter :slot-height-px="slotHeightPx" />

    <!-- Grid container -->
    <div class="flex-1 overflow-x-auto">
      <!-- Header: day labels (sticky top) -->
      <div
        class="sticky top-0 z-10 grid gap-0 border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900"
        :style="{ gridTemplateColumns: `repeat(7, 1fr)`, borderRightWidth: '1px' }"
      >
        <div
          v-for="(column, dayIdx) in columns"
          :key="`day-header-${dayIdx}`"
          class="flex items-center justify-center border-r border-gray-200 px-2 py-3 text-center text-sm font-medium dark:border-gray-700"
          :class="[
            'text-gray-700 dark:text-gray-300',
            column.isToday && 'bg-blue-50 dark:bg-blue-900/20 font-semibold text-blue-600 dark:text-blue-400',
          ]"
          :style="{ minHeight: `${headerHeight}px` }"
        >
          {{ column.label }}
        </div>
      </div>

      <!-- Grid: time slots -->
      <div
        class="grid gap-0"
        :style="{
          gridTemplateColumns: `repeat(7, 1fr)`,
          gridAutoRows: `${slotHeightPx}px`,
        }"
      >
        <template v-for="(column, dayIdx) in columns" :key="`day-${dayIdx}`">
          <div
            v-for="(slot, slotIdx) in column.slots"
            :key="`slot-${dayIdx}-${slotIdx}`"
            class="border-b border-r border-gray-200 p-1 dark:border-gray-700 dark:bg-gray-950 hover:bg-gray-50 dark:hover:bg-gray-800"
            :class="[
              !slot.isWorkHour && 'bg-gray-50 dark:bg-gray-900/50',
              column.isToday && 'bg-blue-50/50 dark:bg-blue-900/10',
            ]"
            :data-day="dayIdx"
            :data-slot="slotIdx"
            @click="handleCellClick(dayIdx, slotIdx)"
          >
            <!-- Slot content will be populated by events in Phase 2 -->
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
