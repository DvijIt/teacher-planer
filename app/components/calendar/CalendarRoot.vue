<script setup lang="ts" generic="TMeta">
import type { CalendarDay, CalendarEvent, CalendarEventAction, CalendarMessages, CalendarView, DeepPartial, EventDraft, EventSegment, MonthBar, NormalizedEvent, SlotDraft } from 'vue-calendar-core'
import { getLocalTimeZone, today } from '@internationalized/date'
import { ChevronLeft, ChevronRight, Plus } from '@lucide/vue'
import { computed, nextTick, shallowRef, watch } from 'vue'
import { DEFAULT_EVENT_MINUTES, MS_PER_MINUTE, msToPercent, provideCalendarMessages, snapMs, useCalendarEvents, useCalendarGrid } from 'vue-calendar-core'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import CalendarEventPopover from './CalendarEventPopover.vue'
import CalendarMonthView from './CalendarMonthView.vue'
import CalendarTimeGridView from './CalendarTimeGridView.vue'

const props = withDefaults(
  defineProps<{
    locale?: string
    timeZone?: string
    dayStartHour?: number
    dayEndHour?: number
    events: CalendarEvent<TMeta>[]
    messages?: DeepPartial<CalendarMessages>
    isEventReadOnly?: (event: NormalizedEvent<TMeta>) => boolean
  }>(),
  {
    timeZone: undefined,
    dayStartHour: 0,
    dayEndHour: 24,
    messages: undefined,
    isEventReadOnly: undefined,
  },
)

const emit = defineEmits<{
  'range-change': [payload: { from: Date, to: Date }]
  'open-editor': [draft: EventDraft<TMeta>]
  'move': [payload: { id: string, startMs: number, endMs: number, commit: () => void, reject: () => void }]
  'remove': [payload: { id: string, commit: () => void, reject: () => void }]
  'error': [payload: { action: CalendarEventAction, message: string }]
  'event-click': [payload: { event: NormalizedEvent<TMeta>, rect: DOMRect }]
  'slot-select': [draft: SlotDraft]
}>()

/**
 * Публічні точки кастомізації. Поки одна — вміст картки події; решта
 * (шапка, смуга місяця, порожній стан) чекає на свою чергу.
 */
defineSlots<{
  'event-content'?: (props: {
    event: NormalizedEvent<TMeta>
    segment: EventSegment<TMeta>
    timeLabel: string
    isCompact: boolean
    timeAttrs: { 'data-event-time': string }
  }) => unknown
  'month-event-content'?: (props: {
    event: NormalizedEvent<TMeta>
    bar: MonthBar<TMeta>
    timeLabel: string
    isSpanning: boolean
  }) => unknown
  'popover-badge'?: (props: { event: NormalizedEvent<TMeta> }) => unknown
  'popover-actions'?: (props: {
    event: NormalizedEvent<TMeta>
    edit: () => void
    remove: () => void
    close: () => void
  }) => unknown
}>()

const timeZone = computed(() => props.timeZone ?? getLocalTimeZone())
const messages = provideCalendarMessages(() => props.messages)

function resolveLocale(): string {
  return typeof navigator === 'undefined' ? 'en-US' : navigator.language
}

const locale = computed(() => props.locale ?? resolveLocale())

const anchor = shallowRef(today(timeZone.value))
const view = shallowRef<CalendarView>('week')

const { days, hourLines, range, title } = useCalendarGrid({
  anchor,
  view,
  locale,
  timeZone,
  dayStartHour: () => props.dayStartHour,
  dayEndHour: () => props.dayEndHour,
})

const events = useCalendarEvents<TMeta>(timeZone)

watch(() => props.events, value => events.setAll(value), { immediate: true })

watch(
  range,
  ({ startMs, endMs }) => emit('range-change', { from: new Date(startMs), to: new Date(endMs) }),
  { immediate: true },
)

function notifyError(action: CalendarEventAction) {
  emit('error', { action, message: messages.value.errors[action] })
}

const isPopoverOpen = shallowRef(false)
const selectedEvent = shallowRef<NormalizedEvent<TMeta> | null>(null)
const selectedRect = shallowRef<DOMRect | null>(null)

function onSelectEvent({ event, rect }: { event: NormalizedEvent<TMeta>, rect: DOMRect }) {
  emit('event-click', { event, rect })

  selectedEvent.value = event
  selectedRect.value = rect
  isPopoverOpen.value = true
}

function onSelectDay(day: CalendarDay) {
  anchor.value = day.date
  view.value = 'day'
}

function onCreateInSlot(draft: SlotDraft) {
  emit('slot-select', draft)
  emit('open-editor', { title: '', color: 'blue', startMs: draft.startMs, endMs: draft.endMs })
}

function onCreateFromHeader() {
  const reference = days.value.find(day => day.isToday) ?? days.value[0]!
  const nowMs = Date.now()
  const insideToday = nowMs >= reference.viewport.startMs && nowMs <= reference.viewport.endMs
  const startMs = snapMs(
    insideToday ? nowMs : reference.viewport.startMs + 9 * 60 * MS_PER_MINUTE,
    reference.bounds.startMs,
  )
  const endMs = startMs + DEFAULT_EVENT_MINUTES * MS_PER_MINUTE

  emit('slot-select', { dayKey: reference.key, startMs, endMs })
  emit('open-editor', { title: '', color: 'blue', startMs, endMs })
}

function onEditEvent(event: NormalizedEvent<TMeta>) {
  isPopoverOpen.value = false
  emit('open-editor', {
    id: event.id,
    title: event.title,
    description: event.description,
    location: event.location,
    color: event.color,
    startMs: event.startMs,
    endMs: event.endMs,
    // без цього редагування втрачало б group_id/student_id і мовчки
    // перетворювало групове заняття на індивідуальне
    meta: event.meta,
  })
}

async function onRemoveEvent(id: string) {
  isPopoverOpen.value = false
  const previous = events.items.value.get(id)
  events.remove(id)

  emit('remove', {
    id,
    commit: () => { },
    reject: () => {
      if (previous)
        events.upsert(previous)
      notifyError('remove')
    },
  })

  await nextTick()
  document.querySelector<HTMLElement>('[role="grid"]')?.focus()
}

function onChangeTimes(payload: { event: NormalizedEvent<TMeta>, startMs: number, endMs: number }) {
  const rollback = events.moveEvent(payload.event.id, payload.startMs, payload.endMs)

  emit('move', {
    id: payload.event.id,
    startMs: payload.startMs,
    endMs: payload.endMs,
    commit: () => { },
    reject: () => {
      rollback()
      notifyError('move')
    },
  })
}

const stepByView: Record<CalendarView, 'days' | 'weeks' | 'months'> = {
  day: 'days',
  week: 'weeks',
  month: 'months',
}

const periodNoun = computed(() => messages.value.period[view.value])

function shift(direction: 1 | -1) {
  anchor.value = anchor.value.add({ [stepByView[view.value]]: direction })
}

function goToToday() {
  anchor.value = today(timeZone.value)
}

const scrollToPercent = computed(() => {
  const nowMs = Date.now()
  const todayColumn = days.value.find(day => day.isToday)
  if (todayColumn && nowMs >= todayColumn.viewport.startMs && nowMs <= todayColumn.viewport.endMs) {
    return msToPercent(nowMs, todayColumn.viewport)
  }
  const morningIndex = hourLines.value.findIndex(line => Number(line.label) >= 8)
  return morningIndex > 0 ? hourLines.value[morningIndex]!.percent : 0
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <header class="flex items-center gap-3 border-b border-border px-4 py-3">
      <h2 class="min-w-0 truncate text-base font-semibold first-letter:uppercase">
        {{ title }}
      </h2>

      <div class="ms-auto flex shrink-0 items-center gap-2">
        <ToggleGroup
          :model-value="view"
          type="single"
          variant="outline"
          size="sm"
          :aria-label="messages.viewScale"
          @update:model-value="value => value && (view = value as CalendarView)"
        >
          <ToggleGroupItem value="day" class="px-3">
            {{ messages.view.day }}
          </ToggleGroupItem>
          <ToggleGroupItem value="week" class="px-3">
            {{ messages.view.week }}
          </ToggleGroupItem>
          <ToggleGroupItem value="month" class="px-3">
            {{ messages.view.month }}
          </ToggleGroupItem>
        </ToggleGroup>

        <Button variant="outline" size="sm" @click="goToToday">
          {{ messages.today }}
        </Button>
        <div class="flex items-center">
          <Button
            variant="ghost"
            size="icon"
            class="size-8 rounded-e-none"
            :aria-label="messages.previousPeriod(periodNoun)"
            @click="shift(-1)"
          >
            <ChevronLeft class="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            class="size-8 rounded-s-none"
            :aria-label="messages.nextPeriod(periodNoun)"
            @click="shift(1)"
          >
            <ChevronRight class="size-4" />
          </Button>
        </div>
        <Button size="sm" @click="onCreateFromHeader">
          <Plus class="size-4" />
          {{ messages.createEvent }}
        </Button>
      </div>
    </header>

    <CalendarMonthView
      v-if="view === 'month'"
      class="min-h-0 flex-1"
      :days="days"
      :locale="locale"
      :time-zone="timeZone"
      :events="events.items.value"
      @select-event="onSelectEvent"
      @select-day="onSelectDay"
    >
      <template v-if="$slots['month-event-content']" #event-content="scope">
        <slot name="month-event-content" v-bind="scope" />
      </template>
    </CalendarMonthView>

    <CalendarTimeGridView
      v-else
      class="min-h-0 flex-1"
      :days="days"
      :hour-lines="hourLines"
      :locale="locale"
      :time-zone="timeZone"
      :events="events.items.value"
      :scroll-to-percent="scrollToPercent"
      :is-event-read-only="isEventReadOnly"
      @select-event="onSelectEvent"
      @change-times="onChangeTimes"
      @create-in-slot="onCreateInSlot"
    >
      <template v-if="$slots['event-content']" #event-content="scope">
        <slot name="event-content" v-bind="scope" />
      </template>
    </CalendarTimeGridView>

    <CalendarEventPopover
      v-model:open="isPopoverOpen"
      :event="selectedEvent"
      :anchor="selectedRect"
      :locale="locale"
      :time-zone="timeZone"
      @edit="onEditEvent"
      @remove="onRemoveEvent"
    >
      <template v-if="$slots['popover-badge']" #badge="scope">
        <slot name="popover-badge" v-bind="scope" />
      </template>
      <template v-if="$slots['popover-actions']" #actions="scope">
        <slot name="popover-actions" v-bind="scope" />
      </template>
    </CalendarEventPopover>
  </div>
</template>
