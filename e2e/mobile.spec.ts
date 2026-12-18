import { expect, test, type Page } from '@playwright/test'
import { qrs } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'
import { fakeCamera } from './support/camera'
import { seedProgress, type SeedProgress } from './support/progress'

// 참가자는 모두 휴대폰으로 본다. 작은 휴대폰(320px)부터 큰 휴대폰(412px)까지
// 화면이 옆으로 넘치지 않고, 누르는 곳은 손가락으로 누르기 쉬워야 한다(44px 이상)
const widths = [320, 360, 390, 412]
const MIN_TAP = 44

const ticket = { qrCode: qrs[0].code, wonAt: '2027-05-01T05:20:00.000Z', redeemedAt: null }
const won: SeedProgress = { visited: [qrs[0].code, qrs[1].code], opened: { [qrs[0].code]: 'WIN' }, ticket }
const codeOf = (kind: string) => qrs.find((qr) => qr.kind === kind)!.code

const screens: { name: string; path: string; seed?: SeedProgress }[] = [
  { name: '첫 화면', path: '/' },
  { name: '교환권을 받은 뒤 첫 화면', path: '/', seed: won },
  { name: '찾은 QR이 많은 첫 화면', path: '/', seed: { visited: qrs.map((qr) => qr.code) } },
  { name: '말씀 QR 화면', path: `/q/${codeOf('말씀')}` },
  { name: '설교 QR 화면', path: `/q/${codeOf('설교')}` },
  { name: '예시 작품 QR 화면', path: `/q/${codeOf('예시 작품')}` },
  { name: '교환권 화면', path: '/ticket', seed: won },
  { name: '교환권이 없는 교환권 화면', path: '/ticket' },
  { name: 'QR 찍기 화면', path: '/scan' },
]

async function open(page: Page, path: string, seed?: SeedProgress) {
  await fakeTreasureApi(page)
  await fakeCamera(page)
  if (seed) await seedProgress(page, seed)
  await page.goto(path)
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.evaluate(() => document.fonts.ready)
}

// 화면이 옆으로 넘치지 않고, 누르는 곳이 모두 MIN_TAP 이상인지 본다
async function expectFitsPhone(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, '옆으로 넘친 폭(px)').toBeLessThanOrEqual(0)

  const small = await page.evaluate((min) => {
    return Array.from(document.querySelectorAll('a, button'))
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < min || box.height < min))
      .map(({ element, box }) => `${element.textContent?.trim()} (${Math.round(box.width)}x${Math.round(box.height)})`)
  }, MIN_TAP)
  expect(small, `${MIN_TAP}px보다 작은 버튼이나 링크`).toEqual([])
}

for (const width of widths) {
  test.describe(`폭 ${width}px 휴대폰`, () => {
    test.use({ viewport: { width, height: 720 } })

    for (const screen of screens) {
      test(`${screen.name}이 옆으로 넘치지 않고, 누르는 곳이 충분히 크다`, async ({ page }) => {
        await open(page, screen.path, screen.seed)

        await expectFitsPhone(page)
      })
    }

    test('당첨 소식이 옆으로 넘치지 않고, 누르는 곳이 충분히 크다', async ({ page }) => {
      await fakeTreasureApi(page, { draws: ['WIN'] })
      await page.goto(`/q/${qrs[0].code}`)
      await page.evaluate(() => document.fonts.ready)
      await page.getByRole('button', { name: '깜짝 선물 열기' }).click()
      const news = page.getByRole('dialog', { name: '당첨' })
      await expect(news).toBeVisible()

      await expectFitsPhone(page)
      await expect(news.getByRole('button', { name: '교환권 보기' })).toBeInViewport({ ratio: 1 })
    })

    for (const path of ['/', `/q/${qrs[0].code}`]) {
      test(`${path} 맨 아래까지 내려도 마지막 내용이 QR 찍기 띠에 가리지 않는다`, async ({ page }) => {
        await open(page, path, won)

        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))

        const bar = await page.getByRole('navigation', { name: 'QR 찍기' }).boundingBox()
        const last = await page.locator('main > *').last().boundingBox()
        expect(bar).not.toBeNull()
        expect(last!.y + last!.height).toBeLessThanOrEqual(bar!.y)
      })
    }
  })
}
