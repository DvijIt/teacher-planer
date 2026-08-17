<script setup lang="ts">
import type { HourLine } from 'vue-calendar-core'

defineProps<{ hourLines: HourLine[] }>()
</script>

<template>
  <!--
    Шкала часу — візуальний орієнтир. Скрінрідеру вона читалася б як потік
    голих чисел, а час події він і так отримає з самої картки події.
  -->
  <div aria-hidden="true" class="calendar-gutter relative border-r border-border bg-background">
    <span
      v-for="(line, index) in hourLines"
      :key="line.ms"
      class="absolute right-2 select-none text-[0.6875rem] leading-none tabular-nums text-muted-foreground"
      :class="index === 0 ? 'top-1' : '-translate-y-1/2'"
      :style="index === 0 ? undefined : { top: `${line.percent}%` }"
    >
      {{ line.label }}
    </span>
  </div>
</template>

<style scoped>
.calendar-gutter {
  height: var(--calendar-day-height);
  width: var(--calendar-gutter-width);
}
</style>
