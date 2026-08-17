<script setup lang="ts">
import type { Component } from 'vue'
import { Package } from '@lucide/vue'

withDefaults(defineProps<{
  icon?: Component
  title?: string
  description?: string
}>(), {
  title: 'Нічого не знайдено',
  description: 'Дані відсутні',
})
</script>

<template>
  <div class="flex flex-col items-center justify-center py-12 px-4 text-center">
    <div class="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
      <component :is="icon || Package" class="h-8 w-8 text-muted-foreground" />
    </div>
    <h3 class="text-lg font-semibold mb-1">
      {{ title }}
    </h3>
    <p class="text-sm text-muted-foreground mb-4 max-w-sm">
      {{ description }}
    </p>
    <slot />
  </div>
</template>
