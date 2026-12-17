import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { drawTreasure } from '../api/treasure'
import gift from '../assets/gift.webp'
import { recordOpened, useProgress } from '../progress/progress'
import { TicketCard } from './TicketCard'

// 결과가 너무 빨리 나오면 선물을 연 느낌이 없어서, 여는 모습을 이만큼은 보여 준다
const MIN_OPENING_MS = 900

// 이 화면에서 방금 일어난 일. 새로 열거나 새로고침하면 저장된 기록(useProgress)만 본다
type Attempt = 'idle' | 'opening' | 'WIN' | 'LOSE' | 'SOLD_OUT' | 'FAILED'

// QR마다 한 번 열어 볼 수 있는 깜짝 선물. 선물은 어묵 교환권이고 당첨은 서버가 정한다
export function SurpriseGift({ qrCode }: { qrCode: string }) {
  const progress = useProgress()
  const [attempt, setAttempt] = useState<Attempt>('idle')
  // 두 번 빠르게 눌러도 서버에는 한 번만 보낸다
  const opening = useRef(false)

  const open = async () => {
    if (opening.current) return
    opening.current = true
    setAttempt('opening')
    const startedAt = Date.now()
    let result: Attempt
    try {
      result = await drawTreasure()
    } catch {
      result = 'FAILED'
    }
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, MIN_OPENING_MS - (Date.now() - startedAt))))
    if (result === 'WIN' || result === 'LOSE') {
      recordOpened(qrCode, result, new Date())
    }
    setAttempt(result)
    opening.current = false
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
          <button type="button" className="slot slot--button" aria-label="깜짝 선물 열기" onClick={open}>
            열기
          </button>
        ) : (
          <div className={`slot ${view.kind === 'opening' ? 'slot--marching' : ''}`} aria-hidden="true">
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
        <div className="gift__ticket">
          <TicketCard ticket={progress.ticket} headingLevel={2} />
        </div>
      )}
    </section>
  )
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
    case 'SOLD_OUT':
      return { kind: 'soldOut', button: false, lid: 'closed', stamp: '다 나감', message: '어묵 교환권이 모두 나갔어요.' }
    case 'FAILED':
      return { kind: 'failed', button: true, lid: 'closed', message: '깜짝 선물을 열지 못했어요. 다시 눌러 주세요.' }
  }
  if (hasTicket) {
    return { kind: 'claimed', button: false, lid: 'open', stamp: '받았음', message: '어묵 교환권을 이미 받았어요.' }
  }
  if (openedHere) {
    return { kind: 'opened', button: false, lid: 'open', stamp: '열어 봄', message: '이 QR의 깜짝 선물은 이미 열어 봤어요.' }
  }
  return { kind: 'ready', button: true, lid: 'closed' }
}
