<script setup lang="ts">
definePageMeta({ middleware: ['auth'] })
useHead({ title: 'Підписка' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">
      Підписка
    </h1>
    <p class="text-muted-foreground">
      Реалізація — specs/12-tasks-roadmap.md, Фаза 1.8.
    </p>
  </div>
</template>
