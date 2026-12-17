import { expect, test } from '@playwright/test'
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

    await expect(page.getByText(`${qrs.length}개 중 1개를 찾았어요`)).toBeVisible()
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
})
