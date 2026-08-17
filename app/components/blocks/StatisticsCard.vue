<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const props = defineProps<{
  icon: Component
  value: string | number
  title: string
  changePercentage?: string
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <Card :class="cn('gap-4', props.class)">
    <CardHeader class="flex items-center">
      <div class="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-md">
        <slot name="icon">
          <component :is="props.icon" class="h-4 w-4" />
        </slot>
      </div>
      <span class="text-2xl">{{ value }}</span>
    </CardHeader>
    <CardContent class="flex flex-col gap-2">
      <span class="font-semibold">{{ title }}</span>
      <p v-if="changePercentage" class="space-x-2">
        <span class="text-sm">{{ changePercentage }}</span>
        <span class="text-muted-foreground text-sm">than last week</span>
      </p>
    </CardContent>
  </Card>
</template>
