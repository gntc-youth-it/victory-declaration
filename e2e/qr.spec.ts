import { expect, test } from '@playwright/test'
import { booth } from '../src/content/event'
import { qrs, type SermonMaterial, type VerseMaterial, type WorkMaterial } from '../src/content/qrs'
import { fakeTreasureApi } from './support/api'

// QR을 찍으면 작품에 영감을 줄 말씀, 설교, 예시 작품이 나온다
const verse = qrs.find((qr): qr is VerseMaterial => qr.kind === '말씀')
const longVerse = qrs.find((qr): qr is VerseMaterial => qr.kind === '말씀' && qr.verse.text.includes('\n'))
const sermons = qrs.filter((qr): qr is SermonMaterial => qr.kind === '설교')
const sermon = sermons[0]
const works = qrs.filter((qr): qr is WorkMaterial => qr.kind === '예시 작품')
const work = works.find((qr) => qr.body?.includes('\n'))
const drawings = works.filter((qr) => qr.image)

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

  test('여러 절인 말씀은 절마다 줄을 바꿔 보여 준다', async ({ page }) => {
    test.skip(!longVerse, '여러 절인 말씀 QR이 없다')

    await page.goto(`/q/${longVerse!.code}`)

    const text = page.getByText(longVerse!.verse.text)
    await expect(text).toBeVisible()
    expect(await text.innerText()).toBe(longVerse!.verse.text)
  })

  test('설교 QR을 열면 본문 말씀과 설교, 기도가 보이고 교회 홈페이지의 원문을 새 창으로 열 수 있다', async ({ page }) => {
    test.skip(!sermon, '설교 QR이 없다')

    await page.goto(`/q/${sermon!.code}`)

    await expect(page.getByText('설교', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: sermon!.title })).toBeVisible()
    await expect(page.getByText(`본문 말씀 ${sermon!.scripture}`)).toBeVisible()
    const [year, month, day] = sermon!.date.split('-').map(Number)
    await expect(page.getByText(`${year}년 ${month}월 ${day}일 가정예배`)).toBeVisible()
    await expect(page.getByText(sermon!.intro)).toBeVisible()
    for (const { heading, text } of sermon!.points) {
      await expect(page.getByRole('heading', { level: 2, name: heading })).toBeVisible()
      await expect(page.getByText(text)).toBeVisible()
    }
    await expect(page.getByText(sermon!.prayer)).toBeVisible()
    const original = page.getByRole('link', { name: '교회 홈페이지에서 보기' })
    await expect(original).toHaveAttribute('href', sermon!.url)
    await expect(original).toHaveAttribute('target', '_blank')
  })

  test('예시 작품 QR을 열면 작품이 줄바꿈 그대로 보인다', async ({ page }) => {
    test.skip(!work, '여러 줄인 예시 작품 QR이 없다')

    await page.goto(`/q/${work!.code}`)

    await expect(page.getByText('예시 작품', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: work!.title })).toBeVisible()
    if (work!.author) await expect(page.getByText(work!.author)).toBeVisible()
    const firstLine = work!.body!.split('\n')[0]
    const body = page.getByText(firstLine)
    await expect(body).toBeVisible()
    expect(await body.innerText()).toBe(work!.body)
  })

  test('그림인 예시 작품 QR을 열면 그림이 잘리지 않고 화면 폭에 맞게 보인다', async ({ page }) => {
    test.skip(drawings.length === 0, '그림인 예시 작품 QR이 없다')

    for (const { code, title, image } of drawings) {
      await page.goto(`/q/${code}`)

      await expect(page.getByText('예시 작품', { exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      const drawing = page.getByRole('img', { name: image!.alt })
      await expect(drawing).toBeVisible()
      // 그림 파일이 정말 있고, 적어 둔 크기가 맞는지 본다. 크기가 틀리면 그림이 뜨면서 아래 버튼이 밀려
      // 다른 곳을 누르게 된다
      const natural = await drawing.evaluate(async (element: HTMLImageElement) => {
        await element.decode()
        return { width: element.naturalWidth, height: element.naturalHeight }
      })
      expect(natural, title).toEqual({ width: image!.width, height: image!.height })
      const box = (await drawing.boundingBox())!
      expect(box.width / box.height).toBeCloseTo(image!.width / image!.height, 1)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
    }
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

// 자료가 수십 개라 손으로 넣다가 겹치기 쉽다. code가 겹치면 뒤에 넣은 자료는 아무도 볼 수 없다
test.describe('QR 자료 목록', () => {
  test('code는 추측하기 어려운 8자이고, 서로 겹치지 않는다', () => {
    for (const { code, title } of qrs) {
      expect(code, title).toMatch(/^[a-z0-9]{8}$/)
    }
    expect(repeated(qrs.map((qr) => qr.code))).toEqual([])
  })

  test('영감 노트와 인쇄한 QR에서 알아볼 수 있게 제목이 서로 다르고, 같은 말씀을 두 번 넣지 않는다', () => {
    expect(repeated(qrs.map((qr) => qr.title))).toEqual([])
    expect(repeated(qrs.flatMap((qr) => (qr.kind === '말씀' ? [qr.verse.reference] : [])))).toEqual([])
  })

  test('설교마다 원문 주소가 다르고, 날짜는 2026-11-14처럼 쓴다', () => {
    expect(repeated(sermons.map((qr) => qr.url))).toEqual([])
    expect(sermons.filter((qr) => !/^\d{4}-\d{2}-\d{2}$/.test(qr.date)).map((qr) => qr.title)).toEqual([])
  })

  test('예시 작품에는 글이나 그림이 있다', () => {
    expect(works.filter((qr) => !qr.body && !qr.image).map((qr) => qr.title)).toEqual([])
  })
})

function repeated(values: string[]): string[] {
  return values.filter((value, index) => values.indexOf(value) !== index)
}
