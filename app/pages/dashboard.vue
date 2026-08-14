<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Дашборд' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">
      Дашборд
    </h1>
    <p class="text-muted-foreground">
      Реалізація — specs/12-tasks-roadmap.md, Фаза 1.9.
    </p>
  </div>
</template>
