import { expect, test, type Page } from '@playwright/test'
import { qrs } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'
import { fakeCamera } from './support/camera'

// 사이트 안에서 카메라로 QR을 찍는다. 휴대폰 기본 카메라 앱을 따로 열지 않아도 된다.
// QR에는 사이트 주소가 들어 있다. 인쇄할 때 쓴 주소(도메인)가 달라도 /q/<code> 이면 그 QR 화면을 연다
const printedSite = 'https://victory.example'

test.describe('QR 찍기', () => {
  test.beforeEach(async ({ page }) => {
    await fakeTreasureApi(page)
  })

  test('첫 화면에서 QR 찍기를 누르고 행사 QR을 비추면 그 QR 화면이 열린다', async ({ page }) => {
    const target = qrs[1]
    await fakeCamera(page, { show: `${printedSite}/q/${target.code}` })
    await page.goto('/')

    await page.getByRole('link', { name: 'QR 찍기' }).click()

    await expect(page).toHaveURL(`/q/${target.code}`)
    await expect(page.getByRole('heading', { level: 1, name: target.title })).toBeVisible()
  })

  test('카메라가 켜지면 QR을 칸 안에 맞추라고 알려 준다', async ({ page }) => {
    await fakeCamera(page)

    await page.goto('/scan')

    await expect(page.getByRole('heading', { level: 1, name: 'QR 찍기' })).toBeVisible()
    await expect(page.getByText('QR을 네모 칸 안에 맞춰 주세요.')).toBeVisible()
  })

  test('행사 QR이 아니면 알려 주고, 이어서 행사 QR을 비추면 그 QR 화면이 열린다', async ({ page }) => {
    const camera = await fakeCamera(page, { show: 'https://example.com/menu' })
    await page.goto('/scan')

    await expect(page.getByText('승리의 선포 QR이 아니에요.')).toBeVisible()
    await camera.show(`${printedSite}/q/${qrs[2].code}`)

    await expect(page).toHaveURL(`/q/${qrs[2].code}`)
  })

  test('없는 QR 주소가 담긴 QR이면 행사 QR이 아니라고 알려 준다', async ({ page }) => {
    await fakeCamera(page, { show: `${printedSite}/q/no-such-code` })

    await page.goto('/scan')

    await expect(page.getByText('승리의 선포 QR이 아니에요.')).toBeVisible()
    await expect(page).toHaveURL('/scan')
  })

  test('QR을 찍으면 찾은 QR로 센다', async ({ page }) => {
    await fakeCamera(page, { show: `${printedSite}/q/${qrs[0].code}` })
    await page.goto('/scan')
    await expect(page).toHaveURL(`/q/${qrs[0].code}`)

    await page.getByRole('banner').getByRole('link').click()

    await expect(page.getByText('찾은 QR 1개')).toBeVisible()
  })

  test('QR 화면에서 바로 다음 QR을 찍으러 갈 수 있다', async ({ page }) => {
    const camera = await fakeCamera(page)
    await page.goto(`/q/${qrs[0].code}`)

    await page.getByRole('link', { name: 'QR 찍기' }).click()
    await expect(page).toHaveURL('/scan')
    await camera.show(`${printedSite}/q/${qrs[3].code}`)

    await expect(page).toHaveURL(`/q/${qrs[3].code}`)
  })

  test('QR을 찍고 나면 카메라를 끈다', async ({ page }) => {
    const camera = await fakeCamera(page)
    await page.goto('/scan')
    await expect(page.getByText('QR을 네모 칸 안에 맞춰 주세요.')).toBeVisible()
    await expect.poll(() => camera.liveCount()).toBe(1)

    await camera.show(`${printedSite}/q/${qrs[0].code}`)

    await expect(page).toHaveURL(`/q/${qrs[0].code}`)
    await expect.poll(() => camera.liveCount()).toBe(0)
  })

  test('카메라를 허용하지 않으면 허용하는 법과 기본 카메라로 찍는 법을 알려 주고, 다시 시도할 수 있다', async ({ page }) => {
    await fakeCamera(page, { fail: 'NotAllowedError' })

    await page.goto('/scan')

    await expect(page.getByText('카메라를 쓸 수 있게 허용해 주세요.')).toBeVisible()
    await expect(page.getByText('휴대폰 기본 카메라로 QR을 찍어도 돼요.', { exact: false })).toBeVisible()
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible()
  })

  test('카메라가 없으면 휴대폰 기본 카메라로 찍으라고 알려 준다', async ({ page }) => {
    await fakeCamera(page, { fail: 'NotFoundError' })

    await page.goto('/scan')

    await expect(page.getByText('이 휴대폰에서는 카메라를 열 수 없어요.')).toBeVisible()
    await expect(page.getByText('휴대폰 기본 카메라로 QR을 찍어도 돼요.', { exact: false })).toBeVisible()
  })

  // 새로 배포하면 전에 열어 둔 화면이 찾는 QR 찍기 파일은 없어지고, 그 자리에 index.html이 온다(vercel.json)
  test('열어 둔 사이에 사이트가 새로 배포됐어도 QR 찍기를 누르면 바로 찍을 수 있다', async ({ page }) => {
    await fakeCamera(page, { show: `${printedSite}/q/${qrs[1].code}` })
    const missing = await missingScanFile(page, { times: 1 })
    await page.goto('/')

    await page.getByRole('link', { name: 'QR 찍기' }).click()

    await expect(page).toHaveURL(`/q/${qrs[1].code}`)
    expect(missing.count()).toBe(1)
  })

  test('QR 찍기를 끝내 불러오지 못하면 빈 화면 대신 알려 주고, 다시 시도할 수 있다', async ({ page }) => {
    await fakeCamera(page)
    const missing = await missingScanFile(page)
    await page.goto('/')

    await page.getByRole('link', { name: 'QR 찍기' }).click()

    await expect(page.getByText('QR 찍기를 열지 못했어요.')).toBeVisible()
    await expect(page.getByText('휴대폰 기본 카메라로 QR을 찍어도 돼요.', { exact: false })).toBeVisible()
    // 저절로 다시 여는 건 한 번뿐이다. 계속 새로고침하지 않는다
    await page.waitForTimeout(1000)
    expect(missing.count()).toBe(2)

    await missing.restore()
    await page.getByRole('button', { name: '다시 시도' }).click()

    await expect(page.getByText('QR을 네모 칸 안에 맞춰 주세요.')).toBeVisible()
  })

  test('신호가 끊겨 QR 찍기를 불러오지 못하면, 새로고침하지 않고 알려 준다', async ({ page }) => {
    await fakeCamera(page)
    const missing = await missingScanFile(page)
    await page.goto('/')
    let reloads = 0
    await page.route((url) => url.pathname === '/' || url.pathname === '/scan', (route) => {
      if (route.request().isNavigationRequest()) reloads += 1
      return route.abort()
    })

    await page.getByRole('link', { name: 'QR 찍기' }).click()

    await expect(page.getByText('QR 찍기를 열지 못했어요.')).toBeVisible()
    expect(missing.count()).toBe(1)
    expect(reloads).toBe(0)
  })

  test('사이트의 응답이 오지 않으면 계속 기다리지 않고, 열지 못했다고 알려 준다', async ({ page }) => {
    await fakeCamera(page)
    await missingScanFile(page)
    await page.goto('/')
    await page.route((url) => url.pathname === '/', () => undefined)

    await page.getByRole('link', { name: 'QR 찍기' }).click()

    await expect(page.getByText('QR 찍기를 여는 중이에요.')).toBeVisible()
    await expect(page.getByText('QR 찍기를 열지 못했어요.')).toBeVisible({ timeout: 8000 })
  })

  test('기다리는 사이에 다른 화면으로 가면 그 화면을 새로고침하지 않는다', async ({ page }) => {
    await fakeCamera(page)
    await missingScanFile(page)
    await page.goto('/')
    const site = hold()
    let reloads = 0
    await page.route((url) => url.pathname === '/', async (route) => {
      if (route.request().isNavigationRequest()) reloads += 1
      await site.released
      await route.fallback()
    })
    await page.getByRole('link', { name: 'QR 찍기' }).click()
    await expect(page.getByText('QR 찍기를 여는 중이에요.')).toBeVisible()

    await page.getByRole('banner').getByRole('link').click()
    await expect(page.getByText('내 영감 노트')).toBeVisible()
    site.release()
    await page.waitForTimeout(500)

    expect(reloads).toBe(0)
  })

  test('깜짝 선물을 여는 중이면 결과를 받은 뒤에 새로고침해서, 받은 교환권을 잃어버리지 않는다', async ({ page }) => {
    await fakeCamera(page)
    const missing = await missingScanFile(page)
    const server = hold()
    await page.route('**/treasure/draw', async (route) => {
      await server.released
      await route.fulfill({ json: { result: 'WIN' }, headers: { 'access-control-allow-origin': '*' } })
    })
    await page.goto(`/q/${qrs[0].code}`)
    await page.getByRole('button', { name: '깜짝 선물 열기' }).click()

    await page.getByRole('link', { name: 'QR 찍기' }).click()
    await expect(page.getByText('QR 찍기를 여는 중이에요.')).toBeVisible()
    await page.waitForTimeout(500)
    expect(missing.count()).toBe(1)
    server.release()

    await expect(page.getByText('QR 찍기를 열지 못했어요.')).toBeVisible()
    expect(missing.count()).toBe(2)
    await page.getByRole('banner').getByRole('link').click()
    await expect(page.getByRole('link', { name: '내 어묵 교환권 보기' })).toBeVisible()
  })

  test('선물 결과가 늦어도, 다시 시도를 누르면 결과를 받은 뒤에 새로고침한다', async ({ page }) => {
    await fakeCamera(page)
    const missing = await missingScanFile(page)
    const server = hold()
    await page.route('**/treasure/draw', async (route) => {
      await server.released
      await route.fulfill({ json: { result: 'WIN' }, headers: { 'access-control-allow-origin': '*' } })
    })
    await page.goto(`/q/${qrs[0].code}`)
    await page.getByRole('button', { name: '깜짝 선물 열기' }).click()
    await page.getByRole('link', { name: 'QR 찍기' }).click()
    await expect(page.getByText('QR 찍기를 열지 못했어요.')).toBeVisible({ timeout: 8000 })

    await page.getByRole('button', { name: '다시 시도' }).click()
    await page.waitForTimeout(500)
    expect(missing.count()).toBe(1)
    await missing.restore()
    server.release()

    await expect(page.getByText('QR을 네모 칸 안에 맞춰 주세요.')).toBeVisible()
    await page.getByRole('banner').getByRole('link').click()
    await expect(page.getByRole('link', { name: '내 어묵 교환권 보기' })).toBeVisible()
  })

  test('교환권을 저장할 수 없는 브라우저에서는 새로고침하지 않고, 기본 카메라로 찍으라고 알려 준다', async ({ page }) => {
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (this === window.localStorage) throw new DOMException('저장 공간이 없어요', 'QuotaExceededError')
        setItem.call(this, key, value)
      }
    })
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await fakeCamera(page)
    const missing = await missingScanFile(page)
    await page.goto(`/q/${qrs[0].code}`)
    await page.getByRole('button', { name: '깜짝 선물 열기' }).click()
    await page.getByRole('dialog', { name: '당첨' }).getByRole('button', { name: '교환권 보기' }).click()

    await page.getByRole('link', { name: 'QR 찍기' }).click()

    await expect(page.getByText('QR 찍기를 열지 못했어요.')).toBeVisible()
    await expect(page.getByText('휴대폰 기본 카메라로 QR을 찍어도 돼요.')).toBeVisible()
    await expect(page.getByRole('button', { name: '다시 시도' })).toHaveCount(0)
    expect(missing.count()).toBe(1)
    await page.getByRole('banner').getByRole('link').click()
    await expect(page.getByRole('link', { name: '내 어묵 교환권 보기' })).toBeVisible()
  })
})

// QR 찍기 화면의 파일을 달라고 하면 index.html을 준다. times만큼만 그러고 나면 제대로 준다
async function missingScanFile(page: Page, { times = Infinity }: { times?: number } = {}) {
  const file = /\/src\/pages\/ScanPage\.tsx/
  let count = 0
  await page.route(file, async (route) => {
    if (count >= times) return route.fallback()
    count += 1
    await route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' })
  })
  return { count: () => count, restore: () => page.unroute(file) }
}

// 응답을 붙잡아 두었다가 release를 부르면 보낸다
function hold() {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  return { released, release: () => release() }
}
