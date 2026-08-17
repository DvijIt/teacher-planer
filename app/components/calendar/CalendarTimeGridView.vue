<script setup lang="ts" generic="TMeta">
import type { CalendarDay, ColumnRect, DayKey, EventSegment, GestureStartPayload, HourLine, NormalizedEvent, PositionedSegment, SlotDraft } from 'vue-calendar-core'
/**
 * Сітка з подіями для week і day view.
 *
 * Різниці між ними немає: усе визначає довжина `days`. Окремий компонент для
 * одного дня був би тим самим кодом із іншою назвою.
 */
import { computed, shallowRef, useTemplateRef } from 'vue'
import { buildDaySegments, computeEventLayout, computeNudge, durationToPercent, formatTimeRange, getFormatter, msToPercent, useCalendarMessages, useCurrentTime, useEventDrag, useRovingFocus, useSlotHover, useSlotSelection } from 'vue-calendar-core'
import CalendarCurrentTimeLine from './CalendarCurrentTimeLine.vue'
import CalendarEventCard from './CalendarEventCard.vue'
import CalendarTimeGrid from './CalendarTimeGrid.vue'

const props = defineProps<{
  days: CalendarDay[]
  hourLines: HourLine[]
  locale: string
  timeZone: string
  events: Map<string, NormalizedEvent<TMeta>>
  scrollToPercent?: number
  isLoading?: boolean
  isEventReadOnly?: (event: NormalizedEvent<TMeta>) => boolean
}>()

const emit = defineEmits<{
  'select-event': [payload: { event: NormalizedEvent<TMeta>, rect: DOMRect }]
  'change-times': [payload: { event: NormalizedEvent<TMeta>, startMs: number, endMs: number }]
  'create-in-slot': [draft: SlotDraft]
}>()

/** Транзит слота картки від CalendarRoot униз. Типи — джерело в CalendarEventCard. */
defineSlots<{
  'event-content'?: (props: {
    event: NormalizedEvent<TMeta>
    segment: EventSegment<TMeta>
    timeLabel: string
    isCompact: boolean
    timeAttrs: { 'data-event-time': string }
  }) => unknown
}>()

const grid = useTemplateRef<InstanceType<typeof CalendarTimeGrid>>('grid')
const nowMs = useCurrentTime()
const messages = useCalendarMessages()

/**
 * Скелет показуємо лише на першому завантаженні.
 *
 * При переході між тижнями події вже є на екрані, і підміняти їх сірими
 * плитками означало б блимати на кожній навігації.
 */
const isFirstLoad = computed(() => props.isLoading && props.events.size === 0)

/**
 * Денний індекс і розкладка перебудовуються лише при зміні подій або
 * діапазону. Колонки читають з мапи за ключем, а не фільтрують увесь набір.
 */
const layoutByDay = computed(() => {
  const segments = buildDaySegments(props.events.values(), props.days)
  const layout = new Map<DayKey, PositionedSegment<TMeta>[]>()
  for (const [dayKey, daySegments] of segments) {
    layout.set(dayKey, computeEventLayout(daySegments))
  }
  return layout
})

const orderedKeys = computed(() =>
  [...layoutByDay.value.values()]
    .flat()
    .sort((a, b) => a.startMs - b.startMs)
    .map(item => item.key),
)

const hasEvents = computed(() => orderedKeys.value.length > 0)

const roving = useRovingFocus(orderedKeys)

/** Оголошення для скрінрідера після переміщення події. */
const liveMessage = shallowRef('')

function announce(event: NormalizedEvent<TMeta>) {
  liveMessage.value = `${event.title}, ${formatTimeRange(
    event.startMs,
    event.endMs,
    props.locale,
    props.timeZone,
  )}`
}

/**
 * Плитки скелета розкидані детерміновано за індексом колонки.
 *
 * Рівні однакові блоки в усіх семи колонках виглядають як зламана верстка,
 * а не як завантаження.
 */
function skeletonsFor(index: number) {
  return [0, 1, 2].map(row => ({
    top: `${34 + ((index * 7 + row * 13) % 9) + row * 13}%`,
    height: `${5 + ((index + row) % 3) * 2}%`,
  }))
}

// Геттери, а не значення: жести читають актуальний стан у момент початку,
// а не той, що був при створенні композабла.
const getScroller = () => grid.value?.scrollerElement ?? null
const getDays = () => props.days

const drag = useEventDrag<TMeta>({
  scroller: getScroller,
  days: getDays,
  onCommit: (event, startMs, endMs) => {
    emit('change-times', { event, startMs, endMs })
    announce({ ...event, startMs, endMs })
  },
  formatTimeRange: (startMs, endMs) =>
    formatTimeRange(startMs, endMs, props.locale, props.timeZone),
})

const selection = useSlotSelection({
  scroller: getScroller,
  days: getDays,
  onSelect: draft => emit('create-in-slot', draft),
})

const hover = useSlotHover({
  days: getDays,
  isSuspended: () => drag.activeMode.value !== null || selection.draft.value !== null,
})

function onSlotPointerDown({
  pointerEvent,
  day,
}: { pointerEvent: PointerEvent, day: CalendarDay }) {
  selection.start(pointerEvent, day)
}

function onGestureStart(payload: GestureStartPayload<TMeta>) {
  drag.start(payload)
}

function onSelect({ segment, rect }: { segment: EventSegment<TMeta>, rect: DOMRect }) {
  // Той самий pointerup, що завершив перетягування, породжує і клік.
  // Відкривати деталі після переносу події — не те, чого просив користувач.
  if (drag.justFinished())
    return
  emit('select-event', { event: segment.event, rect })
}

function onNudge({ segment, direction }: { segment: EventSegment<TMeta>, direction: -1 | 1 }) {
  const day = props.days.find(item => item.key === segment.dayKey)
  if (!day)
    return

  // Клавіатурному зсуву потрібні лише часові межі колонки: ширина й
  // положення на екрані до нього не входять.
  const column: ColumnRect = {
    dayKey: day.key,
    left: 0,
    right: 0,
    top: 0,
    height: 1,
    viewport: day.viewport,
    dayStartMs: day.bounds.startMs,
  }

  const { event } = segment
  const result = computeNudge({
    column,
    startMs: event.startMs,
    endMs: event.endMs,
    direction,
  })
  if (result.startMs === event.startMs)
    return

  emit('change-times', { event, ...result })
  announce({ ...event, ...result })
}

function hoverStyle(day: CalendarDay) {
  const slot = hover.slot.value!
  return {
    top: `${msToPercent(slot.startMs, day.viewport)}%`,
    height: `${durationToPercent(slot.endMs - slot.startMs, day.viewport)}%`,
  }
}

function hoverLabel(): string {
  return getFormatter(props.locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: props.timeZone,
  }).format(new Date(hover.slot.value!.startMs))
}

function draftStyle(day: CalendarDay) {
  const draft = selection.draft.value!
  return {
    top: `${msToPercent(draft.startMs, day.viewport)}%`,
    height: `${durationToPercent(draft.endMs - draft.startMs, day.viewport)}%`,
  }
}
</script>

<template>
  <div class="relative flex min-h-0 flex-col">
    <CalendarTimeGrid
      ref="grid"
      class="min-h-0 flex-1"
      :days="days"
      :hour-lines="hourLines"
      :locale="locale"
      :time-zone="timeZone"
      :scroll-to-percent="scrollToPercent"
      :class="drag.activeMode.value ? 'select-none' : undefined"
      @slot-pointer-down="onSlotPointerDown"
      @slot-pointer-move="hover.track"
      @slot-pointer-leave="hover.clear"
    >
      <template #day="{ day, index }">
        <template v-if="isFirstLoad">
          <div
            v-for="skeleton in skeletonsFor(index)"
            :key="skeleton.top"
            aria-hidden="true"
            class="pointer-events-none absolute inset-x-1 animate-pulse rounded-md bg-muted"
            :style="skeleton"
          />
        </template>

        <!--
          Обіцянка того, що станеться при кліку: рівно та чверть, до якої
          прилипне нова подія. Перед картками в розмітці — щоб не світитися
          крізь напівпрозорий фон події, яка над нею.
        -->
        <div
          v-if="hover.slot.value?.dayKey === day.key"
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 flex items-center border-t border-primary/20 bg-primary/5 px-1.5 text-[0.625rem] leading-none text-muted-foreground"
          :style="hoverStyle(day)"
        >
          {{ hoverLabel() }}
        </div>

        <CalendarEventCard
          v-for="positioned in layoutByDay.get(day.key)"
          :key="positioned.key"
          v-memo="[
            positioned.startMs,
            positioned.endMs,
            positioned.left,
            positioned.width,
            positioned.event.title,
            positioned.event.color,
            // Без цього картка зі своїми полями завмерла б на зміну meta.
            positioned.event.meta,
            isEventReadOnly?.(positioned.event),
          ]"
          :segment="positioned"
          :bounds="day.viewport"
          :left="positioned.left"
          :width="positioned.width"
          :locale="locale"
          :time-zone="timeZone"
          :is-focus-stop="roving.isActive(positioned.key)"
          :read-only="isEventReadOnly?.(positioned.event) ?? false"
          @select="onSelect"
          @gesture-start="onGestureStart"
          @nudge="onNudge"
          @navigate="roving.handleKeydown($event, positioned.key)"
          @focus-in="roving.setActive"
        >
          <template v-if="$slots['event-content']" #event-content="scope">
            <slot name="event-content" v-bind="scope" />
          </template>
        </CalendarEventCard>

        <CalendarCurrentTimeLine
          v-if="day.isToday"
          :bounds="day.viewport"
          :now-ms="nowMs"
        />

        <!--
          Привид майбутньої події. `pointer-events: none` — інакше він перехопив
          би рух власного ж жесту, щойно виріс би під вказівник.
        -->
        <div
          v-if="selection.draft.value?.dayKey === day.key"
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 rounded-md border-2 border-dashed border-primary/50 bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-foreground/70"
          :style="draftStyle(day)"
        >
          {{ formatTimeRange(
            selection.draft.value!.startMs,
            selection.draft.value!.endMs,
            locale,
            timeZone,
          ) }}
        </div>
      </template>
    </CalendarTimeGrid>

    <!--
      Підказка, а не порожній екран: сітка сама по собі робоча, і закривати
      її ілюстрацією означало б відібрати єдиний спосіб створити подію.
    -->
    <p
      v-if="!isLoading && !hasEvents"
      class="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-muted-foreground"
    >
      {{ messages.emptyHint }}
    </p>

    <!--
      Переміщення мишею чи стрілками не змінює нічого, що скрінрідер помітив
      би сам: підпис оновлюється поза фокусом. Тому результат промовляється
      явно.
    -->
    <p class="sr-only" role="status" aria-live="polite">
      {{ liveMessage }}
    </p>
  </div>
</template>
