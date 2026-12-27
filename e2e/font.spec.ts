import { expect, test, type Page } from '@playwright/test'
import { qrs } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'
import { seedProgress } from './support/progress'

// 붓글씨는 그리운 경찰감성체다. 폰트 파일을 고치거나 나눠 주는 게 금지라 저장소에 넣지 않고
// 눈누가 안내하는 웹폰트 주소에서 받는다. 1MB라서 동산에서 인터넷이 느리면 늦게 오거나 못 올 수 있다
const FONT = 'https://cdn.jsdelivr.net/gh/projectnoonnu/2601-6@1.0/Griun_PolSensibility-Rg.woff2'
const ticket = { qrCode: qrs[0].code, wonAt: '2027-05-01T05:20:00.000Z', redeemedAt: null }

const overflowOf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('붓글씨', () => {
  test('제목은 그리운 경찰감성체로 쓰고, 눈누가 안내하는 주소에서 한 번만 받는다', async ({ page }) => {
    await fakeTreasureApi(page)
    const requests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('Griun_PolSensibility')) requests.push(request.url())
    })

    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)

    const title = page.getByRole('heading', { level: 1, name: '승리의 선포' })
    await expect(title).toHaveCSS('font-family', /^"Griun PolSensibility"/)
    expect(requests).toEqual([FONT])
  })

  for (const width of [320, 390]) {
    test(`글씨를 받지 못해도 글이 바로 보이고 화면이 옆으로 넘치지 않는다 (폭 ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 720 })
      await page.route(FONT, (route) => route.abort())
      await fakeTreasureApi(page)
      await seedProgress(page, { visited: qrs.map((qr) => qr.code), opened: { [qrs[0].code]: 'WIN' }, ticket })

      for (const path of ['/', `/q/${qrs[0].code}`, '/ticket']) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        expect(await overflowOf(page), `${path} 옆으로 넘친 폭(px)`).toBeLessThanOrEqual(0)
      }
    })
  }
})
