import { describe, expect, it } from 'vitest'
import {
  formatMealDisplay12h,
  mealDialLabel,
  mealHmFrom12h,
  shiftMealHour,
  shiftMealMinute,
  shiftMealPeriod,
  toMealHm,
} from '@/utils/datetime'

describe('formatMealDisplay12h', () => {
  it('午前0時は12時として出す', () => {
    expect(formatMealDisplay12h('00:00')).toEqual({ period: '午前', hour: 12, minute: '00' })
  })

  it('正午は午後12時として出す', () => {
    expect(formatMealDisplay12h('12:00')).toEqual({ period: '午後', hour: 12, minute: '00' })
  })

  it('午後の時はゼロ埋めしない', () => {
    expect(formatMealDisplay12h('13:08')).toEqual({ period: '午後', hour: 1, minute: '08' })
  })

  it('23時台は午後11時', () => {
    expect(formatMealDisplay12h('23:59')).toEqual({ period: '午後', hour: 11, minute: '59' })
  })

  it('秒付きのネイティブ値でも分まで使う', () => {
    expect(formatMealDisplay12h('08:30:00')).toEqual({ period: '午前', hour: 8, minute: '30' })
    expect(toMealHm('08:30:00')).toBe('08:30')
  })

  it('不正な文字列は null', () => {
    expect(formatMealDisplay12h('')).toBeNull()
    expect(formatMealDisplay12h('abc')).toBeNull()
  })
})

describe('食事時刻のダイヤル', () => {
  it('時は 12 の次が 1、1 の前が 12', () => {
    expect(shiftMealHour(12, 1)).toBe(1)
    expect(shiftMealHour(1, -1)).toBe(12)
  })

  it('分は 59 の次が 0、0 の前が 59', () => {
    expect(shiftMealMinute(59, 1)).toBe(0)
    expect(shiftMealMinute(0, -1)).toBe(59)
  })

  it('午前の上と午後の下には進まない', () => {
    expect(shiftMealPeriod('午前', -1)).toBe('午前')
    expect(shiftMealPeriod('午前', 1)).toBe('午後')
    expect(shiftMealPeriod('午後', 1)).toBe('午後')
    expect(shiftMealPeriod('午後', -1)).toBe('午前')
  })

  it('午前を選ぶと下に午後だけ、午後を選ぶと上に午前だけ出る', () => {
    const morning = { period: '午前' as const, hour: 8, minute: '30' }
    expect(mealDialLabel('period', morning, -1)).toBe('')
    expect(mealDialLabel('period', morning, 0)).toBe('午前')
    expect(mealDialLabel('period', morning, 1)).toBe('午後')

    const evening = { period: '午後' as const, hour: 2, minute: '40' }
    expect(mealDialLabel('period', evening, -1)).toBe('午前')
    expect(mealDialLabel('period', evening, 0)).toBe('午後')
    expect(mealDialLabel('period', evening, 1)).toBe('')
  })

  it('時が 2 のとき、上下の段は 1 と 3、その外は 12 と 4', () => {
    const current = { period: '午後' as const, hour: 2, minute: '40' }
    expect(mealDialLabel('hour', current, -2)).toBe('12')
    expect(mealDialLabel('hour', current, -1)).toBe('1')
    expect(mealDialLabel('hour', current, 0)).toBe('2')
    expect(mealDialLabel('hour', current, 1)).toBe('3')
    expect(mealDialLabel('hour', current, 2)).toBe('4')
  })

  it('分が 40 のとき、見える段は 38 から 42', () => {
    const current = { period: '午後' as const, hour: 2, minute: '40' }
    expect(mealDialLabel('minute', current, -2)).toBe('38')
    expect(mealDialLabel('minute', current, -1)).toBe('39')
    expect(mealDialLabel('minute', current, 0)).toBe('40')
    expect(mealDialLabel('minute', current, 1)).toBe('41')
    expect(mealDialLabel('minute', current, 2)).toBe('42')
  })

  it('午前／午後は、反対側の 1 段より外には出ない', () => {
    const morning = { period: '午前' as const, hour: 8, minute: '30' }
    expect(mealDialLabel('period', morning, -2)).toBe('')
    expect(mealDialLabel('period', morning, 2)).toBe('')

    const evening = { period: '午後' as const, hour: 2, minute: '40' }
    expect(mealDialLabel('period', evening, -2)).toBe('')
    expect(mealDialLabel('period', evening, 2)).toBe('')
  })

  it('画面の 12 時間を、コピーの 24 時間に戻す', () => {
    expect(mealHmFrom12h({ period: '午前', hour: 12, minute: '00' })).toBe('00:00')
    expect(mealHmFrom12h({ period: '午後', hour: 12, minute: '00' })).toBe('12:00')
    expect(mealHmFrom12h({ period: '午後', hour: 2, minute: '40' })).toBe('14:40')
  })
})
