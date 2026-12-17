import { expect, test } from '@playwright/test'
import { qrs } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'
import { seedProgress } from './support/progress'

// 당첨된 사람은 교환권 화면을 스태프에게 보여 주고 어묵을 받는다.
// 시계가 초 단위로 움직여서 캡처한 화면과 구별하고, 스태프가 교환 완료를 눌러 같은 화면으로 두 번 받지 못하게 한다.
const ticket = { qrCode: qrs[0].code, wonAt: '2027-05-01T05:20:00.000Z', redeemedAt: null }

test.describe('어묵 교환권', () => {
  test.beforeEach(async ({ page }) => {
    await fakeTreasureApi(page)
  })

  test('지금 시각이 초 단위로 나오고 1초마다 바뀐다', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-05-01T14:32:07+09:00') })
    await seedProgress(page, { visited: [qrs[0].code], opened: { [qrs[0].code]: 'WIN' }, ticket })

    await page.goto('/ticket')

    const clock = page.getByRole('timer', { name: '지금 시각' })
    await expect(clock).toHaveText('14:32:07')
    await page.clock.runFor(1000)
    await expect(clock).toHaveText('14:32:08')
    await page.clock.runFor(60_000)
    await expect(clock).toHaveText('14:33:08')
  })

  test('스태프가 교환 완료를 확인하면 교환 완료로 바뀌고, 다시 열어도 그대로다', async ({ page }) => {
    await seedProgress(page, { visited: [qrs[0].code], opened: { [qrs[0].code]: 'WIN' }, ticket })
    await page.goto('/ticket')

    await page.getByRole('button', { name: '교환 완료 (스태프용)' }).click()
    await expect(page.getByText('정말 교환을 마칠까요? 되돌릴 수 없어요.')).toBeVisible()
    await page.getByRole('button', { name: '교환 완료', exact: true }).click()

    await expect(page.getByText('이미 어묵으로 바꾼 교환권이에요.')).toBeVisible()
    await expect(page.getByRole('timer', { name: '지금 시각' })).toHaveCount(0)
    await page.reload()
    await expect(page.getByText('이미 어묵으로 바꾼 교환권이에요.')).toBeVisible()
    await expect(page.getByRole('button', { name: '교환 완료 (스태프용)' })).toHaveCount(0)
  })

  test('교환 완료를 취소하면 교환권은 그대로다', async ({ page }) => {
    await seedProgress(page, { visited: [qrs[0].code], opened: { [qrs[0].code]: 'WIN' }, ticket })
    await page.goto('/ticket')

    await page.getByRole('button', { name: '교환 완료 (스태프용)' }).click()
    await page.getByRole('button', { name: '취소' }).click()

    await expect(page.getByRole('timer', { name: '지금 시각' })).toBeVisible()
    await expect(page.getByRole('button', { name: '교환 완료 (스태프용)' })).toBeVisible()
    await expect(page.getByText('이미 어묵으로 바꾼 교환권이에요.')).toHaveCount(0)
  })

  test('교환권이 없는데 교환권 화면을 열면 받은 교환권이 없다고 알려 준다', async ({ page }) => {
    await page.goto('/ticket')

    await expect(page.getByText('아직 받은 어묵 교환권이 없어요.')).toBeVisible()
    await expect(page.getByRole('timer')).toHaveCount(0)
    await page.getByRole('link', { name: '처음으로' }).click()
    await expect(page).toHaveURL('/')
  })
})
