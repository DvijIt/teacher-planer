<script setup lang="ts">
import { Loader2 } from '@lucide/vue'

withDefaults(defineProps<{
  text?: string
  size?: 'sm' | 'md' | 'lg'
}>(), {
  size: 'md',
})

const sizeClasses = {
  sm: 'h-5 w-5',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
}
</script>

<template>
  <div class="flex flex-col items-center justify-center py-12 px-4">
    <Loader2 class="animate-spin text-primary" :class="[sizeClasses[size]]" />
    <p v-if="text" class="mt-4 text-sm text-muted-foreground">
      {{ text }}
    </p>
  </div>
</template>
