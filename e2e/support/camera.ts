import type { Page } from '@playwright/test'
import QRCode from 'qrcode'

// 가짜 카메라. 휴대폰 카메라 대신 캔버스에 그린 화면을 영상으로 흘려보낸다.
// 사이트는 진짜 카메라처럼 그 영상에서 QR을 읽어야 한다.
export interface FakeCamera {
  // 카메라에 비출 QR. null이면 아무것도 비추지 않는다
  show(text: string | null): Promise<void>
  // 지금 켜져 있는 카메라 수
  liveCount(): Promise<number>
}

interface Options {
  // 처음부터 비출 QR
  show?: string | null
  // 카메라를 열 때 나는 오류. NotAllowedError는 허용 안 함, NotFoundError는 카메라 없음
  fail?: 'NotAllowedError' | 'NotFoundError'
}

type Matrix = { size: number; data: number[] } | null

function matrixOf(text: string | null): Matrix {
  if (text === null) return null
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  return { size: modules.size, data: Array.from(modules.data) }
}

export async function fakeCamera(page: Page, { show = null, fail }: Options = {}): Promise<FakeCamera> {
  await page.addInitScript(
    ({ initial, fail }) => {
      const state = { matrix: initial as Matrix, live: 0 }
      ;(window as unknown as { __fakeCamera: typeof state }).__fakeCamera = state

      navigator.mediaDevices.getUserMedia = async () => {
        if (fail) throw new DOMException('가짜 카메라 오류', fail)

        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 480
        const context = canvas.getContext('2d')!
        const draw = () => {
          context.fillStyle = '#d8d4cc'
          context.fillRect(0, 0, canvas.width, canvas.height)
          const matrix = state.matrix
          if (!matrix) return
          // 가운데에 흰 바탕(여백 4칸)을 깔고 QR을 그린다
          const cell = Math.floor(300 / (matrix.size + 8))
          const side = cell * (matrix.size + 8)
          const left = (canvas.width - side) / 2
          const top = (canvas.height - side) / 2
          context.fillStyle = '#fff'
          context.fillRect(left, top, side, side)
          context.fillStyle = '#000'
          for (let y = 0; y < matrix.size; y++) {
            for (let x = 0; x < matrix.size; x++) {
              if (matrix.data[y * matrix.size + x]) {
                context.fillRect(left + (x + 4) * cell, top + (y + 4) * cell, cell, cell)
              }
            }
          }
        }
        draw()
        const timer = setInterval(draw, 50)

        const stream = canvas.captureStream(20)
        state.live += 1
        for (const track of stream.getVideoTracks()) {
          const stop = track.stop.bind(track)
          let stopped = false
          track.stop = () => {
            if (!stopped) {
              stopped = true
              state.live -= 1
              clearInterval(timer)
            }
            stop()
          }
        }
        return stream
      }
    },
    { initial: matrixOf(show), fail },
  )

  return {
    show: async (text) => {
      await page.evaluate((matrix) => {
        ;(window as unknown as { __fakeCamera: { matrix: unknown } }).__fakeCamera.matrix = matrix
      }, matrixOf(text))
    },
    liveCount: () => page.evaluate(() => (window as unknown as { __fakeCamera: { live: number } }).__fakeCamera.live),
  }
}
