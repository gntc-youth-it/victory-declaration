import { expect, test, type Page } from '@playwright/test'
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

  test('QR을 찍어 열면 찾은 QR로 세고, 같은 QR을 다시 열어도 한 번만 센다', async ({ page }) => {
    await fakeTreasureApi(page)

    await page.goto(`/q/${qrs[0].code}`)
    await page.goto(`/q/${qrs[0].code}`)
    await page.goto('/')

    await expect(page.getByText('찾은 QR 1개')).toBeVisible()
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

// QR은 80개쯤이라 다 찾는 게 목표가 아니다. 그래서 전체 수는 말하지 않고, 찾은 자료만 '내 영감 노트'에 쌓는다.
// 글을 쓰다가 아까 본 자료를 다시 보려고 그 QR까지 걸어가지 않아도 된다
test.describe('내 영감 노트', () => {
  const notes = (page: Page) => page.getByRole('region', { name: '내 영감 노트' })

  test('찾은 QR을 최근에 찾은 것부터 보여 주고, 전체 QR 수는 말하지 않는다', async ({ page }) => {
    await fakeTreasureApi(page)
    await seedProgress(page, { visited: [qrs[0].code, qrs[1].code] })

    await page.goto('/')

    await expect(notes(page).getByText('찾은 QR 2개')).toBeVisible()
    const links = notes(page).getByRole('link')
    await expect(links).toHaveCount(2)
    await expect(links.nth(0)).toContainText(qrs[1].title)
    await expect(links.nth(1)).toContainText(qrs[0].title)
    await expect(page.locator('body')).not.toContainText('개 중')
  })

  test('찾은 자료를 누르면 그 자료를 다시 볼 수 있다', async ({ page }) => {
    await fakeTreasureApi(page)
    await seedProgress(page, { visited: [qrs[0].code, qrs[2].code] })
    await page.goto('/')

    await notes(page).getByRole('link', { name: qrs[0].title }).click()

    await expect(page).toHaveURL(`/q/${qrs[0].code}`)
    await expect(page.getByRole('heading', { level: 1, name: qrs[0].title })).toBeVisible()
  })

  test('찾은 QR이 많으면 최근 5개만 보여 주고, 모두 보기로 펼친다', async ({ page }) => {
    test.skip(qrs.length <= 5, 'QR이 5개보다 많아야 한다')
    await fakeTreasureApi(page)
    await seedProgress(page, { visited: qrs.map((qr) => qr.code) })
    await page.goto('/')

    await expect(notes(page).getByText(`찾은 QR ${qrs.length}개`)).toBeVisible()
    await expect(notes(page).getByRole('link')).toHaveCount(5)
    await notes(page).getByRole('button', { name: '모두 보기' }).click()

    await expect(notes(page).getByRole('link')).toHaveCount(qrs.length)
  })

  test('지금은 없는 QR을 찾은 기록은 노트에 넣지 않는다', async ({ page }) => {
    await fakeTreasureApi(page)
    await seedProgress(page, { visited: ['removed1', qrs[0].code] })

    await page.goto('/')

    await expect(notes(page).getByText('찾은 QR 1개')).toBeVisible()
    await expect(notes(page).getByRole('link')).toHaveCount(1)
  })
})
