import type { ComponentType } from 'react'
import { SiteHeader } from '../components/SiteHeader'
import { isOpeningGift } from '../progress/gift'

// 저절로 새로고침했다는 표시. 새로고침해도 불러오지 못할 때 끝없이 되풀이하지 않게 한다
const RELOADED_KEY = 'victory-declaration-scan-reloaded'

// QR 찍기 화면을 불러온다. 열어 둔 사이에 사이트를 새로 배포하면 전에 있던 파일이 없어져서 불러오지 못한다.
// 그때는 한 번 새로고침해서 새 파일로 열고, 그래도 안 되면 빈 화면 대신 알려 준다
export async function loadScanPage(): Promise<{ default: ComponentType }> {
  try {
    const page = await import('./ScanPage')
    forgetReload()
    return page
  } catch {
    if (await canReload()) {
      window.location.reload()
      // 새로고침될 때까지 아무것도 바꾸지 않는다
      return new Promise(() => undefined)
    }
    return { default: ScanFailedPage }
  }
}

async function canReload(): Promise<boolean> {
  // 신호가 없을 때 새로고침하면 브라우저의 오류 화면으로 넘어가므로, 사이트에 닿는지 먼저 본다
  try {
    const response = await fetch('/', { cache: 'no-store' })
    if (!response.ok) return false
  } catch {
    return false
  }
  // 선물을 여는 중에 새로고침하면 당첨된 결과를 받지 못할 수 있다
  if (isOpeningGift()) return false
  // 표시를 남길 수 없는 브라우저는 교환권도 이 창에서만 기억하므로 새로고침하지 않는다
  try {
    if (window.sessionStorage.getItem(RELOADED_KEY)) return false
    window.sessionStorage.setItem(RELOADED_KEY, '1')
    return true
  } catch {
    return false
  }
}

function forgetReload() {
  try {
    window.sessionStorage.removeItem(RELOADED_KEY)
  } catch {
    // 표시를 남길 수 없는 브라우저다
  }
}

function ScanFailedPage() {
  return (
    <>
      <SiteHeader />
      <main className="page scanner">
        <h1 className="page-title">QR 찍기</h1>
        <div className="scanner__status" role="status">
          <p className="scanner__lead">QR 찍기를 열지 못했어요.</p>
          <p>잠시 뒤 다시 시도해 주세요. 휴대폰 기본 카메라로 QR을 찍어도 돼요.</p>
        </div>
        <button type="button" className="button button--solid scanner__retry" onClick={() => window.location.reload()}>
          다시 시도
        </button>
      </main>
    </>
  )
}
