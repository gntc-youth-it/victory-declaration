import { expect, test } from '@playwright/test'
import { booth } from '../src/content/event'
import { qrs } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'
import { seedProgress } from './support/progress'

test.describe('첫 화면', () => {
  test('행사 이름과 남은 깜짝 선물 수가 보인다', async ({ page }) => {
    await fakeTreasureApi(page, { remaining: 12 })

    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1, name: '승리의 선포' })).toBeVisible()
    await expect(page.getByText('2027 청년봉사선교회 백일장')).toBeVisible()
    await expect(page.getByText('남은 선물 12개')).toBeVisible()
    // 티셔츠 문구 붓글씨는 첫 화면에 두지 않는다
    await expect(page.getByRole('img', { name: '주님 끝까지 달려가겠습니다' })).toHaveCount(0)
  })

  test('깜짝 선물이 모두 나갔으면 알려 준다', async ({ page }) => {
    await fakeTreasureApi(page, { remaining: 0 })

    await page.goto('/')

    await expect(page.getByText('깜짝 선물이 모두 나갔어요')).toBeVisible()
  })

  test('은혜와진리동산에서 QR을 찾아 영감을 얻는 법을 알려 준다', async ({ page }) => {
    await fakeTreasureApi(page)

    await page.goto('/')

    await expect(page.getByText('은혜와진리동산 곳곳에 QR이 숨어 있어요.', { exact: false })).toBeVisible()
    await expect(page.getByText('아직 찾은 QR이 없어요')).toBeVisible()
    await expect(page.getByRole('link', { name: '내 어묵 교환권 보기' })).toHaveCount(0)
  })

  test('열어 본 QR 수를 보여 준다', async ({ page }) => {
    await fakeTreasureApi(page)
    await seedProgress(page, { visited: [qrs[0].code, qrs[1].code] })

    await page.goto('/')

    await expect(page.getByText(`${qrs.length}개 중 2개를 찾았어요`)).toBeVisible()
  })

  test('QR을 찍어 열면 찾은 QR로 세고, 같은 QR을 다시 열어도 한 번만 센다', async ({ page }) => {
    await fakeTreasureApi(page)

    await page.goto(`/q/${qrs[0].code}`)
    await page.goto(`/q/${qrs[0].code}`)
    await page.goto('/')

    await expect(page.getByText(`${qrs.length}개 중 1개를 찾았어요`)).toBeVisible()
  })

  test('작품 부스 위치를 알려 준다', async ({ page }) => {
    await fakeTreasureApi(page)

    await page.goto('/')

    await expect(page.getByRole('heading', { name: '작품 부스' })).toBeVisible()
    await expect(page.getByText(booth.place)).toBeVisible()
  })

  test('어묵 교환권을 받았으면 첫 화면에서 교환권으로 갈 수 있다', async ({ page }) => {
    await fakeTreasureApi(page)
    await seedProgress(page, {
      visited: [qrs[0].code],
      opened: { [qrs[0].code]: 'WIN' },
      ticket: { qrCode: qrs[0].code, wonAt: '2027-05-01T05:00:00.000Z', redeemedAt: null },
    })

    await page.goto('/')
    await page.getByRole('link', { name: '내 어묵 교환권 보기' }).click()

    await expect(page).toHaveURL('/ticket')
    await expect(page.getByRole('heading', { level: 1, name: '어묵 교환권' })).toBeVisible()
  })
})
