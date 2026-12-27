import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SiteHeader } from '../components/SiteHeader'
import { findQr } from '../content/qrs'

// 사이트 안에서 카메라로 QR을 찍는다. 아이폰 사파리에는 QR을 읽는 기능(BarcodeDetector)이 없어서
// 모든 휴대폰에서 같은 방법(jsQR)으로 읽는다.
// 이 화면은 QR 찍기를 눌렀을 때만 불러온다(loadScanPage.tsx). 첫 화면을 빨리 열기 위해서다

type Camera = 'starting' | 'scanning' | 'denied' | 'unavailable'

// 한 번 읽을 때 쓰는 그림 크기와 읽는 간격. 크게 자주 읽을수록 잘 읽지만 휴대폰이 느려진다
const FRAME = 480
const INTERVAL_MS = 150
// 행사 QR이 아니라는 안내를 이만큼 보여 준다
const FOREIGN_NOTICE_MS = 3000

export default function ScanPage() {
  const navigate = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const [camera, setCamera] = useState<Camera>('starting')
  const [foreign, setForeign] = useState(false)
  // 다시 시도를 누를 때마다 카메라를 새로 연다
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stream: MediaStream | null = null
    let scanTimer: number | undefined
    let noticeTimer: number | undefined
    let stopped = false
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })

    // 화면을 떠나거나 QR을 찾으면 카메라를 끈다
    const stop = () => {
      stopped = true
      window.clearTimeout(scanTimer)
      window.clearTimeout(noticeTimer)
      stream?.getTracks().forEach((track) => track.stop())
      stream = null
    }

    const scan = () => {
      if (stopped) return
      const text = video.current && context ? readFrame(video.current, canvas, context) : null
      if (text !== null) {
        const code = qrCodeOf(text)
        if (code) {
          stop()
          navigator.vibrate?.(30)
          navigate(`/q/${code}`)
          return
        }
        setForeign(true)
        window.clearTimeout(noticeTimer)
        noticeTimer = window.setTimeout(() => setForeign(false), FOREIGN_NOTICE_MS)
      }
      scanTimer = window.setTimeout(scan, INTERVAL_MS)
    }

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera('unavailable')
        return
      }
      let opened: MediaStream
      try {
        opened = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' } },
        })
      } catch (error) {
        if (stopped) return
        const name = error instanceof DOMException ? error.name : ''
        setCamera(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable')
        return
      }
      if (stopped) {
        opened.getTracks().forEach((track) => track.stop())
        return
      }
      stream = opened
      const element = video.current!
      element.srcObject = opened
      // 소리 없는 영상이라 대부분 바로 재생된다. 막히면 화면을 누를 때 재생된다
      await element.play().catch(() => undefined)
      if (stopped) return
      setCamera('scanning')
      scan()
    }

    void start()
    return stop
  }, [attempt, navigate])

  const retry = () => {
    setCamera('starting')
    setAttempt((count) => count + 1)
  }

  return (
    <>
      <SiteHeader />
      <main className="page scanner">
        <h1 className="page-title">QR 찍기</h1>
        <div className={`scanner__view scanner__view--${camera}`}>
          <video
            ref={video}
            className="scanner__video"
            aria-label="카메라 화면"
            muted
            playsInline
            autoPlay
            onClick={() => void video.current?.play()}
          />
          <div className={`slot scanner__frame ${camera === 'scanning' ? 'slot--marching' : ''}`} aria-hidden="true" />
        </div>
        <div className="scanner__status" role="status">
          <Status camera={camera} foreign={foreign} />
        </div>
        {camera === 'denied' && (
          <button type="button" className="button button--solid scanner__retry" onClick={retry}>
            다시 시도
          </button>
        )}
      </main>
    </>
  )
}

function Status({ camera, foreign }: { camera: Camera; foreign: boolean }) {
  switch (camera) {
    case 'starting':
      return <p>카메라를 켜는 중이에요.</p>
    case 'scanning':
      return foreign ? (
        <>
          <p className="scanner__lead">승리의 선포 QR이 아니에요.</p>
          <p>동산 곳곳에 있는 승리의 선포 QR을 비춰 주세요.</p>
        </>
      ) : (
        <p className="scanner__lead">QR을 네모 칸 안에 맞춰 주세요.</p>
      )
    case 'denied':
      return (
        <>
          <p className="scanner__lead">카메라를 쓸 수 있게 허용해 주세요.</p>
          <p>주소창 옆 설정에서 카메라를 허용한 뒤 다시 시도해 주세요. 휴대폰 기본 카메라로 QR을 찍어도 돼요.</p>
        </>
      )
    case 'unavailable':
      return (
        <>
          <p className="scanner__lead">이 휴대폰에서는 카메라를 열 수 없어요.</p>
          <p>휴대폰 기본 카메라로 QR을 찍어도 돼요.</p>
        </>
      )
  }
}

// 카메라에 보이는 가운데 정사각형(네모 칸이 그려진 곳)에서 QR을 읽는다. 없으면 null
function readFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
  const { videoWidth: width, videoHeight: height } = video
  if (!width || !height) return null
  const side = Math.min(width, height)
  const size = Math.min(side, FRAME)
  if (canvas.width !== size) {
    canvas.width = size
    canvas.height = size
  }
  context.drawImage(video, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size)
  const { data } = context.getImageData(0, 0, size, size)
  return jsQR(data, size, size, { inversionAttempts: 'dontInvert' })?.data ?? null
}

// QR에 담긴 주소에서 행사 QR의 code를 찾는다. 인쇄할 때 쓴 사이트 주소(도메인)가 달라도 /q/<code> 면 된다
function qrCodeOf(text: string): string | null {
  try {
    const match = new URL(text).pathname.match(/^\/q\/([^/]+)\/?$/)
    const code = match ? decodeURIComponent(match[1]) : null
    return code && findQr(code) ? code : null
  } catch {
    return null
  }
}
