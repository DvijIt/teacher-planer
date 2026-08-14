<script setup lang="ts">
import type { TimeBounds } from 'vue-calendar-core'
import { computed } from 'vue'
import { msToPercent } from 'vue-calendar-core'

const props = defineProps<{
  /** Видимі межі доби — та сама база, що й у карток подій. */
  bounds: TimeBounds
  nowMs: number
}>()

/**
 * Лінія малюється, лише коли поточний час справді видно.
 *
 * За межами робочих годин її позиція не має сенсу: у вікні 09:00–18:00
 * восьма ранку — це від'ємний відсоток.
 */
const isVisible = computed(
  () => props.nowMs >= props.bounds.startMs && props.nowMs <= props.bounds.endMs,
)

const style = computed(() => ({ top: `${msToPercent(props.nowMs, props.bounds)}%` }))
</script>

<template>
  <!--
    Не інтерактивна і не озвучується: час на сітці й так підписаний у
    шкалі зліва, а для скрінрідера це був би шум на кожній колонці.
  -->
  <div
    v-if="isVisible"
    aria-hidden="true"
    class="current-time-line pointer-events-none absolute inset-x-0 z-[3] -translate-y-1/2"
    :style="style"
  >
    <span class="absolute -start-1 top-1/2 size-2.5 -translate-y-1/2 rounded-full" />
  </div>
</template>

<style scoped>
.current-time-line {
  border-top: 2px solid var(--calendar-now);
}

.current-time-line span {
  background-color: var(--calendar-now);
}
</style>
