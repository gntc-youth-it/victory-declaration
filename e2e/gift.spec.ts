import { expect, test } from '@playwright/test'
import { qrs } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'

// QR마다 깜짝 선물을 한 번 열 수 있고, 선물인 어묵 교환권은 한 사람에 한 장이다.
// 당첨은 서버가 정한다. 이 브라우저에서 어느 QR의 선물을 열었는지는 localStorage에 남긴다.
const [first, second] = qrs
const openButton = '깜짝 선물 열기'
const won = '깜짝 선물! 어묵 교환권을 받았어요'
const lost = '이번에는 선물이 없어요. 다른 QR에서 또 열어 보세요.'

test.describe('깜짝 선물', () => {
  test('처음 연 QR에서 깜짝 선물을 두 번 눌러도 서버에는 한 번만 뽑는다', async ({ page }) => {
    const api = await fakeTreasureApi(page, { draws: ['LOSE'] })
    await page.goto(`/q/${first.code}`)

    await page.getByRole('button', { name: openButton }).dblclick()

    await expect(page.getByText(lost)).toBeVisible()
    expect(api.drawCount()).toBe(1)
  })

  test('당첨되면 그 자리에서 어묵 교환권이 나온다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${first.code}`)

    await page.getByRole('button', { name: openButton }).click()

    await expect(page.getByText(won)).toBeVisible()
    const ticket = page.getByRole('region', { name: '어묵 교환권' })
    await expect(ticket).toBeVisible()
    await expect(ticket.getByRole('timer', { name: '지금 시각' })).toBeVisible()
  })

  test('선물이 없으면 알려 주고, 같은 QR을 다시 열어도 깜짝 선물을 열 수 없다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['LOSE'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText(lost)).toBeVisible()

    await page.reload()

    await expect(page.getByText('이 QR의 깜짝 선물은 이미 열어 봤어요.')).toBeVisible()
    await expect(page.getByRole('button', { name: openButton })).toHaveCount(0)
  })

  test('선물이 없어도 다른 QR에서는 깜짝 선물을 열 수 있다', async ({ page }) => {
    const api = await fakeTreasureApi(page, { draws: ['LOSE', 'LOSE'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText(lost)).toBeVisible()

    await page.goto(`/q/${second.code}`)
    await page.getByRole('button', { name: openButton }).click()

    await expect(page.getByText(lost)).toBeVisible()
    expect(api.drawCount()).toBe(2)
  })

  test('어묵 교환권을 받은 뒤에는 다른 QR에서 깜짝 선물을 열 수 없다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText(won)).toBeVisible()

    await page.goto(`/q/${second.code}`)

    await expect(page.getByText('어묵 교환권을 이미 받았어요.')).toBeVisible()
    await expect(page.getByRole('button', { name: openButton })).toHaveCount(0)
    await page.getByRole('link', { name: '내 어묵 교환권 보기' }).click()
    await expect(page).toHaveURL('/ticket')
  })

  test('어묵 교환권이 모두 나갔으면 알려 주고, 그 QR의 기회는 남겨 둔다', async ({ page }) => {
    const api = await fakeTreasureApi(page, { draws: ['SOLD_OUT', 'LOSE'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText('어묵 교환권이 모두 나갔어요.')).toBeVisible()

    await page.reload()
    await page.getByRole('button', { name: openButton }).click()

    await expect(page.getByText(lost)).toBeVisible()
    expect(api.drawCount()).toBe(2)
  })

  for (const failure of ['ERROR', 'OFFLINE'] as const) {
    test(`서버에서 결과를 받지 못하면(${failure}) 다시 눌러 달라고 하고, 그 QR의 기회는 남겨 둔다`, async ({ page }) => {
      await fakeTreasureApi(page, { draws: [failure, 'LOSE'] })
      await page.goto(`/q/${first.code}`)

      await page.getByRole('button', { name: openButton }).click()
      await expect(page.getByText('깜짝 선물을 열지 못했어요. 다시 눌러 주세요.')).toBeVisible()
      await page.getByRole('button', { name: openButton }).click()

      await expect(page.getByText(lost)).toBeVisible()
    })
  }
})
