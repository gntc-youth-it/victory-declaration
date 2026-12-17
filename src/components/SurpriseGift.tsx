import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gift from '../assets/gift.webp'
import { openGift, pendingGift, type GiftOutcome } from '../progress/gift'
import { useProgress } from '../progress/progress'
import { TicketCard } from './TicketCard'
import { WinNews, preloadWinNews } from './WinNews'

// 결과가 너무 빨리 나오면 선물을 연 느낌이 없어서, 여는 모습을 이만큼은 보여 준다
const MIN_OPENING_MS = 900

// 이 화면에서 방금 일어난 일. 새로 열거나 새로고침하면 저장된 기록(useProgress)만 본다
type Attempt = 'idle' | 'opening' | 'WIN' | 'LOSE' | 'SOLD_OUT' | 'FAILED'

// QR마다 한 번 열어 볼 수 있는 깜짝 선물. 선물은 어묵 교환권이고 당첨은 서버가 정한다.
// 무엇이 선물인지는 당첨되어야 알려 준다. 그 전에는 '어묵'이라고 쓰지 않는다.
// 서버에 보내고 결과를 남기는 일은 openGift가 한다. 이 화면은 여는 모습과 결과만 보여 준다
export function SurpriseGift({ qrCode }: { qrCode: string }) {
  const progress = useProgress()
  const [attempt, setAttempt] = useState<Attempt>(() => (pendingGift(qrCode) ? 'opening' : 'idle'))
  // 방금 당첨되어 당첨 소식을 화면 가득 보여 주는 중
  const [celebrating, setCelebrating] = useState(false)
  const mounted = useRef(true)
  const ticket = useRef<HTMLDivElement>(null)

  // 결과가 와도 여는 모습을 조금 더 보여 준 뒤 결과를 보여 준다
  const show = async (outcome: Promise<GiftOutcome>) => {
    setAttempt('opening')
    const startedAt = Date.now()
    const result = await outcome
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, MIN_OPENING_MS - (Date.now() - startedAt))))
    if (!mounted.current) return
    // 다른 창에서 이미 결과가 났으면 저장된 기록대로 보여 준다
    setAttempt(result === 'UNAVAILABLE' ? 'idle' : result)
    if (result === 'WIN') {
      setCelebrating(true)
      navigator.vibrate?.([40, 60, 160])
    }
  }

  // 여는 중에 다른 화면에 갔다 돌아오면 그 결과를 이어서 기다린다.
  // show는 렌더마다 새로 만들어지지만 하는 일은 같아서 qrCode가 바뀔 때만 다시 본다
  useEffect(() => {
    mounted.current = true
    const outcome = pendingGift(qrCode)
    if (outcome) void show(outcome)
    return () => {
      mounted.current = false
    }
  }, [qrCode])

  // 두 번 빠르게 눌러도 openGift가 같은 뽑기를 돌려주므로 서버에는 한 번만 보낸다
  const open = () => {
    preloadWinNews()
    void show(openGift(qrCode))
  }

  // 당첨 소식을 닫으면 그 자리에 나온 교환권으로 내려간다
  const closeNews = () => {
    setCelebrating(false)
    requestAnimationFrame(() => {
      const card = ticket.current
      if (!card) return
      card.focus({ preventScroll: true })
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      card.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' })
    })
  }

  const view = viewOf(attempt, progress.opened[qrCode], progress.ticket !== null)

  return (
    <section className="gift" aria-labelledby="gift-title">
      <div className={`band gift__band gift__band--${view.kind}`}>
        <GiftArt lid={view.lid} />
        <div className="gift__names">
          <h2 id="gift-title" className="gift__title">
            깜짝 선물
          </h2>
          <p className="gift__hint">QR마다 한 번씩</p>
        </div>
        {view.button ? (
          <button type="button" className="button-ink gift__open" aria-label="깜짝 선물 열기" onClick={open}>
            열기
          </button>
        ) : (
          <div className={stampClass(view.kind)} aria-hidden="true">
            {view.stamp}
          </div>
        )}
      </div>

      <div className="gift__message" role="status">
        {view.message && <p>{view.message}</p>}
        {view.kind === 'claimed' && (
          <Link className="text-link" to="/ticket">
            내 어묵 교환권 보기
          </Link>
        )}
      </div>

      {view.kind === 'won' && progress.ticket && (
        <div className="gift__ticket" ref={ticket} tabIndex={-1}>
          <TicketCard ticket={progress.ticket} headingLevel={2} />
        </div>
      )}

      {celebrating && view.kind === 'won' && <WinNews onClose={closeNews} />}
    </section>
  )
}

// 선물 칸에 찍히는 결과. 받은 것(당첨, 받았음)은 인주 도장으로, 나머지는 점선 칸에 쓴다
function stampClass(kind: View['kind']): string {
  if (kind === 'won' || kind === 'claimed') return 'gift__stamp gift__stamp--seal'
  return kind === 'opening' ? 'slot gift__stamp slot--marching' : 'slot gift__stamp'
}

// 붓으로 그린 선물 상자. 그림 하나를 뚜껑과 상자로 잘라서 뚜껑만 움직인다
function GiftArt({ lid }: { lid: View['lid'] }) {
  return (
    <span className={`gift-art gift-art--${lid}`} aria-hidden="true">
      <img className="gift-art__box" src={gift} alt="" width={458} height={480} />
      <img className="gift-art__lid" src={gift} alt="" width={458} height={480} />
    </span>
  )
}

interface View {
  kind: 'ready' | 'opening' | 'won' | 'lost' | 'soldOut' | 'failed' | 'opened' | 'claimed'
  button: boolean
  lid: 'closed' | 'rattling' | 'open'
  stamp?: string
  message?: string
}

function viewOf(attempt: Attempt, openedHere: 'WIN' | 'LOSE' | undefined, hasTicket: boolean): View {
  // 이 화면에서 방금 연 결과는 그대로 보여 준다
  switch (attempt) {
    case 'opening':
      return { kind: 'opening', button: false, lid: 'rattling', stamp: '여는 중', message: '깜짝 선물을 여는 중이에요.' }
    case 'WIN':
      return { kind: 'won', button: false, lid: 'open', stamp: '당첨', message: '깜짝 선물! 어묵 교환권을 받았어요' }
    case 'LOSE':
      return {
        kind: 'lost',
        button: false,
        lid: 'open',
        stamp: '다음 기회',
        message: '이번에는 선물이 없어요. 다른 QR에서 또 열어 보세요.',
      }
  }
  // 다른 창에서 교환권을 받았거나 이 QR의 선물을 열었으면, 다 나감이나 실패보다 먼저 보여 준다.
  // 그래야 다시 누르는 버튼이 나오지 않는다
  if (hasTicket) {
    return { kind: 'claimed', button: false, lid: 'open', stamp: '받았음', message: '어묵 교환권을 이미 받았어요.' }
  }
  if (openedHere) {
    return { kind: 'opened', button: false, lid: 'open', stamp: '열어 봄', message: '이 QR의 깜짝 선물은 이미 열어 봤어요.' }
  }
  switch (attempt) {
    case 'SOLD_OUT':
      return { kind: 'soldOut', button: false, lid: 'closed', stamp: '다 나감', message: '깜짝 선물이 모두 나갔어요.' }
    case 'FAILED':
      return { kind: 'failed', button: true, lid: 'closed', message: '깜짝 선물을 열지 못했어요. 다시 눌러 주세요.' }
  }
  return { kind: 'ready', button: true, lid: 'closed' }
}
