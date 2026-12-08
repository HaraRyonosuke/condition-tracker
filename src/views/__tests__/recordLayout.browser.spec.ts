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

function box(el: Element) {
  const rect = el.getBoundingClientRect()
  return {
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    left: rect.left,
    width: rect.width,
  }
}

function byText(selector: string, text: string) {
  const found = [...document.querySelectorAll(selector)].find(
    (el) => el.textContent?.trim() === text,
  )
  if (!found) throw new Error(`${selector}「${text}」が無い`)
  return found
}

function mainEl() {
  const found = document.querySelector('main')
  if (!found) throw new Error('main が無い')
  return found
}

function columnWrap() {
  const wrap = mainEl().children[1]
  if (!(wrap instanceof HTMLElement)) throw new Error('列の枠が無い')
  return wrap
}

function moodPane() {
  const heading = byText('h2', '気分チェック')
  const pane = heading.parentElement?.parentElement
  if (!(pane instanceof HTMLElement)) throw new Error('左の枠が無い')
  return pane
}

function copyPre() {
  const found = document.querySelector('pre')
  if (!(found instanceof HTMLElement)) throw new Error('コピーする文面が無い')
  return found
}

function shell() {
  const found = document.querySelector('.mx-auto')
  if (!(found instanceof HTMLElement)) throw new Error('中身の枠が無い')
  return found
}

function pageRoot() {
  const found = document.querySelector('.min-h-screen')
  if (!(found instanceof HTMLElement)) throw new Error('ページの枠が無い')
  return found
}

describe('画面は1列か2列か', () => {
  test('幅 390 は1列で、題と説明がその上に残る', async () => {
    await mountScreen(390, 800)
    const grid = columnWrap()
    const title = box(byText('h1', '日々の気分チェック'))
    const lead = box(
      byText(
        'p',
        '下の文面は選ぶたびに更新されます。そのままコピーして外部スレッドへ貼ってください。アプリ内には残りません。',
      ),
    )

    expect(getComputedStyle(grid).display).toBe('block')
    expect(title.bottom).toBeLessThanOrEqual(grid.getBoundingClientRect().top + 1)
    expect(lead.bottom).toBeLessThanOrEqual(grid.getBoundingClientRect().top + 1)
  })

  test('幅 1024 は2列で、題と説明がその上に残る', async () => {
    await mountScreen(1024, 800)
    const grid = columnWrap()
    const style = getComputedStyle(grid)
    const title = box(byText('h1', '日々の気分チェック'))
    const lead = box(
      byText(
        'p',
        '下の文面は選ぶたびに更新されます。そのままコピーして外部スレッドへ貼ってください。アプリ内には残りません。',
      ),
    )

    expect(style.display).toBe('grid')
    expect(style.gridTemplateColumns.split(' ').length).toBe(2)
    expect(title.bottom).toBeLessThanOrEqual(grid.getBoundingClientRect().top + 1)
    expect(lead.bottom).toBeLessThanOrEqual(grid.getBoundingClientRect().top + 1)
  })
})

describe('列の中身', () => {
  test('1列では題の下に、気分、お風呂、外出、食事、文面の順で積む', async () => {
    await mountScreen(390, 900)
    const tops = [
      box(byText('h1', '日々の気分チェック')).top,
      box(byText('h2', '気分チェック')).top,
      box(byText('legend', 'お風呂・シャワー')).top,
      box(byText('legend', '外出')).top,
      box(byText('legend', '食事')).top,
      box(byText('p', 'コピーする文面')).top,
    ]

    for (let index = 1; index < tops.length; index += 1) {
      expect(tops[index]).toBeGreaterThan(tops[index - 1] ?? 0)
    }
  })

  test('2列の左は気分、お風呂、外出、食事が同じ枠で、右は文面', async () => {
    await mountScreen(1024, 800)
    const pane = moodPane()
    const mood = byText('h2', '気分チェック')
    const bath = byText('legend', 'お風呂・シャワー')
    const outing = byText('legend', '外出')
    const meal = byText('legend', '食事')
    const copy = byText('p', 'コピーする文面')

    expect(pane.contains(mood)).toBe(true)
    expect(pane.contains(bath)).toBe(true)
    expect(pane.contains(outing)).toBe(true)
    expect(pane.contains(meal)).toBe(true)
    expect(pane.contains(copy)).toBe(false)
    expect(box(copy).left).toBeGreaterThan(box(mood).right)
  })
})

describe('お風呂と外出の並び', () => {
  test('1列ではお風呂の下に外出が続く', async () => {
    await mountScreen(390, 900)
    const bath = box(byText('legend', 'お風呂・シャワー'))
    const outing = box(byText('legend', '外出'))

    expect(outing.top).toBeGreaterThanOrEqual(bath.bottom - 1)
    expect(Math.abs(outing.left - bath.left)).toBeLessThanOrEqual(2)
  })

  test('2列ではお風呂と外出が横に並ぶ', async () => {
    await mountScreen(1024, 800)
    const bath = box(byText('legend', 'お風呂・シャワー'))
    const outing = box(byText('legend', '外出'))

    expect(outing.left).toBeGreaterThanOrEqual(bath.right - 2)
    expect(Math.abs(outing.top - bath.top)).toBeLessThanOrEqual(8)
  })
})

describe('ページのスクロール', () => {
  test('1列ではページ全体がスクロールし、左の枠と文面はそれぞれではスクロールしない', async () => {
    await mountScreen(390, 500)
    const pane = moodPane()
    const pre = copyPre()

    expect(document.documentElement.scrollHeight).toBeGreaterThan(window.innerHeight + 2)
    expect(pane.scrollHeight).toBeLessThanOrEqual(pane.clientHeight + 2)
    expect(pre.scrollHeight).toBeLessThanOrEqual(pre.clientHeight + 2)
  })

  test('2列ではページが画面の高さで止まり、はみ出しは各枠の中でスクロールする', async () => {
    await mountScreen(1024, 560)
    const pane = moodPane()
    const pre = copyPre()
    const root = pageRoot()

    expect(getComputedStyle(root).overflowY).toBe('hidden')
    expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(window.innerHeight + 2)
    expect(getComputedStyle(pane).overflowY).toBe('auto')
    expect(pane.scrollHeight).toBeGreaterThan(pane.clientHeight + 2)
    expect(getComputedStyle(pre).overflowY).toBe('auto')
    expect(pre.scrollHeight).toBeGreaterThan(pre.clientHeight + 2)
  })
})

describe('コピー文面のスクロール', () => {
  test('2列で文面が枠を超えると文面だけが縦にスクロールし、注意とボタンは下に残る', async () => {
    await mountScreen(1024, 560)
    const pre = copyPre()
    const preBox = box(pre)
    const note = box(document.querySelector('[role="note"]')!)
    const copyButton = box(byText('button', 'テキストをコピー'))
    const clearButton = box(byText('button', 'クリップボードを空にする'))

    expect(getComputedStyle(pre).overflowY).toBe('auto')
    expect(pre.scrollHeight).toBeGreaterThan(pre.clientHeight + 2)
    expect(note.top).toBeGreaterThanOrEqual(preBox.bottom - 1)
    expect(copyButton.top).toBeGreaterThanOrEqual(note.bottom - 1)
    expect(clearButton.top).toBeGreaterThanOrEqual(copyButton.bottom - 1)
  })
})

describe('左の枠のスクロール', () => {
  test('2列で下に続きがあるあいだ下端に印が出て、一番下では消える', async () => {
    await mountScreen(1024, 560)
    const pane = moodPane()
    const more = () => page.getByRole('button', { name: '下に続く' }).query()

    expect(pane.scrollHeight).toBeGreaterThan(pane.clientHeight + 2)
    expect(more()).not.toBeNull()

    pane.scrollTop = pane.scrollHeight
    pane.dispatchEvent(new Event('scroll'))
    await frames()

    expect(pane.scrollHeight - pane.scrollTop - pane.clientHeight).toBeLessThanOrEqual(2)
    expect(more()).toBeNull()
  })
})

describe('中身の幅', () => {
  test('幅 390 と幅 1024 では、中身が画面幅いっぱいで上限では切れていない', async () => {
    await mountScreen(390, 800)
    const narrow = shell()
    expect(
      Math.abs(narrow.clientWidth - (narrow.parentElement?.clientWidth ?? 0)),
    ).toBeLessThanOrEqual(1)

    await mountScreen(1024, 800)
    const wide = shell()
    expect(Math.abs(wide.clientWidth - (wide.parentElement?.clientWidth ?? 0))).toBeLessThanOrEqual(
      1,
    )
  })

  test('1列で 32rem より広い幅では、中身が 32rem で止まる', async () => {
    await mountScreen(700, 800)
    const inner = shell()
    expect(getComputedStyle(columnWrap()).display).toBe('block')
    expect(inner.clientWidth).toBeLessThanOrEqual(16 * 32 + 1)
    expect(inner.clientWidth).toBeGreaterThan(16 * 32 - 2)
    expect(inner.clientWidth).toBeLessThan((inner.parentElement?.clientWidth ?? 0) - 20)
  })

  test('2列で 64rem より広い幅では、中身が 64rem で止まる', async () => {
    await mountScreen(1400, 800)
    const inner = shell()
    expect(getComputedStyle(columnWrap()).display).toBe('grid')
    expect(inner.clientWidth).toBeLessThanOrEqual(16 * 64 + 1)
    expect(inner.clientWidth).toBeGreaterThan(16 * 64 - 2)
    expect(inner.clientWidth).toBeLessThan((inner.parentElement?.clientWidth ?? 0) - 20)
  })
})
