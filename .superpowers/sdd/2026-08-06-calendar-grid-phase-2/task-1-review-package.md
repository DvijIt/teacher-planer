## Commit Range: e90abf5..125cb24

125cb24 feat(calendar/grid): add positioning utilities with tests

## Diff Stat
 app/utils/calendar.ts             |  83 +++++++++++++++
 tests/unit/utils/calendar.spec.ts | 209 ++++++++++++++++++++++++++++++++++++++
 2 files changed, 292 insertions(+)

## Full Diff
diff --git a/app/utils/calendar.ts b/app/utils/calendar.ts
index ecfcedd..8fe0c65 100644
--- a/app/utils/calendar.ts
+++ b/app/utils/calendar.ts
@@ -100,10 +100,93 @@ export function isEventInSlot(event: CalendarEvent, slot: TimeSlot): boolean {
 export function formatHour(hour: number): string {
   return `${String(hour).padStart(2, '0')}:00`
 }
 
 /**
  * Generate time string "HH:MM" for display.
  */
 export function formatTime(hour: number, minute: number): string {
   return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
 }
+
+/**
+ * Calculate the CSS Grid row where an event starts.
+ * Grid rows are 1-indexed (row 1 = midnight).
+ *
+ * For 15-minute slots:
+ * - 09:00 = 540 min from midnight = 36 slots (0-indexed) = row 37 (1-indexed)
+ * - 09:15 = 555 min from midnight = 37 slots (0-indexed) = row 38 (1-indexed)
+ *
+ * @param event The calendar event
+ * @param columns Array of DayColumns to find the event's date
+ * @param slotDuration Duration of each time slot in minutes (e.g., 15, 30, 60)
+ * @returns The 1-indexed grid row number where the event starts; 1 if date not found
+ */
+export function getGridRowStart(
+  event: CalendarEvent,
+  columns: Array<{ date: Date, slots: TimeSlot[] }>,
+  slotDuration: number,
+): number {
+  try {
+    // Extract the date string from event.start (ISO 8601 format)
+    const eventStartDate = new Date(event.start)
+    const eventDateString = getDateString(eventStartDate)
+
+    // Find the matching column
+    const column = columns.find(col => {
+      const colDateString = getDateString(col.date)
+      return colDateString === eventDateString
+    })
+
+    if (!column) {
+      return 1
+    }
+
+    // Extract hours and minutes from event start time
+    const hours = eventStartDate.getUTCHours()
+    const minutes = eventStartDate.getUTCMinutes()
+
+    // Calculate total minutes from midnight
+    const minutesFromMidnight = hours * 60 + minutes
+
+    // Calculate 0-indexed slot number
+    const slotIndex = Math.floor(minutesFromMidnight / slotDuration)
+
+    // Return 1-indexed row number
+    return slotIndex + 1
+  }
+  catch {
+    return 1
+  }
+}
+
+/**
+ * Calculate how many CSS Grid rows an event spans.
+ * Rounds up to handle partial slots.
+ *
+ * For 15-minute slots:
+ * - 1-hour event (60 min) = 4 rows
+ * - 15-min event (15 min) = 1 row
+ * - 30-min event (30 min) = 2 rows
+ *
+ * @param event The calendar event
+ * @param slotDuration Duration of each time slot in minutes (e.g., 15, 30, 60)
+ * @returns The number of rows the event spans
+ */
+export function getGridRowSpan(event: CalendarEvent, slotDuration: number): number {
+  try {
+    const eventStart = new Date(event.start)
+    const eventEnd = new Date(event.end)
+
+    // Calculate duration in milliseconds, then convert to minutes
+    const durationMs = eventEnd.getTime() - eventStart.getTime()
+    const durationMinutes = durationMs / 1000 / 60
+
+    // Calculate span: round up to handle partial slots
+    const span = Math.ceil(durationMinutes / slotDuration)
+
+    return span
+  }
+  catch {
+    return 0
+  }
+}
diff --git a/tests/unit/utils/calendar.spec.ts b/tests/unit/utils/calendar.spec.ts
new file mode 100644
index 0000000..fa440ce
--- /dev/null
+++ b/tests/unit/utils/calendar.spec.ts
@@ -0,0 +1,209 @@
+import { describe, it, expect, beforeEach } from 'vitest'
+import { getGridRowStart, getGridRowSpan } from '~/utils/calendar'
+import type { CalendarEvent, DayColumn, TimeSlot } from '~/types/calendar'
+
+describe('Grid Positioning Utilities', () => {
+  let columns: DayColumn[]
+  let event: CalendarEvent
+
+  beforeEach(() => {
+    // Create 7 DayColumns for a week, starting 2026-08-03 (Monday)
+    columns = []
+    for (let i = 0; i < 7; i++) {
+      const date = new Date('2026-08-03')
+      date.setDate(date.getDate() + i)
+
+      const slots: TimeSlot[] = []
+      for (let hour = 0; hour < 24; hour++) {
+        for (let minute = 0; minute < 60; minute += 30) {
+          slots.push({
+            hour,
+            minute,
+            time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
+            dateString: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
+            isWorkHour: hour >= 9 && hour < 18,
+          })
+        }
+      }
+
+      columns.push({
+        date,
+        label: `Day ${i}`,
+        dayOfWeek: i,
+        isToday: false,
+        slots,
+      })
+    }
+
+    // Default event: 09:00–10:00 on 2026-08-06 (Thursday)
+    event = {
+      id: '1',
+      title: 'Test Event',
+      start: '2026-08-06T09:00:00Z',
+      end: '2026-08-06T10:00:00Z',
+    }
+  })
+
+  describe('getGridRowStart', () => {
+    it('should return correct row for event at 09:00 with 15-min slots', () => {
+      // 09:00 = 540 minutes from midnight = 36 slots (15-min) = row 37 (1-indexed)
+      const row = getGridRowStart(event, columns, 15)
+      expect(row).toBe(37)
+    })
+
+    it('should return correct row for event at midnight with 15-min slots', () => {
+      event.start = '2026-08-06T00:00:00Z'
+      event.end = '2026-08-06T01:00:00Z'
+      // 00:00 = 0 minutes from midnight = 0 slots = row 1 (1-indexed)
+      const row = getGridRowStart(event, columns, 15)
+      expect(row).toBe(1)
+    })
+
+    it('should return correct row for event at 09:15 with 15-min slots', () => {
+      event.start = '2026-08-06T09:15:00Z'
+      event.end = '2026-08-06T10:00:00Z'
+      // 09:15 = 555 minutes from midnight = 37 slots (15-min) = row 38 (1-indexed)
+      const row = getGridRowStart(event, columns, 15)
+      expect(row).toBe(38)
+    })
+
+    it('should return correct row for event with 30-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T09:30:00Z'
+      // 09:00 = 540 minutes from midnight = 18 slots (30-min) = row 19 (1-indexed)
+      const row = getGridRowStart(event, columns, 30)
+      expect(row).toBe(19)
+    })
+
+    it('should return correct row for event with 60-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T10:00:00Z'
+      // 09:00 = 540 minutes from midnight = 9 slots (60-min) = row 10 (1-indexed)
+      const row = getGridRowStart(event, columns, 60)
+      expect(row).toBe(10)
+    })
+
+    it('should return 1 if event date not found in columns', () => {
+      // Event on 2026-07-01, which is not in the columns
+      event.start = '2026-07-01T09:00:00Z'
+      event.end = '2026-07-01T10:00:00Z'
+      const row = getGridRowStart(event, columns, 15)
+      expect(row).toBe(1)
+    })
+
+    it('should return correct row for event at 14:30 with 15-min slots', () => {
+      event.start = '2026-08-06T14:30:00Z'
+      event.end = '2026-08-06T15:30:00Z'
+      // 14:30 = 870 minutes from midnight = 58 slots (15-min) = row 59 (1-indexed)
+      const row = getGridRowStart(event, columns, 15)
+      expect(row).toBe(59)
+    })
+
+    it('should handle midnight boundary', () => {
+      event.start = '2026-08-06T23:45:00Z'
+      event.end = '2026-08-07T00:30:00Z'
+      // 23:45 = 1425 minutes from midnight = 95 slots (15-min) = row 96 (1-indexed)
+      const row = getGridRowStart(event, columns, 15)
+      expect(row).toBe(96)
+    })
+
+    it('should work with events from different days in the week', () => {
+      // Friday, 2026-08-07 at 10:30
+      event.start = '2026-08-07T10:30:00Z'
+      event.end = '2026-08-07T11:30:00Z'
+      // 10:30 = 630 minutes from midnight = 42 slots (15-min) = row 43 (1-indexed)
+      const row = getGridRowStart(event, columns, 15)
+      expect(row).toBe(43)
+    })
+  })
+
+  describe('getGridRowSpan', () => {
+    it('should return 4 for 1-hour event with 15-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T10:00:00Z'
+      // 60 minutes / 15-min slots = 4 slots
+      const span = getGridRowSpan(event, 15)
+      expect(span).toBe(4)
+    })
+
+    it('should return 1 for 15-min event with 15-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T09:15:00Z'
+      // 15 minutes / 15-min slots = 1 slot
+      const span = getGridRowSpan(event, 15)
+      expect(span).toBe(1)
+    })
+
+    it('should return 2 for 30-min event with 15-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T09:30:00Z'
+      // 30 minutes / 15-min slots = 2 slots
+      const span = getGridRowSpan(event, 15)
+      expect(span).toBe(2)
+    })
+
+    it('should return 1 for 30-min event with 30-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T09:30:00Z'
+      // 30 minutes / 30-min slots = 1 slot
+      const span = getGridRowSpan(event, 30)
+      expect(span).toBe(1)
+    })
+
+    it('should return 2 for 60-min event with 30-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T10:00:00Z'
+      // 60 minutes / 30-min slots = 2 slots
+      const span = getGridRowSpan(event, 30)
+      expect(span).toBe(2)
+    })
+
+    it('should return 1 for 60-min event with 60-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T10:00:00Z'
+      // 60 minutes / 60-min slots = 1 slot
+      const span = getGridRowSpan(event, 60)
+      expect(span).toBe(1)
+    })
+
+    it('should return 8 for 2-hour event with 15-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T11:00:00Z'
+      // 120 minutes / 15-min slots = 8 slots
+      const span = getGridRowSpan(event, 15)
+      expect(span).toBe(8)
+    })
+
+    it('should handle multi-day events correctly (uses only duration)', () => {
+      event.start = '2026-08-06T14:00:00Z'
+      event.end = '2026-08-07T16:00:00Z'
+      // 26 hours = 1560 minutes / 15-min slots = 104 slots
+      const span = getGridRowSpan(event, 15)
+      expect(span).toBe(104)
+    })
+
+    it('should round up partial slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T09:22:30Z'
+      // 22.5 minutes / 15-min slots = 1.5, rounds up to 2
+      const span = getGridRowSpan(event, 15)
+      expect(span).toBe(2)
+    })
+
+    it('should handle 45-min event with 15-min slots', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T09:45:00Z'
+      // 45 minutes / 15-min slots = 3 slots
+      const span = getGridRowSpan(event, 15)
+      expect(span).toBe(3)
+    })
+
+    it('should return 0 for zero-duration event', () => {
+      event.start = '2026-08-06T09:00:00Z'
+      event.end = '2026-08-06T09:00:00Z'
+      // 0 minutes / 15-min slots = 0
+      const span = getGridRowSpan(event, 15)
+      expect(span).toBe(0)
+    })
+  })
+})
