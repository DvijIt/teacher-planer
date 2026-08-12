<script setup lang="ts">

definePageMeta({
  middleware: undefined,
  layout: 'blank'
})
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

    </div>

  </div>
</template>
