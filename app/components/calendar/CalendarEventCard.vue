<script setup lang="ts" generic="TMeta">
import type { DragMode, EventSegment, GestureStartPayload, TimeBounds } from 'vue-calendar-core'
import { computed, onMounted, useSlots, useTemplateRef } from 'vue'
import { COMPACT_EVENT_MINUTES, durationToPercent, formatTimeRange, getFormatter, MS_PER_MINUTE, msToPercent } from 'vue-calendar-core'

const props = withDefaults(
  defineProps<{
    segment: EventSegment<TMeta>
    /** Видимі межі доби — база для відсоткової геометрії. */
    bounds: TimeBounds
    locale: string
    timeZone: string
    /** Частка ширини колонки, 0–1 — результат розкладки перетинів. */
    left?: number
    width?: number
    /** Чи саме ця картка бере на себе Tab. Решта доступна стрілками. */
    isFocusStop?: boolean
    readOnly?: boolean
  }>(),
  { left: 0, width: 1, isFocusStop: false, readOnly: false },
)

const emit = defineEmits<{
  'select': [payload: { segment: EventSegment<TMeta>, rect: DOMRect }]
  'gesture-start': [payload: GestureStartPayload<TMeta>]
  'nudge': [payload: { segment: EventSegment<TMeta>, direction: -1 | 1 }]
  'navigate': [event: KeyboardEvent]
  'focus-in': [key: string]
}>()

/**
 * Вміст картки. Обгортка `<button>` лишається компонента — у ній живуть
 * жести, roving-focus і геометрія; підміняється тільки те, що всередині.
 *
 * `timeAttrs` розкласти обов'язково: `useEventDrag` під час перетягування
 * знаходить усередині картки `[data-event-time]` і пише туди `textContent`
 * напряму, повз Vue, на кожен кадр. Без цього атрибута підпис часу під час
 * жесту просто завмре.
 *
 * Обмеження: картка рендериться під `v-memo`, тому вміст оновлюється лише
 * при зміні полів зі списку в `CalendarTimeGridView`. Вміст, залежний від
 * стану поза подією, не перемалюється.
 */
defineSlots<{
  'event-content'?: (props: {
    event: EventSegment<TMeta>['event']
    segment: EventSegment<TMeta>
    timeLabel: string
    isCompact: boolean
    timeAttrs: { 'data-event-time': string }
  }) => unknown
}>()

const slots = useSlots()
const root = useTemplateRef<HTMLElement>('root')

/**
 * Атрибут віддається об'єктом під `v-bind`, а не описується словами:
 * так контракт важче не помітити.
 */
const timeAttrs = { 'data-event-time': '' } as const

const COMPACT_THRESHOLD_MS = COMPACT_EVENT_MINUTES * MS_PER_MINUTE

const style = computed(() => ({
  top: `${msToPercent(props.segment.startMs, props.bounds)}%`,
  height: `${durationToPercent(props.segment.endMs - props.segment.startMs, props.bounds)}%`,
  left: `${props.left * 100}%`,
  // Просвіт у 2px між сусідніми картками. Віднімається в CSS, а не в
  // алгоритмі: той рахує частки колонки й про пікселі знати не повинен.
  width: `calc(${props.width * 100}% - 2px)`,
}))

const isCompact = computed(
  () => props.segment.endMs - props.segment.startMs < COMPACT_THRESHOLD_MS,
)

/**
 * Тягнути за нижній край має сенс лише тоді, коли цей край справді є кінцем
 * події. У сегмента, що триває в наступну добу, знизу нічого не закінчується.
 */
const canResize = computed(() => !props.segment.continuesAfter && !props.readOnly)

/**
 * Час беремо з самої події, а не з обрізаного сегмента: у другій половині
 * події через північ користувач має бачити її справжній діапазон, а не «00:00 –».
 */
const timeLabel = computed(() =>
  formatTimeRange(
    props.segment.event.startMs,
    props.segment.event.endMs,
    props.locale,
    props.timeZone,
  ),
)

const ariaLabel = computed(() => {
  const { event, continuesBefore, continuesAfter } = props.segment
  if (!continuesBefore && !continuesAfter) {
    return `${event.title}, ${timeLabel.value}`
  }
  // Тут повні дати доречні: саме вони й пояснюють, коли подія закінчується.
  const formatter = getFormatter(props.locale, {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: props.timeZone,
  })
  return `${event.title}, ${formatter.formatRange(
    new Date(event.startMs),
    new Date(event.endMs),
  )}`
})

/*
 * Забутий `timeAttrs` не ламає нічого одразу — підпис завмирає лише під час
 * перетягування, без помилки й без сліду. Тому кажемо про це вголос і
 * заздалегідь, поки автор слота ще дивиться в консоль.
 */
onMounted(() => {
  if (!import.meta.dev || !slots['event-content'])
    return
  if (!root.value?.querySelector('[data-event-time]')) {
    console.warn(
      '[calendar] Слот #event-content не містить елемента з [data-event-time]. '
      + 'Підпис часу не оновлюватиметься під час перетягування. '
      + 'Розкладіть переданий у слот `timeAttrs`: <span v-bind="timeAttrs">{{ timeLabel }}</span>',
    )
  }
})

function onGesture(pointerEvent: PointerEvent, mode: DragMode) {
  if (!root.value || props.readOnly)
    return
  emit('gesture-start', { pointerEvent, segment: props.segment, mode, element: root.value })
}

function onSelect() {
  if (!root.value)
    return
  emit('select', { segment: props.segment, rect: root.value.getBoundingClientRect() })
}

/**
 * Клавіатурний еквівалент перетягування. Без нього подію неможливо посунути
 * без миші — а це основний спосіб роботи з календарем для частини користувачів.
 */
function onKeydown(keyboardEvent: KeyboardEvent) {
  // Голі стрілки ходять між подіями, з Shift — рухають саму подію.
  if (!keyboardEvent.shiftKey) {
    emit('navigate', keyboardEvent)
    return
  }
  const direction = keyboardEvent.key === 'ArrowUp'
    ? -1
    : keyboardEvent.key === 'ArrowDown' ? 1 : null
  if (direction === null)
    return

  keyboardEvent.preventDefault()
  emit('nudge', { segment: props.segment, direction })
}
</script>

<template>
  <button
    ref="root"
    type="button"
    class="event-card group absolute flex flex-col gap-0.5 overflow-hidden px-1.5 py-0.5 text-start text-xs leading-tight ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
    :class="[
      `event-card--${segment.event.color ?? 'slate'}`,
      isCompact ? 'event-card--compact' : undefined,
      segment.continuesBefore ? 'rounded-t-none' : 'rounded-t-md',
      segment.continuesAfter ? 'rounded-b-none' : 'rounded-b-md',
    ]"
    :style="style"
    :aria-label="ariaLabel"
    :tabindex="isFocusStop ? 0 : -1"
    :data-roving-key="segment.key"
    @focus="emit('focus-in', segment.key)"
    @pointerdown.stop="onGesture($event, 'move')"
    @keydown="onKeydown"
    @click="onSelect"
  >
    <slot
      name="event-content"
      :event="segment.event"
      :segment="segment"
      :time-label="timeLabel"
      :is-compact="isCompact"
      :time-attrs="timeAttrs"
    >
      <span class="event-card__title min-w-0 truncate font-medium">
        {{ segment.event.title }}
      </span>
      <!--
        Підпис завжди в розмітці, а не під `v-if`: у короткій картці його ховає
        CSS, а під час перетягування той самий вузол оновлюється напряму —
        перемальовувати картку через Vue на кожен кадр не можна.
      -->
      <span
        v-bind="timeAttrs"
        class="event-card__time min-w-0 truncate opacity-75"
      >{{ timeLabel }}</span>
    </slot>

    <!--
      Ручка зміни тривалості. Не інтерактивний елемент для скрінрідера:
      вкладена кнопка всередині кнопки — невалідна розмітка, а керувати
      тривалістю з клавіатури зручніше через форму події.
    -->
    <span
      v-if="canResize"
      aria-hidden="true"
      class="event-card__handle absolute inset-x-0 bottom-0 h-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
      @pointerdown.stop="onGesture($event, 'resize')"
      @click.stop
    >
      <span class="mx-auto mb-0.5 block h-0.5 w-6 rounded-full bg-current opacity-60" />
    </span>
  </button>
</template>

<style scoped>
.event-card {
  /*
   * Мінімальна висота, щоб подія на 5 хвилин чи мить лишалася видимою і
   * придатною для кліку. Геометрію це не зсуває — картка лише не стискається.
   */
  min-height: 1.125rem;
  border-inline-start: 2px solid var(--accent);
  background-color: color-mix(in oklab, var(--accent) 14%, var(--background));
  color: color-mix(in oklab, var(--accent) 82%, var(--foreground));
  /*
   * Дотик по картці лишає можливість прокрутити сітку вертикально —
   * перетягування вмикається лише після утримання. Без цього кожна спроба
   * прокрутити з пальця на події рухала б подію.
   */
  touch-action: pan-y;
}

.event-card:hover {
  background-color: color-mix(in oklab, var(--accent) 22%, var(--background));
}

.event-card--dragging {
  cursor: grabbing;
  box-shadow: 0 8px 20px oklch(0 0 0 / 18%);
}

/*
 * У короткій картці час витісняв би назву, а не доповнював її — там видно
 * лише назву, а час лишається в aria-label і в поповері з деталями.
 */
.event-card--compact .event-card__time {
  display: none;
}

/*
 * Під час жесту час важливіший за назву: користувач і так знає, що тягне,
 * але не бачить, куди потрапляє. У низькій картці вони міняються місцями.
 * Правило йде після `--compact`, щоб перекривати його при однаковій вазі.
 */
.event-card--time-only .event-card__title {
  display: none;
}

.event-card--time-only .event-card__time {
  display: block;
  opacity: 1;
}

.event-card__handle {
  cursor: ns-resize;
  /* Ручка — цілеспрямований жест, прокрутка з неї не потрібна. */
  touch-action: none;
}

.event-card--dragging .event-card__handle {
  opacity: 0;
}

:global(.dark) .event-card {
  background-color: color-mix(in oklab, var(--accent) 22%, var(--background));
  color: color-mix(in oklab, var(--accent) 35%, var(--foreground));
}

:global(.dark) .event-card:hover {
  background-color: color-mix(in oklab, var(--accent) 32%, var(--background));
}

.event-card--blue { --accent: var(--event-blue); }
.event-card--green { --accent: var(--event-green); }
.event-card--red { --accent: var(--event-red); }
.event-card--amber { --accent: var(--event-amber); }
.event-card--violet { --accent: var(--event-violet); }
.event-card--slate { --accent: var(--event-slate); }
</style>
