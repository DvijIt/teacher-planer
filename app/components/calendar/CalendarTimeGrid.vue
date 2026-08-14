<script setup lang="ts">
import type { CalendarDay, HourLine } from 'vue-calendar-core'
import { computed, onMounted, useTemplateRef } from 'vue'
import { getFormatter, MS_PER_HOUR } from 'vue-calendar-core'
import CalendarTimeGutter from './CalendarTimeGutter.vue'

const props = withDefaults(
  defineProps<{
    days: CalendarDay[]
    hourLines: HourLine[]
    locale: string
    timeZone: string
    hourHeight?: number
    scrollToPercent?: number
  }>(),
  { hourHeight: 4, scrollToPercent: undefined },
)

const emit = defineEmits<{
  'slot-pointer-down': [payload: { pointerEvent: PointerEvent, day: CalendarDay }]
  'slot-pointer-move': [pointerEvent: PointerEvent]
  'slot-pointer-leave': []
}>()

const scroller = useTemplateRef<HTMLElement>('scroller')

const frameStyle = computed(() => ({
  '--calendar-hour-height': `${props.hourHeight}rem`,
  '--calendar-day-height': `calc(var(--calendar-hour-height) * ${props.hourLines.length})`,
  'gridTemplateColumns': `var(--calendar-gutter-width) repeat(${props.days.length}, minmax(0, 1fr))`,
}))

function columnStyle(day: CalendarDay) {
  const hours = day.viewport.lengthMs / MS_PER_HOUR
  return { '--calendar-line-step': `calc(var(--calendar-day-height) / ${hours})` }
}

function weekdayLabel(day: CalendarDay): string {
  return getFormatter(props.locale, { weekday: 'short', timeZone: props.timeZone })
    .format(new Date(day.bounds.startMs))
}

function dayNumberLabel(day: CalendarDay): string {
  return getFormatter(props.locale, { day: 'numeric', timeZone: props.timeZone })
    .format(new Date(day.bounds.startMs))
}

function fullDateLabel(day: CalendarDay): string {
  return getFormatter(props.locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: props.timeZone,
  }).format(new Date(day.bounds.startMs))
}

// Скрол-контейнер потрібен жестам: з нього беруться scrollTop і межі
// автоскролу. Віддаємо саме елемент, а не обгортку над ним.
defineExpose({ scrollerElement: scroller })

onMounted(() => {
  const element = scroller.value
  if (!element || props.scrollToPercent === undefined)
    return

  const column = element.querySelector<HTMLElement>('[data-calendar-column]')
  if (!column)
    return

  // Ставимо цільовий момент на третину висоти в'юпорта, а не під самий верх —
  // так видно і те, що було перед ним.
  const target
    = column.offsetTop
      + (column.offsetHeight * props.scrollToPercent) / 100
      - element.clientHeight / 3
  element.scrollTop = Math.max(0, target)
})
</script>

<template>
  <div
    ref="scroller"
    class="calendar-grid relative grid overflow-auto"
    role="grid"
    :tabindex="-1"
    :aria-colcount="days.length"
    :style="frameStyle"
    @pointermove="emit('slot-pointer-move', $event)"
    @pointerleave="emit('slot-pointer-leave')"
  >
    <div class="contents" role="row">
      <div class="sticky left-0 top-0 z-30 border-b border-r border-border bg-background" />
      <div
        v-for="(day, index) in days"
        :key="day.key"
        role="columnheader"
        :aria-colindex="index + 1"
        class="sticky top-0 z-20 flex flex-col items-center gap-1 border-b border-border bg-background py-2"
        :class="day.isWeekend && !day.isToday ? 'text-muted-foreground' : undefined"
      >
        <!--
          Видимі підписи ховаємо від скрінрідера: поруч є sr-only з повною
          датою, інакше колонка читалася б як «ПН 30 понеділок 30 березня».
        -->
        <span
          aria-hidden="true"
          class="text-[0.6875rem] uppercase leading-none tracking-wide text-muted-foreground"
        >
          {{ weekdayLabel(day) }}
        </span>
        <span
          aria-hidden="true"
          class="flex size-8 items-center justify-center rounded-full text-sm font-medium tabular-nums"
          :class="day.isToday ? 'bg-primary text-primary-foreground' : undefined"
        >
          {{ dayNumberLabel(day) }}
        </span>
        <span class="sr-only">{{ fullDateLabel(day) }}</span>
      </div>
    </div>

    <div class="contents" role="row">
      <CalendarTimeGutter :hour-lines="hourLines" class="sticky left-0 z-10" />
      <div
        v-for="(day, index) in days"
        :key="day.key"
        :data-calendar-column="day.key"
        role="gridcell"
        :aria-colindex="index + 1"
        class="calendar-column relative border-r border-border last:border-r-0"
        :class="[
          day.isWeekend ? 'bg-muted/40' : undefined,
          day.isToday ? 'calendar-column--today' : undefined,
        ]"
        :style="columnStyle(day)"
        @pointerdown="emit('slot-pointer-down', { pointerEvent: $event, day })"
      >
        <slot name="day" :day="day" :index="index" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar-grid {
  --calendar-gutter-width: 3.5rem;
  grid-template-rows: auto auto;
}

.calendar-column--today {
  background-color: var(--calendar-today);
}

.calendar-column {
  height: var(--calendar-day-height);
  /*
   * Ізолює reflow однієї колонки від решти — важливо під час drag, коли
   * зміни в одній колонці не мають перераховувати layout усього тижня.
   *
   * Саме `layout`, без `paint`: малювальна ізоляція обрізає вміст по межах
   * колонки, і подія, яку перетягують у сусідній день, просто зникала б з
   * екрана до моменту відпускання.
   */
  contain: layout;
  /*
   * Годинна сітка як фон, а не як елементи: 48 слотів × 7 днів — це 336
   * зайвих DOM-вузлів, які нічого не роблять. Клік по порожньому місцю
   * рахується з координати вказівника, а не з event.target.
   */
  background-image:
    repeating-linear-gradient(
      to bottom,
      var(--calendar-hour-line) 0,
      var(--calendar-hour-line) 1px,
      transparent 1px,
      transparent var(--calendar-line-step)
    ),
    repeating-linear-gradient(
      to bottom,
      var(--calendar-half-line) 0,
      var(--calendar-half-line) 1px,
      transparent 1px,
      transparent calc(var(--calendar-line-step) / 2)
    );
}
</style>
