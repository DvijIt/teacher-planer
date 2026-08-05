<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Групи' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Групи</h1>
    <p class="text-muted-foreground">Реалізація — specs/12-tasks-roadmap.md, Фаза 1.4.</p>
  </div>
</template>
