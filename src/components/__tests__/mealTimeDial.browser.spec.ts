import { createApp, type App as VueApp } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import App from '@/App.vue'
import '@/assets/main.css'

let app: VueApp | null = null

async function frames() {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

async function mountScreen(width: number, height: number) {
  app?.unmount()
  await page.viewport(width, height)
  document.body.replaceChildren()
  const root = document.createElement('div')
  root.id = 'app'
  document.body.append(root)
  app = createApp(App)
  app.use(createPinia())
  app.mount(root)
  await frames()
}

afterEach(() => {
  app?.unmount()
  app = null
  document.body.replaceChildren()
})

function center(el: Element) {
  const rect = el.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width }
}

async function openMorning() {
  await mountScreen(390, 1200)
  const morning = [...document.querySelectorAll('button')].find((button) =>
    button.textContent?.trim().startsWith('朝'),
  )
  if (!morning) throw new Error('朝が無い')
  morning.scrollIntoView()
  morning.click()
  await frames()
  const dialog = document.querySelector('dialog')
  if (!(dialog instanceof HTMLDialogElement) || !dialog.open)
    throw new Error('時刻の窓が開いていない')
  return dialog
}

describe('食事時刻の三列', () => {
  test('時、分、午前／午後の選んでいる段が、同じ高さで同じ幅にそろう', async () => {
    const dialog = await openMorning()
    const columns = [...dialog.querySelectorAll('.cursor-ns-resize')]
    expect(columns.length).toBe(3)

    const selected = columns.map((column) => {
      const labels = [...column.querySelectorAll('p')]
      const mid = center(column).y
      return labels.reduce((nearest, label) =>
        Math.abs(center(label).y - mid) < Math.abs(center(nearest).y - mid) ? label : nearest,
      )
    })
    const ys = selected.map((label) => center(label).y)
    const widths = columns.map((column) => center(column).width)
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1)
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1)

    const field = dialog.querySelector('[role="group"] > div')
    if (!(field instanceof HTMLElement)) throw new Error('時刻欄が無い')
    const left = columns[0]
    const right = columns[2]
    if (!left || !right) throw new Error('三列が無い')
    const columnsMid = (center(left).x + center(right).x) / 2
    expect(Math.abs(columnsMid - center(field).x)).toBeLessThan(1)
  })
})
