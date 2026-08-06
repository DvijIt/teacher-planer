<script setup lang="ts">
import { ref } from 'vue'
import CalendarTimeGrid from '~/components/calendar/CalendarTimeGrid.vue'
import { startOfWeek } from 'date-fns'

// Get week starting from Monday
const weekStartDate = ref(startOfWeek(new Date(), { weekStartsOn: 1 }))
</script>

<template>
  <div class="p-6">
    <div class="mb-4">
      <h1 class="text-3xl font-bold mb-2">🗓️ Calendar Grid — Phase 2 & 3 Test</h1>
      <p class="text-gray-600 dark:text-gray-400">
        Тестова сторінка для перегляду CalendarTimeGrid з mock событиями.
        События 3 & 4 перекриваються (14:30–15:30 та 15:00–16:00 UTC) — мають 50% ширину кожна.
      </p>
    </div>

    <div class="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
      <CalendarTimeGrid
        :week-start-date="weekStartDate"
        :slot-duration-minutes="15"
        :slot-height-px="60"
        :work-hours-start="6"
        :work-hours-end="22"
      />
    </div>

    <div class="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
      <h2 class="font-bold text-blue-900 dark:text-blue-200 mb-2">📋 Інформація про mock события:</h2>
      <ul class="text-sm text-blue-800 dark:text-blue-300 space-y-1">
        <li>🟦 <strong>Event 1</strong>: 09:00–10:00 UTC (Thu) — 100% ширина</li>
        <li>🟩 <strong>Event 2</strong>: 10:15–11:30 UTC (Thu) — 100% ширина</li>
        <li>🟨 <strong>Event 3</strong>: 14:30–15:30 UTC (Fri) — <strong>50% ширина</strong> (перекриває Event 4)</li>
        <li>🟪 <strong>Event 4</strong>: 15:00–16:00 UTC (Fri) — <strong>50% ширина</strong> (перекриває Event 3)</li>
        <li>🟪 <strong>Event 5</strong>: 11:00–12:00 UTC (Sat) — 100% ширина</li>
      </ul>
    </div>
  </div>
</template>
