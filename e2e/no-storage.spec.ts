import { expect, test } from '@playwright/test'
import { qrs } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'

// 저장 공간이 꽉 찼거나 막힌 브라우저에서는 localStorage에 쓸 수 없다.
// 그래도 이 창이 열려 있는 동안은 찾은 QR, 받은 교환권, 교환 완료를 기억한다
test.describe('브라우저에 저장할 수 없을 때', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('저장 공간이 없어요', 'QuotaExceededError')
      }
    })
  })

  test('이 창에서는 찾은 QR과 받은 교환권, 교환 완료를 기억한다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${qrs[0].code}`)

    await page.getByRole('button', { name: '깜짝 선물 열기' }).click()
    await page.getByRole('dialog', { name: '당첨' }).getByRole('button', { name: '교환권 보기' }).click()
    const ticket = page.getByRole('region', { name: '어묵 교환권' })
    await expect(ticket).toBeVisible()
    await ticket.getByRole('button', { name: '교환 완료 (스태프용)' }).click()
    await ticket.getByRole('button', { name: '교환 완료', exact: true }).click()
    await expect(page.getByText('이미 어묵으로 바꾼 교환권이에요.')).toBeVisible()

    await page.getByRole('banner').getByRole('link').click()
    await expect(page.getByText('찾은 QR 1개')).toBeVisible()
    await expect(page.getByRole('link', { name: '내 어묵 교환권 보기' })).toBeVisible()
  })
})
