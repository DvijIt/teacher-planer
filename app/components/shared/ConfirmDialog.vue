<script setup lang="ts">
import type { Component } from 'vue'
import { AlertTriangle, Loader2 } from '@lucide/vue'

withDefaults(defineProps<{
  open: boolean
  title?: string
  description?: string
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
  icon?: Component
  loading?: boolean
}>(), {
  title: 'Підтвердження',
  description: 'Ви впевнені, що хочете виконати цю дію?',
  confirmText: 'Підтвердити',
  cancelText: 'Скасувати',
  variant: 'default',
  loading: false,
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  'confirm': []
  'cancel': []
}>()

function handleConfirm() {
  emit('confirm')
}

function handleCancel() {
  emit('cancel')
  emit('update:open', false)
}
</script>

<template>
  <AlertDialog :open="open" @update:open="emit('update:open', $event)">
    <AlertDialogContent>
      <AlertDialogHeader>
        <div class="flex items-start gap-4">
          <div
            v-if="variant === 'destructive'"
            class="h-10 w-10 rounded-full bg-destructive/10 flex items-center justify-center shrink-0"
          >
            <component :is="icon || AlertTriangle" class="h-5 w-5 text-destructive" />
          </div>
          <div>
            <AlertDialogTitle>{{ title }}</AlertDialogTitle>
            <AlertDialogDescription>{{ description }}</AlertDialogDescription>
          </div>
        </div>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="loading" @click="handleCancel">
          {{ cancelText }}
        </AlertDialogCancel>
        <AlertDialogAction
          :class="variant === 'destructive' && 'bg-destructive hover:bg-destructive/90'"
          :disabled="loading"
          @click="handleConfirm"
        >
          <Loader2 v-if="loading" class="h-4 w-4 mr-2 animate-spin" />
          {{ confirmText }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
