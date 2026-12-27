import { expect, test } from '@playwright/test'
import { qrs } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'
import { seedProgress } from './support/progress'

// 깜짝 선물이 무엇인지(어묵 교환권)는 당첨되어야 알 수 있다
const secret = '어묵'
const openButton = '깜짝 선물 열기'

test.describe('깜짝 선물이 무엇인지는 당첨되어야 안다', () => {
  test('첫 화면에서는 선물이 무엇인지 말하지 않고, 당첨되는 행운을 가져가 보라고 한다', async ({ page }) => {
    await fakeTreasureApi(page, { remaining: 12 })

    await page.goto('/')

    await expect(page.getByText('깜짝 선물에 당첨되는 행운까지 가져가 보세요.', { exact: false })).toBeVisible()
    await expect(page.getByText('남은 선물 12개')).toBeVisible()
    await expect(page.locator('body')).not.toContainText(secret)
  })

  test('깜짝 선물이 모두 나갔어도 선물이 무엇인지 말하지 않는다', async ({ page }) => {
    await fakeTreasureApi(page, { remaining: 0, draws: ['SOLD_OUT'] })

    await page.goto('/')
    await expect(page.getByText('깜짝 선물이 모두 나갔어요')).toBeVisible()
    await expect(page.locator('body')).not.toContainText(secret)

    await page.goto(`/q/${qrs[0].code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText('깜짝 선물이 모두 나갔어요.')).toBeVisible()
    await expect(page.locator('body')).not.toContainText(secret)
  })

  test('QR 화면에서 선물을 열기 전과 당첨되지 않았을 때는 선물이 무엇인지 말하지 않는다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['LOSE'] })

    // QR이 수십 개라 화면은 종류마다 하나씩만 열어 보고, 나머지는 자료에 그 말이 없는지로 본다
    expect(JSON.stringify(qrs)).not.toContain(secret)
    const oneOfEachKind = [...new Map(qrs.map((qr) => [qr.kind, qr])).values()]
    for (const qr of oneOfEachKind) {
      await page.goto(`/q/${qr.code}`)
      await expect(page.getByRole('button', { name: openButton })).toBeVisible()
      await expect(page.locator('body')).not.toContainText(secret)
    }

    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText('이번에는 선물이 없어요.', { exact: false })).toBeVisible()
    await expect(page.locator('body')).not.toContainText(secret)
  })

  test('당첨 전에 교환권 화면을 열어도 선물이 무엇인지 말하지 않는다', async ({ page }) => {
    await fakeTreasureApi(page)
    await seedProgress(page, { visited: [qrs[0].code], opened: { [qrs[0].code]: 'LOSE' } })

    await page.goto('/ticket')

    await expect(page.getByText('아직 당첨된 깜짝 선물이 없어요.')).toBeVisible()
    await expect(page.locator('body')).not.toContainText(secret)
  })

  test('당첨되면 그때 선물이 어묵 교환권인 걸 알려 준다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${qrs[0].code}`)

    await page.getByRole('button', { name: openButton }).click()

    await expect(page.getByText('깜짝 선물! 어묵 교환권을 받았어요')).toBeVisible()
    await expect(page.getByRole('region', { name: '어묵 교환권' })).toBeVisible()
  })
})
