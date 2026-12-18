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

  test('깜짝 선물이 모두 나갔으면 알려 주고, 그 QR의 기회는 남겨 둔다', async ({ page }) => {
    const api = await fakeTreasureApi(page, { draws: ['SOLD_OUT', 'LOSE'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText('깜짝 선물이 모두 나갔어요.')).toBeVisible()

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

// 당첨은 이 프로그램에서 가장 신나는 순간이라, 방금 당첨된 사람에게는 화면 가득 알린다
test.describe('당첨 소식', () => {
  test('당첨되면 화면 가득 당첨을 알리고, 교환권 보기를 누르면 그 자리의 교환권으로 간다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${first.code}`)

    await page.getByRole('button', { name: openButton }).click()

    const news = page.getByRole('dialog', { name: '당첨' })
    await expect(news).toBeVisible()
    await expect(news.getByText('어묵 교환권을 받았어요')).toBeVisible()
    await news.getByRole('button', { name: '교환권 보기' }).click()

    await expect(news).toHaveCount(0)
    await expect(page.getByRole('region', { name: '어묵 교환권' })).toBeInViewport()
  })

  test('당첨 소식은 Esc로도 닫을 수 있다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByRole('dialog', { name: '당첨' })).toBeVisible()

    await page.keyboard.press('Escape')

    await expect(page.getByRole('dialog', { name: '당첨' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: '어묵 교환권' })).toBeVisible()
  })

  test('당첨 소식이 떠 있는 동안에는 Tab을 눌러도 뒤 화면으로 가지 않는다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    const close = page.getByRole('dialog', { name: '당첨' }).getByRole('button', { name: '교환권 보기' })
    await expect(close).toBeFocused()

    await page.keyboard.press('Shift+Tab')
    await expect(close).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(close).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(`/q/${first.code}`)
    await expect(page.getByRole('region', { name: '어묵 교환권' })).toBeInViewport()
    // 닫은 뒤에는 교환권으로 초점이 간다
    await expect(page.locator(':focus')).toContainText('어묵 교환권')
  })

  test('큰 글씨로 보는 가로 휴대폰에서도 당첨 소식을 위아래로 넘겨 모두 볼 수 있다', async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 320 })
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${first.code}`)
    // 휴대폰 설정에서 글씨를 두 배로 키운 사람
    await page.evaluate(() => (document.documentElement.style.fontSize = '32px'))
    await page.getByRole('button', { name: openButton }).click()
    const news = page.getByRole('dialog', { name: '당첨' })
    await expect(news).toBeVisible()
    // 나타나는 움직임이 끝난 뒤에 본다
    await page.waitForTimeout(1200)
    await news.hover()

    // 맨 위로 넘기면 제목이 위로 잘리지 않고 보인다
    await page.mouse.wheel(0, -2000)
    const title = news.getByRole('heading', { name: '당첨' })
    await expect(title).toBeInViewport()
    expect((await title.boundingBox())!.y, '제목 윗변(px)').toBeGreaterThanOrEqual(0)
    // 끝까지 넘기면 교환권 보기가 다 보인다
    await page.mouse.wheel(0, 2000)
    const close = news.getByRole('button', { name: '교환권 보기' })
    await expect(close).toBeInViewport({ ratio: 1 })
    await close.click()

    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('선물이 없으면 당첨 소식은 나오지 않는다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['LOSE'] })
    await page.goto(`/q/${first.code}`)

    await page.getByRole('button', { name: openButton }).click()

    await expect(page.getByText(lost)).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('당첨 소식은 방금 연 화면에서만 나오고, 다시 열면 나오지 않는다', async ({ page }) => {
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByRole('dialog', { name: '당첨' })).toBeVisible()

    await page.reload()

    await expect(page.getByText('어묵 교환권을 이미 받았어요.')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

// 뽑기는 서버의 어묵 교환권을 쓴다. 결과를 잃어버리거나 같은 기회로 두 번 뽑지 않게 한다
test.describe('깜짝 선물 결과 지키기', () => {
  const opening = '깜짝 선물을 여는 중이에요.'

  test('당첨 결과가 오자마자 남겨서, 여는 모습이 끝나기 전에 새로고침해도 교환권이 남는다', async ({ page, context }) => {
    // 여는 모습이 끝나지 않도록 시계를 멈춘다
    await page.clock.install({ time: new Date('2027-05-01T14:00:00+09:00') })
    await page.clock.pauseAt(new Date('2027-05-01T14:00:01+09:00'))
    await fakeTreasureApi(page, { draws: ['WIN'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText(opening)).toBeVisible()

    const other = await context.newPage()
    await fakeTreasureApi(other)
    await other.goto('/ticket')
    await expect(other.getByRole('region', { name: '어묵 교환권' })).toBeVisible()

    await page.reload()
    await expect(page.getByText('어묵 교환권을 이미 받았어요.')).toBeVisible()
    await expect(page.getByRole('button', { name: openButton })).toHaveCount(0)
  })

  test('여는 중에 다른 화면에 갔다 돌아와도 같은 선물을 기다리고, 서버에는 한 번만 뽑는다', async ({ page }) => {
    const api = await fakeTreasureApi(page, { draws: ['WIN'], holdDraws: true })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect.poll(() => api.drawCount()).toBe(1)

    await page.getByRole('banner').getByRole('link').click()
    await expect(page).toHaveURL('/')
    await page.goBack()

    await expect(page.getByText(opening)).toBeVisible()
    await expect(page.getByRole('button', { name: openButton })).toHaveCount(0)
    api.releaseDraws()
    await expect(page.getByText(won)).toBeVisible()
    expect(api.drawCount()).toBe(1)
  })

  test('다른 창에서 어묵 교환권을 받았으면, 다시 눌러 달라던 화면에서도 더 열 수 없다', async ({ page, context }) => {
    await fakeTreasureApi(page, { draws: ['ERROR'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText('깜짝 선물을 열지 못했어요. 다시 눌러 주세요.')).toBeVisible()

    const other = await context.newPage()
    await fakeTreasureApi(other, { draws: ['WIN'] })
    await other.goto(`/q/${second.code}`)
    await other.getByRole('button', { name: openButton }).click()
    await expect(other.getByText(won)).toBeVisible()

    await expect(page.getByText('어묵 교환권을 이미 받았어요.')).toBeVisible()
    await expect(page.getByRole('button', { name: openButton })).toHaveCount(0)
  })

  test('다른 창에서 같은 QR의 선물을 열었으면, 다시 눌러 달라던 화면에서도 더 열 수 없다', async ({ page, context }) => {
    await fakeTreasureApi(page, { draws: ['ERROR'] })
    await page.goto(`/q/${first.code}`)
    await page.getByRole('button', { name: openButton }).click()
    await expect(page.getByText('깜짝 선물을 열지 못했어요. 다시 눌러 주세요.')).toBeVisible()

    const other = await context.newPage()
    await fakeTreasureApi(other, { draws: ['LOSE'] })
    await other.goto(`/q/${first.code}`)
    await other.getByRole('button', { name: openButton }).click()
    await expect(other.getByText(lost)).toBeVisible()

    await expect(page.getByText('이 QR의 깜짝 선물은 이미 열어 봤어요.')).toBeVisible()
    await expect(page.getByRole('button', { name: openButton })).toHaveCount(0)
  })
})
