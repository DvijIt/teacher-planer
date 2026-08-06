<script setup lang="ts">
import { computed } from 'vue'
import { useCalendarEvents } from '~/composables/calendar/useCalendarEvents'
import { useCalendarGrid } from '~/composables/calendar/useCalendarGrid'
import type { CalendarGridConfig } from '~/types/calendar'
import { getGridRowSpan, getGridRowStart } from '~/utils/calendar'
import CalendarEventCard from './CalendarEventCard.vue'
import CalendarTimeGutter from './CalendarTimeGutter.vue'

interface Props {
  weekStartDate: Date
  /**
   * Duration of each time slot in minutes (default 15)
   */
  slotDurationMinutes?: number
  /**
   * Height of each slot in pixels (default 60)
   */
  slotHeightPx?: number
  /**
   * First hour of the working day, inclusive (default 0).
   * Slots outside workHoursStart–workHoursEnd are shaded.
   */
  workHoursStart?: number
  /**
   * End hour of the working day, exclusive (default 24).
   */
  workHoursEnd?: number
}

const props = withDefaults(defineProps<Props>(), {
  slotDurationMinutes: 15,
  slotHeightPx: 60,
  workHoursStart: 0,
  workHoursEnd: 24,
})

const emit = defineEmits<{
  cellClick: [{ dayOffset: number; slotIndex: number }]
}>()

const config = computed<CalendarGridConfig>(() => ({
  weekStartDate: props.weekStartDate,
  slotDurationMinutes: props.slotDurationMinutes,
  workHoursStart: props.workHoursStart,
  workHoursEnd: props.workHoursEnd,
}))

const { columns, slotDuration } = useCalendarGrid(() => config.value)
const { events } = useCalendarEvents()

const slotsPerDay = computed(() => {
  const duration = slotDuration.value
  return Math.ceil((24 * 60) / duration)
})

const totalSlotHeight = computed(() => {
  return slotsPerDay.value * props.slotHeightPx
})

const headerHeight = 48 // px, for day labels

// Events are absolutely positioned inside the (position: relative) grid
// container, so each card's containing block is the grid *area* it is placed
// into. `dayColumn` pins that area to a single day; without it the card's
// implicit area spans the full 7-column width and `width: 100%` smears the
// event across the whole week.
// Events outside the displayed week (dayColumn === -1) are dropped rather than
// silently rendered in Monday's column.
// const positionedEvents = computed<PositionedEvent[]>(() => {
//   return events.value
//     .map(event => ({
//       ...event,
//       dayColumn: getEventDayColumn(event, columns.value),
//       column: 0,
//       totalColumns: 1,
//       top: 0,
//       height: 0,
//       left: 0,
//       width: 100,
//     }))
//     .filter(event => event.dayColumn >= 0)
// })
const positionedEvents = computed(() => {
  const layout = useEventLayout(events.value)
  return layout
    .map(event => ({
      ...event,
      dayColumn: getEventDayColumn(event, columns.value),
    }))
    .filter(event => event.dayColumn >= 0)
})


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
        :style="{ gridTemplateColumns: `repeat(7, 1fr)`, borderRightWidth: '1px' }">
        <div v-for="(column, dayIdx) in columns" :key="`day-header-${dayIdx}`"
          class="flex items-center justify-center border-r border-gray-200 px-2 py-3 text-center text-sm font-medium dark:border-gray-700"
          :class="[
            'text-gray-700 dark:text-gray-300',
            column.isToday && 'bg-blue-50 dark:bg-blue-900/20 font-semibold text-blue-600 dark:text-blue-400',
          ]" :style="{ minHeight: `${headerHeight}px` }">
          {{ column.label }}
        </div>
      </div>

      <!-- Grid: time slots -->
      <!--
        Slot-major DOM order (outer loop: slots, inner loop: days) with
        default grid-auto-flow: row and explicit gridTemplateRows creates
        the correct layout: each day column fills top-to-bottom with time slots.
        DOM index i = slotIdx*7 + dayIdx places naturally in row flow:
        col = i % 7 = dayIdx, row = floor(i/7) = slotIdx.
      -->
      <div class="relative grid gap-0" :style="{
        gridTemplateColumns: `repeat(7, 1fr)`,
        gridTemplateRows: `repeat(${slotsPerDay}, ${slotHeightPx}px)`,
      }">
        <template v-for="(slot, slotIdx) in columns[0]?.slots ?? []" :key="`slot-${slotIdx}`">
          <div v-for="(column, dayIdx) in columns" :key="`slot-${slotIdx}-day-${dayIdx}`"
            class="border-b border-r border-gray-200 p-1 dark:border-gray-700 dark:bg-gray-950 hover:bg-gray-50 dark:hover:bg-gray-800"
            :class="[
              !column.slots[slotIdx]?.isWorkHour && 'bg-gray-50 dark:bg-gray-900/50',
              column.isToday && 'bg-blue-50/50 dark:bg-blue-900/10',
            ]" :data-day="dayIdx" :data-slot="slotIdx" @click="handleCellClick(dayIdx, slotIdx)">
            <!-- Slot content will be populated by events in Phase 2 -->
          </div>
        </template>

        <!-- Event cards (rendered on top of grid) -->
        <CalendarEventCard v-for="event in positionedEvents" :key="event.id" :event="event"
          :grid-column="event.dayColumn + 1" :grid-row-start="getGridRowStart(event, columns, slotDuration)"
          :grid-row-span="getGridRowSpan(event, slotDuration)" />
      </div>
    </div>
  </div>
</template>
