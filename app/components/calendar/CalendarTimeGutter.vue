<script setup lang="ts">
import { computed } from 'vue'
import { formatHour } from '~/utils/calendar'

interface Props {
  /**
   * Total number of hours to display (default 24)
   */
  hoursCount?: number
  /**
   * Height of each hour slot in pixels (default 60)
   */
  slotHeightPx?: number
}

const props = withDefaults(defineProps<Props>(), {
  hoursCount: 24,
  slotHeightPx: 60,
})

const hours = computed(() => {
  return Array.from({ length: props.hoursCount }, (_, i) => i)
})
</script>

<template>
  <div
    class="sticky left-0 top-0 z-20 w-16 flex-shrink-0 border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-950"
    :style="{ minWidth: '64px' }"
  >
    <!-- Empty space for header alignment -->
    <div class="border-b border-gray-200 dark:border-gray-700" :style="{ height: '48px' }"></div>

    <!-- Hour labels -->
    <div
      v-for="hour in hours"
      :key="`hour-${hour}`"
      class="border-b border-gray-200 px-2 py-1 text-center text-xs font-medium text-gray-600 dark:border-gray-700 dark:text-gray-400"
      :style="{ height: `${slotHeightPx * 2}px`, lineHeight: '1.25rem' }"
    >
      {{ formatHour(hour) }}
    </div>
  </div>
</template>
