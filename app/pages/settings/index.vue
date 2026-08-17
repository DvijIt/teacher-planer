<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Налаштування' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">
      Налаштування
    </h1>
    <p class="text-muted-foreground">
      Профіль вчителя — деталі не заплановані окремим пунктом roadmap, додати за потреби.
    </p>
  </div>
</template>
