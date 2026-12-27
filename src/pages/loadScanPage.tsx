import { useEffect, useState, type ComponentType } from 'react'
import { SiteHeader } from '../components/SiteHeader'
import { isOpeningGift, waitForGifts } from '../progress/gift'
import { isProgressSaved } from '../progress/progress'

// 저절로 새로고침했다는 표시. 새로고침해도 불러오지 못할 때 끝없이 되풀이하지 않게 한다
const RELOADED_KEY = 'victory-declaration-scan-reloaded'
// 선물 결과나 사이트의 응답을 이만큼만 기다리고, 그래도 없으면 열지 못했다고 알려 준다
const WAIT_MS = 4000

// QR 찍기 화면을 불러온다. 열어 둔 사이에 사이트를 새로 배포하면 전에 있던 파일이 없어져서 불러오지 못한다
export async function loadScanPage(): Promise<{ default: ComponentType }> {
  try {
    const page = await import('./ScanPage')
    forgetReload()
    return page
  } catch {
    return { default: ScanRecoveryPage }
  }
}

// 한 번 새로고침해서 새 파일로 QR 찍기를 열고, 그래도 안 되면 빈 화면 대신 알려 준다.
// 새로고침하면 서버가 아직 주지 않은 선물 결과와 저장하지 못한 교환권이 사라지므로, 그럴 때는 새로고침하지 않는다
function ScanRecoveryPage() {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let left = false
    const recover = async () => {
      const ready = await canReload()
      // 기다리는 사이에 다른 화면으로 갔으면 그 화면을 새로고침하지 않는다
      if (left) return
      if (ready && rememberReload()) window.location.reload()
      else setFailed(true)
    }
    void recover()
    return () => {
      left = true
    }
  }, [])

  const retry = async () => {
    setFailed(false)
    await waitForGifts()
    window.location.reload()
  }

  return (
    <>
      <SiteHeader />
      <main className="page scanner">
        <h1 className="page-title">QR 찍기</h1>
        <div className="scanner__status" role="status">
          {failed ? (
            <>
              <p className="scanner__lead">QR 찍기를 열지 못했어요.</p>
              <p>{isProgressSaved() && '잠시 뒤 다시 시도해 주세요. '}휴대폰 기본 카메라로 QR을 찍어도 돼요.</p>
            </>
          ) : (
            <p>QR 찍기를 여는 중이에요.</p>
          )}
        </div>
        {failed && isProgressSaved() && (
          <button type="button" className="button button--solid scanner__retry" onClick={() => void retry()}>
            다시 시도
          </button>
        )}
      </main>
    </>
  )
}

async function canReload(): Promise<boolean> {
  await Promise.race([waitForGifts(), new Promise((resolve) => setTimeout(resolve, WAIT_MS))])
  if (isOpeningGift() || !isProgressSaved()) return false
  // 신호가 없을 때 새로고침하면 브라우저의 오류 화면으로 넘어가므로, 사이트에 닿는지 먼저 본다
  try {
    const response = await fetch('/', { cache: 'no-store', signal: AbortSignal.timeout(WAIT_MS) })
    return response.ok
  } catch {
    return false
  }
}

// 이미 한 번 새로고침했거나 표시를 남길 수 없으면 false
function rememberReload(): boolean {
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
