<script setup lang="ts" generic="TMeta">
import type { CalendarDay, MonthBar, NormalizedEvent } from 'vue-calendar-core'
import { useElementSize } from '@vueuse/core'
import { computed, useTemplateRef } from 'vue'
import { computeMonthLanes, countHiddenPerColumn, formatTimeRange, getFormatter, useCalendarMessages } from 'vue-calendar-core'

const props = defineProps<{
  days: CalendarDay[]
  locale: string
  timeZone: string
  events: Map<string, NormalizedEvent<TMeta>>
}>()

const emit = defineEmits<{
  'select-event': [payload: { event: NormalizedEvent<TMeta>, rect: DOMRect }]
  'select-day': [day: CalendarDay]
}>()

const messages = useCalendarMessages()

/**
 * Розміри доріжок живуть у JS, а не в CSS.
 *
 * За ними рахується, скільки смуг влізе в клітинку, — а рахувати це можна
 * лише в тих самих одиницях, у яких вимірюється рядок.
 */
const DAY_NUMBER_PX = 28
const LANE_PX = 22
const MORE_CHIP_PX = 20

const body = useTemplateRef<HTMLElement>('body')
const { height: bodyHeight } = useElementSize(body)

const weeks = computed(() => {
  const rows: CalendarDay[][] = []
  for (let index = 0; index < props.days.length; index += 7) {
    rows.push(props.days.slice(index, index + 7))
  }
  return rows
})

/**
 * Скільки доріжок фізично влазить у рядок.
 *
 * Береться з фактичної висоти: у місяці на шість тижнів клітинки нижчі, ніж
 * у місяці на п'ять, і жорстко зашите число ховало б події там, де для них
 * є місце.
 */
const capacity = computed(() => {
  const rowHeight = bodyHeight.value / Math.max(weeks.value.length, 1)
  if (!rowHeight)
    return 3
  return Math.max(1, Math.floor((rowHeight - DAY_NUMBER_PX) / LANE_PX))
})

const rows = computed(() =>
  weeks.value.map((week) => {
    const bars = computeMonthLanes(props.events.values(), week)
    const laneCount = bars.length === 0 ? 0 : Math.max(...bars.map(bar => bar.lane)) + 1

    // Місце під «+N ще» віднімається лише тоді, коли є що ховати. Резервувати
    // його завжди означало б втрачати цілий рядок подій у кожному тижні,
    // де нічого не переповнюється.
    const visibleLanes = laneCount > capacity.value
      ? Math.max(0, capacity.value - Math.ceil(MORE_CHIP_PX / LANE_PX))
      : capacity.value

    return {
      week,
      visibleLanes,
      visible: bars.filter(bar => bar.lane < visibleLanes),
      hidden: countHiddenPerColumn(bars, visibleLanes, week.length),
    }
  }),
)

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

function barStyle(bar: MonthBar<TMeta>) {
  return {
    left: `calc(${(bar.startIndex / 7) * 100}% + 2px)`,
    width: `calc(${(bar.span / 7) * 100}% - 4px)`,
    top: `${DAY_NUMBER_PX + bar.lane * LANE_PX}px`,
  }
}

function moreStyle(columnIndex: number, visibleLanes: number) {
  return {
    left: `calc(${(columnIndex / 7) * 100}% + 2px)`,
    width: `calc(${(1 / 7) * 100}% - 4px)`,
    top: `${DAY_NUMBER_PX + visibleLanes * LANE_PX}px`,
  }
}

/**
 * Смуга заливається кольором, лише коли вона справді смуга — тобто триває
 * більше за добу. Одноденна подія показується крапкою з часом, як у решті
 * календарів: суцільний прямокутник на одну клітинку читається як «весь день».
 */
function isSpanning(bar: MonthBar<TMeta>): boolean {
  return bar.span > 1 || bar.continuesBefore || bar.continuesAfter
}

function timeLabel(bar: MonthBar<TMeta>): string {
  return formatTimeRange(bar.event.startMs, bar.event.startMs, props.locale, props.timeZone)
}

function onSelect(bar: MonthBar<TMeta>, mouseEvent: MouseEvent) {
  const element = mouseEvent.currentTarget as HTMLElement
  emit('select-event', { event: bar.event, rect: element.getBoundingClientRect() })
}
</script>

<template>
  <div class="flex min-h-0 flex-col" role="grid" :aria-colcount="7">
    <div class="grid grid-cols-7 border-b border-border" role="row">
      <div
        v-for="day in weeks[0]"
        :key="day.key"
        role="columnheader"
        class="py-2 text-center text-[0.6875rem] uppercase tracking-wide text-muted-foreground"
      >
        {{ weekdayLabel(day) }}
      </div>
    </div>

    <div
      ref="body"
      class="grid min-h-0 flex-1"
      :style="{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }"
    >
      <div
        v-for="row in rows"
        :key="row.week[0]!.key"
        role="row"
        class="relative border-b border-border last:border-b-0"
      >
        <div class="grid h-full grid-cols-7">
          <div
            v-for="day in row.week"
            :key="day.key"
            role="gridcell"
            class="min-w-0 border-r border-border last:border-r-0"
            :class="[
              day.isWeekend ? 'bg-muted/40' : undefined,
              day.isCurrentMonth ? undefined : 'bg-muted/20',
            ]"
          >
            <button
              type="button"
              class="mx-auto mt-1 flex size-6 items-center justify-center rounded-full text-xs font-medium tabular-nums transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              :class="[
                day.isToday ? 'bg-primary text-primary-foreground hover:bg-primary' : undefined,
                day.isCurrentMonth ? undefined : 'text-muted-foreground',
              ]"
              :aria-label="fullDateLabel(day)"
              @click="emit('select-day', day)"
            >
              {{ dayNumberLabel(day) }}
            </button>
          </div>
        </div>

        <button
          v-for="bar in row.visible"
          :key="bar.key"
          type="button"
          class="month-bar absolute flex h-[var(--month-lane-height)] items-center gap-1 overflow-hidden px-1.5 text-start text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          :class="[
            `month-bar--${bar.event.color ?? 'slate'}`,
            isSpanning(bar) ? 'month-bar--filled' : 'hover:bg-accent',
            bar.continuesBefore ? 'rounded-s-none' : 'rounded-s-sm',
            bar.continuesAfter ? 'rounded-e-none' : 'rounded-e-sm',
          ]"
          :style="barStyle(bar)"
          :aria-label="`${bar.event.title}, ${fullDateLabel(row.week[bar.startIndex]!)}`"
          @click="onSelect(bar, $event)"
        >
          <span v-if="!isSpanning(bar)" class="size-1.5 shrink-0 rounded-full bg-current" />
          <span class="truncate font-medium">{{ bar.event.title }}</span>
          <span v-if="!isSpanning(bar)" class="shrink-0 tabular-nums opacity-70">
            {{ timeLabel(bar) }}
          </span>
        </button>

        <template v-for="(count, columnIndex) in row.hidden" :key="columnIndex">
          <button
            v-if="count > 0"
            type="button"
            class="absolute h-[var(--month-lane-height)] truncate rounded-sm px-1.5 text-start text-xs text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :style="moreStyle(columnIndex, row.visibleLanes)"
            @click="emit('select-day', row.week[columnIndex]!)"
          >
            {{ messages.moreEvents(count) }}
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.month-bar {
  --month-lane-height: 22px;
  color: color-mix(in oklab, var(--accent) 82%, var(--foreground));
}

.month-bar--filled {
  background-color: var(--accent);
  color: var(--background);
}

.month-bar--filled:hover {
  background-color: color-mix(in oklab, var(--accent) 85%, var(--foreground));
}

:global(.dark) .month-bar {
  color: color-mix(in oklab, var(--accent) 35%, var(--foreground));
}

.month-bar--blue { --accent: var(--event-blue); }
.month-bar--green { --accent: var(--event-green); }
.month-bar--red { --accent: var(--event-red); }
.month-bar--amber { --accent: var(--event-amber); }
.month-bar--violet { --accent: var(--event-violet); }
.month-bar--slate { --accent: var(--event-slate); }
</style>
