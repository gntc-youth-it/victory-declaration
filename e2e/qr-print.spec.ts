import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { expect, test } from '@playwright/test'
import { qrs } from '../src/content/qrs'

// 행사 전에 npm run qr -- <사이트 주소> 로 QR마다 인쇄할 이미지를 만든다.
// 한 번 인쇄하면 고칠 수 없으니, 만든 QR을 실제로 읽어서 주소를 확인한다.
const run = promisify(execFile)
const require = createRequire(import.meta.url)
const site = 'https://victory.example'

let out: string

test.beforeEach(async () => {
  out = await mkdtemp(join(tmpdir(), 'qr-out-'))
})

test.afterEach(async () => {
  await rm(out, { recursive: true, force: true })
})

test.describe('인쇄용 QR 만들기', () => {
  test('QR마다 그 QR 화면 주소가 담긴 그림을 만든다', async ({ page }) => {
    await run('node', ['scripts/qr.mjs', `${site}/`, '--out', out])

    const files = (await readdir(out)).filter((name) => name.endsWith('.svg'))
    expect(files).toHaveLength(qrs.length)

    await page.goto('about:blank')
    await page.addScriptTag({ path: require.resolve('jsqr/dist/jsQR.js') })
    for (const qr of qrs) {
      const svg = await readFile(join(out, `${qr.code}.svg`), 'utf8')
      expect(await decode(page, svg)).toBe(`${site}/q/${qr.code}`)
    }
  })

  test('한 장에 모아 인쇄할 수 있게 QR마다 자료 이름과 주소를 붙인 목록을 만든다', async ({ page }) => {
    await run('node', ['scripts/qr.mjs', site, '--out', out])

    await page.goto(pathToFileURL(join(out, 'index.html')).href)

    for (const qr of qrs) {
      const card = page.getByRole('figure', { name: qr.title, exact: true })
      await expect(card).toBeVisible()
      await expect(card.getByText(qr.kind, { exact: true })).toBeVisible()
      await expect(card.getByText(`${site}/q/${qr.code}`)).toBeVisible()
      await expect(card.getByRole('img')).toBeVisible()
    }
  })

  test('인쇄하면 A4 한 장에 6개씩 빈칸 없이 들어간다', async ({ page }) => {
    await run('node', ['scripts/qr.mjs', site, '--out', out])

    await page.goto(pathToFileURL(join(out, 'index.html')).href)
    const pdf = await page.pdf({ preferCSSPageSize: true })

    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []
    expect(pages).toHaveLength(Math.ceil(qrs.length / 6))
  })

  test('사이트 주소 없이 만들려고 하면 주소를 알려 달라고 하고 아무것도 만들지 않는다', async () => {
    const result = await run('node', ['scripts/qr.mjs', '--out', out]).catch((error) => error)

    expect(result.code).not.toBe(0)
    expect(result.stderr).toContain('사이트 주소')
    expect(await readdir(out)).toHaveLength(0)
  })
})

// 브라우저에서 QR 그림을 그려 jsQR로 읽는다. data URL로 그려야 캔버스를 읽을 수 있다
async function decode(page: import('@playwright/test').Page, svg: string): Promise<string | null> {
  return page.evaluate(async (svgText) => {
    const image = new Image()
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`
    await image.decode()
    const size = 400
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, size, size)
    context.drawImage(image, 0, 0, size, size)
    const { data } = context.getImageData(0, 0, size, size)
    const jsQR = (window as unknown as { jsQR: (d: Uint8ClampedArray, w: number, h: number) => { data: string } | null }).jsQR
    return jsQR(data, size, size)?.data ?? null
  }, svg)
}
