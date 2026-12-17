import { expect, test } from '@playwright/test'
import { booth } from '../src/content/event'
import { qrs, type SermonMaterial, type VerseMaterial, type WorkMaterial } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'

// QR을 찍으면 작품에 영감을 줄 말씀, 설교, 예시 작품이 나온다
const verse = qrs.find((qr): qr is VerseMaterial => qr.kind === '말씀')
const sermon = qrs.find((qr): qr is SermonMaterial => qr.kind === '설교' && !!qr.videoUrl)
const work = qrs.find((qr): qr is WorkMaterial => qr.kind === '예시 작품' && qr.body.includes('\n'))

test.describe('QR 자료', () => {
  test.beforeEach(async ({ page }) => {
    await fakeTreasureApi(page)
  })

  test('말씀 QR을 열면 말씀과 성경 구절 위치가 보인다', async ({ page }) => {
    test.skip(!verse, '말씀 QR이 없다')

    await page.goto(`/q/${verse!.code}`)

    await expect(page.getByText('말씀', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: verse!.title })).toBeVisible()
    await expect(page.getByText(verse!.verse.text)).toBeVisible()
    await expect(page.getByText(verse!.verse.reference)).toBeVisible()
  })

  test('설교 QR을 열면 설교와 설교자가 보이고 설교 영상을 새 창으로 열 수 있다', async ({ page }) => {
    test.skip(!sermon, '영상이 있는 설교 QR이 없다')

    await page.goto(`/q/${sermon!.code}`)

    await expect(page.getByText('설교', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: sermon!.title })).toBeVisible()
    await expect(page.getByText(sermon!.preacher)).toBeVisible()
    for (const paragraph of sermon!.paragraphs) {
      await expect(page.getByText(paragraph)).toBeVisible()
    }
    const video = page.getByRole('link', { name: '설교 영상 보기' })
    await expect(video).toHaveAttribute('href', sermon!.videoUrl!)
    await expect(video).toHaveAttribute('target', '_blank')
  })

  test('예시 작품 QR을 열면 작품이 줄바꿈 그대로 보인다', async ({ page }) => {
    test.skip(!work, '여러 줄인 예시 작품 QR이 없다')

    await page.goto(`/q/${work!.code}`)

    await expect(page.getByText('예시 작품', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: work!.title })).toBeVisible()
    await expect(page.getByText(work!.author)).toBeVisible()
    const firstLine = work!.body.split('\n')[0]
    const body = page.getByText(firstLine)
    await expect(body).toBeVisible()
    expect(await body.innerText()).toBe(work!.body)
  })

  test('QR 화면에서도 작품 부스 위치를 알 수 있다', async ({ page }) => {
    await page.goto(`/q/${qrs[0].code}`)

    await expect(page.getByRole('heading', { name: '작품 부스' })).toBeVisible()
    await expect(page.getByText(booth.place)).toBeVisible()
  })

  test('없는 QR 주소면 없는 QR이라고 알려 주고 처음으로 갈 수 있다', async ({ page }) => {
    await page.goto('/q/no-such-code')

    await expect(page.getByRole('heading', { level: 1, name: '없는 QR이에요' })).toBeVisible()
    await expect(page.getByRole('button', { name: '깜짝 선물 열기' })).toHaveCount(0)
    await page.getByRole('link', { name: '처음으로' }).click()
    await expect(page).toHaveURL('/')
  })
})
