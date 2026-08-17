<script setup lang="ts">
import { AlertCircle, RefreshCw } from '@lucide/vue'

defineProps<{
  title?: string
  message?: string
  retryable?: boolean
}>()

const emit = defineEmits<{
  retry: []
}>()
</script>

<template>
  <div class="flex flex-col items-center justify-center py-12 px-4 text-center">
    <div class="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
      <AlertCircle class="h-8 w-8 text-destructive" />
    </div>
    <h3 class="text-lg font-semibold mb-1">
      {{ title || 'Помилка' }}
    </h3>
    <p class="text-sm text-muted-foreground mb-4 max-w-sm">
      {{ message || 'Щось пішло не так' }}
    </p>
    <Button
      v-if="retryable"
      variant="outline"
      size="sm"
      class="gap-2"
      @click="emit('retry')"
    >
      <RefreshCw class="h-4 w-4" />
      Спробувати знову
    </Button>
    <slot />
  </div>
</template>
