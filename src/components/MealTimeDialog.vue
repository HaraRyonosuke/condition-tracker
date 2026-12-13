<script setup lang="ts">
import arrowDown from '@/icons/arrow-down.svg?raw'
import arrowUp from '@/icons/arrow-up.svg?raw'
import clock from '@/icons/clock.svg?raw'
import IconGlyph from '@/icons/IconGlyph.vue'
import { computed, nextTick, ref, watch } from 'vue'
import {
  clockTimeHm,
  formatMealDisplay12h,
  mealDialLabel,
  mealHmFrom12h,
  shiftMealHour,
  shiftMealMinute,
  shiftMealPeriod,
  toMealHm,
  type MealDialColumn,
  type MealDisplay12h,
} from '@/utils/datetime'

const props = defineProps<{
  open: boolean
  title: string
  draftValue: string | null
}>()

const emit = defineEmits<{
  confirm: [value: string]
  clear: []
  cancel: []
}>()

const STEP = Math.PI / 10
const RADIUS = 88
const ROW = RADIUS * Math.sin(STEP)
const dialColumns: { id: MealDialColumn; label: string }[] = [
  { id: 'hour', label: '時' },
  { id: 'minute', label: '分' },
  { id: 'period', label: '午前／午後' },
]
const dialSlots = [-3, -2, -1, 0, 1, 2, 3]

const dialogEl = ref<HTMLDialogElement | null>(null)
const localTime = ref('00:00')
const drift = ref(0)
const dragColumn = ref<MealDialColumn | null>(null)
const dragPointerId = ref<number | null>(null)
let closeReason: 'confirm' | 'clear' | 'cancel' = 'cancel'

const display12h = computed(() => {
  const hm = toMealHm(localTime.value) ?? clockTimeHm(new Date())
  return formatMealDisplay12h(hm) ?? { period: '午前' as const, hour: 12, minute: '00' }
})

const timeFieldLabel = computed(() => {
  const { period, hour, minute } = display12h.value
  return `時刻を選ぶ、${period} ${hour}時${minute}分`
})

function commitDisplay(next: MealDisplay12h) {
  localTime.value = mealHmFrom12h(next)
}

function nudge(column: MealDialColumn, delta: number) {
  const current = display12h.value
  if (column === 'hour') {
    commitDisplay({ ...current, hour: shiftMealHour(current.hour, delta) })
    return
  }
  if (column === 'minute') {
    const minute = String(shiftMealMinute(Number(current.minute), delta)).padStart(2, '0')
    commitDisplay({ ...current, minute })
    return
  }
  commitDisplay({ ...current, period: shiftMealPeriod(current.period, delta) })
}

function slotStyle(column: MealDialColumn, slot: number) {
  const fraction = dragColumn.value === column ? drift.value : 0
  const theta = (slot + fraction) * STEP
  const y = Math.sin(theta) * RADIUS
  const face = Math.max(0, Math.cos(theta))
  return {
    transform: `translateY(calc(-50% + ${y}px)) scale(${0.78 + 0.22 * face})`,
  }
}

function endDialDrag() {
  dragColumn.value = null
  dragPointerId.value = null
  drift.value = 0
}

function onDialPointerDown(column: MealDialColumn, event: PointerEvent) {
  if (dragPointerId.value !== null) return
  const target = event.currentTarget
  if (target instanceof HTMLElement) target.setPointerCapture(event.pointerId)
  dragColumn.value = column
  dragPointerId.value = event.pointerId
  drift.value = 0
}

function onDialPointerMove(event: PointerEvent) {
  if (dragPointerId.value !== event.pointerId) return
  const column = dragColumn.value
  if (!column) return
  let fraction = drift.value + event.movementY / ROW
  let spins = 0
  while (fraction >= 1) {
    fraction -= 1
    spins -= 1
  }
  while (fraction <= -1) {
    fraction += 1
    spins += 1
  }
  if (spins !== 0) nudge(column, spins)
  drift.value = fraction
}

function onDialPointerUp(event: PointerEvent) {
  if (dragPointerId.value !== event.pointerId) return
  endDialDrag()
}

function syncLocalTime() {
  localTime.value = props.draftValue ?? clockTimeHm(new Date())
}

function closeDialog() {
  dialogEl.value?.close()
}

function onConfirm() {
  const hm = toMealHm(localTime.value) ?? clockTimeHm(new Date())
  closeReason = 'confirm'
  emit('confirm', hm)
  closeDialog()
}

function onClear() {
  closeReason = 'clear'
  emit('clear')
  closeDialog()
}

function onCancelClick() {
  closeReason = 'cancel'
  closeDialog()
}

function onBackdropClick(event: MouseEvent) {
  const el = dialogEl.value
  if (!el || event.target !== el) return
  const rect = el.getBoundingClientRect()
  const inside =
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom
  if (inside) return
  onCancelClick()
}

function onDialogClose() {
  if (closeReason === 'cancel') {
    emit('cancel')
  }
  closeReason = 'cancel'
}

watch(
  () => props.open,
  async (isOpen) => {
    const el = dialogEl.value
    if (!el) return
    if (isOpen) {
      closeReason = 'cancel'
      syncLocalTime()
      endDialDrag()
      if (!el.open) {
        el.showModal()
        await nextTick()
      }
      return
    }
    if (el.open) {
      el.close()
    }
  },
  { flush: 'post' },
)
</script>

<template>
  <dialog
    ref="dialogEl"
    class="m-auto w-[min(100%,20rem)] rounded-lg border border-line bg-card p-4 text-ink backdrop:bg-ink/40"
    v-bind:inert="!open"
    v-on:click="onBackdropClick"
    v-on:close="onDialogClose"
  >
    <p class="text-center text-base font-medium">{{ title }}</p>
    <p class="mt-4 text-center text-sm text-muted">時刻</p>
    <div class="mt-2" role="group" v-bind:aria-label="timeFieldLabel">
      <div
        class="grid grid-cols-[1.75rem_minmax(0,1fr)_1.75rem] items-center rounded-md border border-line bg-card px-3 py-3 text-ink"
      >
        <span class="col-start-2 text-center text-base font-medium tracking-wide text-muted">
          {{ display12h.period }}
        </span>
        <span
          class="col-start-2 mt-0.5 text-center text-3xl font-medium tabular-nums tracking-wider text-ink"
        >
          {{ display12h.hour }}:{{ display12h.minute }}
        </span>
        <span class="col-start-3 row-start-2 justify-self-end text-ink" aria-hidden="true">
          <IconGlyph v-bind:source="clock" v-bind:size="20" />
        </span>
      </div>
      <div class="relative z-10 -mb-3.5 mt-1 grid grid-cols-3">
        <div
          v-for="column in dialColumns"
          v-bind:key="`${column.id}-up`"
          class="flex justify-center"
        >
          <button
            type="button"
            class="inline-flex h-7 w-9 items-center justify-center border-0 bg-transparent p-0 text-ink"
            v-bind:aria-label="`${column.label}を手前へ`"
            v-on:click="nudge(column.id, -1)"
          >
            <IconGlyph v-bind:source="arrowUp" v-bind:size="18" />
          </button>
        </div>
      </div>
      <div
        class="relative z-0 h-32 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent_0%,#000_16%,#000_84%,transparent_100%)]"
        v-on:pointermove="onDialPointerMove"
        v-on:pointerup="onDialPointerUp"
        v-on:pointercancel="onDialPointerUp"
      >
        <div class="absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 bg-page"></div>
        <div class="grid h-full grid-cols-3">
          <div
            v-for="column in dialColumns"
            v-bind:key="column.id"
            class="relative h-full cursor-ns-resize touch-none"
            v-on:pointerdown="onDialPointerDown(column.id, $event)"
          >
            <template v-for="slot in dialSlots" v-bind:key="slot">
              <p
                v-if="mealDialLabel(column.id, display12h, slot) !== ''"
                class="pointer-events-none absolute inset-x-0 top-1/2 text-center text-lg font-medium tabular-nums text-ink"
                v-bind:style="slotStyle(column.id, slot)"
              >
                {{ mealDialLabel(column.id, display12h, slot) }}
              </p>
            </template>
          </div>
        </div>
      </div>
      <div class="relative z-10 -mt-3.5 grid grid-cols-3">
        <div
          v-for="column in dialColumns"
          v-bind:key="`${column.id}-down`"
          class="flex justify-center"
        >
          <button
            type="button"
            class="inline-flex h-7 w-9 items-center justify-center border-0 bg-transparent p-0 text-ink"
            v-bind:aria-label="`${column.label}を次へ`"
            v-on:click="nudge(column.id, 1)"
          >
            <IconGlyph v-bind:source="arrowDown" v-bind:size="18" />
          </button>
        </div>
      </div>
    </div>
    <div class="mt-6 flex flex-col gap-2">
      <button
        type="button"
        class="w-full rounded-lg bg-select px-4 py-3 text-base font-medium text-on-select"
        v-on:click="onConfirm"
      >
        決定
      </button>
      <button
        type="button"
        class="w-full rounded-lg border-2 border-line bg-card px-4 py-3 text-base font-medium text-ink"
        v-on:click="onClear"
      >
        クリア
      </button>
      <button
        type="button"
        class="w-full rounded-lg px-4 py-3 text-base font-medium text-muted"
        v-on:click="onCancelClick"
      >
        キャンセル
      </button>
    </div>
  </dialog>
</template>
