import { expect, test } from 'vitest'
import { page } from 'vitest/browser'

test('画面のランナーが起動する', async () => {
  document.body.innerHTML = '<p>画面</p>'
  await expect.element(page.getByText('画面')).toBeVisible()
})
