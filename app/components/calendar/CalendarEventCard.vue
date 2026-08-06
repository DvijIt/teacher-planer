<script setup lang="ts">
import { formatEventTime } from '~/utils/calendar'
import type { PositionedEvent } from '~/types/calendar'

interface Props {
  event: PositionedEvent
  gridColumn: number // Day column where event belongs (1-indexed: 1 = Monday)
  gridRowStart: number // Grid row where event starts (1-indexed)
  gridRowSpan: number // How many rows event spans
}

defineProps<Props>()
</script>

<template>
  <!--
    The card is absolutely positioned, but `gridColumn`/`gridRow` still apply:
    for an abs-pos child of a positioned grid container, the assigned grid area
    becomes the containing block. So `left`/`width` percentages resolve against
    one day column, and top/bottom stretch the card over its row span.
    Dropping `gridColumn` would make the containing block the entire 7-column
    grid, which is what made every event span the whole week.
  -->
  <div
    class="event-card"
    :data-color="event.color"
    :data-day-column="gridColumn - 1"
    :style="{
      gridColumn: `${gridColumn}`,
      gridRow: `${gridRowStart} / span ${gridRowSpan}`,
      left: `${event.left}%`,
      width: `${event.width}%`,
    }"
  >
    <div class="event-title">{{ event.title }}</div>
    <div class="event-time">{{ formatEventTime(event.start, event.end) }}</div>
    <div v-if="event.location" class="event-location">
      📍 {{ event.location }}
    </div>
  </div>
</template>

<style scoped>
.event-card {
  position: absolute;
  /* top+bottom stretch the card across its grid-row span; with `top` alone the
     card would collapse to content height and gridRowSpan would be inert. */
  top: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  border-radius: 6px;
  border-left: 3px solid;
  box-sizing: border-box;
  overflow: hidden;
  transition: box-shadow 0.2s ease;
}

.event-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}

/* Light mode color variants */
.event-card[data-color='blue'] {
  background-color: #dbeafe;
  border-left-color: #3b82f6;
  color: #1e40af;
}

.event-card[data-color='green'] {
  background-color: #dcfce7;
  border-left-color: #22c55e;
  color: #166534;
}

.event-card[data-color='red'] {
  background-color: #fee2e2;
  border-left-color: #ef4444;
  color: #991b1b;
}

.event-card[data-color='amber'] {
  background-color: #fef3c7;
  border-left-color: #f59e0b;
  color: #92400e;
}

.event-card[data-color='violet'] {
  background-color: #ede9fe;
  border-left-color: #8b5cf6;
  color: #5b21b6;
}

.event-card[data-color='slate'] {
  background-color: #f1f5f9;
  border-left-color: #64748b;
  color: #1e293b;
}

/* Dark mode color variants */
@media (prefers-color-scheme: dark) {
  .event-card[data-color='blue'] {
    background-color: #1e3a8a;
    border-left-color: #60a5fa;
    color: #bfdbfe;
  }

  .event-card[data-color='green'] {
    background-color: #15803d;
    border-left-color: #4ade80;
    color: #dcfce7;
  }

  .event-card[data-color='red'] {
    background-color: #7f1d1d;
    border-left-color: #f87171;
    color: #fee2e2;
  }

  .event-card[data-color='amber'] {
    background-color: #78350f;
    border-left-color: #fcd34d;
    color: #fef3c7;
  }

  .event-card[data-color='violet'] {
    background-color: #4c1d95;
    border-left-color: #c4b5fd;
    color: #ede9fe;
  }

  .event-card[data-color='slate'] {
    background-color: #1e293b;
    border-left-color: #94a3b8;
    color: #f1f5f9;
  }
}

.event-title {
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 2px;
  word-break: break-word;
}

.event-time {
  font-size: 11px;
  opacity: 0.7;
}

.event-location {
  font-size: 10px;
  margin-top: 2px;
  opacity: 0.6;
  word-break: break-word;
}
</style>
